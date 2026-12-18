"""Builds the compact datasets the portfolio's 3D figures replay.

Every number comes from Shanmukh's public repositories (github.com/Shannu2555):
  ros2-amr-slam-nav2, ros2-nmpc-diffdrive, ros2-ekf-sensor-fusion, opencv-line-follower.

Raw files are downloaded once into tools/.cache/ and the outputs are written to public/data/.
Large arrays are stored as base64-encoded little-endian Int16 (millimetres / milliradians)
so the browser can decode them without a parsing library.

Run:  python tools/build_data.py
"""
from __future__ import annotations

import base64
import gzip
import io
import json
import math
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw
from scipy.interpolate import splev, splprep
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "tools" / ".cache"
OUT = ROOT / "public" / "data"
USER = "Shannu2555"


# --------------------------------------------------------------------------- helpers
def raw(repo: str, branch: str, path: str) -> Path:
    """Download a file from the public repo once and return the cached path."""
    dest = CACHE / repo / path
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://raw.githubusercontent.com/{USER}/{repo}/{branch}/{path}"
        request = urllib.request.Request(url, headers={"User-Agent": "ground-truth-portfolio"})
        with urllib.request.urlopen(request, timeout=60) as response:
            dest.write_bytes(response.read())
    return dest


def i16(values, scale: float = 1000.0) -> str:
    """Encode floats as base64 Int16 after multiplying by `scale`."""
    array = np.round(np.asarray(values, dtype=np.float64) * scale)
    if np.abs(array).max(initial=0) > 32767:
        raise ValueError("value out of Int16 range")
    return base64.b64encode(array.astype("<i2").tobytes()).decode("ascii")


def u8(values) -> str:
    return base64.b64encode(np.asarray(values, dtype=np.uint8).tobytes()).decode("ascii")


def resample_uniform(t, columns, hz):
    """Linear resampling of several columns onto a uniform time grid."""
    grid = np.arange(t[0], t[-1], 1.0 / hz)
    return grid, [np.interp(grid, t, c) for c in columns]


def write_json(name: str, payload: dict) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    text = json.dumps(payload, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")
    print(f"wrote {path.relative_to(ROOT)}  {len(text) / 1024:.1f} KB  (gzip ~{len(gzip.compress(text.encode())) / 1024:.1f} KB)")


# --------------------------------------------------------------------------- 01 warehouse (SLAM + Nav2)
def build_warehouse() -> None:
    repo, branch = "ros2-amr-slam-nav2", "master"
    mapping = np.load(raw(repo, branch, "results/mapping_run.npz"))
    runs = {
        "default": (np.load(raw(repo, branch, "results/nav_default.npz")),
                    json.loads(raw(repo, branch, "results/goals_default.json").read_text())),
        "tuned": (np.load(raw(repo, branch, "results/nav_tuned.npz")),
                  json.loads(raw(repo, branch, "results/goals_tuned.json").read_text())),
    }
    metrics = json.loads(raw(repo, branch, "results/metrics.json").read_text())

    res = 0.05
    snapshot_count = len(mapping["mt"])
    final = mapping[f"map{snapshot_count - 1}"]
    _, ox_map, oy_map = mapping["meta"][-1]
    rows, cols = final.shape

    # When was each cell first seen / first marked occupied while slam_toolbox built the map?
    first_seen = np.full((rows, cols), -1, dtype=int)
    first_occ = np.full((rows, cols), -1, dtype=int)
    for k in range(snapshot_count):
        snap = mapping[f"map{k}"]
        _, oxk, oyk = mapping["meta"][k]
        dj = int(round((oxk - ox_map) / res))
        di = int(round((oyk - oy_map) / res))
        hk, wk = snap.shape
        i0, j0 = max(0, di), max(0, dj)
        i1, j1 = min(rows, di + hk), min(cols, dj + wk)
        seen = snap[i0 - di:i1 - di, j0 - dj:j1 - dj] != -1
        occ = snap[i0 - di:i1 - di, j0 - dj:j1 - dj] == 100
        region_seen = first_seen[i0:i1, j0:j1]
        region_occ = first_occ[i0:i1, j0:j1]
        region_seen[(region_seen < 0) & seen] = k
        region_occ[(region_occ < 0) & occ] = k

    occupied = np.argwhere(final == 100)
    occ_k = first_occ[occupied[:, 0], occupied[:, 1]]

    # Map frame = world frame shifted by the start pose (1, 1).
    origin_world = (ox_map + 1.0, oy_map + 1.0)

    # Ground-truth walls from amr_sim/world.py (12 m x 8 m).
    true_boxes = [
        (0, 0, 12, 0.1), (0, 7.9, 12, 8), (0, 0, 0.1, 8), (11.9, 0, 12, 8),
        (2.0, 2.0, 9.0, 2.6), (2.0, 4.0, 9.0, 4.6),
        (9.7, 0.1, 10.6, 3.2),
        (3.0, 6.2, 3.8, 6.8), (6.0, 5.6, 6.6, 6.2), (10.4, 5.8, 11.2, 6.6), (0.8, 3.0, 1.2, 3.6),
    ]

    gt = mapping["gt"]
    t_grid, (mx, my, myaw) = resample_uniform(gt[:, 0], [gt[:, 1], gt[:, 2], np.unwrap(gt[:, 3])], 10)
    mapping_path = np.column_stack([mx, my, myaw]).ravel()

    goals_yaw = [0, 1.57, 3.14, 1.57, 3.14, -1.57, 0, 1.57, 0, 0, 1.57, 0, -1.57, 3.14, 0, 1.57, 0, 3.14, 1.57, 0]
    run_payload = {}
    for name, (npz, goals) in runs.items():
        track = npz["gt"]
        t, x, y = track[:, 0], track[:, 1], track[:, 2]
        speed = np.hypot(np.gradient(x, t), np.gradient(y, t))
        t_motion = t[np.argmax(speed > 0.02)]
        cursor, estimate = 0, t_motion
        stops = []
        for goal in goals:
            end_guess = estimate + goal["time_s"]
            lo = max(np.searchsorted(t, end_guess - 6), cursor)
            hi = np.searchsorted(t, end_guess + 6)
            distance = np.hypot(x[lo:hi] - goal["x"], y[lo:hi] - goal["y"])
            j = lo + int(np.argmin(np.abs(distance - goal["final_err_m"]) + 0.5 * (speed[lo:hi] > 0.01)))
            check = math.dist((x[j], y[j]), (goal["x"], goal["y"]))
            assert abs(check - goal["final_err_m"]) < 0.004, (name, goal["goal"], check)
            stops.append(dict(
                n=goal["goal"], gx=goal["x"], gy=goal["y"], gyaw=goals_yaw[goal["goal"] - 1],
                err=goal["final_err_m"], amcl=goal["amcl_err_m"], time=goal["time_s"], path=goal["path_m"],
                tEnd=round(float(t[j]) - float(t[0]), 2), sx=round(float(x[j]), 4), sy=round(float(y[j]), 4),
            ))
            cursor = j
            estimate = t[j] + 0.6
        t_grid_run, (rx, ry, ryaw) = resample_uniform(t, [x, y, np.unwrap(track[:, 3])], 5)
        run_payload[name] = dict(
            hz=5, samples=len(t_grid_run), path=i16(np.column_stack([rx, ry, ryaw]).ravel()),
            goals=stops, metrics=metrics[f"nav_{name}"],
        )

    params = [
        dict(key="Goal position tolerance", was="0.25 metres", now="0.05 metres",
             why="Anything within 25 centimetres counted as arrived."),
        dict(key="Goal heading tolerance", was="0.25 radians", now="0.15 radians",
             why="Final heading had to match more closely."),
        dict(key="Localisation: travel before each update", was="0.25 metres / 0.2 radians", now="0.05 / 0.05",
             why="The pose it trusted while slowing near a goal was often stale."),
        dict(key="Localisation: laser beams per update", was="60", now="180",
             why="More of the 360-beam scan used for each update."),
        dict(key="Localisation: expected laser noise", was="0.2 metres", now="0.05 metres",
             why="Matches the simulated laser scanner’s real noise."),
        dict(key="Localisation: odometry noise / minimum particles", was="0.2 / 500", now="0.1 / 1000",
             why="Less assumed odometry noise, more particles."),
        dict(key="Robot radius / obstacle inflation radius", was="0.22 / 0.55 metres", now="0.20 / 0.45 metres",
             why="The 0.70 metre slot was too expensive to plan through."),
    ]

    write_json("warehouse.json", dict(
        source=f"github.com/{USER}/{repo}",
        res=res, cols=cols, rows=rows, origin=[round(origin_world[0], 4), round(origin_world[1], 4)],
        trueBoxes=true_boxes,
        occ=dict(i=occupied[:, 0].tolist(), j=occupied[:, 1].tolist(), k=occ_k.tolist()),
        seen=u8(first_seen + 1),
        snapshotT=[round(float(v), 2) for v in mapping["mt"]],
        mapping=dict(hz=10, samples=len(t_grid), t0=round(float(gt[0, 0]), 2), path=i16(mapping_path)),
        mappingStats=metrics["mapping"],
        runs=run_payload,
        params=params,
    ))


# --------------------------------------------------------------------------- 02 path tracking (NMPC vs pure pursuit)
def figure_eight(a=2.0, n=2000):
    t = np.linspace(0, 2 * np.pi, n)
    return np.column_stack([a * np.sin(t), a * np.sin(t) * np.cos(t)])


def square_path(side=3.0, n_per_side=300):
    corners = [(0, 0), (side, 0), (side, side), (0, side), (0, 0)]
    xs, ys = [], []
    for (x0, y0), (x1, y1) in zip(corners[:-1], corners[1:]):
        s = np.linspace(0, 1, n_per_side, endpoint=False)
        xs.append(x0 + s * (x1 - x0))
        ys.append(y0 + s * (y1 - y0))
    xs.append([0.0])
    ys.append([0.0])
    return np.column_stack([np.concatenate(xs), np.concatenate(ys)])


def build_tracking() -> None:
    repo, branch = "ros2-nmpc-diffdrive", "main"
    paths = {"square": ("sharp_corners", square_path()), "eight": ("figure_eight", figure_eight())}
    controllers = {"mpc": "mpc", "pp": "pure_pursuit"}
    metrics_md = raw(repo, branch, "results/metrics.md").read_text()
    payload = dict(source=f"github.com/{USER}/{repo}", vRef=0.35, horizon=20, dt=0.1, lookahead=0.4, paths={})
    for key, (file_key, reference) in paths.items():
        entry = dict(reference=i16(reference.ravel()), runs={})
        for ckey, cname in controllers.items():
            frame = pd.read_csv(raw(repo, branch, f"results/{cname}_{file_key}.csv"))
            t = frame["t"].to_numpy()
            grid, (x, y, cte) = resample_uniform(t, [frame["x"].to_numpy(), frame["y"].to_numpy(), frame["cte"].to_numpy()], 20)
            heading = np.unwrap(np.arctan2(np.gradient(y), np.gradient(x)))
            entry["runs"][ckey] = dict(
                hz=20, samples=len(grid),
                xy=i16(np.column_stack([x, y]).ravel()),
                yaw=i16(heading, 1000.0),
                cte=i16(cte, 10000.0),  # 0.1 mm units
                rms=float(np.sqrt(np.mean(frame["cte"].to_numpy() ** 2))),
                maxCte=float(frame["cte"].max()),
                lap=float(t[-1]),
            )
        payload["paths"][key] = entry
    payload["metricsTable"] = metrics_md
    write_json("tracking.json", payload)


# --------------------------------------------------------------------------- 03 sensor fusion (EKF)
def build_fusion() -> None:
    repo, branch = "ros2-ekf-sensor-fusion", "main"
    payload = dict(source=f"github.com/{USER}/{repo}", patch=dict(cx=1.25, cy=2.75, size=1.2, mu=0.02), runs={})
    for key, file_name in {"icy": "slippery.csv", "floor": "floor.csv"}.items():
        frame = pd.read_csv(raw(repo, branch, f"results/{file_name}"))
        t = frame["t"].to_numpy()
        names = ["truth", "wheel", "ekf_wheel", "ekf_fused"]
        columns = []
        for name in names:
            columns += [frame[f"{name}_x"].to_numpy(), frame[f"{name}_y"].to_numpy()]
        grid, values = resample_uniform(t, columns, 10)
        stacked = np.column_stack(values)
        finals = {}
        for index, name in enumerate(names[1:], start=1):
            ex = stacked[-1, 2 * index] - stacked[-1, 0]
            ey = stacked[-1, 2 * index + 1] - stacked[-1, 1]
            finals[name] = round(math.hypot(ex, ey), 3)
        payload["runs"][key] = dict(hz=10, samples=len(grid), duration=round(float(t[-1]), 1),
                                    data=i16(stacked.ravel()), finalError=finals)
    payload["metricsTable"] = raw(repo, branch, "results/metrics.md").read_text()
    write_json("fusion.json", payload)


# --------------------------------------------------------------------------- 04 camera line following
FLOOR_W, FLOOR_H, PPM = 5.0, 4.0, 250


def _resample_track(points, ds=0.005):
    seg = np.linalg.norm(np.diff(points, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    n = int(s[-1] / ds)
    si = np.linspace(0, s[-1], n, endpoint=False)
    return np.column_stack([np.interp(si, s, points[:, 0]), np.interp(si, s, points[:, 1])])


def _closed(fx, fy, n=4000):
    t = np.linspace(0, 2 * np.pi, n + 1)
    return _resample_track(np.column_stack([fx(t), fy(t)]))


def _spline(points, n=6000):
    p = np.asarray(points, float)
    tck, _ = splprep([p[:, 0], p[:, 1]], s=0, per=1)
    x, y = splev(np.linspace(0, 1, n + 1), tck)
    return _resample_track(np.column_stack([x, y]))


TRACKS = {
    "oval_chicane": dict(pts=lambda: _closed(lambda t: 1.9 * np.cos(t),
                                             lambda t: 1.25 * np.sin(t) + 0.30 * np.sin(3 * t) * ((1 + np.cos(t)) / 2) ** 2),
                         dashed=[(0.55, 0.65)]),
    "figure_eight": dict(pts=lambda: _closed(lambda t: 1.9 * np.sin(t), lambda t: 1.45 * np.sin(t) * np.cos(t)), dashed=[]),
    "technical": dict(pts=lambda: _spline([(-2.0, -1.5), (0.0, -1.6), (1.8, -1.5), (2.1, -0.6), (1.5, -0.1), (0.7, -0.6),
                                           (0.0, -0.2), (0.5, 0.6), (1.7, 0.8), (1.9, 1.5), (0.6, 1.65), (-0.6, 1.0),
                                           (-1.4, 1.6), (-2.2, 1.1), (-1.6, 0.2), (-2.2, -0.6)]),
                      dashed=[(0.30, 0.38), (0.72, 0.80)]),
}


def disturbance(seed: int):
    """Re-creates the 'hard' lighting field from track.py (soft cast shadows + glare) for one seed."""
    h, w = int(FLOOR_H * PPM), int(FLOOR_W * PPM)
    rng = np.random.default_rng(1000 + seed)
    shade = np.ones((h, w), np.float32)
    glare = np.zeros((h, w), np.float32)
    for _ in range(9):
        c = rng.uniform([0, 0], [w, h])
        r = rng.uniform(60, 220)
        k = rng.integers(3, 7)
        ang = np.sort(rng.uniform(0, 2 * np.pi, k))
        poly = np.column_stack([c[0] + r * np.cos(ang), c[1] + r * np.sin(ang)]).astype(np.int32)
        mask_image = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask_image).polygon([tuple(p) for p in poly.tolist()], fill=1)
        mask = gaussian_filter(np.asarray(mask_image, np.float32), 14.0)
        shade *= 1 - rng.uniform(0.22, 0.38) * mask
    yy, xx = np.mgrid[0:h, 0:w]
    for _ in range(7):
        c = rng.uniform([0, 0], [w, h])
        sx, sy = rng.uniform(25, 60, 2)
        glare += rng.uniform(170, 260) * np.exp(-(((xx - c[0]) / sx) ** 2 + ((yy - c[1]) / sy) ** 2))
    return shade, glare


def build_vision() -> None:
    repo, branch = "opencv-line-follower", "main"
    summary = pd.read_csv(raw(repo, branch, "results/summary.csv"))
    tracks = {}
    for name, spec in TRACKS.items():
        pts = spec["pts"]()
        seg = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)
        tracks[name] = dict(points=pts, length=float(seg.sum()), dashed=spec["dashed"])

    runs = []
    for row in summary.itertuples():
        track = tracks[row.track]
        n = len(track["points"])
        rng = np.random.default_rng(int(row.seed))
        i0 = int(rng.integers(0, n))
        end_index = int(round(i0 + row.frac_done * n)) % n
        end = track["points"][end_index]
        runs.append(dict(
            track=row.track, light=row.condition, speed=float(row.speed), ctrl=row.controller, seed=int(row.seed),
            done=bool(row.completed), frac=round(float(row.frac_done), 4),
            rms=None if pd.isna(row.cte_rms_cm) else round(float(row.cte_rms_cm), 3),
            lap=None if pd.isna(row.lap_time) else round(float(row.lap_time), 1),
            start=i0, endX=round(float(end[0]), 3), endY=round(float(end[1]), 3),
        ))

    # Driven paths for the case the README singles out: technical track, hard light, seed 1.
    traces = []
    for ctrl in ["centroid_pid", "pid", "pure_pursuit", "stanley_ff"]:
        for speed in [0.12, 0.19, 0.26]:
            log_path = raw(repo, branch, f"logs/technical/hard/{ctrl}_v{speed:.2f}_s1.csv.gz")
            frame = pd.read_csv(log_path, compression="gzip")
            t = frame["t"].to_numpy()
            grid, (x, y) = resample_uniform(t, [frame["x"].to_numpy(), frame["y"].to_numpy()], 4)
            status = summary[(summary.track == "technical") & (summary.condition == "hard") &
                              (summary.controller == ctrl) & (summary.speed == speed) & (summary.seed == 1)].iloc[0]
            traces.append(dict(ctrl=ctrl, speed=speed, done=bool(status.completed), frac=round(float(status.frac_done), 4),
                               samples=len(grid), xy=i16(np.column_stack([x, y]).ravel())))

    shade, glare = disturbance(1)
    lit = np.clip(255 * shade - 0.0, 0, 255)
    small_shade = Image.fromarray(lit.astype(np.uint8)).resize((500, 400), Image.LANCZOS)
    small_glare = Image.fromarray(np.clip(glare, 0, 255).astype(np.uint8)).resize((500, 400), Image.LANCZOS)
    # R = shade (multiply), G = glare (add); stored as PNG for a single texture fetch.
    combined = Image.merge("RGB", [small_shade, small_glare, Image.new("L", (500, 400), 0)])
    buffer = io.BytesIO()
    combined.save(buffer, format="PNG", optimize=True)
    (OUT / "vision_light_technical_s1.png").write_bytes(buffer.getvalue())
    print(f"wrote public/data/vision_light_technical_s1.png {len(buffer.getvalue()) / 1024:.1f} KB")

    write_json("vision.json", dict(
        source=f"github.com/{USER}/{repo}",
        floor=[FLOOR_W, FLOOR_H], lineWidth=0.019,
        tracks={name: dict(length=round(t["length"], 3), dashed=t["dashed"],
                           points=i16(t["points"][::4].ravel()), count=len(t["points"]))
                for name, t in tracks.items()},
        runs=runs, traces=traces,
        table=raw(repo, branch, "results/results_table.md").read_text(),
    ))


if __name__ == "__main__":
    build_warehouse()
    build_tracking()
    build_fusion()
    build_vision()

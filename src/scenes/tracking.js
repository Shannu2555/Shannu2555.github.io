// Fig. 2: the recorded laps of pure pursuit and nonlinear MPC, side by side. A curtain along
// each driven path rises with the cross-track error (x10); blue dots show what each
// controller looks at: one point 0.4 m ahead, or two seconds of path in twenty steps.
import * as THREE from "three";
import { loadJSON, decodeI16 } from "../data.js";
import {
  COLORS, addRig, shadowCatcher, makeRobot, placeRobot, ribbonGeometry, dashedRibbonGeometry, curtainGeometry,
  flat, material, orbit, fitRadius, clamp, lerp,
} from "../gl/kit.js";

const CURTAIN_SCALE = 10;
const PLAY_SPEED = 2.2;

function gridTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#efece6";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * size;
    ctx.strokeStyle = i % 4 === 0 ? "rgba(27,28,31,0.16)" : "rgba(27,28,31,0.07)";
    ctx.lineWidth = i % 4 === 0 ? 2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function arcLengths(points) {
  const s = [0];
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return s;
}

function searchSorted(arr, value) {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export default async function trackingScene(stage) {
  const data = await loadJSON("tracking.json");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, stage.width / stage.height, 0.1, 100);
  addRig(scene, { span: 11, mapSize: 2048, keyIntensity: 2.2 });
  scene.add(shadowCatcher(30, 20, { opacity: 0.15 }));

  const pathControl = document.querySelector('[data-control="tracking-path"]');
  const playButton = document.querySelector('[data-control="tracking-play"]');
  const slider = document.querySelector('[data-control="tracking-time"]');
  const readout = document.querySelector("[data-tracking-readout]");
  const texture = gridTexture();

  let world = null;
  const clock = { t: 0, playing: !stage.reducedMotion, scrubbing: false };

  function buildPath(key) {
    if (world) {
      scene.remove(world.root);
      world.root.traverse((o) => {
        o.geometry?.dispose();
      });
      world.labels.forEach((l) => {
        l.el.remove();
        stage.labels.items.delete(l);
      });
    }
    const spec = data.paths[key];
    const refFlat = decodeI16(spec.reference);
    const reference = [];
    for (let i = 0; i < refFlat.length; i += 2) reference.push([refFlat[i], refFlat[i + 1]]);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of reference) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const w = maxX - minX;
    const d = maxY - minY;
    const plateW = w + 0.62;
    const plateD = d + 0.62;
    const gap = 0.5;
    const s = arcLengths(reference);
    const stacked = stage.width / stage.height < 1.15; // narrow screens: one plate behind the other
    const root = new THREE.Group();
    scene.add(root);

    const runs = ["pp", "mpc"].map((name, side) => {
      const run = spec.runs[name];
      const xy = decodeI16(run.xy);
      const yaw = decodeI16(run.yaw, 1000);
      const cte = decodeI16(run.cte, 10000);
      const pts = [];
      for (let i = 0; i < run.samples; i++) pts.push([xy[i * 2], xy[i * 2 + 1]]);
      const color = name === "mpc" ? COLORS.vermilion : COLORS.graphite;

      const group = new THREE.Group();
      if (stacked) group.position.set(-cx, 0, cy + (side === 0 ? -1 : 1) * (plateD / 2 + gap / 2));
      else group.position.set((side === 0 ? -1 : 1) * (plateW / 2 + gap / 2) - cx, 0, cy);
      root.add(group);

      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(plateW, 0.05, plateD),
        [material("bone"), material("bone"), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95 }), material("bone"), material("bone"), material("bone")],
      );
      plate.position.set(cx, -0.025, -cy);
      plate.receiveShadow = true;
      plate.castShadow = true;
      group.add(plate);

      const ref = new THREE.Mesh(dashedRibbonGeometry(reference, { width: 0.022, dash: 0.09, gap: 0.06, y: 0.003 }), flat(COLORS.blue));
      group.add(ref);

      const driven = ribbonGeometry(pts, 0.024, 0.005);
      const drivenMesh = new THREE.Mesh(driven, flat(color));
      group.add(drivenMesh);

      const heights = Array.from(cte, (c) => Math.abs(c) * CURTAIN_SCALE);
      const curtain = curtainGeometry(pts, heights);
      const curtainMesh = new THREE.Mesh(
        curtain,
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: name === "mpc" ? 0.42 : 0.3, side: THREE.DoubleSide, roughness: 0.8, depthWrite: false }),
      );
      curtainMesh.castShadow = true;
      group.add(curtainMesh);
      const topPoints = pts.map(([x, y], i) => new THREE.Vector3(x, heights[i], -y));
      const topGeometry = new THREE.BufferGeometry().setFromPoints(topPoints);
      const top = new THREE.Line(topGeometry, new THREE.LineBasicMaterial({ color }));
      group.add(top);

      const robot = makeRobot({ radius: 0.15, accent: name === "mpc" ? COLORS.vermilion : COLORS.graphite });
      group.add(robot);

      const dotGeometry = new THREE.SphereGeometry(0.028, 12, 10);
      const dotMaterial = new THREE.MeshBasicMaterial({ color: COLORS.blue });
      const lookDots = new THREE.InstancedMesh(dotGeometry, dotMaterial, name === "mpc" ? data.horizon + 1 : 1);
      lookDots.frustumCulled = false;
      group.add(lookDots);
      const lookLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: COLORS.blue }));
      lookLine.frustumCulled = false;
      group.add(lookLine);

      const label = stage.labels.add("", "tag--box");
      label.position.set(group.position.x + cx, 0.02, group.position.z - cy + d / 2 + 0.45);
      label.offsetY = 34;
      label.el.innerHTML = `${name === "mpc" ? "Nonlinear model predictive control" : "Pure pursuit"} · root-mean-square error <b>${(run.rms * 100).toFixed(2)} centimetres</b>`;
      return { name, run, pts, yaw, cte, driven, curtain, topGeometry, robot, lookDots, lookLine, label, idx: 0, group };
    });

    const halfW = stacked ? plateW / 2 : plateW + gap / 2;
    const halfD = stacked ? plateD + gap / 2 : plateD / 2;
    world = {
      key, stacked, root, runs, reference, s, labels: runs.map((r) => r.label),
      duration: Math.max(...runs.map((r) => (r.run.samples - 1) / r.run.hz)),
      bounds: new THREE.Box3(new THREE.Vector3(-halfW, 0, -halfD), new THREE.Vector3(halfW, 0.9, halfD + 0.35)),
    };
    clock.t = 0;
    frame();
  }

  const m4 = new THREE.Matrix4();
  function setTime(t) {
    for (const r of world.runs) {
      const f = clamp(t * r.run.hz, 0, r.run.samples - 1);
      const i = Math.floor(f);
      const j = Math.min(r.run.samples - 1, i + 1);
      const u = f - i;
      const x = lerp(r.pts[i][0], r.pts[j][0], u);
      const y = lerp(r.pts[i][1], r.pts[j][1], u);
      const yaw = lerp(r.yaw[i], r.yaw[j], u);
      placeRobot(r.robot, x, y, yaw);
      const segs = Math.max(0, i);
      r.driven.setDrawRange(0, segs * 6);
      r.curtain.setDrawRange(0, segs * 6);
      r.topGeometry.setDrawRange(0, segs + 1);

      // nearest reference point, searching forward from the last one like the controllers do
      const ref = world.reference;
      if (t < 0.05) r.idx = 0;
      let best = r.idx;
      let bestD = Infinity;
      const lo = Math.max(0, r.idx - 40);
      const hi = Math.min(ref.length, r.idx + 220);
      for (let k = lo; k < hi; k++) {
        const dd = (ref[k][0] - x) ** 2 + (ref[k][1] - y) ** 2;
        if (dd < bestD) {
          bestD = dd;
          best = k;
        }
      }
      r.idx = best;
      const s0 = world.s[best];
      if (r.name === "mpc") {
        for (let k = 0; k <= data.horizon; k++) {
          const q = ref[Math.min(ref.length - 1, searchSorted(world.s, s0 + data.vRef * data.dt * k))];
          m4.makeTranslation(q[0], 0.03, -q[1]);
          r.lookDots.setMatrixAt(k, m4);
        }
        r.lookDots.instanceMatrix.needsUpdate = true;
        r.lookLine.visible = false;
      } else {
        const q = ref[Math.min(ref.length - 1, searchSorted(world.s, s0 + data.lookahead))];
        m4.makeTranslation(q[0], 0.03, -q[1]);
        r.lookDots.setMatrixAt(0, m4);
        r.lookDots.instanceMatrix.needsUpdate = true;
        const pos = r.lookLine.geometry.attributes.position;
        pos.setXYZ(0, x, 0.12, -y);
        pos.setXYZ(1, q[0], 0.03, -q[1]);
        pos.needsUpdate = true;
      }
    }
    if (readout) {
      const nowCte = world.runs.map((r) => Math.abs(r.cte[Math.min(r.cte.length - 1, Math.floor(t * r.run.hz))]) * 100);
      readout.textContent = `${t.toFixed(1)} seconds · error now: pure pursuit ${nowCte[0].toFixed(1)} centimetres, model predictive control ${nowCte[1].toFixed(1)} centimetres`;
    }
    if (slider && !clock.scrubbing) slider.value = String(Math.round((t / world.duration) * 1000));
  }

  // ---------------------------------------------------------------- controls
  const onPath = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    pathControl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    buildPath(button.dataset.value);
    setTime(clock.t);
  };
  const onPlay = () => {
    clock.playing = !clock.playing;
    syncPlay();
  };
  function syncPlay() {
    playButton?.setAttribute("aria-pressed", String(clock.playing));
    const label = playButton?.querySelector(".play__text");
    if (label) label.textContent = clock.playing ? "Pause" : "Play";
  }
  const onInput = () => {
    clock.scrubbing = true;
    clock.playing = false;
    syncPlay();
    clock.t = (Number(slider.value) / 1000) * world.duration;
    setTime(clock.t);
  };
  const onChange = () => {
    clock.scrubbing = false;
  };
  pathControl?.addEventListener("click", onPath);
  playButton?.addEventListener("click", onPlay);
  slider?.addEventListener("input", onInput);
  slider?.addEventListener("change", onChange);
  syncPlay();

  // ---------------------------------------------------------------- camera
  const view = { az: -0.18, el: 0.72, radius: 14 };
  const center = new THREE.Vector3(0, 0.2, 0.15);
  function frame() {
    if (!world) return;
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    view.radius = fitRadius(camera, center, world.bounds, view.az, view.el, 0.93);
  }

  const startPath = pathControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "square";
  buildPath(startPath);
  clock.t = stage.reducedMotion ? world.duration : 0;
  setTime(clock.t);

  let hold = 0;
  function update(dt, time) {
    if (clock.playing) {
      if (clock.t >= world.duration) {
        hold += dt;
        if (hold > 2.5) {
          hold = 0;
          clock.t = 0;
        }
      } else clock.t = Math.min(world.duration, clock.t + dt * PLAY_SPEED);
      setTime(clock.t);
    }
    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.1) * 0.05;
    orbit(camera, center, view.radius, view.az + stage.drag.azimuth + sway, view.el);
  }

  return {
    scene,
    camera,
    update,
    resize() {
      const stacked = stage.width / stage.height < 1.15;
      if (world && stacked !== world.stacked) {
        buildPath(world.key);
        setTime(clock.t);
      } else frame();
    },
    dispose() {
      pathControl?.removeEventListener("click", onPath);
      playButton?.removeEventListener("click", onPlay);
      slider?.removeEventListener("input", onInput);
      slider?.removeEventListener("change", onChange);
      texture.dispose();
    },
  };
}

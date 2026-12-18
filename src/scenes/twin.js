// Fig. 5 (illustration, not trial data): a robot and its digital twin share one intended
// S-shaped route. The monitor pairs the robot's reading with the twin's prediction and
// raises an alert when the lateral gap or heading difference passes a threshold.
import * as THREE from "three";
import {
  COLORS, addRig, shadowCatcher, makeRobot, ribbonGeometry, dashedRibbonGeometry, flat, material, orbit, fitRadius, clamp, lerp,
} from "../gl/kit.js";

const SPEED = 0.42;
const LATERAL_LIMIT = 0.14;
const HEADING_LIMIT = (14 * Math.PI) / 180;
const HOVER = 0.34; // the twin floats above its ground position so both stay visible

function route() {
  const pts = [];
  for (let x = -3.3; x <= 3.3001; x += 0.01) pts.push([x, 0.72 * Math.sin((x * Math.PI) / 2.1)]);
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, s, length: s[s.length - 1] };
}

function poseAt(r, dist) {
  const d = clamp(dist, 0, r.length);
  let lo = 0;
  let hi = r.s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (r.s[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const a = r.pts[i - 1];
  const b = r.pts[i];
  const u = (d - r.s[i - 1]) / Math.max(1e-6, r.s[i] - r.s[i - 1]);
  return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

/** The robot's own reading at time t for each illustrated case. */
function reading(r, t, kind) {
  const p = poseAt(r, SPEED * t);
  let lateral = 0.006 * Math.sin(t * 6.3) + 0.004 * Math.sin(t * 2.1);
  let dyaw = 0.01 * Math.sin(t * 4.7);
  if (kind === "fault" && t > 5) {
    const k = t - 5;
    lateral += Math.min(0.55, 0.018 * k * k);
    dyaw += Math.atan(0.036 * k);
  }
  if (kind === "attack" && t > 8.5) {
    lateral += 0.3;
    dyaw += 0.05;
  }
  return { x: p.x - Math.sin(p.yaw) * lateral, y: p.y + Math.cos(p.yaw) * lateral, yaw: p.yaw + dyaw };
}

/** Message latency for "pair by arrival": readings show up 0.35-0.65 s late. */
function latency(t) {
  return 0.5 + 0.15 * Math.sin(t * 1.7);
}

export default async function twinScene(stage) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, stage.width / stage.height, 0.1, 100);
  addRig(scene, { span: 9, mapSize: 2048 });
  scene.add(shadowCatcher(24, 16, { opacity: 0.15, y: -0.05 }));

  const r = route();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.05, 3.1), material("bone"));
  plate.position.y = -0.025;
  plate.receiveShadow = true;
  plate.castShadow = true;
  scene.add(plate);
  scene.add(new THREE.Mesh(dashedRibbonGeometry(r.pts, { width: 0.022, dash: 0.1, gap: 0.07, y: 0.003 }), flat(COLORS.blue)));

  const twin = makeRobot({ radius: 0.2, ghost: true });
  const robot = makeRobot({ radius: 0.2 });
  scene.add(twin, robot);
  const twinShadow = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.2, 40), new THREE.MeshBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.75, depthWrite: false }));
  twinShadow.rotation.x = -Math.PI / 2;
  scene.add(twinShadow);
  const drop = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, HOVER, 0)]),
    new THREE.LineDashedMaterial({ color: COLORS.blue, dashSize: 0.03, gapSize: 0.025 }),
  );
  drop.computeLineDistances();
  scene.add(drop);
  const paired = makeRobot({ radius: 0.2, ghost: true });
  paired.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.material.color.set(COLORS.ink);
      o.material.opacity = 0.16;
    }
  });
  scene.add(paired);

  const gap = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.024), new THREE.MeshBasicMaterial({ color: COLORS.ink }));
  gap.geometry.translate(0.5, 0, 0);
  scene.add(gap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.016, 10, 64), new THREE.MeshBasicMaterial({ color: COLORS.vermilion, transparent: true }));
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const trailPts = [];
  const trail = new THREE.Mesh(new THREE.BufferGeometry(), flat(COLORS.ink, 0.55));
  scene.add(trail);

  const twinLabel = stage.labels.add("Twin prediction", "tag--box");
  const robotLabel = stage.labels.add("Robot reading", "tag--box");

  const caseControl = document.querySelector('[data-control="twin-case"]');
  const pairControl = document.querySelector('[data-control="twin-pairing"]');
  const log = document.querySelector("[data-twin-log]");
  const state = {
    kind: caseControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "normal",
    pairing: pairControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "time",
    t: 0,
    alert: false,
    alerts: 0,
  };
  const duration = r.length / SPEED;

  function writeLog(text, alert = false) {
    if (!log) return;
    const li = document.createElement("li");
    li.innerHTML = `<time>${state.t.toFixed(1)} seconds</time><span class="${alert ? "alert" : ""}">${text}</span>`;
    log.prepend(li);
    while (log.children.length > 5) log.lastElementChild.remove();
  }
  function restart(note) {
    state.t = 0;
    state.changedAt = 0;
    state.alert = false;
    state.alerts = 0;
    trailPts.length = 0;
    if (log) log.innerHTML = "";
    const pairing = state.pairing === "time" ? "paired by timestamp" : "paired by arrival";
    writeLog(note || `${state.kind === "normal" ? "Normal run" : state.kind === "fault" ? "Wheel fault from 5 seconds" : "Spoofed odometry from 8.5 seconds"}, ${pairing}`);
  }
  const onClick = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    const group = button.parentElement;
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    if (group === caseControl) state.kind = button.dataset.value;
    else state.pairing = button.dataset.value;
    restart();
  };
  caseControl?.addEventListener("click", onClick);
  pairControl?.addEventListener("click", onClick);
  restart();

  function place(obj, p, h = 0) {
    obj.position.set(p.x, h, -p.y);
    obj.rotation.y = p.yaw;
  }

  const view = { az: 0.06, el: 0.92, radius: 10 };
  const target = new THREE.Vector3(0, 0.15, 0.05);
  const bounds = new THREE.Box3(new THREE.Vector3(-3.8, 0, -1.55), new THREE.Vector3(3.8, 0.7, 1.55));
  const follow = new THREE.Vector3().copy(target);
  function frame() {
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    // frame about two thirds of the route and follow the pair along it
    view.radius = fitRadius(camera, target, bounds, view.az, view.el, 1.0) * 0.74;
  }
  frame();

  let hold = 0;
  function update(dt, time) {
    if (!stage.reducedMotion) {
      if (state.t >= duration) {
        hold += dt;
        if (hold > 2.2) {
          hold = 0;
          restart();
        }
      } else state.t = Math.min(duration, state.t + dt);
    } else state.t = 12;

    const t = state.t;
    const twinPose = poseAt(r, SPEED * t);
    const now = reading(r, t, state.kind);
    const comparedAt = state.pairing === "time" ? t : Math.max(0, t - latency(t));
    const compared = reading(r, comparedAt, state.kind);
    place(twin, twinPose, HOVER);
    twinShadow.position.set(twinPose.x, 0.004, -twinPose.y);
    drop.position.set(twinPose.x, 0, -twinPose.y);
    place(robot, now);
    place(paired, compared, 0.001);
    paired.visible = state.pairing !== "time";

    // the twin used for the comparison is the prediction at the paired instant only when pairing by timestamp
    const ref = twinPose;
    const dx = compared.x - ref.x;
    const dy = compared.y - ref.y;
    const lateral = Math.abs(-Math.sin(ref.yaw) * dx + Math.cos(ref.yaw) * dy);
    let dyaw = compared.yaw - ref.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    const over = lateral > LATERAL_LIMIT || Math.abs(dyaw) > HEADING_LIMIT;
    const under = lateral < LATERAL_LIMIT * 0.7 && Math.abs(dyaw) < HEADING_LIMIT * 0.7;
    // hysteresis and a minimum dwell so one noisy reading does not flip the state back and forth
    let alert = state.alert;
    if (!state.alert && over) alert = true;
    if (state.alert && under && t - (state.changedAt ?? 0) > 0.8) alert = false;
    if (alert !== state.alert && t > 0.4) {
      state.changedAt = t;
      state.alert = alert;
      if (alert) {
        state.alerts++;
        writeLog(`Alert · lateral ${lateral.toFixed(2)} metres · heading ${(Math.abs(dyaw) * 57.3).toFixed(0)} degrees`, true);
      } else writeLog(`Clear · lateral ${lateral.toFixed(2)} metres · heading ${(Math.abs(dyaw) * 57.3).toFixed(0)} degrees`);
    }
    if (t >= duration - 0.05 && !state.reported) {
      state.reported = true;
      writeLog(state.alerts ? `${state.alerts} alert${state.alerts > 1 ? "s" : ""} this run` : "No alerts this run");
    }
    if (t < 0.1) state.reported = false;

    gap.position.set(ref.x, 0.03, -ref.y);
    gap.scale.set(Math.max(0.001, Math.hypot(dx, dy)), 1, 1);
    gap.rotation.y = Math.atan2(dy, dx);
    gap.material.color.set(alert ? COLORS.vermilion : COLORS.ink);
    ring.position.set(compared.x, 0.02, -compared.y);
    ring.material.opacity = alert ? 0.55 + 0.45 * Math.sin(time * 9) : 0;
    ring.scale.setScalar(alert ? 1 + 0.06 * Math.sin(time * 9) : 1);

    if (!trailPts.length || Math.hypot(trailPts[trailPts.length - 1][0] - now.x, trailPts[trailPts.length - 1][1] - now.y) > 0.03) {
      trailPts.push([now.x, now.y]);
      if (trailPts.length > 1) {
        trail.geometry.dispose();
        trail.geometry = ribbonGeometry(trailPts, 0.02, 0.005);
      }
    }

    twinLabel.position.set(twinPose.x, HOVER + 0.42, -twinPose.y);
    robotLabel.position.set(now.x, 0, -now.y);
    robotLabel.offsetY = 46;
    robotLabel.el.classList.toggle("tag--truth", alert);
    robotLabel.el.innerHTML = `Robot reading · <b>${lateral.toFixed(2)} metres</b> · ${(Math.abs(dyaw) * 57.3).toFixed(0)} degrees${alert ? " · alert" : ""}`;

    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.1) * 0.05;
    const k = 1 - Math.pow(0.08, dt);
    follow.x = lerp(follow.x, clamp(twinPose.x * 0.62, -1.4, 1.4), k);
    follow.z = lerp(follow.z, target.z - twinPose.y * 0.25, k);
    follow.y = target.y;
    orbit(camera, follow, view.radius, view.az + stage.drag.azimuth + sway, view.el);
  }

  return {
    scene,
    camera,
    update,
    resize: frame,
    dispose() {
      caseControl?.removeEventListener("click", onClick);
      pairControl?.removeEventListener("click", onClick);
    },
  };
}

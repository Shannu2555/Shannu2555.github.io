// Study 01, the warehouse: the map grows from the recorded mapping drive (the laser scanner's
// rays sweep the true walls), then the robot drives the 20-goal route with the selected
// parameters. A stem at each goal is as tall as the true stopping error, four times life size.
import * as THREE from "three";
import { loadJSON } from "../../data.js";
import { COLORS, makeRobot, placeRobot, samplePath, ribbonGeometry, dashedRibbonGeometry, flat, mergeGeometries, circlePoints, clamp, lerp, easeInOut } from "../../gl/kit.js";
import { buildWarehouse, trueGrid } from "../../scenes/warehouse-model.js";

const MAP_SPEED = 24;
const TOUR_SPEED = 13;
const RAYS = 90;
const STEM_SCALE = 4;
const TOLERANCE = { default: 0.25, tuned: 0.05 };

export async function create(ctx, station) {
  const { tags, pointer, raycast, reduced } = ctx;
  const data = await loadJSON("warehouse.json");
  const group = new THREE.Group();
  group.position.copy(station.center);
  const model = buildWarehouse(data, { grow: true });
  group.add(model.group);
  // the warehouse stands 3 cm proud of the world floor and its base top sits 5 mm under the explored
  // floor wash: three surfaces sharing y = 0 used to fight in the depth buffer and flicker
  const LIFT = 0.03;
  model.group.position.y = LIFT;
  const base = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.04, 8.6), new THREE.MeshStandardMaterial({ color: "#e1e4df", roughness: 0.85 }));
  base.position.y = LIFT - 0.005 - 0.02;
  base.receiveShadow = true;
  group.add(base);

  // robot and laser scanner
  const robot = makeRobot({ radius: 0.2 });
  robot.scale.setScalar(1.35);
  model.group.add(robot);
  const grid = trueGrid(data);
  const rayPositions = new Float32Array(RAYS * 6);
  const rayGeometry = new THREE.BufferGeometry();
  rayGeometry.setAttribute("position", new THREE.BufferAttribute(rayPositions, 3));
  const rays = new THREE.LineSegments(rayGeometry, new THREE.LineBasicMaterial({ color: COLORS.intent, transparent: true, opacity: 0.3, depthWrite: false }));
  const hitPositions = new Float32Array(RAYS * 3);
  const hitGeometry = new THREE.BufferGeometry();
  hitGeometry.setAttribute("position", new THREE.BufferAttribute(hitPositions, 3));
  const hits = new THREE.Points(hitGeometry, new THREE.PointsMaterial({ color: COLORS.intent, size: 3.4, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false }));
  rays.frustumCulled = false;
  hits.frustumCulled = false;
  model.group.add(rays, hits);

  // the route trail for the selected parameters
  const control = document.querySelector('[data-control="goals-config"]');
  const readout = document.querySelector("[data-goals-readout]");
  let config = control?.querySelector('[aria-pressed="true"]')?.dataset.value || "default";
  const trails = {};
  for (const name of ["default", "tuned"]) {
    const path = model.runPath(name);
    const points = [];
    for (let n = 0; n < path.length / 3; n++) points.push([path[n * 3], path[n * 3 + 1]]);
    const geometry = ribbonGeometry(points, 0.035, 0.006);
    geometry.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geometry, flat(name === "tuned" ? COLORS.truth : COLORS.graphite, 0.7));
    mesh.renderOrder = 2;
    mesh.visible = false;
    model.group.add(mesh);
    trails[name] = { path, samples: path.length / 3, hz: data.runs[name].hz, mesh, geometry };
  }

  // stems, goal marks and tolerance rings
  const stemGeometry = new THREE.CylinderGeometry(0.022, 0.022, 1, 12);
  stemGeometry.translate(0, 0.5, 0);
  const capGeometry = new THREE.SphereGeometry(0.06, 20, 14);
  const stemMaterial = new THREE.MeshStandardMaterial({ color: COLORS.error, roughness: 0.5 });
  const stemHot = new THREE.MeshStandardMaterial({ color: COLORS.ink, roughness: 0.5 });
  const markGeometry = mergeGeometries([
    ribbonGeometry(circlePoints(0, 0, 0.1, 36), 0.016, 0.005),
    ribbonGeometry([[-0.16, 0], [0.16, 0]], 0.012, 0.005),
    ribbonGeometry([[0, -0.16], [0, 0.16]], 0.012, 0.005),
  ]);
  const markMaterial = flat(COLORS.ink, 0.8);
  const tolGeometry = dashedRibbonGeometry(circlePoints(0, 0, 1, 120), { width: 0.075, dash: 0.16, gap: 0.11, y: 0.006 });
  const tolMaterial = flat(COLORS.verified, 0.9);
  const lineGeometry = new THREE.BoxGeometry(1, 0.01, 0.02);
  lineGeometry.translate(0.5, 0, 0);
  const dotGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18);
  const hitGeometry2 = new THREE.CylinderGeometry(0.3, 0.3, 1, 8);
  hitGeometry2.translate(0, 0.5, 0);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const runs = { default: data.runs.default.goals, tuned: data.runs.tuned.goals };
  const stems = new THREE.Group();
  model.group.add(stems);
  const items = runs.default.map((g, n) => {
    const holder = new THREE.Group();
    holder.position.set(g.gx, 0, -g.gy);
    const mark = new THREE.Mesh(markGeometry, markMaterial);
    const tolerance = new THREE.Mesh(tolGeometry, tolMaterial);
    const stem = new THREE.Mesh(stemGeometry, stemMaterial);
    stem.castShadow = true;
    const cap = new THREE.Mesh(capGeometry, stemMaterial);
    cap.castShadow = true;
    const line = new THREE.Mesh(lineGeometry, stemMaterial);
    const dot = new THREE.Mesh(dotGeometry, stemMaterial);
    const hit = new THREE.Mesh(hitGeometry2, hitMaterial);
    hit.userData.index = n;
    holder.add(mark, tolerance, stem, cap, line, dot, hit);
    stems.add(holder);
    return { n, holder, stem, cap, line, dot, tolerance, hit, current: { err: 0, dx: 0, dy: 0, tol: 0 } };
  });
  const hitTargets = items.map((i) => i.hit);
  const anim = { from: config, to: config, t: 1 };
  const target = (name, n) => {
    const g = runs[name][n];
    return { err: g.err, dx: g.sx - g.gx, dy: g.sy - g.gy, tol: TOLERANCE[name] };
  };
  let grow = 0;
  function applyStems(mix) {
    const e = easeInOut(mix);
    for (const item of items) {
      const a = target(anim.from, item.n);
      const b = target(anim.to, item.n);
      const err = lerp(a.err, b.err, e);
      const dx = lerp(a.dx, b.dx, e);
      const dy = lerp(a.dy, b.dy, e);
      const tol = lerp(a.tol, b.tol, e);
      const h = Math.max(0.002, err * STEM_SCALE * grow);
      item.stem.scale.set(1, h, 1);
      item.cap.position.y = h;
      item.cap.scale.setScalar(Math.max(0.001, grow));
      item.dot.position.set(dx, 0.015, -dy);
      item.line.scale.set(Math.max(0.001, Math.hypot(dx, dy)), 1, 1);
      item.line.rotation.y = Math.atan2(dy, dx);
      item.line.position.y = 0.008;
      item.tolerance.scale.set(tol, 1, tol);
      item.current = { err, dx, dy, tol };
    }
  }
  const describe = (name) => {
    const m = data.runs[name].metrics;
    return `${name === "default" ? "Stock parameters" : "My tuning"} · mean ${m.final_err_mean_cm.toFixed(1)} cm · ${m.within_10cm} of 20 within 10 cm · route ${(m.total_time_s / 60).toFixed(1)} min`;
  };
  if (readout) readout.textContent = describe(config);
  control?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button || button.dataset.value === anim.to) return;
    control.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    anim.from = anim.to;
    anim.to = button.dataset.value;
    anim.t = 0;
    config = anim.to;
    if (readout) readout.textContent = describe(config);
    state.tourT = 0;
    state.phase = state.phase === "mapping" || state.phase === "idle" ? state.phase : "tour";
  });

  // annotations
  const worstTag = tags.add({ title: "", note: "worst stop", side: "right" });
  const hoverTag = tags.add({ title: "", note: "", side: "right" });
  const tourTag = tags.add({ title: "", note: "", side: "left", tone: "intent" });
  const local = new THREE.Vector3();

  // ---------------------------------------------------------------- timeline
  const state = { phase: reduced ? "still" : "idle", mapT: 0, tourT: 0, wait: 0 };
  const mappingSamples = model.mappingPath.length / 3;
  const mappingDuration = (mappingSamples - 1) / data.mapping.hz;
  // At 24x replay speed a ray's hit can jump from one wall to the next between frames; each ray
  // follows its measured length over about 55 ms so the fan sweeps instead of strobing
  const rayLength = new Float32Array(RAYS);
  let raysPrimed = false;

  function setMapping(t, dt = 0) {
    model.uniforms.uTime.value = t;
    const [x, y, yaw] = samplePath(model.mappingPath, 3, t * data.mapping.hz);
    placeRobot(robot, x, y, yaw);
    const follow = raysPrimed ? 1 - Math.exp(-dt * 18) : 1;
    raysPrimed = true;
    // the scan's rays are fixed in the robot's frame, as a 2D lidar's are; they turn only with the
    // robot (spinning the whole fan of thin lines strobed across the floor)
    for (let r = 0; r < RAYS; r++) {
      const a = yaw + (r / RAYS) * Math.PI * 2;
      rayLength[r] += (grid.cast(x, y, a) - rayLength[r]) * follow;
      const d = rayLength[r];
      const hx = x + Math.cos(a) * d;
      const hy = y + Math.sin(a) * d;
      rayPositions.set([x, 0.21, -y, hx, 0.21, -hy], r * 6);
      hitPositions.set([hx, 0.21, -hy], r * 3);
    }
    rayGeometry.attributes.position.needsUpdate = true;
    hitGeometry.attributes.position.needsUpdate = true;
  }

  function setTour(t) {
    const trail = trails[config];
    const f = t * trail.hz;
    const [x, y, yaw] = samplePath(trail.path, 3, f);
    placeRobot(robot, x, y, yaw);
    for (const [name, other] of Object.entries(trails)) other.mesh.visible = name === config;
    trail.geometry.setDrawRange(0, Math.floor(clamp(f, 0, trail.samples - 1)) * 6);
    const goals = runs[config];
    let reached = -1;
    for (let n = 0; n < goals.length; n++) if (t >= goals[n].tEnd) reached = n;
    if (reached >= 0 && t - goals[reached].tEnd < 6) {
      const g = goals[reached];
      tourTag.position.set(g.sx, 0.45, -g.sy);
      model.group.localToWorld(tourTag.position);
      tags.set(tourTag, { title: `Goal ${String(g.n).padStart(2, "0")} · ${(g.err * 100).toFixed(1)} cm`, note: "Nav2 reported success" });
      return true;
    }
    return false;
  }

  if (reduced) {
    model.uniforms.uTime.value = 1e6;
    rays.visible = false;
    hits.visible = false;
    grow = 1;
    setTour(1e6);
  }
  applyStems(1);

  const instance = {
    group,
    update(dt, time, st) {
      const active = st.focus > 0.02;
      if (state.phase === "idle" && active) state.phase = "mapping";
      let showTour = false;
      if (state.phase === "mapping" && active) {
        state.mapT += dt * MAP_SPEED;
        rays.visible = hits.visible = true;
        setMapping(Math.min(state.mapT, mappingDuration), dt);
        if (state.mapT >= mappingDuration) {
          state.phase = "pause";
          state.wait = 0;
        }
      } else if (state.phase === "pause") {
        state.wait += dt;
        const fade = clamp(1 - state.wait / 1.0, 0, 1);
        rays.material.opacity = 0.3 * fade;
        hits.material.opacity = 0.9 * fade;
        if (state.wait > 1.4) {
          rays.visible = hits.visible = false;
          state.phase = "tour";
          state.tourT = 0;
        }
      } else if (state.phase === "tour" && active) {
        state.tourT += dt * TOUR_SPEED;
        const trail = trails[config];
        const duration = (trail.samples - 1) / trail.hz;
        showTour = setTour(Math.min(state.tourT, duration));
        if (state.tourT >= duration + 30) state.tourT = 0;
      }
      if (robot.userData.lidar) robot.userData.lidar.rotation.y += dt * 6;

      // stems rise once the map is built
      const wantGrow = state.phase === "tour" || state.phase === "still" || state.phase === "pause" ? 1 : 0;
      grow += (wantGrow - grow) * (reduced ? 1 : 1 - Math.exp(-dt * 2.5));
      if (anim.t < 1) anim.t = Math.min(1, anim.t + dt / 1.15);
      applyStems(anim.t);

      // hover a stem for its goal
      let hovered = -1;
      if (pointer.over && st.focus > 0.6 && grow > 0.5) {
        const hit = raycast(hitTargets)[0];
        hovered = hit ? hit.object.userData.index : -1;
      }
      items.forEach((item, n) => {
        const hot = n === hovered;
        item.stem.material = hot ? stemHot : stemMaterial;
        item.cap.material = hot ? stemHot : stemMaterial;
      });
      let worst = items[0];
      for (const item of items) if (item.current.err > worst.current.err) worst = item;
      const focusShow = st.focus > 0.6 && grow > 0.6;
      if (hovered >= 0) {
        const item = items[hovered];
        const g = runs[config][hovered];
        local.set(item.holder.position.x, item.current.err * STEM_SCALE + 0.12, item.holder.position.z);
        hoverTag.position.copy(model.group.localToWorld(local));
        tags.set(hoverTag, { title: `Goal ${String(g.n).padStart(2, "0")} · ${(g.err * 100).toFixed(1)} cm`, note: "Nav2 reported success" });
      }
      tags.show(hoverTag, focusShow && hovered >= 0);
      local.set(worst.holder.position.x, worst.current.err * STEM_SCALE + 0.1, worst.holder.position.z);
      worstTag.position.copy(model.group.localToWorld(local));
      tags.set(worstTag, { title: `${(worst.current.err * 100).toFixed(1)} cm`, note: "worst stop" });
      tags.show(worstTag, focusShow && hovered < 0);
      tags.show(tourTag, showTour && st.focus > 0.6 && hovered < 0);
      instance.wantsAim = hovered >= 0;
    },
  };
  return instance;
}

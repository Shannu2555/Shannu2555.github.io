// Fig. 1: twenty pick locations, each with a stem as tall as the robot's true stopping
// error (x4), the goal tolerance Nav2 checked against, and the real stopping point.
import * as THREE from "three";
import { loadJSON } from "../data.js";
import {
  COLORS, addRig, shadowCatcher, makeRobot, placeRobot, ribbonGeometry, dashedRibbonGeometry, flat,
  mergeGeometries, circlePoints, orbit, fitRadius, lerp, easeInOut,
} from "../gl/kit.js";
import { buildWarehouse } from "./warehouse-model.js";

const STEM_SCALE = 4;
const TOLERANCE = { default: 0.25, tuned: 0.05 };

export default async function goalsScene(stage) {
  const data = await loadJSON("warehouse.json");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, stage.width / stage.height, 0.5, 200);
  const model = buildWarehouse(data, { grow: false });
  scene.add(model.group);
  addRig(scene, { span: 15, mapSize: 2048 });
  scene.add(shadowCatcher(40, 30, { opacity: 0.15 }));

  const robot = makeRobot({ radius: 0.2 });
  placeRobot(robot, 1.0, 1.0, 0);
  model.group.add(robot);

  const control = document.querySelector('[data-control="goals-config"]');
  const readout = document.querySelector("[data-goals-readout]");
  let config = control?.querySelector('[aria-pressed="true"]')?.dataset.value || "default";

  // ---------------------------------------------------------------- per-goal pieces
  const stemGeometry = new THREE.CylinderGeometry(0.022, 0.022, 1, 12);
  stemGeometry.translate(0, 0.5, 0);
  const capGeometry = new THREE.SphereGeometry(0.06, 20, 14);
  const stemMaterial = new THREE.MeshStandardMaterial({ color: COLORS.vermilion, roughness: 0.55 });
  const stemHot = new THREE.MeshStandardMaterial({ color: COLORS.ink, roughness: 0.5 });
  const markGeometry = mergeGeometries([
    ribbonGeometry(circlePoints(0, 0, 0.1, 36), 0.016, 0.005),
    ribbonGeometry([[-0.16, 0], [0.16, 0]], 0.012, 0.005),
    ribbonGeometry([[0, -0.16], [0, 0.16]], 0.012, 0.005),
  ]);
  const markMaterial = flat(COLORS.ink, 0.8);
  const tolGeometry = dashedRibbonGeometry(circlePoints(0, 0, 1, 120), { width: 0.075, dash: 0.16, gap: 0.11, y: 0.006 });
  const tolMaterial = flat(COLORS.blue, 0.9);
  const lineGeometry = new THREE.BoxGeometry(1, 0.01, 0.02);
  lineGeometry.translate(0.5, 0, 0);
  const dotGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18);
  const hitGeometry = new THREE.CylinderGeometry(0.3, 0.3, 1, 8);
  hitGeometry.translate(0, 0.5, 0);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

  const runs = { default: data.runs.default.goals, tuned: data.runs.tuned.goals };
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
    dot.castShadow = true;
    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.userData.index = n;
    holder.add(mark, tolerance, stem, cap, line, dot, hit);
    model.group.add(holder);
    return { n, holder, stem, cap, line, dot, tolerance, hit, current: { err: 0, dx: 0, dy: 0, tol: 0 } };
  });

  const hoverLabel = stage.labels.add("", "tag--box");
  hoverLabel.visible = false;
  const worstLabel = stage.labels.add("", "tag--truth");

  // ---------------------------------------------------------------- transitions between configs
  const anim = { from: config, to: config, t: 1 };
  function target(name, n) {
    const g = runs[name][n];
    return { err: g.err, dx: g.sx - g.gx, dy: g.sy - g.gy, tol: TOLERANCE[name] };
  }
  function apply(mix) {
    for (const item of items) {
      const a = target(anim.from, item.n);
      const b = target(anim.to, item.n);
      const e = easeInOut(mix);
      const err = lerp(a.err, b.err, e);
      const dx = lerp(a.dx, b.dx, e);
      const dy = lerp(a.dy, b.dy, e);
      const tol = lerp(a.tol, b.tol, e);
      const h = Math.max(0.002, err * STEM_SCALE);
      item.stem.scale.set(1, h, 1);
      item.cap.position.y = h;
      item.dot.position.set(dx, 0.015, -dy);
      item.line.scale.set(Math.max(0.001, Math.hypot(dx, dy)), 1, 1);
      item.line.rotation.y = Math.atan2(dy, dx);
      item.line.position.y = 0.008;
      // the ring geometry has radius 1; its dashes scale with it, its width shrinks to stay ~2 cm wide
      item.tolerance.scale.set(tol, 1, tol);
      item.tolerance.material = tolMaterial;
      item.current = { err, dx, dy, tol };
    }
  }
  apply(1);

  function describe(name) {
    const m = data.runs[name].metrics;
    return `${name === "default" ? "Stock parameters" : "My tuning"} · mean ${m.final_err_mean_cm.toFixed(1)} centimetres · ${m.within_10cm} of 20 within 10 centimetres · route ${(m.total_time_s / 60).toFixed(1)} minutes`;
  }
  if (readout) readout.textContent = describe(config);

  function setConfig(name) {
    if (name === anim.to) return;
    anim.from = anim.to;
    anim.to = name;
    anim.t = 0;
    config = name;
    if (readout) readout.textContent = describe(name);
  }
  const onClick = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    control.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    setConfig(button.dataset.value);
  };
  control?.addEventListener("click", onClick);

  // ---------------------------------------------------------------- hover
  const raycaster = new THREE.Raycaster();
  const hitTargets = items.map((i) => i.hit);
  let hovered = -1;

  // ---------------------------------------------------------------- camera
  const center = new THREE.Vector3(0, 0.3, 0);
  const view = { az: -0.34, el: 0.8, radius: 22 };
  const bounds = new THREE.Box3(new THREE.Vector3(-6.1, 0, -4.1), new THREE.Vector3(6.1, 1.0, 4.1));
  function frame() {
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    view.radius = fitRadius(camera, center, bounds, view.az, view.el, 0.96);
  }
  frame();

  function update(dt, time) {
    if (anim.t < 1) {
      anim.t = Math.min(1, anim.t + dt / 1.15);
      apply(anim.t);
    }
    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.09) * 0.05;
    orbit(camera, center, view.radius, view.az + stage.drag.azimuth + sway, view.el);

    // worst stop label
    let worst = items[0];
    for (const item of items) if (item.current.err > worst.current.err) worst = item;
    worstLabel.position.set(worst.holder.position.x - 6, worst.current.err * STEM_SCALE + 0.16, worst.holder.position.z + 4);
    worstLabel.el.innerHTML = `<b>${(worst.current.err * 100).toFixed(1)} centimetres</b> · worst stop`;

    // hover
    if (stage.hovering && !stage.drag.active) {
      raycaster.setFromCamera(stage.pointer, camera);
      const hit = raycaster.intersectObjects(hitTargets, false)[0];
      hovered = hit ? hit.object.userData.index : -1;
    } else hovered = -1;
    items.forEach((item, n) => {
      const hot = n === hovered;
      item.stem.material = hot ? stemHot : stemMaterial;
      item.cap.material = hot ? stemHot : stemMaterial;
    });
    if (hovered >= 0) {
      const item = items[hovered];
      const g = runs[config][hovered];
      hoverLabel.visible = true;
      hoverLabel.position.set(item.holder.position.x - 6, item.current.err * STEM_SCALE + 0.2, item.holder.position.z + 4);
      hoverLabel.el.innerHTML = `Goal ${String(g.n).padStart(2, "0")} · <b>${(g.err * 100).toFixed(1)} centimetres</b> <small>Navigation 2 reported success</small>`;
      worstLabel.visible = hovered !== items.indexOf(worst);
      stage.element.style.cursor = "pointer";
    } else {
      hoverLabel.visible = false;
      worstLabel.visible = true;
      stage.element.style.cursor = "";
    }
  }

  return {
    scene,
    camera,
    update,
    resize: frame,
    dispose() {
      control?.removeEventListener("click", onClick);
    },
  };
}

// Builds feature (runs in the browser, not recorded data): a myCobot-like six-axis arm taps out
// a typed word in six-dot Braille. Base yaw, shoulder and elbow come from planar two-link
// inverse kinematics; the wrist pitch keeps the stylus vertical.
import * as THREE from "three";
import { COLORS, addRig, shadowCatcher, material, orbit, fitRadius, clamp, lerp, easeInOut } from "../gl/kit.js";

const BRAILLE = {
  A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5], F: [1, 2, 4], G: [1, 2, 4, 5], H: [1, 2, 5], I: [2, 4], J: [2, 4, 5],
  K: [1, 3], L: [1, 2, 3], M: [1, 3, 4], N: [1, 3, 4, 5], O: [1, 3, 5], P: [1, 2, 3, 4], Q: [1, 2, 3, 4, 5], R: [1, 2, 3, 5],
  S: [2, 3, 4], T: [2, 3, 4, 5], U: [1, 3, 6], V: [1, 2, 3, 6], W: [2, 4, 5, 6], X: [1, 3, 4, 6], Y: [1, 3, 4, 5, 6], Z: [1, 3, 5, 6],
};

// link lengths in metres (myCobot-like proportions)
const SHOULDER_H = 0.135;
const L1 = 0.13;
const L2 = 0.122;
const TOOL = 0.118;
const DOT_PITCH = 0.013;
const CELL_PITCH = 0.034;
const PLATE_X = 0.165;
const PLATE_TOP = 0.014;

export default async function brailleScene(stage) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, stage.width / stage.height, 0.01, 20);
  const rig = addRig(scene, { span: 1.1, mapSize: 2048, keyIntensity: 2.5, hemi: 1.3, from: [-0.2, 0.95, 0.75] });
  rig.hemiLight.groundColor.set("#4a5f86");
  scene.add(shadowCatcher(4, 4, { color: "#020a1a", opacity: 0.42 }));

  const bone = material("bone");
  const ink = material("ink");
  const shade = new THREE.MeshStandardMaterial({ color: "#dcd6cb", roughness: 0.85 });
  const cap = new THREE.MeshStandardMaterial({ color: "#a7a39b", roughness: 0.5 });
  const red = material("vermilion");

  // ---------------------------------------------------------------- arm
  const arm = new THREE.Group();
  scene.add(arm);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.018, 48), ink);
  foot.position.y = 0.009;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.1, 48), bone);
  column.position.y = 0.068;
  arm.add(foot, column);

  const yaw = new THREE.Group();
  yaw.position.y = 0.118;
  arm.add(yaw);
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 40), shade);
  turret.position.y = 0.0;
  yaw.add(turret);

  const shoulder = new THREE.Group();
  shoulder.position.y = SHOULDER_H - 0.118;
  yaw.add(shoulder);
  const joint = (r, len, mat = bone) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 36), mat);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  shoulder.add(joint(0.034, 0.08));
  const capL = joint(0.02, 0.0815, cap);
  shoulder.add(capL);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(L1, 0.042, 0.05), bone);
  upper.position.x = L1 / 2;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.x = L1;
  shoulder.add(elbow);
  elbow.add(joint(0.03, 0.07, shade));
  elbow.add(joint(0.017, 0.0715, cap));
  const fore = new THREE.Mesh(new THREE.BoxGeometry(L2, 0.036, 0.044), bone);
  fore.position.x = L2 / 2;
  elbow.add(fore);

  const wrist = new THREE.Group();
  wrist.position.x = L2;
  elbow.add(wrist);
  wrist.add(joint(0.025, 0.06, shade));
  wrist.add(joint(0.014, 0.0615, cap));
  const wristLink = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 32), bone);
  wristLink.rotation.z = Math.PI / 2;
  wristLink.position.x = 0.03;
  wrist.add(wristLink);
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.016, 28), ink);
  flange.rotation.z = Math.PI / 2;
  flange.position.x = 0.062;
  wrist.add(flange);
  const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, TOOL - 0.07, 16), bone);
  stylus.rotation.z = Math.PI / 2;
  stylus.position.x = 0.07 + (TOOL - 0.07) / 2;
  wrist.add(stylus);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 16, 12), red);
  tip.position.x = TOOL;
  wrist.add(tip);
  arm.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // ---------------------------------------------------------------- plate and dots
  const plateGroup = new THREE.Group();
  scene.add(plateGroup);
  let cells = [];

  function solve(tx, ty, tz) {
    const theta1 = Math.atan2(-tz, tx);
    const rr = Math.hypot(tx, tz);
    const wx = rr;
    const wy = ty + TOOL - SHOULDER_H;
    const d = clamp(Math.hypot(wx, wy), 0.02, L1 + L2 - 1e-4);
    const cos3 = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
    const theta3 = -Math.acos(cos3); // elbow up
    const theta2 = Math.atan2(wy, wx) - Math.atan2(L2 * Math.sin(theta3), L1 + L2 * Math.cos(theta3));
    const theta4 = -Math.PI / 2 - (theta2 + theta3);
    return [theta1, theta2, theta3, theta4];
  }
  function pose(angles) {
    yaw.rotation.y = angles[0];
    shoulder.rotation.z = angles[1];
    elbow.rotation.z = angles[2];
    wrist.rotation.z = angles[3];
  }

  function dotPosition(cellIndex, dot, count) {
    const col = dot <= 3 ? 0 : 1;
    const row = (dot - 1) % 3;
    const width = (count - 1) * CELL_PITCH;
    const z = width / 2 - cellIndex * CELL_PITCH - col * DOT_PITCH + DOT_PITCH / 2;
    const x = PLATE_X - DOT_PITCH + row * DOT_PITCH;
    return new THREE.Vector3(x, PLATE_TOP, z);
  }

  const dotGeometry = new THREE.SphereGeometry(0.0046, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pitGeometry = new THREE.RingGeometry(0.0028, 0.0042, 20);
  const pitMaterial = new THREE.MeshBasicMaterial({ color: "#b9b0a1" });
  const dotMaterial = new THREE.MeshStandardMaterial({ color: COLORS.bone, roughness: 0.6 });
  const hotMaterial = material("vermilion");

  function layout(word) {
    plateGroup.clear();
    const count = Math.max(1, word.length);
    const width = Math.max(0.12, (count - 1) * CELL_PITCH + 0.06);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.075, PLATE_TOP, width), bone);
    plate.position.set(PLATE_X, PLATE_TOP / 2, 0);
    plate.castShadow = true;
    plate.receiveShadow = true;
    plateGroup.add(plate);
    cells = [...word].map((ch, i) => {
      const dots = BRAILLE[ch] || [];
      const meshes = {};
      for (let dnum = 1; dnum <= 6; dnum++) {
        const p = dotPosition(i, dnum, count);
        const pit = new THREE.Mesh(pitGeometry, pitMaterial);
        pit.rotation.x = -Math.PI / 2;
        pit.position.set(p.x, PLATE_TOP + 0.0004, p.z);
        plateGroup.add(pit);
        if (dots.includes(dnum)) {
          const dot = new THREE.Mesh(dotGeometry, dotMaterial);
          dot.position.copy(p);
          dot.scale.set(1, 0.02, 1);
          dot.castShadow = true;
          plateGroup.add(dot);
          meshes[dnum] = dot;
        }
      }
      return { ch, dots, meshes };
    });
  }

  // ---------------------------------------------------------------- sequence
  const form = document.querySelector("[data-braille-form]");
  const input = form?.querySelector("input");
  const readout = document.querySelector("[data-braille-readout]");
  const home = new THREE.Vector3(0.12, 0.09, 0);
  let plan = [];
  let step = 0;
  let stepT = 0;
  let from = home.clone();
  let current = home.clone();
  let pops = [];

  function build(wordRaw) {
    const word = (wordRaw || "ROBOT").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "ROBOT";
    layout(word);
    plan = [];
    pops = [];
    cells.forEach((cell, i) => {
      const count = cells.length;
      cell.dots.forEach((dnum) => {
        const p = dotPosition(i, dnum, count);
        const above = p.clone().add(new THREE.Vector3(0, 0.028, 0));
        const touch = p.clone().add(new THREE.Vector3(0, 0.004, 0));
        plan.push({ to: above, dur: 0.34, cell: i, dot: dnum });
        plan.push({ to: touch, dur: 0.16, cell: i, dot: dnum, press: true });
        plan.push({ to: above, dur: 0.14, cell: i, dot: dnum });
      });
    });
    plan.push({ to: home.clone(), dur: 0.8, cell: -1 });
    plan.push({ to: home.clone(), dur: 1.6, cell: -1 });
    step = 0;
    stepT = 0;
    from = current.clone();
    if (stage.reducedMotion) {
      cells.forEach((cell) => Object.values(cell.meshes).forEach((m) => m.scale.set(1, 1, 1)));
      if (readout) readout.textContent = `${word} in six-dot Braille`;
    }
    return word;
  }

  const onSubmit = (event) => {
    event.preventDefault();
    const word = build(input?.value);
    if (input) input.value = word;
  };
  form?.addEventListener("submit", onSubmit);
  build(input?.value);
  pose(solve(home.x, home.y, home.z));

  // ---------------------------------------------------------------- camera
  const view = { az: 0.95, el: 0.5, radius: 0.78 };
  const target = new THREE.Vector3(0.1, 0.1, 0);
  const fitPoints = [
    new THREE.Vector3(-0.075, 0, 0), new THREE.Vector3(0.2, 0, -0.15), new THREE.Vector3(0.2, 0, 0.15),
    new THREE.Vector3(0.13, 0, -0.15), new THREE.Vector3(0.13, 0, 0.15), new THREE.Vector3(0, 0.33, 0), new THREE.Vector3(0.1, 0.3, 0),
  ];
  function frame() {
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    view.radius = fitRadius(camera, target, fitPoints, view.az, view.el, 0.97);
  }
  frame();

  const lastWord = { value: "" };
  function update(dt, time) {
    if (!stage.reducedMotion && plan.length) {
      stepT += dt;
      const s = plan[step];
      const u = clamp(stepT / s.dur, 0, 1);
      current.lerpVectors(from, s.to, easeInOut(u));
      if (u >= 1) {
        if (s.press) {
          const mesh = cells[s.cell]?.meshes[s.dot];
          if (mesh) pops.push({ mesh, t: 0 });
        }
        from = s.to.clone();
        step++;
        stepT = 0;
        if (step >= plan.length) {
          // replay the word after a pause, flattening the dots again
          step = 0;
          cells.forEach((cell) => Object.values(cell.meshes).forEach((m) => m.scale.set(1, 0.02, 1)));
        }
      }
      const active = plan[step];
      if (readout && active && active.cell >= 0) {
        const cell = cells[active.cell];
        const text = `Letter ${cell.ch} · dots ${cell.dots.join(" ")} · now dot ${active.dot}`;
        if (text !== lastWord.value) {
          readout.textContent = text;
          lastWord.value = text;
        }
      }
      pose(solve(current.x, current.y, current.z));
    }
    for (const p of pops) {
      p.t += dt;
      const u = clamp(p.t / 0.35, 0, 1);
      p.mesh.scale.set(1, lerp(0.02, 1, easeInOut(u)), 1);
      p.mesh.material = u < 1 ? hotMaterial : dotMaterial;
    }
    pops = pops.filter((p) => p.t < 0.4);

    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.15) * 0.06;
    orbit(camera, target, view.radius, view.az + stage.drag.azimuth + sway, view.el);
  }

  return {
    scene,
    camera,
    update,
    resize: frame,
    dispose() {
      form?.removeEventListener("submit", onSubmit);
    },
  };
}

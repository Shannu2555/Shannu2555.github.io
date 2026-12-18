// Fig. 3: five laps stacked in time. Height is time; the red helix is Gazebo's ground truth,
// pale blue is wheel odometry, blue is the EKF fusing wheels with the IMU gyro.
// A ranging pole marks the laps; a translucent plane shows "now" with the error lines.
import * as THREE from "three";
import { loadJSON, decodeI16 } from "../data.js";
import {
  COLORS, addRig, shadowCatcher, tubeGeometry, dashedRibbonGeometry, flat, orbit, fitRadius, clamp, lerp, easeInOut, material,
} from "../gl/kit.js";

const TOWER = 3.0; // metres of height for the full run
const PLAY_SPEED = 9;

function roundedSquare(side = 3, radius = 0.6, spacing = 0.02) {
  const h = side / 2;
  const r = radius;
  const pts = [];
  const line = (x0, y0, x1, y1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / spacing));
    for (let i = 0; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  };
  const arc = (cx, cy, a0) => {
    const n = Math.max(1, Math.round((r * Math.PI) / 2 / spacing));
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  line(0, 0, h - r, 0);
  arc(h - r, r, -Math.PI / 2);
  line(h, r, h, side - r);
  arc(h - r, side - r, 0);
  line(h - r, side, -h + r, side);
  arc(-h + r, side - r, Math.PI / 2);
  line(-h, side - r, -h, r);
  arc(-h + r, r, Math.PI);
  line(-h + r, 0, 0, 0);
  pts.push([0, 0]);
  return pts;
}

export default async function fusionScene(stage) {
  const data = await loadJSON("fusion.json");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, stage.width / stage.height, 0.1, 100);
  addRig(scene, { span: 10, mapSize: 2048, from: [-0.55, 1.0, 0.45] });
  scene.add(shadowCatcher(30, 30, { opacity: 0.14 }));
  const flatUniform = { value: 0 };
  const view = { az: -0.6, el: 0.42, radius: 13, planRadius: 12 };
  const target = new THREE.Vector3(0.2, 1.3, 0);
  const planTarget = new THREE.Vector3(0.2, 0, 0);

  const floorControl = document.querySelector('[data-control="fusion-floor"]');
  const viewControl = document.querySelector('[data-control="fusion-view"]');
  const playButton = document.querySelector('[data-control="fusion-play"]');
  const slider = document.querySelector('[data-control="fusion-time"]');
  const readout = document.querySelector("[data-fusion-readout]");

  // The route is centred on (0, 1.5); the model is shifted so that point sits at the origin.
  const root = new THREE.Group();
  root.position.set(0, 0, 1.5);
  scene.add(root);
  const stack = new THREE.Group(); // gets squashed for the plan view
  root.add(stack);

  // floor: rounded-square reference and the icy patch
  const route = new THREE.Mesh(dashedRibbonGeometry(roundedSquare(), { width: 0.03, dash: 0.1, gap: 0.07, y: 0.004 }), flat(COLORS.blue, 0.9));
  root.add(route);
  const patch = data.patch;
  const ice = new THREE.Mesh(
    new THREE.BoxGeometry(patch.size, 0.012, patch.size),
    new THREE.MeshPhysicalMaterial({ color: COLORS.ice, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.92 }),
  );
  ice.position.set(patch.cx, 0.006, -patch.cy);
  ice.receiveShadow = true;
  root.add(ice);
  const iceLabel = stage.labels.add(`Icy patch <small>· friction ${patch.mu}</small>`, "tag--box");
  iceLabel.position.set(patch.cx + patch.size / 2, 0.02, -(patch.cy - patch.size / 2) + 1.5);
  iceLabel.offsetX = stage.width < 560 ? 0 : 58;
  iceLabel.offsetY = 30;

  // ranging pole: one red/white band per lap, standing at the start point
  const pole = new THREE.Group();
  const bandH = TOWER / 5;
  for (let lap = 0; lap < 5; lap++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, bandH, 16), lap % 2 === 0 ? material("vermilion") : material("bone"));
    band.position.y = bandH * (lap + 0.5);
    band.castShadow = true;
    pole.add(band);
  }
  const shoe = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 16), material("ink"));
  shoe.rotation.x = Math.PI;
  shoe.position.y = -0.02;
  pole.add(shoe);
  pole.position.set(-0.3, 0, 0.25);
  stack.add(pole);
  const lapLabels = [];
  for (let lap = 1; lap <= 5; lap++) {
    const label = stage.labels.add(`Lap ${lap}`, "");
    label.position.set(-0.3, bandH * (lap - 0.5), 1.75);
    label.offsetX = -34;
    label.offsetY = 8;
    label.el.style.color = "var(--ink-2)";
    lapLabels.push(label);
  }

  // estimate tubes
  const series = [
    { key: "truth", column: 0, color: COLORS.vermilion, radius: 0.026, name: "Ground truth" },
    { key: "wheel", column: 1, color: "#a9bdeb", radius: 0.017, name: "Wheel odometry" },
    { key: "fused", column: 3, color: "#2f63e0", radius: 0.024, name: "Extended Kalman filter · wheels and inertial measurement unit" },
  ];
  let built = null;
  const nowGroup = new THREE.Group();
  stack.add(nowGroup);
  // "now": a thin square frame around the route at the current time's height
  const nowPlane = new THREE.Group();
  const nowFill = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  nowFill.rotation.x = -Math.PI / 2;
  const nowEdge = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints([[-1.95, -1.95], [1.95, -1.95], [1.95, 1.95], [-1.95, 1.95]].map(([x, z]) => new THREE.Vector3(x, 0, z))),
    new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.45 }),
  );
  nowPlane.add(nowFill, nowEdge);
  nowPlane.position.z = -1.5;
  nowGroup.add(nowPlane);
  const dots = series.map((s) => {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 12), new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.4 }));
    dot.castShadow = true;
    nowGroup.add(dot);
    return dot;
  });
  const errLines = [1, 2].map((n) => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: n === 1 ? "#7d93cc" : "#2f63e0", dashSize: 0.06, gapSize: 0.04 }));
    line.frustumCulled = false;
    nowGroup.add(line);
    return line;
  });
  const errLabels = [1, 2].map(() => stage.labels.add("", "tag--box"));

  function build(key) {
    if (built) {
      built.tubes.forEach((t) => {
        stack.remove(t.mesh);
        t.mesh.geometry.dispose();
      });
    }
    const run = data.runs[key];
    const values = decodeI16(run.data);
    const n = run.samples;
    const tubes = series.map((s, layer) => {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(new THREE.Vector3(values[i * 8 + s.column * 2], (i / (n - 1)) * TOWER, -values[i * 8 + s.column * 2 + 1]));
      const radial = 7;
      const geometry = tubeGeometry(pts, s.radius, radial);
      const centerY = new Float32Array(n * radial);
      for (let i = 0; i < n; i++) centerY.fill(pts[i].y, i * radial, i * radial + radial);
      geometry.setAttribute("aCenterY", new THREE.BufferAttribute(centerY, 1));
      const tubeMaterial = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.55 });
      const planHeight = [0.07, 0.02, 0.045][layer]; // truth on top in the plan view
      tubeMaterial.onBeforeCompile = (shader) => {
        shader.uniforms.uFlat = flatUniform;
        shader.uniforms.uPlanY = { value: planHeight };
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aCenterY;\nuniform float uFlat;\nuniform float uPlanY;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += mix(0.0, uPlanY - aCenterY, uFlat);");
      };
      tubeMaterial.customProgramCacheKey = () => `tube-flat-${layer}`;
      const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depthMaterial.onBeforeCompile = tubeMaterial.onBeforeCompile;
      depthMaterial.customProgramCacheKey = () => `tube-flat-depth-${layer}`;
      const mesh = new THREE.Mesh(geometry, tubeMaterial);
      mesh.customDepthMaterial = depthMaterial;
      mesh.castShadow = true;
      stack.add(mesh);
      return { mesh, geometry, pts, s };
    });
    ice.visible = key === "icy";
    iceLabel.visible = key === "icy";
    const bounds = new THREE.Box3();
    for (const tube of tubes) for (const p of tube.pts) bounds.expandByPoint(p);
    bounds.expandByPoint(new THREE.Vector3(-1.7, 0, 0.3));
    bounds.expandByPoint(new THREE.Vector3(1.7, TOWER, -3.2));
    bounds.translate(root.position);
    // fit the camera to what is actually drawn, not to the empty corners of the bounding box
    const keyPoints = [];
    for (const tube of tubes) for (let i = 0; i < tube.pts.length; i += 25) keyPoints.push(tube.pts[i].clone().add(root.position));
    keyPoints.push(new THREE.Vector3(-0.3, TOWER + 0.15, 1.75));
    for (const h of [0, TOWER]) {
      for (const [x, z] of [[-1.95, -1.95], [1.95, -1.95], [1.95, 1.95], [-1.95, 1.95]]) keyPoints.push(new THREE.Vector3(x, h, z));
    }
    built = { key, run, values, n, tubes, duration: run.duration, bounds, keyPoints };
    frame();
  }

  function setTime(t) {
    const run = built.run;
    const f = clamp((t / built.duration) * (built.n - 1), 0, built.n - 1);
    const i = Math.floor(f);
    const j = Math.min(built.n - 1, i + 1);
    const u = f - i;
    for (const tube of built.tubes) tube.geometry.setDrawRange(0, Math.max(0, i) * tube.geometry.userData.indicesPerSample);
    const height = (f / (built.n - 1)) * TOWER;
    const flatMix = easeInOut(viewState.mix);
    nowPlane.position.y = lerp(height, 0.01, flatMix);
    const pos = built.tubes.map((tube) => {
      const p = new THREE.Vector3().lerpVectors(tube.pts[i], tube.pts[j], u);
      p.y = lerp(p.y, 0.12, flatMix);
      return p;
    });
    pos.forEach((p, k) => dots[k].position.copy(p));
    [1, 2].forEach((k, n) => {
      const attr = errLines[n].geometry.attributes.position;
      attr.setXYZ(0, pos[0].x, pos[0].y + 0.01, pos[0].z);
      attr.setXYZ(1, pos[k].x, pos[k].y + 0.01, pos[k].z);
      attr.needsUpdate = true;
      errLines[n].computeLineDistances();
      const dist = Math.hypot(pos[k].x - pos[0].x, pos[k].z - pos[0].z);
      const label = errLabels[n];
      label.position.copy(pos[k]).add(root.position);
      label.position.y = pos[k].y + 0.18;
      label.el.innerHTML = `${n === 0 ? "Wheels" : "Fused"} <b>${dist.toFixed(2)} metres</b> off`;
      label.el.style.borderColor = n === 0 ? "#6d86c4" : COLORS.blue;
    });
    const lap = Math.min(5, Math.floor((f / (built.n - 1)) * 5) + 1);
    if (readout) readout.textContent = `Lap ${lap} of 5 · ${(f / run.hz).toFixed(0)} seconds`;
    if (slider && !clock.scrubbing) slider.value = String(Math.round((t / built.duration) * 1000));
  }

  // ---------------------------------------------------------------- view mode
  const viewState = { mode: viewControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "tower", mix: 0, from: 0, to: 0, t: 1 };
  viewState.mix = viewState.mode === "plan" ? 1 : 0;
  viewState.to = viewState.mix;
  function applyView() {
    const m = easeInOut(viewState.mix);
    flatUniform.value = m;
    lapLabels.forEach((l) => (l.visible = m < 0.5));
    nowPlane.visible = m < 0.98;
    pole.visible = m < 0.98;
  }

  // ---------------------------------------------------------------- controls
  const clock = { t: 0, playing: !stage.reducedMotion, scrubbing: false };
  const onFloor = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    floorControl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    build(button.dataset.value);
    setTime(clock.t);
  };
  const onView = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    viewControl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    viewState.from = viewState.mix;
    viewState.to = button.dataset.value === "plan" ? 1 : 0;
    viewState.t = 0;
  };
  function syncPlay() {
    playButton?.setAttribute("aria-pressed", String(clock.playing));
    const label = playButton?.querySelector(".play__text");
    if (label) label.textContent = clock.playing ? "Pause" : "Play";
  }
  const onPlay = () => {
    clock.playing = !clock.playing;
    syncPlay();
  };
  const onInput = () => {
    clock.scrubbing = true;
    clock.playing = false;
    syncPlay();
    clock.t = (Number(slider.value) / 1000) * built.duration;
    setTime(clock.t);
  };
  const onChange = () => (clock.scrubbing = false);
  floorControl?.addEventListener("click", onFloor);
  viewControl?.addEventListener("click", onView);
  playButton?.addEventListener("click", onPlay);
  slider?.addEventListener("input", onInput);
  slider?.addEventListener("change", onChange);
  syncPlay();

  build(floorControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "icy");
  clock.t = stage.reducedMotion ? built.duration : 0;
  applyView();
  setTime(clock.t);

  // ---------------------------------------------------------------- camera
  function frame() {
    if (!built) return;
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    const b = built.bounds;
    target.set((b.min.x + b.max.x) / 2, TOWER * 0.42, (b.min.z + b.max.z) / 2);
    planTarget.set(target.x, 0, target.z);
    view.radius = fitRadius(camera, target, built.keyPoints, view.az, view.el, 0.9);
    const flatPoints = built.keyPoints.map((p) => new THREE.Vector3(p.x, 0, p.z));
    view.planRadius = fitRadius(camera, planTarget, flatPoints, 0, 1.32, 0.88);
  }

  let hold = 0;
  function update(dt, time) {
    if (viewState.t < 1) {
      viewState.t = Math.min(1, viewState.t + dt / 1.2);
      viewState.mix = lerp(viewState.from, viewState.to, viewState.t);
      applyView();
      setTime(clock.t);
    }
    if (clock.playing) {
      if (clock.t >= built.duration) {
        hold += dt;
        if (hold > 3) {
          hold = 0;
          clock.t = 0;
        }
      } else clock.t = Math.min(built.duration, clock.t + dt * PLAY_SPEED);
      setTime(clock.t);
    }
    const m = easeInOut(viewState.mix);
    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.1) * 0.06;
    const aim = new THREE.Vector3().lerpVectors(target, planTarget, m);
    orbit(camera, aim, lerp(view.radius, view.planRadius, m), view.az * (1 - m) + stage.drag.azimuth + sway * (1 - m), lerp(view.el, 1.32, m));
  }

  return {
    scene,
    camera,
    update,
    resize: frame,
    dispose() {
      floorControl?.removeEventListener("click", onFloor);
      viewControl?.removeEventListener("click", onView);
      playButton?.removeEventListener("click", onPlay);
      slider?.removeEventListener("input", onInput);
      slider?.removeEventListener("change", onChange);
    },
  };
}

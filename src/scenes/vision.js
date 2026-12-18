// Fig. 4: the technical track under the difficult-light field for seed 1 (rebuilt from the
// simulator's own shadow and glare model), the twelve recorded laps, red pins where runs left
// the line, and a replay of one run with the camera's bird's-eye window.
import * as THREE from "three";
import { loadJSON, loadImage, decodeI16 } from "../data.js";
import {
  COLORS, addRig, shadowCatcher, ribbonGeometry, flat, material, orbit, fitRadius, lerp,
} from "../gl/kit.js";

const PX_PER_M = 220;

function makeWaffle() {
  // TurtleBot3 Waffle Pi-like footprint: 0.28 m x 0.31 m, camera mast at the front edge.
  const g = new THREE.Group();
  const bone = material("bone");
  const ink = material("ink");
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.3), bone);
  base.position.y = 0.06;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.28), bone);
  deck.position.y = 0.15;
  const posts = new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6);
  for (const [x, z] of [[-0.11, -0.12], [0.11, -0.12], [-0.11, 0.12], [0.11, 0.12]]) {
    const p = new THREE.Mesh(posts, ink);
    p.position.set(x, 0.105, z);
    g.add(p);
  }
  const wheelG = new THREE.CylinderGeometry(0.033, 0.033, 0.03, 20);
  wheelG.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wheelG, ink);
    w.position.set(0.02, 0.033, side * 0.155);
    g.add(w);
  }
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), ink);
  mast.position.set(0.135, 0.16, 0);
  const cam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.06), material("vermilion"));
  cam.position.set(0.15, 0.26, 0);
  cam.rotation.z = -Math.PI / 4;
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 18), ink);
  lidar.position.set(-0.04, 0.172, 0);
  g.add(base, deck, mast, cam, lidar);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function makeFlag() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.32, 8), material("ink"));
  pole.position.y = 0.16;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.13, -0.045);
  shape.lineTo(0, -0.09);
  shape.closePath();
  const cloth = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: COLORS.vermilion, side: THREE.DoubleSide, roughness: 0.6 }));
  cloth.position.y = 0.32;
  g.add(pole, cloth);
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}

export default async function visionScene(stage) {
  const [data, lightImage] = await Promise.all([loadJSON("vision.json"), loadImage("vision_light_technical_s1.png")]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, stage.width / stage.height, 0.05, 80);
  addRig(scene, { span: 8, mapSize: 2048, keyIntensity: 2.1 });
  scene.add(shadowCatcher(20, 20, { opacity: 0.15, y: -0.06 }));

  const [floorW, floorH] = data.floor;
  const track = data.tracks.technical;
  const flatPts = decodeI16(track.points);
  const points = [];
  for (let i = 0; i < flatPts.length; i += 2) points.push([flatPts[i], flatPts[i + 1]]);

  // ---------------------------------------------------------------- floor texture: concrete x shadow + glare + tape
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(floorW * PX_PER_M);
  canvas.height = Math.round(floorH * PX_PER_M);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#dcd6ca";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // light field: R = shade multiplier, G = glare
  const light = document.createElement("canvas");
  light.width = lightImage.width;
  light.height = lightImage.height;
  const lctx = light.getContext("2d", { willReadFrequently: true });
  lctx.drawImage(lightImage, 0, 0);
  const pixels = lctx.getImageData(0, 0, light.width, light.height);
  const shade = document.createElement("canvas");
  shade.width = light.width;
  shade.height = light.height;
  const sctx = shade.getContext("2d");
  const shadeData = sctx.createImageData(light.width, light.height);
  const glareData = sctx.createImageData(light.width, light.height);
  for (let p = 0; p < pixels.data.length; p += 4) {
    const s = pixels.data[p] / 255;
    const g = pixels.data[p + 1] / 255;
    // shadow as translucent warm ink, glare as translucent white
    shadeData.data[p] = 40;
    shadeData.data[p + 1] = 36;
    shadeData.data[p + 2] = 34;
    shadeData.data[p + 3] = Math.round((1 - s) * 255 * 1.6);
    glareData.data[p] = 255;
    glareData.data[p + 1] = 253;
    glareData.data[p + 2] = 246;
    glareData.data[p + 3] = Math.round(Math.min(1, g * 1.1) * 255);
  }
  // draw shade and glare scaled to the floor canvas
  const tmp = document.createElement("canvas");
  tmp.width = light.width;
  tmp.height = light.height;
  const tctx = tmp.getContext("2d");
  // tape first, then the lighting on top (shadows also darken the tape)
  const toPx = ([x, y]) => [(x + floorW / 2) * PX_PER_M, (floorH / 2 - y) * PX_PER_M];
  ctx.strokeStyle = "#1c1b1e";
  ctx.lineWidth = Math.max(3, 0.024 * PX_PER_M);
  ctx.lineCap = "butt";
  const n = points.length;
  const isGap = (frac) => {
    for (const [a, b] of track.dashed) {
      if (frac >= a && frac <= b) return ((frac - a) * track.length) % 0.18 > 0.12;
    }
    return false;
  };
  ctx.beginPath();
  let drawing = false;
  for (let i = 0; i <= n; i++) {
    const p = points[i % n];
    const gap = isGap((i % n) / n);
    const [px, py] = toPx(p);
    if (gap) {
      drawing = false;
      continue;
    }
    if (!drawing) {
      ctx.moveTo(px, py);
      drawing = true;
    } else ctx.lineTo(px, py);
  }
  ctx.stroke();
  tctx.putImageData(shadeData, 0, 0);
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
  tctx.clearRect(0, 0, tmp.width, tmp.height);
  tctx.putImageData(glareData, 0, 0);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  const floorTexture = new THREE.CanvasTexture(canvas);
  floorTexture.colorSpace = THREE.SRGBColorSpace;
  floorTexture.anisotropy = 8;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(floorW, 0.06, floorH), material("bone"));
  slab.position.y = -0.0305;
  slab.receiveShadow = true;
  slab.castShadow = true;
  scene.add(slab);
  // the printed floor: a plane whose +v runs up the page (map +y), matching the canvas rows
  const floorTop = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorH), new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.9 }));
  floorTop.rotation.x = -Math.PI / 2;
  floorTop.receiveShadow = true;
  scene.add(floorTop);

  // ---------------------------------------------------------------- recorded laps
  const traces = data.traces.map((tr) => {
    const xy = decodeI16(tr.xy);
    const pts = [];
    for (let i = 0; i < tr.samples; i++) pts.push([xy[i * 2], xy[i * 2 + 1]]);
    const geometry = ribbonGeometry(pts, 0.014, 0.004 + Math.random() * 0.002);
    const mesh = new THREE.Mesh(geometry, flat(tr.done ? COLORS.graphite : COLORS.vermilion, tr.done ? 0.42 : 0.85));
    scene.add(mesh);
    let flag = null;
    if (!tr.done) {
      flag = makeFlag();
      const end = pts[pts.length - 1];
      flag.position.set(end[0], 0, -end[1]);
      flag.rotation.y = Math.random() * 0.6 - 0.3;
      scene.add(flag);
    }
    return { ...tr, pts, mesh, flag };
  });

  // cluster label for the fit-based failures at ~38 % of the lap
  const fitFails = traces.filter((t) => !t.done && t.ctrl !== "centroid_pid");
  const cx = fitFails.reduce((a, t) => a + t.pts[t.pts.length - 1][0], 0) / Math.max(1, fitFails.length);
  const cy = fitFails.reduce((a, t) => a + t.pts[t.pts.length - 1][1], 0) / Math.max(1, fitFails.length);
  const clusterLabel = stage.labels.add(`<b>${fitFails.length} fit-based runs</b> left the line here`, "tag--box tag--truth");
  clusterLabel.position.set(cx, 0.52, -cy);
  const baseFails = traces.filter((t) => !t.done && t.ctrl === "centroid_pid");
  const bx = baseFails.reduce((a, t) => a + t.pts[t.pts.length - 1][0], 0) / Math.max(1, baseFails.length);
  const by = baseFails.reduce((a, t) => a + t.pts[t.pts.length - 1][1], 0) / Math.max(1, baseFails.length);
  const baseLabel = stage.labels.add(`<b>${baseFails.length} centroid runs</b> lost it here`, "tag--box tag--truth");
  baseLabel.position.set(bx, 0.52, -by);

  // ---------------------------------------------------------------- replay robot + camera window
  const robot = makeWaffle();
  scene.add(robot);
  const windowShape = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: COLORS.blue, transparent: true, opacity: 0.26, depthWrite: false }));
  windowShape.rotation.x = -Math.PI / 2;
  const windowFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.5, 0.5)),
    new THREE.LineBasicMaterial({ color: COLORS.blue }),
  );
  windowFrame.rotation.x = -Math.PI / 2;
  const windowGroup = new THREE.Group();
  windowShape.position.set(0.41, 0.008, 0);
  windowFrame.position.set(0.41, 0.009, 0);
  windowGroup.add(windowShape, windowFrame);
  scene.add(windowGroup);
  const ghost = new THREE.Mesh(new THREE.BufferGeometry(), flat(COLORS.ink, 0.95));
  scene.add(ghost);

  const ctrlControl = document.querySelector('[data-control="vision-ctrl"]');
  const speedControl = document.querySelector('[data-control="vision-speed"]');
  const readout = document.querySelector("[data-vision-readout]");
  const names = { centroid_pid: "the centroid baseline", pid: "look-ahead control", pure_pursuit: "pure pursuit", stanley_ff: "Stanley with feedforward" };
  const replay = { trace: null, t: 0, hold: 0 };

  function select() {
    const ctrl = ctrlControl?.querySelector('[aria-pressed="true"]')?.dataset.value || "pure_pursuit";
    const speed = Number(speedControl?.querySelector('[aria-pressed="true"]')?.dataset.value || 0.19);
    replay.trace = traces.find((t) => t.ctrl === ctrl && Math.abs(t.speed - speed) < 1e-6) || traces[0];
    replay.t = 0;
    replay.hold = 0;
    for (const t of traces) {
      t.mesh.material.opacity = t === replay.trace ? 0 : t.done ? 0.32 : 0.7;
    }
    ghost.geometry.dispose();
    ghost.geometry = ribbonGeometry(replay.trace.pts, 0.02, 0.007);
    ghost.material.color.set(replay.trace.done ? COLORS.ink : COLORS.vermilion);
    ghost.geometry.setDrawRange(0, 0);
    const tr = replay.trace;
    if (readout) {
      readout.textContent = `Replaying ${names[tr.ctrl]} at ${tr.speed.toFixed(2)} metres per second · ${tr.done ? "lap completed" : `left the line ${Math.round(tr.frac * 100)} % into the lap`}`;
    }
  }
  const onClick = (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    const group = button.parentElement;
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    select();
  };
  ctrlControl?.addEventListener("click", onClick);
  speedControl?.addEventListener("click", onClick);
  select();
  if (stage.reducedMotion) replay.t = 1e6;

  // ---------------------------------------------------------------- camera
  const view = { az: -0.16, el: 0.9, radius: 9 };
  const target = new THREE.Vector3(0, 0.1, 0.05);
  const bounds = new THREE.Box3(new THREE.Vector3(-floorW / 2, -0.06, -floorH / 2), new THREE.Vector3(floorW / 2, 0.45, floorH / 2));
  function frame() {
    camera.aspect = stage.width / stage.height;
    camera.updateProjectionMatrix();
    view.radius = fitRadius(camera, target, bounds, view.az, view.el, 0.94);
  }
  frame();

  function update(dt, time) {
    const tr = replay.trace;
    const total = tr.pts.length - 1;
    if (replay.t * 1 >= total) {
      replay.hold += dt;
      if (replay.hold > 2.4 && !stage.reducedMotion) {
        replay.t = 0;
        replay.hold = 0;
      }
    } else {
      // recorded at 4 Hz; play at 7x real time
      replay.t = Math.min(total, replay.t + dt * 4 * 7);
    }
    const f = Math.max(0, Math.min(total, replay.t));
    const i = Math.floor(f);
    const j = Math.min(total, i + 1);
    const u = f - i;
    const x = lerp(tr.pts[i][0], tr.pts[j][0], u);
    const y = lerp(tr.pts[i][1], tr.pts[j][1], u);
    const k = Math.min(total, i + 2);
    const k0 = Math.max(0, k - 3);
    const yaw = Math.atan2(tr.pts[k][1] - tr.pts[k0][1], tr.pts[k][0] - tr.pts[k0][0]);
    robot.position.set(x, 0, -y);
    robot.rotation.y = yaw;
    windowGroup.position.set(x, 0, -y);
    windowGroup.rotation.y = yaw;
    ghost.geometry.setDrawRange(0, i * 6);

    const sway = stage.reducedMotion ? 0 : Math.sin(time * 0.1) * 0.05;
    orbit(camera, target, view.radius, view.az + stage.drag.azimuth + sway, view.el);
  }

  return {
    scene,
    camera,
    update,
    resize: frame,
    dispose() {
      ctrlControl?.removeEventListener("click", onClick);
      speedControl?.removeEventListener("click", onClick);
      floorTexture.dispose();
    },
  };
}

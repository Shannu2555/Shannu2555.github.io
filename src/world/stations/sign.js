// The sign-language-to-Braille project: the manufacturer's myCobot 280 Pi geometry and joint
// chain on a laboratory desk. It presses Braille dots using numerical inverse kinematics on
// the published joint limits. A monitor on the desk shows the same motion in a PyBullet-style
// simulation, and the scene can be split down the middle: simulation on one side, hardware on
// the other.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BRAILLE, cleanWord, renderCells } from "../../braille.js";
import { shadows, microSurface } from "../materials.js";

// joints exactly as published in elephantrobotics/mycobot_ros (mycobot_280_pi.urdf)
const JOINTS = [
  { xyz: [0, 0, 0.13956], rpy: [0, 0, 0], lower: -2.9321, upper: 2.9321, link: "joint2", label: "Joint 1 · base" },
  { xyz: [0, 0, -0.001], rpy: [0, 1.5708, -1.5708], lower: -2.4434, upper: 2.4434, link: "joint3", label: "Joint 2 · shoulder" },
  { xyz: [-0.1104, 0, 0], rpy: [0, 0, 0], lower: -2.6179, upper: 2.6179, link: "joint4", label: "Joint 3 · elbow" },
  { xyz: [-0.096, 0, 0.06462], rpy: [0, 0, -1.5708], lower: -2.6179, upper: 2.6179, link: "joint5", label: "Joint 4 · wrist bend" },
  { xyz: [0, -0.07318, -0.001], rpy: [1.5708, -1.5708, 0], lower: -2.7052, upper: 2.7925, link: "joint6", label: "Joint 5 · wrist turn" },
  { xyz: [0, 0.0456, 0], rpy: [-1.5708, 0, 0], lower: -3.14, upper: 3.14159, link: "joint6_flange", label: "Joint 6 · flange" },
];
const TOOL = 0.1; // pointer held at the flange, as in the laboratory photograph
const DESK_TOP = 0.75;
const PITCH = 0.022; // Braille cell spacing on the enlarged teaching plate
const DOT = 0.0095; // dot spacing within a cell
const MAX_LETTERS = 8;

// ------------------------------------------------------------------ forward and inverse kinematics (base frame, z up)
const fixed = JOINTS.map((j) => new THREE.Matrix4().compose(new THREE.Vector3(...j.xyz), new THREE.Quaternion().setFromEuler(new THREE.Euler(j.rpy[0], j.rpy[1], j.rpy[2], "ZYX")), new THREE.Vector3(1, 1, 1)));
const mA = new THREE.Matrix4();
const mR = new THREE.Matrix4();
const tipLocal = new THREE.Vector3(0, 0, TOOL);

function forward(q, outPos, outAxis) {
  mA.identity();
  for (let i = 0; i < 6; i++) mA.multiply(fixed[i]).multiply(mR.makeRotationZ(q[i]));
  outPos.copy(tipLocal).applyMatrix4(mA);
  const e = mA.elements;
  outAxis.set(e[8], e[9], e[10]).normalize();
}

const fp = new THREE.Vector3();
const fa = new THREE.Vector3();
const tilt = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, 0, -1);

function errorVector(q, target, out) {
  forward(q, fp, fa);
  const c = tilt.crossVectors(fa, DOWN);
  out[0] = (target.x - fp.x) * 30;
  out[1] = (target.y - fp.y) * 30;
  out[2] = (target.z - fp.z) * 30;
  out[3] = -c.x;
  out[4] = -c.y;
  out[5] = -c.z;
  return out;
}

function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[pivot][c])) pivot = r;
    [M[c], M[pivot]] = [M[pivot], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Damped least squares: tool tip to `target` with the pointer straight down. */
function inverse(target, seed) {
  const q = seed.slice();
  const e = new Array(6);
  const e2 = new Array(6);
  const h = 1e-4;
  for (let iteration = 0; iteration < 80; iteration++) {
    errorVector(q, target, e);
    const norm = Math.hypot(...e);
    if (norm < 0.004) break;
    const J = [];
    for (let j = 0; j < 6; j++) {
      const saved = q[j];
      q[j] = saved + h;
      errorVector(q, target, e2);
      q[j] = saved;
      J.push(e2.map((v, k) => (v - e[k]) / h));
    }
    // J is stored column by column: J[j][k] = d e_k / d q_j ; solve (JᵀJ + λ²I) Δ = -Jᵀ e
    const lambda = 0.02 + norm * 0.05;
    const A = [];
    const b = [];
    for (let r = 0; r < 6; r++) {
      A.push([]);
      for (let c = 0; c < 6; c++) {
        let sum = 0;
        for (let k = 0; k < 6; k++) sum += J[r][k] * J[c][k];
        A[r].push(sum + (r === c ? lambda * lambda : 0));
      }
      let s = 0;
      for (let k = 0; k < 6; k++) s += J[r][k] * e[k];
      b.push(-s);
    }
    const delta = solveLinear(A, b);
    for (let j = 0; j < 6; j++) {
      q[j] = THREE.MathUtils.clamp(q[j] + THREE.MathUtils.clamp(delta[j], -0.25, 0.25), JOINTS[j].lower, JOINTS[j].upper);
    }
  }
  return q;
}

// ------------------------------------------------------------------ small helpers
function box(w, h, d, r, material) {
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), material);
}

function terminalCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420;
  return canvas;
}

// ------------------------------------------------------------------ station
export async function create(ctx, station) {
  const { mats, tags, renderer, quality, reduced } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  // ---------------------------------------------------------------- the desk and what stands on it
  const wood = new THREE.MeshStandardMaterial({ color: "#dcc6a3", roughness: 0.62, metalness: 0 });
  const deskTop = box(1.74, 0.034, 0.84, 0.008, wood);
  deskTop.position.y = DESK_TOP - 0.017;
  const legGeometry = new THREE.BoxGeometry(0.04, DESK_TOP - 0.034, 0.04);
  for (const [x, z] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) {
    const leg = new THREE.Mesh(legGeometry, mats.graphite);
    leg.position.set(x, (DESK_TOP - 0.034) / 2, z);
    group.add(leg);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.03), mats.graphite);
  rail.position.set(0, DESK_TOP - 0.07, -0.38);
  group.add(deskTop, rail);

  const matMaterial = new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.8 });
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.003, 0.46), matMaterial);
  mat.position.set(0.28, DESK_TOP + 0.0015, -0.02);
  group.add(mat);
  // the square openings of the target mat in the photograph
  const openingMaterial = new THREE.MeshStandardMaterial({ color: "#d6c09c", roughness: 0.7 });
  for (const [x, z] of [[0.13, 0.12], [0.43, 0.12]]) {
    const opening = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), openingMaterial);
    opening.rotation.x = -Math.PI / 2;
    opening.position.set(x, DESK_TOP + 0.0032, z + 0.06);
    group.add(opening);
  }

  // Braille plate: an enlarged six-dot teaching plate the arm presses
  const plateCentre = new THREE.Vector3(0.28, DESK_TOP + 0.003, 0.07);
  const plateMaterial = new THREE.MeshPhysicalMaterial({ color: "#2b2f37", roughness: 0.25, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const plate = box(PITCH * MAX_LETTERS + 0.03, 0.006, 0.06, 0.003, plateMaterial);
  plate.position.copy(plateCentre).setY(plateCentre.y + 0.003);
  group.add(plate);
  const dotGeometry = new THREE.SphereGeometry(0.0034, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const dotMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4 });
  const dots = new THREE.InstancedMesh(dotGeometry, dotMaterial, MAX_LETTERS * 6);
  dots.castShadow = true;
  const holeGeometry = new THREE.CircleGeometry(0.0036, 16);
  holeGeometry.rotateX(-Math.PI / 2);
  const holes = new THREE.InstancedMesh(holeGeometry, new THREE.MeshBasicMaterial({ color: "#5a606b" }), MAX_LETTERS * 6);
  const dotTop = plateCentre.y + 0.006;
  const dotPosition = (cell, dot, out) => {
    const column = dot <= 3 ? -0.5 : 0.5;
    const row = (dot - 1) % 3;
    out.set(
      plateCentre.x + (cell - (MAX_LETTERS - 1) / 2) * PITCH + column * DOT,
      dotTop,
      plateCentre.z - 0.012 + row * DOT * 1.25,
    );
    return out;
  };
  const dm = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  for (let c = 0; c < MAX_LETTERS; c++) {
    for (let d = 1; d <= 6; d++) {
      dotPosition(c, d, tmpV);
      holes.setMatrixAt(c * 6 + d - 1, dm.makeTranslation(tmpV.x, tmpV.y + 0.0003, tmpV.z));
    }
  }
  group.add(dots, holes);
  const dotColour = new THREE.Color();

  // laptop with the terminal session
  const laptop = new THREE.Group();
  laptop.position.set(-0.5, DESK_TOP, 0.12);
  laptop.rotation.y = 0.42;
  const laptopBase = box(0.33, 0.016, 0.23, 0.006, mats.graphite);
  laptopBase.position.y = 0.008;
  const keysMaterial = new THREE.MeshStandardMaterial({ color: "#0f1013", roughness: 0.9 });
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.11), keysMaterial);
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.0165, -0.03);
  const lid = new THREE.Group();
  lid.position.set(0, 0.016, -0.112);
  lid.rotation.x = -0.32;
  const lidBack = box(0.33, 0.22, 0.008, 0.005, mats.graphite);
  lidBack.position.set(0, 0.11, -0.004);
  const terminal = terminalCanvas();
  const terminalTexture = new THREE.CanvasTexture(terminal);
  terminalTexture.colorSpace = THREE.SRGBColorSpace;
  terminalTexture.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.305, 0.2), new THREE.MeshBasicMaterial({ map: terminalTexture, toneMapped: false }));
  screen.position.set(0, 0.11, 0.0005);
  lid.add(lidBack, screen);
  laptop.add(laptopBase, keys, lid);
  group.add(laptop);

  // monitor with the simulation view, keyboard, mouse and web camera
  const monitor = new THREE.Group();
  monitor.position.set(-0.12, DESK_TOP, -0.27);
  monitor.rotation.y = 0.12;
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.012, 40), mats.graphite);
  stand.position.y = 0.006;
  const neck = box(0.05, 0.16, 0.02, 0.006, mats.graphite);
  neck.position.set(0, 0.09, -0.02);
  const bezel = box(0.58, 0.35, 0.025, 0.008, mats.ink);
  bezel.position.set(0, 0.33, 0);
  const simTarget = new THREE.WebGLRenderTarget(quality.tier === "high" ? 768 : 512, quality.tier === "high" ? 464 : 310, { samples: quality.tier === "high" ? 4 : 0 });
  simTarget.texture.colorSpace = THREE.SRGBColorSpace;
  const monitorScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.32), new THREE.MeshBasicMaterial({ map: simTarget.texture, toneMapped: false }));
  monitorScreen.position.set(0, 0.33, 0.0131);
  const webcam = new THREE.Group();
  webcam.position.set(0, 0.522, 0.006);
  webcam.add(box(0.085, 0.03, 0.03, 0.01, mats.ink));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 24), mats.anodised);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.016;
  const lensLight = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 12), new THREE.MeshBasicMaterial({ color: "#46d17a", toneMapped: false }));
  lensLight.position.set(0.028, 0.004, 0.0156);
  webcam.add(lens, lensLight);
  monitor.add(stand, neck, bezel, monitorScreen, webcam);
  group.add(monitor);
  const keyboard = box(0.44, 0.022, 0.14, 0.006, mats.ink);
  keyboard.position.set(-0.13, DESK_TOP + 0.011, 0.12);
  keyboard.rotation.y = 0.08;
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), new THREE.MeshStandardMaterial({ color: "#e9e9e6", roughness: 0.45 }));
  mouse.scale.set(0.9, 0.5, 1.4);
  mouse.position.set(-0.55, DESK_TOP + 0.008, 0.3);
  group.add(keyboard, mouse);

  // ---------------------------------------------------------------- the robot from the manufacturer's own 3D model
  // Elephant Robotics' official myCobot 280 Pi STEP, converted offline (tools/cad): every body is
  // assigned to its URDF link, internal parts are culled, ambient occlusion is baked per link
  // into vertex colours, and the light version serves phones and tablets.
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const file = quality.tier === "high" ? "/models/mycobot_280_pi_official.glb" : "/models/mycobot_280_pi_official_lite.glb";
  const gltf = await loader.loadAsync(file);
  gltf.scene.updateMatrixWorld(true);
  const parts = {}; // link name → [{ geometry, kind }]
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    const link = node.parent && node.parent !== gltf.scene ? node.parent.name : node.name;
    const geometry = node.geometry.clone();
    geometry.applyMatrix4(node.matrixWorld); // undoes the quantisation transform
    (parts[link] = parts[link] || []).push({ geometry, kind: node.material?.name || "shell" });
  });
  // physically based finishes: satin injection-moulded shells, the grey end flange, the
  // black LED-matrix module, nickel-plated connectors and the anodised mounting plate
  const finishes = {
    shell: new THREE.MeshPhysicalMaterial({ color: "#f2f0eb", roughness: 0.4, clearcoat: 0.22, clearcoatRoughness: 0.38, vertexColors: true }),
    flange: new THREE.MeshPhysicalMaterial({ color: "#d3d4d4", roughness: 0.46, clearcoat: 0.1, vertexColors: true }),
    module: new THREE.MeshPhysicalMaterial({ color: "#1a1c20", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2, vertexColors: true }),
    metal: new THREE.MeshStandardMaterial({ color: "#c9cbce", roughness: 0.27, metalness: 1, vertexColors: true }),
    plate: new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.42, metalness: 0.65, vertexColors: true }),
  };
  if (quality.tier === "high") {
    microSurface(finishes.shell, { scale: 1100, strength: 0.022, key: "moulded" });
    microSurface(finishes.flange, { scale: 1100, strength: 0.03, key: "moulded" });
    microSurface(finishes.plate, { scale: 2400, strength: 0.05, key: "anodised" });
  }
  const pointerMaterial = new THREE.MeshStandardMaterial({ color: "#e4607f", roughness: 0.45 });
  const capMaterial = new THREE.MeshStandardMaterial({ color: "#3dbb6e", roughness: 0.45 });

  const simShell = new THREE.MeshLambertMaterial({ color: "#d9dce1" });
  const simDark = new THREE.MeshLambertMaterial({ color: "#7d8591" });
  const simPointer = new THREE.MeshLambertMaterial({ color: "#c95a72" });

  function buildRobot(sim) {
    const root = new THREE.Group();
    root.rotation.x = -Math.PI / 2;
    const meshFor = (name) => {
      const holder = new THREE.Group();
      for (const { geometry, kind } of parts[name] || []) {
        const material = sim ? (kind === "shell" ? simShell : simDark) : finishes[kind] || finishes.shell;
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = !sim;
        m.receiveShadow = !sim;
        holder.add(m);
      }
      return holder;
    };
    root.add(meshFor("g_base"), meshFor("joint1"));
    const rotors = [];
    let parent = root;
    for (const joint of JOINTS) {
      const frame = new THREE.Group();
      frame.position.set(...joint.xyz);
      frame.rotation.set(joint.rpy[0], joint.rpy[1], joint.rpy[2], "ZYX");
      const rotor = new THREE.Group();
      frame.add(rotor);
      rotor.add(meshFor(joint.link));
      parent.add(frame);
      rotors.push(rotor);
      parent = rotor;
    }
    // the pointer the arm presses dots with
    const pointerGroup = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.004, TOOL - 0.012, 20), sim ? simPointer : pointerMaterial);
    stick.rotation.x = Math.PI / 2;
    stick.position.z = (TOOL - 0.012) / 2 + 0.006;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.018, 20), sim ? simDark : capMaterial);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.012;
    const nib = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10), sim ? simDark : mats.ink);
    nib.position.z = TOOL - 0.004;
    pointerGroup.add(stick, cap, nib);
    if (!sim) pointerGroup.traverse((o) => (o.castShadow = true));
    parent.add(pointerGroup);
    const tip = new THREE.Object3D();
    tip.position.z = TOOL;
    parent.add(tip);
    return { root, rotors, tip };
  }

  const robotBase = new THREE.Vector3(0.28, DESK_TOP + 0.03, -0.14);
  const real = buildRobot(false);
  real.root.position.copy(robotBase);
  group.add(real.root);

  // a PyBullet-style twin in its own scene: flat grey links, a checker plane and frame axes
  const simScene = new THREE.Scene();
  simScene.background = new THREE.Color("#c9d4e2");
  simScene.add(new THREE.HemisphereLight("#ffffff", "#8c97a6", 2.2));
  const simSun = new THREE.DirectionalLight("#ffffff", 1.6);
  simSun.position.set(1, 3, 2);
  simScene.add(simSun);
  const simGroup = new THREE.Group();
  simGroup.position.copy(station.center);
  simScene.add(simGroup);
  const checker = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#e7ebf0";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#b8c0cb";
    g.fillRect(0, 0, 32, 32);
    g.fillRect(32, 32, 32, 32);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(120, 120);
    t.magFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const simPlane = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshLambertMaterial({ map: checker }));
  simPlane.rotation.x = -Math.PI / 2;
  simPlane.position.set(robotBase.x, DESK_TOP, robotBase.z);
  simGroup.add(simPlane);
  const sim = buildRobot(true);
  sim.root.position.copy(robotBase);
  simGroup.add(sim.root);
  const axes = new THREE.AxesHelper(0.12);
  axes.position.copy(robotBase).setY(DESK_TOP + 0.002);
  simGroup.add(axes);
  const simPlate = new THREE.Mesh(new THREE.BoxGeometry(PITCH * MAX_LETTERS + 0.03, 0.006, 0.06), new THREE.MeshLambertMaterial({ color: "#3a4150" }));
  simPlate.position.copy(plate.position);
  simGroup.add(simPlate);
  const simDots = new THREE.InstancedMesh(dotGeometry, new THREE.MeshLambertMaterial({ color: "#ffffff" }), MAX_LETTERS * 6);
  simGroup.add(simDots);
  // the monitor's own fixed view of the simulation, like the PyBullet window
  const simCamera = new THREE.PerspectiveCamera(36, simTarget.width / simTarget.height, 0.01, 50);
  simCamera.position.copy(station.center).add(new THREE.Vector3(0.72, DESK_TOP + 0.36, 0.5));
  simCamera.lookAt(station.center.clone().add(new THREE.Vector3(0.26, DESK_TOP + 0.12, -0.04)));

  // ---------------------------------------------------------------- hand landmarks seen by the web camera
  const HAND = [
    [104, 214], [72, 186], [56, 158], [62, 132], [80, 118], [88, 128], [90, 92], [96, 62], [104, 36],
    [110, 124], [106, 88], [92, 58], [80, 34], [128, 130], [140, 112], [132, 138], [120, 148],
    [144, 140], [156, 126], [148, 150], [136, 158],
  ];
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
  const hand = new THREE.Group();
  const handPoints = HAND.map(([x, y], n) => new THREE.Vector3((x - 106) * 0.0011, (214 - y) * 0.0011, Math.sin(n * 1.7) * 0.006));
  const jointMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 12, 8), new THREE.MeshBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.95, toneMapped: false }), 21);
  handPoints.forEach((p, n) => jointMesh.setMatrixAt(n, dm.makeTranslation(p.x, p.y, p.z)));
  const boneGeometry = new THREE.BufferGeometry().setFromPoints(BONES.flatMap(([a, b]) => [handPoints[a], handPoints[b]]));
  const boneLines = new THREE.LineSegments(boneGeometry, new THREE.LineBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.8 }));
  const handFrame = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.29), new THREE.MeshBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }));
  handFrame.position.set(0, 0.12, -0.01);
  const frameEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.26, 0.29)), new THREE.LineBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.6 }));
  frameEdges.position.copy(handFrame.position);
  hand.add(handFrame, frameEdges, boneLines, jointMesh);
  hand.position.set(-0.2, DESK_TOP + 0.2, 0.2);
  hand.rotation.y = 0.25;
  group.add(hand);
  const handMaterials = [jointMesh.material, boneLines.material, handFrame.material, frameEdges.material];
  const handOpacity = [0.95, 0.8, 0.06, 0.6];

  shadows(deskTop, true, true);
  [mat, plate, laptopBase, lidBack, bezel, neck, stand, keyboard, mouse].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  group.traverse((o) => {
    if (o.isMesh && o.material === mats.graphite) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;

  // ---------------------------------------------------------------- annotations for the opening view
  const anchor = (object, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    object.add(o);
    return o;
  };
  const introTags = [
    tags.add({ title: "myCobot 280 Pi", note: "Six joints; a Raspberry Pi 4 Model B inside the base.", side: "right", object: anchor(group, robotBase.x + 0.05, DESK_TOP + 0.32, robotBase.z) }),
    tags.add({ title: "Braille plate", note: "The arm visits only the raised dots.", side: "right", object: anchor(group, plateCentre.x + 0.1, plateCentre.y + 0.01, plateCentre.z) }),
    tags.add({ title: "Web camera", note: "Watches the hand.", side: "left", object: anchor(monitor, -0.04, 0.53, 0.02) }),
    tags.add({ title: "Laptop", note: "SSH session to the robot.", side: "left", object: anchor(laptop, -0.1, 0.2, -0.1) }),
    tags.add({ title: "Monitor", note: "The same motion, simulated.", side: "left", object: anchor(monitor, -0.22, 0.45, 0.02) }),
  ];

  // ---------------------------------------------------------------- the program: spell a word, dot by dot
  const q = new Array(6).fill(0);
  const toBase = (world, out) => {
    // desk frame (y up) -> robot base frame (z up): x stays, y_base = -z_desk, z_base = y_desk
    out.set(world.x - robotBase.x, -(world.z - robotBase.z), world.y - robotBase.y);
    return out;
  };
  const HOME = [0, 0, 0, 0, 0, 0];
  const READY_SEED = [-1.55, -0.6, -1.35, 0.35, 0.0, 0.0];

  let word = cleanWord(document.querySelector("#spell-word")?.value || "robot", MAX_LETTERS);
  let plan = [];
  let planIndex = 0;
  let segmentTime = 0;
  let current = HOME.slice();
  let from = HOME.slice();
  let jogging = false;
  const pressed = new Set();
  const status = { letter: -1, dot: 0, log: [] };
  const readout = document.querySelector("[data-spell-readout]");
  const cellmap = document.querySelector("[data-cellmap]");
  const handLetter = document.querySelector("[data-hand-letter]");

  function makePlan(text) {
    const letters = [...text].filter((c) => c !== " " && BRAILLE[c]);
    const steps = [];
    let seed = READY_SEED.slice();
    const p = new THREE.Vector3();
    const b = new THREE.Vector3();
    const centre = toBase(plateCentre.clone().setY(dotTop + 0.05), new THREE.Vector3());
    const readyPose = inverse(centre, seed);
    steps.push({ q: readyPose, duration: 1.1, kind: "ready" });
    seed = readyPose;
    letters.forEach((letter, cell) => {
      for (const dot of BRAILLE[letter]) {
        dotPosition(cell, dot, p);
        const above = inverse(toBase(b.copy(p).setY(p.y + 0.032), new THREE.Vector3()), seed);
        const touch = inverse(toBase(b.copy(p).setY(p.y + 0.0035), new THREE.Vector3()), above);
        steps.push({ q: above, duration: 0.42, kind: "move", letter: cell, dot, char: letter });
        steps.push({ q: touch, duration: 0.24, kind: "press", letter: cell, dot, char: letter });
        steps.push({ q: above, duration: 0.2, kind: "lift", letter: cell, dot, char: letter });
        seed = above;
      }
    });
    steps.push({ q: readyPose, duration: 0.8, kind: "done" });
    steps.push({ q: readyPose, duration: 1.4, kind: "rest" });
    return { steps, letters };
  }

  let program = makePlan(word);
  plan = program.steps;

  function setWord(text) {
    word = cleanWord(text, MAX_LETTERS) || "robot";
    program = makePlan(word);
    plan = program.steps;
    planIndex = 0;
    segmentTime = 0;
    from = current.slice();
    pressed.clear();
    jogging = false;
    status.log = [];
    log(`Word “${word.toUpperCase()}” · ${program.letters.length} letters`);
    updateDots();
  }

  // terminal log on the laptop
  function drawTerminal() {
    const g = terminal.getContext("2d");
    g.fillStyle = "#2c0f26";
    g.fillRect(0, 0, terminal.width, terminal.height);
    g.fillStyle = "#3d1835";
    g.fillRect(0, 0, terminal.width, 30);
    g.fillStyle = "#f0e5ea";
    g.font = '500 15px "Martian Mono Variable", ui-monospace, monospace';
    g.fillText("SSH · Raspberry Pi in the robot base", 14, 20);
    g.font = '400 15px "Martian Mono Variable", ui-monospace, monospace';
    const lines = [
      ["#9fe0b0", "Connected to the myCobot 280 Pi"],
      ["#f0e5ea", "Running the motion script on the robot"],
      ...status.log.slice(-11).map((text) => ["#f0e5ea", text]),
    ];
    lines.forEach(([colour, text], n) => {
      g.fillStyle = colour;
      g.fillText(text, 14, 58 + n * 28);
    });
    g.fillStyle = PALETTE.brassLight;
    g.fillRect(14, 58 + lines.length * 28 - 14, 10, 18);
    terminalTexture.needsUpdate = true;
  }
  function log(text) {
    status.log.push(text);
    drawTerminal();
  }
  document.fonts?.ready.then(drawTerminal);
  drawTerminal();

  function updateDots() {
    const letters = program.letters;
    for (let c = 0; c < MAX_LETTERS; c++) {
      const raised = c < letters.length ? BRAILLE[letters[c]] : [];
      for (let d = 1; d <= 6; d++) {
        const index = c * 6 + d - 1;
        const on = raised.includes(d);
        dotPosition(c, d, tmpV);
        const s = on ? 1 : 0.0001;
        dm.makeScale(s, s, s).setPosition(tmpV.x, tmpV.y, tmpV.z);
        dots.setMatrixAt(index, dm);
        simDots.setMatrixAt(index, dm);
        const isNow = status.letter === c && status.dot === d;
        dotColour.set(isNow ? PALETTE.brass : pressed.has(index) ? PALETTE.brassPale : "#ffffff");
        dots.setColorAt(index, dotColour);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
    simDots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
    renderCells(cellmap, program.letters.join(""), { letter: status.letter, dot: status.dot });
  }
  updateDots();

  function announce(step) {
    const letter = step.char?.toUpperCase();
    if (step.kind === "move" && letter) {
      const dotsText = BRAILLE[step.char].join(" ");
      if (readout) readout.textContent = `Letter ${letter} · dots ${dotsText} · now dot ${step.dot}`;
      if (handLetter) handLetter.textContent = letter;
    }
    if (step.kind === "press") {
      pressed.add(step.letter * 6 + step.dot - 1);
      log(`Letter ${letter} · dot ${step.dot} pressed`);
    }
    if (step.kind === "done") log(`Finished “${word.toUpperCase()}”`);
    status.letter = step.letter ?? -1;
    status.dot = step.dot ?? 0;
    updateDots();
  }

  // ---------------------------------------------------------------- page controls
  const form = document.querySelector("[data-spell-form]");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = form.querySelector("input");
    setWord(input?.value || "robot");
  });
  const viewGroup = document.querySelector("[data-sign-view]");
  let mode = viewGroup?.querySelector('[aria-pressed="true"]')?.dataset.value || "split";
  viewGroup?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-value]");
    if (!button) return;
    viewGroup.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    mode = button.dataset.value;
    userSplit = null;
  });
  const jogGrid = document.querySelector("[data-jog-grid]");
  const jogInputs = [];
  if (jogGrid) {
    jogGrid.innerHTML = JOINTS.map((j, i) => {
      const lo = Math.round(THREE.MathUtils.radToDeg(j.lower));
      const hi = Math.round(THREE.MathUtils.radToDeg(j.upper));
      return `<label class="jog__row"><span>${j.label} · ${lo}° to ${hi}°</span><output data-jog-out="${i}">0°</output><input type="range" min="${lo}" max="${hi}" step="1" value="0" data-jog="${i}" aria-label="${j.label}, degrees"></label>`;
    }).join("");
    jogGrid.querySelectorAll("input").forEach((input) => {
      jogInputs.push(input);
      input.addEventListener("input", () => {
        jogging = true;
        const i = Number(input.dataset.jog);
        current[i] = THREE.MathUtils.degToRad(Number(input.value));
        const out = jogGrid.querySelector(`[data-jog-out="${i}"]`);
        if (out) out.textContent = `${input.value}°`;
      });
    });
  }
  document.querySelector("[data-jog-home]")?.addEventListener("click", () => {
    jogging = true;
    for (let i = 0; i < 6; i++) current[i] = 0;
    syncJog();
  });
  function syncJog() {
    jogInputs.forEach((input, i) => {
      const degrees = Math.round(THREE.MathUtils.radToDeg(current[i]));
      input.value = String(degrees);
      input.style.setProperty("--fill", `${((degrees - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100}%`);
      const out = jogGrid?.querySelector(`[data-jog-out="${i}"]`);
      if (out) out.textContent = `${degrees}°`;
    });
  }

  // ---------------------------------------------------------------- simulation-versus-hardware divider
  const compare = document.createElement("div");
  compare.className = "compare";
  compare.innerHTML = `<span class="compare__line"></span><button class="compare__handle" type="button" aria-label="Drag to compare simulation and hardware"><span></span></button><span class="compare__label compare__label--sim">Simulation · PyBullet</span><span class="compare__label compare__label--real">Hardware · myCobot 280 Pi</span>`;
  compare.hidden = true;
  document.body.appendChild(compare);
  let userSplit = null;
  let dragging = false;
  const handle = compare.querySelector(".compare__handle");
  handle.addEventListener("pointerdown", (event) => {
    dragging = true;
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener("pointermove", (event) => {
    if (dragging) userSplit = THREE.MathUtils.clamp(event.clientX / window.innerWidth, 0.02, 0.98);
  });
  handle.addEventListener("pointerup", () => {
    dragging = false;
  });
  handle.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      userSplit = THREE.MathUtils.clamp((userSplit ?? splitX / window.innerWidth) + (event.key === "ArrowLeft" ? -0.04 : 0.04), 0.02, 0.98);
    }
  });

  let splitX = 0;
  let coverage = 0;
  let simClock = 0;
  const robotScreen = new THREE.Vector3();
  const tipWorld = new THREE.Vector3();

  const instance = {
    group,
    async: true,
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      const focus = st.focus;

      // run the program while the visitor is here
      if (!jogging && focus > 0.05 && plan.length) {
        segmentTime += dt * (reduced ? 4 : 1);
        let step = plan[planIndex];
        while (segmentTime >= step.duration) {
          segmentTime -= step.duration;
          from = step.q.slice();
          planIndex = (planIndex + 1) % plan.length;
          if (planIndex === 0) {
            pressed.clear();
            status.log = status.log.slice(-4);
          }
          step = plan[planIndex];
          announce(step);
        }
        const u = Math.min(1, segmentTime / step.duration);
        const s = u * u * (3 - 2 * u);
        for (let i = 0; i < 6; i++) current[i] = from[i] + (step.q[i] - from[i]) * s;
        if (Math.floor(time * 6) % 3 === 0) syncJog();
      }
      for (let i = 0; i < 6; i++) {
        q[i] = current[i];
        real.rotors[i].rotation.z = q[i];
        sim.rotors[i].rotation.z = q[i];
      }

      // hand landmarks while the camera is at the web camera
      const handWeight = w("sign-see");
      hand.visible = handWeight > 0.02;
      if (hand.visible) {
        handMaterials.forEach((m, n) => (m.opacity = handOpacity[n] * handWeight));
        hand.position.y = DESK_TOP + 0.2 + (reduced ? 0 : Math.sin(time * 1.3) * 0.006);
        jointMesh.rotation.z = reduced ? 0 : Math.sin(time * 0.9) * 0.02;
      }
      introTags.forEach((tag) => tags.show(tag, w("sign-intro") > 0.6));

      // how much of the frame is simulation
      const modeCoverage = mode === "sim" ? 1 : mode === "real" ? 0 : 0.5;
      coverage = 0.5 * w("sign-sim") + modeCoverage * w("sign-try");
      real.root.updateMatrixWorld();
      robotScreen.copy(robotBase).add(station.center).setY(robotBase.y + 0.14).project(ctx.camera);
      const viewWidth = ctx.viewport.width;
      const robotX = (robotScreen.x * 0.5 + 0.5) * viewWidth;
      let targetX = coverage <= 0.5 ? (coverage / 0.5) * robotX : robotX + ((coverage - 0.5) / 0.5) * (viewWidth - robotX);
      if (userSplit !== null && w("sign-try") > 0.5 && mode === "split") targetX = userSplit * viewWidth;
      splitX += (targetX - splitX) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
      const showCompare = coverage > 0.02 && coverage < 0.98 && focus > 0.3;
      if (compare.hidden === showCompare) compare.hidden = !showCompare;
      if (showCompare) compare.style.setProperty("--x", `${splitX.toFixed(1)}px`);

      // keep the monitor's simulation picture live
      simClock += dt;
      const interval = quality.tier === "high" ? 0 : 1 / 20;
      if (focus > 0.02 && simClock >= interval) {
        simClock = 0;
        const previous = renderer.getRenderTarget();
        renderer.setRenderTarget(simTarget);
        renderer.render(simScene, simCamera);
        renderer.setRenderTarget(previous);
      }
      real.tip.getWorldPosition(tipWorld);
    },
    render(renderer, scene, camera, width, height) {
      if (coverage <= 0.02) return false;
      const x = Math.round(THREE.MathUtils.clamp(splitX, 0, width));
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, x, height);
      renderer.render(simScene, camera);
      renderer.setScissor(x, 0, width - x, height);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
      return true;
    },
  };
  log(`Word “${word.toUpperCase()}” · ${program.letters.length} letters`);
  // the simulation is drawn into the monitor's own target and, in the split view, straight to the
  // screen: compile both shader variants in the background now, not on the first frame it is seen
  const previousTarget = renderer.getRenderTarget();
  renderer.setRenderTarget(simTarget);
  renderer.compileAsync(simScene, simCamera).catch(() => {});
  renderer.setRenderTarget(previousTarget);
  renderer.compileAsync(simScene, ctx.camera).catch(() => {});
  return instance;
}

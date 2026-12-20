// A study model, not a project of mine: an agricultural spraying hexacopter over a crop field,
// used to show how I read a machine as subsystems — propulsion, airframe, spraying, power,
// sensing. It flies down a row spraying as the page scrolls, then separates into its
// subsystems with callouts, and closes up again.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shadows, mergeStatic, microSurface } from "../materials.js";

const ARM = 0.74; // centre to motor axis
const PROP = 0.34; // propeller radius
const HOVER = 2.25; // body centre above the soil
const START_X = -2.6;
const END_X = 2.6;
const ROW_Z = 0.0;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function rbox(w, h, d, r = 0.006, s = 3) {
  return new RoundedBoxGeometry(w, h, d, s, r);
}
function cylX(r1, r2, length, segments = 24) {
  const g = new THREE.CylinderGeometry(r1, r2, length, segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}
function cylY(r1, r2, length, segments = 24, open = false) {
  return new THREE.CylinderGeometry(r1, r2, length, segments, 1, open);
}
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}
function between(a, b, radius, material, segments = 12) {
  const length = a.distanceTo(b);
  const m = new THREE.Mesh(cylY(radius, radius, length, segments), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** One propeller blade: tapered planform, thin, twisted from root to tip. Span along +x. */
function bladeGeometry() {
  const s = new THREE.Shape();
  const root = 0.03;
  s.moveTo(root, -0.012);
  s.bezierCurveTo(0.09, -0.04, 0.2, -0.034, PROP - 0.01, -0.012);
  s.quadraticCurveTo(PROP + 0.004, 0, PROP - 0.012, 0.012);
  s.bezierCurveTo(0.22, 0.026, 0.1, 0.03, root, 0.014);
  s.lineTo(root, -0.012);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 18 });
  g.translate(0, 0, -0.002);
  g.rotateX(-Math.PI / 2); // planform in the horizontal plane
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const twist = 0.34 * (1 - (v.x - root) / (PROP - root)) + 0.08; // more pitch at the root
    const c = Math.cos(twist);
    const sn = Math.sin(twist);
    const y = v.y * c - v.z * sn;
    const z = v.y * sn + v.z * c;
    p.setXYZ(i, v.x, y + 0.012 * Math.pow(v.x / PROP, 2), z);
  }
  g.computeVertexNormals();
  return g;
}

/** A young crop plant: a rosette of bent leaves. */
function plantGeometry() {
  const leaves = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (i % 2) * 0.3;
    const length = 0.22 + (i % 3) * 0.05;
    const g = new THREE.PlaneGeometry(0.06, length, 1, 4);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) + length / 2; // 0 at the base
      const t = y / length;
      const width = Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t * 0.4);
      p.setX(k, p.getX(k) * width);
      // leaves rise, then arch over
      p.setY(k, Math.sin(t * 1.4) * length * 0.75);
      p.setZ(k, t * length * 0.85 + t * t * 0.04);
    }
    g.rotateY(a);
    leaves.push(g);
  }
  const g = mergeGeometries(leaves.map((x) => x.toNonIndexed()), false);
  g.computeVertexNormals();
  return g;
}

/** A 2 × 2 twill weave as a normal map: alternating bundles, each slightly domed. */
function weaveNormal() {
  const size = 128;
  const height = new Float32Array(size * size);
  const cell = size / 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const along = ((cx + cy) & 1) === 0; // twill: the over/under pattern shifts each row
      const u = (x % cell) / cell;
      const v = (y % cell) / cell;
      const dome = along ? Math.sin(Math.PI * v) : Math.sin(Math.PI * u);
      const fibres = 0.08 * Math.sin((along ? u : v) * Math.PI * 14);
      height[y * size + x] = dome * 0.9 + fibres;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = at(x + 1, y) - at(x - 1, y);
      const dy = at(x, y + 1) - at(x, y - 1);
      const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
      const i = (y * size + x) * 4;
      data[i] = (n.x * 0.5 + 0.5) * 255;
      data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function softDot() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function blurTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 14, 128, 128, 128);
  grad.addColorStop(0, "rgba(40,44,52,0)");
  grad.addColorStop(0.2, "rgba(40,44,52,0.22)");
  grad.addColorStop(0.85, "rgba(40,44,52,0.12)");
  grad.addColorStop(0.97, "rgba(40,44,52,0.3)");
  grad.addColorStop(1, "rgba(40,44,52,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function soilTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#9c8366";
  g.fillRect(0, 0, 512, 512);
  const random = rng(4);
  for (let i = 0; i < 2600; i++) {
    const shade = 120 + Math.floor(random() * 60);
    g.fillStyle = `rgba(${shade}, ${shade - 22}, ${shade - 48}, ${0.15 + random() * 0.2})`;
    g.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 3);
  }
  // furrows: darker troughs between the raised rows
  for (let r = 0; r < 8; r++) {
    const y = r * 64 + 32;
    const grad = g.createLinearGradient(0, y - 32, 0, y + 32);
    grad.addColorStop(0, "rgba(60,44,30,0.35)");
    grad.addColorStop(0.5, "rgba(60,44,30,0)");
    grad.addColorStop(1, "rgba(60,44,30,0.35)");
    g.fillStyle = grad;
    g.fillRect(0, y - 32, 512, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function create(ctx, station) {
  const { mats, quality, reduced, tags } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  const shell = new THREE.MeshPhysicalMaterial({ color: "#eeebe5", roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  if (quality.tier === "high") microSurface(shell, { scale: 700, strength: 0.03, key: "paint" });
  const carbon = new THREE.MeshPhysicalMaterial({ color: "#1c1e22", roughness: 0.42, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12, normalMap: weaveNormal(), normalScale: new THREE.Vector2(0.35, 0.35) });
  carbon.normalMap.repeat.set(10, 36);
  const prop = new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  // translucent, not transmissive (see the glass material in materials.js)
  const tankMaterial = new THREE.MeshPhysicalMaterial({ color: "#f4f2ec", roughness: 0.4, metalness: 0, transparent: true, opacity: 0.8, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const liquid = new THREE.MeshStandardMaterial({ color: "#7fb0c4", roughness: 0.2, metalness: 0, transparent: true, opacity: 0.85 });
  const leaf = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78, metalness: 0, side: THREE.DoubleSide });
  const ledGreen = new THREE.MeshBasicMaterial({ color: "#3dff8a", toneMapped: false });
  const ledRed = new THREE.MeshBasicMaterial({ color: "#ff3b2a", toneMapped: false });

  // ---------------------------------------------------------------- the field
  const FIELD_X = 10;
  const FIELD_Z = 6.4;
  const soilMap = soilTexture();
  soilMap.repeat.set(FIELD_X / 2.2, FIELD_Z / 4.4);
  const soilGeometry = new THREE.PlaneGeometry(FIELD_X, FIELD_Z, 1, 1);
  soilGeometry.rotateX(-Math.PI / 2);
  // keep the furrows running along x (texture rows are horizontal stripes)
  const soil = new THREE.Mesh(soilGeometry, new THREE.MeshStandardMaterial({ map: soilMap, roughness: 0.97, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  soil.position.y = 0.004;
  soil.receiveShadow = true;
  group.add(soil);
  // a low border so the field reads as a plot on the studio floor
  for (const [x, z, w, d] of [[0, FIELD_Z / 2 + 0.05, FIELD_X + 0.2, 0.1], [0, -FIELD_Z / 2 - 0.05, FIELD_X + 0.2, 0.1], [FIELD_X / 2 + 0.05, 0, 0.1, FIELD_Z], [-FIELD_X / 2 - 0.05, 0, 0.1, FIELD_Z]]) {
    group.add(mesh(rbox(w, 0.06, d, 0.01), mats.porcelainMatte, x, 0.03, z));
  }
  const rows = Math.floor(FIELD_Z / 0.55);
  const perRow = Math.floor(FIELD_X / 0.3);
  const plantCount = rows * perRow;
  const plants = new THREE.InstancedMesh(plantGeometry(), leaf, plantCount);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const s4 = new THREE.Vector3();
  const p4 = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const random = rng(17);
  const green = new THREE.Color();
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < perRow; k++) {
      const x = -FIELD_X / 2 + 0.2 + k * 0.3 + (random() - 0.5) * 0.06;
      const z = -FIELD_Z / 2 + 0.3 + r * 0.55 + (random() - 0.5) * 0.05;
      const size = 0.95 + random() * 0.45;
      p4.set(x, 0.004, z);
      q4.setFromAxisAngle(yAxis, random() * Math.PI * 2);
      s4.set(size, size * (0.9 + random() * 0.3), size);
      plants.setMatrixAt(n, m4.compose(p4, q4, s4));
      green.setHSL(0.24 + random() * 0.04, 0.34 + random() * 0.12, 0.33 + random() * 0.08);
      plants.setColorAt(n, green);
      n++;
    }
  }
  plants.castShadow = quality.tier === "high";
  plants.receiveShadow = true;
  group.add(plants);

  // ---------------------------------------------------------------- the drone
  const flight = new THREE.Group(); // moves along the row
  group.add(flight);
  const drone = new THREE.Group(); // banks and bobs
  flight.add(drone);
  const parts = []; // { object, base, offset } for the exploded view

  const addPart = (object, offset) => {
    parts.push({ object, base: object.position.clone(), offset: new THREE.Vector3(...offset) });
    return object;
  };

  // centre frame and canopy
  const frame = new THREE.Group();
  drone.add(frame);
  const hex = new THREE.CylinderGeometry(0.26, 0.26, 0.016, 6);
  frame.add(mesh(hex, carbon, 0, -0.02, 0));
  frame.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.012, 6), carbon, 0, 0.06, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    frame.add(mesh(cylY(0.012, 0.012, 0.08, 10), mats.aluminium, Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2));
  }
  const avionics = addPart(new THREE.Group(), [0, 0.12, 0]);
  frame.add(avionics);
  avionics.add(mesh(rbox(0.14, 0.035, 0.1, 0.006), mats.graphite, 0, 0.09, 0));
  avionics.add(mesh(rbox(0.06, 0.012, 0.06, 0.003), mats.aluminium, 0, 0.112, 0));
  const canopy = addPart(new THREE.Group(), [0, 0.3, 0]);
  drone.add(canopy);
  const profile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    profile.push(new THREE.Vector2(0.27 * Math.cos(t * Math.PI * 0.5) + 0.0001, 0.07 + 0.11 * Math.sin(t * Math.PI * 0.5)));
  }
  const canopyGeometry = new THREE.LatheGeometry(profile, 48);
  canopy.add(mesh(canopyGeometry, shell, 0, 0, 0));
  canopy.add(mesh(rbox(0.16, 0.006, 0.05, 0.003), mats.accent, 0.12, 0.165, 0)); // nose marking
  // battery on top
  const battery = addPart(new THREE.Group(), [0, 0.5, 0]);
  drone.add(battery);
  battery.add(mesh(rbox(0.26, 0.1, 0.18, 0.018), mats.graphite, 0, 0.23, 0));
  battery.add(mesh(rbox(0.2, 0.012, 0.12, 0.004), mats.porcelainMatte, 0, 0.283, 0));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 20, Math.PI), mats.ink);
  handle.position.set(0, 0.286, 0);
  battery.add(handle);
  // dual satellite antennas for position and heading
  const gnss = addPart(new THREE.Group(), [0, 0.68, 0]);
  drone.add(gnss);
  for (const x of [-0.2, 0.2]) {
    gnss.add(mesh(cylY(0.007, 0.007, 0.2, 10), carbon, x, 0.25, -0.12));
    gnss.add(mesh(cylY(0.04, 0.045, 0.022, 24), mats.porcelainMatte, x, 0.36, -0.12));
  }
  // terrain-following radar fore and aft
  const radarFront = addPart(new THREE.Group(), [0.36, 0, 0]);
  const radarBack = addPart(new THREE.Group(), [-0.36, 0, 0]);
  drone.add(radarFront, radarBack);
  radarFront.add(mesh(rbox(0.07, 0.11, 0.16, 0.02), mats.graphite, 0.3, -0.1, 0));
  radarFront.add(mesh(rbox(0.004, 0.08, 0.12, 0.002), mats.ink, 0.336, -0.1, 0));
  radarFront.add(mesh(cylX(0.016, 0.016, 0.02, 20), new THREE.MeshPhysicalMaterial({ color: "#0d1016", roughness: 0.05, clearcoat: 1 }), 0.33, -0.035, 0));
  radarBack.add(mesh(rbox(0.07, 0.11, 0.16, 0.02), mats.graphite, -0.3, -0.1, 0));
  // spray tank with its liquid
  const tank = addPart(new THREE.Group(), [0, -0.42, 0]);
  drone.add(tank);
  tank.add(mesh(rbox(0.36, 0.26, 0.3, 0.05, 4), tankMaterial, 0, -0.2, 0));
  const level = mesh(rbox(0.33, 0.2, 0.27, 0.04, 3), liquid, 0, -0.23, 0);
  tank.add(level);
  tank.add(mesh(cylY(0.04, 0.04, 0.03, 24), mats.accent, 0.1, -0.06, 0.08));
  for (let i = 0; i < 4; i++) tank.add(mesh(rbox(0.002, 0.004, 0.06, 0.001), mats.ink, 0.181, -0.28 + i * 0.05, -0.08));
  const pump = addPart(new THREE.Group(), [-0.22, -0.3, 0]);
  drone.add(pump);
  pump.add(mesh(cylX(0.03, 0.03, 0.1, 20), mats.aluminium, -0.2, -0.26, 0));
  pump.add(mesh(cylX(0.034, 0.034, 0.03, 20), mats.graphite, -0.26, -0.26, 0));
  // landing gear
  const gear = addPart(new THREE.Group(), [0, -0.62, 0]);
  drone.add(gear);
  for (const side of [-1, 1]) {
    const top = new THREE.Vector3(0, -0.06, side * 0.16);
    for (const x of [-0.2, 0.2]) gear.add(between(new THREE.Vector3(x, -0.06, side * 0.16), new THREE.Vector3(x * 1.2, -0.5, side * 0.32), 0.013, carbon));
    gear.add(mesh(cylX(0.016, 0.016, 0.72, 16), carbon, 0, -0.5, side * 0.32));
    for (const x of [-0.36, 0.36]) gear.add(mesh(new THREE.SphereGeometry(0.017, 12, 8), mats.rubber, x, -0.5, side * 0.32));
    void top;
  }

  // arms: folding carbon tube, motor, folding propeller, nozzle under the rotor
  const blade = bladeGeometry();
  const blur = new THREE.MeshBasicMaterial({ map: blurTexture(), transparent: true, depthWrite: false, opacity: 0.0, side: THREE.DoubleSide });
  const blurGeometry = new THREE.CircleGeometry(PROP + 0.01, 48);
  blurGeometry.rotateX(-Math.PI / 2);
  const rotors = [];
  const nozzles = [];
  const armGroups = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const arm = new THREE.Group();
    arm.rotation.y = -a;
    drone.add(arm);
    const armParts = new THREE.Group(); // slides outward in the exploded view
    arm.add(armParts);
    armGroups.push(armParts);
    armParts.add(mesh(cylX(0.019, 0.019, 0.1, 16), carbon, 0.25, 0.02, 0));
    // fold joint with its latch
    armParts.add(mesh(rbox(0.07, 0.056, 0.06, 0.01), mats.graphite, 0.33, 0.02, 0));
    armParts.add(mesh(rbox(0.04, 0.012, 0.03, 0.004), mats.accent, 0.33, 0.054, 0));
    armParts.add(mesh(cylY(0.008, 0.008, 0.07, 12), mats.steel, 0.355, 0.02, 0));
    armParts.add(mesh(cylX(0.02, 0.02, ARM - 0.4, 16), carbon, (0.365 + ARM - 0.035) / 2, 0.02, 0));
    // motor mount, speed controller and the nozzle stalk
    armParts.add(mesh(rbox(0.08, 0.05, 0.06, 0.01), mats.graphite, ARM, 0.02, 0));
    armParts.add(mesh(rbox(0.1, 0.03, 0.045, 0.006), mats.aluminium, ARM - 0.12, -0.012, 0));
    armParts.add(mesh(cylY(0.007, 0.007, 0.16, 10), mats.steel, ARM, -0.08, 0));
    armParts.add(mesh(cylY(0.016, 0.006, 0.03, 16), mats.accent, ARM, -0.17, 0));
    const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.24, -0.03, 0), new THREE.Vector3(0.5, -0.012, 0.0), new THREE.Vector3(ARM - 0.04, -0.012, 0), new THREE.Vector3(ARM, -0.06, 0)]), 20, 0.0045, 6, false), mats.ink);
    armParts.add(hose);
    const nozzle = new THREE.Object3D();
    nozzle.position.set(ARM, -0.19, 0);
    armParts.add(nozzle);
    nozzles.push(nozzle);
    // navigation light under the motor
    armParts.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), i < 3 ? ledGreen : ledRed, ARM + 0.045, -0.01, 0));
    // the motor: stator base fixed, bell and propeller turn
    const motor = new THREE.Group();
    motor.position.set(ARM, 0.045, 0);
    armParts.add(motor);
    motor.add(mesh(cylY(0.06, 0.064, 0.022, 32), mats.graphite, 0, 0.011, 0));
    const rotor = new THREE.Group();
    rotor.position.y = 0.022;
    motor.add(rotor);
    rotor.add(mesh(cylY(0.066, 0.066, 0.042, 40), mats.aluminium, 0, 0.021, 0));
    for (let s = 0; s < 12; s++) {
      const sa = (s / 12) * Math.PI * 2;
      rotor.add(mesh(rbox(0.012, 0.03, 0.004, 0.001, 1), mats.ink, Math.cos(sa) * 0.066, 0.02, Math.sin(sa) * 0.066).rotateY(-sa));
    }
    rotor.add(mesh(cylY(0.03, 0.034, 0.02, 24), mats.graphite, 0, 0.052, 0));
    for (const side of [0, Math.PI]) {
      const b = new THREE.Mesh(blade, prop);
      b.position.y = 0.056;
      b.rotation.y = side;
      rotor.add(b);
    }
    const disc = new THREE.Mesh(blurGeometry, blur);
    disc.position.y = 0.08;
    motor.add(disc);
    rotors.push({ rotor, disc, direction: i % 2 ? 1 : -1, motor });
    // one mesh per material: the bell, its slots, the hub and both blades turn as one
    mergeStatic(rotor);
    mergeStatic(motor, new Set([rotor, disc]));
    mergeStatic(armParts, new Set([motor, nozzle, hose]));
  }
  mergeStatic(frame, new Set([avionics]));
  shadows(drone);
  rotors.forEach(({ disc }) => {
    disc.castShadow = false;
  });
  drone.traverse((object) => {
    if (object.isMesh && object.geometry.boundingSphere === null) object.geometry.computeBoundingSphere();
    if (object.isMesh && object.geometry.boundingSphere.radius < 0.03) object.castShadow = false;
  });

  // ---------------------------------------------------------------- spray
  const SPRAY = quality.tier === "low" ? 260 : quality.tier === "mid" ? 520 : 900;
  const positions = new Float32Array(SPRAY * 3);
  const velocities = new Float32Array(SPRAY * 3);
  const life = new Float32Array(SPRAY);
  for (let i = 0; i < SPRAY; i++) {
    positions[i * 3 + 1] = -100;
    life[i] = -1;
  }
  // a soft fan of mist under each nozzle
  const fanTexture = (() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(255,255,255,0.0)");
    grad.addColorStop(0.08, "rgba(255,255,255,0.9)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const fanMaterial = new THREE.MeshBasicMaterial({ color: "#e8f3f7", map: fanTexture, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const fanGeometry = new THREE.CylinderGeometry(0.012, 0.3, 1.45, 24, 1, true);
  fanGeometry.translate(0, -0.725, 0);
  const fans = nozzles.map((nozzle) => {
    const fan = new THREE.Mesh(fanGeometry, fanMaterial);
    fan.renderOrder = 3;
    nozzle.add(fan);
    return fan;
  });
  const sprayGeometry = new THREE.BufferGeometry();
  sprayGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const sprayMaterial = new THREE.PointsMaterial({ color: "#cfe6ef", map: softDot(), size: 0.045, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false });
  const spray = new THREE.Points(sprayGeometry, sprayMaterial);
  spray.frustumCulled = false;
  group.add(spray);
  let emitCursor = 0;

  // ---------------------------------------------------------------- annotations
  const tagAt = (object, offset, title, note, side) => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...offset);
    object.add(anchor);
    return tags.add({ title, note, side, object: anchor, group: "drone" });
  };
  const centre = new THREE.Object3D();
  drone.add(centre);
  tags.group("drone", { center: centre, spread: 0.15, gap: 10 });
  const explodedTags = [
    tagAt(rotors[0].motor, [0, 0.1, 0], "Propulsion", "Brushless motor and folding propeller · six of each", "right"),
    tagAt(armGroups[1], [0.33, 0.06, 0], "Folding arm joint", "Folds for transport; the latch locks it for flight", "right"),
    tagAt(gnss, [0.2, 0.38, -0.12], "Dual satellite antennas", "Position and heading for straight passes", "left"),
    tagAt(battery, [0, 0.29, 0], "Battery", "Swappable pack on top", "left"),
    tagAt(avionics, [0, 0.11, 0], "Flight controller", "Under the canopy", "left"),
    tagAt(tank, [0, -0.08, 0.16], "Spray tank", "The liquid payload; the level falls as it sprays", "right"),
    tagAt(pump, [-0.24, -0.23, 0], "Pump", "Feeds the six nozzles through hoses along the arms", "left"),
    tagAt(armGroups[3], [ARM, -0.18, 0], "Nozzle under each rotor", "Downwash drives the droplets into the crop", "right"),
    tagAt(radarFront, [0.33, -0.08, 0], "Terrain radar", "Holds height above the crop", "right"),
    tagAt(gear, [0, -0.5, 0.32], "Landing gear", "", "left"),
  ];

  // ---------------------------------------------------------------- page controls
  const explodeButton = document.querySelector("[data-drone-explode]");
  const explodeLabel = document.querySelector("[data-drone-explode-label]");
  let manual = -1; // -1 follows the scroll, 0 or 1 is the visitor's choice
  explodeButton?.addEventListener("click", () => {
    manual = explode > 0.5 ? 0 : 1;
    explodeButton.setAttribute("aria-pressed", String(manual > 0.5));
    if (explodeLabel) explodeLabel.textContent = manual > 0.5 ? "Put it back together" : "Take it apart";
  });

  // ---------------------------------------------------------------- state
  let explode = 0;
  let spin = 0;
  let fill = 1;
  let lastHold = 0;
  const startWorld = new THREE.Vector3(START_X, 0, ROW_Z).add(station.center);
  const track = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const lastFlight = new THREE.Vector3(START_X, HOVER, ROW_Z);
  flight.position.copy(lastFlight);

  return {
    group,
    track,
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      const here = w("systems");
      const hold = st.holds?.systems ?? 0;
      if (Math.abs(hold - lastHold) > 0.02 && manual !== -1 && here > 0.9) {
        // scrolling hands control back to the page
        manual = -1;
        explodeButton?.setAttribute("aria-pressed", "false");
        if (explodeLabel) explodeLabel.textContent = "Take it apart";
      }
      if (manual === -1) lastHold = hold;

      // flight down the row, an exploded view in the middle of the pass
      const scrolled = smooth(0.34, 0.5, hold) * (1 - smooth(0.74, 0.9, hold));
      const target = manual === -1 ? scrolled : manual;
      explode += (target - explode) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
      const e = explode;
      const travel = smooth(0.0, 1.0, hold);
      flight.position.set(START_X + (END_X - START_X) * travel, HOVER + 0.25 * e, ROW_Z);
      velocity.subVectors(flight.position, lastFlight).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 2.5);
      lastFlight.copy(flight.position);

      // hover: a gentle bob, banking into the direction of travel
      const bob = reduced ? 0 : 0.03 * Math.sin(time * 1.6);
      drone.position.y = bob;
      const bank = THREE.MathUtils.clamp(-velocity.x * 0.08, -0.2, 0.2);
      drone.rotation.z += (bank * (1 - e) - drone.rotation.z) * (1 - Math.exp(-dt * 3));
      drone.rotation.x = reduced ? 0 : 0.015 * Math.sin(time * 1.1);

      // exploded view: each subsystem moves along its own direction
      for (const p of parts) p.object.position.copy(p.base).addScaledVector(p.offset, e);
      for (const armPart of armGroups) armPart.position.set(0.42 * e, 0.06 * e, 0);
      rotors.forEach((r) => {
        r.motor.position.y = 0.045 + 0.16 * e;
      });

      // rotors: fast while flying, slowing to a stop for the exploded view
      const flying = 1 - e;
      spin += (flying * 1 - spin) * (1 - Math.exp(-dt * 2.5));
      const visualRate = reduced ? 0 : spin * 9;
      rotors.forEach((r) => {
        r.rotor.rotation.y += r.direction * visualRate * dt * Math.PI * 2 * 0.25;
        r.disc.material.opacity = Math.min(0.85, spin * 0.9);
        r.disc.visible = spin > 0.05;
      });
      blur.opacity = Math.min(0.85, spin * 0.9);

      // away from the drone's own chapter only the rotors keep turning
      if (st.focus <= 0 && !spray.visible) {
        track.set(0, 0, 0);
        explodedTags.forEach((tag) => tags.show(tag, false));
        return;
      }

      // spray from the six nozzles while flying assembled
      const spraying = !reduced && e < 0.08 && spin > 0.6 && here > 0.1;
      if (spraying) fill = Math.max(0.25, fill - dt * 0.006);
      else if (here < 0.05) fill = 1;
      level.scale.y = fill;
      level.position.y = -0.23 - 0.1 * (1 - fill);
      group.updateMatrixWorld(true);
      if (spraying) {
        const perFrame = Math.min(40, Math.round(SPRAY * dt * 0.9));
        for (let k = 0; k < perFrame; k++) {
          const nozzle = nozzles[(emitCursor + k) % 6];
          nozzle.getWorldPosition(tmp);
          group.worldToLocal(tmp);
          const i = emitCursor % SPRAY;
          emitCursor++;
          positions[i * 3] = tmp.x;
          positions[i * 3 + 1] = tmp.y;
          positions[i * 3 + 2] = tmp.z;
          const spread = 0.55;
          velocities[i * 3] = velocity.x * 0.6 + (Math.random() - 0.5) * spread;
          velocities[i * 3 + 1] = -1.6 - Math.random() * 0.8;
          velocities[i * 3 + 2] = (Math.random() - 0.5) * spread;
          life[i] = 0;
        }
      }
      let alive = false;
      for (let i = 0; i < SPRAY; i++) {
        if (life[i] < 0) continue;
        alive = true;
        life[i] += dt;
        velocities[i * 3 + 1] -= 4.5 * dt;
        velocities[i * 3] *= 1 - dt * 0.8;
        velocities[i * 3 + 2] *= 1 - dt * 0.8;
        positions[i * 3] += velocities[i * 3] * dt;
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
        if (positions[i * 3 + 1] < 0.32) {
          life[i] = -1;
          positions[i * 3 + 1] = -100;
        }
      }
      if (alive || spraying) sprayGeometry.attributes.position.needsUpdate = true;
      const fanTarget = spraying ? 0.42 : 0;
      fanMaterial.opacity += (fanTarget - fanMaterial.opacity) * (1 - Math.exp(-dt * 4));
      const fanOn = fanMaterial.opacity > 0.01;
      fans.forEach((fan) => {
        fan.visible = fanOn;
        fan.scale.set(1 + (reduced ? 0 : 0.05 * Math.sin(time * 9)), 1, 1);
      });
      spray.visible = alive;

      // the camera follows the drone down the row
      flight.getWorldPosition(tmp);
      track.copy(tmp).sub(startWorld).setY(0).multiplyScalar(0.9);

      explodedTags.forEach((tag) => tags.show(tag, here > 0.6 && e > 0.75));
    },
  };
}

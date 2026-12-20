// Team Odyssey: a representative six-wheel rocker-bogie rover in a rock garden.
// Painted in the brass accent: the part types I designed for our team's rover in Fusion 360 —
// the motor casings and the mounts that tie them to the suspension. Everything else is drawn
// for context. The suspension is solved every frame from the ground under each wheel, the
// rover drives across the yard as the page scrolls, and it can be driven by hand.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shadows, mergeStatic, microSurface } from "../materials.js";

// ------------------------------------------------------------------ dimensions (metres)
const R = 0.13; // wheel radius
const WW = 0.11; // wheel width
const XF = 0.43; // front wheel ahead of the rocker pivot plane origin
const XM = 0.02; // middle wheel
const XR = -0.43; // rear wheel
const ZW = 0.42; // wheel centre to the rover centre line
const ZL = 0.27; // plane of the rocker and bogie links
const XP = -0.08; // rocker pivot
const HP = 0.27; // rocker pivot above the wheel centres
const XB = (XF + XM) / 2; // bogie pivot
const HB = 0.13; // bogie pivot above its wheel centres
const RHO0 = Math.atan2(HB, XB - XR); // rocker chord angle on flat ground
const YARD = 6.0; // radius of the rock garden
const START_X = -3.0;
const END_X = 3.0;
const PATH_Z = 0.3;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// deterministic scatter so the yard is the same on every visit
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// rocks: [x, z, radius, height]; the first two sit on the scripted path, one under each side
const ROCKS = (() => {
  const list = [
    [-1.0, PATH_Z + ZW, 0.27, 0.15],
    [1.25, PATH_Z - ZW, 0.3, 0.13],
  ];
  const random = rng(7);
  let tries = 0;
  while (list.length < 18 && tries < 400) {
    tries++;
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * (YARD - 1.4);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(z - PATH_Z) < 1.0 && x > START_X - 0.9 && x < END_X + 0.9) continue;
    const radius = 0.14 + random() * 0.3;
    if (list.some(([bx, bz, br]) => Math.hypot(bx - x, bz - z) < br + radius + 0.35)) continue;
    list.push([x, z, radius, radius * (0.35 + random() * 0.4)]);
  }
  return list;
})();

/** Height of the yard at a local point: gentle undulation plus every rock, fading to the floor at the rim. */
function ground(x, z) {
  const r = Math.hypot(x, z);
  const edge = 1 - smooth(YARD - 1.5, YARD, r);
  let h = 0.045 + 0.022 * Math.sin(x * 1.3 + 0.4) * Math.sin(z * 1.1 - 0.2) + 0.012 * Math.sin(x * 3.1 - z * 2.3);
  for (const [rx, rz, rr, rh] of ROCKS) {
    const d2 = ((x - rx) ** 2 + (z - rz) ** 2) / (rr * rr);
    if (d2 < 1) h += rh * (1 - d2) * (1 - d2);
  }
  return h * edge;
}

// ------------------------------------------------------------------ geometry helpers
const X = new THREE.Vector3(1, 0, 0);
function rbox(w, h, d, r = 0.004, segments = 2) {
  return new RoundedBoxGeometry(w, h, d, segments, r);
}
function cylZ(r1, r2, length, segments = 32, open = false) {
  const g = new THREE.CylinderGeometry(r1, r2, length, segments, 1, open);
  g.rotateX(Math.PI / 2);
  return g;
}
function cylY(r1, r2, length, segments = 24) {
  return new THREE.CylinderGeometry(r1, r2, length, segments);
}
function at(geometry, x = 0, y = 0, z = 0) {
  geometry.translate(x, y, z);
  return geometry;
}
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}
/** A square tube between two points in the plane z = const. */
function tube(a, b, size, material) {
  const length = a.distanceTo(b);
  const m = new THREE.Mesh(rbox(length, size, size, 0.003), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(X, b.clone().sub(a).normalize());
  return m;
}
function boltRing(count, radius, boltRadius, length, z) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    list.push(at(cylZ(boltRadius, boltRadius, length, 8), Math.cos(a) * radius, Math.sin(a) * radius, z));
  }
  return list;
}
function merged(list) {
  const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  list.forEach((x) => x.dispose());
  return g;
}

// ------------------------------------------------------------------ wheel: grousered tread, curved spokes, hub
function wheelParts() {
  const tread = [];
  const band = new THREE.CylinderGeometry(R - 0.016, R - 0.016, WW, 56, 1, true);
  band.rotateX(Math.PI / 2);
  tread.push(band);
  for (const side of [-1, 1]) {
    const lip = new THREE.TorusGeometry(R - 0.016, 0.005, 6, 56);
    lip.translate(0, 0, side * (WW / 2 - 0.004));
    tread.push(lip);
  }
  const grousers = 20;
  for (let i = 0; i < grousers; i++) {
    const a = (i / grousers) * Math.PI * 2;
    // chevron grouser: two angled bars meeting at the tread centre line
    for (const side of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.016, 0.012, WW * 0.52);
      g.rotateX(side * 0.35);
      g.translate(0, 0, side * WW * 0.24);
      g.translate(R - 0.009, 0, 0);
      g.rotateZ(a);
      tread.push(g);
    }
  }
  const metal = [];
  const spokes = 6;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * 0.036, Math.sin(a) * 0.036, -0.012),
      new THREE.Vector3(Math.cos(a + 0.55) * 0.08, Math.sin(a + 0.55) * 0.08, -0.02),
      new THREE.Vector3(Math.cos(a + 0.35) * (R - 0.02), Math.sin(a + 0.35) * (R - 0.02), -0.026),
    );
    metal.push(new THREE.TubeGeometry(curve, 14, 0.0065, 6, false));
  }
  metal.push(cylZ(0.04, 0.04, WW * 0.72, 28));
  metal.push(at(cylZ(0.046, 0.046, 0.008, 28), 0, 0, WW * 0.36));
  const bolts = boltRing(6, 0.03, 0.0045, 0.006, WW * 0.36 + 0.006);
  return { tread: merged(tread), metal: merged(metal), bolts: merged(bolts) };
}

// ------------------------------------------------------------------ the part I designed: motor casing and its mount
function casingParts() {
  const body = [];
  body.push(cylZ(0.04, 0.04, 0.104, 40));
  for (let i = 0; i < 5; i++) body.push(at(cylZ(0.046, 0.046, 0.005, 40), 0, 0, -0.036 + i * 0.016));
  body.push(at(cylZ(0.049, 0.049, 0.008, 40), 0, 0, 0.056)); // wheel-side flange
  const cap = [at(cylZ(0.042, 0.042, 0.012, 40), 0, 0, 0)];
  cap.push(at(cylZ(0.009, 0.009, 0.02, 12), 0.018, 0.012, -0.012)); // cable gland
  const capBolts = boltRing(4, 0.031, 0.0035, 0.004, -0.0065);
  const flangeBolts = boltRing(6, 0.042, 0.003, 0.004, 0.062);
  return { body: merged(body), cap: merged(cap), capBolts: merged(capBolts), flangeBolts: merged(flangeBolts) };
}

function mountParts() {
  // split clamp around the casing with a tab that takes the end of the suspension tube
  const shape = new THREE.Shape();
  const w = 0.064;
  shape.moveTo(-w, -0.05);
  shape.lineTo(w, -0.05);
  shape.lineTo(w, 0.035);
  shape.quadraticCurveTo(w, 0.085, 0.022, 0.092);
  shape.lineTo(-0.022, 0.092);
  shape.quadraticCurveTo(-w, 0.085, -w, 0.035);
  shape.lineTo(-w, -0.05);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.0415, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const clamp = new THREE.ExtrudeGeometry(shape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 32 });
  clamp.translate(0, 0, -0.016);
  const slot = new THREE.BoxGeometry(0.004, 0.02, 0.04);
  slot.translate(0, -0.042, 0);
  const bolts = [at(cylY(0.0042, 0.0042, 0.05, 10).rotateZ(Math.PI / 2), 0, -0.044, -0.008), at(cylY(0.0042, 0.0042, 0.05, 10).rotateZ(Math.PI / 2), 0, -0.044, 0.008)];
  const tabBolts = [at(cylZ(0.0045, 0.0045, 0.042, 10), 0, 0.072, 0)];
  return { clamp, bolts: merged([...bolts, ...tabBolts]) };
}

function motorParts() {
  // the bought-in gear motor that lives inside the casing (seen when it is taken apart)
  const can = [cylZ(0.033, 0.033, 0.07, 32), at(cylZ(0.035, 0.035, 0.032, 32), 0, 0, 0.05)];
  const shaft = [at(cylZ(0.006, 0.006, 0.05, 12), 0, 0, 0.09)];
  return { can: merged(can), shaft: merged(shaft) };
}

function rockGeometry(seed, detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const random = rng(seed);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const offsets = Array.from({ length: 6 }, () => [random() * 6, random() * 6, random() * 6]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let n = 0;
    offsets.forEach(([a, b, c], k) => {
      n += Math.sin(v.x * (2 + k) + a) * Math.sin(v.y * (2.3 + k) + b) * Math.sin(v.z * (1.7 + k) + c) / (k + 1.5);
    });
    v.multiplyScalar(1 + n * 0.35);
    // flatten facets a little, like weathered stone
    v.y = v.y > 0 ? v.y : v.y * 0.6;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ station
export function create(ctx, station) {
  const { mats, quality, reduced, tags, journey } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  const signal = mats.accent;
  const sand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const stone = new THREE.MeshStandardMaterial({ color: "#7e776d", roughness: 0.9, metalness: 0, flatShading: true });
  const composite = new THREE.MeshPhysicalMaterial({ color: "#e9e5de", roughness: 0.5, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const lens = new THREE.MeshPhysicalMaterial({ color: "#0d1016", roughness: 0.05, metalness: 0.2, clearcoat: 1 });
  if (quality.tier === "high") microSurface(composite, { scale: 1300, strength: 0.045, key: "composite" });

  // ---------------------------------------------------------------- the yard
  const segments = quality.tier === "low" ? 90 : quality.tier === "mid" ? 130 : 170;
  const yardGeometry = new THREE.PlaneGeometry(YARD * 2, YARD * 2, segments, segments);
  yardGeometry.rotateX(-Math.PI / 2);
  const yp = yardGeometry.attributes.position;
  const colors = new Float32Array(yp.count * 3);
  const dark = new THREE.Color("#8d8273");
  const light = new THREE.Color("#c4b9a6");
  const floorTone = new THREE.Color("#c9bfad");
  const c = new THREE.Color();
  const random = rng(11);
  for (let i = 0; i < yp.count; i++) {
    const x = yp.getX(i);
    const z = yp.getZ(i);
    const h = ground(x, z);
    yp.setY(i, h + 0.004);
    const r = Math.hypot(x, z);
    const grain = 0.5 + 0.5 * Math.sin(x * 7.1 + Math.sin(z * 3.3) * 2) * Math.sin(z * 6.3 - x * 1.7);
    c.copy(dark).lerp(light, 0.35 + 0.4 * grain + (random() - 0.5) * 0.12);
    c.lerp(floorTone, smooth(YARD - 1.8, YARD, r));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  yardGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  yardGeometry.computeVertexNormals();
  const yard = new THREE.Mesh(yardGeometry, sand);
  yard.receiveShadow = true;
  group.add(yard);

  const rockGeometries = [rockGeometry(3), rockGeometry(5), rockGeometry(9)];
  ROCKS.forEach(([x, z, r, h], n) => {
    const rock = new THREE.Mesh(rockGeometries[n % 3], stone);
    rock.position.set(x, ground(x, z) - h, z);
    rock.scale.set(r * 0.82, h * 1.05, r * 0.82);
    rock.rotation.y = n * 1.7;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });
  const pebbleCount = quality.tier === "low" ? 60 : 160;
  const pebbles = new THREE.InstancedMesh(rockGeometry(13, 1), stone, pebbleCount);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const s4 = new THREE.Vector3();
  const p4 = new THREE.Vector3();
  const pebbleRandom = rng(21);
  for (let i = 0; i < pebbleCount; i++) {
    const a = pebbleRandom() * Math.PI * 2;
    const r = Math.sqrt(pebbleRandom()) * (YARD - 0.8);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const size = 0.015 + pebbleRandom() * 0.035;
    p4.set(x, ground(x, z) - size * 0.3, z);
    q4.setFromAxisAngle(s4.set(0, 1, 0), pebbleRandom() * 6.28);
    s4.set(size, size * 0.6, size);
    pebbles.setMatrixAt(i, m4.compose(p4, q4, s4));
  }
  pebbles.receiveShadow = true;
  group.add(pebbles);

  // ---------------------------------------------------------------- tread marks
  const TRAIL = 320;
  const trailTexture = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 32;
    const g = canvas.getContext("2d");
    g.fillStyle = "rgba(90, 60, 40, 0.0)";
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = "rgba(92, 62, 42, 0.55)";
    for (const y of [2, 18]) {
      g.beginPath();
      g.moveTo(10, y);
      g.lineTo(26, y + 6);
      g.lineTo(10, y + 12);
      g.lineTo(18, y + 12);
      g.lineTo(34, y + 6);
      g.lineTo(18, y);
      g.fill();
    }
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const trailMaterial = new THREE.MeshBasicMaterial({ map: trailTexture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, color: "#ffffff", opacity: 0.9 });
  const trails = [-1, 1].map(() => {
    const positions = new Float32Array(TRAIL * 4 * 3);
    const uvs = new Float32Array(TRAIL * 4 * 2);
    const index = [];
    for (let i = 0; i < TRAIL; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    const m = new THREE.Mesh(geometry, trailMaterial);
    m.frustumCulled = false;
    m.renderOrder = 2;
    group.add(m);
    return { geometry, positions, uvs, head: 0, last: null, distance: 0 };
  });
  const across = new THREE.Vector3();
  const pushTrail = (trail, point, side) => {
    if (!trail.last) {
      trail.last = point.clone();
      return;
    }
    const step = trail.last.distanceTo(point);
    if (step < 0.05) return;
    if (step > 0.3) {
      const pieces = Math.min(60, Math.ceil(step / 0.15));
      const from = trail.last.clone();
      for (let i = 1; i <= pieces; i++) pushTrail(trail, from.clone().lerp(point, i / pieces), side);
      return;
    }
    across.subVectors(point, trail.last).normalize();
    across.set(-across.z, 0, across.x).multiplyScalar(WW * 0.5);
    const k = trail.head % TRAIL;
    const a0 = trail.last;
    const h0 = ground(a0.x, a0.z) + 0.006;
    const h1 = ground(point.x, point.z) + 0.006;
    trail.positions.set([a0.x - across.x, h0, a0.z - across.z, a0.x + across.x, h0, a0.z + across.z, point.x - across.x, h1, point.z - across.z, point.x + across.x, h1, point.z + across.z], k * 12);
    const u0 = trail.distance / 0.25;
    trail.distance += step;
    const u1 = trail.distance / 0.25;
    trail.uvs.set([u0, 0, u0, 1, u1, 0, u1, 1], k * 8);
    trail.head++;
    trail.last.copy(point);
    trail.geometry.attributes.position.needsUpdate = true;
    trail.geometry.attributes.uv.needsUpdate = true;
    void side;
  };

  // ---------------------------------------------------------------- the rover
  const rover = new THREE.Group(); // origin: midway between the rocker pivots
  rover.rotation.order = "YZX";
  group.add(rover);
  const body = new THREE.Group(); // the chassis and everything bolted to it
  rover.add(body);

  // chassis box: composite panels on a graphite frame
  const chassis = mesh(rbox(0.64, 0.15, 0.38, 0.014, 3), composite, -0.02, 0.01, 0);
  body.add(chassis);
  for (const y of [-0.066, 0.086]) {
    for (const z of [-0.19, 0.19]) body.add(mesh(rbox(0.66, 0.018, 0.018, 0.003), mats.graphite, -0.02, y, z));
    for (const x of [-0.35, 0.31]) body.add(mesh(rbox(0.018, 0.018, 0.4, 0.003), mats.graphite, x, y, 0));
  }
  for (const x of [-0.35, -0.02, 0.31]) for (const z of [-0.19, 0.19]) body.add(mesh(rbox(0.018, 0.17, 0.018, 0.003), mats.graphite, x, 0.01, z));
  // deck plate and electronics hatch with vents
  body.add(mesh(rbox(0.6, 0.008, 0.34, 0.003), mats.aluminium, -0.02, 0.092, 0));
  body.add(mesh(rbox(0.26, 0.04, 0.2, 0.008), mats.graphite, 0.08, 0.115, 0));
  for (let i = 0; i < 6; i++) body.add(mesh(new THREE.BoxGeometry(0.16, 0.004, 0.008), mats.ink, 0.08, 0.137, -0.06 + i * 0.024));
  // bolt rows along the side panels
  for (const z of [-0.192, 0.192]) {
    for (let i = 0; i < 9; i++) body.add(mesh(cylZ(0.004, 0.004, 0.006, 8), mats.steel, -0.31 + i * 0.075, 0.07, z));
  }
  // front hazard cameras
  for (const z of [-0.08, 0.08]) {
    body.add(mesh(rbox(0.03, 0.03, 0.05, 0.004), mats.graphite, 0.31, -0.02, z));
    body.add(mesh(cylZ(0.009, 0.009, 0.01, 16).rotateY(Math.PI / 2), lens, 0.327, -0.02, z));
  }
  // emergency stop on the rear deck
  body.add(mesh(rbox(0.06, 0.02, 0.06, 0.006), new THREE.MeshStandardMaterial({ color: "#f2c21b", roughness: 0.5 }), -0.27, 0.105, -0.1));
  body.add(mesh(cylY(0.022, 0.018, 0.022, 24), new THREE.MeshStandardMaterial({ color: "#d4190f", roughness: 0.35 }), -0.27, 0.126, -0.1));
  // satellite navigation receiver
  body.add(mesh(cylY(0.035, 0.04, 0.018, 28), mats.porcelainMatte, -0.12, 0.106, 0.11));

  // mast with pan-tilt stereo camera
  const mast = new THREE.Group();
  mast.position.set(-0.2, 0.096, 0.1);
  body.add(mast);
  mast.add(mesh(cylY(0.03, 0.034, 0.02, 24), mats.graphite, 0, 0.01, 0));
  mast.add(mesh(cylY(0.016, 0.016, 0.5, 20), mats.aluminium, 0, 0.27, 0));
  const pan = new THREE.Group();
  pan.position.y = 0.53;
  mast.add(pan);
  pan.add(mesh(cylY(0.028, 0.028, 0.04, 24), mats.graphite, 0, 0, 0));
  pan.add(mesh(rbox(0.03, 0.06, 0.12, 0.004), mats.aluminium, 0, 0.04, 0));
  const tilt = new THREE.Group();
  tilt.position.y = 0.075;
  pan.add(tilt);
  tilt.add(mesh(rbox(0.06, 0.05, 0.17, 0.01), mats.graphite, 0.0, 0, 0));
  for (const z of [-0.055, 0.055]) {
    tilt.add(mesh(cylZ(0.016, 0.016, 0.012, 24).rotateY(Math.PI / 2), mats.ink, 0.034, 0, z));
    tilt.add(mesh(cylZ(0.011, 0.011, 0.006, 24).rotateY(Math.PI / 2), lens, 0.041, 0, z));
  }
  tilt.add(mesh(rbox(0.004, 0.012, 0.03, 0.002), signal, 0.031, 0.016, 0));
  // whip antenna
  body.add(mesh(cylY(0.012, 0.016, 0.03, 16), mats.graphite, -0.3, 0.11, -0.13));
  body.add(mesh(cylY(0.003, 0.004, 0.42, 8), mats.ink, -0.3, 0.33, -0.13));

  // a compact arm stowed on the front deck
  const arm = new THREE.Group();
  arm.position.set(0.22, 0.096, -0.07);
  body.add(arm);
  arm.add(mesh(cylY(0.04, 0.045, 0.035, 28), mats.graphite, 0, 0.018, 0));
  const shoulder = new THREE.Group();
  shoulder.position.y = 0.06;
  arm.add(shoulder);
  shoulder.add(mesh(rbox(0.05, 0.05, 0.07, 0.006), mats.aluminium, 0, 0, 0));
  shoulder.add(mesh(cylZ(0.022, 0.022, 0.09, 20), mats.graphite, 0, 0, 0));
  const upperArm = new THREE.Group();
  shoulder.add(upperArm);
  upperArm.add(mesh(rbox(0.3, 0.028, 0.028, 0.003), mats.aluminium, 0.15, 0, 0));
  upperArm.add(mesh(cylZ(0.009, 0.009, 0.2, 12).rotateY(Math.PI / 2), mats.graphite, 0.12, 0.03, 0));
  upperArm.add(mesh(cylZ(0.005, 0.005, 0.12, 10).rotateY(Math.PI / 2), mats.steel, 0.24, 0.03, 0));
  const elbow = new THREE.Group();
  elbow.position.x = 0.3;
  upperArm.add(elbow);
  elbow.add(mesh(cylZ(0.02, 0.02, 0.06, 20), mats.graphite, 0, 0, 0));
  elbow.add(mesh(rbox(0.24, 0.024, 0.024, 0.003), mats.aluminium, 0.12, 0, 0));
  const wrist = new THREE.Group();
  wrist.position.x = 0.24;
  elbow.add(wrist);
  wrist.add(mesh(cylZ(0.017, 0.017, 0.05, 20), mats.graphite, 0, 0, 0));
  wrist.add(mesh(rbox(0.04, 0.03, 0.05, 0.004), mats.aluminium, 0.03, 0, 0));
  for (const z of [-0.016, 0.016]) wrist.add(mesh(rbox(0.06, 0.008, 0.01, 0.002), mats.ink, 0.075, 0, z));
  shoulder.rotation.y = 0;
  upperArm.rotation.z = 2.55;
  elbow.rotation.z = -2.25;
  wrist.rotation.z = -0.6;

  // ---------------------------------------------------------------- suspension, wheels, motor casings and mounts
  const wheelGeo = wheelParts();
  const treadMaterial = new THREE.MeshStandardMaterial({ color: "#2b2e33", roughness: 0.62, metalness: 0.35 });
  const casingGeo = casingParts();
  const mountGeo = mountParts();
  const motorGeo = motorParts();
  const pivotBearing = cylZ(0.03, 0.03, 0.05, 28);
  const linkSize = 0.026;

  const highlightable = []; // meshes painted signal when the visitor asks to see my parts
  const corners = []; // per wheel: { group, wheel, casing, cap, motor, clamp, side, x, spin }
  const sides = [];
  const leverTops = [];

  const makeCorner = (parent, x, side, frontLeft) => {
    // a corner is the wheel, its motor casing and the mount, positioned at the wheel centre
    const corner = new THREE.Group();
    corner.position.set(x, 0, 0);
    parent.add(corner);
    const z = side * ZW;
    const outward = side;
    const clamp = mesh(mountGeo.clamp, signal, 0, 0, side * ZL);
    const clampBolts = mesh(mountGeo.bolts, mats.steel, 0, 0, side * ZL);
    corner.add(clamp, clampBolts);
    const casing = new THREE.Group();
    casing.position.set(0, 0, side * (ZL + 0.04));
    casing.rotation.y = side > 0 ? 0 : Math.PI;
    corner.add(casing);
    const casingBody = mesh(casingGeo.body, signal, 0, 0, 0);
    const flangeBolts = mesh(casingGeo.flangeBolts, mats.steel, 0, 0, 0);
    casing.add(casingBody, flangeBolts);
    const cap = new THREE.Group();
    cap.position.z = -0.058;
    casing.add(cap);
    cap.add(mesh(casingGeo.cap, signal), mesh(casingGeo.capBolts, mats.steel));
    const motor = new THREE.Group();
    casing.add(motor);
    motor.add(mesh(motorGeo.can, mats.graphite), mesh(motorGeo.shaft, mats.steel));
    motor.visible = false;
    const wheel = new THREE.Group();
    wheel.position.z = z;
    wheel.rotation.y = side > 0 ? 0 : Math.PI;
    corner.add(wheel);
    const spin = new THREE.Group();
    wheel.add(spin);
    spin.add(mesh(wheelGeo.tread, treadMaterial), mesh(wheelGeo.metal, mats.aluminium), mesh(wheelGeo.bolts, mats.steel));
    highlightable.push(clamp, casingBody, cap.children[0]);
    corners.push({ corner, wheel, spin, casing, cap, motor, clamp, clampBolts, side, x, frontLeft, outward });
    return corner;
  };

  for (const side of [1, -1]) {
    // rocker: pivots on the chassis side; rear leg to the rear wheel, front leg to the bogie pivot
    const rocker = new THREE.Group();
    rocker.position.set(XP, 0, 0);
    body.add(rocker);
    const pz = side * ZL;
    const pivot = new THREE.Vector3(0, 0, pz);
    const rearEnd = new THREE.Vector3(XR - XP, -HP + 0.075, pz);
    const bogieEnd = new THREE.Vector3(XB - XP, -HP + HB, pz);
    rocker.add(tube(pivot, rearEnd, linkSize, mats.aluminium));
    rocker.add(tube(pivot, bogieEnd, linkSize, mats.aluminium));
    rocker.add(mesh(pivotBearing, mats.graphite, 0, 0, pz));
    rocker.add(mesh(cylZ(0.012, 0.012, ZL - 0.17, 16), mats.steel, 0, 0, side * (0.19 + (ZL - 0.19) / 2)));
    // lever that drives the differential bar
    const lever = tube(new THREE.Vector3(0, 0, pz - side * 0.03), new THREE.Vector3(0, 0.15, pz - side * 0.03), 0.016, mats.graphite);
    rocker.add(lever);
    const leverTop = new THREE.Object3D();
    leverTop.position.set(0, 0.15, pz - side * 0.03);
    rocker.add(leverTop);
    leverTops.push(leverTop);
    const rear = makeCorner(rocker, XR - XP, side, false);
    rear.position.y = -HP;

    // bogie: pivots at the front end of the rocker; carries the middle and front wheels
    const bogie = new THREE.Group();
    bogie.position.copy(bogieEnd).setZ(0);
    rocker.add(bogie);
    const bp = new THREE.Vector3(0, 0, pz);
    const frontEnd = new THREE.Vector3(XF - XB, -HB + 0.075, pz);
    const midEnd = new THREE.Vector3(XM - XB, -HB + 0.075, pz);
    bogie.add(tube(bp, frontEnd, linkSize, mats.aluminium));
    bogie.add(tube(bp, midEnd, linkSize, mats.aluminium));
    bogie.add(mesh(cylZ(0.026, 0.026, 0.045, 24), mats.graphite, 0, 0, pz));
    const front = makeCorner(bogie, XF - XB, side, side > 0);
    front.position.y = -HB;
    const mid = makeCorner(bogie, XM - XB, side, false);
    mid.position.y = -HB;
    sides.push({ side, rocker, bogie });
  }

  // differential bar across the top of the chassis, with a link to each rocker lever
  const diff = new THREE.Group();
  diff.position.set(XP, 0.135, 0);
  body.add(diff);
  diff.add(mesh(cylY(0.024, 0.024, 0.03, 24), mats.graphite, 0, -0.012, 0));
  const diffBar = mesh(rbox(0.03, 0.022, 0.5, 0.004), mats.aluminium, 0, 0, 0);
  diff.add(diffBar);
  const diffEnds = [1, -1].map((side) => {
    const end = new THREE.Object3D();
    end.position.set(0, 0, side * 0.24);
    diff.add(end);
    return end;
  });
  const diffLinks = [0, 1].map(() => {
    const link = mesh(cylY(0.005, 0.005, 1, 8), mats.steel);
    body.add(link);
    return link;
  });

  shadows(rover);

  // ---------------------------------------------------------------- annotations
  const tagAt = (object, offset, title, note, side, groupName) => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...offset);
    object.add(anchor);
    return tags.add({ title, note, side, object: anchor, group: groupName });
  };
  const leftFront = corners.find((c) => c.frontLeft);
  const overviewTags = [
    tagAt(sides[0].rocker, [-0.14, -0.08, ZL + 0.02], "Rocker", "Rear wheel to the bogie pivot", "left"),
    tagAt(sides[0].bogie, [0, -0.02, ZL + 0.02], "Bogie", "Front and middle wheels share one pivot", "right"),
    tagAt(diff, [0, 0.02, 0.24], "Differential bar", "Averages the two rockers so the body stays level", "right"),
    tagAt(leftFront.casing, [0, 0.05, 0.02], "Motor casing and mount", "My design · Fusion 360 · one per wheel", "right"),
  ];
  const casingGroup = "rover-casing";
  const casingCentre = new THREE.Object3D();
  leftFront.corner.add(casingCentre);
  casingCentre.position.set(0, 0, ZW * 0.85);
  tags.group(casingGroup, { center: casingCentre, spread: 0.1, gap: 10 });
  const casingTags = [
    tagAt(leftFront.casing, [0, 0.048, 0.01], "Motor casing", "My design in Fusion 360: carries the wheel load into the leg", "right", casingGroup),
    tagAt(leftFront.clamp, [0, 0.09, 0], "Mount clamp", "My design: ties the casing to the suspension leg", "left", casingGroup),
    tagAt(leftFront.motor, [0, 0.036, 0.02], "Gear motor", "Bought-in drive motor, one per wheel", "left", casingGroup),
    tagAt(leftFront.cap, [0, 0.045, 0], "End cap", "Closes the casing; the cable leaves through a gland", "left", casingGroup),
    tagAt(leftFront.wheel, [0, R + 0.01, 0], "Wheel and hub", "Chevron grousers for loose ground", "right", casingGroup),
  ];

  // ---------------------------------------------------------------- page controls
  const casingButton = document.querySelector("[data-rover-casing]");
  const casingLabel = document.querySelector("[data-rover-casing-label]");
  const driveButton = document.querySelector("[data-rover-drive]");
  const driveLayer = document.querySelector("[data-drive]");
  const driveExit = document.querySelector("[data-drive-exit]");
  const driveReadout = document.querySelector("[data-drive-readout]");
  const stick = document.querySelector("[data-drive-stick]");
  const knob = stick?.querySelector("[data-drive-knob]");
  let casingOpen = 0;
  casingButton?.addEventListener("click", () => {
    casingOpen = casingOpen > 0.5 ? 0 : 1;
    casingButton.setAttribute("aria-pressed", String(casingOpen > 0.5));
    if (casingLabel) casingLabel.textContent = casingOpen > 0.5 ? "Close the casing" : "Open the motor casing";
  });

  const input = { throttle: 0, steer: 0, keys: new Set(), stickX: 0, stickY: 0 };
  let mode = "script"; // script · drive · return
  const enterDrive = () => {
    if (mode === "drive") return;
    mode = "drive";
    document.body.classList.add("is-driving");
    journey.lenis?.stop();
    if (driveLayer) driveLayer.hidden = false;
    requestAnimationFrame(() => driveLayer?.classList.add("is-open"));
    driveExit?.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent("workcell:drive", { detail: { on: true } }));
  };
  const exitDrive = () => {
    if (mode !== "drive") return;
    mode = "return";
    returnClock = 0;
    returnFrom.copy(pose);
    document.body.classList.remove("is-driving");
    journey.lenis?.start();
    driveLayer?.classList.remove("is-open");
    setTimeout(() => {
      if (driveLayer && mode !== "drive") driveLayer.hidden = true;
    }, 400);
    input.keys.clear();
    input.stickX = input.stickY = 0;
    driveButton?.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent("workcell:drive", { detail: { on: false } }));
  };
  driveButton?.addEventListener("click", enterDrive);
  driveExit?.addEventListener("click", exitDrive);
  const keyMap = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
  window.addEventListener("keydown", (event) => {
    if (mode !== "drive") return;
    if (event.key === "Escape") {
      exitDrive();
      return;
    }
    const k = keyMap[event.code];
    if (k) {
      input.keys.add(k);
      event.preventDefault();
    }
  });
  window.addEventListener("keyup", (event) => {
    const k = keyMap[event.code];
    if (k) input.keys.delete(k);
  });
  if (stick) {
    let active = null;
    const setStick = (event) => {
      const rect = stick.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const len = Math.hypot(dx, dy);
      const k = len > 1 ? 1 / len : 1;
      input.stickX = dx * k;
      input.stickY = -dy * k;
      if (knob) knob.style.transform = `translate(${(dx * k * 34).toFixed(1)}px, ${(dy * k * 34).toFixed(1)}px)`;
    };
    stick.addEventListener("pointerdown", (event) => {
      active = event.pointerId;
      stick.setPointerCapture(event.pointerId);
      setStick(event);
    });
    stick.addEventListener("pointermove", (event) => {
      if (event.pointerId === active) setStick(event);
    });
    const release = (event) => {
      if (event.pointerId !== active) return;
      active = null;
      input.stickX = input.stickY = 0;
      if (knob) knob.style.transform = "";
    };
    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
  }

  // ---------------------------------------------------------------- state
  const pose = new THREE.Vector3(START_X, 0, PATH_Z); // x, heading, z  (heading stored in y)
  const returnFrom = new THREE.Vector3();
  const scripted = new THREE.Vector3();
  let returnClock = 0;
  let speed = 0;
  let turn = 0;
  const lastPos = new THREE.Vector2(pose.x, pose.z);
  let casing = 0;
  let highlight = 1;
  const forward = new THREE.Vector3();
  const lateral = new THREE.Vector3();
  const wheelWorld = new THREE.Vector3();
  const startWorld = new THREE.Vector3(START_X, 0, PATH_Z).add(station.center);
  const track = new THREE.Vector3();
  const view = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 52, shift: new THREE.Vector2(0, 0), weight: 0 };
  const greyPaint = new THREE.MeshStandardMaterial({ color: "#9aa0a8", roughness: 0.45, metalness: 0.4 });
  const tmp = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const sideState = [
    { rho: 0, beta: 0, pivotY: 0 },
    { rho: 0, beta: 0, pivotY: 0 },
  ];
  let readoutClock = 0;

  const groundAt = (localX, localZ) => ground(localX, localZ);

  const solveSuspension = (x, z, heading) => {
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    forward.set(c, 0, -s);
    lateral.set(s, 0, c);
    sides.forEach((entry, n) => {
      const zw = entry.side * ZW;
      const h = (wx) => groundAt(x + forward.x * wx + lateral.x * zw, z + forward.z * wx + lateral.z * zw) + R;
      const cF = h(XF);
      const cM = h(XM);
      const cR = h(XR);
      const beta = Math.atan2(cF - cM, XF - XM);
      const yB = (cF + cM) / 2 + HB * Math.cos(beta);
      const rho = Math.atan2(yB - cR, XB - XR) - RHO0;
      const pivotY = cR + (XP - XR) * Math.sin(rho) + HP * Math.cos(rho);
      sideState[n].rho = rho;
      sideState[n].beta = beta;
      sideState[n].pivotY = pivotY;
    });
    const pitch = (sideState[0].rho + sideState[1].rho) / 2;
    const roll = Math.atan2(sideState[0].pivotY - sideState[1].pivotY, 2 * ZL);
    const height = (sideState[0].pivotY + sideState[1].pivotY) / 2;
    rover.position.set(x, height, z);
    rover.rotation.set(-roll, heading, pitch);
    // the pivot plane sits at x = XP in the rover, so shift the body back to keep the wheels on their spots
    sides.forEach((entry, n) => {
      entry.rocker.rotation.z = sideState[n].rho - pitch;
      entry.bogie.rotation.z = sideState[n].beta - sideState[n].rho;
    });
    return { pitch, roll };
  };

  const instance = {
    group,
    track,
    view,
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      const here = w("odyssey");
      const overview = w("experience");
      const hold = st.holds?.odyssey ?? 0;

      // where the rover should be
      const travel = smooth(0.06, 0.94, hold);
      scripted.set(START_X + (END_X - START_X) * travel, 0, PATH_Z);
      if (mode === "script") {
        pose.copy(scripted);
      } else if (mode === "return") {
        returnClock += dt;
        const k = smooth(0, 1.4, returnClock);
        let dh = -returnFrom.y;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        pose.set(returnFrom.x + (scripted.x - returnFrom.x) * k, returnFrom.y + dh * k, returnFrom.z + (scripted.z - returnFrom.z) * k);
        if (returnClock > 1.4) mode = "script";
      } else {
        // driving by hand: skid steering with acceleration limits
        const ahead = input.keys.has("up") ? 1 : 0;
        const back = input.keys.has("down") ? 1 : 0;
        const left = input.keys.has("left") ? 1 : 0;
        const right = input.keys.has("right") ? 1 : 0;
        const throttle = THREE.MathUtils.clamp(ahead - back + input.stickY, -1, 1);
        const steer = THREE.MathUtils.clamp(left - right - input.stickX, -1, 1);
        const vTarget = throttle * 0.75;
        const wTarget = steer * 1.1;
        speed += THREE.MathUtils.clamp(vTarget - speed, -1.6 * dt, 1.6 * dt);
        turn += THREE.MathUtils.clamp(wTarget - turn, -3 * dt, 3 * dt);
        pose.y += turn * dt;
        pose.x += Math.cos(pose.y) * speed * dt;
        pose.z += -Math.sin(pose.y) * speed * dt;
        const r = Math.hypot(pose.x, pose.z);
        const limit = YARD - 1.1;
        if (r > limit) {
          pose.x *= limit / r;
          pose.z *= limit / r;
          speed *= 0.6;
        }
      }

      const { pitch, roll } = solveSuspension(pose.x, pose.z, pose.y);

      // wheels turn with the distance each side travelled
      const dx = pose.x - lastPos.x;
      const dz = pose.z - lastPos.y;
      const moved = dx * Math.cos(pose.y) - dz * Math.sin(pose.y);
      lastPos.set(pose.x, pose.z);
      const turning = mode === "drive" ? turn * dt : 0;
      for (const corner of corners) {
        const distance = moved - corner.side * ZW * turning;
        corner.spin.rotation.z -= (distance / R) * (corner.side > 0 ? 1 : -1);
      }

      // tread marks behind each side
      if (Math.abs(moved) > 0 || mode === "drive") {
        sides.forEach((entry, n) => {
          const zw = entry.side * ZW;
          wheelWorld.set(pose.x + forward.x * XR + lateral.x * zw, 0, pose.z + forward.z * XR + lateral.z * zw);
          pushTrail(trails[n], wheelWorld, entry.side);
        });
      }

      // differential: the bar yaws as the rockers swing in opposite directions
      const delta = sideState[0].rho - pitch;
      diff.rotation.y = -delta * 0.9;
      body.updateMatrixWorld(true);
      sides.forEach((entry, n) => {
        leverTops[n].getWorldPosition(tmp);
        diffEnds[n].getWorldPosition(tmpB);
        body.worldToLocal(tmp);
        body.worldToLocal(tmpB);
        const link = diffLinks[n];
        link.position.copy(tmp).add(tmpB).multiplyScalar(0.5);
        link.scale.set(1, Math.max(0.01, tmp.distanceTo(tmpB)), 1);
        link.quaternion.setFromUnitVectors(up, tmpB.sub(tmp).normalize());
      });

      // the mast camera scans; the arm stays stowed while driving
      pan.rotation.y = reduced ? 0 : 0.35 * Math.sin(time * 0.45);
      tilt.rotation.z = -0.12 + (reduced ? 0 : 0.06 * Math.sin(time * 0.7));

      // motor casing taken apart (front left corner)
      const casingTarget = here > 0.5 && mode !== "drive" ? casingOpen : 0;
      casing += (casingTarget - casing) * (reduced ? 1 : 1 - Math.exp(-dt * 4));
      const e = casing;
      leftFront.wheel.position.z = ZW + 0.32 * e;
      leftFront.casing.position.z = ZL + 0.04 + 0.1 * e;
      leftFront.cap.position.z = -0.058 - 0.16 * e;
      leftFront.motor.visible = e > 0.02;
      leftFront.motor.position.z = -0.1 * e;
      leftFront.clamp.position.y = 0.0;

      // my parts stand out in signal paint while the rover is the subject
      const highlightTarget = here + overview > 0.3 ? 1 : 0;
      highlight += (highlightTarget - highlight) * (1 - Math.exp(-dt * 3));
      const paint = highlight > 0.5 ? signal : greyPaint;
      for (const m of highlightable) if (m.material !== paint) m.material = paint;

      // camera: track the rover along the yard; chase it while driving; come in close to the
      // front-left corner while its motor casing is open
      rover.getWorldPosition(tmp);
      track.copy(tmp).sub(startWorld).setY(0).multiplyScalar(mode === "drive" ? 0 : 0.92);
      const chase = mode === "drive" ? 1 : 0;
      const inspect = mode === "script" ? e : 0;
      const viewTarget = Math.max(chase, inspect);
      view.weight += (viewTarget - view.weight) * (1 - Math.exp(-dt * 3));
      if (view.weight > 0.001) {
        const heading = pose.y;
        const fx = Math.cos(heading);
        const fz = -Math.sin(heading);
        const lx = Math.sin(heading);
        const lz = Math.cos(heading);
        if (mode === "script") {
          leftFront.casing.getWorldPosition(tmpB);
          // from ahead of the corner, so the casing's explode axis runs across the frame
          view.pos.set(tmpB.x + fx * 1.25 + lx * 0.62, tmpB.y + 0.4, tmpB.z + fz * 1.25 + lz * 0.62);
          view.look.set(tmpB.x + lx * 0.2, tmpB.y + 0.02, tmpB.z + lz * 0.2);
          view.fov = 32;
          view.shift.set(0.17, 0);
        } else {
          view.pos.set(tmp.x - fx * 2.4 + lx * 0.9, tmp.y + 1.25, tmp.z - fz * 2.4 + lz * 0.9);
          view.look.set(tmp.x + fx * 0.7, tmp.y + 0.1, tmp.z + fz * 0.7);
          view.fov = 52;
          view.shift.set(0, 0);
        }
      }

      // annotations
      const showOverview = here > 0.6 && casing < 0.3 && mode === "script" && hold > 0.08 && hold < 0.92;
      overviewTags.forEach((tag) => tags.show(tag, showOverview));
      casingTags.forEach((tag) => tags.show(tag, here > 0.6 && casing > 0.6 && mode !== "drive"));

      // live readout while driving
      readoutClock += dt;
      if (mode === "drive" && driveReadout && readoutClock > 0.1) {
        readoutClock = 0;
        const deg = 180 / Math.PI;
        const rockerL = (sideState[0].rho - pitch) * deg;
        driveReadout.innerHTML = `<span><small>Speed</small><b>${Math.abs(speed).toFixed(2)}</b> m/s</span><span><small>Rocker swing</small><b>${rockerL >= 0 ? "+" : "−"}${Math.abs(rockerL).toFixed(1)}</b>°</span><span><small>Body pitch</small><b>${pitch >= 0 ? "+" : "−"}${Math.abs(pitch * deg).toFixed(1)}</b>°</span><span><small>Body roll</small><b>${roll >= 0 ? "+" : "−"}${Math.abs(roll * deg).toFixed(1)}</b>°</span>`;
      }
      void quality;
    },
  };
  // static parts merge per material to keep draw calls down; bolts and other small parts
  // do not need to cast shadows
  mergeStatic(body, new Set([mast, arm, diff, ...sides.map((s) => s.rocker), ...diffLinks]));
  rover.traverse((object) => {
    if (!object.isMesh) return;
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    if (object.geometry.boundingSphere.radius < 0.03) object.castShadow = false;
  });
  solveSuspension(pose.x, pose.z, pose.y);
  return instance;
}

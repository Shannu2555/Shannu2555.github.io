// A representative six-axis industrial arm, modelled module by module, with closed-form
// inverse kinematics (spherical wrist: position and orientation solve separately), joint
// dynamics, a laser tool that lands where the visitor points, and an exploded view with
// engineering annotations.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { shadows, mergeStatic } from "../materials.js";

// kinematic dimensions in metres
const H1 = 0.68; // floor of the robot to joint 2
const A1 = 0.16; // joint 2 ahead of the joint 1 axis
const A2 = 0.7; // upper arm, joint 2 to joint 3
const A3 = 0.045; // forearm axis above joint 3
const D4 = 0.66; // joint 3 to the wrist centre, along the forearm
const D6 = 0.115; // wrist centre to the flange face
const TOOL = 0.16; // flange face to the laser emitter
const ROLL_AT = 0.34; // where joint 4 splits the forearm
const PLINTH = 0.1;
const L3 = Math.hypot(D4, A3);
const PHI3 = Math.atan2(A3, D4);
const DEG = Math.PI / 180;
const LIMITS = [[-170, 170], [-60, 85], [-75, 150], [-185, 185], [-125, 125], [-350, 350]].map(([a, b]) => [a * DEG, b * DEG]);
const DISPLAY_POSE = [0.5, -0.04, -0.12, 0.0, 0.9, 0.0];
const JOINT_NAMES = ["Base", "Shoulder", "Elbow", "Forearm roll", "Wrist pitch", "Flange roll"];

const geometryCache = new Map();
function cyl(r1, r2, length, axis = "y", segments = 48) {
  const key = `${r1}|${r2}|${length}|${axis}|${segments}`;
  if (geometryCache.has(key)) return geometryCache.get(key);
  const g = new THREE.CylinderGeometry(r1, r2, length, segments);
  if (axis === "x") g.rotateZ(-Math.PI / 2);
  if (axis === "z") g.rotateX(Math.PI / 2);
  geometryCache.set(key, g);
  return g;
}
function box(w, h, d, r = 0.02) {
  return new RoundedBoxGeometry(w, h, d, 4, r);
}
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

/** Tapered outline of a cast link: two circles joined by their outer tangents. */
function linkGeometry(r0, r1, length, depth) {
  const sinB = (r0 - r1) / length;
  const b = Math.asin(sinB);
  const shape = new THREE.Shape();
  shape.moveTo(r0 * Math.cos(b), r0 * Math.sin(b));
  shape.lineTo(r1 * Math.cos(b), length + r1 * Math.sin(b));
  shape.absarc(0, length, r1, b, Math.PI - b, false);
  shape.lineTo(-r0 * Math.cos(b), r0 * Math.sin(b));
  shape.absarc(0, 0, r0, Math.PI - b, Math.PI * 2 + b, false);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 4, curveSegments: 48 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

function boltCircle(material, radius, count, boltRadius, axis, offset) {
  const group = new THREE.Group();
  const g = cyl(boltRadius, boltRadius, 0.012, axis, 12);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const b = mesh(g, material);
    if (axis === "z") b.position.set(Math.cos(a) * radius, Math.sin(a) * radius, offset);
    else if (axis === "x") b.position.set(offset, Math.cos(a) * radius, Math.sin(a) * radius);
    else b.position.set(Math.cos(a) * radius, offset, Math.sin(a) * radius);
    group.add(b);
  }
  return group;
}

// ------------------------------------------------------------------ cable that follows the joints
class Cable {
  constructor(material, segments = 36, radial = 10, radius = 0.018) {
    this.segments = segments;
    this.radial = radial;
    this.radius = radius;
    const count = (segments + 1) * radial;
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.normals, 3).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < segments; i++) {
      for (let r = 0; r < radial; r++) {
        const a = i * radial + r;
        const b = i * radial + ((r + 1) % radial);
        const c = (i + 1) * radial + r;
        const d = (i + 1) * radial + ((r + 1) % radial);
        index.push(a, c, b, b, c, d);
      }
    }
    this.geometry.setIndex(index);
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.curve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(2, 0, 0), new THREE.Vector3(3, 0, 0)], false, "centripetal");
    this.t = new THREE.Vector3();
    this.n = new THREE.Vector3(0, 1, 0);
    this.bn = new THREE.Vector3();
    this.p = new THREE.Vector3();
    this.prevT = new THREE.Vector3();
    this.axis = new THREE.Vector3();
  }

  update(points) {
    this.curve.points.forEach((p, i) => p.copy(points[i]));
    for (let i = 0; i <= this.segments; i++) {
      const u = i / this.segments;
      this.curve.getPointAt(u, this.p);
      this.curve.getTangentAt(u, this.t).normalize();
      if (i === 0) {
        this.n.set(0, 1, 0);
        if (Math.abs(this.n.dot(this.t)) > 0.9) this.n.set(1, 0, 0);
        this.n.sub(this.axis.copy(this.t).multiplyScalar(this.n.dot(this.t))).normalize();
      } else {
        this.axis.crossVectors(this.prevT, this.t);
        const s = this.axis.length();
        if (s > 1e-6) this.n.applyAxisAngle(this.axis.normalize(), Math.asin(Math.min(1, s)));
        this.n.sub(this.axis.copy(this.t).multiplyScalar(this.n.dot(this.t))).normalize();
      }
      this.prevT.copy(this.t);
      this.bn.crossVectors(this.t, this.n);
      for (let r = 0; r < this.radial; r++) {
        const a = (r / this.radial) * Math.PI * 2;
        const cx = Math.cos(a);
        const sx = Math.sin(a);
        const nx = cx * this.n.x + sx * this.bn.x;
        const ny = cx * this.n.y + sx * this.bn.y;
        const nz = cx * this.n.z + sx * this.bn.z;
        const k = (i * this.radial + r) * 3;
        this.positions[k] = this.p.x + nx * this.radius;
        this.positions[k + 1] = this.p.y + ny * this.radius;
        this.positions[k + 2] = this.p.z + nz * this.radius;
        this.normals[k] = nx;
        this.normals[k + 1] = ny;
        this.normals[k + 2] = nz;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ closed-form inverse kinematics
const mR03 = new THREE.Matrix4();
const mTmp = new THREE.Matrix4();
const mTarget = new THREE.Matrix4();
const vx = new THREE.Vector3();
const vy = new THREE.Vector3();
const vz = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const wrapNear = (angle, reference) => angle + Math.round((reference - angle) / (Math.PI * 2)) * Math.PI * 2;

/** Joint angles that put the wrist centre at `wrist` with the tool axis along `dir` (robot frame). */
function solve(wrist, dir, current, out) {
  const q1 = Math.atan2(-wrist.z, wrist.x);
  const r = Math.hypot(wrist.x, wrist.z) - A1;
  const s = wrist.y - H1;
  let D = Math.hypot(r, s);
  D = THREE.MathUtils.clamp(D, Math.abs(A2 - L3) + 1e-3, A2 + L3 - 1e-3);
  const delta = Math.acos(THREE.MathUtils.clamp((A2 * A2 + D * D - L3 * L3) / (2 * A2 * D), -1, 1));
  const alpha2 = Math.atan2(s, r) + delta;
  const q2 = Math.PI / 2 - alpha2;
  const er = A2 * Math.cos(alpha2);
  const es = A2 * Math.sin(alpha2);
  const beta = Math.atan2(s - es, r - er) - PHI3;
  const q3 = -beta - q2;

  // orientation: R36 = R03^T * R_target, decomposed as roll (x), pitch (z), roll (x)
  vx.copy(dir).normalize();
  vy.copy(UP).addScaledVector(vx, -UP.dot(vx));
  if (vy.lengthSq() < 1e-4) vy.set(Math.cos(q1), 0, -Math.sin(q1));
  vy.normalize();
  vz.crossVectors(vx, vy);
  mTarget.makeBasis(vx, vy, vz);
  mR03.makeRotationY(q1).multiply(mTmp.makeRotationZ(-(q2 + q3)));
  const m = mR03.transpose().multiply(mTarget).elements;
  const M00 = m[0];
  const M10 = m[1];
  const M20 = m[2];
  const M01 = m[4];
  const M02 = m[8];
  const sb = Math.hypot(M10, M20);
  let q4;
  let q5;
  let q6;
  if (sb < 1e-3) {
    q4 = current[3];
    q5 = 0;
    q6 = Math.atan2(m[6], m[5]) - q4;
  } else {
    const b = Math.atan2(sb, M00);
    const a = Math.atan2(M20, M10);
    const c = Math.atan2(M02, -M01);
    const first = [wrapNear(a, current[3]), -b, wrapNear(c, current[5])];
    const second = [wrapNear(a + Math.PI, current[3]), b, wrapNear(c + Math.PI, current[5])];
    const cost = (sol) => Math.abs(sol[0] - current[3]) + Math.abs(sol[1] - current[4]) * 0.5 + Math.abs(sol[2] - current[5]) * 0.3;
    [q4, q5, q6] = cost(first) <= cost(second) ? first : second;
  }
  out[0] = wrapNear(q1, current[0]);
  out[1] = q2;
  out[2] = q3;
  out[3] = q4;
  out[4] = q5;
  out[5] = q6;
  for (let i = 0; i < 6; i++) out[i] = THREE.MathUtils.clamp(out[i], LIMITS[i][0], LIMITS[i][1]);
  return out;
}

// ------------------------------------------------------------------ station
export function create(ctx, station) {
  const { mats, tags, pointer, rayToFloor, reduced } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  // display plinth
  const plinthProfile = [new THREE.Vector2(0, 0), new THREE.Vector2(1.3, 0), new THREE.Vector2(1.3, 0.06), new THREE.Vector2(1.26, PLINTH), new THREE.Vector2(0, PLINTH)];
  const plinth = mesh(new THREE.LatheGeometry(plinthProfile, 128), mats.plinth);
  plinth.receiveShadow = true;
  const ringGeometry = new THREE.RingGeometry(1.155, 1.17, 160);
  ringGeometry.rotateX(-Math.PI / 2);
  const ring = mesh(ringGeometry, new THREE.MeshBasicMaterial({ color: "#ff4b1f", toneMapped: false }), 0, PLINTH + 0.0015, 0);
  const tickGeometry = new THREE.PlaneGeometry(0.004, 0.05);
  tickGeometry.rotateX(-Math.PI / 2);
  const tickMaterial = new THREE.MeshBasicMaterial({ color: "#6b7078" });
  const ticks = new THREE.Group();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const t = mesh(tickGeometry, tickMaterial, Math.cos(a) * 1.21, PLINTH + 0.0015, Math.sin(a) * 1.21);
    t.rotation.y = -a + Math.PI / 2;
    t.scale.z = i % 6 === 0 ? 1.8 : 1;
    ticks.add(t);
  }
  group.add(plinth, ring, ticks);

  // the robot sits on the plinth; everything below is in its own frame (x forward, y up)
  const robot = new THREE.Group();
  robot.position.y = PLINTH;
  robot.rotation.y = 0.35;
  group.add(robot);

  const parts = []; // { object, base, offset } for the exploded view
  const part = (object, offset = [0, 0, 0]) => {
    parts.push({ object, base: object.position.clone(), offset: new THREE.Vector3(...offset) });
    return object;
  };

  // base casting and mounting plate
  const baseGroup = part(new THREE.Group());
  robot.add(baseGroup);
  baseGroup.add(mesh(box(0.66, 0.04, 0.66, 0.018), mats.graphite, 0, 0.02, 0));
  const boltGeometry = cyl(0.022, 0.022, 0.024, "y", 6);
  for (const [x, z] of [[0.27, 0.27], [-0.27, 0.27], [0.27, -0.27], [-0.27, -0.27]]) baseGroup.add(mesh(boltGeometry, mats.steel, x, 0.052, z));
  const castingProfile = [
    new THREE.Vector2(0, 0.04), new THREE.Vector2(0.305, 0.04), new THREE.Vector2(0.305, 0.075), new THREE.Vector2(0.285, 0.1),
    new THREE.Vector2(0.24, 0.17), new THREE.Vector2(0.232, 0.24), new THREE.Vector2(0.25, 0.275), new THREE.Vector2(0.255, 0.3), new THREE.Vector2(0, 0.3),
  ];
  const casting = mesh(new THREE.LatheGeometry(castingProfile, 72), mats.porcelain);
  baseGroup.add(casting);
  const connector = part(new THREE.Group(), [-0.2, 0, 0]);
  connector.position.set(-0.245, 0.15, 0);
  connector.add(mesh(box(0.06, 0.11, 0.17, 0.012), mats.graphite));
  connector.add(mesh(cyl(0.024, 0.024, 0.04, "x", 24), mats.anodised, -0.04, 0.02, -0.04));
  connector.add(mesh(cyl(0.024, 0.024, 0.04, "x", 24), mats.anodised, -0.04, 0.02, 0.04));
  connector.add(mesh(cyl(0.026, 0.026, 0.006, "x", 24), mats.signal, -0.062, 0.02, 0.04));
  baseGroup.add(connector);

  // joint 1: turret
  const turret = new THREE.Group();
  turret.position.y = 0.3;
  robot.add(turret);
  const turretRing = mesh(cyl(0.258, 0.258, 0.045, "y", 72), mats.graphite, 0, 0.0225, 0);
  turret.add(turretRing);
  const turretBody = part(mesh(box(0.46, 0.3, 0.42, 0.07), mats.porcelain, -0.005, 0.2, 0), [0, 0.1, 0]);
  turret.add(turretBody);
  const j1Motor = part(new THREE.Group(), [-0.24, 0.02, 0]);
  j1Motor.position.set(-0.2, 0.17, 0);
  j1Motor.add(mesh(cyl(0.072, 0.072, 0.24, "y", 40), mats.anodised));
  j1Motor.add(mesh(cyl(0.06, 0.06, 0.05, "y", 40), mats.graphite, 0, 0.145, 0));
  j1Motor.add(mesh(cyl(0.074, 0.074, 0.012, "y", 40), mats.signal, 0, -0.08, 0));
  turret.add(j1Motor);

  // joint 2: shoulder reducer housing and motor
  const shoulderZ = 0;
  const shoulder = part(new THREE.Group(), [0, 0, 0.24]);
  shoulder.position.set(A1, H1 - 0.3, shoulderZ);
  shoulder.add(mesh(cyl(0.175, 0.175, 0.47, "z", 72), mats.graphite));
  const capGeometry = cyl(0.152, 0.152, 0.022, "z", 72);
  shoulder.add(mesh(capGeometry, mats.porcelain, 0, 0, 0.245), mesh(capGeometry, mats.porcelain, 0, 0, -0.245));
  shoulder.add(boltCircle(mats.steel, 0.12, 8, 0.009, "z", 0.258));
  turret.add(shoulder);
  const j2Motor = part(new THREE.Group(), [0, 0, -0.3]);
  j2Motor.position.set(A1, H1 - 0.3, -0.36);
  j2Motor.add(mesh(cyl(0.088, 0.088, 0.22, "z", 48), mats.anodised));
  j2Motor.add(mesh(cyl(0.072, 0.072, 0.06, "z", 48), mats.graphite, 0, 0, -0.14));
  j2Motor.add(mesh(cyl(0.09, 0.09, 0.012, "z", 48), mats.signal, 0, 0, 0.1));
  turret.add(j2Motor);
  const pivotA = new THREE.Object3D();
  pivotA.position.set(-0.24, 0.3, 0.27);
  turret.add(pivotA);
  turret.add(mesh(box(0.08, 0.08, 0.06, 0.012), mats.graphite, -0.24, 0.3, 0.255));

  // upper arm (joint 2 rotates it)
  const upper = new THREE.Group();
  upper.position.set(A1, H1 - 0.3, shoulderZ);
  turret.add(upper);
  const upperBody = part(mesh(linkGeometry(0.15, 0.112, A2, 0.2), mats.porcelain), [0.0, 0.0, 0.0]);
  upper.add(upperBody);
  const stripe = mesh(box(0.032, 0.36, 0.006, 0.003), mats.signal, 0.0, 0.33, 0.115);
  upper.add(stripe);
  const pivotB = new THREE.Object3D();
  pivotB.position.set(-0.075, 0.3, 0.27);
  upper.add(pivotB);
  upper.add(mesh(box(0.07, 0.07, 0.07, 0.012), mats.graphite, -0.075, 0.3, 0.22));
  const clampU = new THREE.Object3D();
  clampU.position.set(-0.11, 0.42, -0.13);
  upper.add(clampU);
  upper.add(mesh(box(0.05, 0.05, 0.05, 0.01), mats.graphite, -0.1, 0.42, -0.115));

  // joint 3 elbow
  const elbow = part(new THREE.Group(), [0, 0, 0.22]);
  elbow.position.set(0, A2, 0);
  elbow.add(mesh(cyl(0.128, 0.128, 0.3, "z", 64), mats.graphite));
  elbow.add(mesh(cyl(0.11, 0.11, 0.02, "z", 64), mats.porcelain, 0, 0, 0.158), mesh(cyl(0.11, 0.11, 0.02, "z", 64), mats.porcelain, 0, 0, -0.158));
  elbow.add(boltCircle(mats.steel, 0.085, 6, 0.008, "z", 0.17));
  upper.add(elbow);

  // forearm (joint 3 rotates it)
  const forearm = new THREE.Group();
  forearm.position.set(0, A2, 0);
  upper.add(forearm);
  const rear = part(new THREE.Group(), [-0.16, 0.02, 0]);
  rear.add(mesh(box(0.31, 0.22, 0.25, 0.055), mats.porcelain, -0.13, A3, 0));
  const motorGeometry = cyl(0.046, 0.046, 0.075, "x", 36);
  const motorCap = cyl(0.04, 0.04, 0.02, "x", 36);
  for (const [y, z] of [[0.05, -0.062], [0.05, 0.062], [-0.055, 0]]) {
    rear.add(mesh(motorGeometry, mats.anodised, -0.32, A3 + y, z));
    rear.add(mesh(motorCap, mats.graphite, -0.367, A3 + y, z));
  }
  forearm.add(rear);
  const anchorRear = new THREE.Object3D();
  anchorRear.position.set(-0.2, A3 + 0.12, 0);
  forearm.add(anchorRear);
  const forearmTube = part(mesh(cyl(0.088, 0.088, ROLL_AT - 0.05, "x", 56), mats.porcelain, (ROLL_AT + 0.05) / 2, A3, 0), [0.03, 0, 0]);
  forearm.add(forearmTube);
  forearm.add(mesh(cyl(0.091, 0.091, 0.016, "x", 56), mats.graphite, ROLL_AT - 0.008, A3, 0));

  // joint 4: forearm roll
  const roll = new THREE.Group();
  roll.position.set(ROLL_AT, A3, 0);
  forearm.add(roll);
  const wristReach = D4 - ROLL_AT;
  const outer = part(new THREE.Group(), [0.06, 0, 0]);
  outer.add(mesh(cyl(0.068, 0.08, wristReach - 0.06, "x", 56), mats.porcelain, (wristReach - 0.06) / 2, 0, 0));
  const plate = box(0.13, 0.11, 0.026, 0.01);
  outer.add(mesh(plate, mats.porcelain, wristReach - 0.015, 0, 0.074), mesh(plate, mats.porcelain, wristReach - 0.015, 0, -0.074));
  roll.add(outer);

  // joint 5: wrist pitch
  const pitch = new THREE.Group();
  pitch.position.set(wristReach, 0, 0);
  roll.add(pitch);
  const wristParts = part(new THREE.Group(), [0.1, 0, 0]);
  wristParts.add(mesh(cyl(0.05, 0.05, 0.174, "z", 48), mats.graphite));
  wristParts.add(mesh(cyl(0.046, 0.05, D6 - 0.02, "x", 48), mats.porcelain, (D6 - 0.02) / 2, 0, 0));
  pitch.add(wristParts);
  const wristCentre = new THREE.Object3D();
  pitch.add(wristCentre);

  // joint 6: flange and laser tool
  const flange = new THREE.Group();
  flange.position.set(D6, 0, 0);
  wristParts.add(flange);
  const flangeParts = part(new THREE.Group(), [0.06, 0, 0]);
  flangeParts.add(mesh(cyl(0.052, 0.052, 0.014, "x", 48), mats.aluminium, -0.007, 0, 0));
  flangeParts.add(boltCircle(mats.ink, 0.037, 6, 0.0045, "x", 0.001));
  flange.add(flangeParts);
  const tool = part(new THREE.Group(), [0.1, 0, 0]);
  tool.add(mesh(cyl(0.03, 0.03, 0.02, "x", 32), mats.anodised, 0.01, 0, 0));
  tool.add(mesh(cyl(0.026, 0.026, 0.11, "x", 32), mats.graphite, 0.075, 0, 0));
  tool.add(mesh(cyl(0.0275, 0.0275, 0.012, "x", 32), mats.signal, 0.105, 0, 0));
  tool.add(mesh(cyl(0.012, 0.026, 0.03, "x", 32), mats.anodised, 0.145, 0, 0));
  const emitter = mesh(cyl(0.008, 0.008, 0.004, "x", 20), mats.emitter, TOOL, 0, 0);
  tool.add(emitter);
  const tip = new THREE.Object3D();
  tip.position.set(TOOL, 0, 0);
  tool.add(tip);
  flange.add(tool);

  // counterbalance cylinder between turret and upper arm
  const counter = new THREE.Group();
  const counterBodyGeometry = cyl(0.046, 0.046, 0.3, "z", 40);
  counterBodyGeometry.translate(0, 0, 0.15);
  const counterRodGeometry = cyl(0.017, 0.017, 0.34, "z", 24);
  counterRodGeometry.translate(0, 0, -0.17);
  const counterBody = mesh(counterBodyGeometry, mats.porcelain);
  const counterBand = mesh(cyl(0.048, 0.048, 0.03, "z", 40), mats.graphite, 0, 0, 0.05);
  const counterRod = mesh(counterRodGeometry, mats.steel);
  counter.add(counterBody, counterBand, counterRod);
  robot.add(counter);
  const counterExplode = new THREE.Vector3(0, 0.03, 0.2);

  // cable dress pack
  const cable = new Cable(mats.rubber);
  robot.add(cable.mesh);
  const anchorBase = new THREE.Object3D();
  anchorBase.position.set(-0.21, 0.3, -0.16);
  turret.add(anchorBase);

  shadows(group);
  plinth.castShadow = false;
  ring.castShadow = false;
  ticks.traverse((o) => (o.castShadow = false));

  // merge static sub-parts (bolts, caps, housings) per material, never across moving nodes
  const moving = new Set([robot, turret, upper, forearm, roll, pitch, flange, counter, counterRod, cable.mesh, ...parts.map((p) => p.object)]);
  mergeStatic(ticks, moving);
  for (const node of [robot, ...moving]) if (node !== cable.mesh && node !== counterRod) mergeStatic(node, moving);

  // the laser beam and its spot
  const beamGeometry = new THREE.CylinderGeometry(0.0032, 0.0032, 1, 10, 1, true);
  beamGeometry.translate(0, 0.5, 0);
  const beam = new THREE.Mesh(beamGeometry, mats.beam);
  beam.frustumCulled = false;
  const glowGeometry = new THREE.CylinderGeometry(0.012, 0.012, 1, 12, 1, true);
  glowGeometry.translate(0, 0.5, 0);
  const beamGlow = new THREE.Mesh(glowGeometry, new THREE.MeshBasicMaterial({ color: "#ff4b1f", transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  beamGlow.frustumCulled = false;
  const spotTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.12, "rgba(255,120,80,0.95)");
    grad.addColorStop(0.4, "rgba(255,75,31,0.35)");
    grad.addColorStop(1, "rgba(255,75,31,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  })();
  const spotGeometry = new THREE.PlaneGeometry(0.42, 0.42);
  spotGeometry.rotateX(-Math.PI / 2);
  const spot = new THREE.Mesh(spotGeometry, new THREE.MeshBasicMaterial({ map: spotTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const reticleGeometry = new THREE.RingGeometry(0.085, 0.092, 64);
  reticleGeometry.rotateX(-Math.PI / 2);
  const reticle = new THREE.Mesh(reticleGeometry, new THREE.MeshBasicMaterial({ color: "#ff4b1f", transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
  const laser = new THREE.Group();
  laser.add(beam, beamGlow, spot, reticle);
  ctx.scene.add(laser);

  // ---------------------------------------------------------------- annotations
  const tagDefs = [
    [baseGroup, "Base casting", "Bolted to the floor; it carries every reaction force.", "left", [0, 0.16, 0]],
    [j1Motor, "Joint 1 servomotor", "Turns the whole arm about the vertical axis.", "left", [0, 0.05, 0]],
    [shoulder, "Cycloidal reducer · joint 2", "Stiff, shock-tolerant reduction where the torque is highest.", "right", [0, 0, 0.26]],
    [counter, "Counterbalance cylinder", "Carries the upper arm’s weight so the joint 2 motor doesn’t have to.", "right", [0, 0, 0.18]],
    [elbow, "Reducer · joint 3", "The elbow: the forearm’s whole load passes through here.", "right", [0, 0, 0.17]],
    [rear, "Wrist motor pack", "Three servomotors drive joints 4, 5 and 6 through shafts in the forearm.", "left", [-0.36, A3, 0]],
    [wristCentre, "Spherical wrist", "Joints 4, 5 and 6 meet at one point, so position and orientation solve separately.", "right", [0, 0, 0]],
    [flangeParts, "Tool flange", "A bolt circle that takes any end effector.", "left", [0, 0.06, 0]],
    [tip, "Laser pointer tool", "Marks the point the inverse kinematics is solving for.", "right", [0, 0, 0]],
  ];
  const anatomyTags = tagDefs.map(([object, title, note, side, offset]) => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...offset);
    object.add(anchor);
    return tags.add({ title, note, side, object: anchor, group: "anatomy" });
  });
  const anatomyCentre = new THREE.Object3D();
  anatomyCentre.position.set(0.25, 0.85, 0);
  robot.add(anatomyCentre);
  tags.group("anatomy", { center: anatomyCentre, spread: 0.13, gap: 10 });

  // ---------------------------------------------------------------- joint readout in the page
  const readout = document.querySelector("[data-ik-readout]");
  const readoutItems = [];
  if (readout) {
    readout.innerHTML = JOINT_NAMES.map((name, i) => `<li><small>${i + 1} · ${name}</small><b>0.0°</b><i></i></li>`).join("");
    readout.querySelectorAll("li").forEach((li) => readoutItems.push({ value: li.querySelector("b"), bar: li.querySelector("i") }));
  }
  const hint = document.querySelector("[data-ik-hint]");
  if (hint && window.matchMedia("(pointer: coarse)").matches) hint.textContent = "touch the floor to aim the laser";

  // exploded-view toggle in the anatomy panel
  const explodeButton = document.querySelector("[data-explode]");
  const explodeLabel = document.querySelector("[data-explode-label]");
  let manualExplode = 1;
  explodeButton?.addEventListener("click", () => {
    manualExplode = manualExplode > 0.5 ? 0 : 1;
    explodeButton.setAttribute("aria-pressed", String(manualExplode > 0.5));
    if (explodeLabel) explodeLabel.textContent = manualExplode > 0.5 ? "Assemble it" : "Take it apart";
  });

  // ---------------------------------------------------------------- state
  const q = DISPLAY_POSE.slice();
  const qv = new Array(6).fill(0);
  const qTarget = DISPLAY_POSE.slice();
  const qIk = DISPLAY_POSE.slice();
  let explode = 1;
  let introStart = -1;
  let lastPointerAim = -10;
  const floorPoint = new THREE.Vector3(2.2, 0, 0.6);
  const aimSmoothed = new THREE.Vector3(2.2, 0, 0.6);
  const wrist = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const local = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tipWorld = new THREE.Vector3();
  const toolDir = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const cablePoints = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const quat = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);
  let readoutClock = 0;
  const lineTarget = new THREE.Vector3(5.5, 0, 2.2).add(station.center);

  const apply = () => {
    turret.rotation.y = q[0];
    upper.rotation.z = -q[1];
    forearm.rotation.z = -q[2];
    roll.rotation.x = q[3];
    pitch.rotation.z = -q[4];
    flange.rotation.x = q[5];
  };

  const instance = {
    group,
    wantsAim: false,
    update(dt, time, st) {
      const fromId = st.fromId;
      const toId = st.toId;
      const w = (id) => (fromId === id ? 1 - st.t : 0) + (toId === id ? st.t : 0);
      const heroWeight = w("hero") + w("profile");
      const anatomy = w("anatomy");
      const method = w("method");

      // opening assembly once the loader lifts
      if (introStart < 0 && document.body.classList.contains("is-ready")) introStart = time;
      const intro = introStart < 0 ? 1 : reduced ? 0 : Math.max(0, 1 - (time - introStart) / 2.6);
      const introEased = intro * intro * (3 - 2 * intro);
      const explodeTarget = Math.max(introEased, anatomy * manualExplode);
      explode += (explodeTarget - explode) * (reduced ? 1 : 1 - Math.exp(-dt * (intro > 0 ? 9 : 3.2)));
      const e = explode;

      // where should the laser land?
      const recentPointer = pointer.over && performance.now() - pointer.lastMove < 4000;
      if (recentPointer && heroWeight > 0.5 && rayToFloor(hit, 0)) {
        lastPointerAim = time;
        floorPoint.copy(hit);
      } else if (method > 0.5) {
        floorPoint.copy(lineTarget);
      } else if (time - lastPointerAim > 3.5) {
        const s = time * 0.34;
        floorPoint.set(1.95 + 0.5 * Math.sin(2 * s), 0, 1.25 * Math.sin(s)).applyAxisAngle(yAxis, 0.35).add(station.center);
      }
      // keep the target where the arm can reach and point comfortably
      local.copy(floorPoint).sub(station.center);
      local.y = 0;
      const radius = THREE.MathUtils.clamp(local.length(), 1.0, 3.6);
      local.setLength(radius);
      aimSmoothed.lerp(local.add(station.center), reduced ? 1 : 1 - Math.exp(-dt * 6));

      // inverse kinematics in the robot frame
      robot.worldToLocal(tmp.copy(aimSmoothed));
      const horizontal = Math.hypot(tmp.x, tmp.z);
      const rw = THREE.MathUtils.clamp(0.45 + 0.22 * horizontal, 0.66, 1.04);
      wrist.set(tmp.x, 0, tmp.z).setLength(rw);
      wrist.y = 1.02 + (reduced ? 0 : 0.05 * Math.sin(time * 0.8));
      dir.copy(tmp).sub(wrist).normalize();
      solve(wrist, dir, q, qIk);

      const display = Math.min(1, e * 1.6);
      for (let i = 0; i < 6; i++) qTarget[i] = qIk[i] + (DISPLAY_POSE[i] - qIk[i]) * display;

      // joint dynamics: critically damped springs with speed limits, like servo loops
      if (reduced) {
        for (let i = 0; i < 6; i++) q[i] = qTarget[i];
      } else {
        const omega = 7.5;
        for (let i = 0; i < 6; i++) {
          const acc = omega * omega * (qTarget[i] - q[i]) - 2 * omega * qv[i];
          qv[i] += acc * dt;
          const vmax = i < 3 ? 2.6 : 4.2;
          qv[i] = THREE.MathUtils.clamp(qv[i], -vmax, vmax);
          q[i] += qv[i] * dt;
        }
      }
      apply();

      // exploded view: every module slides out along its own direction
      for (const p of parts) p.object.position.copy(p.base).addScaledVector(p.offset, e);
      upper.position.set(A1, H1 - 0.3 + 0.12 * e, shoulderZ);
      forearm.position.set(0, A2 + 0.1 * e, 0);
      roll.position.set(ROLL_AT + 0.08 * e, A3, 0);
      pitch.position.set(wristReach + 0.07 * e, 0, 0);
      flange.position.set(D6 + 0.04 * e, 0, 0);

      // counterbalance cylinder follows its two pivots
      group.updateMatrixWorld(true);
      pivotA.getWorldPosition(a);
      pivotB.getWorldPosition(b);
      robot.worldToLocal(a);
      robot.worldToLocal(b);
      a.addScaledVector(counterExplode, e);
      b.addScaledVector(counterExplode, e);
      counter.position.copy(a);
      counter.lookAt(robot.localToWorld(tmp.copy(b)));
      counterRod.position.z = a.distanceTo(b);

      // cable from the turret, along the upper arm, to the wrist motor pack
      anchorBase.getWorldPosition(cablePoints[0]);
      clampU.getWorldPosition(cablePoints[1]);
      anchorRear.getWorldPosition(cablePoints[3]);
      cablePoints[2].copy(cablePoints[1]).lerp(cablePoints[3], 0.5).add(tmp.set(0, 0.12, 0));
      for (const p of cablePoints) robot.worldToLocal(p);
      cable.update(cablePoints);
      cable.mesh.visible = e < 0.2;

      // laser from the real tool pose to wherever it actually lands
      tip.getWorldPosition(tipWorld);
      toolDir.set(1, 0, 0).transformDirection(tip.matrixWorld);
      const laserOn = e < 0.25 && st.focus > 0.05;
      laser.visible = laserOn;
      if (laserOn && toolDir.y < -0.05) {
        const plinthY = station.center.y + PLINTH;
        let land = (station.center.y - tipWorld.y) / toolDir.y;
        tmp.copy(tipWorld).addScaledVector(toolDir, land);
        if (Math.hypot(tmp.x - station.center.x, tmp.z - station.center.z) < 1.26) {
          land = (plinthY - tipWorld.y) / toolDir.y;
          tmp.copy(tipWorld).addScaledVector(toolDir, land);
        }
        const length = tipWorld.distanceTo(tmp);
        quat.setFromUnitVectors(yAxis, toolDir);
        beam.position.copy(tipWorld);
        beam.quaternion.copy(quat);
        beam.scale.set(1, length, 1);
        beamGlow.position.copy(tipWorld);
        beamGlow.quaternion.copy(quat);
        beamGlow.scale.set(1, length, 1);
        spot.position.copy(tmp).setY(tmp.y + 0.004);
        reticle.position.copy(tmp).setY(tmp.y + 0.005);
        const pulse = reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 9);
        spot.scale.setScalar(pulse);
        reticle.scale.setScalar(1 + (reduced ? 0 : 0.25 * Math.sin(time * 2.4)));
      } else {
        laser.visible = false;
      }
      mats.emitter.color.setRGB(1, 0.42 + 0.1 * Math.sin(time * 12), 0.24);

      instance.wantsAim = heroWeight > 0.5 && e < 0.25;
      for (const tag of anatomyTags) tags.show(tag, anatomy > 0.55 && e > 0.6);

      // readout at a calm rate
      readoutClock += dt;
      if (readoutClock > 0.08 && readoutItems.length && heroWeight > 0.2) {
        readoutClock = 0;
        for (let i = 0; i < 6; i++) {
          const degrees = q[i] / DEG;
          readoutItems[i].value.textContent = `${degrees >= 0 ? "+" : "−"}${Math.abs(degrees).toFixed(1)}°`;
          const span = LIMITS[i][1] - LIMITS[i][0];
          const normalised = ((q[i] - LIMITS[i][0]) / span) * 2 - 1;
          readoutItems[i].bar.style.setProperty("--q", normalised.toFixed(3));
        }
      }
    },
  };
  apply();
  return instance;
}

// The opening robot: an ABB IRB 2400, built from ABB's visual geometry as published in the
// ROS-Industrial support package (Apache-2.0), on its real link lengths and joint limits. Its
// wrist axes meet at one point, so the inverse kinematics solve in closed form every frame;
// a laser tool lands where the visitor points, and the arm separates link by link with callouts.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { shadows, microSurface } from "../materials.js";

// kinematics from the IRB 2400 URDF (abb_irb2400_support), metres
const H1 = 0.615; // robot base to axis 2
const A1 = 0.1; // axis 2 ahead of axis 1
const A2 = 0.705; // lower arm, axis 2 to axis 3
const A3 = 0.135; // forearm axis above axis 3
const ROLL_AT = 0.258; // axis 4 along the forearm
const D4 = 0.755; // axis 3 to the wrist centre, along the forearm
const D6 = 0.085; // wrist centre to the flange
const TOOL = 0.16; // flange to the laser emitter
const PLINTH = 0.1;
const L3 = Math.hypot(D4, A3);
const PHI3 = Math.atan2(A3, D4);
const DEG = Math.PI / 180;
// joint limits as published for the IRB 2400 (radians)
const LIMITS = [[-3.1416, 3.1416], [-1.7453, 1.9199], [-1.0472, 1.1345], [-3.49, 3.49], [-2.0944, 2.0944], [-6.9813, 6.9813]];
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
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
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
export async function create(ctx, station) {
  const { mats, tags, pointer, rayToFloor, reduced, quality } = ctx;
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
  const ticks = new THREE.InstancedMesh(tickGeometry, tickMaterial, 72);
  const tickMatrix = new THREE.Matrix4();
  const tickQuaternion = new THREE.Quaternion();
  const yAxisTick = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    tickQuaternion.setFromAxisAngle(yAxisTick, -a + Math.PI / 2);
    tickMatrix.compose(new THREE.Vector3(Math.cos(a) * 1.21, PLINTH + 0.0015, Math.sin(a) * 1.21), tickQuaternion, new THREE.Vector3(1, 1, i % 6 === 0 ? 1.8 : 1));
    ticks.setMatrixAt(i, tickMatrix);
  }
  group.add(plinth, ring, ticks);

  // ---------------------------------------------------------------- the robot from ABB's geometry
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync("/models/abb_irb2400.glb");
  gltf.scene.updateMatrixWorld(true);
  const geometry = {};
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    const g = node.geometry.clone();
    g.applyMatrix4(node.matrixWorld); // undoes the quantisation transform
    g.rotateX(-Math.PI / 2); // URDF z up → scene y up
    geometry[node.name] = g;
  });
  // ABB graphite white: the shared two-coat industrial finish (satin under a clear coat on mid and
  // high tiers), multiplied by the ambient occlusion baked into each link's vertices
  const paint = mats.porcelain.clone();
  paint.vertexColors = true;
  if (quality.tier === "high") microSurface(paint, { scale: 650, strength: 0.03, key: "paint" });
  const linkMesh = (name, material = paint) => {
    const m = new THREE.Mesh(geometry[name] || new THREE.BufferGeometry(), material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // the robot sits on the plinth; its own frame has x forward and y up
  const robot = new THREE.Group();
  robot.position.y = PLINTH;
  robot.rotation.y = 0.35;
  group.add(robot);
  const baseLink = linkMesh("base_link");
  robot.add(baseLink);
  const turret = new THREE.Group(); // axis 1
  robot.add(turret);
  const turretLink = linkMesh("link_1");
  turret.add(turretLink);
  const upper = new THREE.Group(); // axis 2 turns the lower arm
  upper.position.set(A1, H1, 0);
  turret.add(upper);
  const lowerArm = linkMesh("link_2");
  upper.add(lowerArm);
  const forearm = new THREE.Group(); // axis 3
  forearm.position.set(0, A2, 0);
  upper.add(forearm);
  const housing = linkMesh("link_3");
  forearm.add(housing);
  const roll = new THREE.Group(); // axis 4
  roll.position.set(ROLL_AT, A3, 0);
  forearm.add(roll);
  const tube = linkMesh("link_4");
  roll.add(tube);
  const pitch = new THREE.Group(); // axis 5
  pitch.position.set(D4 - ROLL_AT, 0, 0);
  roll.add(pitch);
  const wristLink = linkMesh("link_5");
  pitch.add(wristLink);
  const wristCentre = new THREE.Object3D();
  pitch.add(wristCentre);
  const flange = new THREE.Group(); // axis 6
  flange.position.set(D6, 0, 0);
  pitch.add(flange);
  const flangeLink = linkMesh("link_6", mats.anodised);
  flange.add(flangeLink);

  // the laser pointer tool on the flange
  const tool = new THREE.Group();
  flange.add(tool);
  tool.add(mesh(cyl(0.03, 0.03, 0.02, "x", 32), mats.anodised, 0.01, 0, 0));
  tool.add(mesh(cyl(0.026, 0.026, 0.11, "x", 32), mats.graphite, 0.075, 0, 0));
  tool.add(mesh(cyl(0.0275, 0.0275, 0.012, "x", 32), mats.signal, 0.105, 0, 0));
  tool.add(mesh(cyl(0.012, 0.026, 0.03, "x", 32), mats.anodised, 0.145, 0, 0));
  const emitter = mesh(cyl(0.008, 0.008, 0.004, "x", 20), mats.emitter, TOOL, 0, 0);
  tool.add(emitter);
  const tip = new THREE.Object3D();
  tip.position.set(TOOL, 0, 0);
  tool.add(tip);
  shadows(tool);

  plinth.castShadow = false;
  ring.castShadow = false;
  ticks.castShadow = false;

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

  // ---------------------------------------------------------------- annotations, one per link
  const centreOf = (m) => {
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox.getCenter(new THREE.Vector3());
  };
  const topOf = (m) => {
    m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox;
    return new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2);
  };
  const tagDefs = [
    [baseLink, "Base", "Bolted to the floor; axis 1 turns on top of it.", "left", centreOf(baseLink)],
    [turretLink, "Axis 1 · turret", "Swings the whole arm about the vertical.", "left", centreOf(turretLink)],
    [lowerArm, "Lower arm", "705 mm between axes 2 and 3.", "right", centreOf(lowerArm)],
    [housing, "Upper arm housing", "Axis 3 pivots here; the forearm starts 135 mm above it.", "right", topOf(housing)],
    [tube, "Axis 4 · forearm roll", "Turns the forearm tube and everything beyond it.", "left", centreOf(tube)],
    [wristLink, "Axis 5 · wrist", "Axes 4, 5 and 6 meet at one point, so position and orientation solve separately.", "right", new THREE.Vector3(0, 0, 0)],
    [flangeLink, "Axis 6 · tool flange", "Takes the end effector.", "left", centreOf(flangeLink)],
    [tip, "Laser pointer tool", "Marks the point the inverse kinematics is solving for.", "right", new THREE.Vector3(0, 0, 0)],
  ];
  const anatomyTags = tagDefs.map(([object, title, note, side, offset]) => {
    const anchor = new THREE.Object3D();
    anchor.position.copy(offset);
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

      // exploded view: each link separates from the one before it along the chain
      turret.position.y = 0.12 * e;
      upper.position.set(A1, H1 + 0.16 * e, 0);
      forearm.position.set(0, A2 + 0.14 * e, 0);
      roll.position.set(ROLL_AT + 0.12 * e, A3, 0);
      pitch.position.set(D4 - ROLL_AT + 0.1 * e, 0, 0);
      flange.position.set(D6 + 0.07 * e, 0, 0);
      tool.position.x = 0.08 * e;
      group.updateMatrixWorld(true);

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

// Team Vegam: a representative kart rear disc brake on a display stand — axle, drilled disc,
// carrier, opposed-piston caliper, pads, bracket, master cylinder, pedal and brake line.
// Scrolling takes it apart along its assembly directions; holding the brake squeezes the
// pads, stops the spinning disc and heats it.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shadows, microSurface } from "../materials.js";

const Y0 = 0.78; // axle height
const XD = 0.34; // disc mid-plane along the axle, outboard of the right bearing
const DISC_R = 0.1;
const DISC_T = 0.008;
const PAD_R = 0.084; // pad centre radius
const THETA = Math.PI / 4; // caliper position: up and toward the rear
const DEG = 180 / Math.PI;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function rbox(w, h, d, r = 0.004, s = 3) {
  return new RoundedBoxGeometry(w, h, d, s, r);
}
function cylX(r1, r2, length, segments = 32) {
  const g = new THREE.CylinderGeometry(r1, r2, length, segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}
function cylY(r1, r2, length, segments = 24) {
  return new THREE.CylinderGeometry(r1, r2, length, segments);
}
function cylZ(r1, r2, length, segments = 24) {
  const g = new THREE.CylinderGeometry(r1, r2, length, segments);
  g.rotateX(Math.PI / 2);
  return g;
}
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}
function merged(list) {
  const g = mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  list.forEach((x) => x.dispose());
  return g;
}

/** Drilled disc in the y–z plane: a shape with a centre bore and three staggered rings of holes. */
function discGeometry() {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, DISC_R, 0, Math.PI * 2, false);
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.058, 0, Math.PI * 2, true);
  shape.holes.push(bore);
  const groups = 8;
  for (let g = 0; g < groups; g++) {
    for (let k = 0; k < 3; k++) {
      const a = (g / groups) * Math.PI * 2 + k * 0.11;
      const r = 0.07 + k * 0.0105;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.0042, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }
  // six mounting holes on the inner ring
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * 0.0625, Math.sin(a) * 0.0625, 0.0035, 0, Math.PI * 2, true);
    void hole;
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: DISC_T, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 72 });
  g.translate(0, 0, -DISC_T / 2);
  g.rotateY(Math.PI / 2); // disc axis along x
  return g;
}

/** Shape used for the caliper bracket plate: a tapered arm with two ears. */
function bracketGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.055, 0.0);
  s.lineTo(0.055, 0.0);
  s.quadraticCurveTo(0.064, 0.0, 0.062, 0.012);
  s.lineTo(0.03, 0.13);
  s.quadraticCurveTo(0.026, 0.142, 0.014, 0.142);
  s.lineTo(-0.014, 0.142);
  s.quadraticCurveTo(-0.026, 0.142, -0.03, 0.13);
  s.lineTo(-0.062, 0.012);
  s.quadraticCurveTo(-0.064, 0.0, -0.055, 0.0);
  for (const x of [-0.05, 0.05]) {
    const h = new THREE.Path();
    h.absarc(x, 0.018, 0.0055, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const lighten = new THREE.Path();
  lighten.absellipse(0, 0.075, 0.012, 0.028, 0, Math.PI * 2, true);
  s.holes.push(lighten);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 16 });
  g.translate(0, 0, -0.003);
  g.rotateY(Math.PI / 2); // plate normal along x; local y is radial, local z tangential
  return g;
}

export function create(ctx, station) {
  const { mats, reduced, tags, pointer, raycast, quality } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);
  group.rotation.y = -0.35;

  // ground steel braking faces read bright and finely streaked, like a machined rotor
  const castIron = new THREE.MeshStandardMaterial({ color: "#aeb2b7", roughness: 0.3, metalness: 1, emissive: new THREE.Color("#000000") });
  const friction = new THREE.MeshStandardMaterial({ color: "#3b3631", roughness: 0.95, metalness: 0.1 });
  const caliperPaint = new THREE.MeshPhysicalMaterial({ color: "#23262c", roughness: 0.32, metalness: 0.65, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const chrome = new THREE.MeshStandardMaterial({ color: "#d9dde2", roughness: 0.12, metalness: 1.0 });
  const braided = new THREE.MeshStandardMaterial({ color: "#7e848b", roughness: 0.55, metalness: 0.8 });
  // translucent, not transmissive (see the glass material in materials.js)
  const reservoirMaterial = new THREE.MeshPhysicalMaterial({ color: "#f3efe6", roughness: 0.25, transparent: true, opacity: 0.82, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const fluid = new THREE.MeshStandardMaterial({ color: "#d39a2e", roughness: 0.3, metalness: 0 });
  if (quality.tier === "high") {
    microSurface(castIron, { scale: 2600, strength: 0.05, key: "ground" });
    microSurface(caliperPaint, { scale: 700, strength: 0.03, key: "paint" });
    microSurface(friction, { scale: 1600, strength: 0.2, key: "pad" });
  }

  // ---------------------------------------------------------------- stand
  const stand = new THREE.Group();
  group.add(stand);
  stand.add(mesh(rbox(1.12, 0.04, 0.68, 0.01), mats.plinth, 0.0, 0.02, 0.08));
  for (const x of [-0.36, 0.14]) {
    stand.add(mesh(rbox(0.05, Y0 - 0.04, 0.05, 0.006), mats.porcelain, x, (Y0 - 0.04) / 2 + 0.04, 0));
    stand.add(mesh(rbox(0.12, 0.012, 0.12, 0.004), mats.steel, x, 0.046, 0));
    // flange bearing housing
    stand.add(mesh(rbox(0.06, 0.11, 0.11, 0.012), mats.anodised, x, Y0, 0));
    stand.add(mesh(cylX(0.032, 0.032, 0.066, 32), mats.steel, x, Y0, 0));
    for (const [y, z] of [[0.038, 0.038], [-0.038, 0.038], [0.038, -0.038], [-0.038, -0.038]]) stand.add(mesh(cylX(0.005, 0.005, 0.07, 10), mats.steel, x, Y0 + y, z));
  }
  // a piece of the kart frame: the rail the caliper bracket clamps to
  const railY = Y0 + Math.cos(THETA) * 0.245;
  const railZ = -Math.sin(THETA) * 0.245;
  stand.add(mesh(cylX(0.016, 0.016, 0.92, 24), mats.porcelain, 0.04, railY, railZ));
  for (const x of [-0.36, 0.14]) {
    const a = new THREE.Vector3(x, Y0 + 0.05, -0.03);
    const b = new THREE.Vector3(x, railY, railZ);
    const strut = new THREE.Mesh(rbox(a.distanceTo(b), 0.026, 0.026, 0.004), mats.porcelain);
    strut.position.copy(a).add(b).multiplyScalar(0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    stand.add(strut);
  }

  // ---------------------------------------------------------------- rotating parts
  const rotor = new THREE.Group(); // axle, carrier and disc spin together
  rotor.position.set(0, Y0, 0);
  group.add(rotor);
  const axle = mesh(cylX(0.02, 0.02, 1.0, 32), mats.steel, 0.02, 0, 0);
  const keyway = mesh(rbox(0.3, 0.004, 0.008, 0.001), mats.ink, -0.12, 0.0195, 0);
  rotor.add(axle, keyway);
  const carrier = new THREE.Group();
  rotor.add(carrier);
  carrier.add(mesh(cylX(0.034, 0.034, 0.06, 40), mats.aluminium, XD - 0.034, 0, 0));
  carrier.add(mesh(cylX(0.07, 0.07, 0.012, 48), mats.aluminium, XD - 0.01, 0, 0));
  const carrierBolts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    carrierBolts.push(mesh(cylX(0.0045, 0.0045, 0.026, 12), mats.steel, XD - 0.004, Math.cos(a) * 0.0625, Math.sin(a) * 0.0625));
    carrierBolts.push(mesh(cylX(0.0075, 0.0075, 0.005, 6), mats.steel, XD + 0.008, Math.cos(a) * 0.0625, Math.sin(a) * 0.0625));
  }
  const bolts = new THREE.Mesh(merged(carrierBolts.map((m) => m.geometry.clone().translate(m.position.x, m.position.y, m.position.z))), mats.steel);
  carrier.add(bolts);
  const discMesh = mesh(discGeometry(), castIron, XD, 0, 0);
  const disc = new THREE.Group();
  disc.add(discMesh);
  rotor.add(disc);

  // ---------------------------------------------------------------- caliper on its bracket
  const caliper = new THREE.Group(); // local y points radially outward, local z along the rim
  caliper.position.set(XD, Y0 + Math.cos(THETA) * PAD_R, -Math.sin(THETA) * PAD_R);
  caliper.rotation.x = -THETA;
  group.add(caliper);
  const halfGeometry = rbox(0.024, 0.062, 0.108, 0.008);
  const bossGeometry = cylX(0.024, 0.024, 0.014, 40);
  const makeHalf = (side) => {
    const half = new THREE.Group();
    half.position.x = side * 0.025;
    half.add(mesh(halfGeometry, caliperPaint, 0, 0.002, 0));
    half.add(mesh(bossGeometry, caliperPaint, side * 0.016, -0.002, 0));
    caliper.add(half);
    return half;
  };
  const inner = makeHalf(-1);
  const outer = makeHalf(1);
  // bridge over the disc edge, cast with the outer half
  outer.add(mesh(rbox(0.074, 0.018, 0.09, 0.006), caliperPaint, -0.025, 0.033, 0));
  outer.add(mesh(cylY(0.0045, 0.006, 0.02, 12), chrome, -0.006, 0.048, 0.034)); // bleed nipple
  // ears that bolt to the bracket
  for (const z of [-0.05, 0.05]) inner.add(mesh(rbox(0.024, 0.024, 0.024, 0.006), caliperPaint, 0, 0.036, z));
  const inlet = new THREE.Object3D();
  inlet.position.set(-0.01, 0.045, -0.02);
  inner.add(inlet);
  inner.add(mesh(cylY(0.007, 0.007, 0.016, 16), chrome, -0.01, 0.038, -0.02));
  const pistons = [-1, 1].map((side) => {
    const piston = mesh(cylX(0.0175, 0.0175, 0.016, 32), chrome, side * 0.0215, -0.002, 0);
    caliper.add(piston);
    return piston;
  });
  const pads = [-1, 1].map((side) => {
    const pad = new THREE.Group();
    pad.position.x = side * 0.0082;
    pad.add(mesh(rbox(0.0055, 0.034, 0.088, 0.002, 2), friction, -side * 0.0004, -0.004, 0));
    pad.add(mesh(rbox(0.003, 0.04, 0.096, 0.0015, 2), mats.steel, side * 0.0042, -0.002, 0));
    caliper.add(pad);
    return pad;
  });
  const caliperBolts = new THREE.Group();
  caliper.add(caliperBolts);
  for (const z of [-0.05, 0.05]) caliperBolts.add(mesh(cylX(0.005, 0.005, 0.064, 12), mats.steel, -0.034, 0.032, z), mesh(cylX(0.009, 0.009, 0.006, 6), mats.steel, -0.064, 0.032, z));

  const bracket = new THREE.Group();
  bracket.position.set(XD - 0.046, Y0 + Math.cos(THETA) * 0.098, -Math.sin(THETA) * 0.098);
  bracket.rotation.x = -THETA;
  group.add(bracket);
  bracket.add(mesh(bracketGeometry(), mats.steel, 0, 0, 0));
  bracket.add(mesh(cylX(0.024, 0.024, 0.04, 28), mats.steel, 0, 0.147, 0)); // clamp around the frame rail
  bracket.add(mesh(rbox(0.04, 0.012, 0.02, 0.003), mats.steel, 0, 0.17, 0));

  // ---------------------------------------------------------------- pedal, master cylinder and line
  const controls = new THREE.Group();
  controls.position.set(-0.2, 0, 0.2);
  group.add(controls);
  controls.add(mesh(rbox(0.1, 0.012, 0.3, 0.004), mats.steel, 0, 0.046, 0.06));
  const masterY = 0.2;
  controls.add(mesh(rbox(0.05, masterY - 0.05, 0.03, 0.004), mats.aluminium, 0, (masterY - 0.05) / 2 + 0.052, -0.03));
  const master = new THREE.Group();
  master.position.set(0, masterY, 0);
  controls.add(master);
  master.add(mesh(cylZ(0.017, 0.017, 0.11, 32), mats.aluminium, 0, 0, 0));
  master.add(mesh(cylZ(0.021, 0.021, 0.012, 32), mats.aluminium, 0, 0, -0.05));
  master.add(mesh(cylZ(0.008, 0.008, 0.016, 16), chrome, 0, 0, -0.062));
  const reservoir = new THREE.Group();
  reservoir.position.set(0, 0.034, 0.012);
  master.add(reservoir);
  reservoir.add(mesh(cylY(0.016, 0.016, 0.04, 28), reservoirMaterial, 0, 0.02, 0));
  reservoir.add(mesh(cylY(0.0145, 0.0145, 0.024, 28), fluid, 0, 0.013, 0));
  reservoir.add(mesh(cylY(0.018, 0.018, 0.01, 28), mats.ink, 0, 0.045, 0));
  const pushrod = mesh(cylZ(0.004, 0.004, 0.09, 12), chrome, 0, 0, 0.09);
  master.add(pushrod);
  const pedal = new THREE.Group();
  pedal.position.set(0, 0.06, 0.15);
  controls.add(pedal);
  pedal.add(mesh(cylX(0.012, 0.012, 0.06, 20), mats.graphite, 0, 0, 0));
  const pedalArm = mesh(rbox(0.026, 0.36, 0.022, 0.006), mats.aluminium, 0, 0.18, 0.0);
  pedal.add(pedalArm);
  const foot = mesh(rbox(0.11, 0.07, 0.016, 0.008), mats.graphite, 0, 0.35, 0.012);
  foot.rotation.x = -0.25;
  pedal.add(foot);
  for (let i = 0; i < 4; i++) pedal.add(mesh(rbox(0.09, 0.004, 0.004, 0.001), mats.ink, 0, 0.33 + i * 0.014, 0.022));
  const pushPoint = new THREE.Object3D();
  pushPoint.position.set(0, masterY - 0.06, 0);
  pedal.add(pushPoint);

  const lineMaterial = new THREE.MeshStandardMaterial({ color: "#7e848b", roughness: 0.55, metalness: 0.8, emissive: new THREE.Color(PALETTE.brass), emissiveIntensity: 0 });
  void braided;
  const line = new THREE.Mesh(new THREE.BufferGeometry(), lineMaterial);
  group.add(line);
  const outletLocal = new THREE.Vector3(0, 0, -0.07);
  const lineCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], false, "centripetal");
  const p0 = new THREE.Vector3();
  const p4 = new THREE.Vector3();
  let lastLineKey = "";
  const rebuildLine = () => {
    group.updateMatrixWorld(true);
    master.localToWorld(p0.copy(outletLocal));
    inlet.getWorldPosition(p4);
    group.worldToLocal(p0);
    group.worldToLocal(p4);
    const key = `${p0.x.toFixed(3)},${p0.y.toFixed(3)},${p0.z.toFixed(3)},${p4.x.toFixed(3)},${p4.y.toFixed(3)},${p4.z.toFixed(3)}`;
    if (key === lastLineKey) return;
    lastLineKey = key;
    const pts = lineCurve.points;
    pts[0].copy(p0);
    pts[1].copy(p0).add(new THREE.Vector3(0, 0.02, -0.08));
    pts[2].set((p0.x + p4.x) / 2 - 0.08, Math.max(p0.y, p4.y) * 0.5 + 0.2, (p0.z + p4.z) / 2 + 0.1);
    pts[3].copy(p4).add(new THREE.Vector3(-0.08, 0.08, 0.05));
    pts[4].copy(p4);
    line.geometry.dispose();
    line.geometry = new THREE.TubeGeometry(lineCurve, 64, 0.0045, 8, false);
  };

  shadows(group);
  group.traverse((object) => {
    if (!object.isMesh) return;
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    if (object.geometry.boundingSphere.radius < 0.012) object.castShadow = false;
  });

  // ---------------------------------------------------------------- annotations
  const tagAt = (object, offset, title, note, side, groupName = "brake") => {
    const anchor = new THREE.Object3D();
    anchor.position.set(...offset);
    object.add(anchor);
    return tags.add({ title, note, side, object: anchor, group: groupName });
  };
  const centre = new THREE.Object3D();
  centre.position.set(XD, Y0, 0);
  group.add(centre);
  tags.group("brake", { center: centre, spread: 0.17, gap: 10 });
  const explodedTags = [
    tagAt(disc, [XD, -0.07, 0.06], "Brake disc", "Drilled steel, bolted to the carrier", "right"),
    tagAt(carrier, [XD - 0.03, -0.035, -0.03], "Disc carrier", "Keyed to the rear axle", "left"),
    tagAt(outer, [0.012, 0.03, 0.04], "Caliper", "Opposed pistons, one each side of the disc", "right"),
    tagAt(pads[1], [0, -0.02, 0.04], "Brake pads", "Friction material on steel backing plates", "right"),
    tagAt(pistons[0], [0, 0.015, 0], "Pistons", "Fluid pressure pushes them against the pads", "left"),
    tagAt(bracket, [0, 0.12, 0.03], "Caliper bracket", "Clamps the caliper to the frame rail", "left"),
    tagAt(master, [0, 0.03, -0.03], "Master cylinder", "Turns pedal force into line pressure", "left"),
    tagAt(pedal, [0, 0.36, 0.02], "Brake pedal", "", "left"),
  ];

  // ---------------------------------------------------------------- page controls
  const holdButton = document.querySelector("[data-brake-hold]");
  const explodeButton = document.querySelector("[data-brake-explode]");
  const explodeLabel = document.querySelector("[data-brake-explode-label]");
  const readout = document.querySelector("[data-brake-readout]");
  let pressing = false;
  let manual = 0;
  let pedalHeld = false;
  const press = (on) => {
    pressing = on;
    holdButton?.setAttribute("aria-pressed", String(on));
  };
  if (holdButton) {
    holdButton.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      holdButton.setPointerCapture?.(event.pointerId);
      press(true);
    });
    const release = () => press(false);
    holdButton.addEventListener("pointerup", release);
    holdButton.addEventListener("pointercancel", release);
    holdButton.addEventListener("lostpointercapture", release);
    holdButton.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        press(true);
      }
    });
    holdButton.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") press(false);
    });
    holdButton.addEventListener("blur", release);
    holdButton.addEventListener("contextmenu", (event) => event.preventDefault());
  }
  explodeButton?.addEventListener("click", () => {
    manual = manual > 0.5 ? 0 : 1;
    explodeButton.setAttribute("aria-pressed", String(manual > 0.5));
    if (explodeLabel) explodeLabel.textContent = manual > 0.5 ? "Put it back together" : "Take it apart";
  });
  const pedalTargets = [pedalArm, foot];
  window.addEventListener("pointerup", () => {
    pedalHeld = false;
  });
  ctx.renderer.domElement.addEventListener("pointerdown", () => {
    if (here < 0.5) return;
    if (raycast(pedalTargets).length) pedalHeld = true;
  });

  // ---------------------------------------------------------------- state
  let here = 0;
  let explode = 0;
  let omega = 9; // disc speed, radians per second
  let brake = 0; // 0 to 1, pedal travel
  let heat = 0; // 0 to 1
  let readoutClock = 0;
  const heatColor = new THREE.Color();
  const cool = new THREE.Color("#7a1606");
  const hot = new THREE.Color("#ff7a2a");
  const white = new THREE.Color("#ffd9a0");
  let hoverPedal = false;

  rebuildLine();

  return {
    group,
    get wantsAim() {
      return hoverPedal;
    },
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      here = w("vegam");
      const hold = st.holds?.vegam ?? 0;

      // scroll takes it apart and puts it back together; the button holds it apart
      const scrolled = smooth(0.14, 0.42, hold) * (1 - smooth(0.78, 0.96, hold));
      const target = Math.max(scrolled, manual * (here > 0.5 ? 1 : 0));
      explode += (target - explode) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
      const e = explode;

      // braking only works assembled
      const wantBrake = (pressing || pedalHeld) && e < 0.08 && here > 0.4 ? 1 : 0;
      brake += (wantBrake - brake) * (1 - Math.exp(-dt * (wantBrake ? 14 : 8)));
      const drive = 9;
      const decel = 26 * brake;
      if (omega > 0) omega = Math.max(0, omega - decel * dt);
      omega += (drive - omega) * (1 - Math.exp(-dt * 0.9)) * (1 - brake);
      if (reduced) omega = 0;
      heat = Math.min(1, heat + brake * omega * dt * 0.045);
      heat *= Math.exp(-dt * 0.22);
      rotor.rotation.x -= omega * dt;

      // pedal → pushrod → pistons → pads
      pedal.rotation.x = -0.32 * brake;
      pushrod.position.z = 0.09 - 0.03 * brake;
      const squeeze = 0.001 * brake;
      pads[0].position.x = -0.0082 + squeeze;
      pads[1].position.x = 0.0082 - squeeze;
      pistons[0].position.x = -0.0215 + squeeze;
      pistons[1].position.x = 0.0215 - squeeze;

      // exploded positions along each part's assembly direction
      disc.position.x = 0.17 * e;
      carrier.position.x = 0.06 * e;
      bolts.position.x = 0.05 * e;
      const radial = 0.13 * e;
      caliper.position.set(XD, Y0 + Math.cos(THETA) * (PAD_R + radial), -Math.sin(THETA) * (PAD_R + radial));
      caliper.position.x = XD + 0.05 * e;
      inner.position.x = -0.025 - 0.075 * e;
      outer.position.x = 0.025 + 0.075 * e;
      pads[0].position.x -= 0.04 * e;
      pads[1].position.x += 0.04 * e;
      pistons[0].position.x -= 0.058 * e;
      pistons[1].position.x += 0.058 * e;
      caliperBolts.position.x = -0.1 * e;
      caliperBolts.position.y = 0.05 * e;
      bracket.position.set(XD - 0.046 - 0.05 * e, Y0 + Math.cos(THETA) * (0.098 + 0.03 * e), -Math.sin(THETA) * (0.098 + 0.03 * e));
      reservoir.position.y = 0.034 + 0.05 * e;
      rebuildLine();

      // heat glows in the disc; the line pulses while it carries pressure
      if (heat > 0.004) {
        heatColor.copy(cool).lerp(hot, smooth(0.1, 0.7, heat)).lerp(white, smooth(0.75, 1, heat));
        castIron.emissive.copy(heatColor);
        castIron.emissiveIntensity = smooth(0.02, 0.9, heat) * 2.2;
      } else if (castIron.emissiveIntensity !== 0) {
        castIron.emissiveIntensity = 0;
      }
      lineMaterial.emissiveIntensity = brake * (0.5 + 0.5 * Math.sin(time * 18)) * 0.9;

      // pointer over the pedal shows the aim cursor
      hoverPedal = here > 0.5 && pointer.over && raycast(pedalTargets).length > 0;

      explodedTags.forEach((tag) => tags.show(tag, here > 0.6 && e > 0.7));

      readoutClock += dt;
      if (readout && readoutClock > 0.12 && here > 0.2) {
        readoutClock = 0;
        const rpm = (omega * 60) / (2 * Math.PI);
        readout.innerHTML = `<span><small>Disc speed</small><b>${rpm.toFixed(0)}</b> rpm</span><span><small>Pedal</small><i class="meter"><i style="--v:${brake.toFixed(3)}"></i></i></span><span><small>Disc heat</small><i class="meter meter--heat"><i style="--v:${heat.toFixed(3)}"></i></i></span>`;
      }
      void DEG;
    },
  };
}

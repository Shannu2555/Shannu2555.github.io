// Now: the self-driving supermarket trolley. A wire trolley with its Raspberry Pi and camera
// mast drives the simulated multi-stop mission from the project — dairy, checkout, home —
// along an aisle of shelves. It shows the mission described, not measured results.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shadows } from "../materials.js";

function rod(a, b, radius = 0.006) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(radius, radius, dir.length(), 8, 1, false);
  g.translate(0, dir.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}

function trolleyModel(mats) {
  const group = new THREE.Group();
  const wires = [];
  // tapered wire basket: wider at the top and the back
  const bottom = { x0: -0.32, x1: 0.3, z: 0.2, y: 0.42 };
  const top = { x0: -0.38, x1: 0.36, z: 0.27, y: 0.86 };
  const corner = (b, i) => {
    const xs = [b.x0, b.x1, b.x1, b.x0];
    const zs = [-b.z, -b.z, b.z, b.z];
    return new THREE.Vector3(xs[i], b.y, zs[i]);
  };
  for (let i = 0; i < 4; i++) {
    wires.push(rod(corner(bottom, i), corner(bottom, (i + 1) % 4), 0.008));
    wires.push(rod(corner(top, i), corner(top, (i + 1) % 4), 0.009));
    wires.push(rod(corner(bottom, i), corner(top, i), 0.008));
  }
  for (let k = 1; k < 9; k++) {
    const u = k / 9;
    const x0 = bottom.x0 + (bottom.x1 - bottom.x0) * u;
    const x1 = top.x0 + (top.x1 - top.x0) * u;
    wires.push(rod(new THREE.Vector3(x0, bottom.y, -bottom.z), new THREE.Vector3(x1, top.y, -top.z), 0.004));
    wires.push(rod(new THREE.Vector3(x0, bottom.y, bottom.z), new THREE.Vector3(x1, top.y, top.z), 0.004));
    wires.push(rod(new THREE.Vector3(x0, bottom.y, -bottom.z), new THREE.Vector3(x0, bottom.y, bottom.z), 0.004));
  }
  for (let k = 1; k < 5; k++) {
    const u = k / 5;
    const y = bottom.y + (top.y - bottom.y) * u;
    const z = bottom.z + (top.z - bottom.z) * u;
    const x0 = bottom.x0 + (top.x0 - bottom.x0) * u;
    const x1 = bottom.x1 + (top.x1 - bottom.x1) * u;
    wires.push(rod(new THREE.Vector3(x0, y, -z), new THREE.Vector3(x1, y, -z), 0.0035));
    wires.push(rod(new THREE.Vector3(x0, y, z), new THREE.Vector3(x1, y, z), 0.0035));
  }
  // chassis rails and handle
  wires.push(rod(new THREE.Vector3(-0.34, 0.1, -0.2), new THREE.Vector3(0.32, 0.1, -0.16), 0.013));
  wires.push(rod(new THREE.Vector3(-0.34, 0.1, 0.2), new THREE.Vector3(0.32, 0.1, 0.16), 0.013));
  wires.push(rod(new THREE.Vector3(-0.34, 0.1, -0.2), new THREE.Vector3(-0.4, 0.98, -0.25), 0.013));
  wires.push(rod(new THREE.Vector3(-0.34, 0.1, 0.2), new THREE.Vector3(-0.4, 0.98, 0.25), 0.013));
  const frame = new THREE.Mesh(mergeGeometries(wires), mats.steel);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 16), mats.accent);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(-0.42, 1.0, 0);
  group.add(frame, handle);
  // caster wheels
  const wheelGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20);
  wheelGeometry.rotateX(Math.PI / 2);
  for (const [x, z] of [[-0.32, -0.19], [-0.32, 0.19], [0.3, -0.15], [0.3, 0.15]]) {
    const wheel = new THREE.Mesh(wheelGeometry, mats.rubber);
    wheel.position.set(x, 0.05, z);
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.05), mats.graphite);
    fork.position.set(x, 0.09, z);
    group.add(wheel, fork);
  }
  // the robot parts: a Raspberry Pi box under the basket and a camera on a mast
  const computer = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.04, 0.09, 2, 0.008), mats.graphite);
  computer.position.set(0.05, 0.14, 0);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.006), new THREE.MeshBasicMaterial({ color: "#46d17a", toneMapped: false }));
  led.position.set(0.112, 0.15, 0.03);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 10), mats.graphite);
  mast.position.set(0.36, 1.03, 0);
  const camera = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.035, 0.035, 2, 0.006), mats.ink);
  camera.position.set(0.37, 1.21, 0);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 16), mats.anodised);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(0.403, 1.21, 0);
  group.add(computer, led, mast, camera, lens);
  return shadows(group);
}

function shelf(mats, length, seed) {
  const group = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(length, 1.7, 0.05), mats.porcelainMatte);
  frame.position.set(0, 0.85, -0.22);
  group.add(frame);
  const productColours = [PALETTE.brass, PALETTE.prussian, "#d9b45a", PALETTE.verdigris, "#ecece8", PALETTE.ink, PALETTE.prussianPale, PALETTE.madder];
  let rng = seed;
  const random = () => {
    rng = (rng * 16807) % 2147483647;
    return rng / 2147483647;
  };
  const boards = [];
  for (const y of [0.12, 0.52, 0.92, 1.32]) boards.push(new THREE.BoxGeometry(length, 0.025, 0.44).translate(0, y, 0));
  group.add(new THREE.Mesh(mergeGeometries(boards), mats.porcelainMatte));
  const byColour = new Map();
  for (const y of [0.135, 0.535, 0.935, 1.335]) {
    let x = -length / 2 + 0.05;
    while (x < length / 2 - 0.12) {
      const w = 0.08 + random() * 0.12;
      const h = 0.12 + random() * 0.2;
      const colour = productColours[Math.floor(random() * productColours.length)];
      const list = byColour.get(colour) || [];
      list.push(new THREE.BoxGeometry(w, h, 0.26 + random() * 0.1).translate(x + w / 2, y + h / 2, 0));
      byColour.set(colour, list);
      x += w + 0.015;
    }
  }
  for (const [colour, list] of byColour) group.add(new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 })));
  return shadows(group);
}

export function create(ctx, station) {
  const { mats, tags, reduced } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  // a short aisle and the mission's three stops
  // shelves along the back of the aisle, left open toward the camera
  const left = shelf(mats, 6, 11);
  left.position.set(-0.4, 0, -1.6);
  const right = shelf(mats, 3.2, 29);
  right.rotation.y = -Math.PI / 2;
  right.position.set(-5.4, 0, 0.6);
  const counter = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.9, 0.6, 3, 0.04), mats.graphite);
  counter.position.set(4.3, 0.45, -0.9);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(left, right, counter);

  const route = new THREE.CatmullRomCurve3(
    [[-4.2, 0.9], [-2.6, 0.2], [-1.2, -0.7], [0.6, -0.8], [2.2, -0.2], [3.4, 0.2], [4.0, 0.4], [3.6, 1.6], [1.0, 2.6], [-2.0, 2.6], [-4.6, 2.0], [-4.2, 0.9]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    "centripetal",
  );
  const routePoints = route.getSpacedPoints(400);
  const dashes = [];
  for (let i = 0; i < routePoints.length - 1; i += 2) {
    const a = routePoints[i];
    const b = routePoints[i + 1];
    dashes.push(new THREE.Vector3(a.x, 0.006, a.z), new THREE.Vector3(b.x, 0.006, b.z));
  }
  const routeLine = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(dashes), new THREE.LineBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.7 }));
  group.add(routeLine);

  const stops = [
    { name: "Dairy", u: 0.17 },
    { name: "Checkout", u: 0.42 },
    { name: "Home", u: 0.98 },
  ];
  const stopTags = stops.map((stop) => {
    const p = route.getPointAt(stop.u);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.36, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.85 }));
    ring.position.set(p.x, 0.007, p.z);
    group.add(ring);
    const anchor = new THREE.Object3D();
    anchor.position.set(p.x, 0.4, p.z);
    group.add(anchor);
    return { ...stop, tag: tags.add({ title: stop.name, note: "Mission stop", side: "right", tone: "intent", object: anchor }) };
  });

  const trolley = trolleyModel(mats);
  group.add(trolley);
  const statusTag = tags.add({ title: "Works in simulation", note: "Gazebo, Nav2, pre-loaded store map", side: "left", object: (() => {
    const o = new THREE.Object3D();
    o.position.set(0, 1.35, 0);
    trolley.add(o);
    return o;
  })() });

  let u = 0;
  let pause = 0;
  let stopIndex = 0;
  const p = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  return {
    group,
    update(dt, time, st) {
      const active = st.focus > 0.02;
      if (active && !reduced) {
        if (pause > 0) pause -= dt;
        else {
          const before = u;
          u = (u + dt * 0.035) % 1;
          const next = stops[stopIndex];
          const crossed = before <= next.u ? u >= next.u || u < before : u >= next.u && u < before;
          if (crossed) {
            pause = 1.4;
            stopIndex = (stopIndex + 1) % stops.length;
          }
        }
      }
      route.getPointAt(u, p);
      route.getPointAt((u + 0.004) % 1, ahead);
      trolley.position.copy(p);
      trolley.rotation.y = Math.atan2(-(ahead.z - p.z), ahead.x - p.x);
      const show = st.focus > 0.6;
      stopTags.forEach((s) => tags.show(s.tag, show));
      tags.show(statusTag, show);
    },
  };
}

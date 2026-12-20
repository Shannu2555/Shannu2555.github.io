// Four specimens of the hardware behind the projects, modelled to their real proportions: a spur
// gear (16 teeth, module 12 mm), a deep-groove ball bearing (6205 proportions at four times size),
// a standard-size hobby servo (at three and a half times size) and a 2D laser scanner. Each comes
// with spin(time), the motion it makes in use. Shared by the opening's orbits and the ending.
import * as THREE from "three";

const rad = THREE.MathUtils.degToRad;

export function spurGear(mats) {
  // 16 teeth, module 12 mm: pitch radius 96 mm; flanks approximated from root to tip
  const teeth = 16;
  const m = 0.012;
  const rp = (m * teeth) / 2;
  const ra = rp + m;
  const rr = rp - 1.25 * m;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [
      [rr, a - step * 0.5],
      [rr, a - step * 0.3],
      [rp, a - step * 0.22],
      [ra, a - step * 0.12],
      [ra, a + step * 0.12],
      [rp, a + step * 0.22],
      [rr, a + step * 0.3],
    ];
    pts.forEach(([r, angle], k) => {
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.018, 0, Math.PI * 2, true);
  shape.holes.push(bore);
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.Path();
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    hole.absarc(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.012, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 10 });
  geometry.translate(0, 0, -0.011);
  const gear = new THREE.Group();
  const body = new THREE.Mesh(geometry, mats.aluminium);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.036, 32).rotateX(Math.PI / 2), mats.steel);
  gear.add(body, hub);
  return { object: gear, spin: (time) => (body.rotation.z = hub.rotation.z = time * 0.35) };
}

export function ballBearing(mats) {
  // a deep-groove bearing, 6205 proportions at four times size: 208 mm across, 60 mm wide
  const lathe = (profile) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 72);
  const outer = new THREE.Mesh(lathe([[0.104, -0.03], [0.104, 0.03], [0.084, 0.03], [0.08, 0.012], [0.078, 0], [0.08, -0.012], [0.084, -0.03], [0.104, -0.03]]), mats.steel);
  const inner = new THREE.Mesh(lathe([[0.05, -0.03], [0.068, -0.03], [0.072, -0.012], [0.074, 0], [0.072, 0.012], [0.068, 0.03], [0.05, 0.03], [0.05, -0.03]]), mats.steel);
  const balls = new THREE.Group();
  const ball = new THREE.SphereGeometry(0.0155, 20, 14);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const b = new THREE.Mesh(ball, mats.aluminium);
    b.position.set(Math.cos(a) * 0.076, 0, Math.sin(a) * 0.076);
    balls.add(b);
  }
  const group = new THREE.Group();
  group.add(outer, inner, balls);
  group.rotation.x = Math.PI / 2;
  // the inner race turns; the balls and cage follow at a little under half its speed
  return { object: group, spin: (time) => {
    inner.rotation.y = time * 0.5;
    balls.rotation.y = time * 0.5 * 0.4;
  } };
}

export function servo(mats) {
  // a standard-size hobby servo (40 × 20 × 38 mm) at three and a half times size
  const s = 3.5;
  const group = new THREE.Group();
  const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), material);
  const body = box(0.0405, 0.0365, 0.02, mats.graphite);
  const ears = box(0.054, 0.0025, 0.02, mats.graphite);
  ears.position.y = 0.0075 * s;
  const cap = box(0.0405, 0.004, 0.02, mats.ink);
  cap.position.y = 0.0202 * s;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.003 * s, 0.003 * s, 0.006 * s, 20), mats.steel);
  shaft.position.set(0.0105 * s, 0.024 * s, 0);
  const horn = new THREE.Group();
  const arm = (length) => new THREE.Mesh(new THREE.BoxGeometry(length * s, 0.0018 * s, 0.006 * s), mats.porcelain);
  const a1 = arm(0.036);
  const a2 = arm(0.022);
  a2.rotation.y = Math.PI / 2;
  horn.add(a1, a2, new THREE.Mesh(new THREE.CylinderGeometry(0.005 * s, 0.005 * s, 0.003 * s, 24), mats.porcelain));
  horn.position.copy(shaft.position).add(new THREE.Vector3(0, 0.0035 * s, 0));
  group.add(body, ears, cap, shaft, horn);
  // the horn sweeps through ±40° as a servo does under a position command
  return { object: group, spin: (time) => (horn.rotation.y = Math.sin(time * 1.4) * rad(40)) };
}

export function lidar(mats) {
  // a 2D laser scanner: square base, round turret with a dark window band
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), mats.graphite);
  base.position.y = 0.025;
  const turret = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 48), mats.anodised);
  const window = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.022, 48, 1, true), new THREE.MeshStandardMaterial({ color: "#10161f", roughness: 0.08, metalness: 0.3 }));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.012, 48), mats.graphite);
  drum.position.y = 0.08;
  window.position.y = 0.084;
  top.position.y = 0.116;
  turret.add(drum, window, top);
  group.add(base, turret);
  return { object: group, spin: (time) => (turret.rotation.y = time * 2.2) };
}

export const SPECIMENS = [spurGear, ballBearing, servo, lidar];

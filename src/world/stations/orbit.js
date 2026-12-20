// The opening's orbits. Around the workcell's centre two calibrated orbits, drawn like instrument
// dials, carry what comes next: the inner one six project cards, each with one measured result,
// that open their chapter; the outer one four specimens of the hardware behind them, each moving
// the way it works (the gear turns, the bearing's race runs, the servo horn sweeps, the lidar head
// spins). Nothing spins at random: the elements arrive along a spiral when the world appears, the
// scroll carries them outward and away as the opening hands over to the profile, the pointer tilts
// the whole system like a gimbal, and at rest the orbits only drift slowly.
//
// The portrait slot: when public/portrait/portrait.json exists, Shanmukh Narayana Chaganti's
// full-body photograph (a cut-out with a transparent background) stands inside the orbits as a
// billboard with a contact shadow, so the orbits pass in front of and behind it. ?portrait=preview
// shows a labelled placeholder frame in its place; no figure is ever invented.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { CAMERAS } from "../choreography.js";

const CARDS = [
  { target: "#sign-language", kicker: "Sign language → Braille", title: "myCobot 280 Pi" },
  { target: '[data-cam="nav"]', kicker: "Study 01 · Nav2 stopping error", title: "21.0 → 4.9 cm" },
  { target: '[data-cam="fusion"]', kicker: "Study 03 · sensor fusion", title: "5.97 → 0.59 m" },
  { target: "#builds", kicker: "Built by hand", title: "Six builds" },
  { target: '[data-cam="vegam"]', kicker: "Team Vegam · kart brakes", title: "8th in India" },
  { target: '[data-cam="odyssey"]', kicker: "International Rover Challenge", title: "31st · 2026" },
];
const PHONE_CARDS = [0, 1, 2, 5];

const rad = THREE.MathUtils.degToRad;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------ the cards
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function cardTexture(card, renderer) {
  const W = 1024;
  const H = 512;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  roundRect(g, 8, 8, W - 16, H - 16, 44);
  g.fillStyle = "rgba(242, 241, 235, 0.96)";
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = "rgba(20, 32, 48, 0.16)";
  g.stroke();
  // the brass datum and the kicker
  g.fillStyle = PALETTE.brass;
  g.beginPath();
  g.arc(78, 118, 11, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PALETTE.ink3;
  g.font = '500 38px "Martian Mono Variable", ui-monospace, monospace';
  g.fillText(card.kicker.toUpperCase(), 112, 132, W - 180);
  // the result
  g.fillStyle = PALETTE.ink;
  g.font = '600 112px "Archivo Variable", system-ui, sans-serif';
  g.fillText(card.title, 62, 318, W - 210);
  // the way in: a Prussian arrow in a ring
  g.strokeStyle = PALETTE.prussian;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(W - 112, H - 112, 44, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(W - 130, H - 94);
  g.lineTo(W - 94, H - 130);
  g.moveTo(W - 122, H - 130);
  g.lineTo(W - 94, H - 130);
  g.lineTo(W - 94, H - 102);
  g.stroke();
  g.strokeStyle = "rgba(20, 32, 48, 0.18)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(62, H - 112);
  g.lineTo(W - 182, H - 112);
  g.stroke();
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}

// ------------------------------------------------------------------ the specimens
function spurGear(mats) {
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

function ballBearing(mats) {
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

function servo(mats) {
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

function lidar(mats) {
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

// ------------------------------------------------------------------ the clear zone
// The opening's copy (name, claim, buttons) is a zone the orbits dissolve in: whatever part of a
// card or a dial line falls over it fades, so the text stays readable in every phase of the orbit.
function clearZone(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec4 uAvoid;
        uniform vec2 uViewport;
        uniform float uPixelRatio;
        uniform float uAvoidFade;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          vec2 p = vec2(gl_FragCoord.x, uViewport.y * uPixelRatio - gl_FragCoord.y) / uPixelRatio;
          vec2 d = max(uAvoid.xy - p, p - uAvoid.zw);
          diffuseColor.a *= smoothstep(0.0, uAvoidFade, max(d.x, d.y));
        }`,
      );
  };
  material.customProgramCacheKey = () => "clear-zone";
  return material;
}

// ------------------------------------------------------------------ orbit dials
function dial(radius, { ticks = 36, majorEvery = 3, opacity = 0.34, zone } = {}) {
  const group = new THREE.Group();
  const ring = [];
  for (let i = 0; i <= 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    ring.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const lineMaterial = clearZone(new THREE.LineBasicMaterial({ color: PALETTE.ink, transparent: true, opacity, depthWrite: false }), zone);
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), lineMaterial));
  const marks = [];
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const length = i % majorEvery === 0 ? 0.09 : 0.04;
    const c = Math.cos(a);
    const s = Math.sin(a);
    marks.push(new THREE.Vector3(c * radius, 0, s * radius), new THREE.Vector3(c * (radius + length), 0, s * (radius + length)));
  }
  const tickMaterial = clearZone(new THREE.LineBasicMaterial({ color: PALETTE.ink, transparent: true, opacity: opacity * 1.2, depthWrite: false }), zone);
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(marks), tickMaterial));
  return { group, materials: [lineMaterial, tickMaterial], opacity };
}

// ------------------------------------------------------------------ the portrait slot
function placeholderTexture() {
  const W = 512;
  const H = 1280;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(242, 241, 235, 0.72)";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = PALETTE.prussian;
  g.lineWidth = 6;
  g.setLineDash([26, 18]);
  g.strokeRect(10, 10, W - 20, H - 20);
  g.setLineDash([]);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W / 2, 60);
  g.lineTo(W / 2, H - 60);
  g.moveTo(60, H / 2);
  g.lineTo(W - 60, H / 2);
  g.stroke();
  g.fillStyle = PALETTE.ink;
  g.textAlign = "center";
  g.font = '600 44px "Archivo Variable", system-ui, sans-serif';
  g.fillText("PORTRAIT", W / 2, H / 2 - 120);
  g.font = '500 24px "Martian Mono Variable", ui-monospace, monospace';
  g.fillStyle = PALETTE.ink3;
  ["PLACEHOLDER", "full-body photograph", "of Shanmukh Narayana", "Chaganti, to be supplied", "transparent background", "2 : 5, about 1.76 m tall"].forEach((line, n) => g.fillText(line, W / 2, H / 2 - 60 + n * 40 + (n > 0 ? 24 : 0)));
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(20, 32, 48, 0.55)");
  grad.addColorStop(0.5, "rgba(20, 32, 48, 0.22)");
  grad.addColorStop(1, "rgba(20, 32, 48, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function portraitSlot(renderer) {
  const preview = new URLSearchParams(location.search).get("portrait") === "preview";
  let config = null;
  try {
    const response = await fetch("/portrait/portrait.json", { cache: "no-cache" });
    if (response.ok) config = await response.json();
  } catch {
    config = null;
  }
  if (!config && !preview) return null;
  const heightM = config?.heightM || 1.76;
  let texture;
  let aspect;
  if (config?.src) {
    texture = await new THREE.TextureLoader().loadAsync(config.src);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    aspect = texture.image.width / texture.image.height;
  } else {
    texture = placeholderTexture();
    aspect = 512 / 1280;
  }
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(heightM * aspect, heightM);
  geometry.translate(0, heightM / 2, 0);
  const figure = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.4, toneMapped: false }));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(heightM * 0.55, heightM * 0.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.position.y = 0.004;
  group.add(shadow, figure);
  // in front of the robot and to its left, well outside its reach (2.3 m from its base)
  const [x, z] = config?.position || [1.0, 2.05];
  group.position.set(x, 0, z);
  return { group, figure, isPlaceholder: !config?.src, view: config?.view, phoneView: config?.phoneView };
}

// ------------------------------------------------------------------ the station
export async function create(ctx, station) {
  const { mats, camera, renderer, quality, reduced, pointer, raycast, journey, viewport } = ctx;
  const phone = quality.phone();
  const group = new THREE.Group();
  group.position.copy(station.center);

  await document.fonts?.ready;

  // the clear zone follows the opening's copy as it scrolls
  const zone = {
    uAvoid: { value: new THREE.Vector4(-1, -1, -1, -1) },
    uViewport: { value: new THREE.Vector2(1, 1) },
    uPixelRatio: { value: 1 },
    uAvoidFade: { value: 80 },
  };
  const copy = document.querySelector(".hero");
  const copyBox = { left: 0, top: 0, right: 0, bottom: 0 };
  const measureCopy = () => {
    if (!copy) return;
    const rect = copy.getBoundingClientRect();
    const scroll = journey.state?.scroll ?? 0;
    copyBox.left = rect.left - 24;
    copyBox.right = rect.right + 24;
    copyBox.top = rect.top + scroll - 24;
    copyBox.bottom = rect.bottom + scroll + 24;
  };
  measureCopy();
  window.addEventListener("resize", measureCopy);

  // the portrait, when there is one, is what the orbits circle; otherwise the arm
  const portrait = await portraitSlot(renderer);
  const anchor = new THREE.Group();
  group.add(anchor);
  if (portrait) {
    group.add(portrait.group);
    anchor.position.set(portrait.group.position.x, 0, portrait.group.position.z);
  }
  const gimbal = new THREE.Group();
  anchor.add(gimbal);

  // with a portrait the opening is reframed: the person in the foreground at about 60 % of the
  // frame's height, the orbits around them, the robot behind and to the right
  const framing = (phone ? portrait?.phoneView : portrait?.view) || (phone ? { pos: [5.2, 1.9, 7.6], look: [0.95, 1.0, 1.95], fov: 46, shift: [0, 0.27] } : { pos: [3.95, 1.4, 5.35], look: [1.25, 0.95, 1.85], fov: 34, shift: [0.2, 0] });
  const view = portrait
    ? { weight: 0, pos: new THREE.Vector3(...framing.pos), look: new THREE.Vector3(...framing.look), fov: framing.fov, shift: new THREE.Vector2(...framing.shift) }
    : null;

  if (!portrait) anchor.position.set(0.25, 0, -0.2);
  const scale = portrait ? 0.68 : 1;
  // The orbits are tilted about the camera's own right-hand axis, so the inner one passes low in
  // front (before the legs, the plinth) and high behind (behind the shoulders, hidden by the subject),
  // and the outer one the other way: two rings crossing like a gimbal, never across a face.
  const heroPose = phone && CAMERAS.hero.phone ? CAMERAS.hero.phone : CAMERAS.hero;
  const eye = new THREE.Vector3(...(view ? framing.pos : heroPose.pos));
  const toCamera = eye.sub(new THREE.Vector3(station.center.x + anchor.position.x, 0, station.center.z + anchor.position.z)).setY(0).normalize();
  const rightAxis = new THREE.Vector3(-toCamera.z, 0, toCamera.x).negate();
  const tiltFor = (pitch, roll) => new THREE.Quaternion().setFromAxisAngle(rightAxis, rad(pitch)).multiply(new THREE.Quaternion().setFromAxisAngle(toCamera, rad(roll)));
  const inner = { radius: (phone ? 1.35 : 1.55) * scale, height: portrait ? 0.98 : 1.15 };
  const outer = { radius: (phone ? 1.75 : 2.0) * scale, height: portrait ? 0.92 : 0.9 };
  const innerOrbit = new THREE.Group();
  innerOrbit.quaternion.copy(tiltFor(13, 5));
  innerOrbit.position.y = inner.height;
  const outerOrbit = new THREE.Group();
  outerOrbit.quaternion.copy(tiltFor(-12, -7));
  outerOrbit.position.y = outer.height;
  gimbal.add(innerOrbit, outerOrbit);
  const innerDial = dial(inner.radius, { ticks: 72, majorEvery: 6, opacity: 0.3, zone });
  const outerDial = dial(outer.radius, { ticks: 36, majorEvery: 3, opacity: 0.22, zone });
  innerOrbit.add(innerDial.group);
  outerOrbit.add(outerDial.group);

  const cardSet = (phone ? PHONE_CARDS.map((i) => CARDS[i]) : CARDS).map((card, n, list) => {
    const material = clearZone(new THREE.MeshBasicMaterial({ map: cardTexture(card, renderer), transparent: true, toneMapped: false, depthWrite: false }), zone);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), material);
    mesh.renderOrder = 3;
    innerOrbit.add(mesh);
    return { mesh, card, phase: (n / list.length) * Math.PI * 2 + 0.35, hover: 0, delay: n * 0.12, clear: 1 };
  });

  const specimens = [spurGear(mats), ballBearing(mats), servo(mats), lidar(mats)].map((specimen, n, list) => {
    const holder = new THREE.Group();
    holder.add(specimen.object);
    holder.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    outerOrbit.add(holder);
    return { holder, spin: specimen.spin, phase: (n / list.length) * Math.PI * 2 + 1.1, delay: 0.3 + n * 0.14, tumble: new THREE.Euler(rad(20 + n * 17), rad(n * 40), rad(-10 + n * 9)), clear: 1 };
  });


  // ---------------------------------------------------------------- interaction
  const hitTargets = cardSet.map((c) => c.mesh);
  let hovered = null;
  renderer.domElement.addEventListener("click", () => {
    if (!hovered) return;
    const target = document.querySelector(hovered.card.target);
    if (target) journey.scrollTo(target);
  });

  // ---------------------------------------------------------------- choreography
  const projected = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const tilt = { x: 0, z: 0 };
  let arrival = reduced ? 10 : 0;
  let drift = 0;
  let clockTime = 0;
  const inZone = (object) => {
    object.getWorldPosition(projected).project(camera);
    const x = (projected.x * 0.5 + 0.5) * viewport.width;
    const y = (-projected.y * 0.5 + 0.5) * viewport.height;
    const dx = Math.max(zone.uAvoid.value.x - x, x - zone.uAvoid.value.z);
    const dy = Math.max(zone.uAvoid.value.y - y, y - zone.uAvoid.value.w);
    return THREE.MathUtils.smoothstep(Math.max(dx, dy), 0, 110);
  };

  const instance = {
    group,
    view,
    wantsAim: false,
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      const hero = Math.min(1, w("hero"));
      if (view) view.weight = hero;
      if (document.body.classList.contains("is-ready")) arrival += dt;
      if (!reduced) {
        drift += dt * 0.05;
        clockTime += dt;
      }
      const swirl = smooth(1 - hero);
      const spread = 1 + swirl * 0.7;
      const rise = swirl * 1.1;
      const fade = Math.pow(hero, 1.5);
      group.visible = fade > 0.01;
      if (!group.visible) return;

      // the clear zone, in CSS pixels of the current frame
      const scroll = journey.state?.scroll ?? 0;
      zone.uAvoid.value.set(copyBox.left, copyBox.top - scroll, copyBox.right, copyBox.bottom - scroll);
      zone.uViewport.value.set(viewport.width, viewport.height);
      zone.uPixelRatio.value = renderer.getPixelRatio();

      // the pointer tilts the system like a gimbal
      const targetX = pointer.over && pointer.type === "mouse" ? -pointer.ndc.y * rad(3) : 0;
      const targetZ = pointer.over && pointer.type === "mouse" ? -pointer.ndc.x * rad(4) : 0;
      const k = reduced ? 1 : 1 - Math.exp(-dt * 2);
      tilt.x += (targetX - tilt.x) * k;
      tilt.z += (targetZ - tilt.z) * k;
      gimbal.rotation.set(tilt.x, 0, tilt.z);
      innerOrbit.position.y = inner.height + rise;
      outerOrbit.position.y = outer.height + rise * 1.3;

      const dialIn = easeOut(Math.min(1, arrival / 1.2));
      for (const dialSet of [innerDial, outerDial]) {
        dialSet.group.scale.setScalar(spread * (0.85 + 0.15 * dialIn));
        for (const material of dialSet.materials) material.opacity = dialSet.opacity * fade * dialIn;
      }

      for (const item of cardSet) {
        const a = easeOut(THREE.MathUtils.clamp((arrival - item.delay) / 1.6, 0, 1));
        const angle = item.phase + drift + swirl * 1.4 - (1 - a) * 2.4;
        const r = inner.radius * spread * (1 + (1 - a) * 1.3);
        item.mesh.position.set(Math.cos(angle) * r, (1 - a) * 1.4, Math.sin(angle) * r);
        item.mesh.scale.setScalar((phone ? 0.85 : 1) * (1 + item.hover * 0.1));
        item.mesh.lookAt(camera.position);
        item.mesh.material.opacity = a * fade;
        item.clear = inZone(item.mesh);
      }

      // hover: once the cards have settled, the opening is the subject, and not under the copy
      hovered = null;
      if (pointer.over && hero > 0.85 && arrival > 2.2) {
        const hit = raycast(hitTargets)[0];
        const item = hit && cardSet.find((c) => c.mesh === hit.object);
        if (item && item.clear > 0.5) hovered = item;
      }
      instance.wantsAim = !!hovered;
      for (const item of cardSet) item.hover += ((item === hovered ? 1 : 0) - item.hover) * (reduced ? 1 : 1 - Math.exp(-dt * 10));

      for (const item of specimens) {
        const a = easeOut(THREE.MathUtils.clamp((arrival - item.delay) / 1.8, 0, 1));
        const angle = item.phase - drift * 0.6 - swirl * 1.1 + (1 - a) * 2.0;
        const r = outer.radius * spread * (1 + (1 - a) * 1.5);
        item.holder.position.set(Math.cos(angle) * r, (1 - a) * 1.8, Math.sin(angle) * r);
        item.holder.rotation.copy(item.tumble);
        item.clear += (inZone(item.holder) - item.clear) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
        item.holder.scale.setScalar((phone ? 0.8 : 1) * Math.max(0.001, a * item.clear));
        if (!reduced) item.spin(clockTime);
      }
      if (portrait) {
        lookTarget.set(camera.position.x, portrait.group.position.y + 0.9, camera.position.z);
        portrait.figure.lookAt(lookTarget);
        portrait.figure.material.opacity = fade;
      }
    },
  };
  return instance;
}

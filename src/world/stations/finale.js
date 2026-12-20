// The end of the line. At dusk the line closes into the crosshair mark, its ring in brass light on
// the floor. The four specimens that circled the opening — the gear, the bearing, the servo, the
// lidar — come back along a spiral as the record hands over to contact, and settle at the four
// ends of the cross, laid out like parts on a drawing. Their own motion slows as they land, so the
// experience ends at rest around the contact card; only a little dust still drifts in the last light.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { SPECIMENS } from "../specimens.js";

const ARM = 4.3; // half the length of the cross
const SCALE = 5;
const smoothstep = (t) => t * t * (3 - 2 * t);

export function create(ctx, station) {
  const { reduced, quality, mats } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  const glowMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.brassLight, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.22, 160).rotateX(-Math.PI / 2), glowMaterial);
  ring.position.y = 0.008;
  const crossA = new THREE.Mesh(new THREE.PlaneGeometry(ARM * 2, 0.09).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#e9eeea", toneMapped: false }));
  crossA.position.y = 0.009;
  const crossB = crossA.clone();
  crossB.rotation.y = Math.PI / 2;
  const haloTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 60, 128, 128, 128);
    grad.addColorStop(0, "rgba(216,179,94,0)");
    grad.addColorStop(0.75, "rgba(216,179,94,0.32)");
    grad.addColorStop(0.86, "rgba(232,200,120,0.5)");
    grad.addColorStop(1, "rgba(216,179,94,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 9.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.position.y = 0.01;
  group.add(halo, ring, crossA, crossB);

  // ---------------------------------------------------------------- the specimens come to rest
  // resting orientation for each: gear and bearing lie flat, servo and lidar stand
  const RESTS = [new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Euler(-Math.PI / 2, 0, 0), new THREE.Euler(0, Math.PI / 4, 0), new THREE.Euler(0, -Math.PI / 6, 0)];
  const box = new THREE.Box3();
  const night = new Map();
  const parts = SPECIMENS.map((make, n) => {
    const specimen = make(mats);
    const rest = new THREE.Group();
    rest.rotation.copy(RESTS[n]);
    rest.add(specimen.object);
    rest.scale.setScalar(SCALE);
    box.setFromObject(rest);
    rest.position.y = -box.min.y; // stand on the floor
    const holder = new THREE.Group();
    holder.add(rest);
    // the finale's own copies of the finishes catch more of the night sky and the brass ring's light
    holder.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (!night.has(o.material)) {
        const lit = o.material.clone();
        if ("envMapIntensity" in lit) lit.envMapIntensity = 3.2;
        if (lit.emissive) {
          lit.emissive.set(PALETTE.brass);
          lit.emissiveIntensity = 0.08;
        }
        night.set(o.material, lit);
      }
      o.material = night.get(o.material);
    });
    group.add(holder);
    return { holder, spin: specimen.spin, rest: new THREE.Vector2(), delay: n * 0.08, phase: 0, tumble: new THREE.Euler(0.9 + n * 0.4, n * 1.1, 0.5 - n * 0.3) };
  });
  // The parts come to rest in line with the cross, clear of the contact card: on wide screens two
  // each side along the horizontal arm (west: lidar and servo, east: gear and bearing), on tall
  // screens two above and two below along the vertical one.
  const layout = () => {
    const wide = ctx.viewport.width > ctx.viewport.height * 1.05;
    const spots = wide ? [[6.9, 0], [9.6, 0], [-6.9, 0], [-9.6, 0]] : [[-2.4, -11.2], [2.4, -11.2], [-2.4, 11.6], [2.4, 11.6]];
    parts.forEach((part, n) => part.rest.set(...spots[n]));
  };
  layout();
  window.addEventListener("resize", layout);

  // ---------------------------------------------------------------- dust in the last light
  const count = quality.tier === "low" ? 160 : 420;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(Math.random()) * 11;
    const a = Math.random() * Math.PI * 2;
    positions.set([Math.cos(a) * r, Math.random() * 5, Math.sin(a) * r], i * 3);
    seeds[i] = Math.random() * 10;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({ color: PALETTE.brassPale, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false;
  group.add(dust);

  return {
    group,
    update(dt, time, st) {
      const w = (id) => (st.fromId === id ? 1 - st.t : 0) + (st.toId === id ? st.t : 0);
      // 0 while the record is read, 1 at contact: the parts land as the camera rises over the mark
      const land = reduced ? 1 : Math.min(1, w("contact"));
      halo.material.opacity = st.focus;
      for (const part of parts) {
        const e = smoothstep(THREE.MathUtils.clamp((land - part.delay) / (1 - 0.24), 0, 1));
        const away = 1 - e;
        const angle = Math.atan2(part.rest.y, part.rest.x) + away * 2.6;
        const r = part.rest.length() * (1 + away * 0.9);
        part.holder.position.set(Math.cos(angle) * r, away * 5.5, Math.sin(angle) * r);
        part.holder.rotation.set(part.tumble.x * away, part.tumble.y * away, part.tumble.z * away);
        // each keeps working while it travels and comes to a stop as it lands
        if (!reduced) part.phase += dt * away;
        part.spin(part.phase);
        part.holder.visible = st.focus > 0.02;
      }
      dust.material.opacity = 0.7 * st.focus * (1 - 0.5 * land);
      if (!reduced && st.focus > 0.02) {
        const pace = 1 - 0.6 * land;
        for (let i = 0; i < count; i++) {
          positions[i * 3 + 1] += dt * pace * (0.08 + 0.05 * Math.sin(seeds[i] + time));
          positions[i * 3] += dt * pace * 0.04 * Math.sin(seeds[i] * 3 + time * 0.5);
          if (positions[i * 3 + 1] > 5) positions[i * 3 + 1] = 0;
        }
        geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}

// The end of the line: at dusk the vermilion line closes into the crosshair mark, glowing on
// the floor, with dust drifting through the last light.
import * as THREE from "three";

export function create(ctx, station) {
  const { reduced, quality } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);

  const glowMaterial = new THREE.MeshBasicMaterial({ color: "#ff4b1f", toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.22, 160).rotateX(-Math.PI / 2), glowMaterial);
  ring.position.y = 0.008;
  const crossA = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.09).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#f3f1ec", toneMapped: false }));
  crossA.position.y = 0.009;
  const crossB = crossA.clone();
  crossB.rotation.y = Math.PI / 2;
  const haloTexture = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 60, 128, 128, 128);
    grad.addColorStop(0, "rgba(255,75,31,0)");
    grad.addColorStop(0.75, "rgba(255,90,40,0.35)");
    grad.addColorStop(0.86, "rgba(255,110,60,0.55)");
    grad.addColorStop(1, "rgba(255,75,31,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 9.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.position.y = 0.01;
  group.add(halo, ring, crossA, crossB);

  // dust in the last light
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
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#ffd2b8", size: 0.05, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false;
  group.add(dust);

  return {
    group,
    update(dt, time, st) {
      const pulse = reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 1.4);
      halo.material.opacity = st.focus * pulse;
      ring.scale.setScalar(1 + (reduced ? 0 : 0.004 * Math.sin(time * 1.4)));
      dust.material.opacity = 0.7 * st.focus;
      if (!reduced && st.focus > 0.02) {
        for (let i = 0; i < count; i++) {
          positions[i * 3 + 1] += dt * (0.08 + 0.05 * Math.sin(seeds[i] + time));
          positions[i * 3] += dt * 0.04 * Math.sin(seeds[i] * 3 + time * 0.5);
          if (positions[i * 3 + 1] > 5) positions[i * 3 + 1] = 0;
        }
        geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}

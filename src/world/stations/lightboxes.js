// Built by hand: a quiet gallery of glass light boxes standing along the line in late
// afternoon light, behind the build cards. Each box glows a little as the camera passes.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function create(ctx, station) {
  const { mats, quality } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);
  const glass = mats.glass;
  const frameGeometry = new RoundedBoxGeometry(1.5, 2.3, 0.06, 2, 0.02);
  const paneGeometry = new THREE.BoxGeometry(1.38, 2.18, 0.03);
  const glowGeometry = new THREE.PlaneGeometry(1.3, 2.1);
  const colours = ["#ffd9b0", "#ffe6cc", "#ffcfa3", "#ffe1bd", "#ffd4a8", "#ffeacc"];
  const boxes = [];
  for (let i = 0; i < 6; i++) {
    const box = new THREE.Group();
    const angle = (i - 2.5) * 0.22;
    box.position.set(-6 + i * 2.4, 0, -1.8 - Math.cos(angle * 2) * 0.6);
    box.rotation.y = -angle * 0.6;
    const frame = new THREE.Mesh(frameGeometry, mats.aluminium);
    frame.position.y = 1.2;
    frame.scale.z = 0.4;
    const pane = new THREE.Mesh(paneGeometry, glass);
    pane.position.set(0, 1.2, 0.03);
    const glow = new THREE.Mesh(glowGeometry, new THREE.MeshBasicMaterial({ color: colours[i], transparent: true, opacity: 0.55, toneMapped: false }));
    glow.position.set(0, 1.2, -0.012);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.06, 0.4, 2, 0.02), mats.graphite);
    foot.position.y = 0.03;
    frame.castShadow = true;
    foot.castShadow = true;
    foot.receiveShadow = true;
    box.add(frame, glow, pane, foot);
    group.add(box);
    boxes.push({ box, glow });
  }
  if (quality.tier === "low") boxes.forEach((b) => (b.glow.material.opacity = 0.4));
  return {
    group,
    update(dt, time, st) {
      boxes.forEach((b, i) => {
        b.glow.material.opacity = 0.3 + 0.35 * st.focus * (0.75 + 0.25 * Math.sin(time * 0.8 + i));
      });
    },
  };
}

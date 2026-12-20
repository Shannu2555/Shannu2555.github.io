// Runs one of the recorded-data figures inside the shared world. Each figure was written
// with its own scene, camera and lights; here its geometry moves into a group standing at
// the station, the world's light replaces its own, and its labels are projected through
// the world camera. The replay logic and the numbers it shows are untouched.
import * as THREE from "three";

class LegacyLabels {
  constructor(container, group) {
    this.container = container;
    this.group = group;
    this.items = new Set();
    this.v = new THREE.Vector3();
  }

  add(html, className = "") {
    const el = document.createElement("div");
    el.className = `flag ${className}`.trim();
    el.innerHTML = html;
    el.setAttribute("aria-hidden", "true");
    el.style.opacity = "0";
    this.container?.appendChild(el);
    const item = { el, position: new THREE.Vector3(), visible: true, offsetX: 0, offsetY: 0, shown: 0 };
    this.items.add(item);
    return item;
  }

  update(camera, width, height, focus) {
    for (const item of this.items) {
      const target = item.visible && focus > 0.55 ? 1 : 0;
      item.shown += (target - item.shown) * 0.2;
      if (item.shown < 0.01) {
        if (item.el.style.visibility !== "hidden") item.el.style.visibility = "hidden";
        continue;
      }
      this.v.copy(item.position);
      this.group.localToWorld(this.v);
      this.v.project(camera);
      if (this.v.z > 1) {
        item.el.style.visibility = "hidden";
        continue;
      }
      item.el.style.visibility = "visible";
      const x = (this.v.x * 0.5 + 0.5) * width + item.offsetX;
      const y = (-this.v.y * 0.5 + 0.5) * height + item.offsetY;
      item.el.style.opacity = item.shown.toFixed(3);
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  }
}

export async function adapt(factory, ctx, station, { rotateY = 0 } = {}) {
  const group = new THREE.Group();
  group.position.copy(station.center);
  group.rotation.y = rotateY;
  const labels = new LegacyLabels(ctx.tags.container, group);
  const stage = {
    width: window.innerWidth,
    height: window.innerHeight,
    reducedMotion: ctx.reduced,
    drag: { azimuth: 0, velocity: 0, active: false, moved: 0 },
    labels,
    element: document.body,
    hovering: false,
    pointer: new THREE.Vector2(9, 9),
  };
  const controller = await factory(stage);
  for (const child of [...controller.scene.children]) {
    if (child.isLight) continue;
    if (child.isMesh && child.material?.isShadowMaterial) continue;
    if (child.type === "Object3D" && child.children.length === 0) continue;
    group.add(child);
  }
  group.updateMatrixWorld(true);
  window.addEventListener("resize", () => {
    stage.width = window.innerWidth;
    stage.height = window.innerHeight;
    controller.resize?.(stage.width, stage.height);
  });
  return {
    group,
    update(dt, time, st) {
      if (st.focus > 0.02) controller.update(dt, time);
      group.updateMatrixWorld();
      labels.update(ctx.camera, ctx.viewport.width, ctx.viewport.height, st.focus);
    },
  };
}

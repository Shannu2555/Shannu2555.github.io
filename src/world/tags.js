// Engineering annotations pinned to the scene. Each tag is a dot on the part, a label and a
// leader line between them. Tags in a group are laid out like drawing callouts: two columns
// either side of the subject, sorted top to bottom, never overlapping, joined by elbow lines.
import * as THREE from "three";

const SVG = "http://www.w3.org/2000/svg";

export class Tags {
  constructor(container) {
    this.container = container;
    this.items = new Set();
    this.groups = new Map();
    this.v = new THREE.Vector3();
    this.svg = document.createElementNS(SVG, "svg");
    this.svg.setAttribute("class", "tags__lines");
    this.svg.setAttribute("aria-hidden", "true");
    container?.appendChild(this.svg);
    this.avoid = null;
  }

  overlaps(x, y, w, h) {
    const a = this.avoid;
    if (!a || !a.width) return false;
    return x < a.right + 10 && x + w > a.left - 10 && y < a.bottom + 10 && y + h > a.top - 10;
  }

  /** A group lays its tags out around `center` (a world point or an Object3D). */
  group(name, { center, spread = 0.16, gap = 12 } = {}) {
    this.groups.set(name, { center, spread, gap });
  }

  add({ title = "", note = "", side = "right", tone = "", position = new THREE.Vector3(), object = null, group = null } = {}) {
    const el = document.createElement("div");
    el.className = `tag ${tone ? `tag--${tone}` : ""}`.trim();
    el.innerHTML = `<span class="tag__box">${title ? `<b>${title}</b>` : ""}${note ? `<small>${note}</small>` : ""}</span>`;
    el.hidden = true;
    const dot = document.createElement("span");
    dot.className = `tag-dot ${tone ? `tag-dot--${tone}` : ""}`.trim();
    dot.hidden = true;
    const line = document.createElementNS(SVG, "path");
    line.setAttribute("class", `tag-line ${tone ? `tag-line--${tone}` : ""}`.trim());
    this.container?.append(el, dot);
    this.svg.appendChild(line);
    const item = { el, dot, line, position: position.clone(), object, side, group, opacity: 0, target: 0, ax: 0, ay: 0, w: 0, h: 0, visible: false };
    this.items.add(item);
    return item;
  }

  set(item, { title, note } = {}) {
    const key = `${title}|${note}`;
    if (item.content === key) return;
    item.content = key;
    const box = item.el.querySelector(".tag__box");
    if (box) box.innerHTML = `${title ? `<b>${title}</b>` : ""}${note ? `<small>${note}</small>` : ""}`;
    item.w = 0;
  }

  show(item, on) {
    item.target = on ? 1 : 0;
  }

  project(point, camera, width, height) {
    this.v.copy(point).project(camera);
    return { x: (this.v.x * 0.5 + 0.5) * width, y: (-this.v.y * 0.5 + 0.5) * height, behind: this.v.z > 1 };
  }

  // hides a tag only if it is showing: rewriting the same state every frame still invalidated
  // style and repainted the leader-line layer
  conceal(item) {
    if (item.el.hidden) return;
    item.el.hidden = true;
    item.dot.hidden = true;
    item.line.setAttribute("d", "");
  }

  update(camera, width, height) {
    const grouped = new Map();
    for (const item of this.items) {
      item.opacity += (item.target - item.opacity) * 0.16;
      item.visible = !(item.opacity < 0.01 && item.target === 0);
      if (!item.visible) {
        this.conceal(item);
        continue;
      }
      if (item.object) item.object.getWorldPosition(this.v);
      else this.v.copy(item.position);
      this.v.project(camera);
      if (this.v.z > 1 || Math.abs(this.v.x) > 1.3 || Math.abs(this.v.y) > 1.3) {
        this.conceal(item);
        item.visible = false;
        continue;
      }
      item.ax = (this.v.x * 0.5 + 0.5) * width;
      item.ay = (-this.v.y * 0.5 + 0.5) * height;
      if (item.el.hidden) {
        item.el.hidden = false;
        item.dot.hidden = false;
      }
      if (!item.w) {
        const rect = item.el.getBoundingClientRect();
        item.w = rect.width || 160;
        item.h = rect.height || 34;
      }
      if (item.group && this.groups.has(item.group)) {
        if (!grouped.has(item.group)) grouped.set(item.group, []);
        grouped.get(item.group).push(item);
      } else {
        // pinned callout: preferred side, flipped if it would leave the screen or sit under the panel
        const y = item.ay - item.h / 2;
        const leftX = item.ax - 26 - item.w;
        const rightX = item.ax + 26;
        const fits = (x) => x > 8 && x + item.w < width - 8 && !this.overlaps(x, y, item.w, item.h);
        let left = item.side === "left";
        if (!fits(left ? leftX : rightX) && fits(left ? rightX : leftX)) left = !left;
        item.lx = left ? leftX : rightX;
        item.ly = y;
        const blocked = !fits(item.lx) || this.overlaps(item.ax - 6, item.ay - 6, 12, 12);
        this.place(item, left, false, blocked ? 0 : 1);
      }
    }

    for (const [name, list] of grouped) {
      const config = this.groups.get(name);
      const centerPoint = config.center?.isObject3D ? config.center.getWorldPosition(new THREE.Vector3()) : config.center;
      const c = centerPoint ? this.project(centerPoint, camera, width, height) : { x: width / 2 };
      const offset = Math.max(90, width * config.spread);
      // if the left column would sit under the panel, send everything to the right
      const leftEdge = c.x - offset - 260;
      const crowded = this.avoid && this.avoid.width && leftEdge < this.avoid.right;
      for (const sideName of ["left", "right"]) {
        const side = list.filter((item) => (crowded ? sideName === "right" : (item.ax < c.x) === (sideName === "left"))).sort((a, b) => a.ay - b.ay);
        const top = 84;
        const bottom = height - 24;
        let cursor = top;
        for (const item of side) {
          const y = Math.max(item.ay - item.h / 2, cursor);
          item.ly = y;
          cursor = y + item.h + config.gap;
        }
        const overflow = cursor - config.gap - bottom;
        if (overflow > 0) for (const item of side) item.ly = Math.max(top, item.ly - overflow);
        for (const item of side) {
          const left = sideName === "left";
          item.lx = left ? Math.max(8, c.x - offset - item.w) : Math.min(width - item.w - 8, c.x + offset);
          this.place(item, left, true);
        }
      }
    }
  }

  place(item, left, elbow = false, visibility = 1) {
    const o = (item.opacity * visibility).toFixed(3);
    item.el.style.transform = `translate3d(${item.lx.toFixed(1)}px, ${item.ly.toFixed(1)}px, 0)`;
    item.el.style.opacity = o;
    item.dot.style.transform = `translate3d(${item.ax.toFixed(1)}px, ${item.ay.toFixed(1)}px, 0)`;
    item.dot.style.opacity = o;
    const ex = left ? item.lx + item.w : item.lx;
    const ey = item.ly + Math.min(item.h / 2, 14);
    const knee = elbow ? (left ? ex + 18 : ex - 18) : ex;
    item.line.setAttribute("d", `M${item.ax.toFixed(1)} ${item.ay.toFixed(1)} L${knee.toFixed(1)} ${ey.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}`);
    item.line.style.opacity = o;
  }
}

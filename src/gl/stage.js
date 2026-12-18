// One WebGL renderer per figure, created when the figure approaches the viewport and
// released (least recently seen first) when too many are alive. A single animation loop
// renders only the figures that are on screen.
import * as THREE from "three";
import { Labels, disposeTree } from "./kit.js";

const MAX_LIVE = 4;
const stages = new Set();
let loopRunning = false;
let lastTime = performance.now();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

export class Stage {
  /**
   * @param {HTMLElement} element  the .stage container
   * @param {(stage: Stage) => Promise<object>} factory  builds the scene and returns a controller
   *        { scene, camera, update(dt, time), resize?(w, h), dispose?() }
   */
  constructor(element, factory, { dprCap = 2 } = {}) {
    this.element = element;
    this.factory = factory;
    this.dprCap = dprCap;
    this.visible = false;
    this.near = false;
    this.live = false;
    this.lastSeen = 0;
    this.width = 1;
    this.height = 1;
    this.reducedMotion = reducedMotion.matches;
    this.drag = { azimuth: 0, velocity: 0, active: false, lastX: 0, moved: 0 };
    this.pointer = new THREE.Vector2(9, 9);
    this.hovering = false;
    this.listeners = [];
    stages.add(this);
    this.observe();
    this.bindPointer();
  }

  observe() {
    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        this.near = entry.isIntersecting;
        if (this.near && !this.live && !this.starting) this.start();
      },
      { rootMargin: "120% 0px 120% 0px" },
    );
    const visibleObserver = new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) {
          this.lastSeen = performance.now();
          if (!this.live && !this.starting) this.start();
          ensureLoop();
        }
      },
      { rootMargin: "0px" },
    );
    nearObserver.observe(this.element);
    visibleObserver.observe(this.element);
    this.observers = [nearObserver, visibleObserver];
    this.resizeObserver = new ResizeObserver(() => this.measure());
    this.resizeObserver.observe(this.element);
  }

  bindPointer() {
    const el = this.element;
    const onDown = (event) => {
      if (event.button !== 0) return;
      this.drag.active = true;
      this.drag.lastX = event.clientX;
      this.drag.moved = 0;
      this.drag.velocity = 0;
    };
    const onMove = (event) => {
      const rect = el.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      // only a pointer over this figure (or dragging it) may steer it
      this.hovering = inside;
      if (inside) this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      else if (!this.drag.active) this.pointer.set(9, 9);
      if (!this.drag.active) return;
      const dx = event.clientX - this.drag.lastX;
      this.drag.lastX = event.clientX;
      this.drag.moved += Math.abs(dx);
      const delta = (dx / Math.max(320, rect.width)) * Math.PI * 1.1;
      this.drag.azimuth -= delta;
      this.drag.velocity = -delta;
    };
    const onUp = () => {
      this.drag.active = false;
    };
    const onLeave = () => {
      this.hovering = false;
      this.pointer.set(9, 9);
    };
    const onScroll = () => {
      if (!this.drag.active) {
        this.hovering = false;
        this.pointer.set(9, 9);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onLeave);
    this.listeners.push(() => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
    });
  }

  measure() {
    const rect = this.element.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    if (this.renderer) {
      this.renderer.setSize(this.width, this.height, false);
      if (this.controller?.resize) this.controller.resize(this.width, this.height);
      else if (this.controller?.camera?.isPerspectiveCamera) {
        this.controller.camera.aspect = this.width / this.height;
        this.controller.camera.updateProjectionMatrix();
      }
      this.renderOnce();
    }
  }

  async start() {
    this.starting = true;
    try {
      enforceLimit(this);
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      const small = window.innerWidth < 760;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : this.dprCap));
      this.renderer = renderer;
      this.labelLayer = document.createElement("div");
      this.labelLayer.className = "stage__labels";
      Object.assign(this.labelLayer.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
      this.labels = new Labels(this.labelLayer);
      this.element.prepend(canvas);
      this.element.appendChild(this.labelLayer);
      this.canvas = canvas;
      const rect = this.element.getBoundingClientRect();
      this.width = Math.max(1, Math.round(rect.width));
      this.height = Math.max(1, Math.round(rect.height));
      renderer.setSize(this.width, this.height, false);
      this.controller = await this.factory(this);
      if (this.controller.camera?.isPerspectiveCamera && !this.controller.resize) {
        this.controller.camera.aspect = this.width / this.height;
        this.controller.camera.updateProjectionMatrix();
      }
      this.controller.resize?.(this.width, this.height);
      renderer.compile(this.controller.scene, this.controller.camera);
      this.live = true;
      this.element.dataset.state = "live";
      this.lastSeen = performance.now();
      this.renderOnce();
      ensureLoop();
    } catch (error) {
      console.error(error);
      this.element.dataset.state = "nogl";
      this.teardown();
    } finally {
      this.starting = false;
    }
  }

  renderOnce() {
    if (!this.renderer || !this.controller) return;
    this.labels.update(this.controller.camera, this.width, this.height);
    this.renderer.render(this.controller.scene, this.controller.camera);
  }

  frame(dt, time) {
    if (!this.live) return;
    // inertia for drag-to-turn
    if (!this.drag.active && Math.abs(this.drag.velocity) > 1e-5) {
      this.drag.azimuth += this.drag.velocity;
      this.drag.velocity *= Math.pow(0.0025, dt);
    }
    this.controller.update(dt, time);
    this.renderOnce();
  }

  teardown() {
    this.live = false;
    try {
      this.controller?.dispose?.();
      if (this.controller?.scene) disposeTree(this.controller.scene);
    } catch (error) {
      console.warn(error);
    }
    this.labels?.dispose();
    this.labelLayer?.remove();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    }
    this.canvas?.remove();
    this.renderer = null;
    this.controller = null;
    this.canvas = null;
    if (this.element.dataset.state === "live") this.element.dataset.state = "sleeping";
  }
}

function enforceLimit(starting) {
  const live = [...stages].filter((s) => s.live && s !== starting);
  if (live.length < MAX_LIVE) return;
  live
    .filter((s) => !s.visible)
    .sort((a, b) => a.lastSeen - b.lastSeen)
    .slice(0, live.length - MAX_LIVE + 1)
    .forEach((s) => s.teardown());
}

function ensureLoop() {
  if (loopRunning) return;
  loopRunning = true;
  lastTime = performance.now();
  requestAnimationFrame(tick);
}

function tick(now) {
  // rAF timestamps can precede the moment the loop was scheduled, so never let dt go negative
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;
  let anyVisible = false;
  for (const stage of stages) {
    if (stage.visible && stage.live) {
      anyVisible = true;
      stage.lastSeen = now;
      stage.frame(dt, now / 1000);
    }
  }
  if (anyVisible || [...stages].some((s) => s.starting)) {
    requestAnimationFrame(tick);
  } else {
    loopRunning = false;
  }
}

/** Keep figures awake when they come back while the loop is idle. */
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) ensureLoop();
});

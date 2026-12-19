// A custom cursor for fine pointers: a dot that is exactly where the pointer is and a ring
// that follows with a little inertia. It grows over links, shows a contextual word ("Open",
// "View", "Drag") where an element asks for one, and becomes a small aiming reticle over
// parts of the scene that respond to the pointer.
import { gsap } from "gsap";

const INTERACTIVE = "a, button, summary, label, [data-magnetic], [role='button']";

export class Cursor {
  constructor(root) {
    this.root = root;
    this.enabled = !!root && window.matchMedia("(pointer: fine)").matches;
    if (!this.enabled) return;
    this.ring = root.querySelector(".cursor__ring");
    this.dot = root.querySelector(".cursor__dot");
    this.label = root.querySelector("[data-cursor-label]");
    this.x = innerWidth / 2;
    this.y = innerHeight / 2;
    this.rx = this.x;
    this.ry = this.y;
    this.aim = false;
    this.overUi = false;
    document.body.classList.add("has-cursor");

    window.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      this.x = event.clientX;
      this.y = event.clientY;
      this.root.classList.remove("is-hidden");
    }, { passive: true });
    window.addEventListener("pointerdown", () => this.root.classList.add("is-down"));
    window.addEventListener("pointerup", () => this.root.classList.remove("is-down"));
    document.addEventListener("pointerleave", () => this.root.classList.add("is-hidden"));
    document.documentElement.addEventListener("mouseleave", () => this.root.classList.add("is-hidden"));
    document.addEventListener("mouseover", (event) => this.context(event.target));
    gsap.ticker.add(() => this.frame());
  }

  context(target) {
    if (!(target instanceof Element)) return;
    const labelled = target.closest("[data-cursor]");
    const interactive = target.closest(INTERACTIVE);
    const text = labelled?.getAttribute("data-cursor") || "";
    this.overUi = !!(labelled || interactive || target.closest(".panel, .card, .milestone, .skillset, .ledger, .contact, .hud, .console"));
    this.root.classList.toggle("has-label", !!text);
    this.root.classList.toggle("is-active", !!interactive && !text);
    if (this.label) this.label.textContent = text;
    this.applyAim();
  }

  /** Called by the scene while the pointer is over something it reacts to. */
  setAim(on) {
    this.aim = on;
    this.applyAim();
  }

  applyAim() {
    this.root.classList.toggle("is-aim", this.aim && !this.overUi);
  }

  frame() {
    const k = 0.2;
    this.rx += (this.x - this.rx) * k;
    this.ry += (this.y - this.ry) * k;
    this.dot.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
    this.ring.style.transform = `translate3d(${this.rx.toFixed(2)}px, ${this.ry.toFixed(2)}px, 0)`;
    this.label.style.transform = `translate3d(${this.rx.toFixed(2)}px, ${this.ry.toFixed(2)}px, 0) translate(-50%, -50%)`;
  }
}

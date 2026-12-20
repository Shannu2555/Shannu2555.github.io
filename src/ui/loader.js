// The opening: a short identity reveal that never waits for the 3D world, nor for this script.
// From the first paint the mark's ring is drawn in CSS and travels in toward the cross; when this
// script arrives in time it lets the ring settle where it stopped and lifts the screen (about a
// second after navigation; any click or key skips ahead). If it arrives late, the screen has
// already lifted by itself (styles.css) and the reveal steps aside. What is still loading (the
// world, its first models) keeps loading behind the content and reports itself in a small live
// status in the opening chapter.
import { gsap } from "gsap";

const DRAWN_AT_MS = 950; // the CSS drawing of the mark ends about here
const MAX_FONT_WAIT_MS = 1600; // measured from navigation
const TAKE_OVER_BEFORE_MS = 1350; // after this the CSS lift (at 1.6 s) may already be under way
const CSS_LIFT_DONE_MS = 2600;

export class Loader {
  constructor(root, { reduced = false, status = null } = {}) {
    this.root = root;
    this.reduced = reduced;
    this.mark = root?.querySelector("[data-loader-mark]");
    this.status = status;
    this.tasks = [];
    this.shown = 0;
    this.target = 0;
    this.finished = false;
    this.late = performance.now() > TAKE_OVER_BEFORE_MS;
    if (!this.late) document.body.classList.add("has-entry");
    this.tick = this.tick.bind(this);
    gsap.ticker.add(this.tick);
  }

  /** Register a promise that counts toward the live status. */
  track(label, promise, weight = 1) {
    const task = { label, weight, done: false };
    this.tasks.push(task);
    this.recompute();
    Promise.resolve(promise)
      .catch(() => {})
      .finally(() => {
        task.done = true;
        this.recompute();
      });
    return promise;
  }

  recompute() {
    const total = this.tasks.reduce((sum, task) => sum + task.weight, 0);
    const done = this.tasks.reduce((sum, task) => sum + (task.done ? task.weight : 0), 0);
    this.target = total ? done / total : 1;
    this.pending = this.tasks.find((task) => !task.done);
  }

  tick() {
    this.shown += (this.target - this.shown) * 0.12;
    if (Math.abs(this.target - this.shown) < 0.002) this.shown = this.target;
    if (!this.status) return;
    if (this.pending) {
      const text = `${this.pending.label} · ${Math.round(this.shown * 100)} %`;
      if (this.status.textContent !== text) this.status.textContent = text;
    } else if (!this.finished) {
      this.finished = true;
      this.status.textContent = "Workcell ready";
      this.status.classList.add("is-done");
      gsap.ticker.remove(this.tick);
    }
  }

  /**
   * The reveal: waits for the fonts (briefly), runs `beforeLift(late)` while the page is still
   * covered (the reveals hide what they will animate), lets the ring settle and lifts the screen.
   * Resolves as the page shows. When this script came late, the screen is already lifting by itself:
   * `beforeLift(true)` runs at once and nothing on screen is hidden again.
   */
  async reveal(fontsReady, beforeLift = () => {}) {
    const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
    if (this.late) {
      document.body.classList.remove("is-loading");
      beforeLift(true);
      setTimeout(() => this.root?.remove(), CSS_LIFT_DONE_MS - performance.now());
      return;
    }
    let skip = null;
    const skipped = new Promise((resolve) => {
      skip = resolve;
    });
    const onSkip = () => skip();
    window.addEventListener("pointerdown", onSkip, { once: true });
    window.addEventListener("keydown", onSkip, { once: true });
    const fonts = Promise.resolve(fontsReady).catch(() => {});
    await Promise.race([Promise.all([fonts, timeout(DRAWN_AT_MS - performance.now())]), timeout(MAX_FONT_WAIT_MS - performance.now()), skipped]);
    window.removeEventListener("pointerdown", onSkip);
    window.removeEventListener("keydown", onSkip);
    this.mark?.classList.add("is-drawn");
    beforeLift(false);
    document.body.classList.remove("is-loading");
    if (!this.root) return;
    if (this.reduced) {
      await gsap.to(this.root, { opacity: 0, duration: 0.2 });
      this.root.remove();
      return;
    }
    // the ring settles where it stopped, then the screen lifts with a curved edge
    this.mark?.classList.add("is-settled");
    await Promise.race([timeout(180), skipped]);
    const frame = this.root.querySelector(".loader__frame");
    gsap
      .timeline({ onComplete: () => this.root.remove() })
      .to(frame, { y: -30, opacity: 0, duration: 0.4, ease: "power3.in" })
      .to(this.root, { clipPath: "ellipse(160% 0% at 50% 0%)", duration: 0.9, ease: "expo.inOut" }, "-=0.2");
    // the page is revealed as the screen starts to lift, not after it has gone
    await timeout(260);
  }
}

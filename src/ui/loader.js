// The opening screen: a vermilion line that grows with real loading progress (fonts, the
// environment light, the first models), and the mark whose ring is drawn by the same progress as
// it travels in toward the cross, settles where it stopped, then lifts away with a curved edge.
import { gsap } from "gsap";

export class Loader {
  constructor(root, { reduced = false } = {}) {
    this.root = root;
    this.reduced = reduced;
    this.line = root?.querySelector("[data-loader-line]");
    this.spot = root?.querySelector("[data-loader-spot]");
    this.pct = root?.querySelector("[data-loader-pct]");
    this.label = root?.querySelector("[data-loader-task]");
    this.mark = root?.querySelector("[data-loader-mark]");
    this.tasks = [];
    this.shown = 0;
    this.target = 0;
    this.startedAt = performance.now();
    this.tick = this.tick.bind(this);
    gsap.ticker.add(this.tick);
  }

  /** Register a promise that counts toward the progress line. */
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
    const pending = this.tasks.find((task) => !task.done);
    if (this.label) this.label.textContent = pending ? pending.label : "Ready";
  }

  tick() {
    // ease toward the real progress, but never stall visibly
    const elapsed = (performance.now() - this.startedAt) / 1000;
    const floor = Math.min(0.92, elapsed * 0.08) * (this.target < 1 ? 1 : 0);
    const goal = Math.max(this.target, Math.min(floor, this.target + 0.25));
    this.shown += (goal - this.shown) * 0.14;
    if (Math.abs(goal - this.shown) < 0.001) this.shown = goal;
    const p = Math.min(1, this.shown);
    if (this.line) this.line.style.transform = `scaleX(${p.toFixed(4)})`;
    if (this.spot) this.spot.style.left = `${(p * 100).toFixed(2)}%`;
    if (this.pct) this.pct.textContent = String(Math.round(p * 100));
    if (this.mark) this.mark.style.setProperty("--p", p.toFixed(4));
  }

  async finish() {
    const minimum = this.reduced ? 200 : 1100;
    const wait = Math.max(0, minimum - (performance.now() - this.startedAt));
    await new Promise((resolve) => setTimeout(resolve, wait));
    this.target = 1;
    await new Promise((resolve) => {
      const check = () => (this.shown > 0.995 ? resolve() : requestAnimationFrame(check));
      check();
    });
    gsap.ticker.remove(this.tick);
    if (this.mark) this.mark.style.setProperty("--p", "1");
    document.body.classList.remove("is-loading");
    if (!this.root) return;
    if (this.reduced) {
      await gsap.to(this.root, { opacity: 0, duration: 0.25 });
    } else {
      // the ring settles where it stopped before the screen lifts
      this.mark?.classList.add("is-settled");
      await new Promise((resolve) => setTimeout(resolve, 220));
      const frame = this.root.querySelector(".loader__frame");
      await gsap
        .timeline()
        .to(frame, { y: -40, opacity: 0, duration: 0.6, ease: "power3.in" })
        .to(this.root, { clipPath: "ellipse(160% 0% at 50% 0%)", duration: 1.25, ease: "expo.inOut" }, "-=0.25");
    }
    this.root.remove();
  }
}

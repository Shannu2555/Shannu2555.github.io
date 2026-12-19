// The journey: every [data-cam] step is a camera position in the one continuous scene.
// This module turns the scroll position into "between step i and step i+1, t of the way",
// keeps the heads-up bar and the map overlay in sync, and sends in-page links through the
// smooth scroller so every jump is a camera move rather than a cut.

const DUSK = new Set(["record", "contact"]);

export class Journey {
  constructor({ lenis, reduced = false }) {
    this.lenis = lenis;
    this.reduced = reduced;
    this.steps = [...document.querySelectorAll("[data-cam]")].map((el) => ({
      el,
      id: el.getAttribute("data-cam"),
      chapter: el.closest("[data-chapter]"),
      anchor: 0,
    }));
    this.chapters = [...document.querySelectorAll("[data-chapter]")];
    this.hudIndex = document.querySelector("[data-hud-index]");
    this.hudTitle = document.querySelector("[data-hud-title]");
    this.hudProgress = document.querySelector("[data-hud-progress]");
    this.veil = document.querySelector("[data-veil]");
    this.listeners = new Set();
    this.currentChapter = null;
    this.state = { from: 0, to: 0, t: 0, progress: 0, scroll: 0 };
    this.measure();
    this.buildAtlas();
    this.bindLinks();
    window.addEventListener("resize", () => this.measure());
    new ResizeObserver(() => this.measure()).observe(document.querySelector("[data-journey]"));
  }

  measure() {
    const viewport = window.innerHeight;
    const max = Math.max(1, document.documentElement.scrollHeight - viewport);
    this.maxScroll = max;
    for (const step of this.steps) {
      const rect = step.el.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      // a step is "arrived" when its middle reaches the middle of the screen
      step.anchor = Math.min(max, Math.max(0, top + rect.height / 2 - viewport / 2));
      // a panel taller than the screen arrives with its top in view instead
      const panel = step.el.querySelector(".panel");
      if (panel) {
        const p = panel.getBoundingClientRect();
        if (p.height > viewport - 130) step.anchor = Math.min(max, Math.max(0, p.top + window.scrollY - 92));
      }
    }
    if (this.steps.length) this.steps[0].anchor = 0;
    this.update(window.scrollY);
  }

  onChange(callback) {
    this.listeners.add(callback);
    callback(this.state);
  }

  update(scroll) {
    const steps = this.steps;
    let i = 0;
    while (i < steps.length - 2 && scroll >= steps[i + 1].anchor) i++;
    const a = steps[i];
    const b = steps[Math.min(steps.length - 1, i + 1)];
    const span = Math.max(1, b.anchor - a.anchor);
    const t = Math.min(1, Math.max(0, (scroll - a.anchor) / span));
    const progress = Math.min(1, Math.max(0, scroll / this.maxScroll));
    this.state = { from: i, to: steps.indexOf(b), t, progress, scroll, steps };
    if (this.hudProgress) this.hudProgress.style.transform = `scaleX(${progress.toFixed(4)})`;

    const nearest = t < 0.5 ? a : b;
    const chapter = nearest.chapter;
    if (chapter !== this.currentChapter) {
      this.currentChapter = chapter;
      const index = this.chapters.indexOf(chapter);
      if (this.hudIndex) this.hudIndex.textContent = String(index).padStart(2, "0");
      if (this.hudTitle) this.hudTitle.textContent = chapter?.getAttribute("data-title") || "";
      const key = chapter?.getAttribute("data-chapter");
      document.body.dataset.theme = DUSK.has(key) ? "dusk" : "day";
      document.body.dataset.chapter = key || "";
      this.atlasLinks?.forEach((link) => link.setAttribute("aria-current", String(link.dataset.target === chapter?.id)));
    }
    for (const callback of this.listeners) callback(this.state);
  }

  scrollTo(target, { immediate = false } = {}) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return;
    let y = 0;
    if (el.id !== "top") {
      const step = el.matches("[data-cam]") ? el : el.querySelector("[data-cam]") || el.closest("[data-cam]");
      const record = this.steps.find((s) => s.el === step);
      y = record ? record.anchor : el.getBoundingClientRect().top + window.scrollY - 80;
    }
    const distance = Math.abs(y - window.scrollY);
    const duration = this.reduced || immediate ? 0 : Math.min(3.2, 1.1 + distance / 4200);
    if (this.lenis) this.lenis.scrollTo(y, { duration, immediate: this.reduced || immediate, easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) });
    else window.scrollTo({ top: y, behavior: this.reduced ? "auto" : "smooth" });
  }

  bindLinks() {
    document.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      const hash = link.getAttribute("href");
      if (hash.length < 2) return;
      const target = document.querySelector(hash);
      if (!target) return;
      event.preventDefault();
      this.closeAtlas();
      this.scrollTo(target);
      const focusTarget = target.matches("section, article, aside") ? target : target.closest("section, article");
      if (focusTarget) {
        focusTarget.setAttribute("tabindex", "-1");
        focusTarget.focus({ preventScroll: true });
      }
      history.replaceState(null, "", hash);
    });
  }

  buildAtlas() {
    this.atlas = document.querySelector("[data-atlas]");
    const list = document.querySelector("[data-atlas-list]");
    const open = document.querySelector("[data-atlas-open]");
    const close = document.querySelector("[data-atlas-close]");
    if (!this.atlas || !list) return;
    const places = {
      hero: "Arrival · industrial arm",
      profile: "The arm, pulled apart",
      sign: "Laboratory desk · myCobot 280 Pi",
      studies: "Warehouse, tracks and twin",
      now: "Supermarket aisle",
      builds: "Light boxes",
      experience: "Along the line",
      skills: "Above everything",
      record: "Dusk",
      contact: "End of the line",
    };
    list.innerHTML = this.chapters
      .map((chapter, n) => {
        const key = chapter.getAttribute("data-chapter");
        return `<li><a href="#${chapter.id}" data-target="${chapter.id}"><span class="atlas__no">${String(n).padStart(2, "0")}</span><span class="atlas__name">${chapter.getAttribute("data-title")}</span><span class="atlas__where">${places[key] || ""}</span></a></li>`;
      })
      .join("");
    this.atlasLinks = [...list.querySelectorAll("a")];
    open?.addEventListener("click", () => (this.atlas.hidden ? this.openAtlas() : this.closeAtlas()));
    close?.addEventListener("click", () => this.closeAtlas());
    this.atlas.addEventListener("click", (event) => {
      if (event.target === this.atlas) this.closeAtlas();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.atlas.hidden) this.closeAtlas();
    });
    this.openButton = open;
  }

  openAtlas() {
    if (!this.atlas) return;
    this.atlas.hidden = false;
    this.lenis?.stop();
    requestAnimationFrame(() => this.atlas.classList.add("is-open"));
    this.openButton?.setAttribute("aria-expanded", "true");
    (this.atlasLinks?.find((a) => a.getAttribute("aria-current") === "true") || this.atlasLinks?.[0])?.focus();
  }

  closeAtlas() {
    if (!this.atlas || this.atlas.hidden) return;
    this.atlas.classList.remove("is-open");
    this.lenis?.start();
    this.openButton?.setAttribute("aria-expanded", "false");
    setTimeout(() => {
      this.atlas.hidden = true;
    }, this.reduced ? 0 : 420);
  }

  setVeil(value) {
    if (this.veil) this.veil.style.setProperty("--veil", value.toFixed(3));
  }
}

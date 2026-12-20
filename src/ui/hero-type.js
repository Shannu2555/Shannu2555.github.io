// Interactive type for the name in the opening frame: letters near the pointer gain weight and
// draw in their width, like metal pulled toward a magnet, and relax when the pointer leaves.
// Archivo's weight and width axes move together, so the line keeps its length and never reflows.
// Fine pointers only; skipped for reduced motion.

export function setupHeroType({ reduced = false } = {}) {
  if (reduced || !window.matchMedia("(pointer: fine)").matches) return;
  const name = document.querySelector(".hero__name");
  if (!name) return;

  const start = () => {
    name.setAttribute("aria-label", name.textContent.replace(/\s+/g, " ").trim());
    const chars = [];
    name.querySelectorAll(".hero__line").forEach((line) => {
      const base = parseFloat(getComputedStyle(line).fontWeight) || 300;
      const text = line.textContent;
      line.textContent = "";
      line.setAttribute("aria-hidden", "true");
      for (const letter of text) {
        const span = document.createElement("span");
        span.className = "hero__char";
        span.textContent = letter;
        line.appendChild(span);
        chars.push({ el: span, base, x: 0, y: 0, f: 0, applied: -1 });
      }
    });
    name.classList.add("is-live");

    const locate = () => {
      for (const c of chars) {
        const r = c.el.getBoundingClientRect();
        c.x = r.left + r.width / 2 + window.scrollX;
        c.y = r.top + r.height / 2 + window.scrollY;
      }
    };
    locate();
    window.addEventListener("resize", locate);

    const pointer = { x: -9999, y: -9999, active: false };
    let raf = 0;
    let settling = 0;
    const tick = () => {
      raf = 0;
      const radius = Math.max(140, window.innerWidth * 0.12);
      // read the page position once: reading it between the letters' style writes forced a layout per letter
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      let moving = false;
      for (const c of chars) {
        const dx = pointer.x - (c.x - scrollX);
        const dy = pointer.y - (c.y - scrollY);
        const d = Math.hypot(dx, dy * 1.3);
        const target = pointer.active ? Math.max(0, 1 - d / radius) : 0;
        const eased = target * target * (3 - 2 * target);
        c.f += (eased - c.f) * 0.18;
        if (Math.abs(eased - c.f) > 0.002) moving = true;
        if (Math.abs(c.f - c.applied) > 0.004) {
          c.applied = c.f;
          const weight = c.base + (860 - c.base) * c.f;
          const width = 125 - 37 * c.f;
          c.el.style.fontVariationSettings = `"wght" ${weight.toFixed(0)}, "wdth" ${width.toFixed(1)}`;
        }
      }
      if (moving || settling-- > 0) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      settling = 30;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse") return;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.active = window.scrollY < window.innerHeight * 0.9;
        wake();
      },
      { passive: true },
    );
    document.addEventListener("pointerleave", () => {
      pointer.active = false;
      wake();
    });
    window.addEventListener(
      "scroll",
      () => {
        if (pointer.active && window.scrollY > window.innerHeight * 0.9) {
          pointer.active = false;
          wake();
        }
      },
      { passive: true },
    );
  };

  // wait for the opening reveal to hand the name back as plain text
  if (name.classList.contains("is-revealed")) start();
  else {
    const watch = new MutationObserver(() => {
      if (name.classList.contains("is-revealed")) {
        watch.disconnect();
        requestAnimationFrame(start);
      }
    });
    watch.observe(name, { attributes: true, attributeFilter: ["class"] });
  }
}

// Reveals. Each kind of content has its own entrance so the page never repeats one fade-up:
// headlines rise line by line out of a mask; glass panels are wiped open from the side they
// sit on, with a signal-coloured edge running ahead of the wipe; rows in the index, the
// experience list and the record draw their rule first and then lift their text; photographs
// open like a shutter; diagrams draw their own strokes; measured numbers count to their value.
// Text is split only for the animation and restored to plain text afterwards.
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText);

function prepare(el) {
  const type = el.getAttribute("data-split") || "lines";
  const split = SplitText.create(el, {
    type: type === "chars" ? "lines,chars" : type === "words" ? "lines,words" : "lines",
    mask: "lines",
    linesClass: "split-line",
    charsClass: "split-char",
    wordsClass: "split-word",
    aria: "auto",
  });
  const parts = type === "chars" ? split.chars : type === "words" ? split.words : split.lines;
  gsap.set(parts, { yPercent: 118, rotate: type === "chars" ? 6 : 0 });
  return { split, parts, type };
}

function play(el, prepared, delay = 0) {
  const { split, parts, type } = prepared;
  const stagger = type === "chars" ? 0.022 : type === "words" ? 0.045 : 0.09;
  return gsap.to(parts, {
    yPercent: 0,
    rotate: 0,
    duration: type === "chars" ? 1.15 : 1.0,
    ease: "expo.out",
    stagger,
    delay,
    onComplete: () => {
      split.revert();
      el.classList.add("is-revealed");
    },
  });
}

/** Count a measured value up (or down) from where its "before" value stood. */
function countUp(el, from, delay = 0) {
  const text = el.firstChild?.nodeType === 3 ? el.firstChild : null;
  const target = parseFloat((text?.textContent || el.textContent).replace(/[^\d.\-]/g, ""));
  if (!Number.isFinite(target) || !text) return;
  const decimals = (text.textContent.split(".")[1] || "").replace(/\D/g, "").length;
  const state = { v: Number.isFinite(from) ? from : 0 };
  const original = text.textContent;
  gsap.to(state, {
    v: target,
    duration: 1.4,
    delay,
    ease: "power3.out",
    onUpdate: () => {
      text.textContent = state.v.toFixed(decimals);
    },
    onComplete: () => {
      text.textContent = original;
    },
  });
}

function drawStrokes(svg, delay = 0) {
  const shapes = [...svg.querySelectorAll("path, rect, line, circle, polyline")];
  shapes.forEach((shape, n) => {
    let length = 300;
    try {
      length = shape.getTotalLength();
    } catch {
      /* some shapes cannot report a length */
    }
    shape.style.strokeDasharray = `${length}`;
    shape.style.strokeDashoffset = `${length}`;
    shape.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 900, delay: delay + n * 70, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" }).finished.then(() => {
      shape.style.strokeDasharray = "";
      shape.style.strokeDashoffset = "";
    });
  });
  const labels = [...svg.querySelectorAll("text")];
  labels.forEach((label, n) => label.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: delay + 300 + n * 40, fill: "backwards" }));
}

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function wipe(el) {
  const side = el.classList.contains("panel--right") ? "right" : el.classList.contains("panel--left") ? "left" : "up";
  el.dataset.wipe = side;
  el.classList.add("is-wiping");
  const from = side === "left" ? "inset(0 100% 0 0 round 16px)" : side === "right" ? "inset(0 0 0 100% round 16px)" : "inset(100% 0 0 0 round 16px)";
  const animation = el.animate(
    [
      { clipPath: from, opacity: 0.4 },
      { clipPath: "inset(0 0 0 0 round 16px)", opacity: 1 },
    ],
    { duration: 1150, easing: "cubic-bezier(0.77, 0, 0.18, 1)" },
  );
  el.style.opacity = "1";
  animation.finished.then(() => el.classList.remove("is-wiping"));
  // the contents follow the wipe a beat later
  const inner = [...el.children].filter((child) => !child.hasAttribute("data-split") && !child.classList.contains("panel__label"));
  inner.forEach((child, n) => child.animate([{ opacity: 0, transform: `translateX(${side === "right" ? 18 : side === "left" ? -18 : 0}px)` }, { opacity: 1, transform: "none" }], { duration: 900, delay: 260 + n * 55, easing: EASE, fill: "backwards" }));
}

function rows(container) {
  const items = [...container.querySelectorAll(":scope > li, :scope > ul > li, :scope > ol > li, :scope > div")];
  items.forEach((item, n) => {
    item.classList.add("is-ruled");
    item.style.setProperty("--rule-delay", `${n * 70}ms`);
    item.animate([{ clipPath: "inset(0 0 100% 0)", transform: "translateY(14px)" }, { clipPath: "inset(0 0 0 0)", transform: "none" }], { duration: 950, delay: 120 + n * 70, easing: EASE, fill: "backwards" });
  });
}

function shutter(el) {
  const images = el.matches("img") ? [el] : [...el.querySelectorAll("img")];
  images.forEach((img, n) => {
    img.animate([{ clipPath: "inset(0 0 100% 0)", transform: "scale(1.22)" }, { clipPath: "inset(0 0 0% 0)", transform: "scale(1)" }], { duration: 1300, delay: n * 120, easing: "cubic-bezier(0.77, 0, 0.18, 1)", fill: "backwards" });
  });
}

/**
 * Prepares every reveal. Returns `intro()` for the opening sequence; everything else plays
 * when it scrolls into view. `late`: the page is already showing (the script arrived after the
 * screen lifted by itself), so nothing that is on screen now is hidden to be revealed again.
 */
export function setupText({ reduced = false, late = false } = {}) {
  const heroBlock = document.querySelector(".chapter--hero");
  if (reduced) {
    return { intro: () => {} };
  }
  const offScreen = (el) => {
    if (!late) return true;
    const rect = el.getBoundingClientRect();
    return rect.top > window.innerHeight || rect.bottom < 0;
  };
  const pick = (selector) => [...document.querySelectorAll(selector)].filter(offScreen);
  const prepared = new Map();
  pick("[data-split]").forEach((el) => prepared.set(el, prepare(el)));
  const fades = pick("[data-reveal]");
  if (fades.length) gsap.set(fades, { opacity: 0, y: 26 });

  const panels = pick(".panel, .contact");
  panels.forEach((panel) => {
    panel.style.opacity = "0";
  });
  const ruled = pick(".roles, .index__group ul, .ledger ul, .podium__list, .abilities, .subsystems, .principles, .status");
  const pictures = pick(".plate__media, .photos, .evidence, .contact__portrait");
  const drawings = pick("[data-draw], [data-handmap]");
  const counters = pick(".numbers dd, .podium__rank[data-count], .result b");
  const heads = pick(".reel__head, .index__head, .record__head");
  heads.forEach((head) => {
    head.style.opacity = "0";
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        if (prepared.has(el)) play(el, prepared.get(el), 0.1);
        else if (el.hasAttribute("data-reveal")) gsap.to(el, { opacity: 1, y: 0, duration: 1.0, ease: "expo.out" });
        else if (panels.includes(el)) wipe(el);
        else if (heads.includes(el)) {
          el.animate([{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { duration: 1000, easing: EASE, fill: "forwards" }).finished.then(() => {
            el.style.opacity = "1";
          });
        } else if (ruled.includes(el)) rows(el);
        else if (pictures.includes(el)) shutter(el);
        else if (drawings.includes(el)) drawStrokes(el, 150);
        else if (counters.includes(el)) {
          const before = parseFloat(el.querySelector("s")?.textContent || "");
          const value = el.matches("dd") ? el.querySelector("b") : el;
          if (value) countUp(value, Number.isFinite(before) ? before : 0, 0.35);
        }
      }
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
  );

  for (const el of [...prepared.keys(), ...fades, ...panels, ...heads, ...ruled, ...pictures, ...drawings, ...counters]) {
    if (heroBlock?.contains(el)) continue;
    observer.observe(el);
  }

  return {
    intro() {
      const heroSplits = [...prepared.keys()].filter((el) => heroBlock?.contains(el));
      heroSplits.forEach((el, n) => play(el, prepared.get(el), 0.15 + n * 0.35));
      const heroFades = fades.filter((el) => heroBlock?.contains(el));
      if (heroFades.length) gsap.to(heroFades, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.12, delay: 0.55 });
    },
  };
}

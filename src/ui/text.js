// Character, word and line reveals. Text is split only for the animation and restored to
// plain text afterwards, so it reflows normally on resize and reads normally to screen readers.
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

/**
 * Prepares every split heading and fade-up element. Returns `intro()` for the opening
 * sequence; everything else plays when it scrolls into view.
 */
export function setupText({ reduced = false } = {}) {
  const heroBlock = document.querySelector(".chapter--hero");
  if (reduced) {
    return { intro: () => {} };
  }
  const prepared = new Map();
  document.querySelectorAll("[data-split]").forEach((el) => prepared.set(el, prepare(el)));
  const fades = [...document.querySelectorAll("[data-reveal]")];
  gsap.set(fades, { opacity: 0, y: 26 });
  const panels = [...document.querySelectorAll(".panel, .card, .milestone, .skillset, .ledger, .contact, .gallery-head, .timeline__head, .skills__head, .record__head")];
  panels.forEach((panel) => {
    panel.style.opacity = "0";
  });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        if (prepared.has(el)) play(el, prepared.get(el), 0.1);
        else if (el.hasAttribute("data-reveal")) gsap.to(el, { opacity: 1, y: 0, duration: 1.0, ease: "expo.out" });
        else {
          // panels rise with the individual `translate` property so pointer tilt (which uses `transform`) is untouched
          const rise = el.animate(
            [
              { opacity: 0, translate: "0 48px" },
              { opacity: 1, translate: "0 0" },
            ],
            { duration: 1100, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
          );
          rise.finished.then(() => {
            el.style.opacity = "1";
            rise.cancel();
          });
        }
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.01 },
  );

  for (const el of [...prepared.keys(), ...fades, ...panels]) {
    if (heroBlock?.contains(el)) continue;
    observer.observe(el);
  }

  return {
    intro() {
      const heroSplits = [...prepared.keys()].filter((el) => heroBlock?.contains(el));
      heroSplits.forEach((el, n) => play(el, prepared.get(el), 0.15 + n * 0.35));
      const heroFades = fades.filter((el) => heroBlock?.contains(el));
      gsap.to(heroFades, { opacity: 1, y: 0, duration: 1.1, ease: "expo.out", stagger: 0.12, delay: 0.55 });
    },
  };
}

// Built by hand: the page scrolls down, the builds travel sideways. The step is pinned while
// a horizontal track of plates slides past, scrubbed by the scroll. Opening a plate flies its
// picture into a full sheet with GSAP Flip; closing flies it back to its place in the track.
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";

gsap.registerPlugin(Flip);

export function setupReel({ journey, lenis, reduced = false }) {
  const step = document.querySelector("[data-reel-step]");
  const track = document.querySelector("[data-reel-track]");
  const count = document.querySelector("[data-reel-count]");
  const bar = document.querySelector("[data-reel-progress]");
  if (!step || !track) return null;
  const plates = [...track.querySelectorAll(".plate")];
  const head = document.querySelector(".reel__head");

  // ---------------------------------------------------------------- pinned horizontal travel
  let distance = 0;
  let progress = 0;
  let active = -1;
  // plate centres and the heading width are read once per layout change, never while scrolling:
  // reading offsetLeft after writing the previous plate's style forced a layout for every plate
  // on every scroll tick
  let centres = [];
  let headWidth = 1;
  let viewportWidth = window.innerWidth;
  const measure = () => {
    viewportWidth = window.innerWidth;
    const last = plates[plates.length - 1];
    const end = last ? last.offsetLeft + last.offsetWidth : track.scrollWidth;
    const pad = Math.max(24, viewportWidth * 0.06);
    centres = plates.map((plate) => plate.offsetLeft + plate.offsetWidth / 2);
    headWidth = Math.max(1, head?.offsetWidth || 1);
    distance = Math.max(0, end + pad - viewportWidth);
    step.style.setProperty("--reel-distance", `${distance}px`);
    step.style.height = `${Math.round(window.innerHeight + distance * 1.05)}px`;
    apply(progress);
  };
  const apply = (p) => {
    progress = p;
    track.style.transform = `translate3d(${(-p * distance).toFixed(1)}px, 0, 0)`;
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
    // the plate nearest a reading point is the one being read; the point slides from the
    // left third to the right so the first and last plates both get their turn
    const middle = p * distance + viewportWidth * (0.3 + 0.5 * p);
    let best = 0;
    let bestDistance = Infinity;
    plates.forEach((plate, n) => {
      const centre = centres[n] ?? 0;
      const d = Math.abs(centre - middle);
      if (d < bestDistance) {
        bestDistance = d;
        best = n;
      }
      // depth: plates lean in as they cross the middle of the screen
      const offset = (centre - (p * distance + viewportWidth * 0.55)) / viewportWidth;
      plate.style.setProperty("--lean", Math.max(-1, Math.min(1, offset)).toFixed(3));
    });
    if (best !== active) {
      active = best;
      plates.forEach((plate, n) => plate.classList.toggle("is-current", n === best));
      if (count) count.textContent = String(best + 1).padStart(2, "0");
    }
    if (head) head.style.setProperty("--away", Math.min(1, (p * distance) / headWidth).toFixed(3));
  };
  journey.onChange((state) => {
    const p = state.holds?.builds;
    if (typeof p === "number" && Math.abs(p - progress) > 0.0001) apply(p);
  });
  measure();
  window.addEventListener("resize", measure);
  plates.forEach((plate) => plate.querySelectorAll("img").forEach((img) => img.addEventListener("load", measure, { once: true })));
  document.fonts?.ready.then(measure);

  // keyboard focus on a plate that is off to the side scrolls the page until it is in view
  track.addEventListener("focusin", (event) => {
    const plate = event.target.closest(".plate");
    if (!plate || !distance) return;
    const record = journey.steps.find((s) => s.el === step && s.hold === "start");
    const end = journey.steps.find((s) => s.el === step && s.hold === "end");
    if (!record || !end) return;
    const target = Math.min(1, Math.max(0, (plate.offsetLeft + plate.offsetWidth / 2 - window.innerWidth * 0.55) / distance));
    const y = record.anchor + target * (end.anchor - record.anchor);
    if (lenis) lenis.scrollTo(y, { immediate: reduced, duration: 0.8 });
    else window.scrollTo(0, y);
  });

  // ---------------------------------------------------------------- the sheet
  const sheet = document.querySelector("[data-sheet]");
  const sheetMedia = sheet?.querySelector("[data-sheet-media]");
  const sheetMeta = sheet?.querySelector("[data-sheet-meta]");
  const sheetTitle = sheet?.querySelector("[data-sheet-title]");
  const sheetBody = sheet?.querySelector("[data-sheet-body]");
  const card = sheet?.querySelector(".sheet__card");
  let current = null; // { index, media, placeholder }
  let busy = false;
  const duration = reduced ? 0 : 0.85;

  const fill = (plate) => {
    sheetMeta.textContent = `${plate.querySelector(".plate__no")?.textContent || ""} · ${plate.querySelector(".plate__meta")?.textContent || ""}`;
    sheetTitle.innerHTML = plate.querySelector(".plate__title")?.innerHTML || "";
    sheetBody.innerHTML = plate.querySelector(".plate__more")?.innerHTML || "";
  };

  const takeMedia = (plate) => {
    const media = plate.querySelector(".plate__media:not(.is-ghost)");
    const placeholder = document.createElement("span");
    placeholder.className = `${media.className} is-ghost`;
    placeholder.setAttribute("aria-hidden", "true");
    media.after(placeholder);
    return { media, placeholder };
  };

  const open = (index, { fromSheet = false } = {}) => {
    if (busy || !sheet) return;
    busy = true;
    const plate = plates[index];
    if (!fromSheet) {
      sheet.hidden = false;
      lenis?.stop();
      document.body.classList.add("has-sheet");
      requestAnimationFrame(() => sheet.classList.add("is-open"));
    }
    fill(plate);
    const { media, placeholder } = takeMedia(plate);
    const state = Flip.getState(media);
    sheetMedia.appendChild(media);
    media.classList.add("is-in-sheet");
    current = { index, media, placeholder };
    Flip.from(state, {
      duration,
      ease: "expo.inOut",
      absolute: true,
      zIndex: 60,
      onComplete: () => {
        busy = false;
      },
    });
    const textParts = [sheetMeta, sheetTitle, ...sheetBody.children, sheet.querySelector(".sheet__nav")];
    if (!reduced) gsap.fromTo(textParts, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "expo.out", stagger: 0.06, delay: fromSheet ? 0.15 : 0.35 });
    sheet.querySelector(".sheet__close")?.focus({ preventScroll: true });
  };

  const putBack = (animate = true) => {
    if (!current) return Promise.resolve();
    const { media, placeholder } = current;
    const state = Flip.getState(media);
    media.classList.remove("is-in-sheet");
    placeholder.replaceWith(media);
    current = null;
    if (!animate || reduced) return Promise.resolve();
    return new Promise((resolve) => {
      Flip.from(state, { duration: 0.75, ease: "expo.inOut", absolute: true, zIndex: 60, onComplete: resolve });
    });
  };

  const close = () => {
    if (!current || busy) return;
    busy = true;
    const index = current.index;
    sheet.classList.remove("is-open");
    putBack(true).then(() => {
      sheet.hidden = true;
      document.body.classList.remove("has-sheet");
      lenis?.start();
      busy = false;
      plates[index].querySelector("[data-plate-open]")?.focus({ preventScroll: true });
    });
  };

  const go = (delta) => {
    if (!current || busy) return;
    const next = (current.index + delta + plates.length) % plates.length;
    putBack(false);
    open(next, { fromSheet: true });
  };

  plates.forEach((plate, n) => {
    plate.querySelector("[data-plate-open]")?.addEventListener("click", () => open(n));
  });
  sheet?.querySelectorAll("[data-sheet-close]").forEach((el) => el.addEventListener("click", close));
  sheet?.querySelector("[data-sheet-prev]")?.addEventListener("click", () => go(-1));
  sheet?.querySelector("[data-sheet-next]")?.addEventListener("click", () => go(1));
  document.addEventListener("keydown", (event) => {
    if (!current) return;
    if (event.key === "Escape") close();
    else if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "Tab" && card) {
      // keep focus inside the sheet while it is open
      const focusable = [...card.querySelectorAll("button, a[href]")].filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  return { measure, get progress() {
    return progress;
  } };
}

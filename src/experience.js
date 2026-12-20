// Everything that brings the page to life once React has it on screen: smooth scrolling, the
// scroll journey, reveals, interactions and the three-dimensional world. Runs once.
import { gsap } from "gsap";
import Lenis from "lenis";
import { Loader } from "./ui/loader.js";
import { Cursor } from "./ui/cursor.js";
import { bindMagnetic, bindTilt } from "./ui/interact.js";
import { setupText } from "./ui/text.js";
import { Journey } from "./ui/journey.js";
import { fillPage } from "./ui/content.js";
import { setupReel } from "./ui/reel.js";
import { setupHeroType } from "./ui/hero-type.js";

export function startExperience() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- smooth scrolling
  const lenis = reduced ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, touchMultiplier: 1.4, smoothWheel: true });
  if (lenis) {
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  const loader = new Loader(document.querySelector("[data-loader]"), { reduced, status: document.querySelector("[data-world-status]") });
  const cursor = new Cursor(document.querySelector("[data-cursor]"));
  const journey = new Journey({ lenis, reduced });
  window.__journey = journey;
  // Lenis reports its own position; reading window.scrollY inside its per-frame callback forced a
  // synchronous layout whenever the frame had already written styles
  if (lenis) lenis.on("scroll", (instance) => journey.update(instance.scroll));
  else window.addEventListener("scroll", () => journey.update(window.scrollY), { passive: true });

  fillPage();
  setupReel({ journey, lenis, reduced });
  bindMagnetic(document, { reduced });
  bindTilt(document, { reduced });

  // ---------------------------------------------------------------- fonts, then text animation set-up
  const fontsReady = loader.track("Setting the type", document.fonts.ready, 1);

  // ---------------------------------------------------------------- the scene
  async function startWorld() {
    const { createWorld, webglAvailable } = await import("./world/world.js");
    if (!webglAvailable()) throw new Error("WebGL 2 is not available");
    return createWorld({
      canvas: document.querySelector("[data-world]"),
      journey,
      cursor,
      loader,
      tagLayer: document.querySelector("[data-tags]"),
      reduced,
    });
  }

  const worldTask = loader.track(
    "Building the workcell",
    startWorld().catch((error) => {
      console.warn("Continuing without the three-dimensional scene:", error);
      document.body.classList.add("no-webgl");
      return null;
    }),
    3,
  );

  // The page is entered as soon as the type is set (a short reveal, never the 3D world): the
  // content is already in the prerendered HTML. The world loads behind it, reports its progress in
  // the opening chapter, and fades in when it is ready ("is-ready").
  (async () => {
    window.scrollTo(0, 0);
    let text = null;
    await loader.reveal(fontsReady, (late) => {
      text = setupText({ reduced, late });
      journey.measure();
    });
    document.body.classList.add("is-entered");
    lenis?.start();
    text.intro();
    setupHeroType({ reduced });
    if (location.hash && location.hash.length > 1) {
      const target = document.querySelector(location.hash);
      if (target) setTimeout(() => journey.scrollTo(target), 300);
    }
    await worldTask;
    journey.measure();
    document.body.classList.add("is-ready");
  })();
}

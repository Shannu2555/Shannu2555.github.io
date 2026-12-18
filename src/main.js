import "./styles.css";
import { loadJSON } from "./data.js";

document.documentElement.classList.add("js");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ------------------------------------------------------------------ 3D figures (code-split per scene)
const scenes = {
  hero: () => import("./scenes/hero.js"),
  goals: () => import("./scenes/goals.js"),
  tracking: () => import("./scenes/tracking.js"),
  fusion: () => import("./scenes/fusion.js"),
  vision: () => import("./scenes/vision.js"),
  twin: () => import("./scenes/twin.js"),
  braille: () => import("./scenes/braille.js"),
};

function webglAvailable() {
  try {
    return !!(window.WebGL2RenderingContext && document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

async function startStages() {
  const elements = document.querySelectorAll("[data-scene]");
  if (!webglAvailable()) {
    elements.forEach((el) => {
      el.dataset.state = "nogl";
      const note = document.createElement("p");
      note.className = "stage__fallback";
      note.textContent = "This figure needs WebGL 2, which this browser has turned off. The numbers beside it come from the same recorded data.";
      el.appendChild(note);
    });
    return;
  }
  // three.js arrives in its own chunk so the page's text and controls never wait for it
  const { Stage } = await import("./gl/stage.js");
  elements.forEach((el) => {
    const loader = scenes[el.dataset.scene];
    if (!loader) return;
    new Stage(el, async (stage) => (await loader()).default(stage), { dprCap: el.dataset.scene === "hero" ? 1.75 : 2 });
  });
}

// ------------------------------------------------------------------ hero title
function prepareHero() {
  const hero = document.querySelector(".hero");
  hero.querySelectorAll(".hero__title .line").forEach((line) => {
    const inner = document.createElement("span");
    inner.className = "line__in";
    while (line.firstChild) inner.appendChild(line.firstChild);
    line.appendChild(inner);
  });
  const ready = () => hero.classList.add("is-ready");
  if (reduced) ready();
  else Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))]).then(() => requestAnimationFrame(ready));
}

// ------------------------------------------------------------------ bar: scrolled state, clock, section highlight, menu
function setupBar() {
  const bar = document.querySelector("[data-bar]");
  const onScroll = () => bar.toggleAttribute("data-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const clock = document.querySelector("[data-clock]");
  const format = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
  const tick = () => {
    clock.textContent = format.format(new Date());
    clock.dateTime = new Date().toISOString();
  };
  tick();
  setInterval(tick, 15000);

  const links = new Map([...document.querySelectorAll("[data-nav]")].map((a) => [a.dataset.nav, a]));
  const visible = new Map();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
      let best = null;
      let bestRatio = 0;
      for (const [id, ratio] of visible) {
        if (ratio > bestRatio) {
          best = id;
          bestRatio = ratio;
        }
      }
      links.forEach((a, id) => a.setAttribute("aria-current", String(id === best)));
    },
    { threshold: [0, 0.1, 0.25, 0.5], rootMargin: "-30% 0px -50% 0px" },
  );
  links.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });

  const menu = document.querySelector("[data-menu]");
  const nav = document.querySelector(".bar__nav");
  if (menu && nav) {
    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      menu.setAttribute("aria-expanded", String(open));
      nav.toggleAttribute("data-open", open);
    });
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        menu.setAttribute("aria-expanded", "false");
        nav.removeAttribute("data-open");
      }
    });
  }
}

// ------------------------------------------------------------------ reveal on scroll
function setupReveal() {
  const selectors = [
    ".method__list li", ".section-head__title", ".section-head__lede", ".study__head", ".study__text > *", ".study__figure",
    ".study__notes > *", ".feature__text > *", ".build", ".entry", ".now__intro > *", ".status li", ".gaz", ".index__facts > div",
    ".contact__title", ".contact__mail", ".contact__links", ".also > *",
  ];
  const targets = document.querySelectorAll(selectors.join(","));
  targets.forEach((el) => el.setAttribute("data-reveal", ""));
  if (reduced) {
    targets.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        const siblings = [...el.parentElement.children].filter((c) => c.hasAttribute("data-reveal"));
        el.style.transitionDelay = `${Math.min(5, siblings.indexOf(el)) * 70}ms`;
        el.classList.add("is-in");
        observer.unobserve(el);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  targets.forEach((el) => observer.observe(el));
}

// ------------------------------------------------------------------ prints develop on tap (touch screens)
function setupPrints() {
  document.querySelectorAll(".print:not(.print--diagram)").forEach((print) => {
    print.setAttribute("role", "button");
    print.setAttribute("aria-label", "Develop this print in colour");
    print.setAttribute("aria-pressed", "false");
    const toggle = () => {
      const on = !print.hasAttribute("data-developed");
      print.toggleAttribute("data-developed", on);
      print.setAttribute("aria-pressed", String(on));
    };
    print.addEventListener("click", toggle);
    print.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle();
      }
    });
  });
}

// ------------------------------------------------------------------ data-driven text: parameter diff and completion matrix
async function fillParams() {
  const list = document.querySelector("[data-param-diff]");
  if (!list) return;
  const data = await loadJSON("warehouse.json");
  list.innerHTML = data.params
    .map((p) => `<li><span class="diff__name">${p.key}</span><span class="vals"><s>${p.was}</s> → <b>${p.now}</b></span><span class="why">${p.why}</span></li>`)
    .join("");
}

async function fillMatrix() {
  const matrix = document.querySelector("[data-matrix]");
  if (!matrix) return;
  const data = await loadJSON("vision.json");
  const controllers = [
    ["centroid_pid", "Centroid baseline"],
    ["pid", "Look-ahead control"],
    ["pure_pursuit", "Pure pursuit"],
    ["stanley_ff", "Stanley with feedforward"],
  ];
  for (const [key, name] of controllers) {
    const row = document.createElement("p");
    row.className = "matrix__row";
    const cells = ["clean", "hard"].map((light) => {
      const runs = data.runs.filter((r) => r.ctrl === key && r.light === light);
      const done = runs.filter((r) => r.done).length;
      const ticks = runs
        .map((r) => (r.done ? 1 : 0))
        .sort((a, b) => b - a)
        .map((d, i) => `<i class="${d ? "" : "miss"}" style="--i:${i}"></i>`)
        .join("");
      return `<span class="ticks ${light === "hard" ? "ticks--hard" : ""}" aria-label="${done} of ${runs.length} laps completed in ${light === "hard" ? "difficult" : "clean"} light">${ticks}<b>${done}/${runs.length}</b></span>`;
    });
    row.innerHTML = `<span>${name}</span>${cells.join("")}`;
    matrix.appendChild(row);
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      matrix.classList.add("is-in");
      observer.disconnect();
    }
  }, { threshold: 0.3 });
  observer.observe(matrix);
}

prepareHero();
setupBar();
setupReveal();
setupPrints();
fillParams().catch(console.error);
fillMatrix().catch(console.error);
startStages().catch(console.error);

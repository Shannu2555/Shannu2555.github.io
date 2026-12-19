import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:4173/?dpr=1", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.evaluate(() => {
  const j = window.__journey; j.measure();
  const s = j.steps.find((x) => x.id === "odyssey" && x.hold === "start");
  const e = j.steps.find((x) => x.id === "odyssey" && x.hold === "end");
  window.scrollTo(0, s.anchor + 0.8 * (e.anchor - s.anchor));
});
await page.waitForTimeout(3500);
const report = await page.evaluate(() => {
  const b = document.querySelector("[data-rover-drive]");
  const c = document.querySelector("[data-rover-casing]");
  const out = {};
  for (const [name, el] of [["drive", b], ["casing", c]]) {
    const r = el.getBoundingClientRect();
    const hits = [];
    for (const [fx, fy] of [[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]]) {
      const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      hits.push(t === el || el.contains(t) ? "self" : (t?.className || t?.tagName));
    }
    out[name] = { hits, transform: getComputedStyle(el).transform, anims: el.getAnimations().length };
  }
  const actions = b.parentElement;
  const panel = b.closest(".panel");
  out.actions = { transform: getComputedStyle(actions).transform, anims: actions.getAnimations().length, style: actions.getAttribute("style") };
  out.panel = { transform: getComputedStyle(panel).transform, anims: panel.getAnimations().map((a) => a.playState), style: panel.getAttribute("style"), cls: panel.className };
  return out;
});
console.log(JSON.stringify(report, null, 1));
await browser.close();

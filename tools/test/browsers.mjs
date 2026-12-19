// Cross-browser smoke test: Chrome, Firefox and WebKit load the journey, start the scene and
// survive a walk through three chapters without page errors.
// Usage: node tools/test/browsers.mjs [url] [outDir]
import { chromium, firefox, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
const url = process.argv[2] || "http://127.0.0.1:5173/";
const outDir = process.argv[3] || "../browsers";
await mkdir(outDir, { recursive: true });
const engines = [["chrome", () => chromium.launch({ channel: "chrome", headless: true })], ["firefox", () => firefox.launch({ headless: true })], ["webkit", () => webkit.launch({ headless: true })]];
for (const [name, launch] of engines) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const started = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const ready = await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 }).then(() => true, () => false);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const scene = await page.evaluate(() => (window.__world ? "WebGL scene" : document.body.classList.contains("no-webgl") ? "fallback (no WebGL)" : "none"));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${outDir}/${name}-hero.png` });
  for (const cam of ["systems", "sign-sim", "nav", "builds", "odyssey", "vegam", "contact"]) {
    await page.evaluate((id) => {
      const el = document.querySelector(`[data-cam="${id}"]`);
      const r = el.getBoundingClientRect();
      window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2);
    }, cam);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${outDir}/${name}-${cam}.png` });
  }
  console.log(JSON.stringify({ engine: name, ready, seconds, scene, errors: errors.slice(0, 4) }));
  await browser.close();
}

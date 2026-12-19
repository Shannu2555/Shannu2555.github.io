// Development snapshot: loads the page, reports console errors and captures a few journey positions.
// Usage: node tools/test/dev-shot.mjs [url] [outDir] [width] [height] [cams...]
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
const url = process.argv[2] || "http://127.0.0.1:5173/";
const outDir = process.argv[3] || "../dev-shots";
const width = Number(process.argv[4] || 1440);
const height = Number(process.argv[5] || 900);
const cams = process.argv.slice(6);
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()}: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: "domcontentloaded" });
try {
  await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 30000 });
} catch {
  errors.push("never became ready");
}
await page.waitForTimeout(3500);
await page.screenshot({ path: `${outDir}/${width}-hero.png` });
for (const cam of cams) {
  const y = await page.evaluate((id) => {
    const el = document.querySelector(`[data-cam="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
  }, cam);
  if (y === null) continue;
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${outDir}/${width}-${cam}.png` });
}
const stats = await page.evaluate(() => {
  const w = window.__world;
  if (!w) return null;
  return { calls: w.renderer.info.render.calls, triangles: w.renderer.info.render.triangles, geometries: w.renderer.info.memory.geometries, textures: w.renderer.info.memory.textures, dpr: w.renderer.getPixelRatio(), tier: w.quality.tier, stations: w.stations.map((s) => `${s.id}:${s.status}`).join(" ") };
});
console.log(JSON.stringify({ errors: errors.slice(0, 20), stats }, null, 1));
await browser.close();

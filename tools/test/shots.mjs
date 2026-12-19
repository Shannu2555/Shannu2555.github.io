// Screenshots at exact places in the journey, including progress through held steps.
// Usage: node tools/test/shots.mjs <url> <outDir> <width> <height> <mobile 0|1> cam[@progress] ...
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const [url = "http://127.0.0.1:5173/", outDir = "../shots", w = "1440", h = "900", mobile = "0", ...targets] = process.argv.slice(2);
const width = Number(w);
const height = Number(h);
const isMobile = mobile === "1";
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, deviceScaleFactor: isMobile ? 2 : 1 });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()}: ${m.text()}`);
});
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(`${url}${url.includes("?") ? "&" : "?"}dpr=1`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
for (const target of targets) {
  const [cam, progressText] = target.split("@");
  const progress = progressText === undefined ? null : Number(progressText);
  const y = await page.evaluate(
    ({ cam, progress }) => {
      const j = window.__journey;
      j.measure();
      const start = j.steps.find((s) => s.id === cam && (s.hold === "start" || !s.hold));
      if (!start) return null;
      if (start.hold) {
        const end = j.steps.find((s) => s.id === cam && s.hold === "end");
        return start.anchor + (progress ?? 0.5) * (end.anchor - start.anchor);
      }
      return start.anchor;
    },
    { cam, progress },
  );
  if (y === null) {
    console.log(`no step ${cam}`);
    continue;
  }
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(2800);
  const name = `${width}-${cam}${progress === null ? "" : `-${Math.round(progress * 100)}`}.png`;
  await page.screenshot({ path: `${outDir}/${name}` });
}
const stats = await page.evaluate(() => {
  const w = window.__world;
  if (!w) return null;
  return { calls: w.renderer.info.render.calls, triangles: w.renderer.info.render.triangles, dpr: w.renderer.getPixelRatio(), tier: w.quality.tier };
});
console.log(JSON.stringify({ errors: errors.slice(0, 12), stats }));
await browser.close();

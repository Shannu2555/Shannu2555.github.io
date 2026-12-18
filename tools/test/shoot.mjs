// Visual check: opens the site in headless Chrome, scrolls through each section and saves
// screenshots plus any console errors. Usage: node tools/test/shoot.mjs [url] [outDir] [width] [height]
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.argv[2] || "http://localhost:5173/";
const outDir = process.argv[3] || "shots";
const width = Number(process.argv[4] || 1440);
const height = Number(process.argv[5] || 900);
const only = process.argv[6] ? process.argv[6].split(",") : null;
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const logs = [];
page.on("console", (msg) => {
  if (["error", "warning"].includes(msg.type())) logs.push(`[${msg.type()}] ${msg.text()}`);
});
page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));
await page.goto(url, { waitUntil: "networkidle" });
const gl = await page.evaluate(() => {
  const c = document.createElement("canvas");
  const g = c.getContext("webgl2");
  if (!g) return "no webgl2";
  const ext = g.getExtension("WEBGL_debug_renderer_info");
  return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "webgl2";
});
logs.push(`[info] renderer: ${gl}`);

const targets = [
  ["hero", "#top", 9000],
  ["method", "#method", 1200],
  ["s1", "#study-01", 3500],
  ["s1-fig", "#study-01 .study__figure", 2500],
  ["s2", "#study-02 .study__figure", 11000],
  ["s3", "#study-03 .study__figure", 16000],
  ["s4", "#study-04 .study__figure", 3500],
  ["s4-text", "#study-04 .study__text", 1500],
  ["s5", "#study-05 .study__figure", 12000],
  ["builds", "#builds", 1500],
  ["asl", "#build-asl", 5000],
  ["builds-grid", ".builds__grid", 1500],
  ["teams", "#teams", 1500],
  ["vegam", ".entry--photos", 1200],
  ["now", "#now", 1200],
  ["index", "#index", 1200],
  ["contact", "#contact", 1500],
];
for (const [name, selector, wait] of targets) {
  if (only && !only.includes(name)) continue;
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const top = window.scrollY + rect.top - (sel === "#top" ? 0 : Math.max(60, (window.innerHeight - rect.height) / 2));
    window.scrollTo({ top, behavior: "instant" });
  }, selector);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${outDir}/${name}.png` });
}
await writeFile(`${outDir}/console.txt`, logs.join("\n") || "(no console errors)");
console.log(logs.join("\n") || "(no console errors)");
await browser.close();

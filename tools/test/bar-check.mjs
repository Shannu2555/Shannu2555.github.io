import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
const outDir = process.argv[2] || "bar-shots";
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 400 } });
await page.goto("http://localhost:4173/", { waitUntil: "networkidle" });
for (const width of [1000, 1100, 1150, 1200, 1280, 1366, 1380, 1440, 1536, 1920]) {
  await page.setViewportSize({ width, height: 400 });
  await page.waitForTimeout(150);
  const report = await page.evaluate(() => {
    const lines = (el) => {
      if (!el || getComputedStyle(el).display === "none") return 0;
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    };
    const bar = document.querySelector(".bar").getBoundingClientRect();
    const nav = document.querySelector(".bar__nav").getBoundingClientRect();
    const mark = document.querySelector(".bar__mark").getBoundingClientRect();
    const meta = document.querySelector(".bar__meta").getBoundingClientRect();
    return {
      brandLines: lines(document.querySelector(".bar__mark")),
      coordsLines: lines(document.querySelector(".bar__coords")),
      clockLines: lines(document.querySelector(".bar__clock")),
      navOffCentre: Math.round((nav.left + nav.right) / 2 - bar.width / 2),
      overlap: mark.right > nav.left || (meta.width > 0 && nav.right > meta.left),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  console.log(width, JSON.stringify(report));
  await page.screenshot({ path: `${outDir}/bar-${width}.png`, clip: { x: 0, y: 0, width, height: 64 } });
}
await browser.close();

// Collects every piece of text a visitor can see (page text, figure labels, live readouts after
// using the controls) and lists anything that looks like an abbreviation.
// Usage: node tools/test/abbreviations.mjs [url] [outDir]
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.argv[2] || "http://localhost:4173/";
const outDir = process.argv[3] || "abbr";
await mkdir(outDir, { recursive: true });

const pattern = new RegExp(
  [
    String.raw`S\. N\.`, String.raw`\bIST\b`, String.raw`\bFig\.`, String.raw`B\.Tech`, String.raw`Pvt\.`, String.raw`Ltd\.`, String.raw`R&D`,
    String.raw`\bIoT\b`, String.raw`\bAI\b`, String.raw`\bCAD\b`, String.raw`\b[23]D\b`, String.raw`\bROS\b`, String.raw`\bNav2\b`, String.raw`\bAMCL\b`,
    String.raw`\bSLAM\b`, String.raw`\bN?MPC\b`, String.raw`\bEKF\b`, String.raw`\bIMU\b`, String.raw`\bRMS\b`, String.raw`\bPID\b`, String.raw`\bFF\b`,
    String.raw`\bCNC\b`, String.raw`\bDF[MA]\b`, String.raw`GD&T`, String.raw`\bAGV\b`, String.raw`\bDOF\b`, String.raw`\bPWM\b`, String.raw`\bDC-DC\b`,
    String.raw`\bLCD\b`, String.raw`\bURDF\b`, String.raw`\bASL\b`, String.raw`\bNPTEL\b`, String.raw`\bIIT\b`, String.raw`\bABU\b`, String.raw`\bFMAE\b`,
    String.raw`\bFKDC\b`, String.raw`\bRANSAC\b`, String.raw`\bIPOPT\b`, String.raw`\bPDF\b`, String.raw`\bvs\b`, String.raw`\bp95\b`, "μ",
    String.raw`\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b`, String.raw`\d\s?(cm|mm|ms|m/s|m|s|min|rad)\b`, String.raw`° [NE]\b`,
    String.raw`\bTRS\b`, String.raw`\bAMR\b`, String.raw`\bDT-`, String.raw`slam_toolbox`, String.raw` & `, String.raw` \+ `,
    String.raw`\b[A-Z]\.? [A-Z]\b`, String.raw`\b\d+(st|nd|rd|th)\b(?! percentile)`,
  ].join("|"),
  "g",
);
// clipped words, matched in any letter case because many labels are uppercased by the stylesheet
const clipped = /\b(apps?|repos?|labs?|photos?|webcam|lidar|servos?|info|demo|sim|config|stats?|specs?|docs?|approx|etc|e\.g|i\.e)\b/gi;

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: "networkidle" });
const texts = new Set();
const grab = async (label) => {
  const chunk = await page.evaluate(() => {
    const parts = [document.title, document.body.innerText];
    document.querySelectorAll(".tag, [aria-label], img[alt]").forEach((el) => {
      parts.push(el.textContent || "");
      if (el.getAttribute("aria-label")) parts.push(el.getAttribute("aria-label"));
      if (el.getAttribute("alt")) parts.push(el.getAttribute("alt"));
    });
    return parts.join("\n");
  });
  texts.add(`### ${label}\n${chunk}`);
};
const scrollTo = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - 80, behavior: "instant" });
  }, sel);

await page.waitForTimeout(16000);
await grab("hero tour");
for (const sel of ["#study-01 .study__figure", "#study-02 .study__figure", "#study-03 .study__figure", "#study-04 .study__figure", "#study-05 .study__figure", "#build-asl"]) {
  await scrollTo(sel);
  await page.waitForTimeout(3500);
  await grab(sel);
}
await scrollTo("#study-01 .study__figure");
await page.waitForTimeout(1500);
await page.click('[data-control="goals-config"] [data-value="tuned"]');
await page.mouse.move(900, 450);
await page.waitForTimeout(1500);
await grab("goals tuned");
await scrollTo("#study-03 .study__figure");
await page.waitForTimeout(1500);
await page.click('[data-control="fusion-floor"] [data-value="floor"]');
await page.waitForTimeout(2500);
await grab("fusion floor");
await scrollTo("#study-05 .study__figure");
await page.waitForTimeout(1500);
await page.click('[data-control="twin-pairing"] [data-value="order"]');
await page.click('[data-control="twin-case"] [data-value="normal"]');
await page.waitForTimeout(9000);
await grab("twin arrival");
await page.screenshot({ path: `${outDir}/twin.png` });
await scrollTo("#study-04 .study__figure");
await page.waitForTimeout(2500);
await page.screenshot({ path: `${outDir}/vision.png` });
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/top.png` });

const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
await phone.goto(url, { waitUntil: "networkidle" });
await phone.waitForTimeout(1500);
await phone.screenshot({ path: `${outDir}/phone-top.png` });

const all = [...texts].join("\n");
await writeFile(`${outDir}/visible-text.txt`, all);
const found = new Map();
for (const line of all.split("\n")) {
  for (const m of [...line.matchAll(pattern), ...line.matchAll(clipped)]) {
    const key = m[0];
    if (!found.has(key)) found.set(key, line.trim().slice(0, 140));
  }
}
console.log(found.size ? [...found].map(([k, v]) => `${k}  <-  ${v}`).join("\n") : "No abbreviations found in visible text.");
await browser.close();

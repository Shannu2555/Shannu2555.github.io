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
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 40000 }).catch(() => {});
const texts = new Set();
const grab = async (label) => {
  const chunk = await page.evaluate(() => {
    const parts = [document.title, document.body.innerText];
    document.querySelectorAll(".tag, .flag, [aria-label], img[alt], [title]").forEach((el) => {
      parts.push(el.textContent || "");
      for (const name of ["aria-label", "alt", "title"]) if (el.getAttribute(name)) parts.push(el.getAttribute(name));
    });
    document.querySelectorAll("meta[name=description], meta[property^='og:']").forEach((m) => parts.push(m.getAttribute("content") || ""));
    return parts.join("\n");
  });
  texts.add(`### ${label}\n${chunk}`);
};
await page.waitForTimeout(3000);
await grab("arrival");
const cams = await page.$$eval("[data-cam]", (els) => els.map((el) => el.getAttribute("data-cam")));
for (const cam of cams) {
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-cam="${id}"]`);
    const r = el.getBoundingClientRect();
    window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2);
  }, cam);
  await page.waitForTimeout(1600);
  await grab(cam);
}
await page.click("[data-atlas-open]");
await page.waitForTimeout(500);
await grab("map");
const lostPage = await browser.newPage();
await lostPage.goto(new URL("404.html", url).href, { waitUntil: "domcontentloaded" });
await lostPage.waitForTimeout(1200);
texts.add(`### not found\n${await lostPage.evaluate(() => document.title + "\n" + document.body.innerText)}`);
const all = [...texts].join("\n");
await writeFile(`${outDir}/visible-text.txt`, all);
const found = new Map();
for (const line of all.split("\n").filter((l) => !l.startsWith("### "))) {
  for (const m of [...line.matchAll(pattern), ...line.matchAll(clipped)]) {
    const key = m[0];
    if (!found.has(key)) found.set(key, line.trim().slice(0, 140));
  }
}
console.log(found.size ? [...found].map(([k, v]) => `${k}  <-  ${v}`).join("\n") : "No abbreviations found in visible text.");
await browser.close();

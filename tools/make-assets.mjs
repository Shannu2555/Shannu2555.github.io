// Generates the résumé PDF and the social preview image from the running site.
// Usage: node tools/make-assets.mjs [baseUrl]
import { chromium } from "playwright";

const base = process.argv[2] || "http://localhost:4173";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

// résumé: the /resume/ page printed to A4
const resume = await browser.newPage();
await resume.goto(`${base}/resume/`, { waitUntil: "networkidle" });
await resume.evaluate(() => document.fonts.ready);
await resume.pdf({ path: "public/resume.pdf", format: "A4", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" } });
const pages = await resume.evaluate(() => Math.ceil(document.querySelector(".sheet").getBoundingClientRect().height / (297 * 96 / 25.4)));
console.log(`resume.pdf written (sheet ≈ ${pages} A4 page${pages > 1 ? "s" : ""} tall on screen)`);

// social card: the hero at 1200 x 630 during the goal tour
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await card.goto(`${base}/`, { waitUntil: "networkidle" });
await card.waitForFunction(() => /Goal 0[3-9]/.test(document.querySelector("[data-hero-phase]")?.textContent || ""), null, { timeout: 90000 });
await card.waitForTimeout(400);
await card.screenshot({ path: "public/og.png" });
console.log("og.png written");
await browser.close();

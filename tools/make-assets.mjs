// Generates the social preview image (public/og.png) from the running site.
// The résumé is Shanmukh's own PDF, kept as public/Shanmukh_Narayana_Chaganti_Resume.pdf.
// Usage: node tools/make-assets.mjs [baseUrl]
import { chromium } from "playwright";

const base = process.argv[2] || "http://localhost:4173";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

// social card: the hero at 1200 x 630 during the goal tour
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await card.goto(`${base}/`, { waitUntil: "networkidle" });
await card.waitForFunction(() => /Goal 0[3-9]/.test(document.querySelector("[data-hero-phase]")?.textContent || ""), null, { timeout: 90000 });
await card.waitForTimeout(400);
await card.screenshot({ path: "public/og.png" });
console.log("og.png written");
await browser.close();

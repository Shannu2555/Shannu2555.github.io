// Generates the social preview image (public/og.png) from the running site.
// The résumé is Shanmukh's own PDF, kept as public/Shanmukh_Narayana_Chaganti_Resume.pdf.
// Usage: node tools/make-assets.mjs [baseUrl]
import { chromium } from "playwright";

const base = process.argv[2] || "http://localhost:4173";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

// social card: the hero at 1200 x 630 during the goal tour
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await card.goto(`${base}/?dpr=1`, { waitUntil: "domcontentloaded" });
await card.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 90000 });
await card.mouse.move(980, 520);
await card.mouse.move(1010, 540, { steps: 8 });
await card.waitForTimeout(4200);
await card.addStyleTag({ content: ".cursor, .console--hero { display: none !important; }" });
await card.waitForTimeout(200);
await card.screenshot({ path: "public/og.png" });
console.log("og.png written");
await browser.close();

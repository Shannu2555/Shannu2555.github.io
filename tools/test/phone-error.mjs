import { chromium } from "playwright";

const url = process.argv[2] || "http://localhost:5173/";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu"] });
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
phone.on("pageerror", (e) => console.log("PAGEERROR", e.stack || e.message));
await phone.goto(url, { waitUntil: "networkidle" });
await phone.waitForTimeout(1500);
for (const y of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
  await phone.evaluate((f) => window.scrollTo(0, document.body.scrollHeight * f), y);
  await phone.waitForTimeout(1200);
  console.log("scrolled", y);
}
await browser.close();

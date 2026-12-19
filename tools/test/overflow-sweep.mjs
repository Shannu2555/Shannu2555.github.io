// Sweeps many screen widths and lists text that escapes its box (document overflow,
// text wider than its parent, or clipped text). Usage: node tools/test/overflow-sweep.mjs [url]
import { chromium } from "playwright";
const url = process.argv[2] || "http://localhost:4173/";
const widths = [360, 390, 430, 768, 820, 1000, 1100, 1180, 1280, 1366, 1440, 1920];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 40000 }).catch(() => {});
await page.waitForTimeout(4500); // let the opening text animation finish and restore plain text
// reveal everything that animates in on scroll, so measurements reflect final layout
await page.addStyleTag({ content: "*{transition:none!important;animation:none!important}" });
let problems = 0;
for (const width of widths) {
  await page.setViewportSize({ width, height: 900 });
  await page.waitForTimeout(250);
  const found = await page.evaluate(() => {
    const out = [];
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (docOverflow > 0) out.push(`page scrolls sideways by ${docOverflow}px`);
    const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""}`;
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest("svg, canvas, script, style, noscript, .bar__nav:not([data-open])")) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.position === "absolute" || style.position === "fixed") continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width) continue;
      const parent = el.parentElement;
      const pr = parent.getBoundingClientRect();
      const ps = getComputedStyle(parent);
      const innerLeft = pr.left + parseFloat(ps.borderLeftWidth);
      const innerRight = pr.right - parseFloat(ps.borderRightWidth);
      const text = el.textContent.trim().replace(/\s+/g, " ").slice(0, 60);
      if (rect.right > innerRight + 1.5 || rect.left < innerLeft - 1.5) {
        out.push(`${name(el)} sticks out of ${name(parent)} by ${Math.round(Math.max(rect.right - innerRight, innerLeft - rect.left))}px: "${text}"`);
      }
      if (["hidden", "clip"].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
        out.push(`${name(el)} clips its text by ${el.scrollWidth - el.clientWidth}px: "${text}"`);
      }
    }
    return [...new Set(out)];
  });
  problems += found.length;
  console.log(`${width}px: ${found.length ? "\n  " + found.join("\n  ") : "ok"}`);
}
console.log(problems ? `${problems} findings` : "No text escapes its box at any width.");
await browser.close();

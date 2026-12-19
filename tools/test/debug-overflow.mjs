import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto("http://127.0.0.1:5173/?quality=low", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.waitForTimeout(1000);
const out = await page.evaluate(() => {
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== "visible" || s.position === "fixed") return true;
    }
    return false;
  };
  const list = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width && r.right > 391 && !clipped(el) && getComputedStyle(el).position !== "fixed") list.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ").join(".")} right=${Math.round(r.right)} left=${Math.round(r.left)}`);
  }
  return { innerWidth, sw: document.documentElement.scrollWidth, list: list.slice(0, 25) };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();

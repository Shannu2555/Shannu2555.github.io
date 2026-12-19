import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto("http://127.0.0.1:5173/?dpr=1", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const out = { innerWidth, innerHeight, docWidth: document.documentElement.scrollWidth, bodyWidth: document.body.scrollWidth };
  const wide = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth + 1 && getComputedStyle(el).position !== "fixed" && !el.closest(".reel__track") && !el.closest("[hidden]")) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
  }
  out.wide = wide.slice(0, 15);
  const j = window.__journey;
  j.measure();
  const s = j.steps.find((x) => x.id === "vegam" && x.hold === "start");
  const e = j.steps.find((x) => x.id === "vegam" && x.hold === "end");
  window.scrollTo(0, s.anchor + 0.08 * (e.anchor - s.anchor));
  return out;
});
await page.waitForTimeout(1200);
const layout = await page.evaluate(() => {
  const step = document.querySelector('[data-cam="vegam"]');
  const pin = step.querySelector(".hold__pin");
  const panel = step.querySelector(".panel");
  const r = (el) => { const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const reel = document.querySelector(".plate");
  return { scrollY, step: r(step), pin: r(pin), panel: r(panel), panelMax: getComputedStyle(panel).maxHeight, pinH: getComputedStyle(pin).height, plate: r(reel), plateMedia: r(reel.querySelector(".plate__media")) };
});
console.log(JSON.stringify(info, null, 1));
console.log(JSON.stringify(layout, null, 1));
await browser.close();

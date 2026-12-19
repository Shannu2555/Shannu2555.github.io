import { chromium } from "playwright";
const [url, width, height, mobile] = [process.argv[2], Number(process.argv[3] || 1440), Number(process.argv[4] || 900), process.argv[5] === "1"];
const cams = process.argv.slice(6);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
const page = await context.newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.waitForTimeout(2000);
for (const target of cams) {
  const [cam, prog] = target.split("@");
  await page.evaluate(({ cam, prog }) => {
    const j = window.__journey; j.measure();
    const s = j.steps.find((x) => x.id === cam && (x.hold === "start" || !x.hold));
    let y = s.anchor;
    if (s.hold) { const e = j.steps.find((x) => x.id === cam && x.hold === "end"); y = s.anchor + Number(prog ?? 0.5) * (e.anchor - s.anchor); }
    window.scrollTo(0, y);
  }, { cam, prog });
  await page.waitForTimeout(5000);
  const r = await page.evaluate(() => new Promise((resolve) => {
    const times = []; let last = performance.now();
    const tick = (now) => { times.push(now - last); last = now; if (times.length < 70) requestAnimationFrame(tick); else { const w = window.__world; resolve({ ms: times.slice(10).reduce((a, b) => a + b, 0) / 60, calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles, dpr: w.renderer.getPixelRatio(), tier: w.quality.tier }); } };
    requestAnimationFrame(tick);
  }));
  console.log(`${cam}${prog ? "@" + prog : ""}: ${r.ms.toFixed(1)} ms · ${r.calls} calls · ${(r.tris / 1000).toFixed(0)}k tris · dpr ${r.dpr} · ${r.tier}`);
}
await browser.close();

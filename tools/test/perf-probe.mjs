import { chromium } from "playwright";
const targets = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const url of targets) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const measure = () => page.evaluate(() => new Promise((resolve) => {
    const times = [];
    let last = performance.now();
    const tick = (now) => { times.push(now - last); last = now; if (times.length < 90) requestAnimationFrame(tick); else resolve(times.slice(10).reduce((a, b) => a + b, 0) / (times.length - 10)); };
    requestAnimationFrame(tick);
  }));
  const base = await measure();
  const info = await page.evaluate(() => {
    const w = window.__world;
    const visible = w.stations.filter((s) => s.instance?.group?.visible).map((s) => s.id);
    return { calls: w.renderer.info.render.calls, tris: w.renderer.info.render.triangles, dpr: w.renderer.getPixelRatio(), visible };
  });
  // hide stations one at a time to see what costs
  const costs = {};
  for (const id of info.visible) {
    await page.evaluate((id) => { const s = window.__world.stations.find((x) => x.id === id); s._update = s.instance.update; s.instance.update = () => {}; s.instance.group.visible = false; s.instance._hidden = true; const g = s.instance.group; Object.defineProperty(g, "visible", { configurable: true, get: () => false, set: () => {} }); }, id);
    costs[id] = await measure();
    await page.evaluate((id) => { const s = window.__world.stations.find((x) => x.id === id); const g = s.instance.group; delete g.visible; g.visible = true; s.instance.update = s._update; }, id);
  }
  console.log(url, JSON.stringify({ base: base.toFixed(1), ...info, withoutEach: Object.fromEntries(Object.entries(costs).map(([k, v]) => [k, v.toFixed(1)])) }));
  await page.close();
}
await browser.close();

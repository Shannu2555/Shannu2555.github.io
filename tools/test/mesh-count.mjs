import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://127.0.0.1:4173/?dpr=1", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.evaluate(async () => { for (const s of window.__world.stations) await window.__world.ensure(s.id); });
await page.waitForTimeout(1500);
const counts = await page.evaluate(() => window.__world.stations.map((s) => {
  let meshes = 0, casters = 0, tris = 0;
  s.instance?.group?.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) { meshes++; if (o.castShadow) casters++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  return `${s.id}: ${meshes} meshes · ${casters} shadow casters · ${Math.round(tris / 1000)}k tris`;
}));
console.log(counts.join("\n"));
await browser.close();

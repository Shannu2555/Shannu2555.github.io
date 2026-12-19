// Serves the cad folder plus three.js and photographs a GLB from several angles.
// Usage: node shoot.mjs <glb under /cad/> <out-prefix> [views as az:el:zoom[:tx,ty,tz] ...]
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const [file = "/cad/preview.glb", prefix = "preview", ...viewArgs] = process.argv.slice(2);
const roots = { "/three/": "../../node_modules/three/", "/cad/": "./", "/models/": "./" };
const types = { ".js": "text/javascript", ".html": "text/html", ".glb": "model/gltf-binary", ".json": "application/json" };
const server = http.createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const prefixMatch = Object.keys(roots).find((p) => url.startsWith(p));
  const path = url === "/" ? "./view.html" : url === "/pose" ? "./pose.html" : prefixMatch ? join(roots[prefixMatch], url.slice(prefixMatch.length)) : null;
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(4188, r));
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
page.on("pageerror", (e) => console.log("pageerror", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await page.goto(process.env.POSE ? `http://127.0.0.1:4188/pose?file=${encodeURIComponent(file)}&q=${process.env.POSE}${process.env.SOLO ? "&solo=1" : ""}${process.env.PLAIN ? "&plain=1" : ""}` : `http://127.0.0.1:4188/?file=${encodeURIComponent(file)}${process.env.COLORS ? "&colors=" + process.env.COLORS : ""}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
const views = viewArgs.length ? viewArgs : ["0.6:0.25:1", "2.3:0.25:1", "3.9:0.35:1", "5.3:0.1:1"];
let n = 0;
for (const v of views) {
  const [az, el, zoom, target] = v.split(":");
  await page.evaluate(({ az, el, zoom, target }) => (process => 0, window.view(Number(az), Number(el), Number(zoom), target ? (target.includes(",") ? target.split(",").map(Number) : Number(target)) : undefined)), { az, el, zoom, target });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${prefix}-${n++}.png` });
}
await browser.close();
server.close();


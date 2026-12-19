// Runs irb2400.html in headless Chrome (three.js ColladaLoader + GLTFExporter) and writes
// irb2400_raw.glb: one node per URDF link, geometry in that link's frame.
// Usage, from tools/cad/irb2400 with the package's visual meshes in ./meshes:
//   node convert-irb.mjs && node pack-irb.mjs
import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = fileURLToPath(new URL(".", import.meta.url));
const roots = {
  "/three/": join(here, "../../../node_modules/three/"),
  "/meshes/": join(here, "meshes/"),
};
const types = {
  ".js": "text/javascript",
  ".html": "text/html",
  ".dae": "model/vnd.collada+xml",
};

const server = http.createServer(async (request, response) => {
  const url = decodeURIComponent(request.url.split("?")[0]);
  const prefix = Object.keys(roots).find((candidate) => url.startsWith(candidate));
  const path = url === "/" ? join(here, "irb2400.html") : prefix ? join(roots[prefix], url.slice(prefix.length)) : null;
  try {
    const body = await readFile(path);
    response.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((resolve) => server.listen(4189, resolve));

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
page.on("pageerror", (error) => console.log("pageerror", error.message));
await page.goto("http://127.0.0.1:4189/");
await page.waitForFunction(() => window.done === true, null, { timeout: 120000 });
const result = await page.evaluate(() => window.result);
await writeFile(join(here, "irb2400_raw.glb"), Buffer.from(result.bytes));
console.log(JSON.stringify(result.report, null, 1));

await browser.close();
server.close();

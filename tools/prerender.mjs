// Writes the React page's HTML into dist/index.html, so visitors (and search engines) get every
// chapter as plain HTML before any script runs; the browser then hydrates it.
// Runs after `vite build` and `vite build --ssr src/entry-server.jsx` (see the build script).
import { readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const page = join(root, "dist", "index.html");
const serverEntry = join(root, ".ssr-build", "entry-server.js");

const { render } = await import(pathToFileURL(serverEntry).href);
const html = await readFile(page, "utf8");
const marker = "<!--app-html-->";
if (!html.includes(marker)) throw new Error(`prerender: ${marker} not found in dist/index.html`);
const app = render();
if (!app.includes('id="top"')) throw new Error("prerender: the rendered page has no hero chapter");
await writeFile(page, html.replace(marker, app));
await rm(join(root, ".ssr-build"), { recursive: true, force: true });
console.log(`prerendered dist/index.html: ${(app.length / 1024).toFixed(1)} kB of HTML`);

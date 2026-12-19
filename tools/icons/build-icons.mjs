// Writes the site's icons into its HTML, so the page ships static SVG and no icon library:
//  - one hidden sprite (between <!-- icons:sprite --> markers) holding every icon used through
//    <use href="#i-name">: Lucide line icons, the engineering symbols and the technology logos;
//  - inline icons wherever an element <svg data-icon="name"> appears (for icons whose parts
//    animate), filled with that icon's drawing. Running it again rewrites both in place.
// Usage: node tools/icons/build-icons.mjs
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { MARK, SYMBOLS } from "./symbols.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "../..");
const PAGES = ["index.html", "404.html"];
// icons referenced only from scripts (the map overlay builds its list at run time)
const FROM_SCRIPTS = ["reticle", "explode", "braille", "chart-spline", "shopping-cart", "wrench", "users", "map-pin", "file-text", "mail"];

/** The drawing inside an SVG file: no comments, titles or outer element. */
function innerOf(svgText) {
  return svgText
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/\s*\n\s*/g, "")
    .trim();
}

async function loadIcons() {
  const icons = new Map();
  for (const file of await readdir(join(here, "lucide"))) {
    if (!file.endsWith(".svg")) continue;
    const name = file.replace(/\.svg$/, "");
    icons.set(name, { viewBox: "0 0 24 24", body: innerOf(await readFile(join(here, "lucide", file), "utf8")), kind: "line" });
  }
  for (const file of await readdir(join(here, "simple-icons"))) {
    if (!file.endsWith(".svg")) continue;
    const name = file.replace(/\.svg$/, "");
    icons.set(name, { viewBox: "0 0 24 24", body: innerOf(await readFile(join(here, "simple-icons", file), "utf8")), kind: "logo" });
  }
  for (const [name, body] of Object.entries(SYMBOLS)) icons.set(name, { viewBox: "0 0 24 24", body, kind: "line" });
  icons.set("mark", { viewBox: MARK.viewBox, body: MARK.body, kind: "mark" });
  return icons;
}

const icons = await loadIcons();
const SPRITE = /<!-- icons:sprite -->[\s\S]*?<!-- \/icons:sprite -->/;
const INLINE = /<svg\b([^>]*?)\sdata-icon="([a-z0-9-]+)"([^>]*)>[\s\S]*?<\/svg>/g;

for (const page of PAGES) {
  const path = join(root, page);
  let html = await readFile(path, "utf8");
  const missing = new Set();

  // inline icons: fill each placeholder with its drawing
  html = html.replace(INLINE, (whole, before, name, after) => {
    const icon = icons.get(name);
    if (!icon) {
      missing.add(name);
      return whole;
    }
    const attributes = `${before} data-icon="${name}"${after}`.replace(/\s(viewBox|aria-hidden|focusable)="[^"]*"/g, "");
    return `<svg${attributes} viewBox="${icon.viewBox}" aria-hidden="true" focusable="false">${icon.body}</svg>`;
  });

  // the sprite: every icon referenced as #i-name on this page (and by the scripts, on the main page)
  if (SPRITE.test(html)) {
    const used = new Set([...html.matchAll(/href="#i-([a-z0-9-]+)"/g)].map((match) => match[1]));
    if (page === "index.html") FROM_SCRIPTS.forEach((name) => used.add(name));
    const symbols = [...used]
      .sort()
      .map((name) => {
        const icon = icons.get(name);
        if (!icon) {
          missing.add(name);
          return "";
        }
        return `<symbol id="i-${name}" viewBox="${icon.viewBox}">${icon.body}</symbol>`;
      })
      .join("");
    const sprite = `<!-- icons:sprite -->\n  <!-- Line icons: Lucide, ISC licence (/licenses/lucide.txt). Technology logos: Simple Icons, CC0; the marks belong to their owners. -->\n  <svg class="sprite" aria-hidden="true" focusable="false"><defs>${symbols}</defs></svg>\n  <!-- /icons:sprite -->`;
    html = html.replace(SPRITE, sprite);
  }

  await writeFile(path, html);
  console.log(`${page}: ${missing.size ? `missing ${[...missing].join(", ")}` : "ok"}`);
}

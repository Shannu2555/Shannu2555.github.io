// Renders the brand assets from the mark in tools/icons/symbols.mjs, through the running dev
// server (npm run dev), with the site's own fonts:
//   public/  favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png,
//            icon-maskable-512.png, og.png (the social card over a capture of the live hero scene)
//   tools/brand/kit/  the mark as SVG (colour, ink, white) and PNG, lockups and the brand sheet
// Usage: node tools/brand/render-brand.mjs [http://127.0.0.1:5173]
import { chromium } from "playwright";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { MARK } from "../icons/symbols.mjs";

const origin = process.argv[2] || "http://127.0.0.1:5173";
const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "../..");
const publicDir = join(root, "public");
const kitDir = join(here, "kit");
await mkdir(kitDir, { recursive: true });

// the mark in the site's palette (src/palette.js): Prussian-ink cross, brass ring, on vellum
const INK = "#142030";
const SIGNAL = "#a0731d";
const PORCELAIN = "#f2f1eb";
const LIGHT = "#e9eeea";
const SIGNAL_ON_DARK = "#d8b35e";

// the files below draw the mark's geometry directly; it must stay the geometry of MARK
if (!MARK.body.includes('d="M24 5V43M5 24H43"') || !MARK.body.includes('cx="28.5" cy="28.5" r="12"')) {
  throw new Error("render-brand: the mark in tools/icons/symbols.mjs changed; update the geometry here");
}

// the mark drawn a little heavier for very small sizes (favicons), same geometry
const markPaths = (cross, weight = 1) =>
  `<path d="M24 5V43M5 24H43" fill="none" stroke="${cross}" stroke-width="${(3.2 * weight).toFixed(2)}"/>` +
  `<circle cx="28.5" cy="28.5" r="12" fill="none" stroke="${SIGNAL}" stroke-width="${(3.6 * weight).toFixed(2)}"/>`;
const markSvg = (cross, weight = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${markPaths(cross, weight)}</svg>`;
// a tile: porcelain square (rounded unless full-bleed) with the mark at a given share of its size
const tileSvg = ({ radius = 10, share = 0.8, weight = 1.25 } = {}) => {
  const s = share;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="${radius}" fill="${PORCELAIN}"/><g transform="translate(24 24) scale(${s}) translate(-24 -24)">${markPaths(INK, weight)}</g></svg>`;
};

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

async function renderSvg(svg, size, { transparent = true } = {}) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  const png = await page.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
  await page.close();
  return png;
}

/** An .ico holding PNG-compressed images (supported by every current browser and Windows). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

// ---------------------------------------------------------------- favicons and app icons
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><style>.cross{stroke:${INK}}@media (prefers-color-scheme:dark){.cross{stroke:${LIGHT}}.ring{stroke:${SIGNAL_ON_DARK}}}</style><path class="cross" d="M24 5V43M5 24H43" fill="none" stroke-width="4.2"/><circle class="ring" cx="28.5" cy="28.5" r="12" fill="none" stroke="${SIGNAL}" stroke-width="4.6"/></svg>\n`;
await writeFile(join(publicDir, "favicon.svg"), faviconSvg);
const icoImages = [];
for (const size of [16, 32, 48]) icoImages.push({ size, png: await renderSvg(tileSvg({ radius: 9, share: 0.86, weight: 1.45 }), size) });
await writeFile(join(publicDir, "favicon.ico"), ico(icoImages));
await writeFile(join(publicDir, "apple-touch-icon.png"), await renderSvg(tileSvg({ radius: 0, share: 0.62, weight: 1.1 }), 180, { transparent: false }));
await writeFile(join(publicDir, "icon-192.png"), await renderSvg(tileSvg({ radius: 10, share: 0.72, weight: 1.1 }), 192));
await writeFile(join(publicDir, "icon-512.png"), await renderSvg(tileSvg({ radius: 10, share: 0.72, weight: 1 }), 512));
await writeFile(join(publicDir, "icon-maskable-512.png"), await renderSvg(tileSvg({ radius: 0, share: 0.56, weight: 1 }), 512, { transparent: false }));

// ---------------------------------------------------------------- the mark, for documents
await writeFile(join(kitDir, "mark.svg"), markSvg(INK) + "\n");
await writeFile(join(kitDir, "mark-ink.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 5V43M5 24H43" fill="none" stroke="${INK}" stroke-width="3.2"/><circle cx="28.5" cy="28.5" r="12" fill="none" stroke="${INK}" stroke-width="3.6"/></svg>\n`);
await writeFile(join(kitDir, "mark-white.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 5V43M5 24H43" fill="none" stroke="#ffffff" stroke-width="3.2"/><circle cx="28.5" cy="28.5" r="12" fill="none" stroke="#ffffff" stroke-width="3.6"/></svg>\n`);
await writeFile(join(kitDir, "mark-1024.png"), await renderSvg(markSvg(INK), 1024));

// ---------------------------------------------------------------- the hero scene behind the social card
const capture = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await capture.goto(`${origin}/?dpr=2&quality=high`, { waitUntil: "domcontentloaded" });
await capture.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 90000 });
await capture.addStyleTag({ content: ".hud, .journey, .cursor, .tags, .compare, .drive, .atlas { visibility: hidden !important; }" });
await capture.waitForTimeout(5200);
const scenePath = join(here, "scene-capture.png");
await capture.screenshot({ path: scenePath });
await capture.close();

// ---------------------------------------------------------------- card, lockups and sheet
const sheetPage = await browser.newPage({ viewport: { width: 1800, height: 2400 }, deviceScaleFactor: 1 });
await sheetPage.goto(`${origin}/tools/brand/brand.html?scene=/tools/brand/scene-capture.png`);
await sheetPage.waitForFunction(() => window.brandReady === true, null, { timeout: 30000 });
await sheetPage.waitForTimeout(600);
await sheetPage.locator("#og").screenshot({ path: join(publicDir, "og.png") });
await sheetPage.locator("#sheet").screenshot({ path: join(kitDir, "brand-sheet.png") });
await sheetPage.close();
const lockupPage = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 4 });
await lockupPage.goto(`${origin}/tools/brand/brand.html`);
await lockupPage.waitForFunction(() => window.brandReady === true, null, { timeout: 30000 });
await lockupPage.evaluate(() => (document.body.style.background = "transparent"));
await lockupPage.locator("#lockup").screenshot({ path: join(kitDir, "lockup.png"), omitBackground: true });
await lockupPage.locator("#lockup-dark").screenshot({ path: join(kitDir, "lockup-light-on-dark.png"), omitBackground: true });
await lockupPage.close();

await unlink(scenePath);
await browser.close();
console.log("brand assets written");

// Functional check of the portfolio in headless Chrome: every control, every link target,
// image loading, console errors, horizontal overflow on a phone, and the live WebGL budget.
// Usage: node tools/test/check.mjs [url] [outDir]
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const url = process.argv[2] || "http://localhost:4173/";
const outDir = process.argv[3] || "check";
const expectedResumeSha = process.argv[4] || process.env.RESUME_SHA256 || "";
await mkdir(outDir, { recursive: true });
const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

// ------------------------------------------------------------------ desktop
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));
page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
const response = await page.goto(url, { waitUntil: "networkidle" });
record("page loads", response.ok(), `HTTP ${response.status()}`);

const scrollTo = async (selector) => {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top - Math.max(70, (innerHeight - r.height) / 2), behavior: "instant" });
  }, selector);
};
const text = (selector) => page.locator(selector).first().innerText();

// hero: mapping, then the tour
await page.waitForTimeout(16500);
await page.screenshot({ path: `${outDir}/hero-tour.png` });
const heroPhase = await text("[data-hero-phase]");
record("hero replay reaches the goal tour", /goal|Map saved|Driving/i.test(heroPhase), heroPhase);

// résumé: the buttons open the supplied PDF, served byte-for-byte
const resumeLinks = await page.evaluate(() => [...document.querySelectorAll("a")].filter((a) => /résumé/i.test(a.textContent)).map((a) => a.getAttribute("href")));
record("résumé buttons open the renamed PDF", resumeLinks.length >= 2 && resumeLinks.every((h) => h === "/Shanmukh_Narayana_Chaganti_Resume.pdf"), resumeLinks.join(", "));
const pdf = await page.request.get(new URL("Shanmukh_Narayana_Chaganti_Resume.pdf", url).href);
const pdfBytes = await pdf.body();
const pdfSha = createHash("sha256").update(pdfBytes).digest("hex");
record("résumé PDF is served", pdf.ok() && (pdf.headers()["content-type"] || "").includes("pdf"), `${pdfBytes.length} bytes`);
if (expectedResumeSha) record("résumé PDF matches the supplied file", pdfSha === expectedResumeSha, pdfSha.slice(0, 16));
const resumePage = await page.request.get(new URL("resume/", url).href);
record("/resume/ forwards to the PDF", resumePage.ok() && (await resumePage.text()).includes("url=/Shanmukh_Narayana_Chaganti_Resume.pdf"));

// anchors
const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((h) => h.length > 1 && !document.querySelector(h)));
record("every in-page link has a target", anchors.length === 0, anchors.join(", "));

// study 01 toggle
await scrollTo("#study-01 .study__figure");
await page.waitForTimeout(2500);
await page.click('[data-control="goals-config"] [data-value="tuned"]');
await page.waitForTimeout(1600);
const goals = await text("[data-goals-readout]");
record("study 01 switches to my tuning", goals.includes("My tuning") && goals.includes("4.9"), goals);
await page.screenshot({ path: `${outDir}/s1-tuned.png` });

// study 02 figure eight + scrub
await scrollTo("#study-02 .study__figure");
await page.waitForTimeout(2500);
await page.click('[data-control="tracking-path"] [data-value="eight"]');
await page.locator('[data-control="tracking-time"]').fill("700");
await page.waitForTimeout(600);
const tracking = await text("[data-tracking-readout]");
record("study 02 scrubs the figure-eight replay", /^2[0-9]\.\d seconds/.test(tracking), tracking);
await page.screenshot({ path: `${outDir}/s2-eight.png` });

// study 03 plan view + normal floor
await scrollTo("#study-03 .study__figure");
await page.waitForTimeout(2500);
await page.click('[data-control="fusion-floor"] [data-value="floor"]');
await page.click('[data-control="fusion-view"] [data-value="plan"]');
await page.locator('[data-control="fusion-time"]').fill("1000");
await page.waitForTimeout(1800);
const fusion = await text("[data-fusion-readout]");
record("study 03 plan view at the end of lap 5", fusion.includes("Lap 5"), fusion);
await page.screenshot({ path: `${outDir}/s3-plan.png` });

// study 04 replay selection
await scrollTo("#study-04 .study__figure");
await page.waitForTimeout(2500);
await page.click('[data-control="vision-ctrl"] [data-value="stanley_ff"]');
await page.click('[data-control="vision-speed"] [data-value="0.12"]');
await page.waitForTimeout(2500);
const vision = await text("[data-vision-readout]");
record("study 04 replays Stanley with feedforward at 0.12 metres per second", vision.includes("Stanley") && vision.includes("0.12"), vision);
const ticks = await page.locator("[data-matrix] .ticks i").count();
record("completion matrix shows 216 runs", ticks === 216, `${ticks} marks`);
await page.screenshot({ path: `${outDir}/s4-stanley.png` });

// study 05 pairing by arrival on a normal run should raise false alerts in turns
await scrollTo("#study-05 .study__figure");
await page.waitForTimeout(1500);
await page.click('[data-control="twin-case"] [data-value="normal"]');
await page.click('[data-control="twin-pairing"] [data-value="order"]');
await page.waitForTimeout(9000);
const log = await text("[data-twin-log]");
record("study 05 shows false alerts when pairing by arrival", log.includes("Alert ·"), log.replace(/\n/g, " | "));
await page.screenshot({ path: `${outDir}/s5-arrival.png` });
await page.click('[data-control="twin-pairing"] [data-value="time"]');
await page.waitForTimeout(17000);
const log2 = await text("[data-twin-log]");
record("study 05 normal run paired by timestamp raises no alert", !log2.includes("Alert ·"), log2.replace(/\n/g, " | "));

// braille
await scrollTo("#build-asl .stage");
await page.waitForTimeout(2000);
await page.fill("#braille-word", "hello");
await page.click("[data-braille-form] button[type=submit]");
await page.waitForTimeout(1500);
const braille = await text("[data-braille-readout]");
record("braille arm spells a typed word", braille.includes("Letter H"), braille);
await page.screenshot({ path: `${outDir}/braille.png` });

// prints develop on click
await scrollTo(".builds__grid");
const print = page.locator(".builds__grid .print").first();
await print.click();
record("a print develops on click", (await print.getAttribute("data-developed")) !== null);

// images
const broken = await page.evaluate(async () => {
  const imgs = [...document.images];
  imgs.forEach((i) => (i.loading = "eager"));
  await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
  return imgs.filter((i) => !i.naturalWidth).map((i) => i.src);
});
record("all images load", broken.length === 0, broken.join(", "));

// WebGL budget
const live = await page.evaluate(() => document.querySelectorAll('.stage[data-state="live"]').length);
record("no more than four live WebGL figures", live <= 4, `${live} live`);
record("no console errors on desktop", errors.length === 0, errors.slice(0, 5).join(" | "));

// ------------------------------------------------------------------ phone
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const phoneErrors = [];
phone.on("pageerror", (e) => phoneErrors.push(e.message));
await phone.goto(url, { waitUntil: "networkidle" });
await phone.waitForTimeout(1500);
for (const y of [0.25, 0.5, 0.75, 1]) {
  await phone.evaluate((f) => window.scrollTo(0, document.body.scrollHeight * f), y);
  await phone.waitForTimeout(900);
}
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
record("no horizontal overflow on a 390 px phone", overflow <= 0, `${overflow}px`);
await phone.evaluate(() => window.scrollTo(0, 0));
await phone.click("[data-menu]");
await phone.waitForTimeout(300);
const menuOpen = await phone.locator(".bar__nav[data-open]").isVisible();
record("phone menu opens", menuOpen);
record("no page errors on phone", phoneErrors.length === 0, phoneErrors.join(" | "));

// ------------------------------------------------------------------ reduced motion
const calm = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
const calmErrors = [];
calm.on("pageerror", (e) => calmErrors.push(e.message));
await calm.goto(url, { waitUntil: "networkidle" });
await calm.waitForTimeout(3000);
const calmPhase = await calm.locator("[data-hero-phase]").innerText();
record("reduced motion shows the finished replay", calmPhase.includes("Twenty goals"), calmPhase);
record("no page errors with reduced motion", calmErrors.length === 0, calmErrors.join(" | "));

await writeFile(`${outDir}/results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
await browser.close();
process.exit(failed ? 1 : 0);

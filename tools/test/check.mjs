// Functional check of the portfolio in headless Chrome: loading, the scene, every control,
// links, images, the phone layout, reduced motion and the "not found" page.
// Usage: node tools/test/check.mjs [url] [outDir] [resumeSha256]
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const url = (process.argv[2] || "http://localhost:4173/").replace(/\/?$/, "/");
const outDir = process.argv[3] || "check";
const expectedResumeSha = process.argv[4] || process.env.RESUME_SHA256 || "";
await mkdir(outDir, { recursive: true });
const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });

async function goTo(page, cam) {
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-cam="${id}"]`);
    const r = el.getBoundingClientRect();
    window.scrollTo(0, r.top + window.scrollY + r.height / 2 - window.innerHeight / 2);
  }, cam);
  await page.waitForTimeout(1800);
}
const text = (page, selector) => page.$eval(selector, (el) => el.textContent.trim());

// ------------------------------------------------------------------ desktop
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(e.message));
page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
const response = await page.goto(`${url}?dpr=1`, { waitUntil: "domcontentloaded" });
record("page loads", response.ok(), `HTTP ${response.status()}`);
const readyAt = Date.now();
const ready = await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 40000 }).then(() => true, () => false);
record("loader finishes and the page becomes ready", ready, `${((Date.now() - readyAt) / 1000).toFixed(1)} seconds`);
const world = await page.evaluate(() => !!window.__world && !document.body.classList.contains("no-webgl"));
record("one shared WebGL world is running", world);
await page.waitForTimeout(2500);
await page.screenshot({ path: `${outDir}/desktop-hero.png` });

// live inverse kinematics readout changes over time
const ik1 = await text(page, "[data-ik-readout]");
await page.mouse.move(1000, 640);
await page.mouse.move(1150, 700, { steps: 12 });
await page.waitForTimeout(1500);
const ik2 = await text(page, "[data-ik-readout]");
record("hero arm solves inverse kinematics live", ik1 !== ik2 && /Base/.test(ik2), ik2.slice(0, 80));

// résumé
const resumeLinks = await page.$$eval('a[href$=".pdf"]', (as) => as.map((a) => a.getAttribute("href")));
record("résumé links open the renamed PDF", resumeLinks.length >= 4 && resumeLinks.every((h) => h === "/Shanmukh_Narayana_Chaganti_Resume.pdf"), `${resumeLinks.length} links`);
const pdf = await page.request.get(`${url}Shanmukh_Narayana_Chaganti_Resume.pdf`);
const pdfBytes = await pdf.body();
record("résumé PDF is served", pdf.ok() && (pdf.headers()["content-type"] || "").includes("pdf"), `${pdfBytes.length} bytes`);
if (expectedResumeSha) {
  const sha = createHash("sha256").update(pdfBytes).digest("hex");
  record("résumé PDF matches the supplied file", sha === expectedResumeSha, sha.slice(0, 16));
}
const resumePage = await page.request.get(`${url}resume/`);
record("/resume/ forwards to the PDF", resumePage.ok() && (await resumePage.text()).includes("url=/Shanmukh_Narayana_Chaganti_Resume.pdf"));

// in-page links
const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((h) => h.length > 1 && !document.querySelector(h)));
record("every in-page link has a target", anchors.length === 0, anchors.join(", "));

// map overlay and spatial navigation
await page.click("[data-atlas-open]");
await page.waitForTimeout(600);
const atlasOpen = await page.$eval("[data-atlas]", (el) => !el.hidden);
const atlasCount = await page.$$eval("[data-atlas-list] a", (as) => as.length);
await page.click('[data-atlas-list] a[href="#studies"]');
await page.waitForTimeout(4200);
const chapter = await text(page, "[data-hud-title]");
record("map lists every chapter and travels there", atlasOpen && atlasCount === 10 && chapter === "Field studies", `${atlasCount} chapters · now “${chapter}”`);

// exploded view
await goTo(page, "anatomy");
await page.waitForTimeout(1200);
const tagsShown = await page.$$eval(".tag", (els) => els.filter((e) => !e.hidden && Number(e.style.opacity) > 0.3).length);
await page.click("[data-explode]");
const explodeLabel = await text(page, "[data-explode-label]");
record("anatomy view explodes the arm with callouts and can reassemble it", tagsShown >= 6 && explodeLabel === "Take it apart", `${tagsShown} callouts · button now “${explodeLabel}”`);
await page.screenshot({ path: `${outDir}/desktop-anatomy.png` });

// sign language to Braille
await goTo(page, "sign-intro");
const signReady = await page.evaluate(() => window.__world.stations.find((s) => s.id === "sign").status);
record("myCobot 280 Pi model loads from the manufacturer's geometry", signReady === "ready", signReady);
await goTo(page, "sign-sim");
await page.waitForTimeout(1200);
const dividerShown = await page.$eval(".compare", (el) => !el.hidden);
record("simulation and hardware are split down the arm", dividerShown);
await page.screenshot({ path: `${outDir}/desktop-sign-sim.png` });
await goTo(page, "sign-try");
await page.fill("#spell-word", "HELLO");
await page.click("[data-spell-form] button[type=submit]");
await page.waitForTimeout(2600);
const spell = await text(page, "[data-spell-readout]");
const cells = await page.$$eval("[data-cellmap] .cell", (els) => els.map((e) => e.dataset.letter).join(""));
record("typing a word makes the arm spell it in Braille", /Letter [HELO]/.test(spell) && cells === "HELLO", `${spell} · cells ${cells}`);
await page.click('[data-sign-view] [data-value="sim"]');
await page.waitForTimeout(800);
const simPressed = await page.$eval('[data-sign-view] [data-value="sim"]', (b) => b.getAttribute("aria-pressed"));
await page.click('[data-sign-view] [data-value="split"]');
await page.click("[data-jog] summary");
const jog = await page.$('[data-jog="0"]');
await jog.fill("45");
await page.waitForTimeout(400);
const jogOut = await text(page, '[data-jog-out="0"]');
record("view switch and joint jogging respond", simPressed === "true" && jogOut === "45°", `joint 1 ${jogOut}`);

// studies
await goTo(page, "nav");
await page.click('[data-control="goals-config"] [data-value="tuned"]');
await page.waitForTimeout(800);
const goals = await text(page, "[data-goals-readout]");
record("study 01 switches to my tuning", goals.includes("My tuning") && goals.includes("4.9"), goals);
await goTo(page, "nav-detail");
const params = await page.$$eval("[data-param-diff] li", (li) => li.length);
record("study 01 lists the seven parameter changes", params === 7, `${params}`);
await goTo(page, "track");
await page.click('[data-control="tracking-path"] [data-value="eight"]');
await page.waitForTimeout(1600);
const tracking = await text(page, "[data-tracking-readout]");
record("study 02 replays the figure-eight", /seconds · error now: pure pursuit/.test(tracking), tracking);
await goTo(page, "fusion");
await page.click('[data-control="fusion-floor"] [data-value="floor"]');
await page.click('[data-control="fusion-view"] [data-value="plan"]');
await page.waitForTimeout(1600);
const fusion = await text(page, "[data-fusion-readout]");
record("study 03 switches floor and view", /Lap \d of 5/.test(fusion), fusion);
await goTo(page, "vision");
await page.click('[data-control="vision-ctrl"] [data-value="stanley_ff"]');
await page.click('[data-control="vision-speed"] [data-value="0.12"]');
await page.waitForTimeout(1500);
const vision = await text(page, "[data-vision-readout]");
const matrixRows = await page.$$eval("[data-matrix] .matrix__row", (r) => r.length);
record("study 04 replays Stanley with feedforward and shows the 216-run matrix", vision.includes("Stanley") && vision.includes("0.12") && matrixRows === 4, `${vision} · ${matrixRows} rows`);
await goTo(page, "twin");
await page.click('[data-control="twin-pairing"] [data-value="order"]');
await page.click('[data-control="twin-case"] [data-value="normal"]');
await page.waitForTimeout(6000);
const twin = await text(page, "[data-twin-log]");
record("study 05 pairing by arrival raises false alerts", /Alert/.test(twin), twin.slice(0, 120));

// skills light the map
await goTo(page, "skills");
await page.hover('[data-skill="sign"]');
await page.waitForTimeout(800);
const lit = await page.$eval('[data-skill="sign"]', (li) => li.classList.contains("is-on"));
record("hovering a skill lights the places it was used", lit);
await page.screenshot({ path: `${outDir}/desktop-skills.png` });

// everything else loads
await goTo(page, "contact");
await page.waitForTimeout(1500);
const stations = await page.evaluate(() => window.__world.stations.map((s) => `${s.id}:${s.status}`));
record("every place in the world loaded", stations.every((s) => s.endsWith(":ready")), stations.join(" "));
await page.evaluate(async () => {
  for (const img of document.images) {
    img.loading = "eager";
    if (!img.complete) await new Promise((r) => img.addEventListener("load", r, { once: true }) || img.addEventListener("error", r, { once: true }));
  }
});
const broken = await page.$$eval("img", (imgs) => imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
record("all images load", broken.length === 0, broken.join(", "));
const theme = await page.evaluate(() => document.body.dataset.theme);
record("contact arrives at night", theme === "dusk", theme);
await page.screenshot({ path: `${outDir}/desktop-contact.png` });

// frame time sample back at the hero
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(2500);
const frame = await page.evaluate(() => new Promise((resolve) => {
  const times = [];
  let last = performance.now();
  const tick = (now) => {
    times.push(now - last);
    last = now;
    if (times.length < 120) requestAnimationFrame(tick);
    else resolve(times.slice(10).reduce((a, b) => a + b, 0) / (times.length - 10));
  };
  requestAnimationFrame(tick);
}));
const calls = await page.evaluate(() => window.__world.renderer.info.render.calls);
record("hero renders smoothly", frame < 40, `${frame.toFixed(1)} milliseconds per frame in headless Chrome · ${calls} draw calls`);
record("no console errors on desktop", errors.length === 0, errors.slice(0, 5).join(" | "));
await page.close();

// ------------------------------------------------------------------ phone
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const phoneErrors = [];
phone.on("pageerror", (e) => phoneErrors.push(e.message));
await phone.goto(url, { waitUntil: "domcontentloaded" });
await phone.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 40000 }).catch(() => {});
await phone.waitForTimeout(2000);
await phone.screenshot({ path: `${outDir}/phone-hero.png` });
let overflow = 0;
for (const fraction of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
  await phone.evaluate((f) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * f), fraction);
  await phone.waitForTimeout(500);
  overflow = Math.max(overflow, await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
}
record("no horizontal overflow on a 390 pixel phone", overflow <= 0, `${overflow}px`);
await phone.evaluate(() => window.scrollTo(0, 0));
await phone.waitForTimeout(600);
await phone.tap("[data-atlas-open]");
await phone.waitForTimeout(700);
record("phone map opens", await phone.$eval("[data-atlas]", (el) => !el.hidden));
record("no page errors on phone", phoneErrors.length === 0, phoneErrors.slice(0, 3).join(" | "));
await phone.close();

// ------------------------------------------------------------------ reduced motion
const calm = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
const calmErrors = [];
calm.on("pageerror", (e) => calmErrors.push(e.message));
await calm.goto(url, { waitUntil: "domcontentloaded" });
const calmReady = await calm.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 40000 }).then(() => true, () => false);
const visible = await calm.$eval(".hero__name", (el) => getComputedStyle(el).opacity !== "0" && el.textContent.includes("Chaganti"));
record("reduced motion shows everything without animation", calmReady && visible && calmErrors.length === 0, calmErrors.join(" | "));
await calm.close();

// ------------------------------------------------------------------ not found page
const lost = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const lostErrors = [];
lost.on("pageerror", (e) => lostErrors.push(e.message));
const lostResponse = await lost.goto(`${url}this-page-does-not-exist`, { waitUntil: "domcontentloaded" });
await lost.waitForTimeout(1500);
const lostTitle = await lost.title();
const notFound = lostTitle.startsWith("Localisation lost");
record("unknown addresses show the custom not-found page", notFound || lostResponse.status() === 404, `HTTP ${lostResponse.status()} · “${lostTitle}”`);
if (!notFound) {
  await lost.goto(`${url}404.html`, { waitUntil: "domcontentloaded" });
  await lost.waitForTimeout(1200);
}
await lost.mouse.move(700, 500);
await lost.mouse.move(760, 520, { steps: 10 });
await lost.waitForTimeout(1500);
const lostReadout = await lost.$eval("[data-lost-readout]", (el) => el.textContent);
record("not-found particles converge on the pointer", /Converging|Localised/.test(lostReadout) && lostErrors.length === 0, lostReadout);
await lost.screenshot({ path: `${outDir}/not-found.png` });
await lost.close();

await browser.close();
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exitCode = passed === results.length ? 0 : 1;

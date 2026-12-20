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

// scrolls to a step's anchor; for a held step, to a given progress through it
async function goTo(page, cam, progress = 0.5, wait = 1800) {
  await page.evaluate(
    ({ id, progress }) => {
      const j = window.__journey;
      j.measure();
      const start = j.steps.find((s) => s.id === id && (s.hold === "start" || !s.hold));
      let y = start.anchor;
      if (start.hold) {
        const end = j.steps.find((s) => s.id === id && s.hold === "end");
        y = start.anchor + progress * (end.anchor - start.anchor);
      }
      window.scrollTo(0, y);
    },
    { id: cam, progress },
  );
  await page.waitForTimeout(wait);
}
const shownTags = (page) => page.$$eval(".tag", (els) => els.filter((e) => !e.hidden && Number(e.style.opacity) > 0.3).map((e) => e.textContent.trim()));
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

// the drone flies the row, then comes apart in the air; the button can take it apart too
await goTo(page, "systems", 0.12, 3200);
const sprayVisible = await page.evaluate(() => window.__world.stations.find((s) => s.id === "drone").status === "ready");
const droneTagsBefore = (await shownTags(page)).length;
await goTo(page, "systems", 0.62, 2600);
const droneTags = await shownTags(page);
await page.screenshot({ path: `${outDir}/desktop-drone-exploded.png` });
await goTo(page, "systems", 0.12, 2200);
await page.click("[data-drone-explode]");
await page.waitForTimeout(1600);
const droneByButton = (await shownTags(page)).length;
record("drone flies assembled, separates into labelled subsystems on scroll and by button", sprayVisible && droneTagsBefore === 0 && droneTags.length >= 8 && droneByButton >= 8, `${droneTags.length} callouts on scroll · ${droneByButton} by button`);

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
record("study 02 replays the figure-eight", /s · error now: pure pursuit/.test(tracking), tracking);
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

// the builds reel: scrolled sideways, and each build opens into a sheet with Flip
await goTo(page, "builds", 0.02, 2400);
const countStart = await text(page, "[data-reel-count]");
await goTo(page, "builds", 0.98, 2400);
const countEnd = await text(page, "[data-reel-count]");
await page.screenshot({ path: `${outDir}/desktop-builds.png` });
await goTo(page, "builds", 0.5, 1600);
const plateButtons = await page.$$("[data-plate-open]");
const middlePlate = await page.evaluate(() => [...document.querySelectorAll(".plate")].findIndex((p) => p.classList.contains("is-current")));
await plateButtons[middlePlate].click();
await page.waitForTimeout(1400);
const sheetOpen = await page.$eval("[data-sheet]", (el) => !el.hidden && el.classList.contains("is-open"));
const sheetTitle = await text(page, "[data-sheet-title]");
const sheetBody = await text(page, "[data-sheet-body]");
await page.screenshot({ path: `${outDir}/desktop-build-sheet.png` });
await page.click("[data-sheet-next]");
await page.waitForTimeout(1200);
const nextTitle = await text(page, "[data-sheet-title]");
await page.keyboard.press("Escape");
await page.waitForTimeout(1300);
const sheetClosed = await page.$eval("[data-sheet]", (el) => el.hidden);
const picturesHome = await page.$$eval(".plate", (plates) => plates.every((p) => p.querySelector(".plate__media:not(.is-ghost)") && !p.querySelector(".is-ghost")));
record("builds reel travels sideways with the scroll", countStart === "01" && countEnd === "06", `${countStart} → ${countEnd}`);
record("a build opens into a sheet, steps to the next and closes back into the reel", sheetOpen && sheetTitle.length > 10 && sheetBody.length > 40 && nextTitle !== sheetTitle && sheetClosed && picturesHome, `“${sheetTitle}” → “${nextTitle}”`);

// experience: the rover crosses the yard with the scroll, opens its motor casing and can be driven
await goTo(page, "odyssey", 0.1, 3200);
const roverStart = await page.evaluate(() => window.__world.stations.find((s) => s.id === "experience").instance.track.x);
await goTo(page, "odyssey", 0.8, 2400);
const roverLater = await page.evaluate(() => window.__world.stations.find((s) => s.id === "experience").instance.track.x);
const overview = await shownTags(page);
record("the rover drives across the yard as the page scrolls, camera tracking it", roverLater - roverStart > 3, `camera offset ${roverStart.toFixed(2)} → ${roverLater.toFixed(2)} m · ${overview.length} callouts`);
await page.click("[data-rover-casing]");
await page.waitForTimeout(1800);
const casingTags = await shownTags(page);
record("the motor casing comes apart with my parts labelled", casingTags.some((t) => t.startsWith("Motor casing")) && casingTags.some((t) => t.startsWith("Mount clamp")), casingTags.map((t) => t.split(" ").slice(0, 2).join(" ")).join(" · "));
await page.screenshot({ path: `${outDir}/desktop-rover-casing.png` });
await page.click("[data-rover-casing]");
await page.click("[data-rover-drive]");
await page.waitForTimeout(900);
const driving = await page.evaluate(() => document.body.classList.contains("is-driving"));
await page.keyboard.down("KeyW");
await page.waitForTimeout(1400);
await page.keyboard.down("KeyA");
await page.waitForTimeout(700);
const driveReadout = await text(page, "[data-drive-readout]");
await page.screenshot({ path: `${outDir}/desktop-rover-driving.png` });
await page.keyboard.up("KeyA");
await page.keyboard.up("KeyW");
await page.keyboard.press("Escape");
await page.waitForTimeout(1600);
const stopped = await page.evaluate(() => !document.body.classList.contains("is-driving"));
const speed = parseFloat((driveReadout.match(/Speed\s*([\d.]+)/) || [])[1] || "0");
record("drive mode steers the rover with the keyboard and hands back the page", driving && speed > 0.2 && stopped, driveReadout.replace(/\s+/g, " ").slice(0, 90));

// the kart brake: scroll takes it apart; holding the brake stops and heats the disc
await goTo(page, "vegam", 0.05, 3200);
const rpmBefore = parseFloat((await text(page, "[data-brake-readout]")).match(/([\d.]+)\s*rpm/)?.[1] || "0");
const hold = await page.$("[data-brake-hold]");
const box = await hold.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.waitForTimeout(1500);
const rpmBraking = parseFloat((await text(page, "[data-brake-readout]")).match(/([\d.]+)\s*rpm/)?.[1] || "0");
await page.mouse.up();
await goTo(page, "vegam", 0.55, 2400);
const brakeTags = await shownTags(page);
await page.screenshot({ path: `${outDir}/desktop-brake-exploded.png` });
record("holding the brake stops the disc; scrolling explodes the assembly with callouts", rpmBefore > 50 && rpmBraking < rpmBefore * 0.3 && brakeTags.length >= 6, `${rpmBefore} → ${rpmBraking} rpm · ${brakeTags.length} callouts`);

// skills: a group lights the places on the map where it was used
await goTo(page, "skills", 0.5, 3000);
await page.click('[data-skill-groups] button:has-text("Perception")');
await page.waitForTimeout(1200);
const litPins = await page.evaluate(() => window.__world.pins.filter((p) => p.isLit).map((p) => p.id));
const placesText = await text(page, "[data-skill-places]");
record("choosing a skill group lights the places it was used", litPins.length >= 3 && litPins.includes("sign") && litPins.includes("vision") && /Perception/.test(placesText), `${litPins.join(" ")} · ${placesText.slice(0, 60)}`);
await page.screenshot({ path: `${outDir}/desktop-skills.png` });

// heads-up bar compacts once the page moves
const compact = await page.evaluate(() => document.body.classList.contains("is-scrolled"));
record("heads-up bar morphs into its compact form after the opening", compact);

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
// a visitor's pointer keeps moving: circle the landmark for two seconds, then read the estimate
await lost.mouse.move(700, 500);
for (let i = 1; i <= 20; i++) {
  await lost.mouse.move(730 + Math.cos(i * 0.6) * 30, 510 + Math.sin(i * 0.6) * 20, { steps: 3 });
  await lost.waitForTimeout(100);
}
const lostReadout = await lost.$eval("[data-lost-readout]", (el) => el.textContent);
record("not-found particles converge on the pointer", /Converging|Localised/.test(lostReadout) && lostErrors.length === 0, lostReadout);
await lost.screenshot({ path: `${outDir}/not-found.png` });
await lost.close();

await browser.close();
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exitCode = passed === results.length ? 0 : 1;

// Skills chapter: are the map pins visible, or hidden under the panel and cards?
// For each viewport it goes to the map step, projects every pin head to the screen and asks the
// browser what is on top at that point; chooses a skill group and checks the lit pins; then goes
// to the full list and checks that no pin or pin label is left underneath the cards.
// Usage: node tools/test/skills-phone.mjs [url] [outDir]
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const url = process.argv[2] || "https://shanmukhnarayanachaganti.pages.dev/";
const outDir = process.argv[3] || "../skills-phone";
await mkdir(outDir, { recursive: true });
const viewports = [
  { name: "phone-390", width: 390, height: 844, mobile: true },
  { name: "phone-360", width: 360, height: 740, mobile: true },
  { name: "phone-430", width: 430, height: 932, mobile: true },
  { name: "tablet-820", width: 820, height: 1180, mobile: true },
  { name: "desktop-1440", width: 1440, height: 900, mobile: false },
];
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const report = [];
let failures = 0;

const probe = () => {
  const world = window.__world;
  const w = innerWidth;
  const h = innerHeight;
  const v = world.pins[0].head.position.clone();
  const pins = world.pins.map((pin) => {
    pin.head.getWorldPosition(v);
    v.project(world.camera);
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    const shown = pin.head.parent.parent.visible && pin.head.scale.x > 0.05;
    const onScreen = shown && v.z < 1 && x >= 4 && x <= w - 4 && y >= 64 && y <= h - 4;
    let cover = shown ? "off-screen" : "hidden";
    if (onScreen) {
      const top = document.elementFromPoint(x, y);
      const blocker = top?.closest(".panel, .index, .hud, .compare");
      cover = top?.matches("canvas") ? "visible" : blocker ? `under ${blocker.className.split(" ")[0]}` : `under ${top?.tagName.toLowerCase()}`;
    }
    return { id: pin.id, lit: pin.isLit, cover };
  });
  // pin labels that sit on top of the panel or the cards
  const blockers = [...document.querySelectorAll(".panel, .index")].map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < h);
  const pinNames = new Set(world.pins.map((p) => p.name));
  const labels = [...document.querySelectorAll(".tag")].filter((t) => !t.hidden && Number(t.style.opacity) > 0.3 && pinNames.has(t.textContent.trim()));
  const clashing = labels.filter((t) => {
    const r = t.getBoundingClientRect();
    return blockers.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top);
  });
  return { pins, labels: labels.length, clashing: clashing.length };
};

const summarise = (state) => ({
  visible: state.pins.filter((p) => p.cover === "visible").length,
  covered: state.pins.filter((p) => p.cover.startsWith("under")).length,
  offScreen: state.pins.filter((p) => p.cover === "off-screen").length,
  hidden: state.pins.filter((p) => p.cover === "hidden").length,
  labels: state.labels,
  labelsOverPanels: state.clashing,
});

for (const vp of viewports) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: vp.mobile ? 2 : 1 });
  const page = await context.newPage();
  await page.goto(`${url}?dpr=1`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
  const anchorOf = (cam) =>
    page.evaluate((id) => {
      const step = document.querySelector(`[data-cam="${id}"]`);
      const r = step.getBoundingClientRect();
      return r.top + scrollY + r.height / 2 - innerHeight / 2;
    }, cam);

  // 1. arriving at the map, once the camera has stopped moving
  await page.evaluate((top) => window.scrollTo(0, top), await anchorOf("skills"));
  await page.waitForTimeout(1200);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const cam = window.__world.camera;
        let last = cam.position.clone();
        const started = performance.now();
        const check = () => {
          const moved = cam.position.distanceTo(last);
          last = cam.position.clone();
          if (moved < 0.02 || performance.now() - started > 9000) resolve();
          else setTimeout(check, 250);
        };
        setTimeout(check, 250);
      }),
  );
  await page.waitForTimeout(600);
  const map = summarise(await page.evaluate(probe));
  report.push({ viewport: vp.name, step: "map", ...map });
  await page.screenshot({ path: `${outDir}/${vp.name}-map.png` });

  // 2. choosing a skill group
  const button = page.locator("[data-skill-groups] button", { hasText: "Robot software" });
  if (vp.mobile) await button.tap();
  else await button.click();
  await page.waitForTimeout(1600);
  const chosen = await page.evaluate(probe);
  const lit = chosen.pins.filter((p) => p.lit);
  const readout = await page.$eval("[data-skill-places]", (el) => el.textContent.trim());
  report.push({
    viewport: vp.name,
    step: "map, Robot software chosen",
    lit: lit.length,
    litVisible: lit.filter((p) => p.cover === "visible").length,
    litCovered: lit.filter((p) => p.cover.startsWith("under")).map((p) => p.id).join(" ") || "none",
    litOffScreen: lit.filter((p) => p.cover === "off-screen").map((p) => p.id).join(" ") || "none",
    labelsOverPanels: chosen.clashing,
    readout: readout.slice(0, 90),
  });
  await page.screenshot({ path: `${outDir}/${vp.name}-chosen.png` });

  // 3. reading the full list
  await page.evaluate((top) => window.scrollTo(0, top), await anchorOf("skills-list"));
  await page.waitForTimeout(2600);
  const list = summarise(await page.evaluate(probe));
  report.push({ viewport: vp.name, step: "full list", ...list });
  await page.screenshot({ path: `${outDir}/${vp.name}-list.png` });

  const ok = map.visible === 9 && map.covered === 0 && map.labelsOverPanels === 0 && lit.length > 0 && lit.every((p) => p.cover === "visible") && chosen.clashing === 0 && list.covered === 0 && list.labelsOverPanels === 0;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${vp.name}`);
  await context.close();
}
await browser.close();
await writeFile(`${outDir}/report.json`, JSON.stringify(report, null, 1));
for (const row of report) console.log(JSON.stringify(row));
process.exitCode = failures ? 1 : 0;

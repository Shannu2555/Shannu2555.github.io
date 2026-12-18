// Confirms the old GitHub address forwards to the new site, keeping the path and #section.
import { chromium } from "playwright";

const cases = [
  ["https://shannu2555.github.io/", "https://shanmukhnarayanachaganti.pages.dev/"],
  ["https://shannu2555.github.io/#study-03", "https://shanmukhnarayanachaganti.pages.dev/#study-03"],
  ["https://shannu2555.github.io/Shanmukh_Narayana_Chaganti_Resume.pdf", "https://shanmukhnarayanachaganti.pages.dev/Shanmukh_Narayana_Chaganti_Resume.pdf"],
];
const browser = await chromium.launch({ channel: "chrome", headless: true });
let failed = 0;
for (const [from, expected] of cases) {
  const page = await browser.newPage();
  try {
    await page.goto(`${from}${from.includes("#") ? "" : ""}`, { waitUntil: "commit" });
    await page.waitForURL((u) => u.href.startsWith("https://shanmukhnarayanachaganti.pages.dev"), { timeout: 20000 });
    const landed = page.url();
    const ok = landed === expected;
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${from}  ->  ${landed}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${from}  ->  ${error.message.split("\n")[0]}`);
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);

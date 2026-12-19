// Terminology: every abbreviation on the page is introduced in full once, before its first use,
// and then used consistently. Reads the text of the whole page in document order (including
// content that opens on demand, such as build details), so the first mention really is first.
// Usage: node tools/test/terminology.mjs [url]
import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:5173/";
// abbreviation → pattern of its full introduction, which must contain "(ABBR)"
const TERMS = {
  "AI": /Artificial Intelligence \(AI\)/i,
  "CAD": /computer-aided design \(CAD\)/i,
  "ROS 2": /Robot Operating System 2 \(ROS 2\)/i,
  "IK": /inverse kinematics \(IK\)/i,
  "B.Tech": /Bachelor of Technology \(B\.Tech\)/i,
  "ASL": /American Sign Language \(ASL\)/i,
  "SSH": /Secure Shell \(SSH\)/i,
  "URDF": /Unified Robot Description Format \(URDF\)/i,
  "DOF": /Degrees of freedom \(DOF\)/i,
  "SLAM": /simultaneous localisation and mapping \(SLAM\)/i,
  "AMCL": /adaptive Monte Carlo localisation \(AMCL\)/i,
  "Nav2": /Navigation 2 stack \(Nav2\)/i,
  "MPC": /model predictive control \(MPC\)/i,
  "IPOPT": /Interior Point Optimizer \(IPOPT\)/i,
  "RMS": /Root-mean-square \(RMS\)/i,
  "EKF": /Extended Kalman filter \(EKF\)/i,
  "RANSAC": /random sample consensus \(RANSAC\)/i,
  "PWM": /pulse-width modulation \(PWM\)/i,
  "LCD": /liquid-crystal display \(LCD\)/i,
  "AGV": /automated guided vehicle \(AGV\)/i,
  "R&D": /Research and Development \(R&D\)/i,
  "IoT": /Internet of Things \(IoT\)/i,
  "IRC": /International Rover Challenge \(IRC\)/i,
  "CNC": /computer numerical control \(CNC\)/i,
  "ABU": /Asia-Pacific Broadcasting Union \(ABU\)/i,
  "FMAE": /Fraternity of Mechanical and Automotive Engineers \(FMAE\)/i,
  "PID": /proportional–integral–derivative \(PID\)/i,
  "LiDAR": /Laser scanner \(LiDAR\)/i,
  "IMU": /inertial measurement unit \(IMU\)/i,
  "GD&T": /geometric dimensioning and tolerancing \(GD&T\)/i,
  "DFMA": /design for manufacture and assembly \(DFMA\)/i,
  "NPTEL": /National Programme on Technology Enhanced Learning \(NPTEL\)/i,
  "IIT": /Indian Institute of Technology \(IIT\)/i,
  "BSD": /Berkeley Software Distribution \(BSD\)/i,
  "ISC": /Internet Systems Consortium \(ISC\)/i,
};
// names, products and universally understood forms that need no introduction
const KNOWN = new Set(["3D", "2D", "PDF", "SOLIDWORKS", "CESS", "SPIDER-Q", "ESP32", "AT89C51", "MATLAB", "OK", "UNION", "RPM", "C++", "GSAP", "II", "I", "ROS", "ABB", "IRB"]);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.classList.contains("is-ready"), null, { timeout: 60000 });
await page.waitForTimeout(800);
const text = await page.evaluate(() => {
  const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
  const parts = [];
  const walk = (node) => {
    if (node.nodeType === 3) {
      parts.push(node.textContent);
      return;
    }
    if (node.nodeType !== 1 || skip.has(node.tagName)) return;
    if (node.matches(".loader, .tags, .cursor, [data-world]")) return;
    // block-level breaks keep words apart
    const block = /^(P|LI|H[1-6]|DIV|SECTION|ARTICLE|DT|DD|BUTTON|A|SPAN|SMALL|B|FIGCAPTION|LABEL|SUMMARY)$/.test(node.tagName);
    for (const child of node.childNodes) walk(child);
    if (block) parts.push(" ");
  };
  walk(document.body);
  return parts.join("").replace(/\u00a0/g, " ").replace(/\s+/g, " ");
});
await browser.close();

let failures = 0;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&");
for (const [abbr, full] of Object.entries(TERMS)) {
  const use = new RegExp(`(^|[^A-Za-z0-9&.])${escape(abbr)}(?![A-Za-z0-9&])`, "g");
  const uses = [...text.matchAll(use)].map((m) => m.index + m[1].length);
  const intro = text.search(full);
  if (!uses.length) {
    console.log(`·     ${abbr.padEnd(7)} not used`);
    continue;
  }
  const ok = intro >= 0 && uses[0] > intro;
  if (!ok) failures++;
  const context = text.slice(Math.max(0, uses[0] - 50), uses[0] + 30);
  console.log(`${ok ? "PASS " : "FAIL "} ${abbr.padEnd(7)} ${uses.length} uses${ok ? "" : intro < 0 ? " · never introduced" : ` · used before its introduction: “…${context}…”`}`);
}
// anything that looks like an abbreviation but is not in either list
const unknown = new Map();
for (const m of text.matchAll(/\b[A-Z][A-Z0-9&.+-]*[A-Z0-9]\b/g)) {
  const token = m[0];
  if (token.length < 2 || TERMS[token] || KNOWN.has(token) || /^[A-Z][a-z]/.test(token)) continue;
  if (/^(MAY|JUL|DEC|JAN|SEP|NOV|OCT|FEB|APR|JUN|AUG|MAR)$/.test(token)) continue;
  unknown.set(token, (unknown.get(token) || 0) + 1);
}
if (unknown.size) console.log(`\nReview (not in the list): ${[...unknown].map(([k, v]) => `${k}×${v}`).join(", ")}`);
console.log(`\n${failures ? `${failures} terms used before their introduction` : "Every abbreviation is introduced before it is used."}`);
process.exitCode = failures ? 1 : 0;

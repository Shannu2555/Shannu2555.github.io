// Page content built from the recorded data: the parameter table, the 216-run completion
// matrix, the hand-landmark skeleton and the Braille cells.
import { loadJSON } from "../data.js";
import { renderCells, cleanWord } from "../braille.js";
import { PLACE_NAMES } from "../places.js";

async function fillParams() {
  const list = document.querySelector("[data-param-diff]");
  if (!list) return;
  const data = await loadJSON("warehouse.json");
  list.innerHTML = data.params
    .map((p) => `<li><span class="diff__name">${p.key}</span><span class="vals"><s>${p.was}</s> → <b>${p.now}</b></span><span class="why">${p.why}</span></li>`)
    .join("");
}

async function fillMatrix() {
  const matrix = document.querySelector("[data-matrix]");
  if (!matrix) return;
  const data = await loadJSON("vision.json");
  const controllers = [
    ["centroid_pid", "Centroid baseline"],
    ["pid", "Look-ahead control"],
    ["pure_pursuit", "Pure pursuit"],
    ["stanley_ff", "Stanley with feedforward"],
  ];
  for (const [key, name] of controllers) {
    const row = document.createElement("p");
    row.className = "matrix__row";
    const cells = ["clean", "hard"].map((light) => {
      const runs = data.runs.filter((r) => r.ctrl === key && r.light === light);
      const done = runs.filter((r) => r.done).length;
      const share = runs.length ? (done / runs.length) * 100 : 0;
      return `<span class="ticks" aria-label="${done} of ${runs.length} laps completed in ${light === "hard" ? "difficult" : "clean"} light"><span class="ticks__bar"><i style="--done:${share.toFixed(1)}%"></i></span><b>${done} of ${runs.length}</b></span>`;
    });
    row.innerHTML = `<span>${name}</span>${cells.join("")}`;
    matrix.appendChild(row);
  }
}

// MediaPipe's 21 hand landmarks (wrist, then four per finger from thumb to little finger),
// arranged as the letter R: index and middle fingers raised and crossed, the others folded.
const HAND = [
  [104, 214], // 0 wrist
  [72, 186], [56, 158], [62, 132], [80, 118], // thumb
  [88, 128], [90, 92], [96, 62], [104, 36], // index
  [110, 124], [106, 88], [92, 58], [80, 34], // middle (crosses over the index)
  [128, 130], [140, 112], [132, 138], [120, 148], // ring, folded
  [144, 140], [156, 126], [148, 150], [136, 158], // little finger, folded
];
const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

function drawHand() {
  const svg = document.querySelector("[data-handmap]");
  if (!svg) return;
  const bones = BONES.map(([a, b]) => `<line class="hand-bone" x1="${HAND[a][0]}" y1="${HAND[a][1]}" x2="${HAND[b][0]}" y2="${HAND[b][1]}"/>`).join("");
  const tips = new Set([4, 8, 12, 16, 20]);
  const joints = HAND.map(([x, y], n) => `<circle class="hand-joint ${tips.has(n) ? "hand-joint--tip" : ""}" cx="${x}" cy="${y}" r="${n === 0 ? 5 : 3.6}"><title>Landmark ${n}</title></circle>`).join("");
  svg.innerHTML = `<g class="hand">${bones}${joints}</g><text x="8" y="232" class="hand-note">21 landmarks · one hand</text>`;
}

/**
 * One button per skill group, built from the full list so the two never disagree. Choosing a
 * group lights the places on the map where any of its skills was used, and names them in text.
 */
function buildSkillGroups() {
  const holder = document.querySelector("[data-skill-groups]");
  const readout = document.querySelector("[data-skill-places]");
  if (!holder) return;
  const groups = [...document.querySelectorAll("[data-skill-group]")].map((set) => {
    const tokens = new Set();
    set.querySelectorAll("[data-skill]").forEach((li) => {
      for (const token of li.getAttribute("data-skill").split(/\s+/)) if (token) tokens.add(token);
    });
    const heading = set.querySelector("h3");
    const name = heading ? [...heading.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join("").trim() : "";
    return { name, tokens: [...tokens] };
  });
  holder.innerHTML = groups.map((g, i) => `<button type="button" aria-pressed="false" data-group="${i}" data-magnetic>${g.name}</button>`).join("");
  const order = Object.keys(PLACE_NAMES);
  const idle = readout?.textContent || "";
  holder.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-group]");
    if (!button) return;
    const on = button.getAttribute("aria-pressed") !== "true";
    holder.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button && on)));
    const group = on ? groups[Number(button.dataset.group)] : null;
    const tokens = group ? group.tokens : [];
    window.dispatchEvent(new CustomEvent("workcell:skills", { detail: { tokens } }));
    if (readout) {
      const names = order.filter((id) => tokens.includes(id)).map((id) => PLACE_NAMES[id]);
      // the full list is read out; on small screens only the count is shown, so the map stays clear
      readout.innerHTML = group ? `<b>${group.name}</b> · used at ${names.length} places<span class="readout__list">: ${names.join(" · ")}</span>` : idle;
    }
  });
}

export function fillPage() {
  fillParams().catch(console.error);
  fillMatrix().catch(console.error);
  drawHand();
  buildSkillGroups();
  const input = document.querySelector("#spell-word");
  renderCells(document.querySelector("[data-cellmap]"), cleanWord(input?.value || "robot"), { letter: 0, dot: 1 });
}

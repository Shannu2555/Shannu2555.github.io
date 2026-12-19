// Small pointer interactions shared by the whole page:
// magnetic buttons that lean toward the pointer (a mark inside one also tips toward it in 3D),
// and build plates that tilt in 3D with the pointer across their surface.

const finePointer = () => window.matchMedia("(pointer: fine)").matches;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function bindMagnetic(root = document, { reduced = false } = {}) {
  if (reduced || !finePointer()) return;
  root.querySelectorAll("[data-magnetic]").forEach((el) => {
    const strength = el.classList.contains("hud__link") || el.classList.contains("hud__map") ? 0.22 : 0.32;
    const mark = el.querySelector(":scope > .mark");
    const move = (event) => {
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      el.style.setProperty("--tx", `${(dx * strength).toFixed(2)}px`);
      el.style.setProperty("--ty", `${(dy * strength).toFixed(2)}px`);
      if (mark) {
        const box = mark.getBoundingClientRect();
        const mx = clamp((event.clientX - (box.left + box.width / 2)) / 48, -1, 1);
        const my = clamp((event.clientY - (box.top + box.height / 2)) / 48, -1, 1);
        mark.style.setProperty("--tilt-y", `${(mx * 28).toFixed(1)}deg`);
        mark.style.setProperty("--tilt-x", `${(-my * 28).toFixed(1)}deg`);
      }
    };
    const reset = () => {
      el.style.setProperty("--tx", "0px");
      el.style.setProperty("--ty", "0px");
      mark?.style.setProperty("--tilt-x", "0deg");
      mark?.style.setProperty("--tilt-y", "0deg");
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", reset);
    el.addEventListener("blur", reset);
  });
}

export function bindTilt(root = document, { reduced = false } = {}) {
  const fine = finePointer();
  root.querySelectorAll("[data-tilt]").forEach((el) => {
    const soft = el.getAttribute("data-tilt") === "soft";
    const max = soft ? 1.6 : 3.6;
    let frame = 0;
    let last = null;
    const apply = () => {
      frame = 0;
      if (!last) return;
      const rect = el.getBoundingClientRect();
      const px = (last.clientX - rect.left) / rect.width;
      const py = (last.clientY - rect.top) / rect.height;
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      if (!reduced && fine) {
        el.style.setProperty("--ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
      }
    };
    el.addEventListener("pointerenter", () => el.classList.add("is-lit"));
    el.addEventListener("pointermove", (event) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("is-lit");
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
      last = null;
    });
  });
}

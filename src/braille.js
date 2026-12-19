// Six-dot Braille for the letters a–z (dots 1–3 down the left column, 4–6 down the right).
export const BRAILLE = {
  a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5], f: [1, 2, 4], g: [1, 2, 4, 5], h: [1, 2, 5],
  i: [2, 4], j: [2, 4, 5], k: [1, 3], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5],
  p: [1, 2, 3, 4], q: [1, 2, 3, 4, 5], r: [1, 2, 3, 5], s: [2, 3, 4], t: [2, 3, 4, 5], u: [1, 3, 6],
  v: [1, 2, 3, 6], w: [2, 4, 5, 6], x: [1, 3, 4, 6], y: [1, 3, 4, 5, 6], z: [1, 3, 5, 6],
};

export function cleanWord(text, max = 10) {
  return (text || "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Draws the cells of a word into a container; `now` marks the letter and dot being pressed. */
export function renderCells(container, word, now = { letter: -1, dot: 0 }) {
  if (!container) return;
  const letters = [...word].filter((c) => c !== " ");
  container.innerHTML = letters
    .map((letter, n) => {
      const dots = BRAILLE[letter] || [];
      const cells = [1, 2, 3, 4, 5, 6]
        .map((d) => `<i class="${dots.includes(d) ? "on" : ""} ${n === now.letter && d === now.dot ? "is-now" : ""}">${d}</i>`)
        .join("");
      return `<span class="cell ${n === now.letter ? "is-now" : ""}" data-letter="${letter.toUpperCase()}" aria-label="Letter ${letter.toUpperCase()}: dots ${dots.join(" ")}">${cells}</span>`;
    })
    .join("");
}

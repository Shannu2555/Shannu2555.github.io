// The brand mark and the engineering symbols drawn for this site. The symbols sit on Lucide's
// 24-unit grid with round caps and joins and take their stroke from the host <svg>, so they read
// as one family with the Lucide icons. Parts that animate carry a class (sym-*).

/**
 * The mark, on a 48-unit grid: a registration cross (where the robot was told to stop) and a
 * vermilion ring (where it actually stopped), offset by the measured error.
 */
export const MARK = {
  viewBox: "0 0 48 48",
  body: '<path class="mark__cross" d="M24 5V43M5 24H43"/><g class="mark__travel"><circle class="mark__ring" cx="28.5" cy="28.5" r="12" pathLength="1"/></g>',
};

export const SYMBOLS = {
  // first-angle projection (ISO 5456-2, used in India): truncated cone, narrow end left, with its
  // end view (two concentric circles) to the right
  projection:
    '<path class="sym-draw" pathLength="1" d="M2 9.6 10.5 7.25v9.5L2 14.4Z"/><circle class="sym-draw" pathLength="1" cx="17.25" cy="12" r="4.75"/><circle class="sym-draw" pathLength="1" cx="17.25" cy="12" r="2.4"/>',
  // closed control loop: controller above, plant below, signal down the right, feedback up the left
  loop:
    '<rect x="8" y="3.5" width="8" height="6" rx="1.5"/><rect x="8" y="14.5" width="8" height="6" rx="1.5"/><path class="sym-draw" pathLength="1" d="M16 6.5h3.5A1.5 1.5 0 0 1 21 8v8a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="m17.75 15.75-1.75 1.75 1.75 1.75"/><path class="sym-draw" pathLength="1" d="M8 17.5H4.5A1.5 1.5 0 0 1 3 16V8a1.5 1.5 0 0 1 1.5-1.5H8"/><path d="m6.25 4.75 1.75 1.75-1.75 1.75"/>',
  // hex nut across flats, with its thread
  nut: '<path d="M7.5 4.2h9l4.5 7.8-4.5 7.8h-9L3 12Z"/><circle cx="12" cy="12" r="3.6"/>',
  // the mark as a line icon: the commanded point and the ring where the robot actually stopped
  reticle: '<path d="M12 2.5v19M2.5 12h19"/><circle class="sym-ring" cx="13.9" cy="13.9" r="5.4"/>',
  // kinematic chain in diagram notation: grounded base, three revolute joints, links, gripper
  chain:
    '<path d="M2 21.5h7"/><path d="M5.5 21.5v-2"/><circle cx="5.5" cy="17.75" r="1.75"/><path d="m6.3 16.2 3.4-6.4"/><circle cx="10.5" cy="8.25" r="1.75"/><path d="m12.2 8.8 4.1 1.5"/><circle cx="18" cy="11" r="1.75"/><path d="M18.9 9.5 21 5.5m-3.2-.9 3.2.9.9 3.2"/>',
  // a Braille cell with dots 1, 2 and 5 raised: the letter H, the first the arm presses on this page
  braille:
    '<circle cx="8.5" cy="5.5" r="2.4" fill="currentColor" stroke="none"/><circle cx="8.5" cy="12" r="2.4" fill="currentColor" stroke="none"/><circle cx="8.5" cy="18.5" r="1.7"/><circle cx="15.5" cy="5.5" r="1.7"/><circle cx="15.5" cy="12" r="2.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="18.5" r="1.7"/>',
  // exploded view: three plates of an assembly (plate outlines after Lucide's "layers", ISC)
  explode:
    '<path class="sym-top" d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path class="sym-low" d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  // disc brake: rotor and hub, the caliper straddling the rim, its pad inside
  brake:
    '<path d="M17.51 6.54A8.5 8.5 0 1 0 17.51 17.46"/><circle cx="11" cy="12" r="2.5"/><rect x="15.5" y="6.5" width="6" height="11" rx="2"/><path class="sym-pad" d="M17.75 9.75v4.5"/>',
};

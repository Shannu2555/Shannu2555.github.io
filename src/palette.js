// The colour system, one source for the 3D world (the CSS tokens in styles.css carry the same values).
// Mineral pigments, each with one job, taken from the portfolio's own question: what the robot
// meant to do, and where it actually stopped.
//   Prussian blue — intent: the plan, the robot's estimate, the simulation; and in the interface,
//                   the controls you use to ask for something
//   brass         — reality: ground truth, the physical hardware, the measured result; emphasis
//   verdigris     — verified: within tolerance
//   madder rose   — deviation: the error between intent and reality
// on cool mineral grounds (mist, slate, vellum) with a blue-black ink instead of black and white.
export const PALETTE = {
  mist: "#d3dbd8",
  slate: "#b3bdbb",
  vellum: "#f2f1eb",
  vellumHi: "#f9f8f4",
  vellumLo: "#e2e5e0",

  ink: "#142030",
  ink2: "#36424f",
  ink3: "#4e5a66",
  ink4: "#6f7a84",

  prussian: "#243f6b",
  prussianPale: "#9fb3d1",
  prussianMist: "#c3cfdf",

  brass: "#a0731d",
  brassInk: "#7f5a0e",
  brassPale: "#e9d8a8",
  brassLight: "#d8b35e",

  verdigris: "#267467",
  verdigrisInk: "#1c5f55",
  verdigrisLight: "#6cc1b1",

  madder: "#a33f59",
  madderInk: "#8a2f48",
  madderLight: "#e08aa0",

  night: "#0f1a26",
};

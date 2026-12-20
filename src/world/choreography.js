// Where everything lives in the one continuous scene, where the camera stands for each step
// of the journey, and how the light changes along the way. Units are metres, y is up.

export const STATIONS = {
  arm: { center: [0, 0, 0], radius: 6, cams: ["hero", "profile", "anatomy", "method"] },
  // the opening's orbits (and the portrait slot) around the same centre
  orbit: { center: [0, 0, 0], radius: 4, cams: ["hero", "profile"] },
  drone: { center: [13, 0, 9], radius: 8, cams: ["systems"] },
  sign: { center: [26, 0, -6], radius: 5, cams: ["sign-intro", "sign-see", "sign-braille", "sign-sim", "sign-real", "sign-try"] },
  nav: { center: [56, 0, 0], radius: 12, cams: ["studies", "nav", "nav-detail"] },
  track: { center: [86, 0, -2], radius: 9, cams: ["track"] },
  fusion: { center: [112, 0, 2], radius: 9, cams: ["fusion"] },
  vision: { center: [138, 0, -2], radius: 9, cams: ["vision"] },
  twin: { center: [162, 0, 2], radius: 9, cams: ["twin", "also"] },
  now: { center: [186, 0, -2], radius: 9, cams: ["now"] },
  builds: { center: [208, 0, 0], radius: 12, cams: ["builds"] },
  experience: { center: [232, 0, -4], radius: 9, cams: ["experience", "odyssey"] },
  brake: { center: [249.5, 0, -1.5], radius: 5, cams: ["vegam"] },
  finale: { center: [272, 0, 0], radius: 10, cams: ["record", "contact"] },
};

// The line every chapter sits on (Prussian ink by day, brass light at dusk): laid out in plan (x, z).
export const LINE = [
  [1.15, 0.55], [3.2, 1.7], [7, 2.4], [12, 1.4], [17, -1.2], [21.5, -3.4], [24.6, -4.2],
  [28.5, -3.6], [33, -1.2], [40, 2.2], [47, 5.6], [56, 6.2], [65, 5.4], [72, 3.0],
  [79, 2.6], [86, 3.4], [93, 3.0], [100, 5.6], [106, 7.0], [112, 7.4], [118, 6.6],
  [125, 4.0], [131, 3.2], [138, 3.8], [145, 3.2], [151, 5.6], [157, 7.2], [162, 7.6],
  [168, 6.8], [175, 3.8], [181, 3.0], [186, 3.6], [192, 4.4], [199, 4.6], [208, 4.8],
  [217, 4.4], [226, 3.4], [234, 3.0], [242, 3.2], [250, 3.8], [258, 3.6], [263.5, 2.2], [266.6, 0.6], [268.9, 0.0],
];

const v = (x, y, z) => [x, y, z];

/**
 * Camera for every [data-cam] step. `shift` moves the subject on screen (fractions of the
 * frame; positive x moves it right, positive y moves it up) to leave room for the glass panel.
 * `phone` overrides apply on narrow portrait screens where the panel sits underneath.
 */
export const CAMERAS = {
  hero: { pos: v(4.7, 1.95, 5.3), look: v(0.35, 1.05, 0.1), fov: 34, shift: [0.17, 0.0], phone: { pos: v(6.2, 2.4, 6.8), look: v(0.4, 0.95, 0.1), fov: 42, shift: [0, 0.31] } },
  profile: { pos: v(2.9, 1.55, 3.6), look: v(0.25, 1.05, 0), fov: 34, shift: [0.2, 0.0], phone: { pos: v(4.4, 2.0, 5.2), look: v(0.25, 1.15, 0), fov: 42, shift: [0, 0.24] } },
  anatomy: { pos: v(4.1, 2.05, 4.9), look: v(0.3, 1.12, 0), fov: 40, shift: [0.2, 0.0], phone: { pos: v(5.6, 2.6, 6.6), look: v(0.3, 1.25, 0), fov: 48, shift: [0, 0.24] } },
  systems: { pos: v(8.1, 3.15, 3.2), look: v(10.75, 2.05, 9.0), fov: 36, shift: [0.2, 0.0], phone: { pos: v(7.7, 3.9, 1.2), look: v(10.5, 1.75, 9.0), fov: 50, shift: [0, 0.22] } },
  method: { pos: v(19.5, 2.8, 3.6), look: v(25.8, 0.6, -5.2), fov: 42, shift: [0.1, 0.0], phone: { pos: v(19, 3.6, 5), look: v(25.8, 0.6, -5.2), fov: 50, shift: [0, 0.24] } },
  "sign-intro": { pos: v(27.25, 1.36, -4.65), look: v(26.12, 0.9, -6.05), fov: 32, shift: [0.2, 0.0], phone: { pos: v(27.6, 1.65, -4.0), look: v(26.15, 0.95, -6.05), fov: 42, shift: [0, 0.24] } },
  "sign-see": { pos: v(25.25, 1.32, -4.55), look: v(25.75, 0.92, -6.1), fov: 30, shift: [0.2, 0.0], phone: { pos: v(24.9, 1.6, -3.9), look: v(25.75, 0.95, -6.1), fov: 40, shift: [0, 0.24] } },
  "sign-braille": { pos: v(26.42, 1.3, -5.42), look: v(26.29, 0.77, -5.95), fov: 30, shift: [0.2, 0.0], phone: { pos: v(26.45, 1.55, -5.1), look: v(26.29, 0.8, -5.95), fov: 40, shift: [0, 0.24] } },
  "sign-sim": { pos: v(26.98, 1.17, -4.98), look: v(26.25, 0.88, -6.06), fov: 33, shift: [0.2, 0.0], phone: { pos: v(27.3, 1.45, -4.45), look: v(26.25, 0.92, -6.06), fov: 42, shift: [0, 0.24] } },
  "sign-real": { pos: v(26.72, 1.06, -5.22), look: v(26.26, 0.86, -6.08), fov: 30, shift: [0.2, 0.0], phone: { pos: v(27.0, 1.3, -4.7), look: v(26.26, 0.9, -6.08), fov: 40, shift: [0, 0.24] } },
  "sign-try": { pos: v(27.0, 1.22, -4.92), look: v(26.25, 0.87, -6.05), fov: 32, shift: [0.22, 0.0], phone: { pos: v(27.35, 1.5, -4.4), look: v(26.25, 0.92, -6.05), fov: 42, shift: [0, 0.24] } },
  studies: { pos: v(43, 15, 15), look: v(56, 0, 0), fov: 38, shift: [0.2, 0.0], phone: { pos: v(44, 22, 22), look: v(56, 0, 0), fov: 46, shift: [0, 0.24] } },
  nav: { pos: v(52, 11, 10.5), look: v(56.6, 0, 0.3), fov: 36, shift: [0.22, 0.0], phone: { pos: v(54, 17, 15), look: v(56.2, 0, 0.3), fov: 44, shift: [0, 0.24] } },
  "nav-detail": { pos: v(60, 5.2, 6.8), look: v(56.4, 0.4, 0.2), fov: 34, shift: [0.22, 0.0], phone: { pos: v(61, 8, 10), look: v(56.4, 0.4, 0.2), fov: 44, shift: [0, 0.24] } },
  track: { pos: v(88.2, 9.2, 8.6), look: v(85.5, 0.15, -2.1), fov: 36, shift: [-0.22, 0.0], phone: { pos: v(88, 13, 12), look: v(85.8, 0.15, -2.1), fov: 46, shift: [0, 0.24] } },
  fusion: { pos: v(107.6, 4.4, 8.0), look: v(111.6, 1.55, 2.4), fov: 36, shift: [0.2, 0.0], phone: { pos: v(106.5, 6.2, 11.5), look: v(111.8, 1.7, 2.4), fov: 46, shift: [0, 0.24] } },
  vision: { pos: v(142, 5.4, 4.2), look: v(138, 0, -2), fov: 36, shift: [-0.22, 0.0], phone: { pos: v(143, 8, 6.5), look: v(138, 0, -2), fov: 46, shift: [0, 0.24] } },
  twin: { pos: v(160.4, 4.3, 7.4), look: v(162.5, 0.15, 1.7), fov: 34, shift: [0.2, 0.0], phone: { pos: v(160.5, 10, 15), look: v(162.4, 0.1, 1.6), fov: 46, shift: [0, 0.24] } },
  also: { pos: v(170, 9, 15), look: v(176, 0, 2), fov: 40, shift: [-0.15, 0.0], phone: { pos: v(170, 12, 19), look: v(176, 0, 2), fov: 46, shift: [0, 0.24] } },
  now: { pos: v(181.2, 3.6, 5.6), look: v(185.4, 0.5, -1.2), fov: 36, shift: [-0.2, 0.0], phone: { pos: v(181, 5, 8), look: v(186, 0.6, -2), fov: 44, shift: [0, 0.24] } },
  builds: { pos: v(201, 2.8, 10), look: v(208.5, 1.4, 0), fov: 42, shift: [0, -0.04], phone: { pos: v(201, 3.5, 13), look: v(208.5, 1.4, 0), fov: 50, shift: [0, 0] } },
  experience: { pos: v(222.6, 4.6, 5.4), look: v(231.2, 0.3, -3.4), fov: 40, shift: [0.22, 0.0], phone: { pos: v(222, 7, 9), look: v(231, 0.3, -3.4), fov: 52, shift: [0, 0.24] } },
  odyssey: { pos: v(230.45, 1.22, -1.45), look: v(229.12, 0.45, -3.7), fov: 36, shift: [0.2, 0.0], phone: { pos: v(231.3, 1.85, -0.1), look: v(229.1, 0.36, -3.7), fov: 50, shift: [0, 0.24] } },
  vegam: { pos: v(250.85, 1.6, 0.64), look: v(249.6, 0.6, -1.41), fov: 30, shift: [0.13, 0.0], phone: { pos: v(251.0, 1.95, 1.0), look: v(249.62, 0.58, -1.42), fov: 46, shift: [0, 0.24] } },
  // the map: high and narrow on wide screens; on phones it looks back along the line so all nine places fit above the panel
  skills: { pos: v(140, 430, 150), look: v(135, 0, -2), fov: 30, shift: [0.205, 0.0], phone: { pos: v(400, 430, 160), look: v(110, 0, -2), fov: 62, shift: [0, 0.18] } },
  "skills-list": { pos: v(150, 300, 280), look: v(136, 0, 0), fov: 40, shift: [0, 0.0], phone: { pos: v(150, 320, 300), look: v(136, 0, 0), fov: 50, shift: [0, 0] } },
  record: { pos: v(258, 7.5, 15), look: v(271, 0.2, 0), fov: 40, shift: [0, 0.0], phone: { pos: v(257, 10, 19), look: v(271, 0.2, 0), fov: 48, shift: [0, 0] } },
  contact: { pos: v(272, 21, 9.5), look: v(272, 0, 0.2), fov: 40, shift: [0, -0.08], phone: { pos: v(272, 30, 13), look: v(272, 0, 0.2), fov: 48, shift: [0, 0] } },
};

/** Light and air for each chapter; the scene blends between them as you scroll. */
export const ATMOSPHERES = {
  // mist: cool sage-grey daylight, the arm and the drone
  day: { sky: "#cdd7d4", horizon: "#b9c5c1", ground: "#a9b5b1", fogNear: 30, fogFar: 150, hemiSky: "#f1f5f3", hemiGround: "#97a29d", hemi: 1.3, key: "#fff6ea", keyIntensity: 2.6, keyDir: [-0.55, 1.0, 0.62], env: 0.9, exposure: 1.0, line: 1.0, lineColor: "#243f6b" },
  // studio: the laboratory desk, clean and a little cooler
  lab: { sky: "#d3d9d9", horizon: "#c0c8c8", ground: "#aeb7b7", fogNear: 18, fogFar: 110, hemiSky: "#f4f7f7", hemiGround: "#9ca5a5", hemi: 1.25, key: "#fff8f0", keyIntensity: 2.4, keyDir: [-0.3, 1.0, 0.75], env: 1.0, exposure: 1.02, line: 1.0, lineColor: "#243f6b" },
  // sage: the field studies
  field: { sky: "#cad1ca", horizon: "#b6beb2", ground: "#a5ae9a", fogNear: 40, fogFar: 200, hemiSky: "#f1f4ec", hemiGround: "#959e88", hemi: 1.3, key: "#fff5e6", keyIntensity: 2.6, keyDir: [-0.6, 1.0, 0.5], env: 0.9, exposure: 1.0, line: 1.0, lineColor: "#243f6b" },
  // slate: the camera study, under a strong side light
  shade: { sky: "#bcc5cd", horizon: "#aab4be", ground: "#98a3ad", fogNear: 30, fogFar: 160, hemiSky: "#dfe5eb", hemiGround: "#76808b", hemi: 0.9, key: "#fff0dc", keyIntensity: 3.4, keyDir: [-0.85, 0.75, 0.2], env: 0.75, exposure: 0.98, line: 1.1, lineColor: "#1f3760" },
  // sand: the twin and the present
  afternoon: { sky: "#d6d3c6", horizon: "#c4bfac", ground: "#b1ab95", fogNear: 34, fogFar: 180, hemiSky: "#f7f4ea", hemiGround: "#9a937b", hemi: 1.25, key: "#fff0da", keyIntensity: 2.7, keyDir: [-0.8, 0.8, 0.45], env: 0.9, exposure: 1.0, line: 1.05, lineColor: "#243f6b" },
  // brass hour, desaturated toward khaki so it never reads as orange: the builds, the experience, the kart
  golden: { sky: "#d5cfbb", horizon: "#c3baa0", ground: "#aea486", fogNear: 30, fogFar: 170, hemiSky: "#f6f0de", hemiGround: "#8e8467", hemi: 1.1, key: "#ffe6c4", keyIntensity: 2.6, keyDir: [-0.9, 0.45, 0.35], env: 0.85, exposure: 1.0, line: 1.15, lineColor: "#243f6b" },
  // blueprint: the skills map, seen from above
  plan: { sky: "#c3cfdb", horizon: "#b0bfce", ground: "#8d9fb2", fogNear: 420, fogFar: 980, hemiSky: "#eef3f8", hemiGround: "#8495a7", hemi: 1.15, key: "#fff7ee", keyIntensity: 1.9, keyDir: [-0.4, 1.0, 0.4], env: 0.85, exposure: 1.0, line: 1.3, lineColor: "#1b3560" },
  // verdigris dusk: the record; the line turns to brass light
  dusk: { sky: "#22343a", horizon: "#3b4f51", ground: "#1a272c", fogNear: 26, fogFar: 140, hemiSky: "#5b7577", hemiGround: "#162024", hemi: 0.7, key: "#f2b872", keyIntensity: 1.5, keyDir: [-0.95, 0.28, 0.2], env: 0.45, exposure: 1.05, line: 1.8, lineColor: "#c9a24f" },
  // Prussian night: contact
  night: { sky: "#0f1a26", horizon: "#1b2b3a", ground: "#0c151e", fogNear: 24, fogFar: 120, hemiSky: "#3a4d66", hemiGround: "#0b1118", hemi: 0.55, key: "#e8c48a", keyIntensity: 0.9, keyDir: [-0.7, 0.5, 0.5], env: 0.35, exposure: 1.08, line: 2.4, lineColor: "#d8b35e" },
};

export const CAMERA_ATMOSPHERE = {
  hero: "day", profile: "day", anatomy: "day", systems: "day", method: "day",
  "sign-intro": "lab", "sign-see": "lab", "sign-braille": "lab", "sign-sim": "lab", "sign-real": "lab", "sign-try": "lab",
  studies: "field", nav: "field", "nav-detail": "field", track: "field", fusion: "field",
  vision: "shade", twin: "afternoon", also: "afternoon", now: "afternoon",
  builds: "golden", experience: "golden", odyssey: "golden", vegam: "golden", skills: "plan", "skills-list": "plan", record: "dusk", contact: "night",
};

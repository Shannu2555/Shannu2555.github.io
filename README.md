# Workcell — portfolio of Shanmukh Narayana Chaganti

Live site: **https://shanmukhnarayanachaganti.pages.dev/**

One continuous 3D scene behind the whole page. A vermilion line runs through every chapter;
scrolling moves a single camera along it — from an ABB IRB 2400 solving inverse kinematics,
past a spraying drone that comes apart in the air, to a laboratory desk with a myCobot 280 Pi,
across five robot studies replayed from recorded data, through a reel of hand-built prototypes,
into a rock garden with a drivable rocker-bogie rover and a kart brake on a stand, and up over the
whole workcell to its end at dusk.

| Place | What it shows | Source |
|---|---|---|
| Arrival | ABB IRB 2400 six-axis industrial robot on its real link lengths and joint limits: closed-form inverse kinematics (spherical wrist), servo-like joint dynamics, a laser tool that lands where you point, exploded view with one callout per link | geometry: [ros-industrial/abb](https://github.com/ros-industrial/abb) `abb_irb2400_support` (Apache-2.0, see `public/models/LICENSE-ros-industrial-abb.txt`); converted by `tools/cad/irb2400/` |
| Systems | Agricultural spraying hexacopter over a crop field: twisted folding propellers, tank, pump, nozzles, spray; flies the row with the scroll, then separates into labelled subsystems | study model, labelled as not his project |
| Laboratory desk | Sign language to Braille: myCobot 280 Pi from Elephant Robotics' official 3D model (STEP), registered to the joint chain of their robot description; Braille pressing with numerical inverse kinematics on the published joint limits, PyBullet-style monitor, draggable simulation/hardware split, SSH session | geometry: [Elephant Robotics product drawings](https://docs.elephantrobotics.com/docs/mycobot_280_pi_en/3-FunctionsAndApplications/8.SupportingResources/8.2-ProductDrawings/), converted by `tools/cad/`; joint chain: [elephantrobotics/mycobot_ros](https://github.com/elephantrobotics/mycobot_ros) (BSD 3-Clause, see `public/models/LICENSE-mycobot_ros.txt`) |
| Study 01–05 | Nav2 stopping error, MPC vs pure pursuit, EKF tower, camera line following, digital-twin method | his repositories (linked on the page) |
| Built by hand | Pinned horizontal reel of six builds; the camera trucks past backlit photographs in step; each build opens into a sheet with GSAP Flip | his photographs |
| Experience | Typographic timeline, then a representative rocker-bogie rover (suspension solved from the terrain under each wheel, scroll-driven crossing, drive mode with keys or touch stick, motor casing exploded — his part types in vermilion) and a kart rear disc brake (scroll-scrubbed exploded view, hold-to-brake with heat) | representative models, labelled |
| Skills, record, contact | Map pins lit by skill group, a typographic skills index, an editorial record, contact at night | — |

## How it is built

- `src/app/` — the page as React components: `App.jsx` composes the fixed layers (`Stage`), the heads-up bar (`Hud`), the map (`Atlas`), ten chapters in `chapters/` and the overlays. Every `[data-cam]` step is a camera position, and `[data-hold]` steps are pinned while their own progress scrubs an animation.
- `src/entry-server.jsx` and `tools/prerender.mjs` — at build time the whole page is rendered to static HTML and written into `dist/index.html`, so every chapter's text is there before any script runs. `index.html` is only the document head and the root element.
- `src/entry-client.jsx` — hydrates the prerendered page (or renders it, in development), then starts `src/experience.js`: Lenis smooth scrolling, loader, cursor, magnetic buttons, build-plate tilt, reveals, the builds reel, the interactive hero type and the 3D world. The components stay static after hydration; everything that moves is driven by these modules and the world, not by React state.
- `src/ui/journey.js` — scroll position → "between step i and i + 1" plus progress through held steps; heads-up bar morph and the map overlay's iris.
- `src/ui/text.js` — reveals: masked line splits, side-aware panel wipes, ruled rows, image shutters, drawn diagrams, counting numbers.
- `src/ui/reel.js` — pinned horizontal gallery and the Flip sheet. `src/ui/hero-type.js` — variable-font proximity type.
- `src/world/world.js` — the single WebGL renderer: quality tiers, adaptive resolution, sky, floor, the self-drawing line, map pins, callouts, lazy loading of each place, and camera tracking/override hooks for moving machines.
- `src/world/studio.js` — the procedural studio cyclorama used as the environment map. Ambient occlusion is baked into the two real robots' vertex colours offline (valid in every pose, free at run time); there is no screen-space occlusion pass.
- `src/world/choreography.js` — where each place stands, the camera for each step (desktop and phone), the light for each chapter.
- `src/world/stations/*.js` — one module per place (`arm`, `drone`, `sign`, `nav`, `rover`, `brake`, …). `legacy.js` runs the recorded-data figures in `src/scenes/` inside the shared world.
- `src/world/stations/orbit.js` — the opening's two calibrated orbits: six project cards (each opens its chapter) and four specimens (`src/world/specimens.js`: spur gear, ball bearing, servo, lidar), with a clear zone that dissolves anything passing over the opening's copy; also the portrait slot (below). `finale.js` brings the same specimens to rest around the contact card.
- `src/palette.js` — the colour system for the 3D world (the same values are the CSS tokens in `src/styles.css`): Prussian blue for intent (plans, estimates, simulation, controls), brass for reality (ground truth, hardware, measured results), verdigris for verified, madder rose for deviation, on mineral grounds.
- `src/ui/loader.js` — the opening reveal. It never waits for the 3D world: the mark is drawn in CSS from the first paint, the screen lifts at about 1.5 s (by itself at 1.6 s if scripts are slow), and the world reports its progress in the opening chapter and fades in when ready.
- `public/_headers` — security headers for Cloudflare Pages (content-security policy, framing, referrer, permissions, HSTS) and caching.
- `tools/cad/` — the conversion pipelines for the two real robots: the myCobot 280 Pi STEP file and the IRB 2400 meshes, to compressed glTF.
- `tools/icons/` — the icon system: Lucide line icons (ISC), technology logos from Simple Icons (CC0), and the engineering symbols and mark drawn for this site; `build-icons.mjs` generates `src/app/icons.generated.js` (the sprite behind `<use href>` and the drawings for `<InlineIcon>`) and writes the 404 page's icons as static SVG.
- `tools/brand/` — the mark (a registration cross and the ring where the robot actually stopped) and `render-brand.mjs`, which renders the favicons, app icons, social card and a brand kit for documents.
- `src/lost.js` and `404.html` — the not-found page.
- `tools/build_data.py` — rebuilds `public/data/*.json` from the study repositories.

## The portrait

The opening is ready for a full-body photograph. Until one is added it shows the arm and its orbits;
`?portrait=preview` shows where the photograph will stand, as a labelled placeholder frame.

1. Cut the person out of the photograph (transparent background) and save it as `public/portrait/portrait.webp`
   (or `.png`), at least 1600 px tall, feet at the bottom edge.
2. Add `public/portrait/portrait.json`:
   ```json
   { "src": "/portrait/portrait.webp", "heightM": 1.76, "position": [1.0, 2.05] }
   ```
   `heightM` is the person's height in metres, `position` where they stand on the floor (x, z in metres; the arm's base is
   at 0, 0). Optional `view` and `phoneView` (`{ "pos": [x, y, z], "look": [x, y, z], "fov": 34, "shift": [0.2, 0] }`)
   override the opening's camera on wide and on phone screens.
3. `npm run build` — the build notices the file, and the orbits re-centre on the person.

## Develop

```
npm install
npm run dev          # http://127.0.0.1:5173/
npm run build        # client build, server render, prerendered dist/index.html
npm run lint
npm run icons        # after adding or changing an icon
node tools/test/check.mjs <url> <outDir> <résumé sha256>   # 41 functional checks
node tools/test/terminology.mjs <url>                      # every abbreviation introduced before use
node tools/test/skills-phone.mjs <url> <outDir>            # map pins clear of the panel on phones
node tools/test/browsers.mjs <url>                         # Chrome, Firefox and WebKit
node tools/test/overflow-sweep.mjs <url>                   # 12 screen widths
node tools/test/shots.mjs <url> <outDir> <w> <h> <mobile> cam[@progress] ...
powershell -ExecutionPolicy Bypass -File tools\deploy.ps1  # Cloudflare Pages
```

Add `?quality=low|mid|high` or `?dpr=1` to the address to force a rendering tier or pixel ratio.

© 2026 Shanmukh Narayana Chaganti. Third-party robot geometry — the myCobot 280 Pi (Elephant Robotics) and the IRB 2400 (ABB, via ROS-Industrial) — remains under its original terms and licences.

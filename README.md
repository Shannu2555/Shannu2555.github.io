# Ground Truth — portfolio of Shanmukh Narayana Chaganti

Live site: **https://shanmukhnarayanachaganti.pages.dev/**

A robot's status message is a claim. This portfolio is built around checking claims against
ground truth: every study is presented as a question, a measurement and an honest limit, and the
3D figures replay the recorded runs from my repositories instead of decorative animation.

| Figure | What it replays | Data |
|---|---|---|
| Fig. 0 – hero | slam_toolbox building the warehouse map (76 snapshots), then the tuned 20-goal Nav2 route | [ros2-amr-slam-nav2](https://github.com/Shannu2555/ros2-amr-slam-nav2) |
| Fig. 1 | True stopping error at each of the 20 pick locations, stock vs tuned Nav2 | same |
| Fig. 2 | Cross-track error of nonlinear MPC vs pure pursuit, square and figure eight | [ros2-nmpc-diffdrive](https://github.com/Shannu2555/ros2-nmpc-diffdrive) |
| Fig. 3 | Five laps of ground truth, wheel odometry and EKF (wheels + IMU) as a space-time tower | [ros2-ekf-sensor-fusion](https://github.com/Shannu2555/ros2-ekf-sensor-fusion) |
| Fig. 4 | Twelve recorded laps on the technical track under the seed-1 difficult-light field | [opencv-line-follower](https://github.com/Shannu2555/opencv-line-follower) |
| Fig. 5 | Illustration of the DT-GuardAMR monitoring idea (not trial data) | — |
| Braille arm | Browser simulation of the ASL-to-tactile idea (not recorded data) | — |

## Design

- **Concept:** “Ground Truth” — measured reality is drawn in survey vermilion, what a robot believes
  or plans in pencil blue, baselines in graphite. Corrected numbers are struck through in red pencil.
- **Look:** a survey atlas with white scale models standing on the page; the hardware section is
  printed as cyanotype blueprints that develop into colour on hover or tap.
- **Type:** Newsreader (serif, optical sizes) and Archivo (wide grotesque for labels).
- **3D:** three.js, one renderer per figure created as it nears the viewport, at most four alive at a time.
  Shadows fall on the page through shadow-only planes. Reduced-motion users get the finished states.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/
npm run preview      # http://localhost:4173
node tools/test/check.mjs http://localhost:4173/   # functional checks in headless Chrome
```

`python tools/build_data.py` regenerates `public/data/` from the public repositories
(numpy, scipy, pandas and Pillow required). `node tools/make-assets.mjs` renders the social preview
image from a running preview server. The résumé is my own PDF at `public/Shanmukh_Narayana_Chaganti_Resume.pdf`; replace that
file to update it (the Résumé buttons and `/resume/` both open it).

Publish with `powershell -ExecutionPolicy Bypass -File tools\deploy.ps1` (builds, then uploads `dist/`
to Cloudflare Pages). The old address https://shannu2555.github.io/ forwards to the new one.

## Layout

```
index.html            the page (content lives here)
public/Shanmukh_Narayana_Chaganti_Resume.pdf  my résumé, opened by the Résumé buttons
src/main.js           page behaviour, lazy 3D figures
src/gl/stage.js       per-figure renderer lifecycle and render loop
src/gl/kit.js         materials, lighting, ribbons, tubes, robot model, labels, camera fitting
src/scenes/*.js       one module per figure
public/data/          compact datasets built from the repositories
tools/                data builder, asset maker and tests
```

© 2026 Shanmukh Narayana Chaganti. Code may be read and reused for learning; photographs and text are not licensed for reuse.

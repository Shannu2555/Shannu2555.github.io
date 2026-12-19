# Workcell — portfolio of Shanmukh Narayana Chaganti

Live site: **https://shanmukhnarayanachaganti.pages.dev/**

One continuous three-dimensional scene behind the whole page. A vermilion line runs through every
chapter; scrolling moves a single camera along it, from an industrial arm solving inverse
kinematics, to a laboratory desk with a myCobot 280 Pi, across five robot studies replayed from
recorded data, past the builds and the teams, and up over the whole workcell to its end at dusk.

| Place | What it shows | Source |
|---|---|---|
| Arrival | A representative six-axis industrial arm, modelled for the site: closed-form inverse kinematics (spherical wrist), joint dynamics, a laser tool that lands where you point, and an exploded view with engineering callouts | modelled here; labelled as an illustration |
| Laboratory desk | The sign-language-to-Braille project: the myCobot 280 Pi from the manufacturer's robot description, pressing Braille dots with numerical inverse kinematics on the published joint limits; a monitor showing the same motion in a PyBullet-style view; a draggable split between simulation and hardware | geometry: [elephantrobotics/mycobot_ros](https://github.com/elephantrobotics/mycobot_ros) (three-clause Berkeley Software Distribution licence, see `public/models/LICENSE-mycobot_ros.txt`) |
| Study 01 | Warehouse map growing from the recorded mapping run, the 20-goal route, true stopping error for stock and tuned Navigation 2 | [ros2-amr-slam-nav2](https://github.com/Shannu2555/ros2-amr-slam-nav2) |
| Study 02 | Cross-track error of nonlinear model predictive control and pure pursuit | [ros2-nmpc-diffdrive](https://github.com/Shannu2555/ros2-nmpc-diffdrive) |
| Study 03 | Ground truth, wheel odometry and the extended Kalman filter as a space-time tower | [ros2-ekf-sensor-fusion](https://github.com/Shannu2555/ros2-ekf-sensor-fusion) |
| Study 04 | Recorded laps of the camera line follower under the difficult-light field | [opencv-line-follower](https://github.com/Shannu2555/opencv-line-follower) |
| Study 05 | Illustration of the digital-twin monitoring method (not trial data) | — |
| Now, builds, experience, skills, record, contact | The trolley mission, light boxes, milestone pylons, a map with pins for every skill, and the line closing into the crosshair mark | — |

## How it is built

- `index.html` — all content, in ten chapters; every `[data-cam]` step is a camera position.
- `src/main.js` — fonts, Lenis smooth scrolling, the loader, cursor, magnetic buttons, glass tilt, text reveals.
- `src/ui/journey.js` — turns scroll position into "between step i and i + 1", drives the heads-up bar and the map overlay.
- `src/world/world.js` — the single WebGL renderer: quality tiers and adaptive resolution, environment light, sky, gridded floor with arrival ripples, the self-drawing line with distance markings, map pins, annotations, and lazy loading of each place.
- `src/world/choreography.js` — where each place stands, the camera for each step (desktop and phone), and the light for each chapter.
- `src/world/stations/*.js` — one module per place. `legacy.js` runs the recorded-data figures in `src/scenes/` inside the shared world.
- `src/lost.js` and `404.html` — the not-found page (a particle filter that converges where you point).
- `tools/build_data.py` — rebuilds `public/data/*.json` from the study repositories.

## Develop

```
npm install
npm run dev          # http://127.0.0.1:5173/
npm run build
node tools/test/check.mjs <url> <outDir> <résumé sha256>   # 33 functional checks
node tools/test/browsers.mjs <url>                         # Chrome, Firefox and WebKit
node tools/test/abbreviations.mjs <url>                    # no short forms in visible text
node tools/test/overflow-sweep.mjs <url>                   # 12 screen widths
powershell -ExecutionPolicy Bypass -File tools\deploy.ps1  # Cloudflare Pages
```

Add `?quality=low|mid|high` or `?dpr=1` to the address to force a rendering tier or pixel ratio.

© 2026 Shanmukh Narayana Chaganti. The myCobot 280 Pi meshes remain under their original licence.

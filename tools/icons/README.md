# Icons

The site ships static SVG: no icon library, no runtime requests.

| Source | What | Licence |
|---|---|---|
| `lucide/` | Line icons from [Lucide](https://lucide.dev) 1.94 (arrows, close, download, mail, document, joystick, wrench, scan, microchip, code, chart, trolley, people, pin, trophy, cap, award) | ISC; `lucide/LICENSE` is also served as `/licenses/lucide.txt` |
| `simple-icons/` | Technology logos from [Simple Icons](https://simpleicons.org) 16.41 (ROS, OpenCV, MediaPipe, Arduino, Espressif, Raspberry Pi, AutoCAD, Python, C++, Git, GitHub); the LinkedIn [in] mark from Simple Icons 10.4.0, the last release that carried it | CC0 for the drawings; the marks belong to their owners. GitHub's and LinkedIn's marks are used only to link to the profiles, unmodified, in one colour, as their brand guidelines allow |
| `symbols.mjs` | The brand mark and the engineering symbols drawn for this site: first-angle projection, control loop, hex nut, offset reticle, kinematic chain, Braille cell, exploded plates, disc brake | the site's own |

Tools without a published logo (SOLIDWORKS, Fusion 360, MATLAB, Gazebo) are named in text only; no parent-company logo stands in for them.

Every symbol sits on a 24-unit grid with round caps and joins and takes a 1.75-unit stroke from CSS (`.icon`), so Lucide and the custom symbols read as one family.

```
node tools/icons/build-icons.mjs
```

rewrites the sprite between `<!-- icons:sprite -->` markers in `index.html` (every icon used as `<use href="#i-name">`, plus the map's icons listed in the script) and fills every inline `<svg data-icon="name">` in `index.html` and `404.html` with that icon's drawing; inline icons are the ones whose parts animate.

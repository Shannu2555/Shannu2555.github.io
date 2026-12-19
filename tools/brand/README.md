# The mark

A registration cross, where the robot was told to stop, and a vermilion ring, where it actually
stopped, offset by the measured error. It is the site's thesis in one symbol: build the robot,
then check where it really ended up.

- Geometry (48-unit grid): cross `M24 5V43M5 24H43`, stroke 3.2; ring centre (28.5, 28.5),
  radius 12, stroke 3.6. Defined once in `tools/icons/symbols.mjs`.
- Colour: ink `#121418`, signal `#FF4B1F` (signal ink `#C8310E` for text on light), porcelain `#E9E6E0`.
- Clear space: one ring radius. Printed or still, the ring always sits offset; it settles onto the
  cross only as an interaction (hover in the heads-up bar, the loader's final moment).
- Always set beside the full name, never as a stand-in for it.

```
npm run dev
node tools/brand/render-brand.mjs
```

renders, with the site's own fonts: `public/favicon.svg` (switches to a light cross in dark mode),
`public/favicon.ico` (16, 32, 48), `public/apple-touch-icon.png`, `public/icon-192.png`,
`public/icon-512.png`, `public/icon-maskable-512.png`, `public/og.png` (the social card over a
capture of the live hero scene), and `kit/` for documents and the résumé: the mark as SVG
(colour, ink, white) and a 1024 px PNG, the horizontal lockup (dark and light), and the brand sheet.

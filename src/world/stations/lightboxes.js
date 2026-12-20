// Built by hand: the photographs of each build as backlit transparencies in light boxes along
// the line, in late-afternoon light. As the reel of builds slides sideways the camera trucks
// past the boxes in step with it, and the box for the build being read glows brightest.
import * as THREE from "three";
import { PALETTE } from "../../palette.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const PHOTOS = [
  ["/img/build-six-axis-arm.webp", 404 / 720],
  ["/img/build-humanoid.webp", 720 / 594],
  ["/img/build-spider-q.webp", 720 / 404],
  [null, 420 / 260],
  ["/img/build-road-profile.webp", 1280 / 720],
  ["/img/build-tap.webp", 720 / 1280],
];
const SPACING = 2.7;

function diagramTexture() {
  const c = document.createElement("canvas");
  c.width = 840;
  c.height = 520;
  const g = c.getContext("2d");
  g.fillStyle = PALETTE.night;
  g.fillRect(0, 0, 840, 520);
  g.strokeStyle = "rgba(255,255,255,0.06)";
  for (let x = 0; x < 840; x += 28) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 520);
    g.stroke();
  }
  for (let y = 0; y < 520; y += 28) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(840, y);
    g.stroke();
  }
  g.strokeStyle = "#f3f1ec";
  g.lineWidth = 3;
  g.font = '500 30px "Archivo Variable", system-ui, sans-serif';
  g.fillStyle = "#f3f1ec";
  ["Tilt", "Speak", "Press"].forEach((label, n) => g.fillText(label, 40, 130 + n * 140));
  g.beginPath();
  g.moveTo(240, 120);
  g.lineTo(272, 120);
  g.lineTo(272, 400);
  g.lineTo(240, 400);
  g.moveTo(272, 260);
  g.lineTo(300, 260);
  g.stroke();
  g.strokeRect(304, 206, 176, 108);
  g.strokeRect(636, 206, 172, 108);
  g.fillText("Phone", 346, 270);
  g.fillText("Arduino", 664, 270);
  g.strokeStyle = PALETTE.brassLight;
  g.setLineDash([10, 8]);
  g.beginPath();
  g.moveTo(484, 260);
  g.lineTo(624, 260);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function create(ctx, station) {
  const { mats, quality } = ctx;
  const group = new THREE.Group();
  group.position.copy(station.center);
  const loader = new THREE.TextureLoader();
  const frameDepth = 0.08;
  const boxes = PHOTOS.map(([src, aspect], i) => {
    const height = aspect >= 1 ? 1.5 / Math.max(1, aspect / 1.15) + 0.35 : 2.1;
    const width = height * aspect;
    const box = new THREE.Group();
    box.position.set(-6.4 + i * SPACING, 0, -2.2 - (i % 2) * 0.45);
    box.rotation.y = 0.12 - (i % 3) * 0.06;
    const frame = new THREE.Mesh(new RoundedBoxGeometry(width + 0.12, height + 0.12, frameDepth, 2, 0.02), mats.aluminium);
    frame.position.y = height / 2 + 0.34;
    const material = new THREE.MeshBasicMaterial({ color: "#8a8178", toneMapped: false });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    photo.position.set(0, frame.position.y, frameDepth / 2 + 0.002);
    if (src) {
      loader.load(src, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        // the photos are seen small and at an angle: full anisotropic filtering keeps their detail from shimmering
        texture.anisotropy = quality.tier === "low" ? 1 : quality.tier === "mid" ? 4 : ctx.renderer.capabilities.getMaxAnisotropy();
        material.map = texture;
        material.needsUpdate = true;
        // upload the photo now and let the next pause compile the textured shader, instead of both
        // happening on the first frame the light box is seen
        ctx.renderer.initTexture(texture);
        station.warm = false;
      });
    } else {
      material.map = diagramTexture();
    }
    const foot = new THREE.Mesh(new RoundedBoxGeometry(Math.min(1.2, width * 0.7), 0.06, 0.42, 2, 0.02), mats.graphite);
    foot.position.y = 0.03;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 16), mats.graphite);
    post.position.y = 0.2;
    frame.castShadow = true;
    foot.castShadow = true;
    foot.receiveShadow = true;
    box.add(frame, photo, foot, post);
    group.add(box);
    return { box, material, glow: 0 };
  });
  const track = new THREE.Vector3();
  const white = new THREE.Color("#ffffff");
  const dim = new THREE.Color("#8a8178");
  return {
    group,
    track,
    update(dt, time, st) {
      const hold = st.holds?.builds ?? 0;
      // the camera trucks along the row in step with the reel
      track.set(hold * SPACING * (PHOTOS.length - 1) * 0.92, 0, 0);
      const current = Math.round(hold * (PHOTOS.length - 1));
      boxes.forEach((b, i) => {
        const target = st.focus * (i === current ? 1 : 0.45);
        b.glow += (target - b.glow) * (1 - Math.exp(-dt * 4));
        // steady backlight: a modulated light box reads as flicker on screen
        b.material.color.copy(dim).lerp(white, Math.min(1, b.glow));
      });
    },
  };
}

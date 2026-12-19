// Experience: one surveyor's pylon per role or team, planted beside the line in time order,
// each with its dates on a plaque. The camera looks down the row as the timeline scrolls.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const ENTRIES = [
  ["July–October 2024", "Team Vegam"],
  ["2025 season", "Amrita Robotics"],
  ["2025", "The Robotics Society hackathon"],
  ["May 2025 – February 2026", "Team Odyssey"],
  ["December 2025 – January 2026", "Starfetch Innovations"],
  ["May–July 2026", "CESS Dynamics"],
];

function plaqueTexture(when, who) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#f4f1ec";
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#ff4b1f";
  g.fillRect(0, 0, 12, 256);
  g.fillStyle = "#15171b";
  g.font = '600 40px "Archivo Variable", system-ui, sans-serif';
  g.fillText(who, 40, 110, 450);
  g.fillStyle = "#5b6068";
  g.font = '400 26px "Martian Mono Variable", ui-monospace, monospace';
  g.fillText(when.toUpperCase(), 40, 170, 450);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export async function create(ctx, station) {
  const { mats } = ctx;
  try {
    await document.fonts.ready;
  } catch {
    /* plaques fall back to system faces */
  }
  const group = new THREE.Group();
  group.position.copy(station.center);
  const poleGeometry = new THREE.CylinderGeometry(0.035, 0.035, 2.2, 16);
  const bandGeometry = new THREE.CylinderGeometry(0.037, 0.037, 0.25, 16);
  const plaqueGeometry = new RoundedBoxGeometry(1.2, 0.6, 0.04, 2, 0.015);
  const pylons = [];
  ENTRIES.forEach(([when, who], n) => {
    const pylon = new THREE.Group();
    pylon.position.set(-12 + n * 4.8, 0, -0.9 + (n % 2) * 0.4);
    const pole = new THREE.Mesh(poleGeometry, mats.porcelain);
    pole.position.y = 1.1;
    pylon.add(pole);
    for (let b = 0; b < 4; b++) {
      const band = new THREE.Mesh(bandGeometry, mats.signal);
      band.position.y = 0.2 + b * 0.5;
      pylon.add(band);
    }
    const material = new THREE.MeshStandardMaterial({ map: plaqueTexture(when, who), roughness: 0.6 });
    const plaque = new THREE.Mesh(plaqueGeometry, [mats.graphite, mats.graphite, mats.graphite, mats.graphite, material, mats.graphite]);
    plaque.position.set(0.66, 1.75, 0);
    plaque.rotation.y = -0.25;
    pylon.add(plaque);
    pylon.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    group.add(pylon);
    pylons.push(pylon);
  });
  return {
    group,
    update(dt, time, st) {
      pylons.forEach((p, n) => {
        const rise = THREE.MathUtils.clamp(st.focus * 1.6 - n * 0.08, 0, 1);
        p.scale.y = 0.0001 + rise;
      });
    },
  };
}

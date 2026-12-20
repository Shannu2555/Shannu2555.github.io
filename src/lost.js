// The "not found" page: a robot that has lost its localisation. Each arrow is one guess of a
// particle filter; pointing at the floor gives it a landmark and the guesses converge.
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/martian-mono/wdth.css";
import "./styles.css";
import * as THREE from "three";
import { PALETTE } from "./palette.js";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.querySelector("[data-lost-world]");
const readout = document.querySelector("[data-lost-readout]");

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 9.5, 8.5);
  camera.lookAt(0, 0, 0.6);
  scene.add(new THREE.HemisphereLight("#ffffff", "#a3ada8", 2.2));

  const grid = new THREE.GridHelper(24, 48, "#9fa9a5", "#c3ccc8");
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  scene.add(grid);

  const COUNT = 520;
  const arrow = new THREE.ConeGeometry(0.06, 0.2, 3);
  arrow.rotateZ(-Math.PI / 2);
  const particles = new THREE.InstancedMesh(arrow, new THREE.MeshBasicMaterial({ color: PALETTE.prussian, transparent: true, opacity: 0.75 }), COUNT);
  scene.add(particles);
  const state = Array.from({ length: COUNT }, () => ({
    x: (Math.random() - 0.5) * 16,
    z: (Math.random() - 0.5) * 9,
    heading: Math.random() * Math.PI * 2,
  }));
  const target = new THREE.Vector3(0, 0, 0);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.33, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PALETTE.brass, transparent: true, opacity: 0 }));
  marker.position.y = 0.01;
  scene.add(marker);

  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let lastMove = -10;
  const onMove = (event) => {
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    raycaster.ray.intersectPlane(plane, target);
    lastMove = performance.now() / 1000;
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerdown", onMove);

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let confidence = 0;
  let last = performance.now() / 1000;
  let shownText = "";

  const frame = () => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - last);
    last = now;
    const observing = now - lastMove < 1.6;
    let spread = 0;
    for (const particle of state) {
      if (observing) {
        // resample toward the landmark: guesses far from it lose weight and move closer
        particle.x += (target.x - particle.x) * dt * 1.6 + (Math.random() - 0.5) * dt * 0.8;
        particle.z += (target.z - particle.z) * dt * 1.6 + (Math.random() - 0.5) * dt * 0.8;
        const heading = Math.atan2(-(target.z - particle.z), target.x - particle.x);
        particle.heading += Math.atan2(Math.sin(heading - particle.heading), Math.cos(heading - particle.heading)) * dt * 2;
      } else {
        // no observations: motion noise spreads the guesses again
        particle.heading += (Math.random() - 0.5) * dt * 3;
        particle.x += Math.cos(particle.heading) * dt * 0.6;
        particle.z -= Math.sin(particle.heading) * dt * 0.6;
        if (Math.abs(particle.x) > 8) particle.heading = Math.PI - particle.heading;
        if (Math.abs(particle.z) > 4.5) particle.heading = -particle.heading;
      }
      spread += Math.hypot(particle.x - target.x, particle.z - target.z);
    }
    spread /= state.length;
    const goal = observing ? THREE.MathUtils.clamp(1 - spread / 3, 0, 1) : 0;
    confidence += (goal - confidence) * dt * 2.5;
    state.forEach((particle, i) => {
      p.set(particle.x, 0.08, particle.z);
      q.setFromAxisAngle(up, particle.heading);
      m.compose(p, q, s);
      particles.setMatrixAt(i, m);
    });
    particles.instanceMatrix.needsUpdate = true;
    marker.position.set(target.x, 0.01, target.z);
    marker.material.opacity = observing ? 0.9 : Math.max(0, marker.material.opacity - dt);
    const percent = Math.round(confidence * 100);
    // with no new observation the estimate decays as the guesses diffuse: say so, rather than
    // calling a still-confident estimate "spread"
    const text = observing
      ? percent > 90
        ? `Localised · confidence ${percent} %`
        : `Converging on your landmark · confidence ${percent} %`
      : percent >= 15
        ? `Landmark out of sight · confidence ${percent} %`
        : `Particles spread · confidence ${percent} %`;
    if (readout && text !== shownText) {
      readout.textContent = text;
      shownText = text;
    }
    renderer.render(scene, camera);
    if (!reduced) requestAnimationFrame(frame);
  };
  frame();
}

try {
  start();
} catch (error) {
  console.warn("The particle view needs WebGL:", error);
}

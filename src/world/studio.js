// Image-based light for the whole world: a product-photography studio rendered once into a
// prefiltered environment map. A large overhead softbox, a long key strip, a fill card, a rim
// strip and a warm floor bounce inside a neutral sweep give rounded shells and machined metal
// the long, controlled highlights of a product photograph instead of a generic room.
import * as THREE from "three";

export function studioEnvironment(renderer) {
  const scene = new THREE.Scene();

  // the sweep: darker below the horizon, lighter above, as a vertex-coloured inner sphere
  const sweepGeometry = new THREE.SphereGeometry(20, 48, 24);
  const colors = [];
  // a bright cyclorama: metals keep their value instead of mirroring a dark floor
  const low = new THREE.Color("#66625c");
  const mid = new THREE.Color("#aaa69f");
  const high = new THREE.Color("#d2cec7");
  const c = new THREE.Color();
  const p = sweepGeometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 20;
    if (y < 0) c.copy(mid).lerp(low, Math.min(1, -y * 2.2));
    else c.copy(mid).lerp(high, Math.min(1, y * 1.4));
    colors.push(c.r, c.g, c.b);
  }
  sweepGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const sweep = new THREE.Mesh(sweepGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  scene.add(sweep);

  const panels = [];
  const panel = (width, height, intensity, color, position, target = [0, 0, 0]) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(...position);
    mesh.lookAt(...target);
    scene.add(mesh);
    panels.push(mesh);
  };
  panel(9, 9, 5.5, "#ffffff", [0, 12, 0]); // overhead bank
  panel(1.6, 10, 9, "#fff6ea", [-11, 4, 4]); // key strip, warm
  panel(6, 5, 1.6, "#eef3ff", [11, 3, 5]); // fill card, cool
  panel(1.2, 9, 7, "#ffffff", [2, 5, -12]); // rim strip
  panel(16, 16, 0.9, "#f3e6d2", [0, -9, 0]); // warm floor bounce

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.015);
  pmrem.dispose();
  sweepGeometry.dispose();
  sweep.material.dispose();
  for (const mesh of panels) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return target.texture;
}

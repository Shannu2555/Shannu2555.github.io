// The warehouse as a scale model: one block per occupied cell of the map slam_toolbox built,
// a wash over the floor the lidar has seen, and the true walls drawn in red underneath.
import * as THREE from "three";
import { decodeI16, decodeU8 } from "../data.js";
import { COLORS, flat, mergeGeometries, rectOutline, material } from "../gl/kit.js";

export const WALL_HEIGHT = 0.34;

export function buildWarehouse(data, { grow = false } = {}) {
  const group = new THREE.Group();
  group.position.set(-6, 0, 4); // centre the 12 m x 8 m floor on the origin

  const res = data.res;
  const [ox, oy] = data.origin;
  const t0 = data.mapping.t0;
  const snapshotT = data.snapshotT.map((t) => t - t0);
  const uniforms = { uTime: { value: grow ? -1 : 1e6 }, uRise: { value: 3.2 } };

  // ---------------------------------------------------------------- voxels
  const count = data.occ.i.length;
  const box = new THREE.BoxGeometry(res * 0.985, WALL_HEIGHT, res * 0.985);
  const born = new Float32Array(count);
  const mesh = new THREE.InstancedMesh(box, material("bone"), count);
  const m = new THREE.Matrix4();
  for (let n = 0; n < count; n++) {
    const i = data.occ.i[n];
    const j = data.occ.j[n];
    m.makeTranslation(ox + (j + 0.5) * res, WALL_HEIGHT / 2, -(oy + (i + 0.5) * res));
    mesh.setMatrixAt(n, m);
    born[n] = snapshotT[data.occ.k[n]] + (((i * 7 + j * 13) % 10) / 10) * 1.6;
  }
  box.setAttribute("aBorn", new THREE.InstancedBufferAttribute(born, 1));
  const growChunk = /* glsl */ `
    float g = clamp((uTime - aBorn) / uRise, 0.0, 1.0);
    g = 1.0 - pow(1.0 - g, 3.0);
    transformed.y = -${(WALL_HEIGHT / 2).toFixed(4)} + (transformed.y + ${(WALL_HEIGHT / 2).toFixed(4)}) * g;
    if (g <= 0.0) transformed.y -= 0.05;
  `;
  const header = /* glsl */ `
    attribute float aBorn;
    uniform float uTime;
    uniform float uRise;
  `;
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRise = uniforms.uRise;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${header}\nvarying vec2 vBoxUv;\nvarying float vTop;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${growChunk}\nvBoxUv = uv;\nvTop = step(0.5, normal.y);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vBoxUv;\nvarying float vTop;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         float edgeDist = min(min(vBoxUv.x, 1.0 - vBoxUv.x), min(vBoxUv.y, 1.0 - vBoxUv.y));
         diffuseColor.rgb *= 1.0 - vTop * 0.11 * (1.0 - smoothstep(0.0, 0.16, edgeDist));`,
      );
  };
  mesh.material.customProgramCacheKey = () => "voxel-grow";
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uRise = uniforms.uRise;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${header}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${growChunk}`);
  };
  depth.customProgramCacheKey = () => "voxel-grow-depth";
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);

  // ---------------------------------------------------------------- explored floor
  const seenRaw = decodeU8(data.seen); // value = first snapshot index + 1, 0 = never seen
  const maxT = snapshotT[snapshotT.length - 1] + 2;
  const seen = new Uint8Array(seenRaw.length);
  for (let n = 0; n < seenRaw.length; n++) {
    const k = seenRaw[n];
    seen[n] = k === 0 ? 0 : 1 + Math.round((snapshotT[k - 1] / maxT) * 254);
  }
  const seenTexture = new THREE.DataTexture(seen, data.cols, data.rows, THREE.RedFormat, THREE.UnsignedByteType);
  seenTexture.magFilter = THREE.NearestFilter;
  seenTexture.minFilter = THREE.NearestFilter;
  seenTexture.needsUpdate = true;
  const width = data.cols * res;
  const depthM = data.rows * res;
  const floorMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSeen: { value: seenTexture }, uTime: uniforms.uTime, uMaxT: { value: maxT }, uOrigin: { value: new THREE.Vector2(ox, oy) }, uSize: { value: new THREE.Vector2(width, depthM) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSeen;
      uniform float uTime;
      uniform float uMaxT;
      uniform vec2 uOrigin;
      uniform vec2 uSize;
      varying vec2 vUv;
      void main() {
        float s = texture2D(uSeen, vUv).r * 255.0;
        if (s < 0.5) discard;
        float born = (s - 1.0) / 254.0 * uMaxT;
        float a = smoothstep(born, born + 2.5, uTime);
        vec2 world = uOrigin + vUv * uSize;
        vec2 cell = world / 0.5;
        vec2 grid = abs(fract(cell - 0.5) - 0.5) / fwidth(cell);
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        float alpha = (0.07 + 0.09 * line) * a;
        gl_FragColor = vec4(0.09, 0.085, 0.08, alpha);
      }`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depthM), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ox + width / 2, 0.001, -(oy + depthM / 2));
  floor.renderOrder = 0;
  group.add(floor);

  // ---------------------------------------------------------------- true walls (ground truth)
  const walls = new THREE.Mesh(
    mergeGeometries(data.trueBoxes.map(([x0, y0, x1, y1]) => rectOutline(x0, y0, x1, y1, 0.028, 0.004))),
    flat(COLORS.vermilion),
  );
  walls.renderOrder = 1;
  group.add(walls);

  return {
    group,
    voxels: mesh,
    uniforms,
    snapshotT,
    born,
    mappingDuration: snapshotT[snapshotT.length - 1],
    mappingPath: decodeI16(data.mapping.path),
    runPath: (name) => decodeI16(data.runs[name].path),
  };
}

/** Occupancy grid of the true walls (5 cm cells) for drawing lidar rays. */
export function trueGrid(data) {
  const res = 0.05;
  const cols = 240;
  const rows = 160;
  const grid = new Uint8Array(cols * rows);
  for (const [x0, y0, x1, y1] of data.trueBoxes) {
    for (let i = Math.round(y0 / res); i < Math.round(y1 / res); i++) {
      for (let j = Math.round(x0 / res); j < Math.round(x1 / res); j++) grid[i * cols + j] = 1;
    }
  }
  return {
    cast(x, y, angle, maxRange = 8) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      for (let d = 0.12; d < maxRange; d += 0.025) {
        const px = x + dx * d;
        const py = y + dy * d;
        const j = Math.floor(px / res);
        const i = Math.floor(py / res);
        if (i < 0 || j < 0 || i >= rows || j >= cols) return d;
        if (grid[i * cols + j]) return d;
      }
      return maxRange;
    },
  };
}

// Shared building blocks for the scale-model figures: palette, materials, lighting,
// shadow catcher, ribbons and tubes along recorded paths, a small differential-drive robot,
// and HTML labels pinned to 3D points.
import * as THREE from "three";
import { PALETTE } from "../palette.js";

// colours by what they mean in a figure (see src/palette.js)
export const COLORS = {
  paper: "#e6e9e4",
  bone: "#efefeb",
  boneShade: "#d6dad4",
  ink: PALETTE.ink,
  graphite: "#59636d",
  truth: PALETTE.brass, // ground truth, the measured result, the featured run
  intent: PALETTE.prussian, // the plan, the robot's estimate, its perception, the simulation
  intentPale: PALETTE.prussianPale, // a raw estimate before fusion
  error: PALETTE.madder, // deviation between intent and reality
  verified: PALETTE.verdigris, // within tolerance
  ice: "#d3e2ea",
};

/** Map-plane (x, y) to three.js space: x right, y up the page becomes -z, h is height. */
export function P(x, y, h = 0) {
  return new THREE.Vector3(x, h, -y);
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function material(kind, overrides = {}) {
  switch (kind) {
    case "bone":
      return new THREE.MeshStandardMaterial({ color: COLORS.bone, roughness: 0.93, metalness: 0, ...overrides });
    case "ink":
      return new THREE.MeshStandardMaterial({ color: COLORS.ink, roughness: 0.62, metalness: 0.05, ...overrides });
    case "truth":
      return new THREE.MeshStandardMaterial({ color: COLORS.truth, roughness: 0.6, metalness: 0, ...overrides });
    case "intent":
      return new THREE.MeshStandardMaterial({ color: COLORS.intent, roughness: 0.55, metalness: 0, ...overrides });
    default:
      throw new Error(`unknown material ${kind}`);
  }
}

let flatLayer = 0;

/**
 * A flat overlay (route, tape, trace, mark, wash) lying on a surface. Each one is pulled toward
 * the camera by a small depth bias, a little more for every overlay made after it, so overlays
 * stack the same way every frame instead of fighting the surface or each other in the depth buffer.
 */
export function flat(color, opacity = 1, extra = {}) {
  flatLayer = (flatLayer + 1) % 8;
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2 - flatLayer,
    ...extra,
  });
}

/**
 * Soft studio daylight: a warm key light that casts the model's shadow onto the page,
 * a sky/ground hemisphere fill and a cool rim. `span` is the size of the shadowed area.
 */
export function addRig(scene, { span = 14, center = new THREE.Vector3(), mapSize = 2048, keyIntensity = 2.2, hemi = 1.5, from = [-0.45, 0.95, 0.6] } = {}) {
  const hemiLight = new THREE.HemisphereLight("#fbfaf8", "#b3aa9c", hemi);
  scene.add(hemiLight);

  const key = new THREE.DirectionalLight("#fff8ef", keyIntensity);
  key.position.set(center.x + from[0] * span, center.y + from[1] * span, center.z + from[2] * span);
  key.target.position.copy(center);
  key.castShadow = true;
  key.shadow.mapSize.set(mapSize, mapSize);
  const half = span * 0.62;
  Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: span * 3 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 4;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight("#dfe7ff", 0.45);
  rim.position.set(center.x + span * 0.6, center.y + span * 0.5, center.z - span * 0.7);
  scene.add(rim);
  return { key, hemiLight, rim };
}

/** Transparent plane that only shows the model's shadow, so the figure sits on the page itself. */
export function shadowCatcher(width, depth, { color = "#3a2a1c", opacity = 0.2, y = 0 } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.ShadowMaterial({ color, opacity, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  return mesh;
}

/**
 * Flat ribbon lying on the ground along a 2D polyline (map coordinates).
 * Six indices per segment, so `geometry.setDrawRange(0, segments * 6)` draws a prefix of the path.
 */
export function ribbonGeometry(points, width = 0.03, y = 0.002) {
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const half = width / 2;
  for (let i = 0; i < n; i++) {
    const [x, z] = [points[i][0], -points[i][1]];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = -(next[1] - prev[1]);
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // left normal in the ground plane
    const nx = -dz * half;
    const nz = dx * half;
    positions.set([x + nx, y, z + nz, x - nx, y, z - nz], i * 6);
  }
  const index = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.userData.segments = n - 1;
  return geometry;
}

/** Dashed version of ribbonGeometry, merged into one geometry. */
export function dashedRibbonGeometry(points, { width = 0.025, dash = 0.12, gap = 0.08, y = 0.002 } = {}) {
  const pieces = [];
  let current = [];
  let travelled = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) travelled += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    const phase = travelled % (dash + gap);
    if (phase < dash) {
      current.push(points[i]);
    } else if (current.length) {
      if (current.length > 1) pieces.push(current);
      current = [];
    }
  }
  if (current.length > 1) pieces.push(current);
  const geometries = pieces.map((piece) => ribbonGeometry(piece, width, y));
  return mergeGeometries(geometries);
}

/** Vertical "curtain" standing along a path; heights[i] is the curtain height at points[i]. */
export function curtainGeometry(points, heights) {
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n; i++) {
    const [x, y] = points[i];
    positions.set([x, 0.001, -y, x, Math.max(0.001, heights[i]), -y], i * 6);
  }
  const index = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Polyline along the top edge of a curtain, as a thin ribbon facing up. */
export function lineGeometry(points3) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points3);
  return geometry;
}

/**
 * Tube along a 3D polyline using parallel-transport frames, one ring per sample,
 * so draw ranges map directly to recorded samples.
 */
export function tubeGeometry(points3, radius = 0.02, radial = 6) {
  const n = points3.length;
  const positions = new Float32Array(n * radial * 3);
  const normals = new Float32Array(n * radial * 3);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = points3[Math.max(0, i - 1)];
    const b = points3[Math.min(n - 1, i + 1)];
    tangent.subVectors(b, a);
    if (tangent.lengthSq() < 1e-12) tangent.copy(prevTangent.lengthSq() ? prevTangent : new THREE.Vector3(1, 0, 0));
    tangent.normalize();
    if (i === 0) {
      tmp.set(0, 1, 0);
      if (Math.abs(tangent.dot(tmp)) > 0.9) tmp.set(1, 0, 0);
      normal.crossVectors(tangent, tmp).normalize();
    } else {
      // rotate previous normal onto the new tangent
      const axis = tmp.crossVectors(prevTangent, tangent);
      const s = axis.length();
      if (s > 1e-6) {
        axis.normalize();
        const angle = Math.asin(clamp(s, -1, 1));
        normal.applyAxisAngle(axis, angle);
      }
    }
    binormal.crossVectors(tangent, normal).normalize();
    normal.crossVectors(binormal, tangent).normalize();
    prevTangent.copy(tangent);
    for (let r = 0; r < radial; r++) {
      const theta = (r / radial) * Math.PI * 2;
      const cx = Math.cos(theta);
      const sx = Math.sin(theta);
      const nx = cx * normal.x + sx * binormal.x;
      const ny = cx * normal.y + sx * binormal.y;
      const nz = cx * normal.z + sx * binormal.z;
      const k = (i * radial + r) * 3;
      positions[k] = points3[i].x + radius * nx;
      positions[k + 1] = points3[i].y + radius * ny;
      positions[k + 2] = points3[i].z + radius * nz;
      normals[k] = nx;
      normals[k + 1] = ny;
      normals[k + 2] = nz;
    }
  }
  const index = [];
  for (let i = 0; i < n - 1; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * radial + r;
      const b = i * radial + ((r + 1) % radial);
      const c = (i + 1) * radial + r;
      const d = (i + 1) * radial + ((r + 1) % radial);
      index.push(a, b, c, b, d, c); // counter-clockwise seen from outside, matching the normals
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(index);
  geometry.userData.indicesPerSample = radial * 6;
  return geometry;
}

/** Outline of an axis-aligned rectangle as a ribbon loop (map coordinates). */
export function rectOutline(x0, y0, x1, y1, width = 0.025, y = 0.003) {
  return ribbonGeometry([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], width, y);
}

export function circlePoints(cx, cy, r, steps = 64) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

export function mergeGeometries(geometries) {
  let vertexCount = 0;
  let indexCount = 0;
  for (const g of geometries) {
    vertexCount += g.attributes.position.count;
    indexCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(vertexCount * 3);
  const hasNormals = geometries.every((g) => g.attributes.normal);
  const normals = hasNormals ? new Float32Array(vertexCount * 3) : null;
  const index = new Uint32Array(indexCount);
  let vOffset = 0;
  let iOffset = 0;
  for (const g of geometries) {
    positions.set(g.attributes.position.array, vOffset * 3);
    if (normals) normals.set(g.attributes.normal.array, vOffset * 3);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) index[iOffset + i] = g.index.array[i] + vOffset;
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) index[iOffset + i] = i + vOffset;
      iOffset += g.attributes.position.count;
    }
    vOffset += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  if (normals) merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}

/**
 * A small differential-drive robot in the scale-model style.
 * `radius` is the footprint radius in metres; the robot faces +x in its own frame.
 */
export function makeRobot({ radius = 0.2, accent = COLORS.truth, body = "bone", ghost = false } = {}) {
  const group = new THREE.Group();
  const r = radius;
  const mats = ghost
    ? {
        body: new THREE.MeshStandardMaterial({ color: COLORS.intent, roughness: 0.3, transparent: true, opacity: 0.28, depthWrite: false }),
        dark: new THREE.MeshStandardMaterial({ color: COLORS.intent, roughness: 0.3, transparent: true, opacity: 0.4, depthWrite: false }),
        accent: new THREE.MeshStandardMaterial({ color: COLORS.intent, roughness: 0.3, transparent: true, opacity: 0.55, depthWrite: false }),
      }
    : { body: material(body), dark: material("ink"), accent: material("truth", { color: accent }) };

  const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.32, 40), mats.body);
  base.position.y = r * 0.16 + r * 0.12;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, r * 0.07, 40), mats.body);
  plate.position.y = r * 0.78;
  const standoffGeometry = new THREE.CylinderGeometry(r * 0.035, r * 0.035, r * 0.36, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const s = new THREE.Mesh(standoffGeometry, mats.dark);
    s.position.set(Math.cos(a) * r * 0.7, r * 0.56, Math.sin(a) * r * 0.7);
    group.add(s);
  }
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.26, r * 0.28, r * 0.24, 28), mats.dark);
  lidar.position.y = r * 0.94;
  const lidarCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.05, 24), mats.body);
  lidarCap.position.y = r * 1.08;
  const wheelGeometry = new THREE.CylinderGeometry(r * 0.27, r * 0.27, r * 0.14, 24);
  wheelGeometry.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(wheelGeometry, mats.dark);
    wheel.position.set(0, r * 0.27, side * r * 0.93);
    group.add(wheel);
  }
  // heading arrow on the top plate
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(r * 0.82, 0);
  arrowShape.lineTo(r * 0.42, r * 0.22);
  arrowShape.lineTo(r * 0.42, -r * 0.22);
  arrowShape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), mats.accent);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.y = r * 0.82;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.003, r * 1.003, r * 0.07, 40, 1, true), mats.accent);
  band.position.y = r * 0.36;

  group.add(base, plate, lidar, lidarCap, arrow, band);
  group.traverse((o) => {
    if (o.isMesh && !ghost) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.userData.lidar = lidarCap;
  return group;
}

/** Set a robot's pose from map coordinates and heading (radians, counter-clockwise from +x). */
export function placeRobot(robot, x, y, yaw) {
  robot.position.set(x, 0, -y);
  robot.rotation.y = yaw;
}

/** Interpolate a packed [x, y, (yaw)] sample array at fractional index f. */
export function samplePath(array, width, f) {
  const count = array.length / width;
  const i = clamp(Math.floor(f), 0, count - 1);
  const j = Math.min(count - 1, i + 1);
  const t = clamp(f - i, 0, 1);
  const out = [];
  for (let k = 0; k < width; k++) out.push(lerp(array[i * width + k], array[j * width + k], t));
  return out;
}

/**
 * HTML labels positioned over the canvas. Each label follows a 3D point.
 */
export class Labels {
  constructor(container) {
    this.container = container;
    this.items = new Set();
    this.v = new THREE.Vector3();
  }

  add(html, className = "") {
    const el = document.createElement("div");
    el.className = `tag ${className}`.trim();
    el.innerHTML = html;
    el.setAttribute("aria-hidden", "true");
    this.container.appendChild(el);
    const item = { el, position: new THREE.Vector3(), visible: true, offsetX: 0, offsetY: 0 };
    this.items.add(item);
    return item;
  }

  update(camera, width, height) {
    for (const item of this.items) {
      if (!item.visible) {
        item.el.style.opacity = "0";
        continue;
      }
      this.v.copy(item.position).project(camera);
      const behind = this.v.z > 1;
      const x = (this.v.x * 0.5 + 0.5) * width + item.offsetX;
      const y = (-this.v.y * 0.5 + 0.5) * height + item.offsetY;
      item.el.style.opacity = behind ? "0" : "";
      item.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  dispose() {
    for (const item of this.items) item.el.remove();
    this.items.clear();
  }
}

/** Position a camera on a sphere around `target`. Angles in radians. */
export function orbit(camera, target, radius, azimuth, elevation) {
  const ce = Math.cos(elevation);
  camera.position.set(
    target.x + radius * ce * Math.sin(azimuth),
    target.y + radius * Math.sin(elevation),
    target.z + radius * ce * Math.cos(azimuth),
  );
  camera.lookAt(target);
}

/**
 * Distance at which every corner of `box` fits inside `fill` of the frame when the camera
 * orbits `target` at the given angles. Iterates because perspective is not linear in distance.
 */
export function fitRadius(camera, target, shape, azimuth, elevation, fill = 0.9) {
  let corners = shape;
  if (shape.isBox3) {
    corners = [];
    for (const x of [shape.min.x, shape.max.x]) {
      for (const y of [shape.min.y, shape.max.y]) {
        for (const z of [shape.min.z, shape.max.z]) corners.push(new THREE.Vector3(x, y, z));
      }
    }
  }
  const v = new THREE.Vector3();
  const span = new THREE.Box3().setFromPoints(corners);
  let radius = span.getSize(v).length() * 1.5 + 1;
  camera.updateProjectionMatrix();
  for (let i = 0; i < 8; i++) {
    orbit(camera, target, radius, azimuth, elevation);
    camera.updateMatrixWorld(true);
    let extent = 0;
    for (const c of corners) {
      v.copy(c).project(camera);
      if (v.z > 1) extent = Math.max(extent, 4);
      extent = Math.max(extent, Math.abs(v.x), Math.abs(v.y));
    }
    radius *= Math.max(0.2, extent / fill);
  }
  return radius;
}

export function disposeTree(root) {
  root.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    const mats = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const m of mats) {
      for (const value of Object.values(m)) if (value && value.isTexture) value.dispose();
      m.dispose();
    }
  });
}

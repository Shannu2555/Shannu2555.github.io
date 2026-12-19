// Shared materials: painted castings, graphite housings, brushed aluminium, anodised parts,
// cable rubber, signal paint and glass. Created once and reused by every station.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const PALETTE = {
  porcelain: "#ece9e3",
  porcelainShade: "#d9d4cb",
  graphite: "#2a2d33",
  ink: "#15171b",
  steel: "#8f969f",
  aluminium: "#c9ced4",
  signal: "#ff4b1f",
  signalDeep: "#d8380f",
  cobalt: "#2e5bff",
  cobaltPale: "#a9bdeb",
  wood: "#d8c3a2",
};

let cache = null;

export function materials(quality) {
  if (cache) return cache;
  const physical = quality?.tier !== "low";
  const paint = (color, extra = {}) =>
    physical
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, ...extra })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0, ...extra });
  cache = {
    porcelain: paint(PALETTE.porcelain),
    porcelainMatte: new THREE.MeshStandardMaterial({ color: PALETTE.porcelain, roughness: 0.72, metalness: 0 }),
    plinth: new THREE.MeshStandardMaterial({ color: "#e4e0d8", roughness: 0.62, metalness: 0 }),
    graphite: new THREE.MeshStandardMaterial({ color: PALETTE.graphite, roughness: 0.48, metalness: 0.3 }),
    ink: new THREE.MeshStandardMaterial({ color: PALETTE.ink, roughness: 0.42, metalness: 0.45 }),
    anodised: new THREE.MeshStandardMaterial({ color: "#1d2025", roughness: 0.3, metalness: 0.75 }),
    aluminium: new THREE.MeshStandardMaterial({ color: PALETTE.aluminium, roughness: 0.26, metalness: 1.0 }),
    steel: new THREE.MeshStandardMaterial({ color: "#a7adb4", roughness: 0.32, metalness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1c1e22", roughness: 0.85, metalness: 0 }),
    signal: paint(PALETTE.signal, { roughness: 0.4 }),
    cobalt: new THREE.MeshStandardMaterial({ color: PALETTE.cobalt, roughness: 0.45, metalness: 0.05 }),
    emitter: new THREE.MeshBasicMaterial({ color: "#ff6a3d", toneMapped: false }),
    beam: new THREE.MeshBasicMaterial({ color: "#ff5a2a", transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    glass: physical
      ? new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.08, metalness: 0, transmission: quality?.tier === "high" ? 1 : 0, transparent: quality?.tier !== "high", opacity: quality?.tier === "high" ? 1 : 0.28, thickness: 0.08, ior: 1.45, envMapIntensity: 1.2 })
      : new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1, transparent: true, opacity: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ color: PALETTE.wood, roughness: 0.7, metalness: 0 }),
  };
  return cache;
}

/** Make every mesh in a tree cast and receive shadows. */
export function shadows(root, cast = true, receive = true) {
  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = cast;
      object.receiveShadow = receive;
    }
  });
  return root;
}

/**
 * Merge the static meshes under `container` into one mesh per material, without crossing
 * into nodes that move on their own (`moving`). Cuts draw calls for bolts, ticks and housings.
 */
export function mergeStatic(container, moving = new Set()) {
  container.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(container.matrixWorld).invert();
  const relative = new THREE.Matrix4();
  const buckets = new Map();
  const visit = (node) => {
    for (const child of [...node.children]) {
      if (moving.has(child)) continue;
      if (child.isMesh && !child.children.length && !child.geometry.morphAttributes?.position) {
        const bucket = buckets.get(child.material) || { geometries: [], meshes: [], cast: child.castShadow, receive: child.receiveShadow };
        relative.multiplyMatrices(inverse, child.matrixWorld);
        let geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
        for (const name of Object.keys(geometry.attributes)) if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
        if (!geometry.attributes.normal) geometry.computeVertexNormals();
        geometry.applyMatrix4(relative);
        bucket.geometries.push(geometry);
        bucket.meshes.push(child);
        buckets.set(child.material, bucket);
      } else if (!child.isMesh) {
        visit(child);
      }
    }
  };
  visit(container);
  for (const [material, bucket] of buckets) {
    if (bucket.meshes.length < 2) {
      bucket.geometries.forEach((g) => g.dispose());
      continue;
    }
    const merged = new THREE.Mesh(mergeGeometries(bucket.geometries, false), material);
    merged.castShadow = bucket.cast;
    merged.receiveShadow = bucket.receive;
    bucket.geometries.forEach((g) => g.dispose());
    for (const mesh of bucket.meshes) mesh.removeFromParent();
    container.add(merged);
  }
}

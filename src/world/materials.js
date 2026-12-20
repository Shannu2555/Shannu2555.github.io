// Shared materials: painted castings, graphite housings, brushed aluminium, anodised parts,
// cable rubber, accent paint and glass. Created once and reused by every station.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// physical finishes; the accent and intent paints are the brass and Prussian of src/palette.js as enamels
const FINISH = {
  porcelain: "#ecece8",
  graphite: "#2a313a",
  ink: "#151c26",
  aluminium: "#c9ced4",
  accent: "#b08327",
  intent: "#2c4a7a",
  wood: "#d8c3a2",
};

let cache = null;

/**
 * Micro-surface for physically based materials: a bump from a 3D value-noise field evaluated in
 * the object's own coordinates (so it neither stretches with UVs nor swims as parts move).
 * `scale` is features per metre, `strength` the slope it adds to the normal. Paint gets a faint
 * orange peel, anodising and castings a fine grain, rubber a coarse one.
 */
export function microSurface(material, { scale = 800, strength = 0.03, key = "micro" } = {}) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    shader.uniforms.uMicroScale = { value: scale };
    shader.uniforms.uMicroStrength = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMicroPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMicroPos = transformed;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vMicroPos;
        uniform mat4 modelMatrix;
        uniform float uMicroScale;
        uniform float uMicroStrength;
        float microHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        // value noise with its analytic gradient (quintic fade)
        vec4 microNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
          float a = microHash(i + vec3(0, 0, 0));
          float b = microHash(i + vec3(1, 0, 0));
          float c = microHash(i + vec3(0, 1, 0));
          float d = microHash(i + vec3(1, 1, 0));
          float e = microHash(i + vec3(0, 0, 1));
          float f1 = microHash(i + vec3(1, 0, 1));
          float g = microHash(i + vec3(0, 1, 1));
          float h = microHash(i + vec3(1, 1, 1));
          float k0 = a, k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = -a + b + c - d + e - f1 - g + h;
          float v = k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
          vec3 grad = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
          return vec4(v, grad);
        }`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 p = vMicroPos * uMicroScale;
          // two octaves; fade with screen-space footprint so distant surfaces do not shimmer
          float footprint = length(fwidth(p));
          float fade = 1.0 - smoothstep(0.35, 1.2, footprint);
          vec3 g = microNoise(p).yzw;
          vec3 gv = normalize(mat3(viewMatrix) * mat3(modelMatrix) * g + 1e-6);
          float amount = uMicroStrength * fade * length(g);
          normal = normalize(normal - amount * (gv - dot(gv, normal) * normal));
        }`,
      );
  };
  const previousKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${previousKey ? previousKey() : ""}|${key}:${scale}:${strength}`;
  material.needsUpdate = true;
  return material;
}

export function materials(quality) {
  if (cache) return cache;
  const physical = quality?.tier !== "low";
  const paint = (color, extra = {}) =>
    physical
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, ...extra })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0, ...extra });
  cache = {
    porcelain: paint(FINISH.porcelain),
    porcelainMatte: new THREE.MeshStandardMaterial({ color: FINISH.porcelain, roughness: 0.72, metalness: 0 }),
    plinth: new THREE.MeshStandardMaterial({ color: "#dfe2dd", roughness: 0.62, metalness: 0 }),
    graphite: new THREE.MeshStandardMaterial({ color: FINISH.graphite, roughness: 0.48, metalness: 0.3 }),
    ink: new THREE.MeshStandardMaterial({ color: FINISH.ink, roughness: 0.42, metalness: 0.45 }),
    anodised: new THREE.MeshStandardMaterial({ color: "#1d2025", roughness: 0.3, metalness: 0.75 }),
    aluminium: new THREE.MeshStandardMaterial({ color: FINISH.aluminium, roughness: 0.26, metalness: 1.0 }),
    steel: new THREE.MeshStandardMaterial({ color: "#a7adb4", roughness: 0.32, metalness: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1c1e22", roughness: 0.85, metalness: 0 }),
    accent: paint(FINISH.accent, { roughness: 0.4 }),
    intent: new THREE.MeshStandardMaterial({ color: FINISH.intent, roughness: 0.45, metalness: 0.05 }),
    // a 590 nm amber laser: the hero arm's pointer
    emitter: new THREE.MeshBasicMaterial({ color: "#ffc15a", toneMapped: false }),
    beam: new THREE.MeshBasicMaterial({ color: "#ffb547", transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    // glass is transparent, never transmissive: transmission makes three.js render the whole opaque
    // scene a second time into an offscreen target every frame, and compiles a second variant of every
    // visible material the first time a transmissive object comes into view (a one-second freeze)
    glass: physical
      ? new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.06, metalness: 0, transparent: true, opacity: 0.26, ior: 1.45, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 })
      : new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1, transparent: true, opacity: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ color: FINISH.wood, roughness: 0.7, metalness: 0 }),
  };
  // surface finish, only where a per-pixel noise is affordable
  if (quality?.tier === "high") {
    microSurface(cache.porcelain, { scale: 650, strength: 0.03, key: "paint" });
    microSurface(cache.accent, { scale: 650, strength: 0.03, key: "paint" });
    microSurface(cache.porcelainMatte, { scale: 1400, strength: 0.05, key: "matte" });
    microSurface(cache.graphite, { scale: 2200, strength: 0.05, key: "anodised" });
    microSurface(cache.anodised, { scale: 2600, strength: 0.04, key: "anodised" });
    microSurface(cache.aluminium, { scale: 1800, strength: 0.06, key: "bead" });
    microSurface(cache.steel, { scale: 3200, strength: 0.035, key: "steel" });
    microSurface(cache.rubber, { scale: 900, strength: 0.16, key: "rubber" });
  }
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
        for (const name of Object.keys(geometry.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") geometry.deleteAttribute(name);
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
    // texture coordinates survive only if every merged piece has them
    if (!bucket.geometries.every((g) => g.attributes.uv)) bucket.geometries.forEach((g) => g.attributes.uv && g.deleteAttribute("uv"));
    const merged = new THREE.Mesh(mergeGeometries(bucket.geometries, false), material);
    merged.castShadow = bucket.cast;
    merged.receiveShadow = bucket.receive;
    bucket.geometries.forEach((g) => g.dispose());
    for (const mesh of bucket.meshes) mesh.removeFromParent();
    container.add(merged);
  }
}

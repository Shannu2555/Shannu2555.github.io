// The one continuous scene behind the whole page: renderer, light, sky, floor, the
// vermilion line, the camera route and the stations that load as the camera approaches.
import * as THREE from "three";
import { gsap } from "gsap";
import { studioEnvironment } from "./studio.js";
import { STATIONS, LINE, CAMERAS, ATMOSPHERES, CAMERA_ATMOSPHERE } from "./choreography.js";
import { materials } from "./materials.js";
import { Tags } from "./tags.js";
import { PLACE_NAMES } from "../places.js";

const STATION_MODULES = {
  arm: () => import("./stations/arm.js"),
  sign: () => import("./stations/sign.js"),
  nav: () => import("./stations/nav.js"),
  track: () => import("./stations/track.js"),
  fusion: () => import("./stations/fusion.js"),
  vision: () => import("./stations/vision.js"),
  twin: () => import("./stations/twin.js"),
  now: () => import("./stations/trolley.js"),
  builds: () => import("./stations/lightboxes.js"),
  drone: () => import("./stations/drone.js"),
  experience: () => import("./stations/rover.js"),
  brake: () => import("./stations/brake.js"),
  finale: () => import("./stations/finale.js"),
};

export function detectQuality() {
  const params = new URLSearchParams(location.search);
  const forced = params.get("quality");
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const smallScreen = Math.min(screen.width, screen.height) < 820;
  const memory = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  let tier = "high";
  if (coarse || smallScreen || memory <= 4 || cores <= 4) tier = "mid";
  if (coarse && (memory <= 3 || cores <= 4)) tier = "low";
  if (forced === "low" || forced === "mid" || forced === "high") tier = forced;
  const dprCap = tier === "high" ? 1.75 : tier === "mid" ? 1.5 : 1;
  const pinned = Number(params.get("dpr"));
  return {
    tier,
    dprCap: pinned > 0 ? pinned : dprCap,
    dpr: pinned > 0 ? pinned : Math.min(window.devicePixelRatio || 1, dprCap),
    adaptive: !(pinned > 0),
    shadowSize: tier === "high" ? 2048 : 1024,
    antialias: tier !== "low",
    phone: () => window.innerWidth < 900 && window.innerHeight > window.innerWidth * 0.9,
  };
}

export function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ sky dome
function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uBottom: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.55, h)) : mix(uHorizon, uBottom, smoothstep(0.0, 0.25, -h));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// ------------------------------------------------------------------ studio floor with grid and ripples
function createFloor() {
  const uniforms = {
    uGridColor: { value: new THREE.Color("#8d877d") },
    uGridStrength: { value: 0.32 },
    uCam: { value: new THREE.Vector3() },
    uWaveOrigin: { value: new THREE.Vector2() },
    uWaveAge: { value: 10 },
    uWaveColor: { value: new THREE.Color("#ff4b1f") },
  };
  const material = new THREE.MeshStandardMaterial({ color: "#ddd8cf", roughness: 0.9, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorldFloor;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorldFloor = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWorldFloor;
        uniform vec3 uGridColor;
        uniform float uGridStrength;
        uniform vec3 uCam;
        uniform vec2 uWaveOrigin;
        uniform float uWaveAge;
        uniform vec3 uWaveColor;
        float gridLine(vec2 p, float spacing, float widthScale) {
          vec2 coord = p / spacing;
          vec2 g = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
          float l = min(g.x, g.y);
          return 1.0 - min(l / widthScale, 1.0);
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 fp = vWorldFloor.xz;
        float camDist = length(vWorldFloor - uCam);
        float near = 1.0 - smoothstep(10.0, 70.0, camDist);
        float far = 1.0 - smoothstep(40.0, 260.0, camDist);
        float minor = gridLine(fp, 1.0, 1.0) * near;
        float major = gridLine(fp, 5.0, 1.25) * far;
        float tone = 0.985 + 0.03 * (sin(fp.x * 0.045) * sin(fp.y * 0.07) * 0.5 + 0.5);
        diffuseColor.rgb *= tone;
        diffuseColor.rgb = mix(diffuseColor.rgb, uGridColor, clamp(minor * 0.28 + major * 0.55, 0.0, 1.0) * uGridStrength);
        float ringRadius = uWaveAge * 13.0;
        float d = length(fp - uWaveOrigin);
        float ring = exp(-pow((d - ringRadius) / 1.6, 2.0)) * (1.0 - smoothstep(0.3, 1.8, uWaveAge)) * (1.0 - smoothstep(5.0, 15.0, ringRadius)) * near;
        diffuseColor.rgb = mix(diffuseColor.rgb, uWaveColor, ring * (0.05 + minor * 0.22));`,
      );
  };
  const geometry = new THREE.PlaneGeometry(1400, 700, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(136, 0, 0);
  mesh.receiveShadow = true;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

// ------------------------------------------------------------------ the line through every chapter
async function createLine() {
  const curve = new THREE.CatmullRomCurve3(LINE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal", 0.5);
  const count = 1600;
  const points = curve.getSpacedPoints(count);
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths[lengths.length - 1];

  const build = (width, y) => {
    const positions = new Float32Array(points.length * 2 * 3);
    const dist = new Float32Array(points.length * 2);
    const across = new Float32Array(points.length * 2);
    for (let i = 0; i < points.length; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * width * 0.5;
      const nz = (dx / len) * width * 0.5;
      positions.set([points[i].x + nx, y, points[i].z + nz, points[i].x - nx, y, points[i].z - nz], i * 6);
      dist[i * 2] = dist[i * 2 + 1] = lengths[i];
      across[i * 2] = -1;
      across[i * 2 + 1] = 1;
    }
    const index = [];
    for (let i = 0; i < points.length - 1; i++) {
      const k = i * 2;
      index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aDist", new THREE.BufferAttribute(dist, 1));
    geometry.setAttribute("aAcross", new THREE.BufferAttribute(across, 1));
    geometry.setIndex(index);
    return geometry;
  };

  const uniforms = {
    uReveal: { value: 8 },
    uTime: { value: 0 },
    uIntensity: { value: 1 },
    uColor: { value: new THREE.Color("#ff4b1f") },
    fogColor: { value: new THREE.Color() },
    fogNear: { value: 1 },
    fogFar: { value: 100 },
  };
  const vertexShader = /* glsl */ `
    attribute float aDist;
    attribute float aAcross;
    varying float vDist;
    varying float vAcross;
    varying float vDepth;
    #include <fog_pars_vertex>
    void main() {
      vDist = aDist;
      vAcross = aAcross;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const core = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uReveal;
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying float vDist;
      varying float vAcross;
      varying float vDepth;
      #include <fog_pars_fragment>
      void main() {
        if (vDist > uReveal) discard;
        float fade = 1.0 - smoothstep(32.0, 85.0, vDepth);
        if (fade < 0.01) discard;
        float head = smoothstep(uReveal - 5.0, uReveal, vDist);
        float pulse = 0.5 + 0.5 * sin((vDist - uTime * 4.0) * 0.35);
        vec3 c = uColor * uIntensity * (0.9 + 0.25 * pulse + 0.9 * head);
        gl_FragColor = vec4(c, fade);
        #include <fog_fragment>
      }`,
    transparent: true,
    fog: true,
  });
  const glow = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float uReveal;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying float vDist;
      varying float vAcross;
      varying float vDepth;
      #include <fog_pars_fragment>
      void main() {
        if (vDist > uReveal) discard;
        float fade = 1.0 - smoothstep(18.0, 60.0, vDepth);
        float edge = 1.0 - abs(vAcross);
        float a = pow(edge, 2.6) * 0.32 * uIntensity * fade * fade;
        gl_FragColor = vec4(uColor * a, a);
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const group = new THREE.Group();
  const coreMesh = new THREE.Mesh(build(0.055, 0.006), core);
  const glowMesh = new THREE.Mesh(build(0.7, 0.005), glow);
  coreMesh.frustumCulled = false;
  glowMesh.frustumCulled = false;
  group.add(glowMesh, coreMesh);

  // survey markings painted beside the line every ten metres
  try {
    await document.fonts.load('600 40px "Martian Mono Variable"');
  } catch {
    /* fall back to the system monospace face */
  }
  const marks = [];
  for (let d = 10; d < total - 4; d += 10) marks.push(d);
  const columns = 4;
  const cellW = 256;
  const cellH = 64;
  const atlas = document.createElement("canvas");
  atlas.width = columns * cellW;
  atlas.height = Math.ceil(marks.length / columns) * cellH;
  const g = atlas.getContext("2d");
  g.fillStyle = "#3b3f46";
  g.textBaseline = "middle";
  marks.forEach((d, n) => {
    const x = (n % columns) * cellW;
    const y = Math.floor(n / columns) * cellH;
    g.font = '600 36px "Martian Mono Variable", ui-monospace, monospace';
    g.fillText(String(d), x + 8, y + cellH / 2);
    const w = g.measureText(String(d)).width;
    g.font = '400 17px "Martian Mono Variable", ui-monospace, monospace';
    g.fillText("M", x + 14 + w, y + cellH / 2 + 5);
  });
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const labelPositions = [];
  const labelUvs = [];
  const tickPositions = [];
  const tmpPoint = new THREE.Vector3();
  marks.forEach((d, n) => {
    let i = lengths.findIndex((l) => l >= d);
    if (i < 1) i = 1;
    const p = points[i];
    const a = points[i - 1];
    tmpPoint.subVectors(p, a).setY(0).normalize();
    const tx = tmpPoint.x;
    const tz = tmpPoint.z;
    const nx = -tz;
    const nz = tx;
    // tick across the line
    const half = 0.22;
    const thick = 0.018;
    const corners = [[-half, -thick], [half, -thick], [half, thick], [-half, thick]].map(([u, w]) => [p.x + nx * u + tx * w, 0.007, p.z + nz * u + tz * w]);
    for (const k of [0, 1, 2, 0, 2, 3]) tickPositions.push(...corners[k]);
    // label on the camera side of the line, reading along the direction of travel
    const L = 1.0;
    const H = 0.25;
    const ox = p.x + nx * (0.42 + H);
    const oz = p.z + nz * (0.42 + H);
    const quad = [[0, 0], [L, 0], [L, -H], [0, -H]].map(([u, w]) => [ox + tx * u + nx * w, 0.007, oz + tz * u + nz * w]);
    const cu = (n % columns) / columns;
    const cv = 1 - Math.floor(n / columns) / Math.ceil(marks.length / columns);
    const du = 1 / columns;
    const dv = 1 / Math.ceil(marks.length / columns);
    const uv = [[cu, cv - dv], [cu + du, cv - dv], [cu + du, cv], [cu, cv]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      labelPositions.push(...quad[k]);
      labelUvs.push(...uv[k]);
    }
  });
  const labelGeometry = new THREE.BufferGeometry();
  labelGeometry.setAttribute("position", new THREE.Float32BufferAttribute(labelPositions, 3));
  labelGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(labelUvs, 2));
  const labels = new THREE.Mesh(labelGeometry, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85 }));
  const tickGeometry = new THREE.BufferGeometry();
  tickGeometry.setAttribute("position", new THREE.Float32BufferAttribute(tickPositions, 3));
  const tickMarks = new THREE.Mesh(tickGeometry, new THREE.MeshBasicMaterial({ color: "#2a2d33", side: THREE.DoubleSide }));
  labels.frustumCulled = false;
  tickMarks.frustumCulled = false;
  group.add(labels, tickMarks);

  // nearest arc length to a point in plan, searched around the last answer
  let lastIndex = 0;
  const nearestDistance = (x, z) => {
    let best = Infinity;
    let bestIndex = lastIndex;
    for (let i = 0; i < points.length; i += 4) {
      const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2;
      if (d < best) {
        best = d;
        bestIndex = i;
      }
    }
    lastIndex = bestIndex;
    return lengths[bestIndex];
  };
  return { group, uniforms, total, nearestDistance, curve, points, lengths };
}

// ------------------------------------------------------------------ the world
export async function createWorld({ canvas, journey, cursor, loader, tagLayer, reduced = false }) {
  const quality = detectQuality();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: "high-performance", stencil: false });
  renderer.setPixelRatio(quality.dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#e6e2db", 34, 170);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 900);
  const mats = materials(quality);

  const envTask = (async () => {
    scene.environment = studioEnvironment(renderer);
  })();
  loader?.track("Lighting the studio", envTask, 1);

  const hemi = new THREE.HemisphereLight("#fbfaf7", "#b9b1a4", 1.35);
  const key = new THREE.DirectionalLight("#fff5e8", 2.7);
  key.castShadow = true;
  key.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  key.shadow.bias = -0.0002;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  key.shadow.blurSamples = 12;
  const rim = new THREE.DirectionalLight("#dfe7ff", 0.5);
  scene.add(hemi, key, key.target, rim, rim.target);

  const sky = createSky();
  scene.add(sky);
  const floor = createFloor();
  scene.add(floor);
  const line = await createLine();
  scene.add(line.group);

  const tags = new Tags(tagLayer);

  // ---------------------------------------------------------------- map pins for the skills view
  const pinGroup = new THREE.Group();
  scene.add(pinGroup);
  const pinPole = new THREE.CylinderGeometry(0.55, 0.55, 1, 12);
  pinPole.translate(0, 0.5, 0);
  const pinHead = new THREE.SphereGeometry(3.2, 24, 16);
  const pinIdle = new THREE.MeshStandardMaterial({ color: "#3a3e45", roughness: 0.5 });
  const pinLit = new THREE.MeshStandardMaterial({ color: "#ff4b1f", roughness: 0.45, emissive: "#ff4b1f", emissiveIntensity: 0.35 });
  const pinDim = new THREE.MeshStandardMaterial({ color: "#8f969f", roughness: 0.6, transparent: true, opacity: 0.55 });
  const pins = Object.entries(PLACE_NAMES).map(([id, name], index) => {
    const station = STATIONS[id];
    const pole = new THREE.Mesh(pinPole, pinIdle);
    const head = new THREE.Mesh(pinHead, pinIdle);
    const holder = new THREE.Group();
    holder.position.set(station.center[0], 0, station.center[2]);
    holder.add(pole, head);
    pinGroup.add(holder);
    const anchor = new THREE.Object3D();
    holder.add(anchor);
    const tag = tags.add({ title: name, side: index % 2 ? "left" : "right", tone: "pin", object: anchor });
    return { id, name, pole, head, holder, anchor, tag, lit: 0, isLit: false };
  });
  pinGroup.visible = false;
  let litSkills = new Set();
  // the skill-group buttons in the map panel say which places to light
  window.addEventListener("workcell:skills", (event) => {
    litSkills = new Set(event.detail?.tokens || []);
  });

  // ---------------------------------------------------------------- pointer
  const pointer = { ndc: new THREE.Vector2(), over: false, down: false, moved: 0, type: "mouse", lastMove: 0 };
  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const setPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    pointer.type = event.pointerType;
    pointer.lastMove = performance.now();
  };
  canvas.addEventListener("pointermove", (event) => {
    setPointer(event);
    pointer.over = true;
  });
  canvas.addEventListener("pointerdown", (event) => {
    setPointer(event);
    pointer.over = true;
    pointer.down = true;
  });
  window.addEventListener("pointerup", () => {
    pointer.down = false;
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.over = false;
    pointer.down = false;
  });
  window.addEventListener("scroll", () => {
    if (pointer.type !== "mouse") pointer.over = false;
  }, { passive: true });

  const rayToFloor = (out, height = 0) => {
    raycaster.setFromCamera(pointer.ndc, camera);
    floorPlane.constant = -height;
    return raycaster.ray.intersectPlane(floorPlane, out);
  };
  const raycast = (objects) => {
    raycaster.setFromCamera(pointer.ndc, camera);
    return raycaster.intersectObjects(objects, true);
  };

  // ---------------------------------------------------------------- stations
  const context = { THREE, scene, camera, renderer, quality, reduced, tags, mats, pointer, rayToFloor, raycast, journey, cursor, line };
  const stations = Object.entries(STATIONS).map(([id, config], slot) => ({
    id,
    slot,
    ...config,
    center: new THREE.Vector3(...config.center),
    status: "idle",
    instance: null,
    focus: 0,
  }));
  const camToStation = new Map();
  for (const station of stations) for (const cam of station.cams) camToStation.set(cam, station);

  const ensure = (station) => {
    if (station.status !== "idle") return station.promise;
    station.status = "loading";
    const factory = STATION_MODULES[station.id];
    station.promise = (factory ? factory() : Promise.reject(new Error("no module")))
      .then((module) => module.create(context, station))
      .then((instance) => {
        station.instance = instance;
        if (instance.group) scene.add(instance.group);
        station.status = "ready";
      })
      .catch((error) => {
        station.status = "failed";
        if (!String(error?.message).includes("Failed to fetch dynamically imported module")) console.warn(`station ${station.id}:`, error);
      });
    return station.promise;
  };

  // ---------------------------------------------------------------- camera route
  const rig = {
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
    fov: 34,
    shift: new THREE.Vector2(),
    tPos: new THREE.Vector3(),
    tLook: new THREE.Vector3(),
    tFov: 34,
    tShift: new THREE.Vector2(),
    parallax: new THREE.Vector2(),
  };
  const poseOf = (id) => {
    const pose = CAMERAS[id] || CAMERAS.hero;
    return quality.phone() && pose.phone ? { ...pose, ...pose.phone } : pose;
  };
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const atmosphere = {};
  const colorKeys = ["sky", "horizon", "ground", "hemiSky", "hemiGround", "key"];
  const numberKeys = ["fogNear", "fogFar", "hemi", "keyIntensity", "env", "exposure", "line"];
  for (const k of colorKeys) atmosphere[k] = new THREE.Color();
  atmosphere.keyDir = new THREE.Vector3();
  const blendAtmosphere = (a, b, t) => {
    for (const k of colorKeys) atmosphere[k].set(a[k]).lerp(tmpColor.set(b[k]), t);
    for (const k of numberKeys) atmosphere[k] = a[k] + (b[k] - a[k]) * t;
    atmosphere.keyDir.set(...a.keyDir).lerp(tmpA.set(...b.keyDir), t).normalize();
  };
  const tmpColor = new THREE.Color();

  let journeyState = journey.state;
  let focusCam = "hero";
  let lastFocusStation = null;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  const applyJourney = (state) => {
    journeyState = state;
    const steps = state.steps || journey.steps;
    const fromId = steps[state.from]?.id || "hero";
    const toId = steps[state.to]?.id || fromId;
    const t = ease(state.t);
    const a = poseOf(fromId);
    const b = poseOf(toId);
    rig.tPos.set(...a.pos).lerp(tmpB.set(...b.pos), t);
    const travel = tmpA.set(...a.pos).distanceTo(tmpB.set(...b.pos));
    if (travel > 8) rig.tPos.y += Math.sin(Math.PI * t) * Math.min(travel * 0.16, 16);
    rig.tLook.set(...a.look).lerp(tmpB.set(...b.look), t);
    rig.tFov = a.fov + (b.fov - a.fov) * t;
    rig.tShift.set(a.shift[0] + (b.shift[0] - a.shift[0]) * t, a.shift[1] + (b.shift[1] - a.shift[1]) * t);
    blendAtmosphere(ATMOSPHERES[CAMERA_ATMOSPHERE[fromId] || "day"], ATMOSPHERES[CAMERA_ATMOSPHERE[toId] || "day"], t);
    focusCam = state.t < 0.5 ? fromId : toId;
    for (const station of stations) {
      let focus = 0;
      if (station.cams.includes(fromId)) focus += 1 - state.t;
      if (station.cams.includes(toId)) focus += state.t;
      station.focus = Math.min(1, focus);
      station.fromId = fromId;
      station.toId = toId;
      station.t = state.t;
      station.holds = state.holds || {};
    }
    const focusStation = camToStation.get(focusCam);
    if (focusStation && focusStation !== lastFocusStation) {
      if (lastFocusStation) {
        floor.userData.uniforms.uWaveOrigin.value.set(focusStation.center.x, focusStation.center.z);
        floor.userData.uniforms.uWaveAge.value = 0;
      }
      lastFocusStation = focusStation;
    }
  };
  journey.onChange(applyJourney);
  rig.pos.copy(rig.tPos);
  rig.look.copy(rig.tLook);
  rig.fov = rig.tFov;
  rig.shift.copy(rig.tShift);

  // ---------------------------------------------------------------- post-processing (high tier: ambient occlusion)
  let post = null;
  if (quality.tier === "high" && !new URLSearchParams(location.search).has("nopost")) {
    const { createPost } = await import("./post.js");
    post = createPost(renderer, scene, camera, window.innerWidth, window.innerHeight);
  }

  // ---------------------------------------------------------------- size
  let width = 0;
  let height = 0;
  const resize = (force = false) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // on touch screens the browser bar resizes the viewport while scrolling; ignore small changes
    if (!force && w === width && Math.abs(h - height) < 140 && window.matchMedia("(pointer: coarse)").matches) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    post?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyJourney(journey.state);
  };
  resize(true);
  window.addEventListener("resize", () => resize());

  // ---------------------------------------------------------------- adaptive resolution
  const perf = { ema: 16, since: 0, dpr: quality.dpr, stableFor: 0 };
  const adapt = (dtMs) => {
    perf.ema += (dtMs - perf.ema) * 0.05;
    perf.since += dtMs;
    if (perf.since < 1500 || !quality.adaptive) return;
    perf.since = 0;
    if (perf.ema > 24 && perf.dpr > 0.75) {
      perf.dpr = Math.max(0.75, perf.dpr - 0.25);
      renderer.setPixelRatio(perf.dpr);
      post?.setPixelRatio(perf.dpr);
      perf.stableFor = 0;
    } else if (perf.ema < 12.5 && perf.dpr < quality.dprCap) {
      perf.stableFor += 1;
      if (perf.stableFor >= 3) {
        perf.dpr = Math.min(quality.dprCap, perf.dpr + 0.25);
        renderer.setPixelRatio(perf.dpr);
        post?.setPixelRatio(perf.dpr);
        perf.stableFor = 0;
      }
    }
  };

  // ---------------------------------------------------------------- start the first station before the loader lifts
  const armReady = ensure(stations.find((s) => s.id === "arm"));
  loader?.track("Assembling the arm", armReady, 2);
  await Promise.all([envTask, armReady]);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compileAsync is an optimisation only */
  }

  // ---------------------------------------------------------------- frame loop
  const clock = { time: 0 };
  const trackOffset = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const desiredShift = new THREE.Vector2();
  const zeroShift = new THREE.Vector2();
  const parallaxEnabled = !reduced && window.matchMedia("(pointer: fine)").matches;
  const lookTmp = new THREE.Vector3();
  let frameCount = 0;

  // render only when it is seen: nothing while an overlay covers the scene, and about a
  // third of the frames once the visitor has been idle for a while
  const atlasElement = document.querySelector("[data-atlas]");
  let lastActivity = performance.now();
  const touch = () => {
    lastActivity = performance.now();
  };
  for (const type of ["scroll", "pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(type, touch, { passive: true });
  let skipped = 0;
  let pendingMs = 0;

  const frame = (_time, rawDeltaMs) => {
    const covered = document.body.classList.contains("has-sheet") || (atlasElement && !atlasElement.hidden && atlasElement.classList.contains("is-open"));
    if (covered) return;
    pendingMs += rawDeltaMs;
    const idle = performance.now() - lastActivity > 8000 && !pointer.down && !document.body.classList.contains("is-driving");
    if (idle && (skipped = (skipped + 1) % 3) !== 0) return;
    const deltaMs = pendingMs;
    pendingMs = 0;
    const dt = Math.min(0.05, deltaMs / 1000);
    clock.time += dt;
    frameCount++;
    // resolution adapts to real frame times only, not to the deliberately slower idle frames
    if (frameCount > 30 && !idle) adapt(deltaMs);

    // stations may steer the camera: `track` shifts the pose to follow a moving machine,
    // `view` replaces it (a chase camera while you drive the rover)
    trackOffset.set(0, 0, 0);
    let view = null;
    let viewWeight = 0;
    for (const station of stations) {
      const instance = station.instance;
      if (!instance || station.focus <= 0) continue;
      if (instance.track) trackOffset.addScaledVector(instance.track, station.focus);
      if (instance.view && instance.view.weight > 0 && instance.view.weight * station.focus > viewWeight) {
        view = instance.view;
        viewWeight = instance.view.weight * station.focus;
      }
    }
    desiredPos.copy(rig.tPos).add(trackOffset);
    desiredLook.copy(rig.tLook).add(trackOffset);
    let desiredFov = rig.tFov;
    desiredShift.copy(rig.tShift);
    if (view) {
      desiredPos.lerp(view.pos, viewWeight);
      desiredLook.lerp(view.look, viewWeight);
      desiredFov += ((view.fov || desiredFov) - desiredFov) * viewWeight;
      desiredShift.lerp(view.shift || zeroShift, viewWeight);
    }

    // camera follows the route with critically damped easing
    const k = reduced ? 1 : 1 - Math.exp(-dt * (view ? 7 : 5.2));
    rig.pos.lerp(desiredPos, k);
    rig.look.lerp(desiredLook, k);
    rig.fov += (desiredFov - rig.fov) * k;
    rig.shift.lerp(desiredShift, k);
    if (parallaxEnabled && pointer.type === "mouse") {
      rig.parallax.x += ((pointer.over ? pointer.ndc.x : 0) * 0.16 - rig.parallax.x) * (1 - Math.exp(-dt * 2.5));
      rig.parallax.y += ((pointer.over ? pointer.ndc.y : 0) * 0.08 - rig.parallax.y) * (1 - Math.exp(-dt * 2.5));
    }
    camera.position.copy(rig.pos);
    camera.lookAt(rig.look);
    camera.translateX(rig.parallax.x * Math.min(1, camera.position.distanceTo(rig.look) * 0.12));
    camera.translateY(rig.parallax.y * Math.min(1, camera.position.distanceTo(rig.look) * 0.12));
    camera.lookAt(rig.look);
    if (Math.abs(camera.fov - rig.fov) > 0.001) camera.fov = rig.fov;
    camera.setViewOffset(width, height, -rig.shift.x * width, rig.shift.y * height, width, height);
    camera.updateProjectionMatrix();

    // atmosphere
    sky.position.copy(camera.position);
    sky.material.uniforms.uTop.value.copy(atmosphere.sky);
    sky.material.uniforms.uHorizon.value.copy(atmosphere.horizon);
    sky.material.uniforms.uBottom.value.copy(atmosphere.ground);
    scene.fog.color.copy(atmosphere.horizon);
    scene.fog.near = atmosphere.fogNear;
    scene.fog.far = atmosphere.fogFar;
    floor.material.color.copy(atmosphere.ground);
    floor.userData.uniforms.uGridColor.value.copy(atmosphere.ground).multiplyScalar(0.62);
    floor.userData.uniforms.uCam.value.copy(camera.position);
    floor.userData.uniforms.uWaveAge.value += dt;
    hemi.color.copy(atmosphere.hemiSky);
    hemi.groundColor.copy(atmosphere.hemiGround);
    hemi.intensity = atmosphere.hemi;
    key.color.copy(atmosphere.key);
    key.intensity = atmosphere.keyIntensity;
    scene.environmentIntensity = atmosphere.env;
    renderer.toneMappingExposure = atmosphere.exposure;

    // key light and its shadow follow what the camera is looking at
    const span = THREE.MathUtils.clamp(camera.position.distanceTo(rig.look) * 0.62, 2.2, 22);
    key.target.position.copy(rig.look).setY(0);
    key.position.copy(key.target.position).addScaledVector(atmosphere.keyDir, span * 3 + 10);
    const sc = key.shadow.camera;
    if (Math.abs(sc.right - span) > 0.01) {
      sc.left = -span;
      sc.right = span;
      sc.top = span;
      sc.bottom = -span;
      sc.near = 0.5;
      sc.far = span * 8 + 40;
      sc.updateProjectionMatrix();
    }
    rim.position.copy(rig.look).add(lookTmp.set(span, span * 0.8, -span * 1.2));
    rim.target.position.copy(rig.look);

    // the line reveals itself up to just past where the camera is looking
    const along = line.nearestDistance(rig.look.x, rig.look.z);
    const revealTarget = journeyState.progress > 0.93 || focusCam === "skills" ? line.total + 10 : along + 18;
    line.uniforms.uReveal.value += (revealTarget - line.uniforms.uReveal.value) * (reduced ? 1 : 1 - Math.exp(-dt * 2.2));
    line.uniforms.uTime.value = clock.time;
    line.uniforms.uIntensity.value = atmosphere.line;

    // stations: load ahead, show nearby, update focused
    let aim = false;
    for (const station of stations) {
      const distance = camera.position.distanceTo(station.center);
      const near = distance < station.radius + 110 || station.focus > 0;
      if (near && station.status === "idle") ensure(station);
      const instance = station.instance;
      if (!instance) continue;
      const visible = distance < station.radius + atmosphere.fogFar + 10 || station.focus > 0 || focusCam === "skills";
      if (instance.group) instance.group.visible = visible;
      if (visible && instance.update) {
        // places far from the camera that are not the subject animate at a quarter of the rate
        station.pendingDt = (station.pendingDt || 0) + dt;
        const background = station.focus === 0 && distance > 60;
        if (!background || (frameCount + station.slot) % 4 === 0) {
          instance.update(Math.min(0.2, station.pendingDt), clock.time, station);
          station.pendingDt = 0;
        }
        if (instance.wantsAim) aim = true;
      }
    }
    cursor?.setAim(aim && pointer.over);

    // skills map: pins rise above every place; the ones the chosen skill group points to light up.
    // They sink again for the full list, so nothing sits under the cards.
    const steps = journeyState.steps || journey.steps;
    const fromId = steps?.[journeyState.from]?.id;
    const toId = steps?.[journeyState.to]?.id;
    const skillsWeight = (fromId === "skills" ? 1 - journeyState.t : 0) + (toId === "skills" ? journeyState.t : 0);
    pinGroup.visible = skillsWeight > 0.01;
    if (pinGroup.visible) {
      const rise = skillsWeight * skillsWeight * (3 - 2 * skillsWeight);
      const choosing = litSkills.size > 0;
      for (const pin of pins) {
        const lit = litSkills.has(pin.id);
        pin.isLit = lit;
        pin.lit += ((lit ? 1 : 0) - pin.lit) * (1 - Math.exp(-dt * 8));
        const height = (16 + pin.lit * 14) * rise;
        pin.pole.scale.set(1, Math.max(0.001, height), 1);
        pin.head.position.y = height;
        pin.head.scale.setScalar(Math.max(0.001, rise * (1 + pin.lit * 0.4)));
        const material = lit ? pinLit : choosing ? pinDim : pinIdle;
        pin.pole.material = material;
        pin.head.material = material;
        pin.anchor.position.y = height + 4;
        tags.show(pin.tag, skillsWeight > 0.6 && (!choosing || lit));
      }
    } else {
      for (const pin of pins) {
        pin.isLit = false;
        tags.show(pin.tag, false);
      }
    }

    // keep annotations clear of the glass panel that is on screen
    if (frameCount % 8 === 0) {
      const steps = journeyState.steps || journey.steps;
      const near = steps?.[journeyState.t < 0.5 ? journeyState.from : journeyState.to];
      const panel = near?.el.querySelector(".panel");
      tags.avoid = panel ? panel.getBoundingClientRect() : null;
    }
    tags.update(camera, width, height);

    // a station may take over the frame (the simulation-and-hardware split view)
    for (const station of stations) {
      if (station.focus > 0.5 && station.instance?.render && station.instance.render(renderer, scene, camera, width, height)) return;
    }
    if (post) post.render(dt, camera.position.distanceTo(rig.look), perf.ema);
    else renderer.render(scene, camera);
  };
  gsap.ticker.add(frame);

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    document.body.classList.add("no-webgl");
    gsap.ticker.remove(frame);
  });

  const api = {
    renderer,
    scene,
    camera,
    quality,
    stations,
    perf,
    pins,
    ensure: (id) => ensure(stations.find((s) => s.id === id)),
  };
  window.__world = api;
  return api;
}

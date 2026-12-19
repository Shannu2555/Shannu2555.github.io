// Official myCobot 280 Pi STEP → web model, in the URDF joint frames the site animates.
//   node convert.mjs preview   → preview.glb: every kept body in the zero pose, for inspection
//   node convert.mjs final     → mycobot_280_pi_official.glb: one node per URDF link, one
//                                 primitive per material, positions in that link's frame
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { quantize, meshopt as meshoptCompress } from "@gltf-transform/functions";
import { mergeVertices, toCreasedNormals, mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { readFile, writeFile } from "node:fs/promises";
import { MeshoptDecoder } from "meshoptimizer";

const mode = process.argv[2] || "preview";
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;

// ------------------------------------------------------------------ URDF reference (from the site's GLB)
const JOINTS = [
  { xyz: [0, 0, 0.13956], rpy: [0, 0, 0], link: "joint2" },
  { xyz: [0, 0, -0.001], rpy: [0, 1.5708, -1.5708], link: "joint3" },
  { xyz: [-0.1104, 0, 0], rpy: [0, 0, 0], link: "joint4" },
  { xyz: [-0.096, 0, 0.06462], rpy: [0, 0, -1.5708], link: "joint5" },
  { xyz: [0, -0.07318, -0.001], rpy: [1.5708, -1.5708, 0], link: "joint6" },
  { xyz: [0, 0.0456, 0], rpy: [-1.5708, 0, 0], link: "joint6_flange" },
];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const ref = await io.read("./mycobot_280_pi_urdf_reference.glb");
const linkWorld = { g_base: new THREE.Matrix4(), joint1: new THREE.Matrix4() };
let chain = new THREE.Matrix4();
for (const j of JOINTS) {
  chain = chain.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...j.xyz), new THREE.Quaternion().setFromEuler(new THREE.Euler(j.rpy[0], j.rpy[1], j.rpy[2], "ZYX")), new THREE.Vector3(1, 1, 1)));
  linkWorld[j.link] = chain.clone();
}
const LINKS = ["joint1", "joint2", "joint3", "joint4", "joint5", "joint6", "joint6_flange"]; // g_base is the optional flat base plate, not in the STEP
const refPoints = []; // { p, link }
for (const node of ref.getRoot().listNodes()) {
  const mesh = node.getMesh();
  const name = node.getName();
  if (!mesh || !LINKS.includes(name)) continue;
  const local = new THREE.Matrix4().fromArray(node.getMatrix());
  const world = linkWorld[name].clone().multiply(local);
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION");
    const el = [];
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, el);
      refPoints.push({ p: new THREE.Vector3(el[0], el[1], el[2]).applyMatrix4(world), link: name });
    }
  }
}
// spatial hash of reference points (5 mm cells)
const CELL = 0.005;
const grid = new Map();
const key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
for (const r of refPoints) {
  const k = key(r.p.x, r.p.y, r.p.z);
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push(r);
}
function nearest(p, maxRing = 8) {
  const cx = Math.floor(p.x / CELL);
  const cy = Math.floor(p.y / CELL);
  const cz = Math.floor(p.z / CELL);
  let best = null;
  let bestD = Infinity;
  for (let ring = 0; ring <= maxRing; ring++) {
    for (let x = cx - ring; x <= cx + ring; x++)
      for (let y = cy - ring; y <= cy + ring; y++)
        for (let z = cz - ring; z <= cz + ring; z++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy), Math.abs(z - cz)) !== ring) continue;
          const list = grid.get(`${x},${y},${z}`);
          if (!list) continue;
          for (const r of list) {
            const d = r.p.distanceToSquared(p);
            if (d < bestD) {
              bestD = d;
              best = r;
            }
          }
        }
    if (best && Math.sqrt(bestD) < ring * CELL) break;
  }
  return { ref: best, d: Math.sqrt(bestD) };
}

// ------------------------------------------------------------------ STEP bodies into the URDF base frame
const header = JSON.parse(await readFile("step-header.json", "utf8"));
const blob = await readFile("step.bin");
const view = (ref, Type) => (ref ? new Type(blob.buffer.slice(blob.byteOffset + ref.at, blob.byteOffset + ref.at + ref.length * Type.BYTES_PER_ELEMENT)) : null);
const step = {
  root: header.root,
  meshes: header.meshes.map((m) => ({ name: m.name, color: m.color, position: view(m.position, Float32Array), normal: view(m.normal, Float32Array), index: view(m.index, Uint32Array) })),
};
const groupOf = new Map();
const walk = (node, name) => {
  for (const i of node.meshes) groupOf.set(i, name);
  node.children.forEach((c) => walk(c, c.name));
};
walk(step.root, step.root.name);
const toUrdf = new THREE.Matrix4().makeRotationZ(Math.PI / 2).premultiply(new THREE.Matrix4().makeScale(0.001, 0.001, 0.001));
let offset = new THREE.Vector3(0, 0, 0.1469);
const bodies = step.meshes.map((m, index) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.position, 3));
  // exact surface normals from the B-rep, not recomputed from the tessellation
  if (m.normal) g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.applyMatrix4(toUrdf);
  if (m.normal) {
    const nrm = g.attributes.normal;
    for (let i = 0; i < nrm.count; i++) {
      const x = nrm.getX(i);
      const y = nrm.getY(i);
      const z = nrm.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(i, x / len, y / len, z / len);
    }
  }
  return { index, name: m.name, group: groupOf.get(index) || "", color: m.color, geometry: g };
});
// refine the translation: mean residual of body vertices to the nearest reference point (3 passes)
for (let pass = 0; pass < 3; pass++) {
  const sum = new THREE.Vector3();
  let n = 0;
  const v = new THREE.Vector3();
  for (const b of bodies) {
    const pos = b.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 40));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).add(offset);
      const { ref, d } = nearest(v, 3);
      if (ref && d < 0.006) {
        sum.add(ref.p.clone().sub(v));
        n++;
      }
    }
  }
  const shift = sum.divideScalar(Math.max(1, n));
  offset.add(shift);
  console.log(`registration pass ${pass + 1}: ${n} matched points, shift ${shift.toArray().map((x) => (x * 1000).toFixed(2)).join(", ")} mm`);
}
for (const b of bodies) b.geometry.translate(offset.x, offset.y, offset.z);
console.log("offset (mm)", offset.toArray().map((x) => (x * 1000).toFixed(2)).join(", "));

// ------------------------------------------------------------------ which link each body rides on
const v = new THREE.Vector3();
for (const b of bodies) {
  const pos = b.geometry.attributes.position;
  const votes = {};
  const dists = [];
  const stride = Math.max(1, Math.floor(pos.count / 80));
  for (let i = 0; i < pos.count; i += stride) {
    v.fromBufferAttribute(pos, i);
    const { ref, d } = nearest(v);
    if (!ref) continue;
    votes[ref.link] = (votes[ref.link] || 0) + 1 / (0.002 + d);
    dists.push(d);
  }
  const ranked = Object.entries(votes).sort((a, c) => c[1] - a[1]);
  b.link = ranked[0]?.[0] || "joint1";
  b.confidence = ranked.length > 1 ? ranked[0][1] / (ranked[0][1] + ranked[1][1]) : 1;
  dists.sort((a, c) => a - c);
  b.fit = dists[Math.floor(dists.length / 2)] || 0;
  b.geometry.computeBoundingBox();
  b.size = b.geometry.boundingBox.getSize(new THREE.Vector3()).length();
}

// ------------------------------------------------------------------ hidden bodies: rays from their surface never escape
const all = mergeGeometries(bodies.map((b) => {
  const g = b.geometry.clone();
  const ids = new Float32Array(g.attributes.position.count).fill(b.index);
  g.setAttribute("bodyId", new THREE.BufferAttribute(ids, 1));
  return g;
}), false);
const bvh = new MeshBVH(all);
const ray = new THREE.Ray();
const dirs = [];
for (let i = 0; i < 26; i++) {
  // Fibonacci sphere
  const y = 1 - (i / 25) * 2;
  const r = Math.sqrt(1 - y * y);
  const t = i * 2.399963;
  dirs.push(new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r));
}
const tri = new THREE.Triangle();
const a = new THREE.Vector3();
const bb = new THREE.Vector3();
const c = new THREE.Vector3();
const n = new THREE.Vector3();
const p = new THREE.Vector3();
let hiddenCount = 0;
for (const b of bodies) {
  const g = b.geometry;
  const index = g.index.array;
  const pos = g.attributes.position;
  const triangles = index.length / 3;
  let visible = 0;
  const samples = Math.min(90, triangles);
  for (let s = 0; s < samples && visible < 2; s++) {
    const t = Math.floor(((s + 0.5) / samples) * triangles);
    a.fromBufferAttribute(pos, index[t * 3]);
    bb.fromBufferAttribute(pos, index[t * 3 + 1]);
    c.fromBufferAttribute(pos, index[t * 3 + 2]);
    tri.set(a, bb, c);
    tri.getMidpoint(p);
    tri.getNormal(n);
    for (const d of dirs) {
      // both sides of the face, since triangle winding is not guaranteed
      const along = d.dot(n);
      if (Math.abs(along) < 0.15) continue;
      ray.origin.copy(p).addScaledVector(n, Math.sign(along) * 0.00015);
      ray.direction.copy(d);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!hit || hit.distance > 1) {
        visible++;
        break;
      }
    }
  }
  b.visible = visible > 0;
  if (!b.visible) hiddenCount++;
}
console.log(`hidden bodies: ${hiddenCount} of ${bodies.length}`);

// ------------------------------------------------------------------ simplify and smooth each kept body
let before = 0;
let after = 0;
for (const b of bodies) {
  if (!b.visible) continue;
  let g = b.geometry.clone();
  if (!g.attributes.normal) g = toCreasedNormals(g.toNonIndexed(), THREE.MathUtils.degToRad(30));
  // weld only vertices that share both position and normal: B-rep face seams stay sharp
  g = mergeVertices(g, 1e-7);
  const positions = g.attributes.position.array;
  const normals = g.attributes.normal.array;
  const indices = new Uint32Array(g.index.array);
  before += indices.length / 3;
  const extent = b.size; // metres
  const absolute = mode === "final-lite" ? 0.00025 : 0.0001; // 0.1 mm on the full model, 0.25 mm on the light one
  const relative = Math.min(0.2, absolute / Math.max(extent, 1e-4));
  // attribute-aware simplification keeps the surface normals continuous across curved faces
  const [simplified] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, normals, 3, [0.6, 0.6, 0.6], null, 0, relative, []);
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", g.attributes.position);
  out.setAttribute("normal", g.attributes.normal);
  out.setIndex(new THREE.BufferAttribute(simplified, 1));
  const compact = mergeVertices(out.toNonIndexed(), 1e-7);
  b.out = compact;
  after += compact.index.count / 3;
}
console.log(`triangles: ${before} → ${after}`);

// ------------------------------------------------------------------ report
const report = bodies.map((b) => ({ i: b.index, group: b.group.slice(0, 18), link: b.link, conf: +b.confidence.toFixed(2), fitMm: +(b.fit * 1000).toFixed(2), sizeMm: +(b.size * 1000).toFixed(1), color: b.color ? b.color.map((x) => Math.round(x * 255)).join(",") : "none", visible: b.visible, tris: b.out ? b.out.index.count / 3 : 0 }));
await writeFile(`report-${mode}.json`, JSON.stringify(report, null, 1));
const byLink = {};
for (const r of report) if (r.visible) byLink[r.link] = (byLink[r.link] || 0) + r.tris;
console.log("triangles per link", JSON.stringify(byLink));
const shaky = report.filter((r) => r.visible && r.conf < 0.7);
console.log(`low-confidence assignments: ${shaky.length}`, shaky.slice(0, 12).map((r) => `${r.i}:${r.link}(${r.conf})`).join(" "));

// ------------------------------------------------------------------ write
const doc = new Document();
doc.createBuffer();
const scene = doc.createScene();
const material = (name, rgb) => doc.createMaterial(name).setBaseColorFactor([...rgb, 1]).setRoughnessFactor(0.5).setMetallicFactor(0);
const toAccessor = (array, type) => doc.createAccessor().setType(type).setArray(array);
if (mode === "preview") {
  const palette = { joint1: [0.9, 0.3, 0.2], joint2: [0.95, 0.75, 0.2], joint3: [0.3, 0.8, 0.35], joint4: [0.2, 0.6, 0.95], joint5: [0.6, 0.35, 0.9], joint6: [0.95, 0.45, 0.75], joint6_flange: [0.2, 0.2, 0.2] };
  const mats = Object.fromEntries(Object.entries(palette).map(([k, rgb]) => [k, material(k, rgb)]));
  for (const b of bodies) {
    if (!b.out) continue;
    const prim = doc.createPrimitive().setAttribute("POSITION", toAccessor(new Float32Array(b.out.attributes.position.array), "VEC3")).setAttribute("NORMAL", toAccessor(new Float32Array(b.out.attributes.normal.array), "VEC3")).setIndices(toAccessor(new Uint32Array(b.out.index.array), "SCALAR")).setMaterial(mats[b.link]);
    const mesh = doc.createMesh(`body_${b.index}`).addPrimitive(prim);
    scene.addChild(doc.createNode(`${b.link}__${b.index}`).setMesh(mesh).setExtras({ color: b.color, group: b.group }));
  }
  await io.write("preview.glb", doc);
  console.log("wrote preview.glb");
} else {
  // one node per URDF link; one primitive per material; positions in the link's own frame
  const classify = (b) => {
    const c = b.color ? b.color.map((x) => Math.round(x * 255)).join(",") : "none";
    if (c === "177,177,177") return "flange";
    if (c === "134,134,134") return "module";
    if (c === "none") return "metal";
    return "shell";
  };
  const materials = {
    shell: doc.createMaterial("shell").setBaseColorFactor([0.9, 0.89, 0.86, 1]).setRoughnessFactor(0.45).setMetallicFactor(0),
    flange: doc.createMaterial("flange").setBaseColorFactor([0.74, 0.75, 0.76, 1]).setRoughnessFactor(0.5).setMetallicFactor(0),
    module: doc.createMaterial("module").setBaseColorFactor([0.09, 0.1, 0.11, 1]).setRoughnessFactor(0.55).setMetallicFactor(0),
    metal: doc.createMaterial("metal").setBaseColorFactor([0.78, 0.79, 0.8, 1]).setRoughnessFactor(0.3).setMetallicFactor(1),
  };
  const kept = bodies.filter((b) => b.out);
  // ambient occlusion baked per link, so it stays correct while the joints move: cosine-weighted
  // rays from each vertex against that link's own surfaces, up to 25 mm away
  const AO_RAYS = 32;
  const AO_RANGE = 0.025;
  const hemisphere = [];
  for (let i = 0; i < AO_RAYS; i++) {
    const u = (i + 0.5) / AO_RAYS;
    const phi = i * 2.399963;
    const r = Math.sqrt(u);
    hemisphere.push([Math.cos(phi) * r, Math.sin(phi) * r, Math.sqrt(1 - u)]);
  }
  const bakeAO = (geometry, linkBvh) => {
    const pos = geometry.attributes.position;
    const nor = geometry.attributes.normal;
    const ao = new Float32Array(pos.count * 3);
    const o = new THREE.Vector3();
    const nn = new THREE.Vector3();
    const t1 = new THREE.Vector3();
    const t2 = new THREE.Vector3();
    const d = new THREE.Vector3();
    const r = new THREE.Ray();
    for (let i = 0; i < pos.count; i++) {
      o.fromBufferAttribute(pos, i);
      nn.fromBufferAttribute(nor, i).normalize();
      t1.set(Math.abs(nn.x) < 0.9 ? 1 : 0, Math.abs(nn.x) < 0.9 ? 0 : 1, 0).cross(nn).normalize();
      t2.crossVectors(nn, t1);
      let blocked = 0;
      for (const [x, y, z] of hemisphere) {
        d.copy(t1).multiplyScalar(x).addScaledVector(t2, y).addScaledVector(nn, z).normalize();
        r.origin.copy(o).addScaledVector(nn, 0.00012);
        r.direction.copy(d);
        const hit = linkBvh.raycastFirst(r, THREE.DoubleSide);
        if (hit && hit.distance < AO_RANGE) blocked += 1 - hit.distance / AO_RANGE;
      }
      const occlusion = blocked / AO_RAYS;
      const value = Math.max(0.28, 1 - occlusion * 1.35);
      ao[i * 3] = ao[i * 3 + 1] = ao[i * 3 + 2] = value;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(ao, 3));
  };
  for (const link of LINKS) {
    const inverse = linkWorld[link].clone().invert();
    const mesh = doc.createMesh(link);
    const linkBodies = kept.filter((b) => b.link === link);
    const linkAll = mergeGeometries(linkBodies.map((b) => {
      const g = b.out.clone().applyMatrix4(inverse);
      g.deleteAttribute("normal");
      return g;
    }), false);
    const linkBvh = new MeshBVH(linkAll);
    for (const kind of Object.keys(materials)) {
      const parts = linkBodies.filter((b) => classify(b) === kind).map((b) => b.out.clone().applyMatrix4(inverse));
      if (!parts.length) continue;
      const merged = mergeGeometries(parts, false);
      bakeAO(merged, linkBvh);
      const prim = doc.createPrimitive()
        .setAttribute("POSITION", toAccessor(new Float32Array(merged.attributes.position.array), "VEC3"))
        .setAttribute("NORMAL", toAccessor(new Float32Array(merged.attributes.normal.array), "VEC3"))
        .setAttribute("COLOR_0", toAccessor(new Float32Array(merged.attributes.color.array), "VEC3"))
        .setIndices(toAccessor(new Uint32Array(merged.index.array), "SCALAR"))
        .setMaterial(materials[kind]);
      mesh.addPrimitive(prim);
      console.log(`  ${link} · ${kind}: ${merged.index.count / 3} triangles`);
    }
    scene.addChild(doc.createNode(link).setMesh(mesh));
  }
  // the flat mounting plate is not in the arm's STEP: carry the URDF's g_base plate across
  {
    const plateMaterial = doc.createMaterial("plate").setBaseColorFactor([0.16, 0.17, 0.19, 1]).setRoughnessFactor(0.5).setMetallicFactor(0.6);
    const node = ref.getRoot().listNodes().find((n) => n.getName() === "g_base" && n.getMesh());
    if (node) {
      const local = new THREE.Matrix4().fromArray(node.getMatrix());
      const prim = node.getMesh().listPrimitives()[0];
      const pos = prim.getAttribute("POSITION");
      const el = [];
      const array = new Float32Array(pos.getCount() * 3);
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, el);
        const p = new THREE.Vector3(el[0], el[1], el[2]).applyMatrix4(local);
        array.set([p.x, p.y, p.z], i * 3);
      }
      let g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(array, 3));
      const indices = prim.getIndices();
      if (indices) g.setIndex(new THREE.BufferAttribute(new Uint32Array(indices.getArray()), 1));
      g = mergeVertices(toCreasedNormals(g.index ? g.toNonIndexed() : g, THREE.MathUtils.degToRad(35)), 1e-7);
      const ao = new Float32Array(g.attributes.position.count * 3).fill(1);
      const plate = doc.createPrimitive()
        .setAttribute("POSITION", toAccessor(new Float32Array(g.attributes.position.array), "VEC3"))
        .setAttribute("NORMAL", toAccessor(new Float32Array(g.attributes.normal.array), "VEC3"))
        .setAttribute("COLOR_0", toAccessor(ao, "VEC3"))
        .setIndices(toAccessor(new Uint32Array(g.index.array), "SCALAR"))
        .setMaterial(plateMaterial);
      scene.addChild(doc.createNode("g_base").setMesh(doc.createMesh("g_base").addPrimitive(plate)));
      console.log(`  g_base plate: ${g.index.count / 3} triangles`);
    }
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }), meshoptCompress({ encoder: MeshoptEncoder, level: "high" }));
  const name = mode === "final-lite" ? "mycobot_280_pi_official_lite.glb" : "mycobot_280_pi_official.glb";
  await io.write(name, doc);
  const { size } = await import("node:fs").then((fs) => fs.promises.stat(name));
  console.log(`wrote ${name} · ${(size / 1024).toFixed(0)} KB`);
}
await writeFile(`bodies-${mode}.json`, JSON.stringify(bodies.filter((b) => b.out).map((b) => ({ index: b.index, link: b.link, group: b.group, color: b.color, size: b.size, position: Array.from(b.out.attributes.position.array), normal: Array.from(b.out.attributes.normal.array), indices: Array.from(b.out.index.array) }))));


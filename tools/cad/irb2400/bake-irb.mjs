// Bakes ambient occlusion into the IRB 2400 links. The ROS-Industrial meshes are coarse, so each
// link is first tessellated until no edge is longer than MAX_EDGE (occlusion needs vertices to
// live on); then cosine-weighted rays from every vertex are cast against that link's own surfaces,
// so the result stays correct in every pose. Written to COLOR_0; the page multiplies it into the
// paint. Usage: node bake-irb.mjs [irb2400_raw.glb] [irb2400_baked.glb]
// Needs three, three-mesh-bvh and @gltf-transform/core (npm i --no-save three-mesh-bvh).
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { NodeIO } from "@gltf-transform/core";

const [input = "irb2400_raw.glb", output = "irb2400_baked.glb"] = process.argv.slice(2);
const MAX_EDGE = Number(process.env.MAX_EDGE || 0.04); // metres
const AO_RAYS = 48;
const AO_RANGE = Number(process.env.AO_RANGE || 0.06); // metres: crevices and overhangs, not the whole arm
const STRENGTH = Number(process.env.STRENGTH || 1.0);
const LIFT = 0.0005; // start rays just off the surface

// cosine-weighted directions on the unit hemisphere around +z (Fibonacci spiral)
const hemisphere = [];
for (let i = 0; i < AO_RAYS; i++) {
  const u = (i + 0.5) / AO_RAYS;
  const phi = i * 2.399963;
  const r = Math.sqrt(u);
  hemisphere.push([Math.cos(phi) * r, Math.sin(phi) * r, Math.sqrt(1 - u)]);
}

function bake(geometry) {
  const bvh = new MeshBVH(geometry.clone()); // the BVH reorders its own copy's index
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const occlusionColour = new Float32Array(position.count * 3);
  const origin = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t1 = new THREE.Vector3();
  const t2 = new THREE.Vector3();
  const ray = new THREE.Ray();
  for (let i = 0; i < position.count; i++) {
    origin.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i).normalize();
    t1.set(Math.abs(n.x) < 0.9 ? 1 : 0, Math.abs(n.x) < 0.9 ? 0 : 1, 0).cross(n).normalize();
    t2.crossVectors(n, t1);
    let blocked = 0;
    for (const [x, y, z] of hemisphere) {
      ray.origin.copy(origin).addScaledVector(n, LIFT);
      ray.direction.copy(t1).multiplyScalar(x).addScaledVector(t2, y).addScaledVector(n, z).normalize();
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      // near surfaces occlude fully, far ones fade out smoothly
      if (hit && hit.distance < AO_RANGE) blocked += (1 - hit.distance / AO_RANGE) ** 2;
    }
    const value = Math.max(0.4, 1 - (blocked / AO_RAYS) * STRENGTH);
    occlusionColour.set([value, value, value], i * 3);
  }
  return occlusionColour;
}

const io = new NodeIO();
const document = await io.read(input);
const buffer = document.getRoot().listBuffers()[0];
const report = {};
for (const node of document.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  for (const primitive of mesh.listPrimitives()) {
    let geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(primitive.getAttribute("POSITION").getArray(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(primitive.getAttribute("NORMAL").getArray(), 3));
    const indices = primitive.getIndices();
    if (indices) geometry.setIndex(new THREE.BufferAttribute(indices.getArray(), 1));
    const before = (indices ? indices.getCount() : geometry.attributes.position.count) / 3;

    geometry = new TessellateModifier(MAX_EDGE, 10).modify(geometry.toNonIndexed());
    geometry.deleteAttribute("uv");
    geometry = mergeVertices(geometry, 1e-6); // joins only identical position and normal: creases stay sharp
    const occlusion = bake(geometry);

    const accessor = (array, type) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    primitive.setAttribute("POSITION", accessor(new Float32Array(geometry.attributes.position.array), "VEC3"));
    primitive.setAttribute("NORMAL", accessor(new Float32Array(geometry.attributes.normal.array), "VEC3"));
    primitive.setAttribute("COLOR_0", accessor(occlusion, "VEC3"));
    primitive.setIndices(accessor(new Uint32Array(geometry.index.array), "SCALAR"));

    let darkest = 1;
    let mean = 0;
    for (let i = 0; i < occlusion.length; i += 3) {
      darkest = Math.min(darkest, occlusion[i]);
      mean += occlusion[i];
    }
    report[node.getName()] = {
      trianglesBefore: before,
      trianglesAfter: geometry.index.count / 3,
      vertices: geometry.attributes.position.count,
      meanOcclusion: +(mean / (occlusion.length / 3)).toFixed(3),
      darkest: +darkest.toFixed(3),
    };
  }
}
await io.write(output, document);
console.log(JSON.stringify(report, null, 1));

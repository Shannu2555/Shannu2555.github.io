// Reads the official myCobot 280 Pi STEP with OpenCascade (WASM) and reports its assembly tree,
// part count, triangle count, colours and bounding boxes. Writes the triangulated result to
// step.json for the conversion step.
import occtimportjs from "occt-import-js";
import { readFile, writeFile } from "node:fs/promises";

const occt = await occtimportjs();
const started = Date.now();
const file = new Uint8Array(await readFile("myCobot_280_PI_230708.STEP"));
const result = occt.ReadStepFile(file, {
  linearUnit: "millimeter",
  linearDeflectionType: "absolute_value",
  linearDeflection: 0.04,
  angularDeflection: 0.18,
});
console.log("success", result.success, "meshes", result.meshes.length, "seconds", ((Date.now() - started) / 1000).toFixed(1));

let triangles = 0;
const colours = new Map();
const parts = result.meshes.map((mesh, index) => {
  const p = mesh.attributes.position.array;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], p[i + k]);
      max[k] = Math.max(max[k], p[i + k]);
    }
  }
  const tris = mesh.index.array.length / 3;
  triangles += tris;
  const colour = mesh.color ? mesh.color.map((c) => Math.round(c * 255)).join(",") : "none";
  colours.set(colour, (colours.get(colour) || 0) + 1);
  return { index, name: mesh.name, tris, colour, min: min.map((v) => +v.toFixed(1)), max: max.map((v) => +v.toFixed(1)), faceColours: mesh.brep_faces?.filter((f) => f.color).length || 0 };
});
console.log("triangles", triangles);
console.log("colours", JSON.stringify([...colours]));

const tree = [];
const walk = (node, depth) => {
  tree.push(`${"  ".repeat(depth)}${node.name || "(unnamed)"}  meshes:${node.meshes.length}`);
  for (const child of node.children) walk(child, depth + 1);
};
walk(result.root, 0);
console.log(tree.slice(0, 120).join("\n"));
console.log("… tree lines", tree.length);
const all = parts.reduce((acc, p) => ({ min: acc.min.map((v, k) => Math.min(v, p.min[k])), max: acc.max.map((v, k) => Math.max(v, p.max[k])) }), { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
console.log("overall bounds", JSON.stringify(all));
await writeFile("parts.json", JSON.stringify(parts, null, 1));
// binary intermediate: a JSON header plus one buffer of float32 positions, normals and uint32 indices
const header = { root: result.root, meshes: [] };
const chunks = [];
let offset = 0;
const push = (typed) => {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  chunks.push(bytes);
  const at = offset;
  offset += bytes.length;
  return { at, length: typed.length };
};
for (const m of result.meshes) {
  header.meshes.push({
    name: m.name,
    color: m.color,
    position: push(new Float32Array(m.attributes.position.array)),
    normal: m.attributes.normal ? push(new Float32Array(m.attributes.normal.array)) : null,
    index: push(new Uint32Array(m.index.array)),
  });
}
await writeFile("step-header.json", JSON.stringify(header));
await writeFile("step.bin", Buffer.concat(chunks));
console.log("wrote step.bin", (offset / 1e6).toFixed(1), "MB");

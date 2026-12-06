// Makes the light copy of the Anatomy Lens models that the 3D Body Explorer loads: fewer triangles, smaller numbers, meshopt-compressed.
// The Anatomy Lens itself keeps the full-detail files in public/anatomy-lens/models. Run: node scripts/optimize-explorer-models.mjs
import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, simplify, quantize, meshopt, prune, dedup } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";

const SRC = "public/anatomy-lens/models", OUT = "public/anatomy-explorer/models";
// BodyParts3D files the Anatomy Lens does not use but the explorer does (kept outside public/ so the lens is unchanged)
const EXTRA = "scripts/anatomy-explorer/source";
const RATIO = Number(process.env.RATIO ?? 0.3), ERROR = Number(process.env.ERROR ?? 0.004);
fs.mkdirSync(OUT, { recursive: true });
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
let before = 0, after = 0, trisBefore = 0, trisAfter = 0;
const tris = (doc) => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? 0) / 3; return t; };
const sources = [...fs.readdirSync(SRC).filter((x) => x.endsWith(".glb")).map((f) => [SRC, f]), ...fs.readdirSync(EXTRA).filter((x) => x.endsWith(".glb")).map((f) => [EXTRA, f])];
for (const [dir, f] of sources) {
  const doc = await io.read(`${dir}/${f}`);
  trisBefore += tris(doc);
  await doc.transform(weld({ tolerance: 0.0001 }), simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: ERROR }), dedup(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  trisAfter += tris(doc);
  await io.write(`${OUT}/${f}`, doc);
  const b = fs.statSync(`${dir}/${f}`).size, a = fs.statSync(`${OUT}/${f}`).size; before += b; after += a;
  console.log(f.padEnd(52), (b / 1e6).toFixed(2), "->", (a / 1e6).toFixed(2), "MB");
}
// the index: the lens's, plus the external oblique (the muscle that wraps the side of the trunk), which the lens does not draw
const index = JSON.parse(fs.readFileSync(`${SRC}/regions.json`, "utf8"));
const trunk = index.regions["spine-trunk"];
const fi = trunk.files.push("supplement-spine-trunk-muscle-abdominals.glb") - 1;
for (const [n, s] of [["spine-trunk:external-oblique:isa:FJ1452", "right"], ["spine-trunk:external-oblique:isa:FJ1452M", "left"]]) trunk.parts.push({ f: fi, n, k: "external-oblique", l: "External oblique", t: "muscle", s });
fs.writeFileSync(`${OUT}/regions.json`, JSON.stringify(index));
console.log(`total ${(before / 1e6).toFixed(1)} -> ${(after / 1e6).toFixed(1)} MB; triangles ${Math.round(trisBefore)} -> ${Math.round(trisAfter)}`);

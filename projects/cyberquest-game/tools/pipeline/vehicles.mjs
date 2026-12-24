// Prepares vehicles for city traffic (milestone M4): the flying car has 126 small meshes and 87k triangles, too heavy
// for a sky full of traffic. Flatten the hierarchy, merge meshes that share a material, weld and simplify.
// The traffic sedan is reduced the same way (one root, one mesh per material) so dozens of cars stay cheap.
// Usage: node tools/pipeline/vehicles.mjs   (public/models/{hovercar,traffic}.glb → public/models-rig/), then optimize.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { flatten, join, weld, simplify, dedup, prune, clearNodeTransform } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import fs from 'node:fs';
import { bakeToRoot } from './lib/bake.mjs';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
const tris = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
fs.mkdirSync('public/models-rig', { recursive: true });
for (const [id, ratio] of [['hovercar', 0.3], ['traffic', 1]]) {
  const doc = await io.read(`public/models/${id}.glb`);
  if (id === 'traffic') {
    // the traffic file holds one sedan (body, glass, optics) and its four wheels among ~60 empty nodes: keep only those
    const keep = new Set(), add = n => { keep.add(n); n.listChildren().forEach(add); };
    for (const n of doc.getRoot().listNodes()) if (/^Sedan Body$|^Wheel_A00[1-3]$|^Wheel_A$/.test(n.getName())) add(n);
    for (const n of doc.getRoot().listNodes()) if (n.getMesh() && !keep.has(n)) n.setMesh(null);
  }
  for (const a of doc.getRoot().listAnimations()) a.dispose(); // a static mesh flies better than the baked take
  // the model ships a flat black "shadow" plane under the car: it looks like a floating sheet in the sky
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (/^plane/i.test(p.getMaterial()?.getName() ?? '')) p.dispose();
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const t of p.listTargets()) p.removeTarget(t); // morph targets were only used by the take
  const before = tris(doc);
  bakeToRoot(doc, id);
  await doc.transform(prune(), join({ keepNamed: false }), weld(), ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.002 })] : []), prune());
  console.log(`${id}: ${doc.getRoot().listMeshes().length} meshes, ${before | 0} → ${tris(doc) | 0} triangles`);
  await io.write(`public/models-rig/${id}.glb`, doc);
}

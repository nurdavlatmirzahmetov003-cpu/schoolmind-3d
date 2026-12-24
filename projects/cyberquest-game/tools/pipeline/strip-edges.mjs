// Removes SketchUp «edge_color…» line materials (white outline primitives) from a GLB in public/models.
// Usage: node tools/pipeline/strip-edges.mjs <id> ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const id of process.argv.slice(2)) {
  const file = `public/models/${id}.glb`, doc = await io.read(file); let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) if (/^edge_color/.test(p.getMaterial()?.getName() ?? '')) { mesh.removePrimitive(p); p.dispose(); n++; }
  await doc.transform(prune()); await io.write(file, doc); console.log(id, 'removed', n, 'edge primitives');
}

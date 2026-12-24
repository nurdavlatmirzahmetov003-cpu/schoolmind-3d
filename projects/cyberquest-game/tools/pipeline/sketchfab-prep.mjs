// Normalises downloaded Sketchfab models before retargeting/optimising (living-city stage):
// wraps the scene in a root node scaled to a target height (metres) with the feet on y = 0 and the model centred on x/z.
// Usage: node tools/pipeline/sketchfab-prep.mjs <id>=<height> ...   (reads/writes public/models/<id>.glb)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const arg of process.argv.slice(2)) {
  const [id, h, axis = 'y'] = arg.split('='), target = Number(h), file = `public/models/${id}.glb`;
  const doc = await io.read(file), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const b = getBounds(scene), size = b.max.map((v, i) => v - b.min[i]);
  const ref = axis === 'max' ? Math.max(...size) : axis === 'z' ? size[2] : size[1];
  const s = target / ref;
  const root = doc.createNode(`${id}_root`).setScale([s, s, s]).setTranslation([-(b.min[0] + b.max[0]) / 2 * s, -b.min[1] * s, -(b.min[2] + b.max[2]) / 2 * s]);
  for (const c of scene.listChildren()) { scene.removeChild(c); root.addChild(c); }
  scene.addChild(root);
  await io.write(file, doc);
  console.log(id, 'size', size.map(v => +v.toFixed(2)).join('×'), '→ scale', +s.toPrecision(4));
}

// Optimizes runtime GLBs: dedup, prune, resample clips, WebP textures with size caps, meshopt geometry.
// Usage: node tools/pipeline/optimize.mjs [ids...]   (default: every GLB in public/models)
// Input public/models/*.glb → output public/models-opt/*.glb, report docs/optimize-report.json.
// Babylon needs the meshopt decoder: apps/game sets MeshoptCompression to the local copy in public/vendor.
// TODO(M12): switch WebP to KTX2 (Basis) once KTX-Software (toktx) is installed, for lower GPU memory.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve('public/models');
const OUT = path.resolve('public/models-opt');
// Texture cap per asset group (px, longest side).
const CAP = { hero: 2048, world: 2048, city: 2048, prop: 1024, citizen: 1024 };
const group = id => ['kai', 'aiko', 'ren', 'yuna', 'mask'].includes(id) || /^(rp-|robot-|scifi-male|face-male|sf-)/.test(id) ? 'hero'
  : id.startsWith('citizen') ? 'citizen'
  : id === 'cyberpunk-city' ? 'city'
  : /interior|garage|metro|approach|support/.test(id) ? 'world' : 'prop';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});

fs.mkdirSync(OUT, { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readdirSync(SRC).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4));
const report = [];
for (const id of ids) {
  // prefer the rigged copy (with retargeted clips) when it exists
  const rigged = path.resolve('public/models-rig', id + '.glb');
  const src = fs.existsSync(rigged) ? rigged : path.join(SRC, id + '.glb'); if (!fs.existsSync(src)) { console.warn('missing', src); continue; }
  const t0 = Date.now();
  const doc = await io.read(src);
  const cap = CAP[group(id)];
  await doc.transform(
    dedup(),
    // props get runtime DynamicTextures (kiosk screens, QR posters): keep their UVs even without a texture in the file
    prune({ keepAttributes: id.startsWith('prop-') }),
    resample(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [cap, cap], quality: 88 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const out = path.join(OUT, id + '.glb');
  await io.write(out, doc);
  const before = fs.statSync(src).size / 1048576, after = fs.statSync(out).size / 1048576;
  report.push({ id, group: group(id), beforeMB: +before.toFixed(2), afterMB: +after.toFixed(2), textureCap: cap, seconds: (Date.now() - t0) / 1000 });
  console.log(id.padEnd(26), `${before.toFixed(1)} → ${after.toFixed(1)} MB`, `(${Math.round((1 - after / before) * 100)}% smaller)`);
}
const tb = report.reduce((s, r) => s + r.beforeMB, 0), ta = report.reduce((s, r) => s + r.afterMB, 0);
console.log(`TOTAL ${tb.toFixed(1)} → ${ta.toFixed(1)} MB`);
fs.writeFileSync('docs/optimize-report.json', JSON.stringify({ generated: new Date().toISOString(), totalBeforeMB: +tb.toFixed(1), totalAfterMB: +ta.toFixed(1), report }, null, 2));

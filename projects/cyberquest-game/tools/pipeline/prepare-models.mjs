// Copies the supplied GLB models into public/models, removing Draco compression
// so Babylon.js can load them without an external decoder. Originals are never modified.
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.env.CQ_SRC || 'D:/CyberQuest-Web-2026-11-04/CyberQuest-Web/site/public';
const OUT = path.resolve('public/models');
const files = {
  characters: ['kai', 'aiko', 'ren', 'yuna', 'mask', 'citizen-student', 'citizen-courier', 'citizen-commuter', 'citizen-engineer', 'citizen-analyst', 'citizen-barista'],
  world: ['city-garage-approach-v1','neon-garage-v1','metro-control-v1','metro-train-v1','mall-interior-v1','tower-interior-v1','workshop-interior-v1','breakable-support-v1','aircraft'],
  props: ['weapon', 'drone', 'mech', 'player-car', 'hovercar', 'traffic', 'jacket'],
};
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
});
fs.mkdirSync(OUT, { recursive: true });
const report = {};
for (const [group, names] of Object.entries(files)) {
  for (const n of names) {
    const src = path.join(SRC, 'story/assets', n + '.glb');
    if (!fs.existsSync(src)) { console.warn('missing', src); continue; }
    const doc = await io.read(src);
    // drop the draco extension so the writer emits plain buffers
    doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'KHR_draco_mesh_compression').forEach(e => e.dispose());
    const out = path.join(OUT, n + '.glb');
    await io.write(out, doc);
    const root = doc.getRoot();
    report[n] = {
      group, kb: Math.round(fs.statSync(out).size / 1024),
      skins: root.listSkins().map(s => s.listJoints().length),
      animations: root.listAnimations().map(a => a.getName()),
    };
    console.log(n.padEnd(18), JSON.stringify(report[n]));
  }
}
fs.writeFileSync(path.join(OUT, '_report.json'), JSON.stringify(report, null, 2));

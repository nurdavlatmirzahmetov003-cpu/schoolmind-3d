import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS);
for (const n of process.argv.slice(2)) {
  const d = await io.read(`public/models/${n}.glb`);
  const sk = d.getRoot().listSkins()[0];
  const j = sk.listJoints().map(x => x.getName());
  console.log(`== ${n} (${j.length}) ==`);
  console.log(j.length > 60 ? j.filter(x => /spine|hip|pelvis|head|neck|thigh|calf|foot|toe|upperarm|forearm|hand|clav|shoulder|leg|arm|root|bip/i.test(x) && !/finger|thumb|index|middle|ring|pinky|twist|skirt|hair|cloth|cape|coat/i.test(x)).slice(0, 60).join(' | ') : j.join(' | '));
}

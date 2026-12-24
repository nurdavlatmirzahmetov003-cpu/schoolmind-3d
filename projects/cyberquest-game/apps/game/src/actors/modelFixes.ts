// Per-model clean-ups applied wherever a model is shown (the city NPC loader and the 3D gallery / hero viewers).
// Owner B6: «Мираның құйрығын қарашы — тікен сияқты ұшты бір нәрсе шығып тұр, алып таста». The Zani rig carries a
// stiff 12-bone tail (Tail_1 … Tail_12) that stuck 0.6 m straight out of her back; no clip animates it, so scaling its
// root bone to ~0 folds the whole tail into the spine and it disappears from every view.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

const HIDE: Record<string, RegExp> = { mira: /^Tail_1(_\d+)?$/ };

export function applyModelFixes(id: string, nodes: TransformNode[]) {
  const re = HIDE[id]; if (!re) return;
  for (const n of nodes) if (re.test(n.name)) n.scaling.setAll(0.001);
}

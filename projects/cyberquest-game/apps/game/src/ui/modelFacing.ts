// Where a gallery model looks (owner B: «models open showing their back»), shared by the 3D viewer and the portrait
// renderer (S4). For skeletons the feet say it (ankle → toe); toe-less rigs use the hips / shoulders axis; robots and
// vehicles use the table. Measure on an animated frame: retargeted idles turn the hips, so the bind pose can differ.
// Right-handed scene (glTF): +Z front, the model's left at +X. Returns the ArcRotateCamera alpha that looks at the front.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

export const VEHICLES = ['player-car', 'car-hover', 'car-cyber', 'hovercar', 'sf-skycab', 'sf-cargo', 'sf-fighter', 'sf-luminaris', 'sf-wayfarer', 'aircraft'];
/** front direction (camera alpha) of models without feet bones to read: vehicles (glTF +Z nose → front three-quarter;
 *  car-cyber is modelled nose −Z) */
export const FACING: Record<string, number> = { ...Object.fromEntries(VEHICLES.map(v => [v, Math.PI / 2 + 0.25])), 'car-cyber': -Math.PI / 2 + 0.25,
  // v54 court (Sketchfab, no bones to read): their front is the side the default camera does not see
  'court-judge': Math.PI / 2 - 0.1, 'court-desk': Math.PI / 2 - 0.15 };

/** camera alpha straight at the model's front, or null when the rig says nothing (call after world matrices are fresh) */
export function frontAlpha(model: string, nodes: TransformNode[]): number | null {
  if (model in FACING) return FACING[model];
  const find = (re: RegExp, side: RegExp) => nodes.find(n => re.test(n.name) && side.test(n.name) && !/end|twist|pants|bip_leg/i.test(n.name));
  const pairs = [[/toe|ball/i, /ankle|foot/i]].flatMap(([t, a]) => [/left|_l|_l_|\.l/i, /right|_r|_r_|\.r/i].map(sd => [find(t, sd), find(a, sd)]));
  const dirs = pairs.filter(([t, a]) => t && a && t !== a).map(([t, a]) => t!.getAbsolutePosition().subtract(a!.getAbsolutePosition()));
  // toe-less rigs (our 19-bone CQ rig): the body's left → right axis (thighs, then shoulders) crossed with «up»
  const sl = /left|_l$|_l_|\.l$/i, sr = /right|_r$|_r_|\.r$/i, across = (re: RegExp) => { const l = find(re, sl), r = find(re, sr); return l && r ? r.getAbsolutePosition().subtract(l.getAbsolutePosition()) : null; };
  const side = dirs.length ? null : across(/upleg|thigh/i) ?? across(/shoulder|upperarm/i);
  const d = dirs.length ? dirs.reduce((x, y) => x.add(y)) : side ? Vector3.Cross(Vector3.Up(), side) : null;
  return d && Math.hypot(d.x, d.z) > 1e-4 ? Math.atan2(d.z, d.x) : null;
}

/** the head joint of a humanoid rig (not its end / top / front helpers), for portrait framing */
export function headNode(nodes: TransformNode[]): TransformNode | null {
  return nodes.find(n => /head/i.test(n.name) && !/end|top|front|nub|_dm|hair|headset|neck|ctrl|grp|scale/i.test(n.name)) ?? null; // CQHead, Head_060, Bip01_Head1, CC_Base_Head…
}

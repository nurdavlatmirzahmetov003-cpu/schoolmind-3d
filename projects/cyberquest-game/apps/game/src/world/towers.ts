// Signal towers of the «СЕНІМ» network and MASK's main tower in the city skyline (M5, M6).
// Towers 1–2 (the Letter tower and the Key tower) stand on paved plazas inside the playable district — chapters 2 and 3
// lead there; towers 3–5 stand outside the outline and are seen down the streets. While MASK holds a tower its lights
// glow red, a restored tower glows cyan (setState). MASK's spire rises on the northern horizon with its red emblem.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';

export type TowerState = 'captured' | 'restored';
/** plazas inside the district (former empty lots: centre x, z, width, depth) that carry towers 1 and 2 */
export const TOWER_PLAZAS: [number, number, number, number][] = [[-44, -34.5, 15, 18], [70.5, 37.5, 14, 16]];
/** tower positions (x, z, yaw): 1–2 on the plazas (equipment cabinet facing the street to the west), 3–5 outside */
export const TOWER_SPOTS: [number, number, number][] = [[-44, -34.5, -Math.PI / 2], [70.5, 37.5, -Math.PI / 2], [150, 70, 1.6], [-160, 95, -1.2], [40, 205, 3.1]];
export const MASK_TOWER_SPOT: [number, number] = [-10, -230];
/** world point in front of a tower's equipment cabinet (the hack terminal), 2 m out */
export function towerTerminal(i: number): Vector3 {
  const [x, z, yaw] = TOWER_SPOTS[i]; const d = 7.4; return new Vector3(x + Math.sin(yaw) * d, 0, z + Math.cos(yaw) * d);
}

export interface Towers { setState(i: number, s: TowerState): void; roots: TransformNode[]; update(t: number): void; state(i: number): TowerState }

export async function loadTowers(scene: Scene): Promise<Towers> {
  const [sig, mask] = await Promise.all([LoadAssetContainerAsync('models-opt/signal-tower.glb', scene), LoadAssetContainerAsync('models-opt/mask-tower.glb', scene)]);
  const roots: TransformNode[] = [], glows: PBRMaterial[] = [], states: TowerState[] = TOWER_SPOTS.map(() => 'captured');
  const RED = Color3.FromHexString('#ff2d55'), CYAN = Color3.FromHexString('#22d3ee');
  TOWER_SPOTS.forEach(([x, z, yaw], i) => {
    const inst = sig.instantiateModelsToScene(n => `${n}_t${i}`, true, { doNotInstantiate: true });
    const r = inst.rootNodes[0] as TransformNode; r.position.set(x, 0, z); r.rotation = new Vector3(0, yaw, 0); r.rotationQuaternion = null;
    for (const m of r.getChildMeshes(false)) { m.isPickable = false; m.computeWorldMatrix(true); m.freezeWorldMatrix(); const mt = m.material as PBRMaterial | null; if (mt?.name.startsWith('TOWER_Glow')) { glows[i] = mt; mt.emissiveColor = RED.clone(); mt.fogEnabled = false; } }
    roots.push(r);
  });
  // paved plazas with colliders under towers 1–2: walkable ground, the concrete foundation and solid tower legs
  const paving = new StandardMaterial('plazaPaving', scene); paving.diffuseColor = Color3.FromHexString('#3c4250'); paving.specularColor = new Color3(0.12, 0.12, 0.15);
  TOWER_PLAZAS.forEach(([cx, cz, w, d], i) => {
    const g = MeshBuilder.CreateBox('towerPlaza', { width: w + 6, depth: d + 6, height: 0.4 }, scene); g.position.set(cx, -0.18, cz); g.material = paving; g.receiveShadows = true; g.isPickable = false;
    new PhysicsAggregate(g, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene); g.freezeWorldMatrix();
    const [x, z, yaw] = TOWER_SPOTS[i], c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [lx, lz] of [[3, 3], [-3, 3], [-3, -3], [3, -3]] as const) { // legs (Blender corners ±3 m)
      const leg = MeshBuilder.CreateBox('towerLeg', { width: 1.3, depth: 1.3, height: 6 }, scene); leg.position.set(x + lx * c + lz * s, 3, z - lx * s + lz * c); leg.isVisible = false; leg.isPickable = false;
      new PhysicsAggregate(leg, PhysicsShapeType.BOX, { mass: 0 }, scene); leg.freezeWorldMatrix();
    }
    const cab = MeshBuilder.CreateBox('towerCabinet', { width: 3.3, depth: 1.7, height: 2.7 }, scene); cab.rotation.y = yaw; cab.position.set(x + s * 5.2, 1.35, z + c * 5.2); cab.isVisible = false; cab.isPickable = false;
    new PhysicsAggregate(cab, PhysicsShapeType.BOX, { mass: 0 }, scene); cab.freezeWorldMatrix();
  });
  mask.addAllToScene();
  const mr = mask.meshes[0]; mr.position.set(MASK_TOWER_SPOT[0], 0, MASK_TOWER_SPOT[1]); mr.scaling.scaleInPlace(1.6);
  const maskGlow = mask.materials.find(m => m.name === 'MASKT_Glow') as PBRMaterial | undefined;
  for (const m of mask.meshes) { m.isPickable = false; m.computeWorldMatrix(true); m.freezeWorldMatrix(); }
  // MASK's lights and emblem cut through the haze: the villain's tower is always visible on the skyline
  for (const m of mask.materials as PBRMaterial[]) if (m.name === 'MASKT_Glow' || m.name === 'MASKT_Mask') m.fogEnabled = false;
  return {
    roots,
    state: i => states[i],
    setState(i, s) { states[i] = s; const g = glows[i]; if (g) g.emissiveColor = (s === 'restored' ? CYAN : RED).clone(); },
    update(t) { if (maskGlow) maskGlow.emissiveColor = RED.scale(0.75 + 0.25 * Math.sin(t * 2.2)); glows.forEach((g, i) => { if (g && states[i] === 'captured') g.emissiveColor = RED.scale(0.8 + 0.2 * Math.sin(t * 3 + i)); }); },
  };
}

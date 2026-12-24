// Fast-travel garages №2–4 (M5): the detectives' smaller garages at the ends of three streets leaving the district,
// each facing back into the city with its neon door frame (cyan / pink / gold). The holo-map will use them as
// fast-travel points; for now they are landmarks you can see down the street.
import type { Scene } from '@babylonjs/core/scene';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';

/** id, front-centre (x, z) and the direction the door faces (yaw; 0 = +Z) */
export const FAST_GARAGES: [string, number, number, number][] = [
  ['garage-ft2', -1, -60, 0],             // south: end of the street leaving at x −6…4
  ['garage-ft3', 105, 0.5, -Math.PI / 2], // east: end of the street leaving at z −3…4
  ['garage-ft4', -105, 31, Math.PI / 2],  // west: end of the street leaving at z 25…37
];

export async function loadGarages(scene: Scene): Promise<TransformNode[]> {
  return Promise.all(FAST_GARAGES.map(async ([id, x, z, yaw]) => {
    const c = await LoadAssetContainerAsync(`models-opt/${id}.glb`, scene); c.addAllToScene();
    const r = c.meshes[0]; r.position.set(x, 0, z); r.rotationQuaternion = null; r.rotation.y = yaw;
    for (const m of c.meshes) { m.isPickable = false; m.receiveShadows = true; m.computeWorldMatrix(true); m.freezeWorldMatrix(); }
    // neon frames, bollards and the sign shine through the night haze down the street
    for (const mt of c.materials as PBRMaterial[]) if (mt.name.startsWith('GAR_Glow') || mt.name.startsWith('GAR_Lamp')) { mt.emissiveIntensity = 2.2; mt.fogEnabled = false; }
    return r as unknown as TransformNode;
  }));
}

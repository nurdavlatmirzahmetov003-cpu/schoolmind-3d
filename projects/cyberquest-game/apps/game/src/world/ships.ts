// Spaceships over Almaty 2040 (living-city stage): cargo ships and liners crossing high above the city, fighters
// patrolling lower, all with blinking navigation lights; Sky Cab flying taxis join the skyways (see life.ts).
// Models: Sketchfab, CC BY (docs/ASSET_LICENSES.md), normalised to real sizes by tools/blender/normalize.py.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';

interface Ship { root: TransformNode; a: Vector3; b: Vector3; u: number; speed: number; bank: number; lights: Mesh[]; phase: number }
/** model, how many, cruise height range, speed (m/s) */
const FLEET: [string, number, [number, number], number][] = [
  ['sf-luminaris', 2, [190, 240], 22], ['sf-cargo', 3, [140, 180], 18], ['sf-wayfarer', 2, [110, 150], 26], ['sf-fighter', 4, [70, 95], 55],
];

export class Ships {
  ships: Ship[] = []; private red!: StandardMaterial; private green!: StandardMaterial; private white!: StandardMaterial;
  constructor(private scene: Scene) {}
  async build() {
    const mk = (n: string, hex: string) => { const m = new StandardMaterial(n, this.scene); m.disableLighting = true; m.emissiveColor = Color3.FromHexString(hex); m.fogEnabled = false; return m; };
    this.red = mk('navRed', '#ff3b3b'); this.green = mk('navGreen', '#3bff7a'); this.white = mk('navWhite', '#ffffff');
    const conts = await Promise.all(FLEET.map(([id]) => LoadAssetContainerAsync(`models-opt/${id}.glb`, this.scene)));
    let k = 0;
    FLEET.forEach(([, count, [h0, h1], speed], fi) => {
      const c = conts[fi];
      for (let n = 0; n < count; n++, k++) {
        const inst = c.instantiateModelsToScene(nm => `${nm}_s${k}`, false, { doNotInstantiate: true });
        const root = new TransformNode(`ship${k}`, this.scene), model = inst.rootNodes[0] as TransformNode; model.parent = root;
        const { min, max } = model.getHierarchyBoundingVectors(true); const len = Math.max(max.z - min.z, max.x - min.x);
        for (const m of root.getChildMeshes(false)) { m.isPickable = false; for (const mt of [m.material].filter(Boolean)) (mt as StandardMaterial).fogEnabled = false; }
        // M12 performance: one mesh per ship (multi-material) instead of dozens of moving parts — the 11 ships had
        // ~450 meshes whose world matrices were recomputed every frame. Same look; falls back if a model can't merge.
        const parts = root.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0 && !m.skeleton);
        if (parts.length > 1) {
          try {
            root.computeWorldMatrix(true); for (const m of parts) m.computeWorldMatrix(true);
            const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
            if (merged) { merged.name = `ship${k}_hull`; merged.parent = root; merged.isPickable = false; for (const t of model.getChildTransformNodes(false)) if (!t.getChildMeshes(false).length) t.dispose(); }
          } catch { /* keep the separate parts */ }
        }
        // navigation lights: red port, green starboard, white strobe on the tail
        const lights = [[-1, this.red], [1, this.green], [0, this.white]].map(([side, mt], i) => {
          const s = MeshBuilder.CreateSphere('navLight', { diameter: Math.max(0.5, len * 0.02), segments: 8 }, this.scene);
          s.material = mt as StandardMaterial; s.parent = root; s.isPickable = false;
          s.position.set((max.x - min.x) * 0.5 * (side as number) + (min.x + max.x) / 2, (min.y + max.y) / 2, i === 2 ? min.z : (min.z + max.z) / 2); return s;
        });
        // long straight crossings far beyond the district, each at its own height and heading
        const ang = (k * 2.399) % (Math.PI * 2), h = h0 + ((k * 37) % 100) / 100 * (h1 - h0), R = 900, off = ((k * 53) % 300) - 150;
        const dir = new Vector3(Math.cos(ang), 0, Math.sin(ang)), side = new Vector3(-dir.z, 0, dir.x);
        const a = dir.scale(-R).add(side.scale(off)), b = dir.scale(R).add(side.scale(off)); a.y = b.y = h;
        this.ships.push({ root, a, b, u: ((k * 0.37) % 1), speed, bank: 0, lights, phase: k * 1.7 });
      }
    });
  }
  update(dt: number, t: number) {
    for (const s of this.ships) {
      const len = Vector3.Distance(s.a, s.b); s.u += (s.speed * dt) / len; if (s.u > 1) { s.u -= 1; }
      Vector3.LerpToRef(s.a, s.b, s.u, s.root.position); s.root.position.y += Math.sin(t * 0.3 + s.phase) * 1.5;
      const d = s.b.subtract(s.a); s.root.rotation.y = Math.atan2(d.x, d.z); s.root.rotation.z = Math.sin(t * 0.25 + s.phase) * 0.04;
      const blink = (t + s.phase) % 1.4 < 0.12; s.lights[2].isVisible = blink;
      s.lights[0].isVisible = s.lights[1].isVisible = (t + s.phase) % 2.2 < 1.6;
    }
  }
}

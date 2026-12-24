// Story NPCs (M5): Captain Arman and later characters. Loads `models-opt/<id>.glb` with retargeted clips,
// normalises the height, plays looping/one-shot clips with cross-fades (reuses the hero Animator) and can turn to face
// a point (talking to the player).
import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Animator, type ClipMeta } from './animator';
import { Cloth } from './cloth';
import { applyModelFixes } from './modelFixes';
import { emoteFx } from './emoteFx';

const HEIGHT: Record<string, number> = { arman: 1.8 };
// photo-scanned citizens (Renderpeople etc.) are normalised files: feet on y = 0, real metres (skinned bounds are unreliable)
/** posed height of Sketchfab rigs centred at load (Damir: auto-rigged Male Rover, Mira: Zani with her own rig); the
 *  z centre is the body's, not the bounding box's (Mira's ropes trail far behind before the cloth lets them hang) */
const POSED: Record<string, number> = { mira: 1.74 }, POSED_Z: Record<string, number> = { mira: 0.5 };
const NATIVE: Record<string, number> = { damir: 1.8, 'rp-eric': 1.8, 'rp-carla': 1.68, 'rp-claudia': 1.7, 'rp-nathan': 1.8, 'rp-sophia': 1.66, 'rp-manuel': 1.78, 'scifi-male': 1.78, 'face-male': 1.8 };
let meta: Promise<Record<string, Record<string, ClipMeta>>> | null = null;

export class Npc {
  readonly root: TransformNode; readonly meshes: AbstractMesh[]; cloth: Cloth | null = null;
  private yaw = 0; private targetYaw = 0;
  /** S6: true while a cutscene directs this character (the chapter's «turn to the player when near» is off) */
  scripted = false;
  private constructor(readonly id: string, private container: AssetContainer, root: TransformNode, meshes: AbstractMesh[], readonly animator: Animator) { this.root = root; this.meshes = meshes; }

  static async load(id: string, scene: Scene, shadows?: ShadowGenerator) {
    meta ??= fetch('data/clips.json').then(r => r.json());
    const [c, m] = await Promise.all([LoadAssetContainerAsync(`models-opt/${id}.glb`, scene), meta]);
    c.addAllToScene(); for (const g of c.animationGroups) g.stop();
    const root = new TransformNode('npc_' + id, scene), model = c.meshes[0]; model.parent = root;
    const meshes = c.meshes.filter(x => x.getTotalVertices() > 0);
    for (const x of meshes) { x.alwaysSelectAsActiveMesh = true; x.receiveShadows = true; x.isPickable = false; shadows?.addShadowCaster(x); }
    applyModelFixes(id, c.transformNodes);
    if (POSED[id]) {
      // Sketchfab rigs whose bind pose lies in another space: measure the posed body, centre it, feet on the ground
      for (const sk of c.skeletons) sk.prepare(true);
      let lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9);
      for (const x of meshes) { x.computeWorldMatrix(true); x.refreshBoundingInfo({ applySkeleton: true }); const b = x.getBoundingInfo().boundingBox; lo = Vector3.Minimize(lo, b.minimumWorld); hi = Vector3.Maximize(hi, b.maximumWorld); }
      const s = POSED[id] / Math.max(0.3, hi.y - lo.y); model.scaling.scaleInPlace(s);
      model.position.addInPlaceFromFloats(-(lo.x + hi.x) / 2 * s, -lo.y * s, -(POSED_Z[id] ?? (lo.z + hi.z) / 2) * s);
    } else if (!NATIVE[id]) {
      const { min, max } = model.getHierarchyBoundingVectors(true), h = max.y - min.y, s = h > 0.3 ? (HEIGHT[id] ?? 1.75) / h : 1;
      model.scaling.scaleInPlace(s); model.position.y -= min.y * s;
    }
    const n = new Npc(id, c, root, meshes, new Animator(new Map(c.animationGroups.map(g => [g.name, g])), m[id] ?? {}));
    n.cloth = Cloth.attach(scene, c.transformNodes); // coats, cloaks, ropes swing (Mira)
    n.animator.onShot = name => emoteFx(root, name, POSED[id] ?? HEIGHT[id] ?? 1.75);
    return n;
  }
  /** turn (smoothly) towards a world point */
  face(p: Vector3) { this.targetYaw = Math.atan2(p.x - this.root.position.x, p.z - this.root.position.z); }
  /** one-shot gesture (wave, bow, respond, guide, call…) */
  gesture(clip: string) { if (this.animator.has(clip)) this.animator.play(clip, { fadeIn: 0.25, fadeOut: 0.35 }); }
  update(dt: number, speed = 0) {
    let d = this.targetYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 5);
    this.root.rotation.y = this.yaw;
    this.animator.update(dt, { speed, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false });
  }
  dispose() { this.cloth?.dispose(); this.container.dispose(); this.root.dispose(); }
}

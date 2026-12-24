// Loads a hero model (optimized GLB with retargeted clips), normalises its size and exposes an Animator.
import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Animator, type ClipMeta } from './animator';
import { Cloth } from './cloth';
import { emoteFx } from './emoteFx';

export const HERO_IDS = ['kai', 'aiko', 'ren', 'yuna', 'mask'] as const;
export type HeroId = typeof HERO_IDS[number];
export const HERO_NAMES: Record<HeroId, string> = { kai: 'KAI', aiko: 'AIKO', ren: 'REN', yuna: 'YUNA', mask: 'MASK' };
export const TARGET_HEIGHT: Record<HeroId, number> = { kai: 1.8, aiko: 1.72, ren: 1.8, yuna: 1.68, mask: 1.9 };

let clipMeta: Promise<Record<string, Record<string, ClipMeta>>> | null = null;
const loadClipMeta = () => clipMeta ??= fetch('data/clips.json').then(r => r.json());

export class Hero {
  /** moves and yaws with the character (feet at origin) */
  readonly root: TransformNode;
  readonly animator: Animator;
  readonly meshes: AbstractMesh[];
  /** coat / skirt secondary motion (null when the outfit has none) */
  cloth: Cloth | null = null;
  private constructor(readonly id: HeroId, readonly scene: Scene, private container: AssetContainer, root: TransformNode, meshes: AbstractMesh[], animator: Animator) {
    this.root = root; this.meshes = meshes; this.animator = animator;
  }

  static async load(id: HeroId, scene: Scene, shadows?: ShadowGenerator): Promise<Hero> {
    const [container, meta] = await Promise.all([LoadAssetContainerAsync(`models-opt/${id}.glb`, scene), loadClipMeta()]);
    container.addAllToScene();
    for (const g of container.animationGroups) g.stop();
    const root = new TransformNode(`hero_${id}`, scene);
    const model = container.meshes[0];
    model.parent = root;
    const meshes = container.meshes.filter(m => m.getTotalVertices() > 0);
    for (const m of meshes) {
      m.refreshBoundingInfo({ applySkeleton: true });
      m.alwaysSelectAsActiveMesh = true; // skinned bounds move with the animation; never cull the player
      m.receiveShadows = true; shadows?.addShadowCaster(m);
      // glTF gives a light slot per scene light; too many and the shader exceeds WebGL's uniform-buffer limit
      const mt = m.material as unknown as { maxSimultaneousLights?: number } | null; if (mt && (mt.maxSimultaneousLights ?? 0) > 6) mt.maxSimultaneousLights = 6;
    }
    const { min, max } = model.getHierarchyBoundingVectors(true);
    const h = max.y - min.y;
    const s = h > 0.3 ? TARGET_HEIGHT[id] / h : 1;
    model.scaling.scaleInPlace(s);
    model.position.y -= min.y * s;
    const groups = new Map(container.animationGroups.map(g => [g.name, g]));
    const hero = new Hero(id, scene, container, root, meshes, new Animator(groups, meta[id] ?? {}));
    hero.cloth = Cloth.attach(scene, container.transformNodes);
    hero.animator.onShot = n => emoteFx(hero.root, n);
    return hero;
  }

  setVisible(v: boolean) { for (const m of this.meshes) m.isVisible = v; }
  dispose() { this.cloth?.dispose(); this.container.dispose(); this.root.dispose(); }
}

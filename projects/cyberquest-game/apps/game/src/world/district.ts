// Chapter world: the supplied cyberpunk city, the street approach and the neon garage, placed exactly as in the
// previous build (city at the origin, garage at x −10.5…13.5, z 119…137, entrance facing the city) with static
// Havok mesh colliders so the player walks on the real geometry.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { buildCityEdges, type CityEdges } from './edges';
import { DayNight } from './daynight';
import type { CityLife } from './life';
import { loadGarages } from './garages';
import { loadTowers, type Towers } from './towers';
import type { World } from '../engine/boot';

export const GARAGE = { front: 119, back: 137, minX: -10.5, maxX: 13.5, offsetX: 13.5 };
/** garage-local Blender metres (x right, y depth, z up) → world */
export const garagePoint = (x: number, y: number, z = 0) => new Vector3(GARAGE.offsetX - x, z, GARAGE.front + y);

export interface District { spawn: Vector3; spawnYaw: number; update(t: number, dt: number): void; meshes: AbstractMesh[]; setBlackout(level: number): void; edges: CityEdges; dayNight: DayNight;
  /** pedestrians, traffic and flying cars (attached once the navigation grid exists) */
  life: CityLife | null;
  /** where the player stands, for people and cars to react */
  playerFeet: (() => Vector3) | null;
  /** the five «СЕНІМ» signal towers and MASK's spire on the skyline */
  towers: Towers }

export async function loadDistrict(world: World, onProgress?: (label: string, f: number) => void): Promise<District> {
  const { scene, shadows } = world;
  const names = ['neon-garage-v1', 'city-garage-approach-v1', 'cyberpunk-city'] as const;
  const meshes: AbstractMesh[] = [];
  let done = 0;
  const containers = await Promise.all(names.map(async n => {
    const c = await LoadAssetContainerAsync(`models-opt/${n}.glb`, scene);
    onProgress?.(n, ++done / names.length);
    return c;
  }));
  const emissive: { m: PBRMaterial; base: Color3 }[] = [];
  containers.forEach((c, i) => {
    c.addAllToScene();
    for (const g of c.animationGroups) g.stop();
    const root = c.meshes[0];
    if (i === 0) { root.position.set(GARAGE.offsetX, 0, GARAGE.front); root.rotationQuaternion = null; root.rotation.y = Math.PI; }
    root.computeWorldMatrix(true);
    for (const m of c.meshes) {
      if (m.getTotalVertices() === 0) continue;
      m.computeWorldMatrix(true);
      m.receiveShadows = true; m.isPickable = false;
      if (i === 0) shadows.addShadowCaster(m); // interior props cast shadows; the huge city mesh does not need to
      new PhysicsAggregate(m as Mesh, PhysicsShapeType.MESH, { mass: 0, friction: 0.8, restitution: 0 }, scene);
      m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true;
      meshes.push(m);
    }
    for (const t of c.transformNodes) { t.computeWorldMatrix(true); t.freezeWorldMatrix(); } // static hierarchy: skip per-frame matrix work
    for (const mat of c.materials as PBRMaterial[]) {
      mat.maxSimultaneousLights = 6;
      if (i > 0 && mat.emissiveColor) emissive.push({ m: mat, base: mat.emissiveColor.clone() });
    }
  });

  // the city never ends in empty space: filler towers, ground, barriers, mountains (milestone M4)
  const [edges, towers] = await Promise.all([buildCityEdges(scene), loadTowers(scene), loadGarages(scene)]);
  // real-time day and night + weather; city lights follow it, MASK's blackout dims them further
  const dayNight = new DayNight(scene, world);
  dayNight.addWetSurfaces(containers.slice(1).flatMap(c => c.materials as PBRMaterial[]));
  let blackout = 0, nightK = 1;
  const applyLights = () => { for (const e of emissive) e.m.emissiveColor = e.base.scale((1 - blackout * 0.85) * (0.55 + 0.45 * nightK)); edges.setNight(nightK * (1 - blackout * 0.8)); };
  dayNight.onNight = k => { nightK = k; applyLights(); district.life?.setNight(k); };

  // garage interior lights (matched to the previous build)
  for (const [p, hex, power, range] of [[[14, 8.5, 6], '#90dfff', 58, 24], [[2.1, 14.5, 2.5], '#ffb565', 24, 10], [[12, 16, 2.6], '#ffbd7b', 25, 14], [[13.5, 1, 4.7], '#70caff', 35, 18]] as const) {
    const l = new PointLight('garageLight', garagePoint(p[0], p[1], p[2]), scene);
    l.diffuse = Color3.FromHexString(hex); l.intensity = power * 0.55; l.range = range;
  }

  const district: District = {
    // inside the garage, facing the entrance (−Z); x = 3 keeps clear of the wheel chock strip at x −1.5…1, z 125.6
    spawn: new Vector3(3, 0.05, 127.5), spawnYaw: Math.PI,
    meshes, edges, dayNight,
    life: null, playerFeet: null, towers,
    update(t: number, dt: number) {
      const cam = scene.activeCamera?.position ?? Vector3.Zero();
      edges.update(t); towers.update(t); dayNight.update(dt, cam);
      district.life?.update(dt, cam, district.playerFeet ? { feet: district.playerFeet() } : null);
    },
    /** 0 = city lights on, 1 = full blackout (MASK's attack) */
    setBlackout(level: number) { blackout = level; applyLights(); },
  };
  return district;
}

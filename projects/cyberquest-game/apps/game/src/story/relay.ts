// M8: MASK's relay masts inside the district. Towers 3–5 stand far away on the skyline; each is fed by a 16 m lattice
// relay mast (the signal-tower model at relay size) on a plaza the player can reach. A captured relay glows red and
// carries MASK's parasite module; freeing it turns its far tower cyan. In chapter 7 the whole mast is brought down:
// it tips over around its base with growing speed and crashes across the plaza in sparks, dust and debris.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PBRMaterial as PBR } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { ChapterRuntime } from './runtime';
import { Parasite } from './parasite';
import { ground } from './flow';
import { sparks } from './fx';

const RED = Color3.FromHexString('#ff2d55'), CYAN = Color3.FromHexString('#22d3ee');

export class Relay {
  readonly root: TransformNode; parasite!: Parasite; private glows: PBRMaterial[] = []; private colliders: Mesh[] = []; private aggs: PhysicsAggregate[] = [];
  private debris: { m: Mesh; v: Vector3; w: Vector3; life: number }[] = []; height = 16; fallen = false; private blocked: [number, number][] = [];
  private constructor(private rt: ChapterRuntime, x: number, z: number, readonly gy: number) {
    this.root = new TransformNode('maskRelay', rt.sb.world.scene); this.root.position.set(x, gy, z);
  }

  static async create(rt: ChapterRuntime, x: number, z: number, yaw = 0, height = 16) {
    const scene = rt.sb.world.scene, r = new Relay(rt, x, z, ground(rt, x, z)); r.height = height; r.root.rotation.y = yaw;
    const c = await LoadAssetContainerAsync('models-opt/signal-tower.glb', scene);
    const inst = c.instantiateModelsToScene(n => `${n}_relay`, true, { doNotInstantiate: true });
    const m = inst.rootNodes[0] as TransformNode; m.parent = r.root; m.rotationQuaternion = null;
    const { min, max } = m.getHierarchyBoundingVectors(true), s = height / Math.max(1, max.y - min.y);
    m.scaling.scaleInPlace(s); m.position.y = -min.y * s;
    for (const mm of m.getChildMeshes(false)) {
      mm.isPickable = false; const mt = mm.material as PBRMaterial | null;
      if (mt?.name.includes('TOWER_Glow')) { mt.emissiveColor = RED.clone(); mt.fogEnabled = false; r.glows.push(mt); }
    }
    // a concrete pad and solid legs: the player walks around the mast, shots hit it
    const pad = MeshBuilder.CreateBox('relayPad', { width: 5.4, depth: 5.4, height: 0.3 }, scene); pad.parent = r.root; pad.position.y = 0.12;
    const pm = new PBR('relayPad', scene); pm.albedoColor = Color3.FromHexString('#4a4f5c'); pm.metallic = 0; pm.roughness = 0.85; pad.material = pm; pad.isPickable = false;
    const leg = MeshBuilder.CreateBox('relayLegs', { width: 3, depth: 3, height: 6 }, scene); leg.position.set(x, r.gy + 3, z); leg.isVisible = false; leg.isPickable = false;
    r.colliders.push(leg); r.aggs.push(new PhysicsAggregate(leg, PhysicsShapeType.BOX, { mass: 0 }, scene));
    // the nav grid learns about the mast: walkers (guards, brutes) and route dots go around it
    const g = rt.grid, [ci, cj] = g.toCell(x, z), R = Math.ceil(2.2 / g.cell);
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      if (i < 0 || j < 0 || i >= g.w || j >= g.h) continue; const c = g.center(i, j); if (Math.hypot(c.x - x, c.z - z) > 2.2) continue;
      const k = j * g.w + i; r.blocked.push([k, g.walk[k]]); g.walk[k] = 0;
    }
    // MASK's module clamped near the top
    r.parasite = new Parasite(scene, new Vector3(x, r.gy + height * 0.72, z), r.gy, 1.6);
    const off = rt.onTick(dt => { r.parasite.update(dt); r.tick(dt); }); rt.onDispose(() => { off(); r.dispose(); });
    return r;
  }

  /** freed: the relay (and its far tower) glow cyan */
  setFreed() { for (const g of this.glows) g.emissiveColor = CYAN.clone(); }

  /** chapter 7: the whole mast tips over towards `dir` and crashes; `shake` kicks the camera */
  async fall(dir: Vector3, shake: (k: number) => void) {
    if (this.fallen) return; this.fallen = true;
    const scene = this.rt.sb.world.scene; for (const a of this.aggs) a.dispose(); for (const c of this.colliders) c.dispose(); this.aggs = []; this.colliders = [];
    // the module rides down with the mast
    const p = this.parasite.root, wp = p.getAbsolutePosition().clone(); p.parent = this.root; p.setAbsolutePosition(wp);
    const axis = new Vector3(dir.z, 0, -dir.x).normalize(); // tip around the horizontal axis across the fall direction
    const pivot = new TransformNode('relayPivot', scene); pivot.position.copyFrom(this.root.position); this.root.parent = pivot; this.root.position.set(0, 0, 0);
    sparks(scene, pivot.position.add(new Vector3(0, 1, 0)), '#ffb347', 120, 8); shake(0.5);
    let th = 0.02, w = 0; const wait = () => new Promise<void>(res => { scene.onAfterRenderObservable.addOnce(() => res()); setTimeout(res, 40); });
    while (th < Math.PI / 2 - 0.05) {
      const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000 || 1 / 60);
      w += (9.81 * 1.5 / this.height) * Math.sin(th) * dt * 2.2; th += w * dt; // a falling rod speeds up as it tips
      pivot.rotationQuaternion = null; pivot.rotation.set(0, 0, 0); pivot.rotate(axis, th);
      if (Math.random() < 0.4) sparks(scene, pivot.position.add(dir.scale(Math.sin(th) * this.height * Math.random())).add(new Vector3(0, Math.cos(th) * this.height * Math.random(), 0)), '#ff7a3c', 10, 3);
      await wait();
    }
    // impact along the whole length: dust, sparks and debris, a heavy shake
    for (let i = 1; i <= 6; i++) { const at = pivot.position.add(dir.scale(this.height * i / 6)); at.y = this.gy + 0.4; sparks(scene, at, '#9ca3af', 90, 6); sparks(scene, at, '#ffb347', 60, 9); }
    shake(1.2);
    const mats = [new PBR('relayDebrisA', scene), new PBR('relayDebrisB', scene)]; mats[0].albedoColor = Color3.FromHexString('#2a2e38'); mats[1].albedoColor = Color3.FromHexString('#8a929e'); for (const m of mats) { m.metallic = 0.9; m.roughness = 0.4; }
    for (let i = 0; i < 30; i++) {
      const m = MeshBuilder.CreateBox('relayDebris', { width: 0.15 + Math.random() * 0.5, height: 0.08 + Math.random() * 0.2, depth: 0.3 + Math.random() * 1.1 }, scene); m.material = mats[i % 2]; m.isPickable = false;
      const at = pivot.position.add(dir.scale(this.height * Math.random())); at.y = this.gy + 0.5; m.position.copyFrom(at);
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      this.debris.push({ m, v: new Vector3(Math.cos(a) * sp, 3 + Math.random() * 6, Math.sin(a) * sp), w: new Vector3(Math.random() * 7, Math.random() * 7, Math.random() * 7), life: 5 + Math.random() * 3 });
    }
    for (let i = 0; i < 60; i++) await wait();
  }

  private tick(dt: number) {
    for (const d of this.debris) {
      d.life -= dt; d.v.y -= 14 * dt; d.m.position.addInPlace(d.v.scale(dt)); d.m.rotation.addInPlace(d.w.scale(dt));
      if (d.m.position.y < this.gy + 0.1) { d.m.position.y = this.gy + 0.1; d.v.scaleInPlace(0.35); d.v.y = Math.abs(d.v.y) * 0.35; d.w.scaleInPlace(0.5); }
      if (d.life < 1) d.m.visibility = Math.max(0, d.life); if (d.life <= 0) d.m.dispose();
    }
    this.debris = this.debris.filter(d => d.life > 0);
  }

  dispose() { for (const [k, v] of this.blocked) this.rt.grid.walk[k] = v; this.blocked = []; for (const d of this.debris) d.m.dispose(); for (const a of this.aggs) a.dispose(); for (const c of this.colliders) c.dispose(); this.parasite.dispose(); this.root.dispose(false, true); }
}

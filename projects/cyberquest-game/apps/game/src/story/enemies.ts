// M7 enemies. Every enemy has health, armour (reduced by the weapon's pierce), hit spheres (weak points deal more),
// a health bar over its head once it is hurt, a readable red telegraph before every attack, and falls apart in sparks
// when it shuts down — robots and drones only, nothing bleeds.
//   Drones:   «Фишер» (holds 7 m, slow orb) · scout (fast, weak shots) · bomber (dives, ground ring, explodes) ·
//             «Көз» eye (patrols with a light cone; seeing the player raises the alarm)
//   Walkers:  guard robot (hacked patrol robot: walks the nav grid, visor glows, three-bolt bursts) ·
//             «Брутфорс» brute (heavy mech: armoured, ground slam ring — jump it —, glowing weak core on its back)
//   Crawlers: «Құрт» worm bots (segmented, slither in and bite)
//   Objects:  tower supports (MASK's parasite module stands on them)
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { NavGrid } from '../world/navgrid';
import { sparks } from './fx';

export type EnemyKind = 'fisher' | 'scout' | 'bomber' | 'eye' | 'guard' | 'brute' | 'worm' | 'support' | 'queen' | 'clone' | 'echo' | 'speaker' | 'nest';

export const glowMat = (scene: Scene, name: string, hex: string, alpha = 1) => {
  const m = new StandardMaterial(name, scene); m.emissiveColor = Color3.FromHexString(hex); m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black();
  m.disableLighting = true; m.alpha = alpha; if (alpha < 1) { m.alphaMode = 1; m.backFaceCulling = false; } return m;
};

/** glTF materials arrive with one light slot per scene light; past ~9 the shader exceeds WebGL's uniform-buffer limit
 *  and never compiles (the model stays invisible). Every model added during a fight goes through this. */
export function fitLights(root: TransformNode, max = 4) {
  for (const m of root.getChildMeshes(false)) { const mt = m.material as unknown as { maxSimultaneousLights?: number } | null; if (mt && (mt.maxSimultaneousLights ?? 0) > max) mt.maxSimultaneousLights = max; }
}

// ---------- shared assets (one container per model, cloned per enemy) ----------
/** v55: some rigs give every sub-mesh its own skin over the same joints — the MASK mech has 98 meshes with 98
 *  skeletons × 105 bones, every one recomputed (and uploaded as a bone texture) each frame. Such a skin differs from the
 *  first one only by a fixed matrix M (its bind space: inverseBind_k = M × inverseBind_0 for every bone). Baking M into
 *  the mesh's vertices lets it use the first skeleton with the same skinned result (checked live: < 0.0001 m), so each
 *  copy of the model carries one skeleton instead of 98. Skins that do not fit are left as they are. */
function shareSkeletons(c: AssetContainer) {
  const k0 = c.skeletons[0]; if (!k0 || c.skeletons.length < 2) return;
  const inv0 = k0.bones[0]?.getAbsoluteInverseBindMatrix().clone().invert(); if (!inv0) return;
  const bake = new Map<typeof k0, ReturnType<typeof inv0.multiply>>();
  for (const k of c.skeletons) {
    if (k === k0 || k.bones.length !== k0.bones.length || !k.bones.every((b, i) => b.name === k0.bones[i].name)) continue;
    const M = k.bones[0].getAbsoluteInverseBindMatrix().multiply(inv0);
    const fits = k.bones.every((b, i) => {
      const want = b.getAbsoluteInverseBindMatrix().m, got = M.multiply(k0.bones[i].getAbsoluteInverseBindMatrix()).m;
      for (let n = 0; n < 16; n++) if (Math.abs(want[n] - got[n]) > 1e-3 * (1 + Math.abs(want[n]))) return false;
      return true;
    });
    if (fits) bake.set(k, M);
  }
  if (!bake.size) return;
  for (const m of c.meshes) {
    const M = m.skeleton && bake.get(m.skeleton); if (!M || !(m instanceof Mesh)) continue;
    if ((m.geometry?.meshes.length ?? 0) > 1) m.makeGeometryUnique();
    m.bakeTransformIntoVertices(M); m.skeleton = k0;
  }
  const used = new Set(c.meshes.map(m => m.skeleton));
  for (const k of c.skeletons.filter(k => !used.has(k))) k.dispose();
  c.skeletons = c.skeletons.filter(k => used.has(k));
}
const containers = new Map<string, Promise<AssetContainer>>();
export function model(scene: Scene, file: string) {
  // v54 fix: the glTF loader starts a file's first clip on the container's own nodes (robot-police: «TempMotion», whose
  // first key puts the hips 4 m under the floor). Clones copy the template's pose at the moment they are made, so every
  // guard spawned later stood buried, only its floating red visor visible, and the hits landed on «nothing». Stopped at
  // load, the template keeps its rest pose.
  const key = file + '#' + scene.uid; if (!containers.has(key)) containers.set(key, LoadAssetContainerAsync(`models-opt/${file}.glb`, scene).then(c => { for (const g of c.animationGroups) g.stop(); shareSkeletons(c); return c; }));
  return containers.get(key)!;
}
export function clearModels() { for (const p of containers.values()) void p.then(c => c.dispose()).catch(() => {}); containers.clear(); }
let uid = 0;

// ---------- world the enemies act in (implemented by Combat) ----------
export interface PlayerView { feet: Vector3; chest: Vector3; active: boolean; airborne: boolean }
export interface EnemyWorld {
  scene: Scene; grid: NavGrid | null; t: number; player: PlayerView;
  /** enemy projectile */
  shoot(from: Vector3, to: Vector3, opt: { speed: number; dmg: number; color: string; size?: number; style?: 'orb' | 'bolt' | 'card'; spread?: number }): void;
  /** direct damage to the player (explosions, slams, bites) */
  hurt(dmg: number, from: Vector3): void;
  /** ground telegraph: a red ring that fills for `seconds`, then `fire()` */
  telegraph(center: Vector3, radius: number, seconds: number, color: string, fire: () => void): void;
  /** expanding sound wave (Echo): hits a grounded player without cover when the front passes */
  wave(center: Vector3, maxR: number, speed: number, dmg: number, color: string): void;
  /** nothing solid between a and b */
  sight(a: Vector3, b: Vector3): boolean;
  add(e: Enemy): void;
  near(p: Vector3, r: number): Enemy[];
  floor(x: number, z: number): number;
  alarm(by: Enemy): void;
}

export interface HitSphere { c: Vector3; r: number; mul?: number; ignoreArmor?: boolean; part?: string }

// ---------- health bar ----------
export class HealthBar {
  private bg: Mesh; private fill: Mesh; private w: number; shown = 0;
  constructor(scene: Scene, width: number, color: string) {
    this.w = width;
    this.bg = MeshBuilder.CreatePlane('hpBg', { width: width + 0.06, height: 0.13 }, scene); this.bg.billboardMode = Mesh.BILLBOARDMODE_ALL; this.bg.isPickable = false;
    const bm = glowMat(scene, 'hpBgMat', '#0a0f1f'); bm.alpha = 0.85; bm.backFaceCulling = false; this.bg.material = bm;
    this.fill = MeshBuilder.CreatePlane('hpFill', { width, height: 0.07 }, scene); this.fill.parent = this.bg; this.fill.isPickable = false; this.fill.position.z = -0.01;
    const fm = glowMat(scene, 'hpFillMat', color); fm.backFaceCulling = false; fm.zOffset = -2; this.fill.material = fm;
    this.bg.setEnabled(false);
  }
  update(at: Vector3, f: number, dt: number) {
    this.shown = Math.max(0, this.shown - dt); const on = this.shown > 0 && f > 0;
    this.bg.setEnabled(on); if (!on) return;
    this.bg.position.copyFrom(at); const k = Math.max(0.001, f); this.fill.scaling.x = k; this.fill.position.x = -(1 - k) * this.w / 2;
  }
  dispose() { this.fill.dispose(false, true); this.bg.dispose(false, true); }
}

// ---------- base ----------
export abstract class Enemy {
  abstract readonly kind: EnemyKind;
  name = ''; hp: number; max: number; armor = 0; radius = 0.8; height = 0; barY = 1.2;
  /** 0 alive · >0 seconds left of the shut-down animation · −1 removed */
  dead = 0; hitT = 0; stun = 0; boss = false; invulnerable = false; flying = false;
  /** counts towards "enemies left" (supports and speakers are objectives of their own) */
  counts = true;
  readonly root: TransformNode; protected bar: HealthBar | null = null; protected spin = 0; readonly id = ++uid;
  ready: Promise<void> = Promise.resolve();
  constructor(protected w: EnemyWorld, hp: number, pos: Vector3, barColor = '#ff2d55', barWidth = 1.0) {
    this.hp = this.max = hp; this.root = new TransformNode(`enemy${uid}`, w.scene); this.root.position.copyFrom(pos);
    if (barWidth > 0) this.bar = new HealthBar(w.scene, barWidth, barColor);
  }
  center() { return this.root.position.add(new Vector3(0, this.height, 0)); }
  spheres(): HitSphere[] { return [{ c: this.center(), r: this.radius }]; }
  /** apply a hit; returns the damage dealt (0 when deflected) */
  damage(dmg: number, pierce: number, at: Vector3, s?: HitSphere): number {
    if (this.dead || this.invulnerable) { sparks(this.w.scene, at, '#94a3b8', 8, 2); return 0; }
    const eff = dmg * (s?.mul ?? 1) * (s?.ignoreArmor ? 1 : 1 - this.armor * (1 - pierce));
    this.hp -= eff; this.hitT = 0.1; if (this.bar) this.bar.shown = 4;
    sparks(this.w.scene, at, s?.mul && s.mul > 1 ? '#fde047' : '#7df9ff', s?.mul && s.mul > 1 ? 30 : 16, 3);
    this.onHurt(eff, at);
    if (this.hp <= 0) this.kill();
    return eff;
  }
  kill() { if (this.dead) return; this.hp = 0; this.dead = this.flying ? 1.4 : 2.2; this.spin = (Math.random() - 0.5) * 12; sparks(this.w.scene, this.center(), '#ffb347', 70, 6); this.onDeath(); }
  protected onHurt(_dmg: number, _at: Vector3) {}
  protected onDeath() {}
  protected abstract act(dt: number): void;
  tick(dt: number) {
    this.hitT = Math.max(0, this.hitT - dt); this.stun = Math.max(0, this.stun - dt);
    if (this.dead > 0) {
      this.dead -= dt; this.dying(dt);
      if (this.dead <= 0) { this.dispose(); this.dead = -1; }
    } else if (this.dead === 0) { if (this.stun > 0) { this.root.rotation.z = Math.sin(this.w.t * 40) * 0.08; } else this.act(dt); }
    this.bar?.update(this.root.position.add(new Vector3(0, this.barY, 0)), this.hp / this.max, this.dead ? 99 : dt);
  }
  protected dying(dt: number) {
    if (this.flying) { const fl = this.w.floor(this.root.position.x, this.root.position.z); this.root.position.y = Math.max(fl + 0.15, this.root.position.y - dt * 3.2); this.root.rotation.y += this.spin * dt; this.root.rotation.z += dt * 2; }
    else { this.root.rotation.x = Math.min(Math.PI / 2, this.root.rotation.x + dt * 1.6); if (this.dead < 0.8) this.root.position.y -= dt * 0.8; }
  }
  /** distance to the player on the ground plane */
  protected flat() { const p = this.w.player.feet; return Math.hypot(p.x - this.root.position.x, p.z - this.root.position.z); }
  protected face(target: Vector3, dt: number, rate = 6) {
    const want = Math.atan2(target.x - this.root.position.x, target.z - this.root.position.z);
    let d = want - this.root.rotation.y; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    this.root.rotation.y += d * Math.min(1, dt * rate);
  }
  dispose() { this.bar?.dispose(); this.root.dispose(false, true); }
}

// ---------- drones ----------
interface DroneSpec { hp: number; scale: number; color: string; orbit: number; speed: number; tele: number; cool: [number, number]; dmg: number; shot: number; alt: number }
const DRONES: Record<'fisher' | 'scout' | 'bomber' | 'eye', DroneSpec> = {
  fisher: { hp: 10, scale: 1.8, color: '#ff2d55', orbit: 7, speed: 3.4, tele: 0.7, cool: [2.4, 3.6], dmg: 12, shot: 9, alt: 2.5 },
  scout: { hp: 5, scale: 1.15, color: '#fb923c', orbit: 5, speed: 6.5, tele: 0.35, cool: [1.1, 1.9], dmg: 6, shot: 15, alt: 2.1 },
  bomber: { hp: 6, scale: 1.45, color: '#facc15', orbit: 0, speed: 5.2, tele: 1.1, cool: [0, 0], dmg: 28, shot: 0, alt: 1.9 },
  eye: { hp: 8, scale: 1.6, color: '#a855f7', orbit: 6, speed: 2.2, tele: 0, cool: [0, 0], dmg: 0, shot: 0, alt: 4.2 },
};

export class Drone extends Enemy {
  readonly kind: 'fisher' | 'scout' | 'bomber' | 'eye';
  private eye!: Mesh; private eyeMat!: StandardMaterial; private spec: DroneSpec; private anchor: Vector3; private angle = Math.random() * 6.28;
  private cool: number; private tele = 0; private armed = 0; private spot = 0; private light: SpotLight | null = null; private cone: Mesh | null = null;
  /** index among its group, spreads the orbit */
  slot = Math.floor(Math.random() * 6);
  constructor(w: EnemyWorld, kind: 'fisher' | 'scout' | 'bomber' | 'eye', pos: Vector3) {
    const spec = DRONES[kind]; super(w, spec.hp, new Vector3(pos.x, w.floor(pos.x, pos.z) + spec.alt, pos.z), spec.color, 0.9);
    this.kind = kind; this.spec = spec; this.flying = true; this.radius = 0.55 * spec.scale; this.barY = 0.7; this.anchor = pos.clone(); this.cool = 1 + Math.random() * 1.5;
    this.name = { fisher: '«Фишер» дроны', scout: 'Барлаушы дрон', bomber: 'Бомба-дрон', eye: '«Көз» дроны' }[kind];
    this.ready = this.build();
  }
  private async build() {
    const c = await model(this.w.scene, 'drone'); if (this.dead || this.root.isDisposed()) return;
    const inst = c.instantiateModelsToScene(n => `${n}_d${this.id}`, false, { doNotInstantiate: true });
    const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; m.scaling.scaleInPlace(this.spec.scale); fitLights(m);
    for (const g of inst.animationGroups) g.start(true, this.kind === 'scout' ? 1.6 : 1);
    for (const mm of m.getChildMeshes(false)) mm.isPickable = false;
    const ring = MeshBuilder.CreateTorus('droneRing', { diameter: 0.85 * this.spec.scale, thickness: 0.035, tessellation: 40 }, this.w.scene);
    ring.material = glowMat(this.w.scene, 'droneRing', this.spec.color, 0.8); ring.parent = this.root; ring.position.y = -0.12; ring.isPickable = false;
    this.eyeMat = glowMat(this.w.scene, 'droneEye', this.spec.color);
    this.eye = MeshBuilder.CreateSphere('droneEye', { diameter: 0.13 * this.spec.scale, segments: 12 }, this.w.scene); this.eye.material = this.eyeMat; this.eye.parent = this.root; this.eye.position.set(0, -0.02, 0.28 * this.spec.scale); this.eye.isPickable = false;
    if (this.kind === 'bomber') { // a glowing charge slung under the body
      const b = MeshBuilder.CreateSphere('bomb', { diameter: 0.34, segments: 16 }, this.w.scene); b.material = glowMat(this.w.scene, 'bombMat', '#f59e0b'); b.parent = this.root; b.position.y = -0.3; b.isPickable = false;
    }
    if (this.kind === 'eye') { // searchlight cone: what the drone sees
      this.light = new SpotLight('eyeLight', Vector3.Zero(), new Vector3(0, -1, 0.9), 0.75, 6, this.w.scene); this.light.diffuse = Color3.FromHexString('#d8b4fe'); this.light.intensity = 30; this.light.range = 18; this.light.parent = this.root;
      this.cone = MeshBuilder.CreateCylinder('eyeCone', { diameterTop: 0.1, diameterBottom: 7.5, height: 9, tessellation: 32 }, this.w.scene);
      this.cone.material = glowMat(this.w.scene, 'eyeCone', '#a855f7', 0.08); this.cone.parent = this.root; this.cone.isPickable = false;
      this.cone.rotation.x = -0.83; this.cone.position.set(0, -3.4, 2.9);
    }
  }
  protected act(dt: number) {
    const w = this.w, P = w.player, me = this.root.position, chest = P.chest, toP = chest.subtract(me), dist = toP.length(), s = this.spec;
    let target: Vector3;
    if (this.kind === 'bomber' && P.active && dist < 26) {
      target = this.armed > 0 ? me.clone() : new Vector3(chest.x, w.floor(chest.x, chest.z) + s.alt, chest.z);
      if (!this.armed && this.flat() < 2.6) { // arm: the ground ring shows the blast radius
        this.armed = 1; const at = me.clone();
        w.telegraph(new Vector3(at.x, w.floor(at.x, at.z), at.z), 3.3, s.tele, '#facc15', () => { if (!this.dead) this.explode(); });
      }
    } else if (this.kind === 'eye') {
      this.angle += dt * 0.25; const a = this.angle + this.slot * 2.1;
      target = new Vector3(this.anchor.x + Math.cos(a) * s.orbit, w.floor(this.anchor.x, this.anchor.z) + s.alt, this.anchor.z + Math.sin(a) * s.orbit);
      this.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2 * 0; // fly along the circle
      const fwd = target.subtract(me); if (fwd.lengthSquared() > 1e-3) this.root.rotation.y = Math.atan2(fwd.x, fwd.z);
      this.watch(dt);
    } else if (P.active && dist < 22) { // engage: hold the orbit distance, each drone on its own side
      this.angle += dt * (this.kind === 'scout' ? 0.9 : 0.35);
      const a = this.angle + this.slot * 2.1; target = new Vector3(chest.x + Math.cos(a) * s.orbit, w.floor(chest.x, chest.z) + s.alt - 0.1 + Math.sin(this.angle * 2 + this.slot) * 0.4, chest.z + Math.sin(a) * s.orbit);
    } else { this.angle += dt * 0.6; target = new Vector3(this.anchor.x + Math.cos(this.angle) * 2.5, w.floor(this.anchor.x, this.anchor.z) + s.alt, this.anchor.z + Math.sin(this.angle) * 2.5); }
    const step = target.subtract(me), sl = step.length(); if (sl > 0.01) me.addInPlace(step.scale(Math.min(1, (s.speed * dt) / sl)));
    if (this.kind !== 'eye') { this.root.rotation.y = Math.atan2(toP.x, toP.z); this.root.rotation.z = Math.sin(w.t * 3 + this.slot) * 0.08; }
    // telegraph → fire
    if (s.shot > 0 && P.active && dist < 24) {
      if (this.tele > 0) { this.tele -= dt; if (this.tele <= 0) w.shoot(me.clone(), chest, { speed: s.shot, dmg: s.dmg, color: s.color, size: this.kind === 'scout' ? 0.16 : 0.26 }); }
      else { this.cool -= dt; if (this.cool <= 0) { this.tele = s.tele; this.cool = s.cool[0] + Math.random() * (s.cool[1] - s.cool[0]); } }
    }
    if (this.eye) {
      const warn = this.tele > 0 ? 1 + (s.tele - this.tele) / s.tele * 2 : this.armed ? 1.5 + Math.sin(w.t * 30) * 0.5 : 1;
      this.eye.scaling.setAll(warn); this.eyeMat.emissiveColor = this.hitT > 0 ? Color3.White() : Color3.FromHexString(this.tele > 0 || this.armed ? '#ff0033' : s.color).scale(this.tele > 0 ? 1.6 : 0.9);
    }
  }
  /** «Көз»: the cone looks down and ahead; a player inside it, in plain sight, for 0.7 s raises the alarm */
  private watch(dt: number) {
    const P = this.w.player; if (!P.active) return;
    const me = this.root.position, fwd = new Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
    const spotC = me.add(fwd.scale(4.6)); spotC.y = this.w.floor(spotC.x, spotC.z);
    const inside = Math.hypot(P.feet.x - spotC.x, P.feet.z - spotC.z) < 3.7 && this.w.sight(me, P.chest);
    this.spot = inside ? this.spot + dt : Math.max(0, this.spot - dt * 0.5);
    if (this.cone) (this.cone.material as StandardMaterial).emissiveColor = Color3.FromHexString(this.spot > 0 ? '#ff2d55' : '#a855f7');
    if (this.spot > 0.7) { this.spot = -3; this.w.alarm(this); }
  }
  private explode() {
    const at = this.root.position.clone(); sparks(this.w.scene, at, '#f59e0b', 140, 9); sparks(this.w.scene, at, '#ffffff', 40, 5);
    if (this.flat() < 3.3) this.w.hurt(this.spec.dmg, at);
    for (const e of this.w.near(at, 3.3)) if (e !== this && !e.dead) e.damage(8, 1, e.center());
    this.kill();
  }
  protected onDeath() { if (this.kind === 'bomber' && this.armed === 0) { const at = this.root.position.clone(); sparks(this.w.scene, at, '#f59e0b', 80, 6); for (const e of this.w.near(at, 3)) if (e !== this && !e.dead) e.damage(6, 1, e.center()); } this.light?.dispose(); this.light = null; }
  dispose() { this.light?.dispose(); super.dispose(); }
}

// ---------- walkers ----------
abstract class Walker extends Enemy {
  protected groups = new Map<string, AnimationGroup>(); protected cur: AnimationGroup | null = null;
  protected path: Vector3[] = []; protected repath = 0; protected speed = 1.5;
  protected play(name: string, rate = 1) { const g = this.groups.get(name) ?? this.groups.get('idle') ?? [...this.groups.values()][0]; if (!g) return; if (this.cur !== g) { this.cur?.stop(); g.start(true, rate); this.cur = g; } else g.speedRatio = rate; }
  /** walk the nav grid towards `to`; returns true while moving */
  protected walk(to: Vector3, dt: number, stopAt: number) {
    const me = this.root.position, d = Math.hypot(to.x - me.x, to.z - me.z); if (d < stopAt) return false;
    this.repath -= dt;
    if ((this.repath <= 0 || !this.path.length) && this.w.grid) { this.path = this.w.grid.route(me, to).slice(1); this.repath = 1.2; }
    let next = this.path[0] ?? to; if (Math.hypot(next.x - me.x, next.z - me.z) < 0.5 && this.path.length) { this.path.shift(); next = this.path[0] ?? to; }
    const dx = next.x - me.x, dz = next.z - me.z, l = Math.hypot(dx, dz) || 1, step = Math.min(l, this.speed * dt);
    me.x += dx / l * step; me.z += dz / l * step; me.y = this.w.floor(me.x, me.z);
    this.face(new Vector3(me.x + dx, 0, me.z + dz), dt, 5); return true;
  }
  protected dying(dt: number) { this.cur?.stop(); super.dying(dt); }
}

/** hacked patrol robot: dark paint, red visor; keeps 8–12 m, three-bolt bursts from the visor */
export class Guard extends Walker {
  readonly kind = 'guard' as const; private visor!: Mesh; private visorMat!: StandardMaterial; private cool = 1.5 + Math.random(); private tele = 0; private burst = 0; private burstT = 0;
  constructor(w: EnemyWorld, pos: Vector3) {
    super(w, 18, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#ff2d55', 1.0);
    this.name = 'Күзетші робот'; this.armor = 0.3; this.radius = 0.5; this.height = 1.25; this.barY = 2.3; this.speed = 1.7;
    this.ready = this.build();
  }
  private async build() {
    const c = await model(this.w.scene, 'robot-police'); if (this.dead || this.root.isDisposed()) return;
    const inst = c.instantiateModelsToScene(n => `${n}_g${this.id}`, true, { doNotInstantiate: true });
    const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m);
    for (const mm of m.getChildMeshes(false)) {
      mm.isPickable = false; mm.refreshBoundingInfo({ applySkeleton: false });
      const mt = mm.material as PBRMaterial | null; if (mt && 'albedoColor' in mt) { mt.albedoColor = mt.albedoColor.scale(0.35).add(new Color3(0.08, 0.0, 0.02)); mt.emissiveColor = new Color3(0.25, 0, 0.04).multiply(mt.emissiveColor.add(new Color3(0.2, 0.2, 0.2))); }
    }
    this.groups = new Map(inst.animationGroups.map(a => [a.name.replace(`_g${this.id}`, ''), a])); for (const g of this.groups.values()) g.stop();
    this.visorMat = glowMat(this.w.scene, 'visor', '#ff1a3c');
    this.visor = MeshBuilder.CreateBox('visor', { width: 0.26, height: 0.06, depth: 0.05 }, this.w.scene); this.visor.material = this.visorMat; this.visor.parent = this.root; this.visor.position.set(0, 1.74, 0.13); this.visor.isPickable = false;
    this.play('idle');
  }
  spheres(): HitSphere[] { const p = this.root.position; return [{ c: p.add(new Vector3(0, 1.15, 0)), r: 0.5 }, { c: p.add(new Vector3(0, 1.72, 0)), r: 0.24, mul: 1.6, part: 'head' }]; }
  protected act(dt: number) {
    const P = this.w.player, me = this.root.position, eyeP = me.add(new Vector3(0, 1.74, 0));
    const d = this.flat(), see = P.active && d < 26 && this.w.sight(eyeP, P.chest);
    if (P.active && (d > 12 || !see)) { if (this.walk(P.feet, dt, see ? 11 : 1.5)) this.play('walk', 1.15); else this.play('idle'); }
    else { this.play('idle'); this.face(P.feet, dt); if (d < 5) { const away = me.subtract(P.feet); away.y = 0; away.normalize(); this.walk(me.add(away.scale(3)), dt, 0.2); } }
    if (see) {
      if (this.burst > 0) { this.burstT -= dt; if (this.burstT <= 0) { this.burst--; this.burstT = 0.16; this.w.shoot(eyeP, P.chest, { speed: 24, dmg: 5, color: '#ff1a3c', size: 0.12, style: 'bolt', spread: 0.05 }); } }
      else if (this.tele > 0) { this.tele -= dt; if (this.tele <= 0) { this.burst = 3; this.burstT = 0; } }
      else { this.cool -= dt; if (this.cool <= 0) { this.tele = 0.55; this.cool = 2.2 + Math.random() * 1.2; } }
    }
    if (this.visor) { const k = this.tele > 0 ? 2.2 : this.burst > 0 ? 1.8 : 1; this.visor.scaling.set(k, 1 + (k - 1) * 0.6, 1); this.visorMat.emissiveColor = this.hitT > 0 ? Color3.White() : Color3.FromHexString('#ff1a3c').scale(0.7 + k * 0.3); }
  }
}

/** «Брутфорс»: a heavy mech, slow, armoured; slams the ground (jump over the ring) and fires twin cannon orbs. Its weak point
 *  is the glowing core on its back — flank it. */
export class Brute extends Walker {
  readonly kind = 'brute' as const; private core!: Mesh; private coreMat!: StandardMaterial; private slam = 0; private cool = 3; private gun = 2.5; private scale = 1;
  constructor(w: EnemyWorld, pos: Vector3, readonly size = 2.9) {
    super(w, 70, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#f97316', 1.6);
    this.name = '«Брутфорс» роботы'; this.armor = 0.7; this.radius = 1.0; this.height = size * 0.5; this.barY = size + 0.35; this.speed = 1.3;
    this.ready = this.build();
  }
  private async build() {
    const c = await model(this.w.scene, 'mech'); if (this.dead || this.root.isDisposed()) return;
    const inst = c.instantiateModelsToScene(n => `${n}_b${this.id}`, true, { doNotInstantiate: true });
    const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m);
    const { min, max } = m.getHierarchyBoundingVectors(true); this.scale = this.size / Math.max(0.1, max.y - min.y); m.scaling.scaleInPlace(this.scale); m.position.y -= min.y * this.scale;
    for (const mm of m.getChildMeshes(false)) { mm.isPickable = false; const mt = mm.material as PBRMaterial | null; if (mt && 'albedoColor' in mt) { mt.albedoColor = mt.albedoColor.multiply(new Color3(1.05, 0.92, 0.88)); mt.emissiveColor = new Color3(0.06, 0.012, 0.0); } }
    this.groups = new Map(inst.animationGroups.map(a => ['walk', a])); for (const g of this.groups.values()) g.stop();
    this.coreMat = glowMat(this.w.scene, 'bruteCore', '#fb923c');
    this.core = MeshBuilder.CreateSphere('bruteCore', { diameter: 0.5 * this.size / 2.9, segments: 16 }, this.w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.set(0, this.size * 0.6, -0.55 * this.size / 2.9); this.core.isPickable = false;
  }
  spheres(): HitSphere[] {
    const p = this.root.position, back = new Vector3(-Math.sin(this.root.rotation.y), 0, -Math.cos(this.root.rotation.y));
    return [{ c: p.add(new Vector3(0, this.size * 0.55, 0)), r: this.size * 0.36 }, { c: p.add(new Vector3(0, this.size * 0.6, 0)).add(back.scale(0.6 * this.size / 2.9)), r: 0.42 * this.size / 2.9, mul: 3, ignoreArmor: true, part: 'core' }];
  }
  protected act(dt: number) {
    const P = this.w.player, d = this.flat();
    if (this.slam > 0) { this.slam -= dt; return; }
    if (P.active && d > 3.6) { if (this.walk(P.feet, dt, 3.4)) this.play('walk', 0.8); } else this.cur?.pause();
    this.face(P.feet, dt, 1.6);
    this.cool -= dt; this.gun -= dt;
    if (P.active && d < 5 && this.cool <= 0) { // slam: the ring shows the reach; a jump clears it
      this.cool = 4.5; this.slam = 1.3; const at = this.root.position.clone();
      this.w.telegraph(at, 5.2, 1.1, '#f97316', () => {
        if (this.dead) return; sparks(this.w.scene, at.add(new Vector3(0, 0.3, 0)), '#f97316', 120, 8);
        if (this.flat() < 5.2 && !this.w.player.airborne) this.w.hurt(22, at);
      });
    } else if (P.active && d > 6 && d < 26 && this.gun <= 0 && this.w.sight(this.center(), P.chest)) {
      this.gun = 3.2; const r = new Vector3(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y)), y = this.size * 0.7;
      for (const s of [-1, 1]) this.w.shoot(this.root.position.add(new Vector3(0, y, 0)).add(r.scale(s * 0.8)), P.chest, { speed: 13, dmg: 10, color: '#fb923c', size: 0.3 });
    }
    if (this.coreMat) this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#fb923c').scale(0.8 + Math.sin(this.w.t * 6) * 0.25);
  }
}

// ---------- crawlers ----------
/** «Құрт»: a segmented worm bot that slithers in a wave towards the player and bites */
export class Worm extends Enemy {
  readonly kind = 'worm' as const; private segs: Mesh[] = []; private trail: Vector3[] = []; private bite = 0; private phase = Math.random() * 6;
  constructor(w: EnemyWorld, pos: Vector3) {
    super(w, 5, new Vector3(pos.x, w.floor(pos.x, pos.z) + 0.18, pos.z), '#4ade80', 0.6);
    this.name = '«Құрт» боты'; this.radius = 0.32; this.barY = 0.7;
    const body = new PBRMaterial('wormBody', w.scene); body.albedoColor = Color3.FromHexString('#1b2530'); body.metallic = 0.85; body.roughness = 0.32;
    const glow = glowMat(w.scene, 'wormGlow', '#4ade80');
    for (let i = 0; i < 8; i++) {
      const r = 0.2 - i * 0.014, s = MeshBuilder.CreateSphere('wormSeg', { diameter: r * 2, segments: 12 }, w.scene); s.material = body; s.isPickable = false;
      const band = MeshBuilder.CreateTorus('wormBand', { diameter: r * 1.9, thickness: 0.02, tessellation: 24 }, w.scene); band.material = glow; band.parent = s; band.rotation.x = Math.PI / 2; band.isPickable = false;
      if (i === 0) { for (const sx of [-1, 1]) { const e = MeshBuilder.CreateSphere('wormEye', { diameter: 0.06 }, w.scene); e.material = glowMat(w.scene, 'wormEye', '#ff2d55'); e.parent = s; e.position.set(sx * 0.08, 0.06, 0.15); } }
      s.parent = this.root; this.segs.push(s);
    }
    for (let i = 0; i < 40; i++) this.trail.push(this.root.position.clone());
  }
  spheres(): HitSphere[] { return this.segs.slice(0, 4).map((s, i) => ({ c: s.getAbsolutePosition(), r: i === 0 ? 0.3 : 0.24 })); }
  protected act(dt: number) {
    const P = this.w.player, me = this.root.position; this.phase += dt * 7; this.bite -= dt;
    const to = P.feet.subtract(me); to.y = 0; const d = to.length();
    if (P.active && d > 0.8) { to.normalize(); const side = new Vector3(-to.z, 0, to.x); const v = to.scale(3.4).add(side.scale(Math.sin(this.phase) * 2.2)); me.addInPlace(v.scale(dt)); this.root.rotation.y = Math.atan2(v.x, v.z); }
    me.y = this.w.floor(me.x, me.z) + 0.18;
    if (P.active && d < 1.1 && this.bite <= 0) { this.bite = 1.2; this.w.hurt(8, me.clone()); sparks(this.w.scene, P.chest.subtract(new Vector3(0, 0.6, 0)), '#4ade80', 20, 3); }
    this.trail.unshift(me.clone()); this.trail.length = 40;
    // body follows the head's path (segments in world space; the root only carries the head)
    for (let i = 0; i < this.segs.length; i++) { const p = this.trail[Math.min(39, i * 4)]; const s = this.segs[i]; if (i === 0) s.position.set(0, 0, 0); else s.setAbsolutePosition(new Vector3(p.x, this.w.floor(p.x, p.z) + 0.18 + Math.sin(this.phase - i * 0.8) * 0.05, p.z)); }
  }
  protected dying(dt: number) { for (const s of this.segs) s.scaling.scaleInPlace(Math.max(0.2, 1 - dt * 2)); }
}

// ---------- tower supports ----------
/** a glowing pylon that feeds MASK's parasite module on top of a tower: shoot it down */
export class Support extends Enemy {
  readonly kind = 'support' as const; private core: Mesh; private cable: Mesh; private coreMat: StandardMaterial;
  constructor(w: EnemyWorld, pos: Vector3, top: Vector3) {
    super(w, 30, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#ff2d55', 1.2);
    this.name = 'MASK тірегі'; this.counts = false; this.armor = 0.25; this.radius = 0.55; this.height = 1.6; this.barY = 3.6;
    const metal = new PBRMaterial('supportMetal', w.scene); metal.albedoColor = Color3.FromHexString('#20242e'); metal.metallic = 0.9; metal.roughness = 0.35;
    const base = MeshBuilder.CreateCylinder('supportBase', { diameterTop: 0.7, diameterBottom: 1.3, height: 0.6, tessellation: 8 }, w.scene); base.material = metal; base.parent = this.root; base.position.y = 0.3;
    const mast = MeshBuilder.CreateCylinder('supportMast', { diameterTop: 0.22, diameterBottom: 0.42, height: 3.0, tessellation: 8 }, w.scene); mast.material = metal; mast.parent = this.root; mast.position.y = 1.9;
    this.coreMat = glowMat(w.scene, 'supportCore', '#ff2d55');
    this.core = MeshBuilder.CreateCylinder('supportCore', { diameter: 0.5, height: 1.1, tessellation: 6 }, w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.y = 1.6;
    for (const m of [base, mast, this.core]) m.isPickable = false;
    // the power cable climbs to the module at the top of the tower
    const a = new Vector3(0, 3.3, 0), b = top.subtract(this.root.position), mid = a.add(b).scale(0.5).add(new Vector3(0, -2, 0));
    const path = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return a.scale((1 - t) * (1 - t)).add(mid.scale(2 * t * (1 - t))).add(b.scale(t * t)); });
    this.cable = MeshBuilder.CreateTube('supportCable', { path, radius: 0.06, tessellation: 8 }, w.scene); this.cable.material = glowMat(w.scene, 'cable', '#ff2d55', 0.9); this.cable.parent = this.root; this.cable.isPickable = false;
  }
  spheres(): HitSphere[] { const p = this.root.position; return [{ c: p.add(new Vector3(0, 1.6, 0)), r: 0.6 }, { c: p.add(new Vector3(0, 2.8, 0)), r: 0.35 }]; }
  protected act() { this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#ff2d55').scale(0.8 + Math.sin(this.w.t * 5 + this.id) * 0.25); }
  protected onDeath() { this.cable.dispose(); this.coreMat.emissiveColor = Color3.FromHexString('#331018'); sparks(this.w.scene, this.root.position.add(new Vector3(0, 3, 0)), '#ff2d55', 90, 7); }
  protected dying(dt: number) { this.root.rotation.z = Math.min(1.35, this.root.rotation.z + dt * (0.3 + this.root.rotation.z * 2.2)); }
}

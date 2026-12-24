// M9 final boss, phase 2: MASK's mech suit. A 7 m mech in MASK's colours stands guard at his command mast. Three
// generators on the crossing feed its shield through glowing cables — while one runs, shots spark off the bubble.
// With the shield down the mech is still armoured until the companions open it (BOLT marks the weak point, FROST
// knocks the chest plate loose: `open()` from the chapter script); then the core takes the damage. It fights with
// twin cannons, a ground stomp (jump the ring) and missile drones.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Enemy, Drone, Support, glowMat, model, fitLights, type EnemyWorld, type HitSphere } from './enemies';
import type { Boss, BossHud } from './bosses';
import { sparks } from './fx';

export class MaskMech extends Enemy implements Boss {
  readonly kind = 'echo' as const; // shares the heavy-boss behaviour slots; its own name and HUD below
  stage: 'shield' | 'armour' | 'core' = 'shield'; gens: Support[] = [];
  private shield!: Mesh; private core!: Mesh; private coreMat!: StandardMaterial; private visor!: StandardMaterial;
  private gun = 2.5; private stomp = 5; private missiles = 9; private pulse = 0;
  constructor(w: EnemyWorld, pos: Vector3, genAt: { x: number; z: number }[], readonly size = 7) {
    super(w, 360, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#f43f5e', 0);
    this.name = 'MASK мех-костюмі'; this.boss = true; this.radius = 2.2; this.height = size * 0.5; this.armor = 0.95; this.invulnerable = true;
    this.ready = (async () => {
      const c = await model(w.scene, 'mech'); if (this.root.isDisposed()) return; // v55: chapter ended while loading
      const inst = c.instantiateModelsToScene(n => `${n}_mm${this.id}`, true, { doNotInstantiate: true });
      const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m);
      const { min, max } = m.getHierarchyBoundingVectors(true), s = size / Math.max(0.1, max.y - min.y); m.scaling.scaleInPlace(s); m.position.y -= min.y * s;
      for (const mm of m.getChildMeshes(false)) { mm.isPickable = false; const mt = mm.material as PBRMaterial | null; if (mt && 'albedoColor' in mt) { mt.albedoColor = mt.albedoColor.multiply(new Color3(0.55, 0.45, 0.7)); mt.emissiveColor = new Color3(0.12, 0.0, 0.05); } }
      for (const g of inst.animationGroups) g.stop();
      this.visor = glowMat(w.scene, 'maskVisor', '#ff1a3c');
      const visor = MeshBuilder.CreateBox('maskVisor', { width: 1.2, height: 0.22, depth: 0.2 }, w.scene); visor.material = this.visor; visor.parent = this.root; visor.position.set(0, size * 0.86, 0.85); visor.isPickable = false;
      this.coreMat = glowMat(w.scene, 'maskCore', '#f43f5e');
      this.core = MeshBuilder.CreateSphere('maskCore', { diameter: 1.3, segments: 20 }, w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.set(0, size * 0.6, 0.95); this.core.isPickable = false; this.core.scaling.setAll(0.25);
      this.shield = MeshBuilder.CreateSphere('maskShield', { diameter: size * 1.25, segments: 32 }, w.scene); this.shield.material = glowMat(w.scene, 'maskShield', '#a855f7', 0.16); this.shield.parent = this.root; this.shield.position.y = size * 0.5; this.shield.isPickable = false;
      // the generators that feed the shield (objectives of their own — they do not count as enemies left)
      this.gens = genAt.map(p => { const g = new Support(w, new Vector3(p.x, 0, p.z), this.root.position.add(new Vector3(0, size * 0.55, 0))); g.name = 'Генератор'; w.add(g); return g; });
    })();
  }
  hud(): BossHud {
    const left = this.gens.filter(g => !g.dead).length;
    const note = this.stage === 'shield' ? `Қалқанды ${left} генератор қоректендіреді — оларды сөндір` : this.stage === 'armour' ? 'Қалқан түсті! BOLT пен FROST көмекке келе жатыр…' : 'Ядро ашық — ат! Жерді соққанда секір';
    return { name: this.name, hp: Math.max(0, this.hp), max: this.max, phase: this.stage === 'shield' ? 1 : this.stage === 'armour' ? 2 : 3, phases: 3, note };
  }
  spheres(): HitSphere[] {
    const p = this.root.position, f = new Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
    return [{ c: p.add(new Vector3(0, this.size * 0.45, 0)), r: this.size * 0.24 }, { c: p.add(new Vector3(0, this.size * 0.6, 0)).add(f.scale(0.95)), r: 0.75, mul: 2.4, ignoreArmor: true, part: 'core' }];
  }
  /** the companions knocked the chest plate loose */
  open() { this.stage = 'core'; this.invulnerable = false; this.armor = 0.5; sparks(this.w.scene, this.center().add(new Vector3(0, 1, 1)), '#fde047', 160, 10); }
  protected act(dt: number) {
    const w = this.w, P = w.player;
    this.face(P.feet, dt, 1.2); this.pulse += dt;
    if (this.stage === 'shield' && this.gens.length && this.gens.every(g => g.dead)) { this.stage = 'armour'; this.shield?.dispose(); sparks(w.scene, this.center(), '#a855f7', 200, 12); }
    if (this.shield) this.shield.visibility = 0.6 + Math.sin(this.pulse * 3) * 0.2;
    if (this.stage === 'core' && this.core) this.core.scaling.setAll(Math.min(1, this.core.scaling.x + dt));
    if (!P.active || this.stage === 'armour') return;
    const d = this.flat(); this.gun -= dt; this.stomp -= dt; this.missiles -= dt;
    if (d < 7 && this.stomp <= 0) { // stomp: the ring shows the reach — jump it
      this.stomp = 5.5; const at = this.root.position.clone();
      w.telegraph(at, 7.5, 1.1, '#f43f5e', () => { if (this.dead) return; sparks(w.scene, at.add(new Vector3(0, 0.4, 0)), '#f43f5e', 160, 10); if (this.flat() < 7.5 && !w.player.airborne) w.hurt(16, at); });
    } else if (this.gun <= 0 && w.sight(this.center(), P.chest)) {
      this.gun = this.stage === 'core' ? 2.0 : 2.8; const r = new Vector3(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y));
      for (const s of [-1, 1]) w.shoot(this.root.position.add(new Vector3(0, this.size * 0.7, 0)).add(r.scale(s * 1.6)), P.chest, { speed: 14, dmg: 7, color: '#f43f5e', size: 0.34 });
    }
    if (this.missiles <= 0) { this.missiles = this.stage === 'core' ? 8 : 12; const p = this.root.position; for (const s of [-1, 1]) w.add(new Drone(w, 'bomber', new Vector3(p.x + s * 4, 0, p.z + 2))); }
    if (this.visor) this.visor.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#ff1a3c').scale(0.8 + Math.sin(this.pulse * 6) * 0.2);
    if (this.coreMat) this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#f43f5e').scale(0.8 + Math.sin(this.pulse * 5) * 0.3);
  }
  protected onDeath() { for (const g of this.gens) if (!g.dead) g.kill(); }
  protected dying(dt: number) { this.root.rotation.x = Math.min(0.6, this.root.rotation.x + dt * 0.35); this.root.position.y -= dt * 0.5; if (Math.random() < dt * 14) sparks(this.w.scene, this.center().add(new Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0)), '#f43f5e', 30, 6); }
}

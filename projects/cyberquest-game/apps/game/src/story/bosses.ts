// M7 boss helpers of MASK — each with phases, a readable tell and a weak point, shown on the big boss bar.
//   «Фишер» queen   — swarm mother: throws spinning fake «envelopes», shields herself while her scouts live, then exposes
//                     her core and calls bombers.
//   «Клон» android  — three hologram copies of Mira; only the real one can be hurt (her core flickers red; the X scanner
//                     marks her). Every quarter of damage the copies glitch to new places.
//   «Жаңғырық» mech — 5.8 m sound mech. 1) sound waves roll out: jump over them or hide behind a wall; 2) break the two
//                     shoulder speakers; 3) the chest core opens.
//   «Құрт» nest     — a mound that keeps releasing worm bots until its core is destroyed.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { Enemy, Drone, Worm, glowMat, model, fitLights, type EnemyWorld, type HitSphere } from './enemies';
import { sparks } from './fx';

export interface BossHud { name: string; hp: number; max: number; phase: number; phases: number; note: string }
export interface Boss { hud(): BossHud; readonly dead: number }

// ---------- «Фишер» queen ----------
export class Queen extends Enemy implements Boss {
  readonly kind = 'queen' as const; private phase = 1; private cool = 2; private angle = 0; private shield: Mesh | null = null; private minions: Enemy[] = []; private core!: Mesh; private coreMat!: StandardMaterial; private called = false;
  constructor(w: EnemyWorld, pos: Vector3) {
    super(w, 140, new Vector3(pos.x, w.floor(pos.x, pos.z) + 6, pos.z), '#f472b6', 0);
    this.name = '«Фишер» ханшайымы'; this.boss = true; this.flying = true; this.radius = 1.6; this.armor = 0.2;
    this.ready = (async () => {
      const c = await model(w.scene, 'drone'); if (this.root.isDisposed()) return; // v55: the chapter ended while it loaded — do not leak a copy
      const inst = c.instantiateModelsToScene(n => `${n}_q${this.id}`, true, { doNotInstantiate: true });
      const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m); m.scaling.scaleInPlace(6.5); for (const g of inst.animationGroups) g.start(true, 0.7);
      for (const mm of m.getChildMeshes(false)) { mm.isPickable = false; const mt = mm.material as PBRMaterial | null; if (mt && 'albedoColor' in mt) { mt.albedoColor = mt.albedoColor.multiply(new Color3(0.9, 0.35, 0.6)); mt.emissiveColor = new Color3(0.3, 0.02, 0.15); } }
      this.coreMat = glowMat(w.scene, 'queenCore', '#f472b6'); this.core = MeshBuilder.CreateSphere('queenCore', { diameter: 1.3, segments: 20 }, w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.y = -0.55; this.core.isPickable = false;
      const ring = MeshBuilder.CreateTorus('queenRing', { diameter: 5.4, thickness: 0.1, tessellation: 64 }, w.scene); ring.material = glowMat(w.scene, 'queenRing', '#f472b6', 0.85); ring.parent = this.root; ring.position.y = -0.3; ring.isPickable = false;
    })();
  }
  hud(): BossHud { return { name: this.name, hp: Math.max(0, this.hp), max: this.max, phase: this.phase, phases: 3, note: this.phase === 2 && this.invulnerable ? 'Қалқан! Алдымен барлаушы дрондарды сөндір' : this.phase === 3 ? 'Ядро ашық — ат!' : 'Ұшқан «конверттерден» қаш, ханшайымды ат' }; }
  spheres(): HitSphere[] { const c = this.root.position; return [{ c, r: 2.2 }, { c: c.add(new Vector3(0, -0.55, 0)), r: 0.7, mul: this.phase === 3 ? 2.5 : 1.4, part: 'core' }]; }
  protected onHurt() {
    if (this.phase === 1 && this.hp < this.max * 0.6) { // shield up, scouts out
      this.phase = 2; this.invulnerable = true;
      this.shield = MeshBuilder.CreateSphere('queenShield', { diameter: 7, segments: 24 }, this.w.scene); this.shield.material = glowMat(this.w.scene, 'queenShield', '#f472b6', 0.18); this.shield.parent = this.root; this.shield.isPickable = false;
      const p = this.root.position; this.minions = [0, 1, 2, 3].map(i => { const d = new Drone(this.w, 'scout', new Vector3(p.x + Math.cos(i * 1.57) * 4, 0, p.z + Math.sin(i * 1.57) * 4)); d.slot = i; this.w.add(d); return d; });
    } else if (this.phase === 2 && !this.invulnerable && this.hp < this.max * 0.3) this.phase = 3;
  }
  protected act(dt: number) {
    const w = this.w, P = w.player, me = this.root.position;
    if (this.phase === 2 && this.invulnerable && this.minions.every(m => m.dead)) { this.invulnerable = false; this.shield?.dispose(); this.shield = null; sparks(w.scene, me, '#f472b6', 120, 8); }
    if (this.phase === 3 && !this.called) { this.called = true; for (let i = 0; i < 2; i++) w.add(new Drone(w, 'bomber', new Vector3(me.x + (i ? 5 : -5), 0, me.z))); }
    this.angle += dt * (this.phase === 3 ? 0.35 : 0.22);
    const c = P.chest, target = new Vector3(c.x + Math.cos(this.angle) * 9.5, w.floor(c.x, c.z) + 5.5 + Math.sin(w.t * 0.7) * 0.8, c.z + Math.sin(this.angle) * 9.5);
    const step = target.subtract(me), l = step.length(); if (l > 0.05) me.addInPlace(step.scale(Math.min(1, 4 * dt / l)));
    this.face(P.feet, dt, 3); this.root.rotation.z = Math.sin(w.t * 1.3) * 0.06;
    this.cool -= dt;
    if (P.active && this.cool <= 0) { // a fan of spinning «envelopes»
      this.cool = this.phase === 3 ? 1.5 : 2.3; const n = this.phase === 3 ? 5 : 3;
      for (let i = 0; i < n; i++) w.shoot(me.add(new Vector3(0, -0.6, 0)), c, { speed: 10, dmg: 9, color: '#f9a8d4', size: 0.34, style: 'card', spread: (i - (n - 1) / 2) * 0.16 });
    }
    if (this.coreMat) this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : this.phase === 3 ? '#ff2d55' : '#f472b6').scale(0.8 + Math.sin(w.t * 5) * 0.3);
  }
}

// ---------- «Клон» android ----------
class CloneBody extends Enemy {
  readonly kind = 'clone' as const; groups = new Map<string, AnimationGroup>(); cur: AnimationGroup | null = null; mats: PBRMaterial[] = []; heart!: Mesh; heartMat!: StandardMaterial;
  cool = 1 + Math.random() * 2; marked = 0; angle = Math.random() * 6;
  constructor(w: EnemyWorld, pos: Vector3, readonly real: boolean, readonly owner: CloneBoss) {
    super(w, real ? 90 : 1, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#22d3ee', 0);
    this.name = '«Клон» андроиды'; this.invulnerable = !real; this.counts = false; this.radius = 0.45; this.height = 1.1; this.boss = real;
    this.ready = (async () => {
      const c = await model(w.scene, 'scifi-male'); if (this.root.isDisposed()) return; // v55: the chapter ended while it loaded — do not leak a copy
      const inst = c.instantiateModelsToScene(n => `${n}_c${this.id}`, true, { doNotInstantiate: true });
      const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m);
      for (const mm of m.getChildMeshes(false)) {
        mm.isPickable = false; mm.refreshBoundingInfo({ applySkeleton: false });
        const mt = mm.material as PBRMaterial | null; if (!mt || !('albedoColor' in mt)) continue;
        mt.albedoColor = Color3.FromHexString('#0e7490'); mt.emissiveColor = Color3.FromHexString('#22d3ee').scale(0.9); mt.alpha = 0.8; mt.transparencyMode = 2; this.mats.push(mt);
      }
      this.groups = new Map(inst.animationGroups.map(a => [a.name.replace(`_c${this.id}`, ''), a])); for (const g of this.groups.values()) g.stop();
      this.play('idle');
      // hologram projector ring and a soft light column under each copy
      const ring = MeshBuilder.CreateTorus('holoRing', { diameter: 1.1, thickness: 0.035, tessellation: 48 }, w.scene); ring.material = glowMat(w.scene, 'holoRing', '#22d3ee', 0.9); ring.parent = this.root; ring.position.y = 0.04; ring.isPickable = false;
      const col = MeshBuilder.CreateCylinder('holoCol', { diameter: 1.0, height: 2.1, tessellation: 32, cap: 0 }, w.scene); col.material = glowMat(w.scene, 'holoCol', '#22d3ee', 0.07); col.parent = this.root; col.position.y = 1.05; col.isPickable = false;
      this.heartMat = glowMat(w.scene, 'cloneHeart', '#ff2d55'); this.heart = MeshBuilder.CreateSphere('cloneHeart', { diameter: 0.16, segments: 10 }, w.scene); this.heart.material = this.heartMat; this.heart.parent = this.root; this.heart.position.set(0.05, 1.32, 0.1); this.heart.isPickable = false; this.heart.setEnabled(false);
    })();
  }
  play(n: string, rate = 1) { const g = this.groups.get(n) ?? this.groups.get('idle'); if (!g) return; if (this.cur !== g) { this.cur?.stop(); g.start(true, rate); this.cur = g; } }
  spheres(): HitSphere[] { const p = this.root.position; return [{ c: p.add(new Vector3(0, 1.1, 0)), r: 0.42 }, { c: p.add(new Vector3(0, 1.62, 0)), r: 0.2, mul: 1.5 }]; }
  damage(dmg: number, pierce: number, at: Vector3, s?: HitSphere) {
    if (!this.real && !this.dead) { sparks(this.w.scene, at, '#22d3ee', 14, 2); this.glitch(0.25); return 0; }
    const r = super.damage(dmg, pierce, at, s); if (r > 0) this.owner.hurt(); return r;
  }
  glitchT = 0;
  glitch(t: number) { this.glitchT = Math.max(this.glitchT, t); }
  protected act(dt: number) {
    const w = this.w, P = w.player, me = this.root.position;
    this.angle += dt * 0.3; const k = this.owner.bodies.indexOf(this), a = this.angle + k * 2.09;
    const target = new Vector3(P.feet.x + Math.cos(a) * 8.5, 0, P.feet.z + Math.sin(a) * 8.5);
    const dx = target.x - me.x, dz = target.z - me.z, l = Math.hypot(dx, dz);
    if (l > 0.3 && w.grid?.nearest(target.x, target.z)) { me.x += dx / l * Math.min(l, 2.2 * dt); me.z += dz / l * Math.min(l, 2.2 * dt); this.play('walk'); } else this.play('idle');
    me.y = w.floor(me.x, me.z); this.face(P.feet, dt, 5);
    this.cool -= dt;
    if (P.active && this.cool <= 0 && w.sight(this.center(), P.chest)) { this.cool = 2.2 + Math.random() * 1.4; w.shoot(me.add(new Vector3(0, 1.4, 0)), P.chest, { speed: 11, dmg: this.real ? 9 : 6, color: '#22d3ee', size: 0.22 }); }
    // hologram shimmer; the real one's heart flickers red now and then (and stays lit when scanned)
    this.glitchT = Math.max(0, this.glitchT - dt); this.marked = Math.max(0, this.marked - dt);
    const flick = this.glitchT > 0 ? (Math.random() < 0.5 ? 0.2 : 0.95) : 0.8 + Math.sin(w.t * 9 + this.id) * 0.07;
    for (const m of this.mats) m.alpha = flick;
    if (this.heart) this.heart.setEnabled(this.real && (this.marked > 0 || (w.t % 3.2) < 0.35 || this.hitT > 0));
  }
}

export class CloneBoss implements Boss {
  bodies: CloneBody[] = []; private phase = 1; private real: CloneBody; dead = 0;
  constructor(private w: EnemyWorld, center: Vector3) {
    const pts = [0, 1, 2].map(i => new Vector3(center.x + Math.cos(i * 2.09) * 7, 0, center.z + Math.sin(i * 2.09) * 7));
    const realAt = Math.floor(Math.random() * 3);
    this.bodies = pts.map((p, i) => new CloneBody(w, p, i === realAt, this)); this.real = this.bodies[realAt];
    for (const b of this.bodies) w.add(b);
  }
  get root() { return this.real.root; }
  hud(): BossHud { return { name: '«Клон» андроиды', hp: Math.max(0, this.real.hp), max: this.real.max, phase: this.phase, phases: 4, note: 'Нағызын тап: жүрегі қызыл жыпылықтайды (X — сканер). Голограммаға оқ өтпейді' }; }
  /** X scanner: the real one's heart stays lit for a while */
  scan() { this.real.marked = 6; }
  hurt() {
    const f = this.real.hp / this.real.max, want = f < 0.25 ? 4 : f < 0.5 ? 3 : f < 0.75 ? 2 : 1;
    if (want > this.phase) { this.phase = want; this.shuffle(); }
    if (this.real.dead) { this.dead = 1; for (const b of this.bodies) if (b !== this.real) b.kill(); }
  }
  /** all three glitch and swap places — keep track of the real one */
  private shuffle() {
    const pos = this.bodies.map(b => b.root.position.clone()).sort(() => Math.random() - 0.5);
    this.bodies.forEach((b, i) => { b.glitch(0.6); sparks(this.w.scene, b.center(), '#22d3ee', 40, 4); b.root.position.copyFrom(pos[i]); });
  }
}

// ---------- «Жаңғырық» sound mech ----------
class Speaker extends Enemy {
  readonly kind = 'speaker' as const; private mat: StandardMaterial; private disc: Mesh;
  constructor(w: EnemyWorld, private host: Echo, private side: number) {
    super(w, 28, host.root.position.clone(), '#a855f7', 1.0);
    this.name = 'Динамик'; this.counts = false; this.radius = 0.75; this.invulnerable = true;
    this.mat = glowMat(w.scene, 'speaker', '#a855f7');
    this.disc = MeshBuilder.CreateCylinder('speakerDisc', { diameter: 1.2, height: 0.25, tessellation: 40 }, w.scene); this.disc.material = this.mat; this.disc.parent = this.root; this.disc.rotation.x = Math.PI / 2; this.disc.isPickable = false;
    const rim = MeshBuilder.CreateTorus('speakerRim', { diameter: 1.25, thickness: 0.12, tessellation: 40 }, w.scene); const pm = new PBRMaterial('speakerRim', w.scene); pm.albedoColor = Color3.FromHexString('#2a2f3a'); pm.metallic = 0.9; pm.roughness = 0.3; rim.material = pm; rim.parent = this.disc; rim.isPickable = false;
  }
  protected act() {
    this.invulnerable = this.host.phase < 2; // the speakers open up in phase 2, however late the model loaded
    const h = this.host.root, r = new Vector3(Math.cos(h.rotation.y), 0, -Math.sin(h.rotation.y)), f = new Vector3(Math.sin(h.rotation.y), 0, Math.cos(h.rotation.y));
    this.root.position.copyFrom(h.position.add(new Vector3(0, this.host.size * 0.8, 0)).add(r.scale(this.side * this.host.size * 0.3)).add(f.scale(0.7)));
    this.root.rotation.y = h.rotation.y;
    const pulse = this.host.pulse; this.disc.scaling.set(1 + pulse * 0.25, 1, 1 + pulse * 0.25);
    this.mat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : this.invulnerable ? '#6b21a8' : '#d946ef').scale(0.8 + pulse);
  }
  protected onDeath() { sparks(this.w.scene, this.root.position, '#d946ef', 120, 8); this.host.speakerDown(); }
  protected dying(dt: number) { this.root.position.y -= dt * 4; }
}

export class Echo extends Enemy implements Boss {
  readonly kind = 'echo' as const; phase = 1; pulse = 0; private waveT = 2.5; private wavesDone = 0; private speakers: Speaker[] = []; private group: AnimationGroup | null = null;
  private core!: Mesh; private coreMat!: StandardMaterial; private barrage = 4;
  constructor(w: EnemyWorld, pos: Vector3, readonly size = 5.8) {
    super(w, 160, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#d946ef', 0);
    this.name = '«Жаңғырық» дыбыс-мехы'; this.boss = true; this.radius = 1.9; this.height = size * 0.5; this.armor = 0.95; this.invulnerable = true;
    this.ready = (async () => {
      const c = await model(w.scene, 'mech'); if (this.root.isDisposed()) return; // v55: the chapter ended while it loaded — do not leak a copy
      const inst = c.instantiateModelsToScene(n => `${n}_e${this.id}`, true, { doNotInstantiate: true });
      const m = inst.rootNodes[0] as TransformNode; m.parent = this.root; fitLights(m); const { min, max } = m.getHierarchyBoundingVectors(true), s = size / Math.max(0.1, max.y - min.y); m.scaling.scaleInPlace(s); m.position.y -= min.y * s;
      for (const mm of m.getChildMeshes(false)) { mm.isPickable = false; const mt = mm.material as PBRMaterial | null; if (mt && 'albedoColor' in mt) { mt.albedoColor = mt.albedoColor.multiply(new Color3(1.0, 0.95, 1.1)); mt.emissiveColor = new Color3(0.05, 0.0, 0.08); } }
      this.group = inst.animationGroups[0] ?? null; this.group?.stop();
      this.coreMat = glowMat(w.scene, 'echoCore', '#d946ef'); this.core = MeshBuilder.CreateSphere('echoCore', { diameter: 1.1, segments: 20 }, w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.set(0, size * 0.62, 0.75); this.core.isPickable = false; this.core.scaling.setAll(0.3);
      this.speakers = [-1, 1].map(sd => { const sp = new Speaker(w, this, sd); w.add(sp); return sp; });
    })();
  }
  hud(): BossHud {
    const note = this.phase === 1 ? 'Дыбыс толқыны! Секір (Space) немесе қабырғаның артына тығыл' : this.phase === 2 ? 'Иығындағы екі динамикті сындыр' : 'Кеудедегі ядро ашылды — ат!';
    return { name: this.name, hp: Math.max(0, this.hp), max: this.max, phase: this.phase, phases: 3, note };
  }
  spheres(): HitSphere[] { const p = this.root.position, f = new Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y)); return [{ c: p.add(new Vector3(0, this.size * 0.42, 0)), r: this.size * 0.19 }, { c: p.add(new Vector3(0, this.size * 0.66, 0)), r: this.size * 0.13 }, { c: p.add(new Vector3(0, this.size * 0.62, 0)).add(f.scale(0.75)), r: 0.6, mul: 2.2, ignoreArmor: true, part: 'core' }]; }
  speakerDown() { if (this.speakers.every(s => s.dead)) { this.phase = 3; this.invulnerable = false; this.armor = 0.6; sparks(this.w.scene, this.center(), '#d946ef', 160, 10); } }
  protected act(dt: number) {
    const w = this.w, P = w.player, d = this.flat();
    this.face(P.feet, dt, 0.8);
    if (P.active && d > 11) { const to = P.feet.subtract(this.root.position); to.y = 0; to.normalize(); this.root.position.addInPlace(to.scale(dt * 1.1)); this.root.position.y = w.floor(this.root.position.x, this.root.position.z); if (this.group && !this.group.isPlaying) this.group.start(true, 0.6); }
    else this.group?.pause();
    this.pulse = Math.max(0, this.pulse - dt * 2);
    this.waveT -= dt;
    if (P.active && this.waveT <= 0) { // sound wave: speakers flare, the ring rolls out along the ground
      this.waveT = this.phase === 3 ? 2.6 : 3.4; this.pulse = 1; this.wavesDone++;
      w.wave(this.root.position.clone(), 30, this.phase === 3 ? 9 : 7, 14, '#d946ef');
      if (this.phase === 1 && this.wavesDone >= 3) this.phase = 2;
    }
    if (this.phase === 3) {
      this.barrage -= dt;
      if (P.active && this.barrage <= 0) { this.barrage = 3; for (let i = 0; i < 4; i++) w.shoot(this.center().add(new Vector3(0, 1, 0)), P.chest, { speed: 12, dmg: 7, color: '#d946ef', size: 0.28, spread: (i - 1.5) * 0.12 }); }
      if (this.core) this.core.scaling.setAll(Math.min(1, this.core.scaling.x + dt));
    }
    if (this.coreMat) this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#d946ef').scale(0.7 + this.pulse * 0.6);
  }
  protected dying(dt: number) { this.root.rotation.x = Math.min(0.5, this.root.rotation.x + dt * 0.3); this.root.position.y -= dt * 0.6; if (Math.random() < dt * 12) sparks(this.w.scene, this.center().add(new Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0)), '#d946ef', 30, 5); }
}

// ---------- «Құрт» nest ----------
export class Nest extends Enemy implements Boss {
  readonly kind = 'nest' as const; private spawnT = 1.5; private worms: Enemy[] = []; private core: Mesh; private coreMat: StandardMaterial;
  constructor(w: EnemyWorld, pos: Vector3) {
    super(w, 90, new Vector3(pos.x, w.floor(pos.x, pos.z), pos.z), '#4ade80', 0);
    this.name = '«Құрт» ұясы'; this.boss = true; this.radius = 1.4; this.height = 0.9; this.armor = 0.35;
    const shell = new PBRMaterial('nestShell', w.scene); shell.albedoColor = Color3.FromHexString('#1c2420'); shell.metallic = 0.7; shell.roughness = 0.45;
    const mound = MeshBuilder.CreateSphere('nest', { diameter: 3.2, segments: 24, slice: 0.5 }, w.scene); mound.material = shell; mound.parent = this.root; mound.scaling.y = 0.75; mound.isPickable = false;
    for (let i = 0; i < 6; i++) { const r = MeshBuilder.CreateTorus('nestRib', { diameter: 3.0 - i * 0.35, thickness: 0.08, tessellation: 48 }, w.scene); r.material = glowMat(w.scene, 'nestRib', '#22c55e', 0.9); r.parent = this.root; r.position.y = 0.1 + i * 0.2; r.isPickable = false; }
    this.coreMat = glowMat(w.scene, 'nestCore', '#4ade80'); this.core = MeshBuilder.CreateSphere('nestCore', { diameter: 0.9, segments: 16 }, w.scene); this.core.material = this.coreMat; this.core.parent = this.root; this.core.position.y = 1.2; this.core.isPickable = false;
  }
  hud(): BossHud { const alive = this.worms.filter(x => !x.dead).length; return { name: this.name, hp: Math.max(0, this.hp), max: this.max, phase: this.hp < this.max / 2 ? 2 : 1, phases: 2, note: `Ұя құрттарды шығарып жатыр (${alive}) — ядроны ат` }; }
  spheres(): HitSphere[] { const p = this.root.position; return [{ c: p.add(new Vector3(0, 0.6, 0)), r: 1.4 }, { c: p.add(new Vector3(0, 1.2, 0)), r: 0.5, mul: 2, ignoreArmor: true, part: 'core' }]; }
  protected act(dt: number) {
    this.spawnT -= dt; this.worms = this.worms.filter(x => x.dead === 0);
    if (this.w.player.active && this.spawnT <= 0 && this.worms.length < (this.hp < this.max / 2 ? 7 : 5)) {
      this.spawnT = this.hp < this.max / 2 ? 2.2 : 3.4; const a = Math.random() * 6.28, p = this.root.position;
      const wb = new Worm(this.w, new Vector3(p.x + Math.cos(a) * 1.8, 0, p.z + Math.sin(a) * 1.8)); this.worms.push(wb); this.w.add(wb); sparks(this.w.scene, wb.root.position, '#4ade80', 25, 3);
    }
    this.core.scaling.setAll(1 + Math.sin(this.w.t * 4) * 0.12); this.coreMat.emissiveColor = Color3.FromHexString(this.hitT > 0 ? '#ffffff' : '#4ade80');
  }
  protected onDeath() { for (const x of this.worms) x.kill(); }
  protected dying(dt: number) { this.root.scaling.y = Math.max(0.05, this.root.scaling.y - dt * 0.5); }
}

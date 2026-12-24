// Tier-3 combat (M3 basic → M7 complete). Holds every enemy, boss helper, projectile, ground telegraph and sound wave,
// and resolves the hero's shots: the crosshair ray picks the aim point, the shot leaves the real muzzle of the weapon
// in the hands (spread, range, walls stop it), weak points and armour/pierce decide the damage. Hit markers and the
// boss bar go to the story HUD. Nothing bleeds: robots and drones spark, fall and switch off.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { NavGrid } from '../world/navgrid';
import { sparks } from './fx';
import { Enemy, Drone, Guard, Brute, Worm, glowMat, clearModels, type EnemyWorld, type PlayerView, type HitSphere } from './enemies';
import { Queen, CloneBoss, Echo, Nest, type Boss } from './bosses';
import type { Gun } from './weapons';
import { useStory } from './storyStore';

const UP = new Vector3(0, 1, 0);

import { aimAssist, aimState } from '../app/aim';
import { gunSfx } from '../app/audio';
interface Shot { mesh: Mesh; vel: Vector3; life: number; dmg: number; size: number; style: 'orb' | 'bolt' | 'card' | 'shell'; player?: boolean; aoe?: number; pierce?: number }
interface Tracer { mesh: Mesh; life: number; max: number }
interface Tele { disc: Mesh; ring: Mesh; t: number; dur: number; r: number; fire: () => void }
interface Wave { mesh: Mesh; c: Vector3; r: number; maxR: number; speed: number; dmg: number; hit: boolean }

export interface CombatEvents { playerHit?: (dmg: number) => void; droneDown?: (left: number) => void; alarm?: (by: Enemy) => void }
export type SpawnKind = 'fisher' | 'scout' | 'bomber' | 'eye' | 'guard' | 'brute' | 'worm';
export type BossKind = 'queen' | 'clone' | 'echo' | 'nest';

export class Combat implements EnemyWorld {
  enemies: Enemy[] = []; boss: Boss | null = null; events: CombatEvents = {};
  t = 0; player: PlayerView = { feet: Vector3.Zero(), chest: Vector3.Zero(), active: false, airborne: false };
  private shots: Shot[] = []; private tracers: Tracer[] = []; private teles: Tele[] = []; private waves: Wave[] = [];
  private ray = new PhysicsRaycastResult(); private reported = new Set<number>();
  /** the enemy under the crosshair (directly or through aim assist) and its distance from the camera */
  private aimed: { e: Enemy; t: number } | null = null;
  private mats: Record<string, StandardMaterial> = {};
  /** compatibility: older chapter code reads `drones` */
  get drones() { return this.enemies; }

  constructor(readonly scene: Scene, private camera: Camera, readonly grid: NavGrid | null = null) {}

  /** enemies still to defeat (supports and hologram copies are not counted; a living boss is) */
  get alive() { return this.enemies.filter(e => e.counts && e.dead === 0).length + (this.boss && !(this.boss instanceof Enemy) && !this.boss.dead ? 1 : 0); }

  private mat(hex: string, alpha = 1) { const k = hex + alpha; return this.mats[k] ??= glowMat(this.scene, 'cm' + k, hex, alpha); }

  // ---------- spawning ----------
  async spawn(points: Vector3[], kind: SpawnKind | SpawnKind[] = 'fisher') {
    const made = points.map((p, i) => this.make(Array.isArray(kind) ? kind[i % kind.length] : kind, p, i));
    for (const e of made) this.add(e);
    await Promise.all(made.map(e => e.ready));
    return made;
  }
  private make(kind: SpawnKind, p: Vector3, i: number): Enemy {
    if (kind === 'guard') return new Guard(this, p);
    if (kind === 'brute') return new Brute(this, p);
    if (kind === 'worm') return new Worm(this, p);
    const d = new Drone(this, kind, p); d.slot = i; return d;
  }
  async spawnBoss(kind: BossKind, at: Vector3): Promise<Boss> {
    let b: Boss;
    if (kind === 'queen') { const q = new Queen(this, at); this.add(q); await q.ready; b = q; }
    else if (kind === 'echo') { const e = new Echo(this, at); this.add(e); await e.ready; b = e; }
    else if (kind === 'nest') { const n = new Nest(this, at); this.add(n); b = n; }
    else { const c = new CloneBoss(this, at); await Promise.all(c.bodies.map(x => x.ready)); b = c; }
    this.boss = b; return b;
  }
  add(e: Enemy) { this.enemies.push(e); }
  near(p: Vector3, r: number) { return this.enemies.filter(e => e.dead === 0 && Vector3.Distance(e.center(), p) < r + e.radius); }

  // ---------- world queries ----------
  floor(x: number, z: number) {
    const g = this.grid; if (!g) return 0;
    const [i, j] = g.toCell(x, z); if (g.ok(i, j)) return g.center(i, j).y;
    const c = g.nearest(x, z); return c ? g.center(c[0], c[1]).y : 0;
  }
  /** distance to the first wall along a→b (Infinity when clear) */
  private wall(a: Vector3, b: Vector3) {
    const eng = this.scene.getPhysicsEngine() as unknown as { raycastToRef(a: Vector3, b: Vector3, r: PhysicsRaycastResult): void } | null; if (!eng) return Infinity;
    eng.raycastToRef(a, b, this.ray); return this.ray.hasHit ? Vector3.Distance(a, this.ray.hitPointWorld) : Infinity;
  }
  /** nothing solid between a and b — the ray stops 0.8 m short so the hero's own capsule never counts as a wall */
  sight(a: Vector3, b: Vector3) { const d = Vector3.Distance(a, b); if (d < 0.9) return true; const end = Vector3.Lerp(a, b, (d - 0.8) / d); return this.wall(a, end) >= d - 0.85; }
  alarm(by: Enemy) { this.events.alarm?.(by); }

  // ---------- enemy attacks ----------
  shoot(from: Vector3, to: Vector3, opt: { speed: number; dmg: number; color: string; size?: number; style?: 'orb' | 'bolt' | 'card'; spread?: number }) {
    const style = opt.style ?? 'orb', size = opt.size ?? 0.26;
    let dir = to.subtract(from).normalize();
    if (opt.spread) { const side = Vector3.Cross(dir, UP).normalize(); dir = dir.add(side.scale(opt.spread)).normalize(); }
    const m = style === 'card' ? MeshBuilder.CreateBox('card', { width: size * 1.4, height: size * 0.08, depth: size }, this.scene)
      : style === 'bolt' ? MeshBuilder.CreateCapsule('bolt', { radius: size * 0.5, height: size * 5, tessellation: 8 }, this.scene)
        : MeshBuilder.CreateSphere('orb', { diameter: size, segments: 8 }, this.scene);
    m.material = this.mat(opt.color); m.isPickable = false; m.position.copyFrom(from);
    if (style === 'bolt') this.orient(m, dir);
    this.shots.push({ mesh: m, vel: dir.scale(opt.speed), life: 4, dmg: opt.dmg, size, style });
  }
  hurt(dmg: number, _from: Vector3) { if (this.player.active) { this.events.playerHit?.(dmg); sparks(this.scene, this.player.chest, '#ff3d7f', 20, 3); } }
  telegraph(center: Vector3, radius: number, seconds: number, color: string, fire: () => void) {
    const disc = MeshBuilder.CreateDisc('teleFill', { radius: 1, tessellation: 48 }, this.scene); disc.material = this.mat(color, 0.28); disc.rotation.x = Math.PI / 2; disc.position.set(center.x, center.y + 0.06, center.z); disc.isPickable = false; disc.scaling.setAll(0.01);
    const ring = MeshBuilder.CreateTorus('teleRing', { diameter: 2, thickness: 0.05, tessellation: 64 }, this.scene); ring.material = this.mat(color, 0.9); ring.position.set(center.x, center.y + 0.07, center.z); ring.scaling.set(radius, 1, radius); ring.isPickable = false;
    this.teles.push({ disc, ring, t: 0, dur: seconds, r: radius, fire });
  }
  wave(center: Vector3, maxR: number, speed: number, dmg: number, color: string) {
    const m = MeshBuilder.CreateCylinder('soundWave', { diameter: 1, height: 0.7, tessellation: 72, cap: Mesh.NO_CAP }, this.scene);
    m.material = this.mat(color, 0.45); m.position.set(center.x, center.y + 0.35, center.z); m.isPickable = false; m.scaling.set(0.1, 1, 0.1);
    this.waves.push({ mesh: m, c: center.clone(), r: 0.5, maxR, speed, dmg, hit: false });
  }

  // ---------- the hero's shots ----------
  /** sphere hits along a ray, nearest first */
  private along(o: Vector3, d: Vector3, max: number) {
    const hits: { e: Enemy; s: HitSphere; t: number }[] = [];
    for (const e of this.enemies) {
      if (e.dead) continue;
      let best: { s: HitSphere; t: number } | null = null;
      for (const s of e.spheres()) {
        const oc = s.c.subtract(o), tc = Vector3.Dot(oc, d); if (tc < 0) continue;
        const d2 = oc.lengthSquared() - tc * tc; if (d2 > s.r * s.r) continue;
        const th = tc - Math.sqrt(s.r * s.r - d2); if (th > max) continue;
        // the nearest surface wins; a weak point only when it is (almost) as near — a core on the back is not hit from the front
        const better = !best || th < best.t - 0.25 || (th < best.t + 0.25 && (s.mul ?? 1) > (best.s.mul ?? 1));
        if (better) best = { s, t: Math.max(0, th) };
      }
      if (best) hits.push({ e, ...best });
    }
    return hits.sort((a, b) => a.t - b.t);
  }
  /** where the crosshair points: first enemy or wall along the camera ray. The ray's first metres up to the hero are
   *  skipped (the hero's own capsule is no wall). Aim assist (M12 fix A1): when the ray misses, the visible enemy nearest
   *  the crosshair inside a small cone is taken (wider on gamepad / touch); `aimState` tells the HUD reticle */
  aimPoint(range = 140) {
    const r = this.camera.getForwardRay(range), o = r.origin, d = r.direction;
    const skip = Math.max(0, Vector3.Dot(this.player.chest.subtract(o), d) + 0.6);
    const w = Math.min(range, skip + this.wall(o.add(d.scale(skip)), o.add(d.scale(range)))), h = this.along(o, d, w)[0];
    if (h) { aimState.target = true; aimState.assisted = false; this.aimed = { e: h.e, t: h.t }; return o.add(d.scale(h.t)); }
    if (aimAssist.on) {
      const cone = aimAssist.wide ? 0.13 : 0.06; let best: { p: Vector3; a: number; e: Enemy; t: number } | null = null;
      for (const e of this.enemies) {
        if (e.dead || e.invulnerable) continue;
        const c = e.center(), v = c.subtract(o), t = Vector3.Dot(v, d); if (t < skip || t > range) continue;
        const a = Math.acos(Math.min(1, t / v.length())) - Math.atan(e.radius / t); // angle from the crosshair to the body's edge
        if (a > cone || (best && a >= best.a) || !this.sight(this.player.chest, c)) continue;
        best = { p: c, a, e, t };
      }
      if (best) { aimState.target = true; aimState.assisted = true; this.aimed = { e: best.e, t: best.t }; return best.p; }
    }
    aimState.target = false; aimState.assisted = false; this.aimed = null;
    return o.add(d.scale(w));
  }
  /** pull the trigger: returns true when a shot left the barrel */
  fire(gun: Gun, fallbackHand: Vector3) {
    if (!gun.trigger()) return false;
    const def = gun.def, aim = this.aimPoint(), muzzle = gun.visible ? gun.muzzle() : fallbackHand;
    gunSfx(def.kind);
    const base = aim.subtract(muzzle); if (base.lengthSquared() < 1e-4) return true; base.normalize();
    if (def.kind === 'melee') { // stun arc in front of the hero
      const fwd = base.clone(); fwd.y = 0; fwd.normalize(); let any = false;
      for (const e of this.enemies) {
        if (e.dead) continue; const to = e.center().subtract(this.player.chest), dist = to.length(); if (dist > def.range + e.radius) continue;
        to.y = 0; if (Vector3.Dot(to.normalize(), fwd) < 0.45) continue;
        this.applyHit(e, def.dmg, def.pierce, e.center(), e.spheres()[0]); e.stun = Math.max(e.stun, 1.2); any = true;
      }
      sparks(this.scene, muzzle.add(fwd.scale(0.6)), any ? '#a5f3fc' : '#64748b', any ? 40 : 12, 3); return true;
    }
    if (def.kind === 'emp') { // a glowing shell that bursts on contact
      const m = MeshBuilder.CreateSphere('empShell', { diameter: 0.22, segments: 10 }, this.scene); m.material = this.mat('#67e8f9'); m.isPickable = false; m.position.copyFrom(muzzle);
      this.shots.push({ mesh: m, vel: gun.spreadDir(base).scale(30), life: 3, dmg: def.dmg, size: 0.22, style: 'shell', player: true, aoe: 4.2, pierce: def.pierce }); return true;
    }
    const n = def.kind === 'pellets' ? def.pellets : 1;
    // v54 aim fix: a red crosshair means a hit — the spread never throws a bullet off the body the crosshair is on
    // (pellets keep a wider fan, about one and a half bodies); walls and nearer enemies still stop the shot
    const tgt = this.aimed && !this.aimed.e.dead ? this.aimed : null;
    const cap = tgt ? Math.atan(tgt.e.radius * (def.kind === 'pellets' ? 1.5 : 0.8) / Math.max(1, tgt.t)) : Infinity;
    for (let k = 0; k < n; k++) {
      const d = this.capped(gun.spreadDir(base), base, cap), wall = this.wall(muzzle, muzzle.add(d.scale(def.range))), max = Math.min(def.range, wall);
      const hits = this.along(muzzle, d, max); let end = muzzle.add(d.scale(max));
      if (def.kind === 'rail') { for (const h of hits) this.applyHit(h.e, def.dmg, def.pierce, muzzle.add(d.scale(h.t)), h.s); }
      else if (hits[0]) { end = muzzle.add(d.scale(hits[0].t)); this.applyHit(hits[0].e, def.dmg, def.pierce, end, hits[0].s); }
      else if (wall < def.range) sparks(this.scene, end, def.color, 8, 2);
      this.tracer(muzzle, end, def.color, def.kind === 'rail' ? 0.09 : def.kind === 'pellets' ? 0.025 : 0.04, def.kind === 'rail' ? 0.3 : 0.08);
    }
    return true;
  }
  /** pull a spread direction back inside `cap` radians of the aim direction */
  private capped(d: Vector3, base: Vector3, cap: number) {
    const a = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(d, base)))); if (a <= cap || a < 1e-6) return d;
    return Vector3.Lerp(base, d, cap / a).normalize();
  }
  private applyHit(e: Enemy, dmg: number, pierce: number, at: Vector3, s?: HitSphere) {
    const was = e.dead, dealt = e.damage(dmg, pierce, at, s), st = useStory.getState();
    if (dealt > 0) { st.set({ hitMark: st.hitMark + 1, weakMark: (s?.mul ?? 1) > 1 ? st.weakMark + 1 : st.weakMark }); gunSfx((s?.mul ?? 1) > 1 ? 'weak' : 'hit'); }
    else gunSfx('deflect');
    if (!was && e.dead) { st.set({ killMark: st.killMark + 1 }); gunSfx('down'); }
  }
  private orient(m: Mesh, dir: Vector3) {
    const axis = Vector3.Cross(UP, dir), ang = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(UP, dir))));
    m.rotationQuaternion = axis.length() < 1e-5 ? Quaternion.Identity() : Quaternion.RotationAxis(axis.normalize(), ang);
  }
  private tracer(a: Vector3, b: Vector3, color: string, width: number, life: number) {
    const len = Vector3.Distance(a, b); if (len < 0.1) return;
    const m = MeshBuilder.CreateCylinder('tracer', { diameter: width, height: 1, tessellation: 6 }, this.scene); m.material = this.mat(color, 0.9); m.isPickable = false;
    m.scaling.y = len; m.position = Vector3.Center(a, b); this.orient(m, b.subtract(a).normalize());
    this.tracers.push({ mesh: m, life, max: life });
  }

  /** EMP grenade / area burst: drones shut down at once, robots are stunned and damaged; returns how many fell */
  blast(center: Vector3, radius: number, dmg = 12) {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead || Vector3.Distance(e.center(), center) > radius + e.radius) continue;
      if (e.flying && !e.boss && !e.invulnerable) { e.kill(); n++; }
      else { const was = e.dead; e.damage(dmg, 1, e.center()); e.stun = Math.max(e.stun, 2.5); if (!was && e.dead) n++; }
    }
    sparks(this.scene, center, '#67e8f9', 140, 10); sparks(this.scene, center, '#ffffff', 40, 4);
    return n;
  }

  // ---------- per frame ----------
  /** fix B3: walking enemies keep apart (they overlapped at close range); bosses are not pushed, moves stay on walkable cells */
  private separate() {
    const walkers = this.enemies.filter(e => !e.dead && !e.flying && (e as { kind?: string }).kind !== 'support');
    for (let i = 0; i < walkers.length; i++) for (let j = i + 1; j < walkers.length; j++) {
      const a = walkers[i], b = walkers[j], pa = a.root.position, pb = b.root.position;
      const dx = pb.x - pa.x, dz = pb.z - pa.z, d = Math.hypot(dx, dz), min = (a.radius + b.radius) * 0.9;
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : Math.cos(i * 2.4), nz = d > 1e-4 ? dz / d : Math.sin(i * 2.4), push = min - d;
      const wa = a.boss ? 0 : b.boss ? 1 : 0.5;
      const move = (p: Vector3, k: number) => { const x = p.x + nx * k, z = p.z + nz * k; if (!this.grid || this.grid.isWalkable(x, z)) { p.x = x; p.z = z; } };
      move(pa, -push * wa); move(pb, push * (1 - wa));
    }
  }
  update(dt: number, player: PlayerView) {
    this.t += dt; this.player = player;
    for (const e of this.enemies) e.tick(dt);
    this.separate();
    for (const e of this.enemies) if (e.dead !== 0 && !this.reported.has(e.id)) { this.reported.add(e.id); if (e.counts) this.events.droneDown?.(this.alive); }
    this.enemies = this.enemies.filter(e => e.dead !== -1);
    // projectiles
    const chest = player.chest;
    for (const s of this.shots) {
      s.life -= dt; const from = s.mesh.position.clone(); s.mesh.position.addInPlace(s.vel.scale(dt));
      if (s.style === 'card') { s.mesh.rotation.y += dt * 14; s.mesh.rotation.z = 0.3; }
      if (s.style === 'shell') s.vel.y -= 4 * dt;
      const p = s.mesh.position, fl = this.floor(p.x, p.z);
      if (s.player) {
        const dir = s.vel.normalizeToNew(), hit = this.along(from, dir, Vector3.Distance(from, p) + 0.1)[0];
        if (hit || p.y < fl + 0.05 || this.wall(from, p) < Infinity) {
          const at = hit ? from.add(dir.scale(hit.t)) : p.clone();
          sparks(this.scene, at, '#67e8f9', 90, 7);
          for (const e of this.near(at, s.aoe ?? 3)) { this.applyHit(e, s.dmg * (e.flying ? 1.8 : 1), s.pierce ?? 1, e.center(), e.spheres()[0]); e.stun = Math.max(e.stun, 1.5); }
          s.life = 0;
        }
      } else {
        if (player.active && Vector3.Distance(p, chest) < 0.55 + s.size * 0.5) { s.life = 0; sparks(this.scene, p, '#ff3d7f', 25, 3); this.events.playerHit?.(s.dmg); }
        else if (p.y < fl + 0.05 || (Vector3.Distance(p, chest) > 1.6 && this.wall(from, p) < Infinity)) { s.life = 0; sparks(this.scene, p, '#ff7a9c', 10, 2); }
      }
      if (s.life <= 0) s.mesh.dispose();
    }
    this.shots = this.shots.filter(s => s.life > 0);
    for (const t of this.tracers) { t.life -= dt; t.mesh.visibility = Math.max(0, t.life / t.max); if (t.life <= 0) t.mesh.dispose(); }
    this.tracers = this.tracers.filter(t => t.life > 0);
    // ground telegraphs fill up, then fire
    for (const t of this.teles) {
      t.t += dt; const k = Math.min(1, t.t / t.dur); t.disc.scaling.set(t.r * k, t.r * k, 1); t.ring.visibility = 0.5 + 0.5 * Math.sin(t.t * 20);
      if (t.t >= t.dur) { t.disc.dispose(); t.ring.dispose(); try { t.fire(); } catch { /* the owner may be gone */ } }
    }
    this.teles = this.teles.filter(t => t.t < t.dur);
    // sound waves roll out; a grounded player without cover is hit when the front passes
    for (const wv of this.waves) {
      const r0 = wv.r; wv.r += wv.speed * dt; wv.mesh.scaling.set(wv.r * 2, 1, wv.r * 2); wv.mesh.visibility = Math.max(0, 1 - wv.r / wv.maxR);
      const d = Math.hypot(player.feet.x - wv.c.x, player.feet.z - wv.c.z);
      if (!wv.hit && player.active && d >= r0 - 0.3 && d <= wv.r + 0.3) {
        wv.hit = true;
        if (!player.airborne && this.sight(wv.c.add(new Vector3(0, 1.2, 0)), player.chest)) { this.events.playerHit?.(wv.dmg); sparks(this.scene, chest, '#d946ef', 30, 4); }
        else sparks(this.scene, player.feet.add(new Vector3(0, 0.3, 0)), '#a78bfa', 14, 2);
      }
      if (wv.r >= wv.maxR) wv.mesh.dispose();
    }
    this.waves = this.waves.filter(w => w.r < w.maxR);
  }

  /** current boss bar data (null when no boss or it is down) */
  bossHud() { return this.boss && !this.boss.dead ? this.boss.hud() : null; }
  /** X scanner in a Clone fight */
  scan() { if (this.boss instanceof CloneBoss) this.boss.scan(); }

  clear() {
    for (const e of this.enemies) e.dispose(); for (const s of this.shots) s.mesh.dispose(); for (const t of this.tracers) t.mesh.dispose();
    for (const t of this.teles) { t.disc.dispose(); t.ring.dispose(); } for (const w of this.waves) w.mesh.dispose();
    this.enemies = []; this.shots = []; this.tracers = []; this.teles = []; this.waves = []; this.boss = null;
  }
  dispose() { this.clear(); for (const m of Object.values(this.mats)) m.dispose(); this.mats = {}; clearModels(); }
}

// Chapter runtime: everything a chapter script needs while the player is in the 3D world —
// objectives with beacons, "reach"/"interact" waits, AYU following and giving hints (V), the map grid,
// pausing for dialogue and minigames, combat and health. The script itself is a plain async function.
import { aimState } from '../app/aim';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Sandbox } from '../scenes/sandbox';
import type { District } from '../world/district';
import type { NavGrid } from '../world/navgrid';
import type { InputFrame } from '../gameplay/input';
import { Ayu, type AyuMood } from '../actors/ayu';
import { Beacon, RouteDots } from './fx';
import { Combat, type SpawnKind } from './combat';
import { Gun } from './weapons';
import { content } from '../app/content';
import { useStory, say as sayUI, ask as askUI, type Line, type Objective, type OverlayKind } from './storyStore';
import { useGame } from '../app/store';
import { sfx } from '../app/audio';

export class Aborted extends Error { constructor() { super('chapter aborted'); } }

interface Waiter { check: (f: InputFrame) => boolean; resolve: () => void }

export class ChapterRuntime {
  aborted = false;
  /** S6: a cutscene sends PIXEL to a spot (null: it floats beside the player) */
  ayuSpot: Vector3 | null = null;
  readonly ayu: Ayu; readonly route: RouteDots; combat: Combat | null = null; gun: Gun | null = null;
  private hudKey = ''; private bossKey = ''; private shieldT = 0; private armorSet = false;
  beacon: Beacon | null = null;
  private waiters: Waiter[] = []; private ticks: ((dt: number) => void)[] = [];
  private hintText: Record<string, string> = {}; private objectiveKey = '';
  private target: Vector3 | null = null;
  private hintTimer = 0;
  /** counters for the star rating */
  stats = { hints: 0, mistakes: 0, downs: 0, startedAt: performance.now() };
  /** when true the player cannot move (dialogue, minigame, cutscene) */
  private scriptFrozen = false;
  /** where the player respawns after being downed */
  safePoint = new Vector3();

  constructor(readonly sb: Sandbox, readonly district: District, readonly grid: NavGrid, readonly tier: number) {
    const scene = sb.world.scene;
    this.ayu = new Ayu(scene, sb.world.shadows); this.ayu.setHome(sb.player.motor.feet.add(new Vector3(-0.9, 1.6, 0.6)));
    this.route = new RouteDots(scene);
    this.safePoint.copyFrom(sb.player.motor.feet);
    sb.onFrame = (dt, f) => this.frame(dt, f);
  }

  // ---------- script helpers ----------
  private guard() { if (this.aborted) throw new Aborted(); }
  async say(lines: Line | Line[]) {
    this.guard(); const arr = Array.isArray(lines) ? lines : [lines];
    this.freeze(true);
    for (const l of arr) { if (l.who === 'PIXEL' && l.mood) this.ayu.setMood(l.mood as AyuMood, 6); await sayUI(l); this.guard(); }
    this.freeze(false);
  }
  async ask<T>(kind: OverlayKind, data: unknown): Promise<T> { this.guard(); this.freeze(true); const r = await askUI<T>(kind, data); this.guard(); this.freeze(false); return r; }
  freeze(on: boolean) { this.scriptFrozen = on; this.applyFreeze(); }
  applyFreeze() {
    const s = useStory.getState(), g = useGame.getState();
    const blocked = this.scriptFrozen || !!s.dialog || !!s.overlay || s.mapOpen || s.paused || !!s.film || !!g.panel;
    this.sb.frozen = blocked; this.sb.input.enabled = !blocked && !this.aborted;
    if (blocked && document.pointerLockElement) document.exitPointerLock();
  }

  setObjective(key: string, obj: Objective, target?: { x: number; z: number; label: string }, hint?: string) {
    this.objectiveKey = key; if (hint) this.hintText[key] = hint;
    this.beacon?.dispose(); this.beacon = null; this.route.clear();
    if (target) {
      const c = this.grid.nearest(target.x, target.z); const p = c ? this.grid.center(c[0], c[1]) : new Vector3(target.x, 0, target.z);
      this.target = new Vector3(target.x, p.y, target.z);
      this.beacon = new Beacon(this.sb.world.scene, this.target);
    } else this.target = null;
    const st = useStory.getState(); const [n, total] = st.step;
    useStory.getState().set({ objective: obj, target: target ? { ...target } : null, step: [n + 1, total] });
    sfx('open');
  }
  /** resolves when the player is within `radius` metres of (x, z) */
  reach(x: number, z: number, radius = 2.5) {
    this.guard();
    return new Promise<void>(resolve => this.waiters.push({ check: () => Math.hypot(this.sb.player.motor.feet.x - x, this.sb.player.motor.feet.z - z) < radius, resolve }));
  }
  /** resolves when the player stands near (x, z) and presses E; shows the prompt while in range */
  interact(x: number, z: number, prompt: string, radius = 2.2) {
    this.guard();
    return new Promise<void>(resolve => {
      const w: Waiter = { resolve, check: f => {
        const near = Math.hypot(this.sb.player.motor.feet.x - x, this.sb.player.motor.feet.z - z) < radius;
        const cur = useStory.getState().prompt;
        if (near && cur !== prompt) useStory.getState().set({ prompt }); else if (!near && cur === prompt) useStory.getState().set({ prompt: null });
        if (near && f.interact) { useStory.getState().set({ prompt: null }); sfx('click'); return true; }
        return false;
      } };
      this.waiters.push(w);
    });
  }
  /** first of several interactables; resolves with its index */
  interactAny(points: { x: number; z: number }[], prompt: string, skip: (i: number) => boolean) {
    this.guard();
    return new Promise<number>(resolve => {
      const w: Waiter = { resolve: () => { /* replaced below */ }, check: f => {
        const p = this.sb.player.motor.feet; let near = -1;
        points.forEach((q, i) => { if (!skip(i) && Math.hypot(p.x - q.x, p.z - q.z) < 2) near = i; });
        const cur = useStory.getState().prompt;
        if (near >= 0 && cur !== prompt) useStory.getState().set({ prompt }); else if (near < 0 && cur === prompt) useStory.getState().set({ prompt: null });
        if (near >= 0 && f.interact) { useStory.getState().set({ prompt: null }); sfx('click'); w.resolve = () => resolve(near); return true; }
        return false;
      } };
      this.waiters.push(w);
    });
  }
  /** resolves once `cond` becomes true (checked every frame) */
  until(cond: () => boolean) { this.guard(); return new Promise<void>(resolve => this.waiters.push({ check: () => cond(), resolve })); }
  /** per-frame callback; returns a function that removes it */
  onTick(fn: (dt: number) => void) { this.ticks.push(fn); return () => { this.ticks = this.ticks.filter(x => x !== fn); }; }
  private disposers: (() => void)[] = [];
  /** cleanup to run when the chapter ends (props, NPCs) */
  onDispose(fn: () => void) { this.disposers.push(fn); }
  wait(seconds: number) {
    this.guard(); let t = 0; const tick = (dt: number) => { t += dt; }; this.ticks.push(tick);
    return this.until(() => t >= seconds).then(() => { this.ticks = this.ticks.filter(x => x !== tick); });
  }

  /** AYU's hint: route dots to the objective plus a spoken line */
  hint() {
    this.stats.hints++;
    const text = this.hintText[this.objectiveKey] ?? 'Мақсатқа қарай жүр — шамшырақ жолды көрсетеді.';
    useStory.getState().set({ hint: text }); this.hintTimer = 7;
    this.ayu.setMood('happy', 3); sfx('reward');
    if (this.target) this.route.show(this.grid.route(this.sb.player.motor.feet, this.target));
  }

  /** the weapon in the hero's hands (M7): created with the first fight, equipped from the profile */
  private ensureGun() {
    if (this.gun) return this.gun;
    const sb = this.sb;
    this.gun = new Gun(sb.world.scene, () => ({ heroId: sb.heroId, heroRoot: sb.player.hero?.root ?? null, chest: sb.player.motor.feet.add(new Vector3(0, 1.25, 0)), yaw: sb.player.yaw }));
    void this.equipWeapon(useGame.getState().profile.weapon ?? 'pistol');
    return this.gun;
  }
  /** weapons the player owns, in arsenal order (the impulse pistol always) */
  ownedWeapons() { const own = new Set(['pistol', ...(useGame.getState().profile.weapons ?? [])]); return content.weapons.map(w => w.id).filter(id => own.has(id)); }
  async equipWeapon(id: string) {
    const g = this.ensureGun(), p = useGame.getState().profile, w = content.weapons.find(x => x.id === id); if (!w) return;
    const on = p.weaponSkins?.[id]?.on, sk = w.skins.find(k => k.id === on);
    await g.equip(id, p.weaponLevels?.[id] ?? 1, sk ? { glow: sk.glow, accent: sk.accent } : undefined);
    if (p.weapon !== id) useGame.getState().patch(q => { q.weapon = id; });
    this.hudKey = '';
  }

  /** start (or add to) a fight: enemies of `kind` at the points; armour and the shield cell are set up once */
  async startCombat(points: Vector3[], kind: SpawnKind | SpawnKind[] = 'fisher') {
    const first = !this.combat;
    if (!this.combat) {
      this.combat = new Combat(this.sb.world.scene, this.sb.rig.camera, this.grid);
      this.combat.events.playerHit = dmg => this.playerHit(dmg);
      this.combat.events.droneDown = left => { useStory.getState().set({ dronesLeft: left }); sfx('reward'); };
    }
    this.ensureGun();
    if (!this.armorSet) {
      this.armorSet = true; const inv = useGame.getState().profile.inventory;
      const best = (pre: string) => Math.max(0, ...content.items.filter(i => i.type === 'armor' && i.id.startsWith(pre) && (inv[i.id] ?? 0) > 0).map(i => i.armor ?? 0));
      const armor = best('vest') + best('helmet');
      let shield = 0; if ((inv.shield_cell ?? 0) > 0) { shield = 30; useGame.getState().patch(q => { q.inventory.shield_cell = Math.max(0, (q.inventory.shield_cell ?? 0) - 1); }); }
      useStory.getState().set({ armor, shield, maxShield: shield });
    }
    if (points.length) await this.combat.spawn(points, kind);
    useStory.getState().set({ combat: true, dronesLeft: this.combat.alive, ...(first ? { hp: useStory.getState().maxHp } : {}) });
    document.body.classList.add('combat');
  }
  endCombat() { useStory.getState().set({ combat: false, boss: null }); document.body.classList.remove('combat'); this.sb.player.armed = false; }
  /** armour takes its share, the shield cell absorbs the rest first, then health */
  private playerHit(dmg: number) {
    const s = useStory.getState(); let d = dmg * (1 - Math.min(60, s.armor) / 100); this.shieldT = 4;
    let shield = s.shield; if (shield > 0) { const a = Math.min(shield, d); shield -= a; d -= a; }
    const hp = Math.max(0, s.hp - Math.round(d)); s.set({ hp, shield, hitFlash: s.hitFlash + 1 }); sfx('error');
    if (hp === 0) void this.downed();
  }
  private reviving = false;
  private async downed() {
    if (this.reviving) return; this.reviving = true; this.stats.downs++;
    sfx('error');
    this.sb.player.motor.teleport(this.safePoint.clone());
    try { await this.say({ who: 'PIXEL', text: 'Мен сені қайта қостым! Дронның көзі қызарып жанса — ол атқалы тұр: бұрыл немесе жүгір.', mood: 'sad' }); } catch { /* aborted */ }
    useStory.getState().set({ hp: useStory.getState().maxHp }); this.reviving = false;
  }

  // ---------- per frame ----------
  private frame(dt: number, f: InputFrame) {
    if (this.aborted) return;
    const p = this.sb.player;
    if (f.hint) this.hint();
    if (f.map) { useStory.getState().set({ mapOpen: !useStory.getState().mapOpen }); }
    if (f.backpack) useGame.getState().open('inventory');
    if (this.hintTimer > 0) { this.hintTimer -= dt; if (this.hintTimer <= 0) useStory.getState().set({ hint: null }); }
    // AYU floats on the camera's left of the player, a little behind, so it never covers the centre of the screen
    const yaw = p.yaw, right = new Vector3(-Math.cos(yaw), 0, Math.sin(yaw)), back = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const cy = this.sb.rig.yaw, camRight = new Vector3(-Math.cos(cy), 0, Math.sin(cy)), camBack = new Vector3(-Math.sin(cy), 0, -Math.cos(cy));
    const want = this.ayuSpot ?? p.motor.feet.add(camRight.scale(-1.1)).add(camBack.scale(0.6)).add(new Vector3(0, useStory.getState().combat ? 2.2 : 1.8, 0));
    const home = (this.ayu as any).home as Vector3; Vector3.LerpToRef(home, want, Math.min(1, dt * (this.ayuSpot ? 4.5 : 3)), home);
    const enemy = this.combat?.drones.find(d => !d.dead && Vector3.Distance(d.root.position, p.motor.feet) < 16);
    if (enemy && this.ayu.mood !== 'angry') this.ayu.setMood('angry', 1.5);
    this.ayu.update(dt, enemy ? enemy.root.position : this.sb.rig.camera.position);
    this.beacon?.update(dt); this.route.update(dt);
    for (const t of this.ticks) t(dt);
    // fell through the world (rare physics tunnelling at speed): back onto the nearest walkable cell
    { const f = this.sb.player.motor.feet; if (f.y < -6) { const c = this.grid.nearest(f.x, f.z); const p = c ? this.grid.center(c[0], c[1]) : this.safePoint; this.sb.player.motor.teleport(new Vector3(p.x, p.y + 0.3, p.z)); if (import.meta.env.DEV) console.warn('fell through the floor at', f.x.toFixed(1), f.z.toFixed(1)); } }
    // combat (tier 3): the weapon in the hands, switching (1–7), reload (R), shots, enemies, HUD
    if (this.combat) {
      const st = useStory.getState(), active = st.combat && !this.sb.frozen && !this.reviving, car = this.sb.carState;
      const armed = active && car !== 1, hand = p.motor.feet.add(new Vector3(0, 1.25, 0)).add(right.scale(0.33)).add(back.scale(-0.35));
      p.armed = armed && car === 0;
      const g = this.gun;
      if (g) {
        if (armed && f.slot) { const id = this.ownedWeapons()[f.slot - 1]; if (id && id !== g.def.id) { void this.equipWeapon(id); sfx('click'); } }
        if (armed && f.reload && g.startReload()) sfx('click');
        g.aiming = armed && f.aim; aimState.spread = g.bloom * (g.aiming ? 0.4 : 1);
        const aim = armed ? this.combat.aimPoint() : hand;
        g.update(dt, aim, armed && this.sb.rig.mode === 'tpp' && !!p.hero);
        if (armed && (f.fire || f.fireHeld)) this.combat.fire(g, hand);
        const key = `${g.def.id}|${g.def.level}|${g.ammo}|${Math.round(g.reloadProgress * 20)}`;
        if (key !== this.hudKey) { this.hudKey = key; st.set({ weapon: { id: g.def.id, name: g.def.name, ammo: g.ammo, mag: g.def.mag, reload: g.reloadProgress, level: g.def.level, slot: this.ownedWeapons().indexOf(g.def.id) + 1 } }); }
      }
      const m = p.motor, fl = m.feet.y - this.combat.floor(m.feet.x, m.feet.z);
      this.combat.update(dt, { feet: m.feet, chest: m.feet.add(new Vector3(0, 1.15, 0)), active, airborne: !m.grounded && fl > 0.3 });
      // shield cell recharges 4 s after the last hit
      this.shieldT -= dt; if (this.shieldT <= 0 && st.shield < st.maxShield) st.set({ shield: Math.min(st.maxShield, Math.round((st.shield + dt * 8) * 10) / 10) });
      const b = this.combat.bossHud(), bk = b ? `${b.name}|${Math.ceil(b.hp)}|${b.phase}|${b.note}` : '';
      if (bk !== this.bossKey) { this.bossKey = bk; st.set({ boss: b }); }
    } else if (p.armed) p.armed = false;
    // waiters
    for (const w of [...this.waiters]) if (w.check(f)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.resolve(); }
  }

  dispose() {
    this.aborted = true; this.sb.onFrame = undefined; this.waiters = []; this.ticks = [];
    for (const d of this.disposers) { try { d(); } catch { /* ignore */ } } this.disposers = [];
    this.beacon?.dispose(); this.route.dispose(); this.ayu.dispose(); this.combat?.dispose(); this.combat = null; this.gun?.dispose(); this.gun = null; this.sb.player.armed = false;
    this.sb.rig.override = null; this.sb.frozen = false; document.body.classList.remove('combat');
    useStory.getState().reset();
  }
}

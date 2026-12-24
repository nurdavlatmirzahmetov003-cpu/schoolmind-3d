// Animation graph for a hero: weighted blending of mocap clips.
// - locomotion loops (walk/jog/run/sprint/back/strafes/crouch walk) always run phase-locked, so any mix stays in step
// - playback rate follows the real ground speed (stride matching) to avoid foot sliding
// - one-shots (jump, land, emotes) fade in and out on top
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';

export interface ClipMeta { seconds: number; speed: number; loop: boolean; kind: string }
export interface AnimInput {
  speed: number;            // horizontal speed m/s
  dirX: number; dirZ: number; // movement direction in character space (x = left, z = forward), unit length or 0
  grounded: boolean; vy: number; airTime: number;
  crouching: boolean; sliding: boolean;
  /** how the character feels; picks a styled walk when moving slowly */
  mood?: 'neutral' | 'happy' | 'sad' | 'proud' | 'tired' | 'angry';
  /** holding a weapon (M7): locomotion switches to the aim_* clips (same legs, two-handed grip) */
  armed?: boolean;
  /** lobby weapon stance (S3): standing still, the idle is replaced by this clip (hold_1h / hold_blade / hold_2h) */
  holdIdle?: string | null;
}

const SYNC = ['walk', 'jog', 'run', 'sprint', 'walk_back', 'strafe_left', 'strafe_right', 'crouch_walk', 'walk_happy', 'walk_sad', 'walk_proud', 'walk_tired', 'walk_angry',
  'aim_walk', 'aim_jog', 'aim_run', 'aim_back', 'aim_left', 'aim_right'];
const FREE_LOOPS = ['idle', 'crouch_idle', 'fall', 'slide', 'aim_idle', 'hold_1h', 'hold_blade', 'hold_2h'];
/** unarmed clip → armed clip */
const ARMED: [string, string][] = [['idle', 'aim_idle'], ['walk', 'aim_walk'], ['jog', 'aim_jog'], ['run', 'aim_run'], ['sprint', 'aim_run'], ['walk_back', 'aim_back'],
  ['strafe_left', 'aim_left'], ['strafe_right', 'aim_right'], ['walk_happy', 'aim_walk'], ['walk_sad', 'aim_walk'], ['walk_proud', 'aim_walk'], ['walk_tired', 'aim_walk'], ['walk_angry', 'aim_walk']];
const FORWARD = ['walk', 'jog', 'run', 'sprint'];
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

interface Clip { g: AnimationGroup; meta: ClipMeta; w: number; target: number }

export class Animator {
  private clips = new Map<string, Clip>();
  private shot: { name: string; t: number; dur: number; fadeIn: number; fadeOut: number; rate: number; scale: number; hold: boolean } | null = null;
  private phaseRate = 1;
  /** current state name for the HUD */
  state = 'idle';

  constructor(groups: Map<string, AnimationGroup>, meta: Record<string, ClipMeta>) {
    for (const [name, g] of groups) {
      const m = meta[name] ?? { seconds: (g.to - g.from) / 60, speed: 0, loop: false, kind: 'once' };
      g.stop();
      this.clips.set(name, { g, meta: m, w: 0, target: 0 });
    }
    for (const name of [...SYNC, ...FREE_LOOPS]) {
      const c = this.clips.get(name); if (!c) continue;
      c.g.start(true, 1, c.g.from, c.g.to, false);
      c.g.setWeightForAllAnimatables(0);
    }
    const idle = this.clips.get('idle'); if (idle) { idle.w = 1; idle.g.setWeightForAllAnimatables(1); }
  }

  /** called whenever a one-shot starts (emote effects, actors/emoteFx.ts) */
  onShot: ((name: string) => void) | null = null;
  has(name: string) { return this.clips.has(name); }
  get playingShot() { return this.shot?.name ?? null; }

  /** Plays a one-shot clip on top of the base layer. `from` is a 0..1 start offset. */
  play(name: string, opt: { fadeIn?: number; fadeOut?: number; rate?: number; from?: number; scale?: number; hold?: boolean } = {}) {
    const c = this.clips.get(name); if (!c) return;
    if (this.shot && this.shot.name !== name) { const o = this.clips.get(this.shot.name)!; o.target = 0; }
    const rate = opt.rate ?? 1, from = opt.from ?? 0;
    c.g.stop();
    c.g.start(false, rate, c.g.from + (c.g.to - c.g.from) * from, c.g.to, false);
    c.g.setWeightForAllAnimatables(c.w);
    this.shot = { name, t: 0, dur: c.meta.seconds * (1 - from) / rate, fadeIn: opt.fadeIn ?? 0.1, fadeOut: opt.fadeOut ?? 0.2, rate, scale: opt.scale ?? 1, hold: !!opt.hold };
    this.onShot?.(name);
  }
  cancelShot() { if (this.shot) { this.shot.dur = Math.min(this.shot.dur, this.shot.t + this.shot.fadeOut); this.shot.hold = false; } }

  update(dt: number, s: AnimInput) {
    for (const c of this.clips.values()) c.target = 0;
    const set = (name: string, w: number) => { const c = this.clips.get(name); if (c && w > 0) c.target += w; };

    // ---- base layer ----
    if (s.sliding) { set('slide', 1); this.state = 'slide'; }
    else if (!s.grounded && s.airTime > 0.1) { set('fall', 1); this.state = 'air'; }
    else {
      const idleName = s.crouching ? 'crouch_idle' : s.holdIdle && this.clips.has(s.holdIdle) ? s.holdIdle : 'idle';
      const move = smooth(0.12, 0.7, s.speed);
      set(idleName, 1 - move);
      if (move > 0) {
        if (s.crouching) { set('crouch_walk', move); this.state = 'crouch'; }
        else {
          // direction weights (forward / back / left / right)
          const f = Math.max(0, s.dirZ), b = Math.max(0, -s.dirZ), l = Math.max(0, s.dirX), r = Math.max(0, -s.dirX);
          const sum = f + b + l + r || 1;
          set('walk_back', move * b / sum); set('strafe_left', move * l / sum); set('strafe_right', move * r / sum);
          // forward: blend neighbouring gaits by speed
          const fw = move * f / sum;
          if (fw > 0) {
            const gaits = FORWARD.map(n => this.clips.get(n)).filter(Boolean) as Clip[];
            let placed = false;
            for (let i = 0; i < gaits.length - 1 && !placed; i++) {
              const a = gaits[i], c2 = gaits[i + 1];
              if (s.speed <= a.meta.speed) { a.target += fw; placed = true; }
              else if (s.speed < c2.meta.speed) { const t = (s.speed - a.meta.speed) / (c2.meta.speed - a.meta.speed); a.target += fw * (1 - t); c2.target += fw * t; placed = true; }
            }
            if (!placed && gaits.length) gaits[gaits.length - 1].target += fw;
            // mood: replace the plain walk with a styled walk at walking pace
            const styled = s.mood && s.mood !== 'neutral' ? this.clips.get('walk_' + s.mood) : undefined, walk = this.clips.get('walk');
            if (styled && walk && walk.target > 0) { styled.target += walk.target; walk.target = 0; }
          }
          this.state = s.speed > 4.4 ? 'sprint' : s.speed > 2.4 ? 'run' : 'walk';
        }
      } else this.state = s.crouching ? 'crouch' : 'idle';
    }

    // ---- armed: the same weights move onto the weapon-grip versions ----
    if (s.armed) for (const [from, to] of ARMED) { const a = this.clips.get(from), b = this.clips.get(to); if (a && b && a.target > 0) { b.target += a.target; a.target = 0; } }

    // ---- stride matching for the phase-locked loops ----
    let wsum = 0, tsum = 0, vsum = 0;
    for (const n of SYNC) { const c = this.clips.get(n); if (!c || c.target <= 0) continue; wsum += c.target; tsum += c.target * c.meta.seconds; vsum += c.target * c.meta.speed; }
    if (wsum > 0) {
      const T = tsum / wsum, v = vsum / wsum;
      const rate = v > 0.05 ? Math.min(1.7, Math.max(0.55, s.speed / v)) : 1;
      const target = rate / T; // cycles per second
      this.phaseRate += (target - this.phaseRate) * Math.min(1, dt * 10);
    }
    for (const n of SYNC) { const c = this.clips.get(n); if (c) c.g.speedRatio = c.meta.seconds * this.phaseRate; }

    // ---- one-shot layer ----
    let shotW = 0;
    if (this.shot) {
      const sh = this.shot; sh.t += dt;
      const c = this.clips.get(sh.name)!;
      const end = sh.hold ? Infinity : sh.dur;
      shotW = Math.min(1, sh.t / sh.fadeIn, Math.max(0, (end - sh.t) / sh.fadeOut)) * sh.scale;
      if (sh.t >= end) { this.shot = null; shotW = 0; c.g.stop(); }
      else { for (const k of this.clips.values()) k.target *= 1 - shotW; c.target = shotW; }
    }

    // ---- smooth, normalise, apply ----
    const k = 1 - Math.exp(-dt / 0.085), kFast = 1 - Math.exp(-dt / 0.04);
    let total = 0;
    for (const [name, c] of this.clips) { const fast = this.shot?.name === name || name === 'fall' || name === 'slide'; c.w += (c.target - c.w) * (fast ? kFast : k); if (c.w < 0.001 && c.target === 0) c.w = 0; total += c.w; }
    if (total > 0) for (const c of this.clips.values()) { if (c.w > 0 || c.g.isPlaying) c.g.setWeightForAllAnimatables(c.w / total); }
  }

  /** debug: list of active clips with weights */
  debug() { return [...this.clips].filter(([, c]) => c.w > 0.02).map(([n, c]) => `${n} ${(c.w * 100).toFixed(0)}%`).join(' · '); }
}

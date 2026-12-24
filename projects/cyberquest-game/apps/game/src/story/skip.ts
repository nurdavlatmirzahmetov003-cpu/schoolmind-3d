// Demo phase jump (M12, master prompt §17): the reviewer picks a chapter, a tier and a phase; the chapter script runs
// in fast-forward until that phase: dialogue and overlays resolve at once (perfect answers), the player is moved to
// each objective, enemies before the goal fall. The chapter scripts and the runtime stay untouched — the skipper wraps
// the runtime instance's helpers and restores them when the phase is reached.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Aborted, type ChapterRuntime } from './runtime';
import { useStory } from './storyStore';
import { ground } from './flow';

export type Phase = 'play' | 'fight' | 'boss' | 'final' | 'end';
const ORDER: Phase[] = ['play', 'fight', 'boss', 'final', 'end'];
export const PHASE_NAMES: Record<Phase, string> = { play: 'Тергеу', fight: 'Шайқас', boss: 'Босс', final: 'MASK мехы', end: 'Соңы' };

export function installSkip(rt: ChapterRuntime, goal: Phase) {
  const r = rt as any, keep: Record<string, unknown> = {};
  const wrap = ['say', 'ask', 'reach', 'interact', 'interactAny', 'wait', 'startCombat'];
  for (const k of wrap) keep[k] = r[k];
  let active = true, steps = 0;
  if (goal === 'end') r.autoEnding = true; // the evidence pickup after the arrest takes itself (flow.ts)
  const label = () => useStory.getState().set({ loading: { label: `Демо: «${PHASE_NAMES[goal]}» кезеңіне өтуде…`, f: Math.min(0.95, steps / 40) } });
  const at = (p: Phase) => ORDER.indexOf(p) >= ORDER.indexOf(goal);
  const stop = () => {
    if (!active) return; active = false;
    for (const k of wrap) r[k] = keep[k];
    off(); useStory.getState().set({ loading: null, dialog: null }); rt.freeze(false);
    // fights start from the chapter's safe point, facing the objective (not wherever the last skip step left us)
    if (goal !== 'play' && goal !== 'end') {
      const sp = rt.safePoint; rt.sb.player.motor.teleport(new Vector3(sp.x, ground(rt, sp.x, sp.z) + 0.3, sp.z));
      const boss = rt.combat?.drones.find(x => !x.dead && ((x as any).boss || x.name?.startsWith('MASK')));
      const t = boss?.root.position ?? (r.target as Vector3 | null) ?? foeCentre();
      if (t) { const yaw = Math.atan2(t.x - sp.x, t.z - sp.z); rt.sb.player.yaw = yaw; rt.sb.rig.yaw = yaw; rt.sb.rig.pitch = 0.12; }
    }
  };
  const foeCentre = () => { const e = rt.combat?.drones.find(x => !x.dead); return e ? e.root.position : null; };
  const reached = (p: Phase) => { if (active && at(p)) stop(); };
  const tp = (x: number, z: number) => { rt.sb.player.motor.teleport(new Vector3(x, ground(rt, x, z) + 0.3, z)); };
  const guard = () => { if (r.aborted) throw new Aborted(); };

  // the ending starts the moment its objective is set (arrest / pickup): stop jumping right there, without waiting for
  // the next frame — at a low frame rate the instant say/wait below used to run the whole unmasking and flashback away
  const ending = () => { if (r.objectiveKey === 'pickup' || r.objectiveKey === 'arrest') reached('end'); return !active; };
  r.say = async (...a: unknown[]) => { guard(); if (ending()) return (r.say as (...x: unknown[]) => Promise<void>)(...a); steps++; label(); };
  // the ending is never skipped: the evidence pickup, life-skill card, certificate and results always stop the jump
  const ENDING = ['card', 'results', 'certificate'];
  r.ask = async (kind: string, data: unknown) => {
    guard(); if (ENDING.includes(kind)) { reached('end'); return (r.ask as (k: string, d: unknown) => Promise<unknown>)(kind, data); }
    steps++; label(); if (kind === 'practice') queueMicrotask(() => reached('play')); return 0;
  };
  r.reach = async (x: number, z: number) => { guard(); tp(x, z); steps++; };
  r.interact = async (x: number, z: number, prompt: string, radius?: number) => {
    guard(); tp(x, z);
    if (r.objectiveKey === 'pickup' || /дәлелді алу|журналын алу/i.test(prompt)) { reached('end'); return (r.interact as (...a: unknown[]) => Promise<void>)(x, z, prompt, radius); }
    steps++;
  };
  r.interactAny = async (pts: { x: number; z: number }[], _p: string, skip: (i: number) => boolean) => { guard(); const i = pts.findIndex((_, k) => !skip(k)); if (i >= 0) tp(pts[i].x, pts[i].z); return Math.max(0, i); };
  r.wait = async (...a: unknown[]) => { guard(); if (ending()) return (r.wait as (...x: unknown[]) => Promise<void>)(...a); };
  r.startCombat = async (...a: unknown[]) => { await (keep.startCombat as (...x: unknown[]) => Promise<void>).apply(rt, a); reached('fight'); };
  label();

  // every frame: stand on the objective, drop the enemies in the way, watch for boss / ending phases
  const off = rt.onTick(() => {
    if (!active) return;
    const st = useStory.getState(), foes = rt.combat?.drones ?? [];
    // a boss counts the moment it is spawned (before the HUD shows it), so its helpers are not knocked out first
    if (foes.some(e => !e.dead && e.name?.startsWith('MASK'))) reached('final');
    else if (st.boss || foes.some(e => !e.dead && (e as any).boss)) reached('boss');
    if (!active) return;
    if (r.objectiveKey === 'pickup' || r.objectiveKey === 'arrest') { reached('end'); if (!active) return; }
    const t = r.target as Vector3 | null; if (t) { const f = rt.sb.player.motor.feet; if (Math.hypot(f.x - t.x, f.z - t.z) > 1.5) tp(t.x, t.z); }
    for (const e of foes) if (!e.dead && !e.invulnerable) e.damage(1e6, 1, e.center());
    if (st.dialog) useStory.getState().answer(); // lines started by helpers outside the runtime (rare)
  });
  rt.onDispose(stop);
  return { stop, reached };
}

// Demo autopilot (owner request A11 — «so the hero plays the quests by itself while I defend the project»).
// Plays the running chapter in real time at a pace an audience can follow: the opening film runs, every dialogue
// line waits for its voice, lessons / minigames stay on screen a few seconds and are then answered correctly, the hero
// walks the hint route to each objective, presses E at prompts, aims and shoots in fights, waits for dark laser beams.
// With `chain` it continues with the next chapter from the results screen. Demo accounts only; Esc or the HUD
// button stops it. (The automated test driver tools/tests/m3-chapter1-drive.js does the same headless and fast.)
import { useSyncExternalStore } from 'react';
import { active, laserState } from '../story/active';
import { useStory } from '../story/storyStore';
import { useGame } from './store';
import { speaking } from './voice';

const listeners = new Set<() => void>();
export const autopilot = { on: false, chain: false };
const emit = () => listeners.forEach(f => f());
/** React: is the autopilot running */
export const useAutopilot = () => useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f); }, () => autopilot.on);

// how long things stay on screen before the autopilot answers (seconds)
const HOLD: Record<string, number> = { lesson: 5, practice: 3.5, card: 5, certificate: 7, results: 5, board: 4, chat: 3.5 };
const HOLD_DEFAULT = 3.5;

let timer: ReturnType<typeof setInterval> | null = null, last = 0;
const st = { seen: '' as string, since: 0, route: null as { x: number; z: number }[] | null, routeFor: '', lastX: 0, lastZ: 0, stillT: 0, miss: 0, hitMark: 0 };

export function startAutopilot(chain = true) {
  if (useGame.getState().user?.mode !== 'demo') return;
  autopilot.on = true; autopilot.chain = chain; st.seen = ''; st.route = null; emit();
  last = performance.now(); timer ??= setInterval(tick, 50);
}
export function stopAutopilot() {
  autopilot.on = false; emit(); if (timer) { clearInterval(timer); timer = null; }
  const V = active.sb?.input.virtual; if (V) { V.moveX = 0; V.moveY = 0; V.sprint = false; V.fireHeld = false; }
}
addEventListener('keydown', e => { if (autopilot.on && e.code === 'Escape') stopAutopilot(); });

const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** something on screen that waits for the player: wait its hold time, then answer */
function held(key: string, secs: number) {
  const now = performance.now() / 1000;
  if (st.seen !== key) { st.seen = key; st.since = now; return false; }
  return now - st.since >= secs;
}

let lastErr = '';
/** the timer runs outside the render loop: a scene that is half torn down (chapter end, restart) must not throw 20×/s */
function tick() {
  try { step(); } catch (e) { const m = String((e as Error)?.message ?? e); if (m !== lastErr) { lastErr = m; console.warn('[autopilot]', e); } }
}
function step() {
  if (!autopilot.on) return;
  const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
  const g = useGame.getState(), s = useStory.getState(), sb = active.sb, rt = active.rt;
  if (g.user?.mode !== 'demo') { stopAutopilot(); return; }
  if (g.screen !== 'game') { if (g.screen === 'lobby' && !autopilot.chain) stopAutopilot(); return; }
  if (g.panel) return; // a panel opened by hand: wait
  if (s.film || s.loading) return; // films play on their own
  if (s.paused || s.overlay?.kind === 'pause') { s.set({ paused: false, overlay: null }); return; }
  // ---- dialogue: let the voice finish ----
  if (s.dialog) {
    if (held('d:' + s.dialog.text, 1.6) && !speaking()) { st.seen = ''; s.answer(); }
    return;
  }
  // ---- lessons, minigames, cards, results ----
  if (s.overlay) {
    const k = s.overlay.kind;
    if (!held('o:' + k + JSON.stringify(s.overlay.data ?? '').length, HOLD[k] ?? HOLD_DEFAULT)) return;
    st.seen = '';
    if (k === 'results') { const next = !!s.overlay.data?.next; s.answer(autopilot.chain && next ? 'next' : 'lobby'); if (!(autopilot.chain && next)) stopAutopilot(); return; }
    s.answer(['card', 'lesson', 'certificate'].includes(k) ? undefined : 0); // minigames answer with their mistakes: none
    return;
  }
  if (!sb || !rt) return;
  const V = sb.input.virtual, feet = sb.player.motor.feet;
  // ---- E prompts ----
  if (s.prompt) { V.moveY = 0; if (held('p:' + s.prompt, 0.7)) { st.seen = ''; sb.input.trigger('interact'); } return; }
  // ---- fights: face the nearest enemy that can be hurt and shoot; walk round cover ----
  const c = rt.combat, live = c ? c.drones.filter(e => !e.dead) : [];
  if (s.combat && c && (c.alive > 0 || live.some(e => (e as { kind?: string }).kind === 'support'))) {
    const hit = live.filter(e => !e.invulnerable).sort((a, b) => a.center().subtract(feet).length() - b.center().subtract(feet).length())[0];
    V.moveX = 0;
    if (!hit) { V.moveY = 0; V.fireHeld = false; if (Math.random() < 0.05) sb.input.trigger('jump'); return; }
    const aim = hit.spheres().reduce((b, q) => ((q.mul ?? 1) > (b.mul ?? 1) ? q : b)).c, eye = feet.add(aim.subtract(aim).add({ x: 0, y: 1.4, z: 0 } as never));
    const cam = sb.rig.camera.position, to = aim.subtract(cam);
    if (!c.sight(eye, aim) || st.miss > 40) {
      V.fireHeld = false; st.miss = Math.max(0, st.miss - 1);
      const path = rt.grid.route(feet, hit.root.position) ?? [], nx = path[Math.min(2, path.length - 1)] ?? hit.root.position;
      sb.rig.yaw += angleTo(sb.rig.yaw, Math.atan2(nx.x - feet.x, nx.z - feet.z)) * Math.min(1, dt * 8); V.moveY = 1; V.sprint = false;
      return;
    }
    V.moveY = 0;
    sb.rig.yaw += angleTo(sb.rig.yaw, Math.atan2(to.x, to.z)) * Math.min(1, dt * 10);
    sb.rig.pitch += (-Math.atan2(to.y, Math.hypot(to.x, to.z)) - sb.rig.pitch) * Math.min(1, dt * 10);
    V.fireHeld = true;
    st.miss = s.hitMark !== st.hitMark ? 0 : st.miss + 1; st.hitMark = s.hitMark;
    return;
  }
  V.fireHeld = false;
  // ---- walk the hint route to the objective ----
  const tgt = s.target;
  if (!tgt) { V.moveY = 0; V.sprint = false; return; }
  const key = `${tgt.x},${tgt.z}`;
  if (st.routeFor !== key || !st.route || !st.route.length) { st.route = (rt.grid.route(feet, { x: tgt.x, y: 0, z: tgt.z } as never) ?? []).map(p => ({ x: p.x, z: p.z })); st.routeFor = key; }
  const route = st.route; if (!route.length) { V.moveY = 0; return; }
  while (route.length > 1 && Math.hypot(route[0].x - feet.x, route[0].z - feet.z) < 1.2) route.shift();
  // chapter 10 laser fences: stop before a live beam, cross right after it goes dark
  const L = laserState.now;
  if (L) { const f = L.beams.find(b => feet.z > b.z && feet.z - b.z < 3.2); if (f) { const ph = (L.t() + f.phase) % 2.6; if (!(ph >= 1.4 && ph < 1.75)) { V.moveY = 0; return; } } }
  const wp = route[0], dx = wp.x - feet.x, dz = wp.z - feet.z;
  sb.rig.yaw += angleTo(sb.rig.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); sb.rig.pitch += (0.18 - sb.rig.pitch) * Math.min(1, dt * 3);
  V.moveX = 0; V.moveY = 1; V.sprint = Math.hypot(tgt.x - feet.x, tgt.z - feet.z) > 6;
  // stuck: jump, then hop to the next route point (an audience should never watch a hero walking into a wall)
  const moved = Math.hypot(feet.x - st.lastX, feet.z - st.lastZ); st.lastX = feet.x; st.lastZ = feet.z;
  st.stillT = moved < 0.02 ? st.stillT + dt : 0;
  if (st.stillT > 1.5 && st.stillT - dt <= 1.5) sb.input.trigger('jump');
  if (st.stillT > 4) { st.stillT = 0; const p = route[Math.min(1, route.length - 1)]; sb.player.motor.teleport(feet.add({ x: p.x - feet.x, y: 0.4, z: p.z - feet.z } as never)); st.route = null; }
}

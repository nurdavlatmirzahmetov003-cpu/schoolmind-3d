// Shared chapter flow (M6): the pieces every chapter uses — intro camera, lesson + practice, walking to a place, story
// NPCs, the evidence pickup (the real 3D evidence model), the life-skill card and the star rating.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { content } from '../app/content';
import type { ChapterRuntime } from './runtime';
import { Pickup, sparks } from './fx';
import { useStory, type Line, type Objective } from './storyStore';
import type { SpawnKind, BossKind } from './combat';
import { Support } from './enemies';
import { Parasite } from './parasite';

export type Tier = 1 | 2 | 3;
export interface ChapterResult { stars: number; mistakes: number; hints: number; downs: number; seconds: number; again: boolean }
export type Place = { x: number; z: number; label: string };
/** the common JSON shape of content/chapters/chN.json (chapter-specific game data lives next to it) */
export interface ChapterData {
  id: number; title: string; storyHour?: number; topic: string; codex: string; evidence: string; evidenceModel?: string;
  places: Record<string, any>; intro: Line[]; lesson: Record<string, unknown[]>; practice: Record<string, unknown[]>;
  lines: Record<string, Line | Line[]>; objectives: Record<string, Omit<Objective, 'key'>>; hints: Record<string, string>;
  [k: string]: any;
}

export const ground = (rt: ChapterRuntime, x: number, z: number) => { const c = rt.grid.nearest(x, z); return c ? rt.grid.center(c[0], c[1]).y : 0; };

/** slow orbit around the player while the intro dialogue plays (optionally with the city blackout) */
export function introCamera(rt: ChapterRuntime, blackout = false) {
  let t = 0; const feet = rt.sb.player.motor.feet.clone();
  rt.sb.rig.override = { pos: new Vector3(), target: new Vector3(), fov: 0.75 };
  const off = rt.onTick(dt => {
    if (!rt.sb.rig.override) { off(); return; } t += dt; const a = 0.6 + t * 0.06;
    rt.sb.rig.override.pos.set(feet.x + Math.sin(a) * 5.5, 2.2 + Math.sin(t * 0.3) * 0.2, feet.z + Math.cos(a) * 5.5 - 1.5);
    rt.sb.rig.override.target.set(feet.x, 1.25, feet.z - 1);
    if (blackout) rt.district.setBlackout(Math.min(1, t / 6));
  });
}
/** a fixed cinematic shot (camera at `from` looking at `to`) for the length of some dialogue */
export async function shot(rt: ChapterRuntime, from: Vector3, to: Vector3, lines: Line | Line[], fov = 0.8) {
  rt.sb.rig.override = { pos: from.clone(), target: to.clone(), fov };
  try { await rt.say(lines); } finally { rt.sb.rig.override = null; }
}

export function line(d: ChapterData, key: string): Line | Line[] { const l = d.lines[key]; if (!l) throw new Error(`line ${key} missing`); return l; }
export function obj(d: ChapterData, key: string) { return { key, ...d.objectives[key] }; }

export async function intro(rt: ChapterRuntime, d: ChapterData, steps: number) {
  useStory.getState().set({ chapterTitle: `${d.id}-бөлім · ${d.title}`, tier: rt.tier, step: [0, steps] });
  introCamera(rt);
  await rt.say(d.intro);
  rt.sb.rig.override = null;
}
export async function lesson(rt: ChapterRuntime, d: ChapterData, after = 'afterLesson') {
  const T = String(rt.tier);
  rt.setObjective('lesson', obj(d, 'lesson'));
  await rt.ask('lesson', { slides: d.lesson[T], tier: rt.tier });
  rt.stats.mistakes += await rt.ask<number>('practice', { items: d.practice[T], tier: rt.tier });
  if (d.lines[after]) await rt.say(line(d, after));
}
/** objective + beacon + wait until the player arrives */
export async function goTo(rt: ChapterRuntime, d: ChapterData, key: string, place: Place, radius = 3) {
  rt.setObjective(key, obj(d, key), place, d.hints[key]);
  await rt.reach(place.x, place.z, radius);
}
/** a minigame that answers with its mistakes */
export async function game(rt: ChapterRuntime, d: ChapterData, key: string, kind: Parameters<ChapterRuntime['ask']>[0], data: unknown) {
  rt.setObjective(key, obj(d, key));
  const m = await rt.ask<number>(kind, data); rt.stats.mistakes += m ?? 0; return m ?? 0;
}

/** story NPC standing at a spot, idling and turning to the player when close */
export async function npc(rt: ChapterRuntime, id: string, x: number, z: number, faceYaw = 0) {
  const { Npc } = await import('../actors/npc');
  const n = await Npc.load(id, rt.sb.world.scene, rt.sb.world.shadows);
  n.root.position.set(x, ground(rt, x, z), z); n.face(n.root.position.add(new Vector3(Math.sin(faceYaw), 0, Math.cos(faceYaw))));
  rt.onDispose(() => n.dispose());
  rt.onTick(dt => { if (n.scripted) return; const p = rt.sb.player.motor.feet; if (Vector3.Distance(p, n.root.position) < 6) n.face(p); n.update(dt, 0); }); // a cutscene drives it itself
  return n;
}

/** the evidence: its real 3D model floating in a glowing pickup; resolves when the player takes it */
export async function evidence(rt: ChapterRuntime, d: ChapterData, place: Place, key = 'pickup', prompt = 'E — дәлелді алу') {
  const scene = rt.sb.world.scene, pos = new Vector3(place.x, ground(rt, place.x, place.z), place.z);
  const p = new Pickup(scene, pos, '#f472b6', !!d.evidenceModel);
  let model: TransformNode | null = null;
  if (d.evidenceModel) {
    const c = await LoadAssetContainerAsync(`models-opt/item-${d.evidenceModel}.glb`, scene); c.addAllToScene();
    model = c.meshes[0] as unknown as TransformNode; const { min, max } = c.meshes[0].getHierarchyBoundingVectors(true); const L = Math.max(max.x - min.x, max.y - min.y, max.z - min.z) || 0.1;
    model.scaling.scaleInPlace(0.42 / L); model.parent = p.spinner; model.position.set(0, 0, 0); for (const m of c.meshes) m.isPickable = false;
  }
  const off = rt.onTick(dt => p.update(dt));
  rt.setObjective(key, obj(d, key), place, d.hints[key]);
  // demo «Финалды көру»: nobody has to find the pickup — it is taken by itself and the ending (court, cell) goes on
  if ((rt as unknown as { autoEnding?: boolean }).autoEnding) await new Promise(done => setTimeout(done, 1600));
  else await rt.interact(place.x, place.z, prompt);
  off(); sparks(scene, pos.add(new Vector3(0, 0.9, 0)), '#f472b6', 60, 4); p.dispose();
  rt.beacon?.dispose(); rt.beacon = null;
}

export async function finish(rt: ChapterRuntime, d: ChapterData): Promise<ChapterResult> {
  const codex = content.codex.find(c => c.id === d.codex)!;
  await rt.ask('card', { title: codex.title, steps: codex.steps, evidence: d.evidence });
  const seconds = (performance.now() - rt.stats.startedAt) / 1000;
  const stars = 1 + (rt.stats.mistakes <= 1 ? 1 : 0) + (rt.tier === 3 ? (rt.stats.downs === 0 ? 1 : 0) : (rt.stats.hints <= 2 ? 1 : 0));
  return { stars, mistakes: rt.stats.mistakes, hints: rt.stats.hints, downs: rt.stats.downs, seconds, again: false };
}

/** tier-3 fight: enemies in waves at the given points (drones unless `kinds` says otherwise); resolves when every wave is down */
export async function waves(rt: ChapterRuntime, d: ChapterData, key: string, sets: { x: number; z: number }[][], target: Place, waveLine?: string, kinds?: SpawnKind[][]) {
  for (let w = 0; w < sets.length; w++) {
    const pts = sets[w].map(p => new Vector3(p.x, 0, p.z)), kind = kinds?.[w] ?? 'fisher';
    if (!rt.combat) await rt.startCombat(pts, kind);
    else { useStory.getState().set({ combat: true }); await rt.combat.spawn(pts, kind); useStory.getState().set({ dronesLeft: rt.combat!.alive }); }
    rt.setObjective(key, { key, ...d.objectives[key], title: `${d.objectives[key].title}${sets.length > 1 ? ` · ${w + 1}/${sets.length}-толқын` : ''}` }, target, d.hints[key]);
    await rt.until(() => !!rt.combat && rt.combat.alive === 0);
    if (w < sets.length - 1 && waveLine) await rt.say(line(d, waveLine));
  }
  rt.endCombat();
}

/** M7: one of MASK's boss helpers at `at`; resolves when it and everything it called are down */
export async function bossFight(rt: ChapterRuntime, d: ChapterData, key: string, kind: BossKind, at: Place, intro?: string, down?: string) {
  if (intro) await rt.say(line(d, intro));
  await rt.startCombat([]);
  const boss = await rt.combat!.spawnBoss(kind, new Vector3(at.x, 0, at.z));
  useStory.getState().set({ dronesLeft: rt.combat!.alive });
  rt.setObjective(key, obj(d, key), at, d.hints[key]);
  await rt.until(() => !!boss.dead);
  await rt.until(() => !rt.combat || rt.combat.alive === 0);
  rt.endCombat();
  if (down) await rt.say(line(d, down));
}

/** M7: MASK's parasite module clamped near the top of captured tower `i` (pulses red until it is brought down) */
export function mountParasite(rt: ChapterRuntime, i: number) {
  const root = rt.district.towers.roots[i]; const { min, max } = root.getHierarchyBoundingVectors(true);
  const c = min.add(max).scale(0.5), gy = ground(rt, c.x, c.z);
  const p = new Parasite(rt.sb.world.scene, new Vector3(c.x, min.y + (max.y - min.y) * 0.72, c.z), gy, Math.max(2.2, Math.min(4, (max.x - min.x) * 0.32)));
  const off = rt.onTick(dt => p.update(dt)); rt.onDispose(() => { off(); p.dispose(); });
  return p;
}

/** M7: shoot down the three supports that feed the parasite module, then watch it break loose and crash */
/** fix B4: a support placed right against a wall could not be hit from the side the player comes from (ch3 / ch7 tier 3).
 *  Push the spot away from nearby walls (at the core's height) into the open, staying on walkable cells */
function openSpot(rt: ChapterRuntime, x: number, z: number) {
  const c = rt.combat!, g = rt.grid; let p = new Vector3(x, 1.6, z);
  const dirs = Array.from({ length: 8 }, (_, k) => new Vector3(Math.sin(k * Math.PI / 4), 0, Math.cos(k * Math.PI / 4)));
  for (let step = 0; step < 4; step++) {
    const blocked = dirs.filter(d => !c.sight(p, p.add(d.scale(2.4))));
    if (!blocked.length) break;
    const push = blocked.reduce((a, d) => a.subtract(d), Vector3.Zero()); push.y = 0;
    if (push.lengthSquared() < 1e-3) break;
    const next = p.add(push.normalize().scale(0.7)), [i, j] = g.toCell(next.x, next.z);
    if (!g.walk[j * g.w + i]) break;
    p = next;
  }
  return new Vector3(p.x, 0, p.z);
}
export async function towerTakedown(rt: ChapterRuntime, d: ChapterData, key: string, p: Parasite, pts: { x: number; z: number }[], intro?: string, after?: string, fall?: (shake: (k: number) => void) => Promise<void>) {
  if (intro) await rt.say(line(d, intro));
  await rt.startCombat([]);
  const c = rt.combat!, sup = pts.map(q => new Support(c, openSpot(rt, q.x, q.z), p.anchor)); sup.forEach(s => c.add(s));
  const count = () => useStory.getState().set({ counter: { label: 'Тіректер құлады', n: sup.filter(s => s.dead).length, total: sup.length } }); count();
  let shown = -1;
  const off = rt.onTick(() => { const n = sup.filter(s => s.dead).length; if (n !== shown) { shown = n; count(); const left = sup.find(s => !s.dead); if (left) rt.setObjective(key, obj(d, key), { x: left.root.position.x, z: left.root.position.z, label: 'MASK тірегі' }, d.hints[key]); } });
  await rt.until(() => sup.every(s => s.dead));
  off(); useStory.getState().set({ counter: null }); rt.endCombat();
  // cinematic: the camera watches the module fall all the way down, then PIXEL speaks
  // from just behind the hero on the open plaza (never inside a building), looking up the tower
  const a = p.root.position.clone(), gy = ground(rt, a.x, a.z), feet = rt.sb.player.motor.feet, away = feet.subtract(a); away.y = 0; away.normalize();
  rt.sb.rig.override = { pos: feet.add(away.scale(2.5)).add(new Vector3(0, 2.4, 0)), target: new Vector3(a.x, gy + (a.y - gy) * 0.45, a.z), fov: 1.05 };
  try {
    const shake = (k: number) => { rt.sb.rig.shake = Math.max(rt.sb.rig.shake, k); };
    await (fall ? fall(shake) : p.collapse(shake));
    await rt.say(line(d, after ?? 'collapse'));
  } finally { rt.sb.rig.override = null; }
}

export const codexOf = (id: string) => content.codex.find(c => c.id === id);

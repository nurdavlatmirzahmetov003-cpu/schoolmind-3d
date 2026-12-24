// Chapter 1 «Сөнген қала»: the same story for all three tiers, with tier-specific lesson, practice and investigation.
// Texts live in /content/chapters/ch1.json; this file only decides the order of things.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch1 from '@content/chapters/ch1.json';
import { content } from '../app/content';
import type { ChapterRuntime } from './runtime';
import { Pickup, ScanPoint, sparks } from './fx';
import { useStory, type Line } from './storyStore';

type Tier = 1 | 2 | 3;
export interface ChapterResult { stars: number; mistakes: number; hints: number; downs: number; seconds: number; again: boolean }

/** slow camera move around the garage while the intro plays; city lights go out */
function introCamera(rt: ChapterRuntime) {
  let t = 0; const feet = rt.sb.player.motor.feet.clone();
  const tick = (dt: number) => {
    if (!rt.sb.rig.override) return; t += dt;
    const a = 0.6 + t * 0.06;
    rt.sb.rig.override.pos.set(feet.x + Math.sin(a) * 5.5, 2.2 + Math.sin(t * 0.3) * 0.2, feet.z + Math.cos(a) * 5.5 - 1.5);
    rt.sb.rig.override.target.set(feet.x, 1.25, feet.z - 1);
    rt.district.setBlackout(Math.min(1, t / 6));
  };
  rt.sb.rig.override = { pos: new Vector3(), target: new Vector3(), fov: 0.75 };
  rt.onTick(tick);
}

export async function chapter1(rt: ChapterRuntime): Promise<ChapterResult> {
  const tier = rt.tier as Tier, T = String(tier) as '1' | '2' | '3', P = ch1.places, O = ch1.objectives, L = ch1.lines as Record<string, Line>;
  useStory.getState().set({ chapterTitle: `1-бөлім · ${ch1.title}`, tier, step: [0, tier === 3 ? 6 : 6] });

  // ---- cutscene ----
  introCamera(rt);
  await rt.say(ch1.intro as Line[]);
  rt.sb.rig.override = null;

  // ---- lesson + practice ----
  rt.setObjective('lesson', { key: 'lesson', ...O.lesson });
  await rt.ask('lesson', { slides: ch1.lesson[T], tier });
  rt.stats.mistakes += await rt.ask<number>('practice', { items: ch1.practice[T], tier });
  await rt.say(L.afterLesson);

  // ---- leave the garage ----
  rt.setObjective('exit', { key: 'exit', ...O.exit }, P.exit, ch1.hints.exit);
  await rt.reach(P.exit.x, P.exit.z, 3);

  // ---- the SMS ----
  await rt.say(L.smsArrives);
  rt.setObjective('sms', { key: 'sms', ...O.sms });
  rt.stats.mistakes += await rt.ask<number>('sms', { sms: ch1.sms, tier });
  await rt.say(L.smsDone);

  // ---- to the crossing ----
  rt.setObjective('crossing', { key: 'crossing', ...O.crossing }, P.crossing, ch1.hints.crossing);
  await rt.reach(P.crossing.x, P.crossing.z, 4.5);
  rt.safePoint.copyFrom(new Vector3(P.crossing.x, 0.05, P.crossing.z + 3));
  const scene = rt.sb.world.scene, ground = (x: number, z: number) => { const c = rt.grid.nearest(x, z); return c ? rt.grid.center(c[0], c[1]).y : 0; };
  let pickup: Pickup | null = null; const bracelet = P.bracelet;
  const tickPickup = (dt: number) => pickup?.update(dt); rt.onTick(tickPickup);

  if (tier === 1) {
    pickup = new Pickup(scene, new Vector3(bracelet.x, ground(bracelet.x, bracelet.z), bracelet.z));
    await rt.say(L.atCrossing1);
    rt.setObjective('bracelet1', { key: 'bracelet1', ...O.bracelet1 }, bracelet, ch1.hints.bracelet1);
    await rt.interact(bracelet.x, bracelet.z, 'E — білезікті алу');
  } else if (tier === 2) {
    await rt.say(L.atCrossing2);
    const pts = P.scan.map(s => new ScanPoint(scene, new Vector3(s.x, ground(s.x, s.z), s.z)));
    rt.onTick(dt => pts.forEach(p => p.update(dt)));
    rt.setObjective('scan2', { key: 'scan2', ...O.scan2 }, P.scan[0], ch1.hints.scan2);
    const right = P.scan.length - 1; // the farthest point holds the signal
    for (;;) {
      const i = await rt.interactAny(P.scan, 'E — сканерлеу', k => pts[k].done);
      pts[i].check(); sparks(scene, pts[i].root.position.add(new Vector3(0, 0.3, 0)), '#22d3ee', 30, 2);
      if (i === right) break;
      await rt.say(L.scanEmpty);
      const next = P.scan.findIndex((_, k) => !pts[k].done);
      rt.setObjective('scan2', { key: 'scan2', ...O.scan2 }, P.scan[next], ch1.hints.scan2);
    }
    const s = P.scan[right];
    pickup = new Pickup(scene, new Vector3(s.x, ground(s.x, s.z), s.z));
    rt.setObjective('pickup', { key: 'pickup', ...O.pickup }, s, ch1.hints.pickup);
    await rt.interact(s.x, s.z, 'E — білезікті алу');
    pts.forEach(p => p.dispose());
  } else {
    pickup = new Pickup(scene, new Vector3(bracelet.x, ground(bracelet.x, bracelet.z), bracelet.z));
    await rt.startCombat(P.drones.map(d => new Vector3(d.x, 0, d.z)));
    await rt.say(L.atCrossing3);
    rt.setObjective('drones3', { key: 'drones3', ...O.drones3 }, bracelet, ch1.hints.drones3);
    await rt.until(() => !!rt.combat && rt.combat.alive === 0);
    rt.endCombat();
    await rt.say(L.dronesDown);
    rt.setObjective('pickup', { key: 'pickup', ...O.pickup }, bracelet, ch1.hints.pickup);
    await rt.interact(bracelet.x, bracelet.z, 'E — білезікті алу');
  }

  // ---- evidence ----
  if (pickup) { sparks(scene, pickup.root.position.add(new Vector3(0, 0.9, 0)), '#f472b6', 60, 4); pickup.dispose(); pickup = null; }
  rt.beacon?.dispose(); rt.beacon = null;
  rt.district.setBlackout(0.6);
  await rt.say(L.found);
  // Captain Arman of the cyber police walks up from the avenue, thanks the detective and gives the life rule
  await rt.say((L as any).armanArrives);
  const { Npc } = await import('../actors/npc');
  const arman = await Npc.load('arman', scene, rt.sb.world.shadows);
  rt.onDispose(() => arman.dispose());
  {
    // he comes along the street: a navigation-grid route from ~10 m down the avenue to just in front of the player
    const me = rt.sb.player.motor.feet.clone(), fwd = new Vector3(Math.sin(rt.sb.player.yaw), 0, Math.cos(rt.sb.player.yaw));
    const to = me.add(fwd.scale(1.7)); const startCell = rt.grid.nearest(me.x + 10, me.z + 0.5);
    const start = startCell ? rt.grid.center(startCell[0], startCell[1]) : me.add(new Vector3(10, 0, 0));
    const path = rt.grid.route(start, to); if (!path.length) path.push(start.clone(), to.clone());
    arman.root.position.copyFrom(path[0]); arman.face(path[1] ?? to);
    let seg = 0, k = 0;
    rt.freeze(true);
    const untick = rt.onTick(dt => {
      if (k < 1) {
        let step = dt * 1.4;
        while (step > 0 && seg < path.length - 1) {
          const a = path[seg], b = path[seg + 1], len = Vector3.Distance(a, b) || 0.01, rest = Vector3.Distance(arman.root.position, b);
          if (step >= rest) { arman.root.position.copyFrom(b); step -= rest; seg++; if (path[seg + 1]) arman.face(path[seg + 1]); }
          else { arman.root.position.addInPlace(b.subtract(arman.root.position).normalize().scale(step)); step = 0; void len; }
        }
        arman.root.position.y = ground(arman.root.position.x, arman.root.position.z);
        if (seg >= path.length - 1) k = 1;
      } else arman.face(rt.sb.player.motor.feet);
      arman.update(dt, k < 1 ? 1.4 : 0);
    });
    await rt.until(() => k >= 1);
    arman.gesture('bow'); await rt.say((L as any).arman1);
    arman.gesture('respond'); await rt.say((L as any).arman2);
    arman.gesture('guide'); await rt.say((L as any).arman3);
    rt.freeze(false);
    void untick; // keeps animating (idle, facing the player) until the chapter ends
  }
  const codex = content.codex.find(c => c.id === ch1.codex)!;
  await rt.ask('card', { title: codex.title, steps: codex.steps, evidence: ch1.evidence });

  const seconds = (performance.now() - rt.stats.startedAt) / 1000;
  const stars = 1 + (rt.stats.mistakes <= 1 ? 1 : 0) + (tier === 3 ? (rt.stats.downs === 0 ? 1 : 0) : (rt.stats.hints <= 2 ? 1 : 0));
  return { stars, mistakes: rt.stats.mistakes, hints: rt.stats.hints, downs: rt.stats.downs, seconds, again: false };
}

export const CH1 = ch1;

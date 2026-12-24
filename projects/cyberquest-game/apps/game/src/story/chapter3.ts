// Chapter 3 «Құлып пен кілт» (strong passwords): the Digital centre on the avenue's east side. Tier 1 builds a
// pass-phrase «castle» from word bricks and locks three doors; tier 2 audits six employees' desks (stickers), beats the
// cracking clock with a new master pass-phrase and sets up a password manager in the right order; tier 3 sneaks past
// three security cameras to MASK's Key tower, fights the «Brute-force» robots and hacks the core (tower 2 turns cyan).
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch3 from '@content/chapters/ch3.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { useStory } from './storyStore';
import { kiosk, SecurityCamera } from './props';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, line, obj, shot, ground, type ChapterData, type ChapterResult, mountParasite, towerTakedown } from './flow';

export const CH3 = ch3 as unknown as ChapterData;
type Pt = { x: number; z: number; label?: string };

/** kiosks stand 0.9 m behind their interaction point, screen towards the avenue (−Z) */
export async function kiosks(rt: ChapterRuntime, pts: Pt[], title: (i: number) => string, sub: (i: number) => string) {
  const ks = await Promise.all(pts.map((p, i) => kiosk(rt.sb.world.scene, p.x, ground(rt, p.x, p.z), p.z + 0.9, Math.PI, title(i), sub(i))));
  rt.onDispose(() => ks.forEach(k => k.dispose()));
  return ks;
}
/** visit every point (any order), opening one practice item at each; resolves when all are done */
export async function visitAll(rt: ChapterRuntime, d: ChapterData, key: string, pts: Pt[], prompt: string, items: unknown[][], tag: string) {
  const done = pts.map(() => false);
  useStory.getState().set({ counter: { label: d.objectives[key].title, n: 0, total: pts.length } });
  for (let n = 0; n < pts.length; n++) {
    const next = pts.find((_, k) => !done[k])!;
    rt.setObjective(key, obj(d, key), { x: next.x, z: next.z, label: next.label ?? '' }, d.hints[key]);
    const i = await rt.interactAny(pts, prompt, k => done[k]); done[i] = true;
    rt.stats.mistakes += await rt.ask<number>('practice', { items: items[i], tier: rt.tier, tag: `${tag}${pts[i].label ? ` · ${pts[i].label}` : ''}` }) ?? 0;
    sparks(rt.sb.world.scene, new Vector3(pts[i].x, 1.2, pts[i].z + 0.6), '#22d3ee', 24, 2);
    useStory.getState().set({ counter: { label: d.objectives[key].title, n: n + 1, total: pts.length } });
  }
  useStory.getState().set({ counter: null });
}

export async function chapter3(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH3, P = d.places, tier = rt.tier, scene = rt.sb.world.scene;
  await intro(rt, d, tier === 1 ? 6 : tier === 2 ? 7 : 8);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'center', P.center, 3.5);
  const asel = await npc(rt, 'rp-claudia', P.asel.x, P.asel.z, Math.PI);
  asel.gesture('respond'); await rt.say(line(d, 'asel'));

  if (tier === 1) {
    await kiosks(rt, [P.builder], () => 'БАСТЫ ТЕРМИНАЛ', () => 'Құлып: ӘЛСІЗ');
    await rt.say(line(d, 'builderIntro'));
    rt.setObjective('builder', obj(d, 'builder'), P.builder);
    await rt.interact(P.builder.x, P.builder.z, 'E — басты терминал');
    await game(rt, d, 'builder', 'password', d.builder);
    await kiosks(rt, P.doors, i => `${i + 1}-ЕСІК`, () => 'Жаңа құлып керек');
    await rt.say(line(d, 'doorsIntro'));
    await visitAll(rt, d, 'doors', P.doors, 'E — құлып орнату', d.doors, 'Жаңа құлып');
  } else if (tier === 2) {
    await kiosks(rt, P.kiosks, i => (P.kiosks[i] as Pt).label!.split(' ')[0].toUpperCase(), () => 'Құпиясөз: ****');
    await rt.say(line(d, 'auditIntro'));
    await visitAll(rt, d, 'audit', P.kiosks, 'E — үстелді тексеру', d.audit.map((x: unknown) => [x]), 'Стикердегі құпиясөз');
    await rt.say(line(d, 'crackIntro'));
    await game(rt, d, 'crack', 'password', d.crack);
    asel.gesture('call'); await rt.say(line(d, 'managerIntro'));
    await game(rt, d, 'manager', 'order', d.manager);
  } else {
    const parasite = mountParasite(rt, 1); // MASK's red module on the Key tower
    await rt.say(line(d, 'toTower'));
    await goTo(rt, d, 'tower', P.tower, 4);
    rt.safePoint.copyFrom(new Vector3(P.tower.x, 0.05, P.tower.z - 2));
    const cams = await Promise.all((P.cameras as { x: number; z: number; yaw: number }[]).map(async c => { const k = new SecurityCamera(scene, c.x, c.z, c.yaw); await k.load(ground(rt, c.x, c.z)); return k; }));
    rt.onDispose(() => cams.forEach(c => c.dispose()));
    await rt.say(line(d, 'stealthIntro'));
    let cool = 0, busy = false;
    const off = rt.onTick(dt => {
      cams.forEach(c => c.update(dt)); cool -= dt;
      if (cool > 0 || busy) return;
      const seer = cams.find(c => c.sees(rt.sb.player.motor.feet));
      if (!seer) return;
      cool = 9; busy = true; rt.stats.mistakes++; seer.alarm(true);
      const f = rt.sb.player.motor.feet, pts = [new Vector3(f.x + 6, 0, f.z + 4), new Vector3(f.x - 5, 0, f.z + 6)];
      void (async () => {
        try {
          if (!rt.combat) await rt.startCombat(pts, 'guard'); else { await rt.combat.spawn(pts, 'guard'); useStory.getState().set({ combat: true, dronesLeft: rt.combat.alive }); }
          await rt.say(line(d, 'spotted'));
        } catch { /* chapter ended */ }
        seer.alarm(false); busy = false;
      })();
    });
    useStory.getState().set({ counter: { label: 'Камералар сөнді', n: 0, total: cams.length } });
    for (let n = 0; n < cams.length; n++) {
      const left = cams.findIndex(c => !c.disabled);
      rt.setObjective('cameras', obj(d, 'cameras'), { x: cams[left].x, z: cams[left].z, label: `${left + 1}-камера` }, d.hints.cameras);
      const i = await rt.interactAny(cams.map(c => ({ x: c.x, z: c.z })), 'E — камераны сөндіру (SHADOW)', k => cams[k].disabled);
      cams[i].disable(); sparks(scene, new Vector3(cams[i].x, 3, cams[i].z), '#a78bfa', 40, 3);
      useStory.getState().set({ counter: { label: 'Камералар сөнді', n: n + 1, total: cams.length } });
    }
    off(); useStory.getState().set({ counter: null });
    await rt.say(line(d, 'camerasOff'));
    // «Брутфорс» heavy robots with hacked guards (scenario: destroy the Brute-force robots)
    await waves(rt, d, 'drones', P.waves, P.terminal, 'wave', [['guard', 'brute', 'guard'], ['brute', 'guard', 'brute']]);
    await rt.say(line(d, 'hackIntro'));
    rt.setObjective('hack', obj(d, 'hack'), P.terminal, d.hints.hack);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — мұнара терминалы', 2.6);
    await game(rt, d, 'hack', 'hack', d.hack);
    await towerTakedown(rt, d, 'supports', parasite, P.supports, 'supportsIntro', 'collapse');
    rt.district.towers.setState(1, 'restored');
    sparks(scene, new Vector3(70.5, 34, 37.5), '#22d3ee', 120, 9);
    await shot(rt, new Vector3(52, 4, 28), new Vector3(70.5, 22, 37.5), line(d, 'restored'), 0.9);
    await evidence(rt, d, P.evidenceTower);
  }
  if (tier !== 3) await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (сервер шкафы)');
  await rt.say(line(d, 'found'));
  await rt.say(tier === 3 ? [{ who: 'Әсел апай (телефонмен)', text: (d.lines.thanks as { text: string }[])[0].text }, (d.lines.thanks as never[])[1]] : line(d, 'thanks'));
  return finish(rt, d);
}

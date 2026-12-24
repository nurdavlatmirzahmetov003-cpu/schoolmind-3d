// Chapter 9 «Жалған дос» (cyberbullying, online strangers, bot networks): the school yard on the north-west plaza,
// student Әлішер and teacher Гүлмира апай. Tier 1 sorts the messages on Әлішер's phone (fine / tell an adult), comforts
// him and walks him to the teacher; tier 2 proves «Арман_14» is a bot (profile), puts the four steps in order and
// supports Дана; tier 3 proves the bot, sneaks past MASK's sweeping cameras to the school relay, hacks the bot server
// and holds off the drones guarding MASK's last key. Texts: content/chapters/ch9.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch9 from '@content/chapters/ch9.json';
import type { ChapterRuntime } from './runtime';
import { useStory } from './storyStore';
import { SecurityCamera } from './props';
import { Relay } from './relay';
import { desk } from './chapter6';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, line, obj, ground, type ChapterData, type ChapterResult } from './flow';

export const CH9 = ch9 as unknown as ChapterData;

export async function chapter9(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH9, P = d.places, tier = rt.tier, scene = rt.sb.world.scene;
  await intro(rt, d, tier === 1 ? 7 : tier === 2 ? 8 : 10);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'yard', P.yard, 4);
  const alisher = await npc(rt, 'rp-nathan', P.alisher.x, P.alisher.z, Math.PI);
  await rt.say(line(d, 'alisher'));

  if (tier === 1) {
    await desk(rt, P.chatDesk, 'ЧАТ-КИОСК', 'Әлішердің хабарлары');
    await rt.say(line(d, 'sortIntro'));
    rt.setObjective('chatDesk', obj(d, 'chatDesk'), P.chatDesk, d.hints.chatDesk);
    await rt.interact(P.chatDesk.x, P.chatDesk.z, 'E — чат-киоск');
    await game(rt, d, 'sort', 'practice', { items: d.sort, tier: 1 });
    await game(rt, d, 'comfort', 'chat', d.comfort);
    const teacher = await npc(rt, 'rp-claudia', P.teacher.x, P.teacher.z, Math.PI);
    await goTo(rt, d, 'teacher', P.teacher, 2.6);
    teacher.gesture('respond'); alisher.gesture('bow');
    await rt.say(line(d, 'teacher'));
  } else {
    await desk(rt, P.profileDesk, 'ПРОФИЛЬ ТЕКСЕРУ', '«Арман_14» · бот па?');
    await rt.say(line(d, 'profileIntro'));
    rt.setObjective('profileDesk', obj(d, 'profileDesk'), P.profileDesk, d.hints.profileDesk);
    await rt.interact(P.profileDesk.x, P.profileDesk.z, 'E — профиль тексеру');
    await game(rt, d, 'profile', 'inspect', { tag: 'Профиль тексеру', docs: [d.profile] });
    if (tier === 2) {
      await rt.say(line(d, 'stepsIntro'));
      await game(rt, d, 'steps', 'order', d.steps);
      await rt.say(line(d, 'supportIntro'));
      await game(rt, d, 'support', 'chat', d.support);
    }
  }

  if (tier === 3) {
    const relay = await Relay.create(rt, P.relay.x, P.relay.z, 0.3, 12);
    const cams = await Promise.all((P.cameras as { x: number; z: number; yaw: number }[]).map(async c => { const k = new SecurityCamera(scene, c.x, c.z, c.yaw); await k.load(ground(rt, c.x, c.z)); return k; }));
    rt.onDispose(() => cams.forEach(c => c.dispose()));
    await rt.say(line(d, 'toRelay'));
    rt.safePoint.copyFrom(new Vector3(P.yard.x, 0.05, P.yard.z));
    // stealth: a sweeping camera that sees the hero calls Fisher drones (once per 9 s)
    let cool = 0, busy = false;
    const off = rt.onTick(dt => {
      cams.forEach(c => c.update(dt)); cool -= dt; if (cool > 0 || busy) return;
      const seer = cams.find(c => c.sees(rt.sb.player.motor.feet)); if (!seer) return;
      cool = 9; busy = true; rt.stats.mistakes++; seer.alarm(true);
      const f = rt.sb.player.motor.feet, pts = [new Vector3(f.x + 6, 0, f.z + 4), new Vector3(f.x - 5, 0, f.z + 6)];
      void (async () => {
        try { if (!rt.combat) await rt.startCombat(pts, 'fisher'); else { await rt.combat.spawn(pts, 'fisher'); useStory.getState().set({ combat: true, dronesLeft: rt.combat.alive }); } await rt.say(line(d, 'spotted')); } catch { /* chapter ended */ }
        seer.alarm(false); busy = false;
      })();
    });
    rt.setObjective('stealth', obj(d, 'stealth'), P.terminal, d.hints.stealth);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — бот-сервер терминалы', 2.6);
    off();
    if (rt.combat && rt.combat.alive > 0) { await rt.until(() => !rt.combat || rt.combat.alive === 0); rt.endCombat(); }
    await rt.say(line(d, 'atTerminal'));
    await game(rt, d, 'hack', 'hack', d.hack);
    relay.setFreed();
    await rt.say(line(d, 'relayDown'));
    await rt.say(line(d, 'guard'));
    await waves(rt, d, 'drones', P.waves, P.relay, 'wave', [['fisher', 'bomber', 'scout'], ['scout', 'fisher', 'bomber', 'scout']]);
    await relay.parasite.collapse(k => { rt.sb.rig.shake = Math.max(rt.sb.rig.shake, k); });
    await evidence(rt, d, P.evidenceTower);
  } else await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (бот-желі жазбасы)');
  await rt.say(line(d, 'found'));
  if (tier !== 3) alisher.gesture('wave');
  await rt.say(line(d, 'thanks'));
  return finish(rt, d);
}

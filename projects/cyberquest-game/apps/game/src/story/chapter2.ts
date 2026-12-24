// Chapter 2 «Бір хаттың құпиясы» (phishing e-mail): Kira Mall → Gulnur's shop; tier 1 spots the differences between a
// real and a fake bank letter, tier 2 inspects the e-mail (header, link, attachment) and questions three witnesses,
// tier 3 inspects the header, follows the trace to MASK's Letter tower, fights three drone waves and hacks its core
// (tower 1 turns cyan). Texts: content/chapters/ch2.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch2 from '@content/chapters/ch2.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, bossFight, mountParasite, towerTakedown, line, obj, shot, type ChapterData, type ChapterResult } from './flow';

export const CH2 = ch2 as unknown as ChapterData;

export async function chapter2(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH2, P = d.places, tier = rt.tier;
  await intro(rt, d, tier === 1 ? 5 : tier === 2 ? 6 : 9);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'mall', P.mall, 3.5);
  const gul = await npc(rt, 'rp-carla', P.gulnur.x, P.gulnur.z, Math.PI);
  gul.gesture('call'); await rt.say(line(d, 'gulnur'));

  if (tier === 1) {
    await rt.say(line(d, 'diffIntro'));
    await game(rt, d, 'diff', 'diff', d.diff);
  } else {
    await rt.say(line(d, 'inspectIntro'));
    await game(rt, d, 'inspect', 'inspect', { tag: 'Хатты тексер', docs: [{ ...d.email, need: tier === 3 ? 7 : 5 }] });
    if (tier === 2) {
      const ws = await Promise.all((P.witnesses as { x: number; z: number; id: string }[]).map(w => npc(rt, w.id, w.x, w.z, Math.PI)));
      ws[2].gesture('respond');
      await rt.say(line(d, 'witnessIntro'));
      await game(rt, d, 'witness', 'witness', d.witness);
    }
  }

  if (tier === 3) {
    const parasite = mountParasite(rt, 0); // MASK's red module on the Letter tower, visible from the street
    await rt.say(line(d, 'toTower'));
    await goTo(rt, d, 'tower', P.tower, 5);
    rt.safePoint.copyFrom(new Vector3(P.tower.x - 3, 0.05, P.tower.z));
    await rt.say(line(d, 'atTower'));
    // three waves: Fishers with fast scouts, then bombers that dive in — then the swarm queen herself
    await waves(rt, d, 'drones', P.waves, P.terminal, 'wave', [['fisher', 'scout', 'fisher'], ['bomber', 'fisher', 'scout'], ['scout', 'bomber', 'fisher', 'bomber']]);
    await bossFight(rt, d, 'queen', 'queen', P.tower, 'queenIntro', 'queenDown');
    await rt.say(line(d, 'hackIntro'));
    rt.setObjective('hack', obj(d, 'hack'), P.terminal, d.hints.hack);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — мұнара терминалы', 2.6);
    await game(rt, d, 'hack', 'hack', d.hack);
    await towerTakedown(rt, d, 'supports', parasite, P.supports, 'supportsIntro', 'collapse');
    rt.district.towers.setState(0, 'restored');
    const top = new Vector3(-44, 34, -34.5); sparks(rt.sb.world.scene, top, '#22d3ee', 120, 9);
    await shot(rt, new Vector3(-62, 4, -24), new Vector3(-44, 22, -34.5), line(d, 'restored'), 0.9);
    await evidence(rt, d, P.evidenceTower);
  } else {
    await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (апайдың кассасы)');
  }
  await rt.say(line(d, 'found'));
  if (tier !== 3) gul.gesture('wave');
  await rt.say(tier === 3 ? [{ who: 'Гүлнұр апай (телефонмен)', text: (d.lines.thanks as { text: string }[])[0].text }, (d.lines.thanks as never[])[1]] : line(d, 'thanks'));
  return finish(rt, d);
}

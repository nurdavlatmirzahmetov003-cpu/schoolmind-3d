// Chapter 4 «Алты таңбалы код» (SMS codes, 2FA, stolen account): the Altyn Bank branch north of the crossing.
// Tier 1 answers four people who ask for «the code» (chat); tier 2 reads Mira's login log at the bank terminal, recovers
// the account in the right order and answers the hijacked «Mira» in a branching chat; tier 3 reads the log, unmasks
// the Clone android — three Mira holograms, only the real one knows — and shoots down the Clone's drones.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch4 from '@content/chapters/ch4.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { kiosk } from './props';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, line, obj, ground, type ChapterData, type ChapterResult, bossFight } from './flow';

export const CH4 = ch4 as unknown as ChapterData;

export async function chapter4(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH4, P = d.places, tier = rt.tier, scene = rt.sb.world.scene;
  await intro(rt, d, tier === 1 ? 5 : tier === 2 ? 8 : 8);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'bank', P.bank, 3.5);
  const nurlan = await npc(rt, 'rp-eric', P.nurlan.x, P.nurlan.z, 0);
  nurlan.gesture('respond'); await rt.say(line(d, 'nurlan'));

  if (tier === 1) {
    await rt.say(line(d, 'chats1Intro'));
    await game(rt, d, 'chats1', 'chat', d.chats1);
  } else {
    const t = P.terminal, k = await kiosk(scene, t.x, ground(rt, t.x, t.z), t.z - 0.9, 0, 'АЛТЫН БАНК', 'Кіру журналы');
    rt.onDispose(() => k.dispose());
    await rt.say(line(d, 'logIntro'));
    rt.setObjective('terminal', obj(d, 'terminal'), t, d.hints.terminal);
    await rt.interact(t.x, t.z, 'E — банк терминалы');
    await game(rt, d, 'log', 'inspect', { tag: 'Кіру журналы', docs: [d.log] });
    if (tier === 2) {
      await rt.say(line(d, 'recoveryIntro'));
      await game(rt, d, 'recovery', 'order', d.recovery);
      await rt.say(line(d, 'chat2Intro'));
      await game(rt, d, 'chat2', 'chat', d.chat2);
    } else {
      // three Mira holograms appear on the square: same face, translucent cyan light
      const holo = await Promise.all((P.miras as { x: number; z: number }[]).map(m => npc(rt, 'rp-nathan', m.x, m.z, 0)));
      for (const h of holo) for (const m of h.meshes) m.visibility = 0.72;
      holo.forEach(h => sparks(scene, h.root.position.add(new Vector3(0, 1, 0)), '#67e8f9', 40, 3));
      await rt.say(line(d, 'hologram'));
      await game(rt, d, 'identify', 'identify', d.identify);
      holo[1].gesture('wave'); await rt.say(line(d, 'realMira'));
      // the real call ends; the holograms short-circuit — and the Clone android shows itself as three copies
      for (const i of [0, 2, 1]) { sparks(scene, holo[i].root.position.add(new Vector3(0, 1, 0)), i === 1 ? '#f472b6' : '#ff2d55', 70, 5); holo[i].root.setEnabled(false); }
      rt.safePoint.copyFrom(new Vector3(P.bank.x, 0.05, P.bank.z + 3));
      await bossFight(rt, d, 'clone', 'clone', P.bank, 'cloneIntro');
      await rt.say(line(d, 'clonesDown'));
    }
  }
  await evidence(rt, d, P.evidence, 'pickup', 'E — кіру журналын алу');
  await rt.say(line(d, 'found'));
  nurlan.gesture('wave'); await rt.say(line(d, 'thanks'));
  return finish(rt, d);
}

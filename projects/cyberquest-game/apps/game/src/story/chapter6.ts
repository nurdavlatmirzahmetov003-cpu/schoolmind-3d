// Chapter 6 «Жалған жаңғырық» (deepfake voice, vishing): the metro control room on the east avenue, dispatcher Бекзат.
// Tier 1 plays the Voice detective (two recordings: find the fake and its signs); tier 2 adds the «mum» call
// simulator, the three-step rule, the spectrogram compare and the official board check; tier 3 detects the fake, checks
// the board, then frees the Voice relay: guard waves, the «Жаңғырық» sound mech, the core hack and the three supports —
// the far Voice tower (tower 3) turns cyan. Texts: content/chapters/ch6.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch6 from '@content/chapters/ch6.json';
import type { ChapterRuntime } from './runtime';
import { kiosk } from './props';
import { Relay } from './relay';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, bossFight, towerTakedown, line, obj, ground, type ChapterData, type ChapterResult, type Place } from './flow';

export const CH6 = ch6 as unknown as ChapterData;

/** a story kiosk on the sidewalk facing the street (screen with a title) */
export async function desk(rt: ChapterRuntime, p: Place, title: string, sub: string) {
  const north = p.z < 2, k = await kiosk(rt.sb.world.scene, p.x, ground(rt, p.x, p.z), p.z + (north ? -0.9 : 0.9), north ? 0 : Math.PI, title, sub);
  rt.onDispose(() => k.dispose()); return k;
}

export async function chapter6(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH6, P = d.places, tier = rt.tier;
  await intro(rt, d, tier === 1 ? 6 : tier === 2 ? 9 : 12);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'metro', P.metro, 3.5);
  const bek = await npc(rt, 'rp-manuel', P.bekzat.x, P.bekzat.z, Math.PI);
  bek.gesture('call'); await rt.say(line(d, 'bekzat'));

  await desk(rt, P.voiceDesk, 'ДАУЫС ТАЛДАУ', '2 жазба · спектрограмма');
  await rt.say(line(d, 'voiceIntro'));
  rt.setObjective('voiceDesk', obj(d, 'voiceDesk'), P.voiceDesk, d.hints.voiceDesk);
  await rt.interact(P.voiceDesk.x, P.voiceDesk.z, 'E — дауыс талдау пульті');
  await game(rt, d, 'voice', 'voice', d.voice1);
  await rt.say(line(d, 'voiceDone'));

  if (tier === 2) {
    await rt.say(line(d, 'callIntro'));
    await game(rt, d, 'call', 'chat', d.call);
    await rt.say(line(d, 'stepsIntro'));
    await game(rt, d, 'steps', 'order', d.steps);
    await rt.say(line(d, 'voice2Intro'));
    await game(rt, d, 'voice2', 'voice', d.voice2);
  }
  if (tier >= 2) {
    await desk(rt, P.board, 'РЕСМИ ТАБЛО', 'хабарландырулар журналы');
    await rt.say(line(d, 'boardIntro'));
    rt.setObjective('board', obj(d, 'board'), P.board, d.hints.board);
    await rt.interact(P.board.x, P.board.z, 'E — ресми табло');
    await game(rt, d, 'board', 'inspect', { tag: 'Хабарландыру журналы', docs: [d.board] });
  }

  if (tier === 3) {
    const relay = await Relay.create(rt, P.relay.x, P.relay.z, 0.4);
    await rt.say(line(d, 'toRelay'));
    await goTo(rt, d, 'relay', P.relay, 7);
    rt.safePoint.copyFrom(new Vector3(P.terminal.x - 3, 0.05, P.terminal.z + 3));
    await rt.say(line(d, 'atRelay'));
    await waves(rt, d, 'drones', P.waves, P.terminal, 'wave', [['guard', 'scout', 'guard'], ['guard', 'brute', 'scout']]);
    await bossFight(rt, d, 'echo', 'echo', P.echo, 'echoIntro', 'echoDown');
    await rt.say(line(d, 'hackIntro'));
    rt.setObjective('hack', obj(d, 'hack'), P.terminal, d.hints.hack);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — ретранслятор терминалы', 2.6);
    await game(rt, d, 'hack', 'hack', d.hack);
    await towerTakedown(rt, d, 'supports', relay.parasite, P.supports, 'supportsIntro', 'collapse');
    relay.setFreed(); rt.district.towers.setState(2, 'restored');
    await evidence(rt, d, P.evidenceTower);
  } else await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (дауыс файлы)');
  await rt.say(line(d, 'found'));
  if (tier !== 3) bek.gesture('wave');
  await rt.say(line(d, 'thanks'));
  return finish(rt, d);
}

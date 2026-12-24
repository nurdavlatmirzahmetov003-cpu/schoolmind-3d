// «Полигон» (M7 training ground, tier 3): pick any enemy group or MASK boss helper in the lobby and fight it on the
// central crossing in daylight — to learn the weapons, try upgrades and practise each boss's tell. No rewards, no
// story; PIXEL explains the controls and reports the time and hits at the end.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ChapterRuntime } from './runtime';
import type { SpawnKind, BossKind } from './combat';
import { useStory } from './storyStore';

export interface RangeSet { id: string; name: string; desc: string; enemies?: SpawnKind[]; boss?: BossKind; tip: string }
export const RANGE_SETS: RangeSet[] = [
  { id: 'drones', name: 'Дрондар тобы', desc: '«Фишер», барлаушы және бомба-дрондар', enemies: ['fisher', 'scout', 'bomber', 'fisher', 'scout', 'bomber'], tip: 'Бомба-дрон жақындаса — сары сақинадан шығып кет немесе алдын ала ат.' },
  { id: 'robots', name: 'Күзетші роботтар', desc: 'Бұзылған патруль-роботтар және «Брутфорс»', enemies: ['guard', 'guard', 'brute', 'guard'], tip: '«Брутфорс» алдынан мықты: айналып өтіп, арқасындағы ядроны ат. Жерді соққанда — секір.' },
  { id: 'worms', name: '«Құрт» ұясы', desc: 'Құрт-боттарды шығаратын ұя', boss: 'nest', tip: 'Құрттар жақындаса — шегін. Ұяның жасыл ядросын ат.' },
  { id: 'queen', name: '«Фишер» ханшайымы', desc: 'Конверт лақтыратын дрон-ханшайым', boss: 'queen', tip: 'Қалқан көтерілсе — алдымен барлаушыларды сөндір.' },
  { id: 'clone', name: '«Клон» андроиды', desc: 'Үш голограмма — біреуі нағыз', boss: 'clone', tip: 'X — сканер нағызының жүрегін белгілейді.' },
  { id: 'echo', name: '«Жаңғырық» дыбыс-мехы', desc: 'Үш кезеңді дыбыс-мех', boss: 'echo', tip: 'Толқын келгенде секір (Space) немесе қабырғаның артына тығыл.' },
];

export async function range(rt: ChapterRuntime, setId: string) {
  const set = RANGE_SETS.find(s => s.id === setId) ?? RANGE_SETS[0];
  const sb = rt.sb, feet = sb.player.motor.feet.clone(); rt.safePoint.copyFrom(feet);
  const yaw = sb.rig.yaw, fwd = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new Vector3(fwd.z, 0, -fwd.x);
  await rt.say([
    { who: 'PIXEL', text: `Полигон: ${set.name}. Қаруды 1–7 пернелерімен ауыстыр, R — қайта оқтау, H — аптечка, G — ЭМИ граната.`, mood: 'happy' },
    { who: 'PIXEL', text: set.tip, mood: 'thinking' },
  ]);
  const t0 = performance.now(), h0 = useStory.getState().hitMark;
  if (set.boss) {
    await rt.startCombat([]);
    const b = await rt.combat!.spawnBoss(set.boss, feet.add(fwd.scale(16)));
    useStory.getState().set({ dronesLeft: rt.combat!.alive });
    rt.setObjective('range', { key: 'range', title: set.name, why: 'Жаттығу — қателессең де ештеңе етпейді', what: 'Боссты жең', control: 'ЛКМ — ату · 1–7 қару · R қайта оқтау' });
    await rt.until(() => !!b.dead);
  } else {
    const n = set.enemies!.length, pts = set.enemies!.map((_, i) => feet.add(fwd.scale(13 + (i % 2) * 4)).add(side.scale((i / Math.max(1, n - 1) - 0.5) * 14)));
    await rt.startCombat(pts, set.enemies!);
    rt.setObjective('range', { key: 'range', title: set.name, why: 'Жаттығу — қателессең де ештеңе етпейді', what: 'Барлық жауды сөндір', control: 'ЛКМ — ату · 1–7 қару · R қайта оқтау' });
  }
  await rt.until(() => !rt.combat || rt.combat.alive === 0);
  rt.endCombat();
  const sec = Math.round((performance.now() - t0) / 1000), hits = useStory.getState().hitMark - h0;
  await rt.say({ who: 'PIXEL', text: `Жеңіс! Уақыт: ${sec} с · дәл тию: ${hits} · құлау: ${rt.stats.downs}. Арсеналда қаруды жетілдіріп, қайта байқап көр!`, mood: 'happy' });
}

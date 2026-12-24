// Chapter 7 «Ізсіз із» (personal data, public Wi-Fi): the Cherry park at the west end, café owner Айжан. Tier 1 covers
// the leaking details in four photos with stickers; tier 2 audits Mira's profile (8 risky details) and unmasks the
// evil-twin Wi-Fi; tier 3 audits the profile and the networks, sneaks past MASK's «Көз» drones (their light cones raise
// an alarm that calls scouts), hacks the relay and brings the whole relay mast down — the far Eye tower (tower 4)
// turns cyan. Texts: content/chapters/ch7.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch7 from '@content/chapters/ch7.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { useStory } from './storyStore';
import { Relay } from './relay';
import { desk } from './chapter6';
import { intro, lesson, goTo, game, npc, evidence, finish, towerTakedown, line, obj, type ChapterData, type ChapterResult } from './flow';

export const CH7 = ch7 as unknown as ChapterData;

export async function chapter7(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH7, P = d.places, tier = rt.tier, scene = rt.sb.world.scene;
  await intro(rt, d, tier === 1 ? 6 : tier === 2 ? 8 : 12);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'park', P.park, 4);
  const aizhan = await npc(rt, 'rp-carla', P.aizhan.x, P.aizhan.z, Math.PI);
  aizhan.gesture('call'); await rt.say(line(d, 'aizhan'));

  if (tier === 1) {
    await desk(rt, P.photoDesk, 'ФОТО-КИОСК', '4 сурет · жариялауға дайын');
    await rt.say(line(d, 'photoIntro'));
    rt.setObjective('photoDesk', obj(d, 'photoDesk'), P.photoDesk, d.hints.photoDesk);
    await rt.interact(P.photoDesk.x, P.photoDesk.z, 'E — фото-киоск');
    await game(rt, d, 'photos', 'photo', d.photos);
    await rt.say(line(d, 'photoDone'));
  } else {
    await desk(rt, P.profileDesk, 'ПРОФИЛЬ АУДИТІ', 'Mira S. · 8 қауіп');
    await rt.say(line(d, 'profileIntro'));
    rt.setObjective('profileDesk', obj(d, 'profileDesk'), P.profileDesk, d.hints.profileDesk);
    await rt.interact(P.profileDesk.x, P.profileDesk.z, 'E — профиль аудиті');
    await game(rt, d, 'profile', 'inspect', { tag: 'Профиль аудиті', docs: [d.profile] });
  }
  // the evil-twin router hidden in the bushes (every tier finds it; tiers 2–3 analyse the networks first)
  await desk(rt, P.wifi, 'Тегін_Wi-Fi_Park', 'ашық желі · ●●●●●');
  if (tier >= 2) {
    await rt.say(line(d, 'wifiIntro'));
    rt.setObjective('wifiSpot', obj(d, 'wifiSpot'), P.wifi, d.hints.wifiSpot);
    await rt.interact(P.wifi.x, P.wifi.z, 'E — желілерді тексеру');
    await game(rt, d, 'wifi', 'inspect', { tag: 'Wi-Fi желілері', docs: [d.wifiDoc] });
  }
  await rt.say(line(d, 'routerFound'));

  if (tier === 3) {
    const relay = await Relay.create(rt, P.relay.x, P.relay.z, 0.9);
    await rt.say(line(d, 'toRelay'));
    rt.safePoint.copyFrom(new Vector3(P.start.x, 0.05, P.start.z));
    // stealth: «Көз» drones patrol with light cones; being seen calls two fast scouts
    await rt.startCombat(P.eyes.map((p: { x: number; z: number }) => new Vector3(p.x, 0, p.z)), 'eye');
    const c = rt.combat!, eyes = c.enemies.filter(e => e.kind === 'eye');
    for (const e of eyes) { e.counts = false; e.invulnerable = true; } // armoured lenses: you cannot shoot your way through
    useStory.getState().set({ dronesLeft: c.alive });
    let cool = 0; const off = rt.onTick(dt => { cool -= dt; });
    c.events.alarm = () => {
      if (cool > 0) return; cool = 10; rt.stats.mistakes++;
      const f = rt.sb.player.motor.feet;
      void (async () => { try { await c.spawn([new Vector3(f.x + 6, 0, f.z + 3), new Vector3(f.x - 5, 0, f.z + 5)], 'scout'); useStory.getState().set({ dronesLeft: c.alive }); await rt.say(line(d, 'spotted')); } catch { /* chapter ended */ } })();
    };
    rt.setObjective('stealth', obj(d, 'stealth'), P.terminal, d.hints.stealth);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — ретранслятор терминалы', 2.6);
    off(); c.events.alarm = undefined;
    await rt.say(line(d, 'atTerminal'));
    await game(rt, d, 'hack', 'hack', d.hack);
    for (const e of eyes) { e.invulnerable = false; sparks(scene, e.center(), '#a855f7', 60, 5); e.kill(); }
    await rt.until(() => c.alive === 0);
    rt.endCombat();
    await rt.say(line(d, 'eyesDown'));
    // the whole mast falls sideways across the plaza, away from the hero
    const toHero = rt.sb.player.motor.feet.subtract(relay.root.position); toHero.y = 0; toHero.normalize();
    const dir = new Vector3(-toHero.z, 0, toHero.x);
    await towerTakedown(rt, d, 'supports', relay.parasite, P.supports, undefined, 'collapse', shake => relay.fall(dir, shake));
    rt.district.towers.setState(3, 'restored');
    await evidence(rt, d, P.evidenceTower);
  } else await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (жалған роутер)');
  await rt.say(line(d, 'found'));
  if (tier !== 3) aizhan.gesture('wave');
  await rt.say(line(d, 'thanks'));
  return finish(rt, d);
}

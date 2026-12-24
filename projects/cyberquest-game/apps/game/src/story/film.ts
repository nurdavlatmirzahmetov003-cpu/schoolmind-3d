// Opening film «Сенімнің сөнуі» (M3 animatic, voiced and scored in M11): the shot list from the scenario played
// in-engine with the real city, heroes and MASK, timed subtitles with Kazakh voice, camera moves and music.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import type { Sandbox } from '../scenes/sandbox';
import type { District } from '../world/district';
import { Hero, type HeroId, HERO_NAMES } from '../actors/hero';
import { Ayu } from '../actors/ayu';
import { useStory, waitAnswer, type Line } from './storyStore';
import { speak, stopVoice } from '../app/voice';
import { setMusic } from '../app/audio';

type V = [number, number, number];
interface Shot { t: [number, number]; from: [V, V]; to: [V, V]; fov?: number; caption?: string; title?: string; blackout?: [number, number] }
interface Sub { t: [number, number]; line: Line }

const N = 'Баяндаушы';
const SHOTS: Shot[] = [
  // fix A21 (owner: «the film opens on empty building insides»): the old first shot ended 7 m in front of a tower
  // and the second flew at street level past untextured facades. Both paths were re-picked with physics raycasts so
  // the camera never enters or faces a building: a wide aerial sweep over the lit city, then a descent along the avenue.
  { t: [0, 8], from: [[83, 95, 125], [-2, 34, 40]], to: [[72, 76, 79], [-2, 26, 38]], fov: 0.95, caption: 'Алматы · 2035' },
  { t: [8, 15], from: [[-2, 70, 150], [-2, 10, 40]], to: [[-2, 22, 82], [-2, 5, 22]], fov: 0.85 },
  // fix A6 (owner: «only half of the bodies show»): every shot frames the characters head to feet
  { t: [15, 24], from: [[-2.2, 1.6, 39.5], [-2, 1.05, 30]], to: [[-2.05, 1.5, 35.2], [-2, 1.05, 30]], fov: 0.55, title: 'MASK' },
  // the city's towers reach ~120 m: the blackout shot circles above them
  { t: [24, 33], from: [[-120, 150, -140], [0, 10, 10]], to: [[90, 155, -150], [0, 10, 15]], fov: 0.85, caption: '2040 · 23:47', blackout: [25, 31] },
  { t: [33, 41], from: [[3.8, 2.4, 117.6], [0.8, 1.0, 128.3]], to: [[2.6, 2.2, 118.8], [0.6, 1.0, 128.3]], fov: 0.8 },
  // PIXEL (the Sketchfab robot, ~1.1 m with its spring body) framed head and screen centred, a slow push-in
  { t: [41, 46], from: [[2.7, 1.85, 122.3], [3.35, 1.62, 125.4]], to: [[2.8, 1.8, 122.75], [3.35, 1.62, 125.4]], fov: 0.66 },
  { t: [46, 51], from: [[2.8, 1.8, 122.75], [3.35, 1.62, 125.4]], to: [[2.8, 1.8, 122.75], [3.35, 1.62, 125.4]], fov: 0.66 },
];
const SUBS: Sub[] = [
  { t: [1.5, 7.5], line: { who: N, text: 'Бір кездері біздің қала бір-біріне сенді…' } },
  { t: [8.5, 14.5], line: { who: N, text: '«СЕНІМ» торабы бәрін байланыстырды: банкті, метроны, мектепті, жарықты.' } },
  { t: [17, 23.5], line: { who: 'MASK', text: 'Олар көргеніне сенеді. Ендеше, мен оларға көрсетемін.' } },
  { t: [25, 32.5], line: { who: N, text: 'Бір түнде MASK торапты басып алды. Бес мұнара. Мыңдаған жалған хабар. Қала қараңғыға батты.' } },
  { t: [34, 37.2], line: { who: 'KAI', text: 'Шамдар сөнді… Бұл не болды?' } },
  { t: [37.4, 40.8], line: { who: 'AIKO', text: 'Мираның сигналы жоғалды. Ол бүгін осында келуге тиіс еді.' } },
  { t: [41.5, 45.8], line: { who: 'PIXEL', text: 'Мен көмектесемін! Бірге болсақ, қорқынышты емес!' } },
];
const TEAM: Record<HeroId, V> = { kai: [1.2, 0, 128], aiko: [1.25, 0, 130], ren: [-1.05, 0, 130], yuna: [-1.35, 0, 128], mask: [0, 0, 0] };
const DURATION = 51;

const ease = (x: number) => x * x * (3 - 2 * x);
const lerpV = (a: V, b: V, t: number) => new Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

export async function playOpeningFilm(sb: Sandbox, district: District, playerHero: HeroId) {
  const scene = sb.world.scene, story = useStory.getState();
  sb.frozen = true; sb.input.enabled = false;
  sb.player.hero?.setVisible(false);
  const actors: Hero[] = []; let mask: Hero | null = null, maskThreat = false;
  const lights: (PointLight | SpotLight)[] = [];
  // the four detectives in the garage (loading continues while the first shots play)
  const loading = Promise.all((['kai', 'aiko', 'ren', 'yuna'] as HeroId[]).map(async id => {
    const h = await Hero.load(id, scene, sb.world.shadows); const p = TEAM[id];
    h.root.position.set(p[0], p[1], p[2]); h.root.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), Math.atan2(1 - p[0], 123 - p[2]));
    actors.push(h);
  }));
  const maskLoad = Hero.load('mask', scene, sb.world.shadows).then(h => {
    mask = h; h.root.position.set(-2, 0, 30); h.root.rotationQuaternion = Quaternion.Identity(); // faces +Z, towards the camera
    const key = new SpotLight('maskKey', new Vector3(-2, 4.5, 33.5), new Vector3(0, -0.8, -0.6), 0.9, 2, scene); key.diffuse = Color3.FromHexString('#d946ef'); key.intensity = 60; lights.push(key);
    const rim = new PointLight('maskRim', new Vector3(-2, 2.2, 28.2), scene); rim.diffuse = Color3.FromHexString('#22d3ee'); rim.intensity = 12; rim.range = 5; lights.push(rim);
  });
  const ayu = new Ayu(scene, sb.world.shadows); ayu.setHome(new Vector3(3.0, 1.5, 125.4)); ayu.setMood('sleepy'); // beside the team, not in front of KAI

  let t = 0, skipped = false, done = false, lastSub: Sub | null = null;
  setMusic('tension');
  if (import.meta.env.DEV) (window as any).__film = { seek: (s: number) => { t = s; }, get t() { return t; } }; // test hook
  void waitAnswer().then(() => { skipped = true; });
  district.setBlackout(0);
  // «Алматы · 2035» — the city still trusts itself: a brighter, warmer grade for the first two shots, then back
  const ip = scene.imageProcessingConfiguration, baseExposure = ip.exposure, baseContrast = ip.contrast;
  sb.rig.override = { pos: new Vector3(), target: new Vector3(), fov: 0.9 };
  const obs = scene.onBeforeRenderObservable.add(() => {
    if (done) return;
    const dt = Math.min(scene.getEngine().getDeltaTime() / 1000, 0.1); t += dt;
    const shot = SHOTS.find(s => t >= s.t[0] && t < s.t[1]) ?? SHOTS[SHOTS.length - 1];
    const k = ease(Math.min(1, (t - shot.t[0]) / (shot.t[1] - shot.t[0])));
    sb.rig.override = { pos: lerpV(shot.from[0], shot.to[0], k), target: lerpV(shot.from[1], shot.to[1], k), fov: shot.fov };
    { const warm = t < 13 ? 1 : t < 15 ? 1 - (t - 13) / 2 : 0; ip.exposure = baseExposure * (1 + 0.55 * warm); ip.contrast = baseContrast * (1 + 0.12 * warm); }
    if (shot.blackout) district.setBlackout(Math.min(1, Math.max(0, (t - shot.blackout[0]) / (shot.blackout[1] - shot.blackout[0]))));
    for (const a of actors) a.animator.update(dt, { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false });
    if (mask) {
      const m = mask as Hero; m.animator.update(dt, { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false });
      if (!maskThreat && t > 16.5 && m.animator.has('CQMASK_Threat')) { maskThreat = true; m.animator.play('CQMASK_Threat', { fadeIn: 0.3, fadeOut: 0.6 }); }
    }
    if (t > 42) ayu.setMood(t > 43.5 ? 'love' : 'surprised');
    ayu.update(dt, sb.rig.camera.position);
    // fades: in at the start, dip between the city and the garage, out at the end
    const fade = Math.max(t < 1 ? 1 - t : 0, Math.abs(t - 33) < 0.5 ? 1 - Math.abs(t - 33) * 2 : 0, t > 46 ? Math.min(1, (t - 46) * 1.5) : 0);
    const sub = SUBS.find(s => t >= s.t[0] && t < s.t[1]);
    // M11: voice each subtitle as it appears (PIXEL's visor mouth follows its voice by itself)
    if (sub && sub !== lastSub) { lastSub = sub; void speak(sub.line.who, sub.line.text); }
    story.set({ film: { line: sub ? sub.line : null, caption: shot.caption ?? null, title: t > 46.6 ? 'CYBERQUEST' : t > 16 && t < 23 ? (shot.title ?? null) : null, black: fade } });
    if (t >= DURATION) done = true;
  });
  await new Promise<void>(resolve => { const iv = setInterval(() => { if (done || skipped) { clearInterval(iv); resolve(); } }, 50); });
  done = true; scene.onBeforeRenderObservable.remove(obs); stopVoice(); ip.exposure = baseExposure; ip.contrast = baseContrast;
  await Promise.allSettled([loading, maskLoad]);
  for (const a of actors) a.dispose(); (mask as Hero | null)?.dispose(); for (const l of lights) l.dispose(); ayu.dispose();
  sb.rig.override = null; sb.player.hero?.setVisible(sb.rig.mode === 'tpp');
  useStory.getState().set({ film: null }); useStory.getState().answer(); // clear the pending skip waiter
  void playerHero; void HERO_NAMES;
}

// Entry: one Babylon engine, three scenes (lobby stage, story district, movement arena) and the React overlay.
// The game store decides which scene is rendered; settings are applied to engine, input, audio and page here.
import { reportError } from './app/diagnostics';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createRoot } from 'react-dom/client';
import './ui/styles.css';
import { createEngine } from './engine/boot';
import { LobbyScene } from './scenes/lobby';
import { Sandbox } from './scenes/sandbox';
import { useGame } from './app/store';
import { content } from './app/content';
import { setMusic, setVolumes, sfx } from './app/audio';
import { musicFollowDayNight, musicBase } from './app/musicDirector';
import { App } from './ui/App';
import './app/embedBridge';
import './app/padNav';
import { setPerfSource, dynamicResolution } from './app/diagnostics';
import { setLanguage, currentLang, type Lang } from './app/i18n';
import { aimAssist } from './app/aim';
import { world } from './net/world';
setInterval(() => { aimAssist.wide = !!current && current.input.device !== 'kbm'; }, 500); // pads and touch get a wider assist cone
import type { District } from './world/district';
import type { NavGrid } from './world/navgrid';
import { useStory } from './story/storyStore';
import { active } from './story/active';
import type { ChapterRuntime } from './story/runtime';
import type { CompanionId } from './actors/companion';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const engine = createEngine(canvas);
let lobby: LobbyScene | null = null;
/** the movement arena from M1 and the story district (city + garage) */
const scenes: { arena?: Promise<Sandbox>; district?: Promise<{ sb: Sandbox; district: District; grid: NavGrid }> } = {};
let current: Sandbox | null = null, runtime: ChapterRuntime | null = null, session = 0;
setPerfSource(() => ({ engine, scene: (useGame.getState().screen === 'game' ? current?.world.scene : lobby?.world.scene) ?? null }));

createRoot(document.getElementById('ui')!).render(<App getHud={() => current?.hud ?? null} />);

function applySettings() {
  const s = useGame.getState().profile.settings, root = document.documentElement;
  root.classList.toggle('large-text', s.largeText); root.classList.toggle('high-contrast', s.highContrast);
  const reduced = s.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches; root.classList.toggle('reduced-motion', reduced);
  setVolumes(s.musicVolume, s.sfxVolume, s.voiceVolume ?? 1);
  if ((s.language ?? 'kk') !== currentLang()) void setLanguage(s.language as Lang); // M12: kk / ru / en
  aimAssist.on = s.aimAssist ?? true;
  // quality: render scale + bloom; "auto" lowers the scale on small/high-DPI screens
  const auto = innerWidth * devicePixelRatio > 2600 || matchMedia('(pointer: coarse)').matches ? 'medium' : 'high', q = s.quality === 'auto' ? auto : s.quality;
  const native = 1 / Math.min(devicePixelRatio || 1, 2); // 1 / DPR renders at the screen's real resolution
  dynamicResolution(engine, native * (q === 'low' ? 1.7 : q === 'medium' ? 1.25 : 1), s.quality === 'auto'); // «Авто» also follows the frame rate
  void scenes.district?.then(d => d.district.dayNight.setMode(s.dayNight));
  for (const w of [lobby?.world, current?.world]) if (w) { w.pipeline.bloomEnabled = q !== 'low'; w.shadows.getShadowMap()!.refreshRate = q === 'low' ? 2 : 1; }
  if (current) { current.input.sensitivity = s.sensitivity; current.input.invertY = s.invertY; current.rig.reducedMotion = reduced; }
}

function loadDistrictScene() {
  return scenes.district ??= (async () => {
    const story = useStory.getState();
    story.set({ loading: { label: 'Қала жүктелуде…', f: 0.05 } });
    const [{ loadDistrict }, { NavGrid }] = await Promise.all([import('./world/district'), import('./world/navgrid')]);
    let district!: District;
    const sb = await Sandbox.create(engine, canvas, async w => {
      district = await loadDistrict(w, (label, f) => story.set({ loading: { label: `Жүктелуде: ${label}`, f: 0.1 + f * 0.7 } }));
      return district;
    });
    story.set({ loading: { label: 'Көшелердің картасы жасалуда…', f: 0.85 } });
    await new Promise(r => setTimeout(r, 30));
    sb.world.scene.getPhysicsEngine()!._step(1 / 60); // make sure colliders are in the broadphase before ray casts
    // inside the garage the rays start at 3 m: below the door header and the mezzanine (ground-floor routes only)
    const grid = new NavGrid(sb.world.scene, { x0: -92, z0: -47, x1: 92, z1: 140, roofs: [{ x0: -11, z0: 118.5, x1: 14, z1: 137.5, y: 3 }] });
    // living city: people, traffic, flying cars (fewer on low quality)
    story.set({ loading: { label: 'Қала тұрғындары оянуда…', f: 0.92 } });
    const { CityLife } = await import('./world/life');
    const q = useGame.getState().profile.settings.quality, low = q === 'low' || (q === 'auto' && matchMedia('(pointer: coarse)').matches);
    district.life = await CityLife.create(sb.world.scene, grid, low ? { pedestrians: 10, cars: 12, flyers: 4 } : { pedestrians: 24, cars: 26, flyers: 10 });
    district.life.setNight(district.dayNight.night);
    district.playerFeet = () => sb.player.motor.feet;
    // drivable hover cars parked on the avenue (F — get in / out)
    const { Vehicles } = await import('./gameplay/vehicles');
    const veh = new Vehicles(sb.world.scene, grid, {
      get feet() { return sb.player.motor.feet; },
      get yaw() { return sb.player.yaw; }, set yaw(v: number) { sb.player.yaw = v; },
      setHidden: h => sb.player.hero?.setVisible(!h && sb.rig.mode === 'tpp'),
      teleport: p => sb.player.motor.teleport(p),
      camera: o => { sb.rig.override = o; },
      fighting: () => useStory.getState().combat,
    });
    await veh.spawn([[6, 4.5, Math.PI / 2], [-9, 4.5, -Math.PI / 2], [22, 1.5, Math.PI / 2]]); // on the avenue by the central crossing
    sb.vehicles = veh;
    // talking to people and robots: ask the way, get a cyber-safety tip (E near a pedestrian)
    const { Talk } = await import('./gameplay/talk');
    let talkFrozen = false;
    const talk = new Talk(sb.world.scene, grid, () => district.life?.crowd.peds ?? [], {
      get feet() { return sb.player.motor.feet; }, get yaw() { return sb.player.yaw; }, set yaw(v: number) { sb.player.yaw = v; },
      freeze: on => { talkFrozen = on; if (on) { sb.frozen = true; if (document.pointerLockElement) document.exitPointerLock(); } else if (active.rt) active.rt.applyFreeze(); else sb.frozen = false; },
    }, (p, clip) => district.life?.crowd.play(p, clip));
    addEventListener('keydown', e => { if (talk.talking && talk.key(e.code)) e.preventDefault(); });
    void talkFrozen;
    sb.talk = talk;
    // quick-use backpack items: medkit, energy, EMP grenade, flashlight, scanner
    const { Items } = await import('./gameplay/items');
    const items = new Items(sb.world.scene, grid, {
      get feet() { return sb.player.motor.feet; }, get camera() { return sb.rig.camera; },
      get enabled() { return current === sb && useGame.getState().screen === 'game' && useGame.getState().playMode.kind !== 'mask' && sb.input.enabled && !sb.frozen && !sb.rig.override; }, // hidden in camera shots / cutscenes and in «Маскты тап» (no medkits or grenades there)
      boost: sec => veh.boost(sec),
    });
    sb.world.scene.onBeforeRenderObservable.add(() => items.update(Math.min(0.1, sb.world.engine.getDeltaTime() / 1000)));
    if (import.meta.env.DEV) (window as unknown as { __items: unknown }).__items = items;
    return { sb, district, grid };
  })();
}

async function runChapter(my: number) {
  const st = useGame.getState(), tier = st.profile.tier, mode = st.playMode, num = mode.kind === 'chapter' ? mode.chapter : 1;
  const { sb, district, grid } = await loadDistrictScene();
  if (my !== session) return;
  const [{ CHAPTERS, TOWER_OF_CHAPTER }, { ChapterRuntime, Aborted }, { playOpeningFilm }] = await Promise.all([import('./story/chapters'), import('./story/runtime'), import('./story/film')]);
  const ch = await (CHAPTERS[num] ?? CHAPTERS[1])();
  if (my !== session) return;
  district.dayNight.storyHour = ch.data.storyHour ?? null; // every chapter has its own story time
  applyTowerProgress(district, tier);
  await sb.setHero(st.profile.hero);
  current = sb; active.sb = sb;
  sb.player.motor.teleport(district.spawn.clone()); sb.player.yaw = district.spawnYaw; sb.rig.yaw = district.spawnYaw; sb.rig.pitch = 0.18;
  sb.rig.mode = 'tpp'; sb.player.hero?.setVisible(true);
  await sb.vehicles?.heroCar(st.profile.hero, -1.5, 106, Math.PI); // the detective's own car at the garage gate
  useStory.getState().reset(); useStory.getState().set({ active: true, tier });
  applySettings(); sb.setActive(true); musicBase('investigation'); setMusic('game');
  world.join(sb, 'ch' + ch.data.id); // v55: classmates in the same chapter see each other
  try {
    const phase = mode.kind === 'chapter' && st.user?.mode === 'demo' ? mode.phase : undefined;
    if (!st.profile.stats.filmSeen && !phase) {
      useStory.getState().set({ loading: null });
      await playOpeningFilm(sb, district, st.profile.hero);
      if (my !== session) return;
      useGame.getState().patch(p => { p.stats.filmSeen = 1; });
    }
    useStory.getState().set({ loading: null });
    sb.player.motor.teleport(district.spawn.clone()); sb.player.yaw = district.spawnYaw; sb.rig.yaw = district.spawnYaw;
    const rt = runtime = new ChapterRuntime(sb, district, grid, tier); active.rt = rt; rt.applyFreeze();
    if (phase) (await import('./story/skip')).installSkip(rt, phase); // demo: jump to the chosen phase
    const res = await ch.run(rt);
    // M10 achievement counters (before completeChapter, so its profile check already sees them)
    { const g = useGame.getState(); if (res.mistakes === 0) g.addStat('noMistakeChapters'); if (res.hints === 0) g.addStat('noHintChapters'); if (tier === 3 && res.downs === 0) g.addStat('noDownChapters'); }
    const reward = useGame.getState().completeChapter(tier, ch.data.id, res.stars, ch.data.evidence, ch.data.codex);
    if (TOWER_OF_CHAPTER[ch.data.id] !== undefined) district.towers.setState(TOWER_OF_CHAPTER[ch.data.id], 'restored');
    // M9/M10: the finale ends with the certificate — saved first so the server can issue a verifiable code
    if (ch.data.id === 10) {
      await useGame.getState().saveNow();
      const { certificateData } = await import('./app/certificate');
      await rt.say(ch.data.lines.certificate);
      await rt.ask('certificate', await certificateData(tier));
    }
    const next = content.chapters.find(c => c.id === ch.data.id + 1);
    const choice = await rt.ask<string>('results', { ...res, ...reward, tier, skill: ch.data.topic, chapter: ch.data.id, title: ch.data.title, next: next && CHAPTERS[next.id] ? next.title : null });
    endChapter();
    if (choice === 'again') { session++; void runChapter(session); }
    else if (choice === 'next' && next && CHAPTERS[next.id]) { useGame.setState({ playMode: { kind: 'chapter', chapter: next.id } }); session++; void runChapter(session); }
    else useGame.getState().go('lobby');
  } catch (e) {
    if (!(e instanceof Aborted)) { console.error(e); useGame.getState().toast('Бөлімде қате болды: ' + (e as Error).message, 'warn'); useGame.getState().go('lobby'); }
  }
}
/** towers freed in earlier chapters (this tier) glow cyan, the rest red */
function applyTowerProgress(district: District, tier: number) {
  const stars = useGame.getState().profile.chapters[tier]?.stars ?? {};
  void import('./story/chapters').then(({ TOWER_OF_CHAPTER }) => { for (let i = 0; i < 5; i++) district.towers.setState(i, 'captured'); for (const [c, t] of Object.entries(TOWER_OF_CHAPTER)) if ((stars[Number(c)] ?? 0) > 0) district.towers.setState(t, 'restored'); });
}
function endChapter() {
  runtime?.dispose(); runtime = null; active.rt = null;
  const d = scenes.district; if (d) void d.then(x => { x.district.setBlackout(0); x.district.dayNight.storyHour = null; setTimeout(() => sweepOrphans(x.sb.world.scene), 0); });
}
/** v55: a chapter's enemies, bosses and props are model copies (instantiateModelsToScene): disposing their root node
 *  leaves the copied skeletons (each holds a float bone texture) and animation groups behind, so every played chapter
 *  kept ~100 textures and their GPU memory. After a chapter, drop every skeleton no live mesh uses and every animation
 *  group whose targets are all gone. */
function sweepOrphans(scene: import('@babylonjs/core').Scene) {
  const used = new Set(scene.meshes.map(m => m.skeleton).filter(Boolean));
  let sk = 0, ag = 0;
  for (const k of scene.skeletons.slice()) if (!used.has(k)) { k.dispose(); sk++; }
  for (const g of scene.animationGroups.slice()) {
    const ts = g.targetedAnimations; if (!ts.length) continue;
    if (ts.every(t => (t.target as { isDisposed?: () => boolean })?.isDisposed?.() ?? false)) { g.dispose(); ag++; }
  }
  if (import.meta.env.DEV && (sk || ag)) console.info(`[sweep] ${sk} skeletons, ${ag} animation groups freed`);
}

/** free walk in the city: no quests, real-time day/night and weather (milestone M4) */
async function runCity(my: number) {
  const st = useGame.getState();
  const { sb, district } = await loadDistrictScene();
  if (my !== session) return;
  district.dayNight.storyHour = null; district.setBlackout(0); applyTowerProgress(district, st.profile.tier);
  await sb.setHero(st.profile.hero); if (my !== session) return;
  current = sb; active.sb = null;
  await sb.vehicles?.heroCar(st.profile.hero, -1.5, 106, Math.PI);
  useStory.getState().set({ loading: null });
  sb.player.motor.teleport(district.spawn.clone()); sb.player.yaw = district.spawnYaw; sb.rig.yaw = district.spawnYaw; sb.rig.pitch = 0.18;
  if (sb.rig.mode !== st.profile.settings.defaultView) sb.rig.mode = st.profile.settings.defaultView;
  sb.player.hero?.setVisible(sb.rig.mode === 'tpp');
  applySettings(); sb.setActive(true); canvas.focus(); musicFollowDayNight(() => district.dayNight.night);
  world.join(sb, 'city', (await loadDistrictScene()).grid); // v55: the class's shared city (+ the street map for races)
}

/** v55 «Маскты тап»: the class round in the evening city (server: tools/site-mask.mjs) */
async function runMask(my: number) {
  const st = useGame.getState();
  const { sb, district, grid } = await loadDistrictScene();
  if (my !== session) return;
  district.setBlackout(0); for (let i = 0; i < 5; i++) district.towers.setState(i, 'restored');
  await sb.setHero(st.profile.hero); // the MASK look is never a profile hero: it is only the reveal if (my !== session) return;
  current = sb; active.sb = null;
  useStory.getState().set({ loading: null });
  const h = { x: -1, z: 2 }; sb.player.motor.teleport(new Vector3(h.x + (Math.random() - 0.5) * 6, 0.3, h.z + 6)); sb.player.yaw = Math.PI; sb.rig.yaw = Math.PI; sb.rig.pitch = 0.15;
  // the Council square on the central crossing: no cars and no passers-by there during the round
  if (district.life) district.life.crowd.quiet = { at: new Vector3(h.x, 0, h.z), r: 16 };
  sb.rig.mode = 'tpp'; sb.player.hero?.setVisible(true);
  applySettings(); sb.setActive(true); canvas.focus(); setMusic('game');
  const { startMask } = await import('./net/mask'); if (my !== session) return;
  startMask(sb, district);
  world.join(sb, 'mask', grid);
}

async function runArena(my: number) {
  const st = useGame.getState();
  scenes.arena ??= Sandbox.create(engine, canvas);
  const sb = await scenes.arena; if (my !== session) return;
  await sb.setHero(st.profile.hero); if (my !== session) return;
  current = sb; active.sb = null;
  if (sb.rig.mode !== st.profile.settings.defaultView) { sb.rig.mode = st.profile.settings.defaultView; sb.player.hero?.setVisible(sb.rig.mode === 'tpp'); }
  applySettings(); sb.setActive(true); canvas.focus(); setMusic('game');
  st.addStat('sandboxRuns');
}

/** «Полигон» (M7): a fight of the player's choice on the central crossing in daylight, then back to the lobby */
async function runRange(my: number) {
  const st = useGame.getState(), mode = st.playMode, setId = mode.kind === 'range' ? mode.set : 'drones';
  const { sb, district, grid } = await loadDistrictScene();
  if (my !== session) return;
  const [{ ChapterRuntime, Aborted }, { range }] = await Promise.all([import('./story/runtime'), import('./story/range')]);
  district.dayNight.storyHour = 15.5; district.setBlackout(0); applyTowerProgress(district, st.profile.tier);
  await sb.setHero(st.profile.hero); if (my !== session) return;
  current = sb; active.sb = sb;
  const at = new Vector3(-2, 0.3, 6);
  sb.player.motor.teleport(at); sb.player.yaw = Math.PI / 2; sb.rig.yaw = Math.PI / 2; sb.rig.pitch = 0.12; sb.rig.mode = 'tpp'; sb.player.hero?.setVisible(true);
  useStory.getState().reset(); useStory.getState().set({ active: true, tier: 3, loading: null, chapterTitle: 'Полигон' });
  applySettings(); sb.setActive(true); setMusic('game');
  try {
    const rt = runtime = new ChapterRuntime(sb, district, grid, 3); active.rt = rt; rt.applyFreeze();
    await range(rt, setId);
    useGame.getState().addStat('rangeRuns');
    endChapter(); useGame.getState().go('lobby');
  } catch (e) {
    if (!(e instanceof Aborted)) { console.error(e); useGame.getState().toast('Полигонда қате болды: ' + (e as Error).message, 'warn'); useGame.getState().go('lobby'); }
  }
}

function enterGame() {
  const my = ++session, mode = useGame.getState().playMode;
  if (mode.kind === 'arena') void runArena(my); else if (mode.kind === 'city') void runCity(my); else if (mode.kind === 'mask') void runMask(my); else if (mode.kind === 'range') void runRange(my); else void runChapter(my);
}
function leaveGame() {
  session++; musicFollowDayNight(null);
  world.leave(); void import('./net/mask').then(m => m.stopMask());
  endChapter();
  useStory.getState().reset();
  if (!current) return; current.setActive(false);
  const secs = current.takePlaySeconds(); if (secs > 0) useGame.getState().addStat('playSeconds', secs);
  current = null; active.sb = null;
}
// bank play time regularly so missions progress while playing
setInterval(() => { if (current && useGame.getState().screen === 'game') { const s = current.takePlaySeconds(); if (s > 0) useGame.getState().addStat('playSeconds', s); } }, 15000);

let lastScreen = '', lastHero = '', lastCompanion = 'ayu', lastEmote = 0, lastPoke = 0, lastSettings: unknown = null, lastPanel: unknown = null;
useGame.subscribe(s => {
  if (s.screen !== lastScreen) {
    if (lastScreen === 'game') leaveGame();
    lastScreen = s.screen;
    if (s.screen === 'game') enterGame();
    else { if (lobby) lobby.loginStage = s.screen === 'auth'; lobby?.setMode(s.screen === 'lobby' ? 'lobby' : 'auth'); setMusic(s.screen === 'boot' ? 'none' : 'lobby'); }
  }
  if (lobby && s.profile.hero !== lastHero && s.screen !== 'game') { lastHero = s.profile.hero; void lobby.setHero(s.profile.hero); }
  if (s.emoteRequest && s.emoteRequest.n !== lastEmote) { lastEmote = s.emoteRequest.n; lobby?.playEmote(s.emoteRequest.clip); }
  if (s.companionPoke !== lastPoke) { lastPoke = s.companionPoke; lobby?.ayu.poke(); }
  if (lobby && s.profile.companion && s.profile.companion !== lastCompanion) { lastCompanion = s.profile.companion; lastSkin = ''; void lobby.setCompanion(s.profile.companion as CompanionId).then(() => { lastSkin = ''; applyLobbySkin(useGame.getState()); }); }
  applyLobbySkin(s);
  applyLobbyWeapons(s);
  if (s.profile.settings !== lastSettings) { lastSettings = s.profile.settings; applySettings(); }
  if (s.panel !== lastPanel) { lastPanel = s.panel; runtime?.applyFreeze(); if (current && !runtime && s.screen === 'game') current.input.enabled = !s.panel; }
});
useStory.subscribe(() => runtime?.applyFreeze());
let lastArms = '';
/** S3: «Қолға алу» — the equipped weapon in the lobby hero's hands, the other owned long guns on the back */
function applyLobbyWeapons(s: ReturnType<typeof useGame.getState>) {
  const p = s.profile, key = `${p.weapon}|${(p.weapons ?? []).join()}|${JSON.stringify(p.weaponSkins ?? {})}`;
  if (!lobby || key === lastArms) return; lastArms = key;
  lobby.setWeapons(p.weapon ?? null, p.weapons ?? [], id => {
    const on = p.weaponSkins?.[id]?.on, sk = content.weapons.find(w => w.id === id)?.skins.find(k => k.id === on);
    return sk ? { glow: sk.glow, accent: sk.accent } : undefined;
  });
}
let lastSkin = '';
/** wear the equipped companion's skin in the lobby */
function applyLobbySkin(s: ReturnType<typeof useGame.getState>) {
  const id = s.profile.companion, skinId = s.profile.companions[id]?.skin ?? 'default', key = id + ':' + skinId;
  if (!lobby || key === lastSkin || lobby.ayu.id !== id) return; lastSkin = key;
  const sk = content.companions.find(c => c.id === id)?.skins.find(k => k.id === skinId); if (sk) lobby.ayu.setSkin(sk.tint, sk.glow);
}

async function main() {
  lobby = await LobbyScene.create(engine);
  lobby.onHeroClick = () => { sfx('open'); useGame.getState().setEmoteWheel(true); };
  lobby.onCompanionClick = (who, line) => { sfx('reward'); useGame.getState().toast(`${who}: «${line}»`); };
  await lobby.setHero(useGame.getState().profile.hero); lastHero = useGame.getState().profile.hero; applyLobbyWeapons(useGame.getState());
  // one bad frame (an observer that throws) must never stop the whole game: log it (throttled) and keep rendering
  let lastErr = 0;
  engine.runRenderLoop(() => {
    try { (useGame.getState().screen === 'game' && current ? current.world.scene : lobby!.world.scene).render(); }
    catch (e) { const now = performance.now(); if (now - lastErr > 5000) { lastErr = now; console.error('[frame]', e); reportError(e); } }
  });
  await useGame.getState().boot();
  if (import.meta.env.DEV) (window as any).cq = { engine, lobby, game: useGame, story: useStory, active, get sandbox() { return current; }, get runtime() { return runtime; }, get district() { return scenes.district; } };
}
main().catch(e => { console.error(e); document.getElementById('ui')!.innerHTML = `<div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center"><div><h1>Қате</h1><p>${String(e?.message ?? e)}</p></div></div>`; });

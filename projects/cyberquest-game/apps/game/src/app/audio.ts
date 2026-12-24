// Audio (M11): a music state machine with crossfades and ducking under voice, plus tiny synthesized UI sounds.
// Music starts after the first user gesture (browser autoplay rules). All tracks are original project audio
// (public/audio/*credits.json): the M2 night pack, «Neon Afterglow» and the M11 pack from tools/music/compose.py.
export type Track = 'lobby' | 'cityDay' | 'cityNight' | 'investigation' | 'tension' | 'combat' | 'boss' | 'victory' | 'credits' | 'none';
const FILES: Record<Exclude<Track, 'none'>, string> = {
  lobby: 'audio/neon-afterglow-city.wav', cityDay: 'audio/cq-night-dawn.wav', cityNight: 'audio/cq-night-city.wav',
  investigation: 'audio/cq-investigation.ogg', tension: 'audio/cq-night-mask.wav', combat: 'audio/cq-night-action.wav',
  boss: 'audio/cq-boss.ogg', victory: 'audio/cq-victory.ogg', credits: 'audio/cq-credits.ogg',
};
/** per-track loudness trim so states sit at a similar level */
const TRIM: Partial<Record<Track, number>> = { lobby: 0.9, combat: 0.85, boss: 0.9 };

let ctx: AudioContext | null = null, unlocked = false, musicVol = 0.7, sfxVol = 0.8, voiceVol = 1, duck = 1, duckTarget = 1;
let wanted: Track = 'none', current: Track = 'none';
const players = new Map<Track, HTMLAudioElement>();
const level = new Map<Track, number>(); // crossfade position 0–1 per playing track

const target = (t: Track) => musicVol * 0.6 * (TRIM[t] ?? 1) * duck;
function apply() {
  if (!unlocked || wanted === current) return;
  const key = wanted; current = wanted;
  if (key !== 'none' && !players.has(key)) { const a = Object.assign(new Audio(FILES[key]), { loop: true, volume: 0 }); players.set(key, a); level.set(key, 0); }
  const to = players.get(key); if (to) { to.play().catch(() => { /* retried on the next gesture */ }); }
}
// one ticker drives crossfades (1.2 s) and ducking (fast down, slow up)
setInterval(() => {
  duck += (duckTarget - duck) * (duckTarget < duck ? 0.35 : 0.08);
  for (const [t, a] of players) {
    let l = level.get(t) ?? 0; l = t === current ? Math.min(1, l + 0.035) : Math.max(0, l - 0.035); level.set(t, l);
    a.volume = Math.max(0, Math.min(1, target(t) * l));
    if (l <= 0 && t !== current && !a.paused) { a.pause(); a.currentTime = 0; }
  }
}, 40);
function unlock() {
  if (unlocked) return; unlocked = true;
  try { ctx = new AudioContext(); } catch { /* no WebAudio: music still works */ }
  current = 'none'; apply();
}
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', () => { const p = players.get(current); if (!p) return; if (document.hidden) p.pause(); else if (unlocked) p.play().catch(() => { /* ignore */ }); });

/** music state; the old names still work: 'game' = investigation */
export function setMusic(t: Track | 'game') { wanted = t === 'game' ? 'investigation' : t; apply(); }
export const musicState = () => wanted;
export function setVolumes(music: number, effects: number, voice = voiceVol) { musicVol = music; sfxVol = effects; voiceVol = voice; }
export const voiceVolume = () => voiceVol;
/** lower the music while somebody speaks */
export function setDuck(on: boolean) { duckTarget = on ? 0.35 : 1; }

const TONES: Record<string, [number, number, number, OscillatorType]> = { // start Hz, end Hz, seconds, wave
  hover: [900, 1100, 0.04, 'sine'], click: [520, 880, 0.08, 'triangle'], close: [700, 360, 0.09, 'triangle'], reward: [660, 1320, 0.25, 'sine'], error: [240, 160, 0.16, 'sawtooth'], open: [320, 960, 0.14, 'sine'],
  alert: [880, 440, 0.32, 'square'], coin: [988, 1480, 0.12, 'triangle'], // v55 «Маскты тап»: an alarm and a collected trace
};
export function sfx(name: keyof typeof TONES | string) {
  const t = TONES[name]; if (!ctx || !t || sfxVol <= 0) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
  o.type = t[3]; o.frequency.setValueAtTime(t[0], now); o.frequency.exponentialRampToValueAtTime(t[1], now + t[2]);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime((name === 'hover' ? 0.02 : 0.07) * sfxVol, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + t[2] + 0.05);
  o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + t[2] + 0.08);
}

// ---- v54 combat sounds (synthesised, nothing to download): a shot per weapon kind, the hit tick, a brighter weak-point
// «ding», a dull deflect and a power-down when a robot falls. Throttled so an SMG burst does not stack up into noise.
let noise: AudioBuffer | null = null;
const lastAt: Record<string, number> = {};
function noiseBuf(c: AudioContext) {
  if (noise) return noise;
  noise = c.createBuffer(1, Math.round(c.sampleRate * 0.5), c.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
function burst(c: AudioContext, at: number, dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass') {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf(c); f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(at, Math.random() * 0.3); s.stop(at + dur + 0.02);
}
function tone(c: AudioContext, at: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator(), g = c.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur + 0.02);
}
export function gunSfx(kind: string) {
  const c = ctx; if (!c || sfxVol <= 0) return;
  const now = c.currentTime, gap = kind === 'hit' ? 0.045 : kind === 'bullet' ? 0.05 : 0.03;
  if (now - (lastAt[kind] ?? -1) < gap) return; lastAt[kind] = now;
  const v = sfxVol * 0.5;
  switch (kind) {
    case 'bullet': burst(c, now, 0.09, 1800, 0.8, 0.5 * v); tone(c, now, 180, 60, 0.08, 0.35 * v, 'triangle'); break; // energy pistol / SMG / rifle
    case 'pellets': burst(c, now, 0.22, 900, 0.6, 0.7 * v, 'lowpass'); tone(c, now, 120, 45, 0.18, 0.45 * v, 'triangle'); break;
    case 'rail': tone(c, now, 2400, 300, 0.35, 0.25 * v, 'sawtooth'); burst(c, now, 0.3, 3200, 2, 0.3 * v); break;
    case 'emp': tone(c, now, 300, 900, 0.22, 0.3 * v, 'square'); burst(c, now, 0.12, 600, 1, 0.3 * v); break;
    case 'melee': burst(c, now, 0.12, 2600, 3, 0.35 * v, 'highpass'); tone(c, now, 900, 2400, 0.1, 0.15 * v, 'sawtooth'); break;
    case 'gavel': burst(c, now, 0.12, 700, 0.7, 0.9 * v, 'lowpass'); tone(c, now, 160, 70, 0.22, 0.6 * v, 'triangle'); break;
    case 'hit': tone(c, now, 1900, 1500, 0.05, 0.22 * v, 'square'); break;                       // the classic hit tick
    case 'weak': tone(c, now, 2400, 2400, 0.12, 0.25 * v); tone(c, now + 0.03, 3600, 3600, 0.12, 0.18 * v); break; // weak point «ding»
    case 'deflect': tone(c, now, 700, 500, 0.06, 0.15 * v, 'triangle'); burst(c, now, 0.05, 4000, 4, 0.15 * v); break;
    case 'down': tone(c, now, 520, 70, 0.55, 0.35 * v, 'sawtooth'); burst(c, now + 0.05, 0.4, 500, 0.7, 0.35 * v, 'lowpass'); break; // robot powers down
  }
}

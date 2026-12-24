// Voice (M11): plays the pre-generated Kazakh line for a dialogue {who, text} (public/voice/<id>.ogg, made by
// tools/voice/generate.py from content/voice/script.json) and exposes the lip-sync frames of the line that is
// playing. The id is FNV-1a 32 of "who|text" (same as tools/voice/extract-script.mjs); a line spoken by another
// «who» (e.g. «… (телефонмен)») falls back to the same text. Lines without a recording simply stay silent.
import { setDuck, voiceVolume } from './audio';

interface Entry { who: string; d: number; f: string; s: string }
interface Index { fps: number; lines: Record<string, Entry>; byText: Record<string, string> }
let index: Promise<Index | null> | null = null;
let cur: { a: HTMLAudioElement; e: Entry; who: string } | null = null;

export function lineId(who: string, text: string) {
  let h = 0x811c9dc5; for (const b of new TextEncoder().encode(`${who}|${text.trim()}`)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const load = () => (index ??= fetch('voice/index.json').then(r => (r.ok ? r.json() : null)).catch(() => null));

/** start the voice of a line (stops the previous one); resolves once playback started or there is no recording */
export async function speak(who: string, text: string) {
  stopVoice();
  const idx = await load(); if (!idx) return;
  const id = idx.lines[lineId(who, text)] ? lineId(who, text) : idx.byText[text.trim()]; const e = id && idx.lines[id];
  if (!e || voiceVolume() <= 0) return;
  const a = new Audio(`voice/${id}.ogg`); a.volume = Math.min(1, voiceVolume());
  const mine = { a, e, who }; cur = mine; setDuck(true);
  a.onended = () => { if (cur === mine) { cur = null; setDuck(false); } };
  try { await a.play(); } catch { if (cur === mine) { cur = null; setDuck(false); } }
}
export function stopVoice() { if (cur) { cur.a.pause(); cur = null; } setDuck(false); }
/** the mouth right now: open 0–1, shape O/A/E/-; null when nobody speaks */
export function mouth(): { who: string; open: number; shape: string } | null {
  if (!cur || cur.a.paused) return null;
  const i = Math.floor(cur.a.currentTime * 30); const f = cur.e.f[i];
  return f === undefined ? null : { who: cur.who, open: Number(f) / 9, shape: cur.e.s[i] ?? '-' };
}
export const speaking = () => !!cur && !cur.a.paused;

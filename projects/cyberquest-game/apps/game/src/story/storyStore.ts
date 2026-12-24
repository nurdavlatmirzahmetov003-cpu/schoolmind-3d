// Story UI state shared between the chapter script (which awaits the player) and the React overlay.
// The script calls ask()/say(); the UI shows what is in the store and calls answer() when the player is done.
import { create } from 'zustand';
import { speak, stopVoice } from '../app/voice';

export interface Line { who: string; text: string; mood?: string }
export interface Objective { key: string; title: string; why: string; what: string; control: string }
export type OverlayKind = 'lesson' | 'practice' | 'sms' | 'card' | 'results' | 'pause' | 'diff' | 'inspect' | 'witness' | 'password' | 'order' | 'chat' | 'identify' | 'hack' | 'voice' | 'photo' | 'network' | 'board' | 'qte' | 'certificate';
export interface Overlay { kind: OverlayKind; data: any }
/** `photo`: a still shown as a polaroid (A20 flashback); `letter` stamps the fake letter over it; `crack` breaks it;
 *  `sepia` tints the letterboxed frame like old footage */
export interface FilmPhoto { src: string; caption: string; letter?: boolean; crack?: boolean }
/** v54 court film: the charges panel (article, name, punishment range; `on` once read, `cur` while read) and the verdict stamp */
export interface FilmLaw { items: { art: string; name: string; max: string; on: boolean; cur?: boolean }[]; verdict: string | null }
/** v54 court film: the closing card for the students */
export interface FilmLesson { title: string; points: string[]; source: string }
export interface FilmFrame { line: Line | null; title: string | null; black: number; caption: string | null; photo?: FilmPhoto | null; sepia?: boolean; /** a finished in-game film (no «animatic» label) */ cine?: boolean; law?: FilmLaw | null; lesson?: FilmLesson | null }

interface StoryState {
  active: boolean; loading: { label: string; f: number } | null;
  chapterTitle: string; tier: number;
  objective: Objective | null; step: [number, number];
  target: { x: number; z: number; label: string } | null;
  dialog: Line | null; overlay: Overlay | null;
  hint: string | null; prompt: string | null; mapOpen: boolean; paused: boolean;
  hp: number; maxHp: number; combat: boolean; dronesLeft: number; hitFlash: number;
  film: FilmFrame | null;
  /** countdown shown under the compass (chase, alarms) and a progress counter (stickers covered, cameras off…) */
  timer: { label: string; left: number } | null; counter: { label: string; n: number; total: number } | null;
  /** M7 combat HUD: weapon in the hands, boss bar, hit marker pulse, shield */
  weapon: { id: string; name: string; ammo: number; mag: number; reload: number; level: number; slot: number } | null;
  boss: { name: string; hp: number; max: number; phase: number; phases: number; note: string } | null;
  hitMark: number; weakMark: number; killMark: number; shield: number; maxShield: number; armor: number;
  set(p: Partial<StoryState>): void;
  /** resolves whatever the script is waiting for (dialog line, overlay result, film skip) */
  answer(result?: unknown): void;
  reset(): void;
}

let pending: ((v: unknown) => void) | null = null;
const initial = {
  active: false, loading: null, chapterTitle: '', tier: 1, objective: null, step: [0, 0] as [number, number], target: null,
  dialog: null, overlay: null, hint: null, prompt: null, mapOpen: false, paused: false,
  hp: 100, maxHp: 100, combat: false, dronesLeft: 0, hitFlash: 0, film: null, timer: null, counter: null,
  weapon: null, boss: null, hitMark: 0, weakMark: 0, killMark: 0, shield: 0, maxShield: 0, armor: 0,
};

export const useStory = create<StoryState>((set) => ({
  ...initial,
  set: p => set(p),
  answer(result) { const r = pending; pending = null; r?.(result); },
  reset() { pending?.(undefined); pending = null; set({ ...initial }); },
}));

const S = () => useStory.getState();
/** wait until the UI calls answer() */
export function waitAnswer<T = unknown>(): Promise<T> { return new Promise(r => { pending?.(undefined); pending = r as (v: unknown) => void; }); }

/** show dialogue lines one by one; each waits for a click / E / Space */
export async function say(lines: Line | Line[]) {
  // M11: every line is voiced (when a recording exists); skipping the line stops the voice
  for (const l of Array.isArray(lines) ? lines : [lines]) { S().set({ dialog: l }); void speak(l.who, l.text); await waitAnswer(); stopVoice(); }
  S().set({ dialog: null });
}
/** open an overlay (lesson, minigame, results…) and wait for its result */
export async function ask<T = unknown>(kind: OverlayKind, data: unknown): Promise<T> {
  S().set({ overlay: { kind, data } });
  const r = await waitAnswer<T>();
  S().set({ overlay: null });
  return r;
}

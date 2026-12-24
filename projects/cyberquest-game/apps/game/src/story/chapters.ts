// Chapter registry: which chapters are playable and how to load their script + texts (each chapter is its own chunk).
import type { ChapterRuntime } from './runtime';
import type { ChapterData, ChapterResult } from './flow';

export interface ChapterModule { data: ChapterData; run: (rt: ChapterRuntime) => Promise<ChapterResult> }
export const CHAPTERS: Record<number, () => Promise<ChapterModule>> = {
  1: async () => { const m = await import('./chapter1'); return { data: m.CH1 as unknown as ChapterData, run: m.chapter1 }; },
  2: async () => { const m = await import('./chapter2'); return { data: m.CH2, run: m.chapter2 }; },
  3: async () => { const m = await import('./chapter3'); return { data: m.CH3, run: m.chapter3 }; },
  4: async () => { const m = await import('./chapter4'); return { data: m.CH4, run: m.chapter4 }; },
  5: async () => { const m = await import('./chapter5'); return { data: m.CH5, run: m.chapter5 }; },
  6: async () => { const m = await import('./chapter6'); return { data: m.CH6, run: m.chapter6 }; },
  7: async () => { const m = await import('./chapter7'); return { data: m.CH7, run: m.chapter7 }; },
  8: async () => { const m = await import('./chapter8'); return { data: m.CH8, run: m.chapter8 }; },
  9: async () => { const m = await import('./chapter9'); return { data: m.CH9, run: m.chapter9 }; },
  10: async () => { const m = await import('./chapter10'); return { data: m.CH10, run: m.chapter10 }; },
};
export const PLAYABLE = Object.keys(CHAPTERS).map(Number);
/** signal tower restored by a chapter (tower index 0–4) */
export const TOWER_OF_CHAPTER: Record<number, number> = { 2: 0, 3: 1, 6: 2, 7: 3, 8: 4 };

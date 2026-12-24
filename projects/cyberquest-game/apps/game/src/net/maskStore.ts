// v55 · «Маскты тап» client state (what the server told this player; the role is only ever this player's own)
import { create } from 'zustand';
import MAP from './mask-map.json';

export type MaskPhase = 'lobby' | 'play' | 'council' | 'vote' | 'result' | 'end';
export interface MaskPlayer { id: string; name: string; hero: string; host: boolean; on: boolean; ready: boolean; inRound: boolean; dev: number | null; ip: string | null; cleared: boolean; caught: boolean; frozen: boolean; tasks: number }
export interface TraceMark { id: string; kind: 'tower' | 'phish' | 'lights'; place: string; x: number; z: number; time: string }
export interface Trace extends TraceMark { clue: { dev?: number; devName?: string; ipTail?: string }; near: string[] }
export interface Vote { by: string; byName: string; target: string | null; targetName: string | null; tr?: string }
export interface MaskResult { votes: Vote[]; out: string | null; outName: string | null; wasMask: boolean; lesson: string; trace?: Trace | null }
export interface MaskEnd { winner: 'town' | 'mask'; why: string; masks: { id: string; name: string; caught: boolean }[];
  mvp: { tasks: { id: string; name: string; n: number } | null; detective: { id: string; name: string; n: number } | null; fair: { id: string; name: string; n: number } | null };
  players: { id: string; name: string; role: 'mask' | 'det'; tasks: number; traces: number; caught: boolean; cleared: boolean; xp: number }[]; length: number }
export interface Question { kind: 'task' | 'phish'; st?: string; q: string; options: string[]; from?: string }
export interface Said { id: string; name: string; text: string; at: number }

export interface MaskState {
  phase: MaskPhase; round: number; min: number; defence: number; left: number; phaseLeft: number; syncedAt: number;
  towers: boolean[]; lights: boolean; players: MaskPlayer[]; traces: TraceMark[];
  council: { by: string; reason: string } | null; voted: string[]; result: MaskResult | null; end: MaskEnd | null;
  role: 'mask' | 'det' | null; allies: { id: string; name: string }[]; sab: { tower: number; phish: number; lights: number } | null; sabSyncedAt: number;
  notebook: Trace[]; question: Question | null; feedback: { ok: boolean; text: string; at: number } | null;
  frozenUntil: number; prompt: string | null; roleCardAt: number; notebookOpen: boolean; said: Said[]; shown: { by: string; trace: Trace; at: number } | null;
  myVote: string | null | undefined;
  set(p: Partial<MaskState>): void;
}
export const useMask = create<MaskState>(set => ({
  phase: 'lobby', round: 0, min: 4, defence: 30, left: 0, phaseLeft: 0, syncedAt: 0, towers: [false, false], lights: false, players: [], traces: [],
  council: null, voted: [], result: null, end: null, role: null, allies: [], sab: null, sabSyncedAt: 0, notebook: [], question: null, feedback: null,
  frozenUntil: 0, prompt: null, roleCardAt: 0, notebookOpen: false, said: [], shown: null, myVote: undefined,
  set: p => set(p),
}));
export const MASK_MAP = MAP;
export const DEVICES = MAP.devices;
export const STATION = Object.fromEntries(MAP.stations.map(s => [s.id, s])) as Record<string, (typeof MAP.stations)[number]>;
export const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
if (import.meta.env.DEV) (window as unknown as { __mask: unknown }).__mask = useMask;

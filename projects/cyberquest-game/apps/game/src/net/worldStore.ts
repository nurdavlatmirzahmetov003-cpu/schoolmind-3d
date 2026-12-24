// v55 · state of the shared-world link for the HUD (who is online, the city race, phrases).
import { create } from 'zustand';

export type WorldStatus = 'off' | 'connecting' | 'on' | 'solo' | 'offline' | 'error';
export interface WorldPeer { id: string; name: string; hero: string; host: boolean }
export interface RaceRow { id: string; name: string; hero: string; cp: number; place: number }
export interface WorldState {
  status: WorldStatus; note: string; room: string; map: string; you: { id: string; name: string; host: boolean } | null;
  peers: WorldPeer[]; phrases: string[];
  race: { cps: [number, number][]; startsAt: number; endsAt: number; next: number; finished: number } | null;
  raceRows: RaceRow[]; raceTotal: number; raceNote: string;
  set(p: Partial<WorldState>): void;
}
export const useWorld = create<WorldState>(set => ({
  status: 'off', note: '', room: '', map: '', you: null, peers: [], phrases: [], race: null, raceRows: [], raceTotal: 0, raceNote: '',
  set: p => set(p),
}));

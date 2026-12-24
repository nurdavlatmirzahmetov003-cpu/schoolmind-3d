// The chapter currently being played (if any), so the UI can read the map grid, player position and route.
import type { ChapterRuntime } from './runtime';
import type { Sandbox } from '../scenes/sandbox';

export const active: { rt: ChapterRuntime | null; sb: Sandbox | null } = { rt: null, sb: null };
/** the laser fences currently running (chapter 10 tier 1): beams (z, phase) and their clock — the demo autopilot waits for a dark beam */
export const laserState: { now: { beams: { z: number; phase: number }[]; t: () => number } | null } = { now: null };

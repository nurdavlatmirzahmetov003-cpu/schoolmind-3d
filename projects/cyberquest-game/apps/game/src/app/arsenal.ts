// Arsenal rules (M7), shared by the UI and the game: the 0–100 stats of content/game.json turned into real numbers,
// upgrade levels 1–5 and prices. No Babylon here — the lobby panels import it too.
import { content } from './content';

export type WeaponKind = 'bullet' | 'pellets' | 'rail' | 'emp' | 'melee';
export interface WeaponDef {
  id: string; name: string; kind: WeaponKind; level: number;
  /** damage per hit (per pellet for the scatter gun) */ dmg: number;
  /** shots per second */ rps: number; range: number; /** cone half-angle, radians */ spread: number;
  mag: number; reload: number; /** 0..1: how much of an enemy's armour is ignored */ pierce: number;
  pellets: number; color: string;
}

const KIND: Record<string, WeaponKind> = { pistol: 'bullet', smg: 'bullet', rifle: 'bullet', scatter: 'pellets', rail: 'rail', emp_launcher: 'emp', baton: 'melee' };
/** muzzle socket in the model (glTF metres; models point along +Z, the grip is at the origin) — from tools/blender/weapons.py */
export const MUZZLE: Record<string, [number, number, number]> = {
  pistol: [0, 0.066, 0.2], smg: [0, 0.06, 0.38], rifle: [0, 0.06, 0.74], scatter: [0, 0.065, 0.64], rail: [0, 0.058, 0.86], emp_launcher: [0, 0.09, 0.47], baton: [0, 0, 0.5],
};
const TRACER: Record<WeaponKind, string> = { bullet: '#7df9ff', pellets: '#fbbf24', rail: '#c084fc', emp: '#67e8f9', melee: '#a5f3fc' };
/** buying a weapon in the arsenal (the impulse pistol is free) */
export const WEAPON_PRICE: Record<string, { price: number; currency: 'gold' | 'diamonds' }> = {
  pistol: { price: 0, currency: 'gold' }, baton: { price: 800, currency: 'gold' }, smg: { price: 1500, currency: 'gold' }, scatter: { price: 2500, currency: 'gold' },
  rifle: { price: 3000, currency: 'gold' }, rail: { price: 60, currency: 'diamonds' }, emp_launcher: { price: 80, currency: 'diamonds' },
};
export const MAX_LEVEL = 5;
/** price of going from `level` to `level + 1` */
export const upgradeCost = (level: number): { price: number; currency: 'gold' | 'diamonds' } => level < 3 ? { price: 900 * level, currency: 'gold' } : { price: 20 * level, currency: 'diamonds' };

export function weaponDef(id: string, level = 1): WeaponDef {
  const w = content.weapons.find(x => x.id === id) ?? content.weapons[0], s = w.stats, L = Math.max(0, Math.min(MAX_LEVEL, level) - 1), kind = KIND[w.id] ?? 'bullet';
  const pellets = kind === 'pellets' ? 7 : 1;
  return {
    id: w.id, name: w.name, kind, level: L + 1, pellets, color: TRACER[kind],
    dmg: (s.damage / 12) * (1 + 0.15 * L) / (kind === 'pellets' ? 4 : 1),
    rps: (0.6 + s.rate * 0.075) * (1 + 0.06 * L),
    range: kind === 'melee' ? 2.8 : 12 + s.range * 0.85,
    spread: kind === 'melee' ? 0 : (100 - s.accuracy) * 0.0009 + (kind === 'pellets' ? 0.05 : 0),
    mag: kind === 'melee' ? Infinity : Math.round(s.magazine * (1 + 0.15 * L)),
    reload: Math.max(0.45, (2.6 - s.reload * 0.018) * (1 - 0.06 * L)),
    pierce: s.pierce / 100,
  };
}


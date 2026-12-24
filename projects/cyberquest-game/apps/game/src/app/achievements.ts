// M10 achievements: the list is data (content/achievements.json); each condition is read from the saved profile, so a
// badge can never be "given" without the matching progress. checkAchievements() returns the newly earned ones.
import data from '@content/achievements.json';
import type { Profile, Reward } from './content';
import { content } from './content';

export interface Achievement { id: string; group: string; icon: string; name: string; desc: string; cond: Cond; reward: Reward }
type Cond = { type: string; n?: number; key?: string; ids?: number[] };
export const ACHIEVEMENTS = (data as unknown as { list: Achievement[] }).list;
export const ACH_GROUPS = (data as unknown as { groups: Record<string, string> }).groups;

const starsOf = (p: Profile) => Object.values(p.chapters ?? {}).map(t => t?.stars ?? {});
/** chapter ids cleared in any tier */
const cleared = (p: Profile) => { const s = new Set<number>(); for (const t of starsOf(p)) for (const [k, v] of Object.entries(t)) if (v > 0) s.add(Number(k)); return s; };

/** [current, goal] for a condition */
export function progressOf(p: Profile, c: Cond): [number, number] {
  const n = c.n ?? 1;
  switch (c.type) {
    case 'codex': return [p.codexRead.length, n];
    case 'chapter': return [cleared(p).has(n) ? 1 : 0, 1];
    case 'chapters': return [cleared(p).size, n];
    case 'chapterSet': { const s = cleared(p), ids = c.ids ?? []; return [ids.filter(i => s.has(i)).length, ids.length]; }
    case 'stars': return [starsOf(p).reduce((a, t) => a + Object.values(t).reduce((x, v) => x + v, 0), 0), n];
    case 'tierStars': return [Math.max(0, ...starsOf(p).map(t => Object.values(t).reduce((x, v) => x + v, 0))), n];
    case 'perfect': return [starsOf(p).reduce((a, t) => a + Object.values(t).filter(v => v >= 3).length, 0), n];
    case 'tiersDone': return [starsOf(p).filter(t => (t[10] ?? 0) > 0).length, n];
    case 'stat': return [p.stats[c.key ?? ''] || 0, n];
    case 'level': return [p.level, n];
    case 'streak': return [p.loginStreak.count, n];
    case 'evidence': return [p.evidence.length, n];
    case 'companions': return [Object.keys(p.companions).length, n];
    case 'companionLevel': return [Math.max(0, ...Object.values(p.companions).map(c => c.level)), n];
    case 'weapons': return [(p.weapons ?? []).length, n];
    case 'weaponMax': return [Math.max(0, ...Object.values(p.weaponLevels ?? {})), n];
    case 'emotes': return [p.emotes.length, n];
    case 'pass': return [Math.floor(p.pass.xp / content.pass.xpPerLevel), n];
    default: return [0, n];
  }
}
export const isDone = (p: Profile, a: Achievement) => { const [v, g] = progressOf(p, a.cond); return v >= g; };

/** achievements whose condition is met but are not yet in the profile */
export function checkAchievements(p: Profile): Achievement[] {
  return ACHIEVEMENTS.filter(a => !p.achievements.includes(a.id) && isDone(p, a));
}

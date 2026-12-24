// M10 economy simulation: what a normal playthrough of one tier earns, and whether it reaches the targets of
// content/economy.json (two extra companions + a full top armour set). Usage: node tools/sim/economy-sim.mjs
// Exit code 1 when a target is missed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'content', f), 'utf8'));
const game = read('game.json'), eco = read('economy.json'), ach = read('achievements.json');
const N = eco.normalPlaythrough, C = eco.chapter;
const w = { gold: 0, diamonds: 0, tokens: 0, passXp: 0 }, src = {};
const add = (label, r, k = 1) => { for (const c of ['gold', 'diamonds', 'tokens', 'passXp']) { const v = Math.round((r[c] || 0) * k); w[c] += v; if (v) (src[label] ??= {})[c] = ((src[label] ?? {})[c] || 0) + v; } };

// story chapters (first clears); about half of them reach 3 stars at avgStars 2.2
const threeStar = Math.round(N.chapters * Math.max(0, N.avgStars - 2));
add('chapters', { gold: N.chapters * (C.first + N.avgStars * C.perStar), passXp: N.chapters * C.xpFirst, diamonds: threeStar * C.diamondsFor3Stars });
// built-in letters
for (const m of game.mail) add('mail', m.reward);
// missions
const sum = (list, k) => list.reduce((s, m) => ({ gold: s.gold + (m.reward.gold || 0), diamonds: s.diamonds + (m.reward.diamonds || 0), tokens: s.tokens + (m.reward.tokens || 0), passXp: s.passXp + (m.reward.passXp || 0) }), { gold: 0, diamonds: 0, tokens: 0, passXp: 0 });
add('daily missions', sum(game.missions.daily), N.days * N.dailyClaimRate * N.eventMissionGoldBoost);
add('weekly missions', sum(game.missions.weekly), N.weeks * N.weeklyClaimRate);
add('season missions', sum(game.missions.season.filter(m => N.seasonMissions.includes(m.id))));
// cyber pass levels reached by the XP above
const passLevel = Math.floor(w.passXp / game.pass.xpPerLevel);
for (const l of game.pass.levels) if (l.level <= passLevel) add('cyber pass', l.reward);
// achievements: a share of them on a normal run
const achGems = ach.list.reduce((s, a) => s + (a.reward.diamonds || 0), 0);
add('achievements', { diamonds: achGems * N.achievementShare });

// targets
const price = id => { const c = game.companions.find(x => x.id === id); if (c) return [c.price, c.currency]; const i = game.items.find(x => x.id === id); return [i.price, i.currency]; };
const need = { gold: 0, diamonds: 0 };
for (const id of [...eco.targets.extraCompanions, ...eco.targets.armorSet]) { const [p, cur] = price(id); need[cur] += p; }

console.log('Normal playthrough (one tier):');
for (const [k, v] of Object.entries(src)) console.log(`  ${k.padEnd(16)} ${JSON.stringify(v)}`);
console.log(`  total            gold ${w.gold} · diamonds ${w.diamonds} · tokens ${w.tokens} · pass level ${passLevel}`);
console.log(`Target (${[...eco.targets.extraCompanions, ...eco.targets.armorSet].join(', ')}): gold ${need.gold} · diamonds ${need.diamonds}`);
const ok = w.gold >= need.gold && w.diamonds >= need.diamonds;
console.log(ok ? `PASS  spare: ${w.gold - need.gold} gold, ${w.diamonds - need.diamonds} diamonds` : 'FAIL  the playthrough does not reach the target');
process.exit(ok ? 0 : 1);

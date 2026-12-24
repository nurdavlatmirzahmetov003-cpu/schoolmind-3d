// Pure server rules (no database, no network) — shared by the API (index.mjs) and the unit tests (tests/unit).
export const tierForAge = age => age <= 10 ? { group: 'child', tier: 1 } : age <= 14 ? { group: 'teen', tier: 2 } : { group: 'adult', tier: 3 };

/** leaderboard points, computed on the server from the saved profile (the client never sends a score) */
export function pointsOf(p) {
  let stars = 0; for (const t of Object.values(p.chapters || {})) for (const v of Object.values(t?.stars || {})) stars += Math.max(0, Math.min(3, Number(v) || 0));
  const n = a => Array.isArray(a) ? Math.min(a.length, 200) : 0;
  return Math.round(Math.min(stars, 90) * 100 + Math.min(n(p.evidence), 10) * 150 + Math.min(n(p.codexRead), 10) * 40 + n(p.achievements) * 25 + Math.max(0, Math.min(999, p.level || 1) - 1) * 20);
}

/** Monday of the week (local time) — the weekly race key */
export const weekOf = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

// fix G4: nickname moderation — a small profanity / impersonation filter (kk / ru / en) with leet and Latin↔Cyrillic
// look-alikes folded; existing bad nicknames are masked on the leaderboard
const FOLD = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'к': 'k', 'м': 'm', 'т': 't', 'в': 'b', 'н': 'h', 'і': 'i', 'ё': 'e' };
const BAD = ['xyй', 'xyи', 'xyё', 'пизд', 'eбaт', 'eбah', 'eбaл', 'eблah', 'бляд', 'блят', 'cyка', 'мyдaк', 'гaндoн', 'пидop', 'пидap', 'шлюx', 'fuck', 'fyck', 'shit', 'bitch', 'cunt', 'pussy', 'nigg', 'faggot', 'whore', 'slut', 'porn', 'қoтaқ', 'кoтaк', 'kotak', 'cігейін', 'admin', 'moderator', 'модератор'];
const fold = s => [...s.toLowerCase()].map(c => FOLD[c] ?? c).join('').replace(/[\s._\-*|]+/g, '');
const BAD_F = BAD.map(fold);
export const badNick = n => { const f = fold(n); return BAD_F.some(b => b.length >= 3 && f.includes(b)); };

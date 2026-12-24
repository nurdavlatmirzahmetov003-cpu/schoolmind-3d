// Course-completion certificate data (chapter 10 ending and the Profile panel). Accounts get their code from the local
// server (`POST /api/certificates`, verifiable at `GET /api/verify/<code>`); guests and the demo get a local code.
import { toHost } from './embed';
import ch10 from '@content/chapters/ch10.json';
import { content, type Profile } from './content';
import { api, useGame } from './store';
import type { CertData } from '../ui/story/Games3';

const MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const kkDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** the local code: stable for this player + tier (FNV-1a of nickname, tier and the profile creation time) */
function localCode(p: Profile, tier: number) {
  let h = 2166136261; for (const ch of `${p.nickname}|${tier}|${p.createdAt ?? 0}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return `CQ-${tier}-L${(h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7)}`;
}

export const hasCertificate = (p: Profile, tier: number) => (p.chapters[tier]?.stars?.[10] ?? 0) > 0;

export async function certificateData(tier: number): Promise<CertData> {
  const { profile: p, user } = useGame.getState();
  let code = localCode(p, tier), date = new Date();
  if (user?.mode === 'account') {
    try { const r = await api<{ code: string; issuedAt: number }>('/certificates', 'POST', { tier }); code = r.code; date = new Date(r.issuedAt); } catch { /* offline: keep the local code */ }
  }
  toHost('cq:certificate', { tier, code, name: p.nickname });
  return {
    name: p.nickname, tier: content.tiers.find(t => t.id === tier)?.name ?? `${tier}-деңгей`,
    hero: content.heroes.find(h => h.id === p.hero)?.name ?? p.hero, companion: content.companions.find(c => c.id === p.companion)?.name ?? p.companion,
    skills: (ch10 as unknown as { skills: string[] }).skills, date: kkDate(date), code,
  };
}

// Embedding bridge (M12): reports sign-in and progress to the host page and obeys its commands (see app/embed.ts).
import { useGame } from './store';
import { embedded, toHost, onHost, urlLocale } from './embed';

if (embedded) {
  const auth = () => { const u = useGame.getState().user; return { signedIn: !!u && u.mode === 'account', mode: u?.mode ?? null, nickname: u?.nickname ?? null, role: u?.role ?? null }; };
  const progress = () => {
    const p = useGame.getState().profile, chapters: Record<string, Record<string, number>> = {};
    let stars = 0; for (const [tier, c] of Object.entries(p.chapters ?? {})) { chapters[tier] = { ...(c?.stars ?? {}) }; for (const v of Object.values(c?.stars ?? {})) stars += v; }
    return { tier: p.tier, level: p.level, chapters, stars, evidence: p.evidence?.length ?? 0 };
  };
  let lastAuth = '', lastProg = '';
  const report = () => {
    const a = JSON.stringify(auth()); if (a !== lastAuth) { lastAuth = a; toHost('cq:auth', JSON.parse(a)); }
    const u = useGame.getState().user; if (!u || u.mode === 'demo') return; // nobody signed in yet, or demo (not real progress)
    const p = JSON.stringify(progress()); if (p !== lastProg) { lastProg = p; toHost('cq:progress', JSON.parse(p)); }
  };
  useGame.subscribe(report);
  // the host's language: ?locale= on start (once per signed-in player) and cq:locale later
  let localeFor = '';
  useGame.subscribe(s => { const who = s.user ? s.user.mode + s.user.nickname : ''; if (who && who !== localeFor) { localeFor = who; if (urlLocale && s.profile.settings.language !== urlLocale) s.setSettings({ language: urlLocale }); } });
  onHost('cq:locale', d => { const l = String(d.locale); if (['kk', 'ru', 'en'].includes(l)) useGame.getState().setSettings({ language: l }); });
  onHost('cq:exit', () => { const g = useGame.getState(); if (g.screen === 'game') g.go('lobby'); });
  toHost('cq:ready', { version: '0.12', locale: useGame.getState().profile.settings.language ?? 'kk' });
  report();
}
/** the lobby's «back to the site» button */
export const exitToHost = () => toHost('cq:exit');

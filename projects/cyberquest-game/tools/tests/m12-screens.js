// M12 screen sweep: every screen and panel in kk / ru / en, checking for errors, horizontal overflow, untranslated
// Kazakh text (ru / en) and controls without an accessible name. Run in the dev page console (any viewport; run it
// again after switching the preview to the phone preset):
//   await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m12-screens.js')).text())
//   await __screens()        → PASS / FAIL lines
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const KK_ONLY = /[ӘәҒғҚқҢңӨөҰұҮүҺһІі]/; // letters only Kazakh uses: a sure sign of untranslated text
  const PANELS = ['shop', 'wheel', 'pass', 'missions', 'events', 'codex', 'inventory', 'arsenal', 'heroes', 'companions', 'lab', 'wardrobe', 'profile', 'settings', 'friends', 'mail', 'chapters', 'range', 'gallery'];
  const check = (where, lang) => {
    const ui = document.getElementById('ui'), out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`overflow ${document.documentElement.scrollWidth}>${innerWidth}`);
    if (lang !== 'kk') {
      const left = []; const w = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (KK_ONLY.test(n.nodeValue) && !n.parentElement.closest('[data-no-i18n]') && n.parentElement.offsetParent !== null) left.push(n.nodeValue.trim().slice(0, 40));
      for (const el of ui.querySelectorAll('[aria-label],[placeholder],[title]')) for (const a of ['aria-label', 'placeholder', 'title']) { const v = el.getAttribute(a); if (v && KK_ONLY.test(v) && !el.closest('[data-no-i18n]')) left.push(`@${a}:${v.slice(0, 30)}`); }
      if (left.length) out.push(`untranslated ${left.length}: ${left.slice(0, 4).join(' | ')}`);
    }
    const unnamed = [...ui.querySelectorAll('button')].filter(b => b.offsetParent !== null && !b.textContent.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title'));
    if (unnamed.length) out.push(`unnamed buttons ${unnamed.length}`);
    return out.length ? `FAIL  ${where} [${lang}]  ${out.join(' · ')}` : `PASS  ${where} [${lang}]`;
  };
  window.__screens = async (langs = ['kk', 'ru', 'en']) => {
    const G = cq.game, S = () => G.getState(), res = [], errs = [];
    const onErr = e => errs.push(String(e.message ?? e.reason ?? e).slice(0, 120)); addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
    if (S().screen === 'game') { S().go('lobby'); await wait(1500); }
    if (S().user?.mode !== 'demo') { S().demo(); await wait(1500); }
    for (const lang of langs) {
      S().setSettings({ language: lang }); await wait(1200);
      res.push(check('lobby', lang));
      for (const p of PANELS) { S().open(p); await wait(450); res.push(check('panel ' + p, lang)); S().open(null); await wait(250); }
    }
    S().setSettings({ language: 'kk' }); await wait(500);
    removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr);
    res.push(errs.length ? `FAIL  page errors ${errs.length}: ${errs.slice(0, 3).join(' | ')}` : 'PASS  no page errors');
    return res;
  };
})();

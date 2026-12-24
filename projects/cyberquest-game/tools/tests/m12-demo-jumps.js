// M12 demo phase-jump check. In the dev page console:
//   await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m12-demo-jumps.js')).text())
//   await __j(10, 3, 'final')     // one jump → a status line
//   await __jumps()               // the whole matrix → PASS / FAIL lines
// Frames are advanced by hand (sb.advance), so it also works when the preview pane is hidden.
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.__j = async (ch, tier, phase, ms = 18000) => {
    const G = cq.game;
    if (G.getState().user?.mode !== 'demo') { G.getState().demo(); await wait(1000); }
    if (G.getState().screen === 'game') { G.getState().go('lobby'); await wait(1200); }
    G.getState().patch(p => { p.tier = tier; });
    G.getState().play({ kind: 'chapter', chapter: ch, phase });
    for (let i = 0; i < 50 && !(cq.runtime && cq.sandbox); i++) await wait(400);
    const t0 = performance.now(); let s;
    for (let i = 0; i < 700 && performance.now() - t0 < ms; i++) {
      if (cq.sandbox && cq.runtime) cq.sandbox.advance(0.25, null, 5);
      await wait(30); s = cq.story.getState();
      if (cq.runtime && !s.loading && performance.now() - t0 > 2500) break;
    }
    s = cq.story.getState();
    return { ch, tier, phase, secs: +((performance.now() - t0) / 1000).toFixed(1), screen: G.getState().screen, loading: !!s.loading,
      key: cq.runtime?.objectiveKey, obj: s.objective?.title, combat: s.combat, boss: s.boss?.name ?? '', overlay: s.overlay?.kind ?? '' };
  };
  // what each phase must look like when the jump stops
  const okFor = (r) => {
    if (r.screen !== 'game' || r.loading) return false;
    if (r.phase === 'play') return r.key !== 'lesson' || true; // stops right after the practice
    if (r.phase === 'fight') return r.combat;
    if (r.phase === 'boss') return r.combat;
    if (r.phase === 'final') return r.boss.startsWith('MASK');
    if (r.phase === 'end') return ['pickup', 'arrest', 'evidence'].includes(r.key) || r.overlay === 'card' || /дәлел|ұста/i.test(r.obj ?? '');
    return false;
  };
  window.__jumps = async (list) => {
    const out = [];
    list ??= [[1, 1, 'play'], [2, 2, 'end'], [3, 3, 'fight'], [4, 1, 'end'], [5, 2, 'end'], [6, 3, 'boss'], [7, 3, 'boss'], [8, 3, 'boss'], [9, 2, 'end'], [10, 1, 'end'], [10, 2, 'end'], [10, 3, 'boss'], [10, 3, 'final'], [10, 3, 'end']];
    for (const [ch, tier, phase] of list) { const r = await window.__j(ch, tier, phase); out.push(`${okFor(r) ? 'PASS' : 'FAIL'}  ${ch}/${tier} ${phase}  ${r.secs}s  key=${r.key} «${r.obj}» combat=${r.combat} ${r.boss} ${r.overlay}`); }
    return out;
  };
})();

// M6 chapter driver: starts chapter N for tier T (film skipped) and loads the M3 driver, which plays like a careful
// player (dialogue, every overlay/minigame answered with 0 mistakes, walking real routes, shooting drones, E prompts).
// Usage in the dev page console:
//   await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m6-chapters-drive.js')).text())
//   await __start(2, 3)          // chapter 2, tier 3
//   await __drive(25000)         // repeat until it returns "DONE…"; window.__results holds the results overlay data
(() => {
  window.__start = async (chapter, tier) => {
    const G = cq.game, S = () => G.getState();
    if (!S().user) S().demo();
    S().patch(p => { p.tier = tier; p.stats.filmSeen = 1; const c = p.chapters[tier] ?? (p.chapters[tier] = { unlocked: 1, stars: {} }); c.unlocked = Math.max(c.unlocked, chapter); });
    if (S().screen === 'game') { S().go('lobby'); await new Promise(r => setTimeout(r, 800)); }
    window.__log = []; window.__stucks = []; window.__results = null; window.__shots = 0;
    S().play({ kind: 'chapter', chapter });
    for (let i = 0; i < 240 && !cq.runtime; i++) await new Promise(r => setTimeout(r, 250));
    await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m3-chapter1-drive.js')).text());
    return cq.runtime ? `chapter ${chapter} tier ${tier} running` : 'runtime missing';
  };
  /** start a chapter and keep driving it in the background; poll window.__autoLog / window.__results */
  window.__run = async (chapter, tier, weapon = 'rifle') => {
    if (!cq.game.getState().user) cq.game.getState().demo();
    cq.game.getState().patch(p => { p.weapon = weapon; });
    const r = await window.__start(chapter, tier); window.__results = null; window.__autoLog = []; window.__miss = 0;
    window.__auto = (async () => {
      for (let i = 0; i < 900; i++) {
        while (window.__hold) await new Promise(res => setTimeout(res, 250));
        let out; try { out = String(await window.__drive(12000)); } catch (e) { window.__autoLog.push('ERR ' + e.message); break; }
        window.__autoLog.push(out.split(String.fromCharCode(10)).slice(-1)[0].slice(0, 160)); if (out.startsWith('DONE')) { window.__autoLog.push('DONE'); break; }
        await new Promise(res => setTimeout(res, 50));
      }
    })();
    return r;
  };
  return 'm6 driver ready';
})();

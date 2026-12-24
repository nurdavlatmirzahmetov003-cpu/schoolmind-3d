// M12 performance capture for docs/PERFORMANCE.md. In the dev page console:
//   await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m12-perf.js')).text())
//   await __perfAll()   // lobby, city day, city night, chapter 1 (night blackout), chapter 10 final boss
// Each scene: warm-up, then 40 frames rendered by hand with gl.finish() after each, so the time includes the GPU
// (works in a hidden preview pane, where requestAnimationFrame is paused). Numbers are this PC's, not a budget device.
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // v55: a scene switch can leave a half-built frame — retry a scene a few times instead of failing the whole run
  const measure = async (scene, label) => {
    for (let k = 0; k < 4; k++) { try { return await measure1(typeof scene === 'function' ? scene() : scene, label); } catch (e) { console.warn('perf retry', label, e); await wait(2000); } }
    return { scene: label, error: 'failed 4×' };
  };
  const measure1 = async (scene, label) => {
    const e = scene.getEngine(), gl = e._gl;
    for (let i = 0; i < 15; i++) { scene.render(); await wait(5); }
    let sum = 0, worst = 0, draws = 0;
    for (let i = 0; i < 40; i++) {
      e._drawCalls?.fetchNewFrame?.(); const t = performance.now(); scene.render(); gl?.finish?.(); const dt = performance.now() - t;
      sum += dt; worst = Math.max(worst, dt); draws = e._drawCalls?.current ?? draws; await wait(5);
    }
    const mem = performance.memory;
    return { scene: label, frameMs: +(sum / 40).toFixed(2), worstMs: +worst.toFixed(1), fpsEq: Math.round(1000 / (sum / 40)), drawCalls: draws,
      activeMeshes: scene.getActiveMeshes().length, tris: Math.round(scene.getActiveIndices() / 3), totalMeshes: scene.meshes.length,
      materials: scene.materials.length, textures: scene.textures.length, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
      render: `${e.getRenderWidth()}×${e.getRenderHeight()} @${e.getHardwareScalingLevel().toFixed(2)}` };
  };
  const G = () => cq.game.getState();
  const toLobby = async () => { if (G().screen === 'game') { G().go('lobby'); await wait(2500); } };
  const advance = async (s) => { for (let i = 0; i < s * 4; i++) { cq.sandbox?.advance(0.25, null, 5); await wait(40); } };
  window.__perfAll = async () => {
    const out = [];
    if (G().user?.mode !== 'demo') { G().demo(); await wait(1500); }
    await toLobby(); await wait(1500); out.push(await measure(() => cq.lobby.world.scene, 'Lobby'));
    G().setSettings({ dayNight: 'real' }); G().play({ kind: 'city' }); for (let i = 0; i < 80 && !cq.sandbox; i++) await wait(500); await wait(1500);
    const d = (await cq.district).district; d.dayNight.storyHour = 13; await advance(4); out.push(await measure(() => cq.sandbox.world.scene, 'City day 13:00'));
    d.dayNight.storyHour = 23; await advance(4); out.push(await measure(() => cq.sandbox.world.scene, 'City night 23:00'));
    d.dayNight.storyHour = null;
    await toLobby(); G().patch(p => { p.tier = 1; p.stats.filmSeen = 1; }); G().play({ kind: 'chapter', chapter: 1, phase: 'play' });
    for (let i = 0; i < 80 && !cq.runtime; i++) await wait(500); await advance(4); out.push(await measure(() => cq.sandbox.world.scene, 'Chapter 1 (blackout night)'));
    await toLobby(); G().patch(p => { p.tier = 3; }); G().play({ kind: 'chapter', chapter: 10, phase: 'final' });
    for (let i = 0; i < 80 && !cq.runtime; i++) await wait(500);
    for (let i = 0; i < 200 && !cq.story.getState().boss?.name?.startsWith('MASK'); i++) { cq.sandbox.advance(0.25, null, 5); await wait(30); }
    await advance(3); out.push(await measure(() => cq.sandbox.world.scene, 'Chapter 10 final boss'));
    await toLobby();
    return out;
  };
})();

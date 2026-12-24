// M4 helper for the dev page console. Opens the free city walk (or chapter 1 when window.__mode === 'chapter') in demo
// mode and defines:
//   __shot(name, camPos?, camTarget?, fov?, frames?)  renders a few frames and saves docs/<name>.jpg via /__dev/shot
//   __dn                                               the DayNight controller (debugHour, weather, …)
//   __free()                                           gives the camera back to the game
// Usage: await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/m4-setup.js')).text())
(async () => {
  for (let i = 0; i < 60 && !window.cq?.game; i++) await new Promise(r => setTimeout(r, 250));
  const S = () => cq.game.getState();
  if (!S().user) S().demo();
  S().patch(p => { p.stats.filmSeen = 1; });
  const chapter = window.__mode === 'chapter';
  if (!cq.sandbox?.input.enabled) S().play(chapter ? { kind: 'chapter', chapter: 1 } : { kind: 'city' });
  for (let i = 0; i < 240 && !(chapter ? cq.runtime : cq.sandbox?.input.enabled); i++) await new Promise(r => setTimeout(r, 250));
  const sb = cq.sandbox, V = sb.rig.camera.position.constructor, d = (await cq.district).district;
  window.__dn = d.dayNight; window.__district = d;
  let t = 0;
  window.__shot = async (name, p, tg, fov = 0.9, frames = 12) => {
    sb.manual = true; sb.held = true; const cam = sb.rig.camera;
    if (p) { cam.position.set(...p); cam.setTarget(new V(...tg)); cam.fov = fov; }
    for (let i = 0; i < frames; i++) { t += 1 / 30; d.update(t, 1 / 30); sb.world.scene.render(); await new Promise(r => setTimeout(r, 34)); }
    sb.world.scene.render();
    const data = cq.engine.getRenderingCanvas().toDataURL('image/jpeg', 0.85);
    const r = await fetch('/__dev/shot', { method: 'POST', body: JSON.stringify({ name, data }) });
    return r.status;
  };
  window.__free = () => sb.release();
  if (chapter) { d.setBlackout(0); cq.story.getState().set({ dialog: null }); }
  return 'ready';
})();

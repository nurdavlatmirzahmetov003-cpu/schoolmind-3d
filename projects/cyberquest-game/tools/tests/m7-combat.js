// M7 combat driver (dev page): starts a tier-3 chapter, clears the opening dialogue, spawns any enemy or boss helper in
// front of the hero and fights it with auto-aim through the real input path (virtual fire button + camera yaw/pitch).
// Usage in the dev page console:
//   eval((await import('/@fs/D:/CyberQuest-Game/tools/tests/m7-combat.js?raw')).default)
//   await __m7.start(1)                 // chapter 1, tier 3, combat-ready
//   await __m7.spawn('guard', 2, 12)    // kind, count, distance
//   await __m7.boss('echo', 16)
//   __m7.fight(6)                       // seconds of fixed-step fighting with auto-aim; returns a summary
(() => {
  const G = () => cq.game.getState(), S = () => cq.story.getState(), rt = () => cq.runtime, sb = () => cq.sandbox;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const unfreeze = () => { if (S().dialog) S().answer(); S().set({ overlay: null, dialog: null, prompt: null }); rt()?.applyFreeze?.(); sb().frozen = false; sb().input.enabled = true; };
  const ahead = (dist, spread = 0, k = 0, n = 1) => {
    const p = sb().player.motor.feet, y = sb().rig.yaw + (n > 1 ? (k / (n - 1) - 0.5) * spread : 0);
    return new p.constructor(p.x + Math.sin(y) * dist, 0, p.z + Math.cos(y) * dist);
  };
  window.__m7 = {
    async start(chapter = 1, weapon) {
      if (!G().user) G().demo();
      G().patch(p => { p.tier = 3; p.stats.filmSeen = 1; if (weapon) p.weapon = weapon; const c = p.chapters[3] ?? (p.chapters[3] = { unlocked: 1, stars: {} }); c.unlocked = Math.max(c.unlocked, chapter); });
      if (G().screen === 'game') { G().go('lobby'); await wait(800); }
      G().play({ kind: 'chapter', chapter });
      for (let i = 0; i < 240 && !rt(); i++) await wait(250);
      await wait(2500); for (let i = 0; i < 8; i++) { unfreeze(); await wait(300); }
      return rt() ? 'ready' : 'no runtime';
    },
    /** daylight, central crossing, facing east down the avenue */
    async arena(x = -2, z = 6, yaw = Math.PI / 2) {
      const d = (await cq.district).district; d.dayNight.debugHour = 16.5; d.setBlackout?.(0);
      const p = sb().player.motor.feet; sb().player.motor.teleport(new p.constructor(x, 0.3, z)); sb().rig.yaw = yaw; this.fight(0.3, { fire: false }); return 'ok';
    },
    async spawn(kind = 'fisher', n = 3, dist = 10) {
      const pts = Array.from({ length: n }, (_, k) => ahead(dist, 1.2, k, n));
      await rt().startCombat(pts, kind); unfreeze(); return rt().combat.alive;
    },
    async boss(kind = 'queen', dist = 14) {
      await rt().startCombat([], 'fisher'); const b = await rt().combat.spawnBoss(kind, ahead(dist)); unfreeze();
      S().set({ dronesLeft: rt().combat.alive }); return b.hud();
    },
    /** fixed-step fight with auto-aim at the nearest living enemy (prefers weak points when `weak`) */
    fight(seconds = 5, opt = {}) {
      const c = rt().combat, s = sb(), cam = s.rig.camera; let shots = 0; const hp0 = S().hp;
      s.input.virtual.fireHeld = opt.fire !== false;
      s.advance(seconds, () => {
        unfreeze(); if (!c) return;
        const live = c.enemies.filter(e => !e.dead && !e.invulnerable);
        const tgt = live.sort((a, b) => a.center().subtract(s.player.motor.feet).length() - b.center().subtract(s.player.motor.feet).length())[0];
        if (!tgt) return;
        const sp = tgt.spheres(), pick = opt.weak ? sp.reduce((a, b) => ((b.mul ?? 1) > (a.mul ?? 1) ? b : a)) : sp[0];
        const d = pick.c.subtract(cam.position); s.rig.yaw = Math.atan2(d.x, d.z); s.rig.pitch = Math.max(-1, Math.min(1.2, -Math.asin(d.y / d.length())));
        if (opt.strafe) s.input.virtual.moveX = Math.sin(c.t * 1.3);
        shots++;
      }, opt.render ?? 4);
      s.input.virtual.fireHeld = false; s.input.virtual.moveX = 0;
      if (!c) return 'stepped';
      return { alive: c.alive, enemies: c.enemies.map(e => `${e.kind}:${Math.max(0, Math.round(e.hp))}/${e.max}${e.dead ? '†' : ''}`).join(' '), hp: `${hp0}→${S().hp}`, weapon: S().weapon, boss: S().boss, hits: S().hitMark, kills: S().killMark };
    },
    shot() { cq.engine.setSize(1024, 768); sb().world.scene.render(); return 'ok'; },
    view(x = 1.6, y = 1.8, z = -3.2, lookY = 1.4) { cq.engine.setSize(1024, 768); sb().photo(x, y, z, lookY); return 'held — __m7.release() to continue'; },
    release() { sb().release(); },
    /** over-the-shoulder photo that frames the hero and the nearest enemy (or the boss) */
    async frame(name, back = 4.5, up = 2.0, side = 1.3) {
      const c = rt().combat, f = sb().player.motor.feet, live = c.enemies.filter(e => !e.dead);
      const tgt = (c.boss && !c.boss.dead && c.boss.root ? c.boss.root.position.add(new f.constructor(0, 2, 0)) : null) ?? live.sort((a, b) => a.center().subtract(f).length() - b.center().subtract(f).length())[0]?.center() ?? f.add(new f.constructor(0, 1.5, 5));
      const dir = tgt.subtract(f); dir.y = 0; dir.normalize(); const right = new f.constructor(-dir.z, 0, dir.x);
      const pos = f.subtract(dir.scale(back)).add(right.scale(side)); pos.y = f.y + up;
      const look = f.add(tgt).scale(0.5); look.y = Math.max(f.y + 1.2, (f.y + tgt.y) / 2);
      cq.engine.setSize(1280, 720); const d = (await cq.district).district; sb().manual = true; sb().held = true; const cam = sb().rig.camera;
      for (let i = 0; i < 8; i++) { this.t = (this.t ?? 0) + 1 / 30; d.update(this.t, 1 / 30); cam.position.copyFrom(pos); cam.setTarget(look); cam.fov = 0.85; sb().world.scene.render(); await wait(34); }
      const data = cq.engine.getRenderingCanvas().toDataURL('image/jpeg', 0.88);
      const r = await fetch('/__dev/shot', { method: 'POST', body: JSON.stringify({ name, data }) }); sb().release(); return r.status;
    },
    /** saves the 3D canvas (no DOM HUD) to docs/<name>.jpg; optional photo offset relative to the hero */
    async save(name, photo) {
      cq.engine.setSize(1280, 720); const d = (await cq.district).district; d.setBlackout?.(0);
      // the district streams city cells and lights around the camera in its own update: run it a few frames first
      for (let i = 0; i < 8; i++) { this.t = (this.t ?? 0) + 1 / 30; d.update(this.t, 1 / 30); if (photo) sb().photo(...photo); else sb().world.scene.render(); await wait(34); }
      sb().world.scene.render();
      const data = cq.engine.getRenderingCanvas().toDataURL('image/jpeg', 0.88);
      const r = await fetch('/__dev/shot', { method: 'POST', body: JSON.stringify({ name, data }) }); return r.status;
    },
  };
  return 'm7 driver ready';
})();

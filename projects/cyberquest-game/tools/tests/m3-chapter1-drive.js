// M3 end-to-end driver for Chapter 1. Start the chapter first (lobby → СТАРТ; skip the film), then run this in the
// console of the dev build. It plays like a careful player: answers dialogue, finishes lesson / practice / SMS with no
// mistakes, WALKS along AYU's route to every objective (real physics), scans points, aims and shoots drones,
// picks up the evidence and reads the results. Resumable: call window.__drive(ms) again until it returns "DONE".
(() => {
  const Vector3Like = v => v; // vectors from the page already have subtract/length
  const c = window.cq, S = () => c.story.getState(), log = (window.__log ??= []);
  let route = null, routeFor = '', stuck = 0, lastPos = null;
  const say = m => { const sb = c.sandbox, p = sb?.player.motor.feet; log.push(`[${(performance.now() / 1000).toFixed(1)}] ${m}${p ? ` @(${p.x.toFixed(1)},${p.y.toFixed(2)},${p.z.toFixed(1)})` : ''}`); };
  function step(budget) {
    const sb = c.sandbox, rt = c.runtime, s = S();
    if (!sb) return 'no sandbox';
    if (window.__holdIf && window.__holdIf(s, rt)) { window.__holdIf = null; window.__hold = true; say('HOLD'); return 'HOLD'; }
    if (s.film) { s.answer(); say('film skipped'); return 'wait'; }
    if (s.dialog) { say(`dialog ${s.dialog.who}: ${s.dialog.text.slice(0, 50)}`); s.answer(); sb.advance(0.05); return 'ok'; }
    if (s.overlay) {
      const k = s.overlay.kind; say(`overlay ${k}`);
      if (k === 'results') { window.__results = s.overlay.data; s.answer(window.__resultsChoice ?? 'lobby'); return 'DONE'; }
      if (k === 'pause') { s.set({ overlay: null, paused: false }); return 'ok'; }
      s.answer(k === 'practice' || k === 'sms' ? 0 : undefined); sb.advance(0.05); return 'ok';
    }
    if (!rt) return 'wait';
    const m = sb.player.motor, V = sb.input.virtual, feet = m.feet;
    if (s.prompt) { say(`prompt ${s.prompt}`); c.sandbox.input.trigger('interact'); sb.advance(0.1); return 'ok'; }
    // combat (M7): turn to the nearest enemy that can be hurt (weak point when it faces away, the real Clone, tower
    // supports) and hold the trigger; with nothing hittable (Echo's first phase) keep jumping over the sound waves
    const live = rt.combat ? rt.combat.enemies.filter(x => !x.dead) : [];
    if (s.combat && rt.combat && (rt.combat.alive > 0 || live.some(x => x.kind === 'support'))) {
      const hit = live.filter(x => !x.invulnerable).sort((a, b) => a.center().subtract(feet).length() - b.center().subtract(feet).length())[0];
      V.moveY = 0; V.moveX = 0;
      if (!hit) { c.sandbox.input.trigger('jump'); sb.advance(0.3, null, 6); return 'ok'; }
      const sp = hit.spheres(), weak = sp.find(q => (q.mul ?? 1) > 1), cam = sb.rig.camera.position;
      const aimAt = weak && Vector3Like(weak.c).subtract(cam).length() < Vector3Like(sp[0].c).subtract(cam).length() + 0.2 ? weak.c : sp[0].c;
      const eye = feet.add(new feet.constructor(0, 1.4, 0));
      // no clear line (a tower or cabinet in between), or several volleys without a hit: walk along the grid route first
      if (!rt.combat.sight(eye, aimAt) || (window.__miss ?? 0) >= 4) {
        window.__miss = Math.max(0, (window.__miss ?? 0) - 1);
        const path = rt.grid.route(feet, hit.root.position), nx = path[Math.min(2, path.length - 1)] ?? hit.root.position, dir = nx.subtract(feet);
        sb.rig.yaw = Math.atan2(dir.x, dir.z); V.moveY = 1; sb.advance(0.4, null, 6); V.moveY = 0; return 'ok';
      }
      const to = aimAt.subtract(cam);
      sb.rig.yaw = Math.atan2(to.x, to.z); sb.rig.pitch = -Math.atan2(to.y, Math.hypot(to.x, to.z));
      const h0 = s.hitMark; V.fireHeld = true; sb.advance(0.3, null, 6); V.fireHeld = false;
      window.__miss = S().hitMark > h0 ? 0 : (window.__miss ?? 0) + 1;
      window.__shots = (window.__shots || 0) + 1; if (window.__shots % 5 === 0) say(`combat: enemies left ${rt.combat.alive}, hp ${s.hp}${s.boss ? `, boss ${Math.round(s.boss.hp)} ph${s.boss.phase}` : ''}`);
      return 'ok';
    }
    // walk to the current target along the grid route (scan points: the nearest unchecked one)
    let tgt = s.target;
    if (!tgt) { V.moveY = 0; sb.advance(0.2, null, 6); return 'idle'; }
    const key = `${tgt.x},${tgt.z}`;
    if (routeFor !== key || !route || route.length === 0) { route = rt.grid.route(feet, { x: tgt.x, y: 0, z: tgt.z }); routeFor = key; say(`route to ${tgt.label}: ${route.length} points`); if (!route.length) return 'NO ROUTE'; }
    while (route.length > 1 && Math.hypot(route[0].x - feet.x, route[0].z - feet.z) < 1.2) route.shift();
    // M9 laser fences: wait in front of a live beam until it has just gone dark, then sprint through
    const L = window.__lasers; if (L) { const f = L.beams.find(b => feet.z > b.z && feet.z - b.z < 3.2); if (f) { const ph = (L.t() + f.phase) % 2.6; if (!(ph >= 1.4 && ph < 1.75)) { V.moveY = 0; sb.advance(0.05, null, 6); return 'ok'; } } }
    const wp = route[0], dx = wp.x - feet.x, dz = wp.z - feet.z;
    sb.rig.yaw = Math.atan2(dx, dz); V.moveX = 0; V.moveY = 1; V.sprint = Math.hypot(dx, dz) > 3;
    sb.advance(0.25, null, 15);
    if (lastPos && Math.hypot(feet.x - lastPos.x, feet.z - lastPos.z) < 0.05) { if (++stuck > 12) { say('STUCK — jumping'); window.__stucks.push(`${feet.x.toFixed(1)},${feet.z.toFixed(1)}`); if (window.__stucks.length > 8) return 'STUCK'; c.sandbox.input.trigger('jump'); stuck = 0; route = null; } } else stuck = 0;
    lastPos = { x: feet.x, z: feet.z };
    return 'ok';
  }
  // async: the chapter script continues in promise callbacks, so give it a few microtask turns after every step
  window.__stucks = window.__stucks || []; window.__yield = 0;
  /** play until pred() is true (checked before each step); returns true if reached */
  window.__driveUntil = async (pred, ms = 25000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) { if (pred()) return true; const r = step(); for (let i = 0; i < 8; i++) await null; if (r === 'DONE' || r === 'STUCK' || r === 'NO ROUTE') return pred(); }
    return pred();
  };
  window.__drive = async (ms = 25000) => {
    const t0 = performance.now(); let r = 'ok';
    while (performance.now() - t0 < ms) { r = step(); for (let i = 0; i < 8; i++) await null; if (r === 'idle' || r === 'wait' || ++window.__yield % 4 === 0) await new Promise(res => setTimeout(res, r === 'ok' ? 0 : 15)); if (r === 'DONE' || r === 'NO ROUTE' || r === 'no sandbox' || r === 'STUCK' || r === 'HOLD') break; }
    return r + '\n' + log.slice(-14).join('\n');
  };
  return 'driver ready';
})();

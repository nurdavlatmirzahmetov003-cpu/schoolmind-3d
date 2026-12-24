// hit-rate probe: a stationary guard at `dist`, the camera aimed exactly at its chest, fire held `sec` seconds
window.__acc = async (weapon = 'pistol', dist = 15, sec = 3, aimRmb = false, side = 0) => {
  const rt = cq.runtime, sb = cq.sandbox, S = cq.story.getState;
  rt.combat?.clear(); await rt.equipWeapon?.(weapon);
  const p = sb.player.motor.feet; let y = sb.rig.yaw;
  // a clear lane: the first heading with nothing solid between the chest and 2 m past the dummy
  { const eng = sb.world.scene.getPhysicsEngine(), V = p.constructor, R = new (Object.getPrototypeOf(rt.combat?.ray ?? {}).constructor ?? Object)();
    for (let k = 0; k < 24 && eng && R.hasHit !== undefined; k++) { const yy = y + k * Math.PI / 12, a = p.add(new V(0, 1.2, 0)), b = a.add(new V(Math.sin(yy) * (dist + 2), 0, Math.cos(yy) * (dist + 2)));
      eng.raycastToRef(a.add(new V(Math.sin(yy) * 0.9, 0, Math.cos(yy) * 0.9)), b, R); if (!R.hasHit) { y = yy; break; } } }
  const at = new p.constructor(p.x + Math.sin(y) * dist, 0, p.z + Math.cos(y) * dist);
  await rt.startCombat([at], 'guard'); const e = rt.combat.enemies[0];
  e.act = () => {}; e.hp = e.max = 1e6; // a dummy: stands still, never dies, never shoots
  S().set({ overlay: null, dialog: null }); sb.frozen = false; sb.input.enabled = true;
  let shots = 0, miss = []; const h0 = S().hitMark, g = rt.gun; const c0 = rt.combat, f0 = c0.fire.bind(c0);
  c0.fire = (gun, hand) => { const h = S().hitMark, ok = f0(gun, hand); if (ok) { shots++; if (S().hitMark === h) miss.push({ aimed: !!c0.aimed, cam: +sb.rig.camera.position.subtract(e.center()).length().toFixed(1) }); } return ok; };
  sb.input.virtual.fireHeld = true; sb.input.virtual.aim = aimRmb;
  sb.advance(sec, () => { if (S().dialog) S().answer(); S().set({ overlay: null, dialog: null, prompt: null }); rt.applyFreeze?.(); sb.frozen = false; sb.input.enabled = true; const c = e.center().add(sb.rig.flatRight.scale(side)), cam = sb.rig.camera, d = c.subtract(cam.position); sb.rig.yaw = Math.atan2(d.x, d.z); sb.rig.pitch = -Math.asin(d.y / d.length()); g.ammo = 99; }, 6);
  sb.input.virtual.fireHeld = false; sb.input.virtual.aim = false; c0.fire = f0;
  return { weapon, dist, shots, miss: miss.slice(0, 3), hits: S().hitMark - h0, rps: +g.def.rps.toFixed(2), spread: +g.def.spread.toFixed(4) };
};

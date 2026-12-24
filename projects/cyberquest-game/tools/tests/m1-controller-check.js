// M1 controller regression check. Open the dev build (http://127.0.0.1:5180/), enter the lobby (Demo is fine) and open Бөлімдер → «Сынақ алаңы» (or run cq.game.getState().play({kind:'arena'})) first, then run this in the console
// or through an automation tool: it drives the game at a fixed 60 Hz via the cq test hook and returns PASS/FAIL lines.
(() => {
  const c = window.cq.sandbox, m = c.player.motor, V = c.input.virtual, V3 = m.feet.constructor, out = [];
  const T = (x, y, z) => { m.teleport(new V3(x, y, z)); V.moveX = V.moveY = 0; V.sprint = V.aim = false; c.rig.yaw = Math.PI; c.advance(0.3); };
  const run = s => { let air = 0, maxY = -9; c.advance(s, () => { if (!m.grounded) air++; maxY = Math.max(maxY, m.feet.y); }); return { air, maxY }; };
  const check = (name, ok, info) => out.push(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`);
  T(-30, 0.05, 40); V.moveY = 1; c.advance(1.5); check('run speed 3.4 m/s', Math.abs(m.speed - 3.4) < 0.05, m.speed.toFixed(2));
  V.sprint = true; c.advance(1.5); check('sprint speed 5.9 m/s', Math.abs(m.speed - 5.9) < 0.05, m.speed.toFixed(2));
  c.input.trigger('crouch'); c.advance(0.2); check('slide starts from sprint', m.sliding, 'speed ' + m.speed.toFixed(2));
  c.advance(1.5); check('slide ends and stands up', !m.sliding && !m.crouching, '');
  T(-30, 0.05, 40); V.moveX = 0.7071; V.moveY = 0.7071; c.advance(1.5); check('diagonal speed equals forward speed', Math.abs(m.speed - 3.4) < 0.05, m.speed.toFixed(2));
  T(-30, 0.05, 40); const y0 = m.feet.y; c.input.trigger('jump'); V.jumpHeld = true; let r = run(1.2); V.jumpHeld = false; check('full jump ≈ 1.15–1.3 m', r.maxY - y0 > 1.1 && r.maxY - y0 < 1.3, (r.maxY - y0).toFixed(2));
  c.input.trigger('jump'); r = run(1.2); check('tap jump is lower', r.maxY - y0 > 0.3 && r.maxY - y0 < 0.8, (r.maxY - y0).toFixed(2));
  T(0, 0.05, 0); V.moveY = 1; r = run(3.2); check('climbs a 0.30 m curb without leaving the ground', m.feet.z < -9 && r.air === 0 && r.maxY > 0.28, `z=${m.feet.z.toFixed(1)} air=${r.air}`);
  T(-10, 0.05, 3); V.moveY = -1; r = run(4.5); check('walks up 12 stairs to the deck', m.feet.y > 2.1 && r.air === 0, `y=${m.feet.y.toFixed(2)} air=${r.air}`);
  V.moveY = 1; r = run(4.5); check('walks down stairs glued to the ground', m.feet.y < 0.1 && r.air === 0, `y=${m.feet.y.toFixed(2)} air=${r.air}`);
  T(-2, 0.05, 6); V.moveY = -1; r = run(2.5); check('15° ramp walkable', r.maxY > 1.2, r.maxY.toFixed(2));
  T(2.5, 0.05, 6); V.moveY = -1; r = run(2.5); check('35° ramp walkable', r.maxY > 2, r.maxY.toFixed(2));
  T(7, 0.05, 6); V.moveY = -1; r = run(2.5); check('55° ramp blocked', r.maxY < 0.5, r.maxY.toFixed(2));
  T(5, 0.05, -5); V.moveY = 1; r = run(1.5); check('0.55 m ledge blocks walking', m.feet.z > -7.6, m.feet.z.toFixed(1));
  c.input.trigger('jump'); V.jumpHeld = true; run(1.2); V.jumpHeld = false; check('…and can be jumped', m.feet.z < -8.5, m.feet.z.toFixed(1));
  T(-15, 0.05, -1); V.moveY = 1; run(1.5); check('tunnel blocks standing hero', m.feet.z > -3, m.feet.z.toFixed(1));
  c.input.trigger('crouch'); run(2.5); check('crouching passes the tunnel', m.feet.z < -5 && m.crouching, m.feet.z.toFixed(1));
  c.input.trigger('crouch'); run(0.4); check('cannot stand up under the ceiling', m.crouching, '');
  run(4); check('stands up after the tunnel', !m.crouching && m.feet.z < -10, m.feet.z.toFixed(1));
  T(21, 0.05, 20); V.moveY = 1; V.sprint = true; run(1.6); c.input.trigger('crouch'); run(1.6); check('slides under the 1.05 m beam', m.feet.z < 7.2, m.feet.z.toFixed(1));
  T(0, 0.05, 0);
  return out.join('\n');
})();

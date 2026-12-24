// S3 check (lobby weapons): run in the dev page (localhost:5180) with
//   await eval(await (await fetch('/@fs/D:/CyberQuest-Game/tools/tests/s3-arms-check.js')).text()); await __arms()
// Logs in as a guest when needed, then for every hero × stance checks that the weapon is in the hands, points the way
// the stance says and that the slung guns sit on the back. Also leaves helpers for screenshots:
//   await __armsSetup('rifle', 'kai') · __armsView(dx, dy, dz, targetY) (camera relative to the hero) · __armsFree()
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.__armsSetup = async (weapon, hero) => {
    for (let i = 0; i < 60 && !(window.cq && cq.lobby); i++) await wait(500);
    if (cq.game.getState().screen !== 'lobby') { await wait(1500); cq.game.getState().guest('Тест', 14); await wait(400); }
    cq.game.getState().patch(q => { q.tier = 3; q.weapons = ['pistol', 'rifle', 'smg', 'scatter', 'baton']; q.weapon = weapon; if (hero) q.hero = hero; });
    await wait(600);
    for (let i = 0; i < 40 && !(cq.lobby.arms?.stance && cq.lobby.hero?.id === (hero ?? cq.lobby.hero?.id)); i++) await wait(500);
    await wait(1500);
    for (let i = 0; i < 20 && (cq.lobby.arms?.hand?.grow ?? 1) < 0.99; i++) await wait(250); // the draw animation
    return cq.lobby.arms?.stance ?? null;
  };
  window.__armsView = (dx, dy, dz, ty) => {
    const sc = cq.lobby.world.scene, cam = sc.activeCamera, hp = cq.lobby.hero.root.getAbsolutePosition(), V = hp.constructor;
    window.__armsFree();
    window.__armsObs = sc.onBeforeRenderObservable.add(() => { cam.position.set(hp.x + dx, hp.y + dy, hp.z + dz); cam.setTarget(new V(hp.x, hp.y + ty, hp.z)); });
  };
  window.__armsFree = () => { if (window.__armsObs) cq.lobby.world.scene.onBeforeRenderObservable.remove(window.__armsObs); window.__armsObs = null; };
  /** weapon axis (+Z) and position in the hero's own frame */
  const local = () => {
    const a = cq.lobby.arms, h = cq.lobby.hero, inv = h.root.getWorldMatrix().clone().invert(), m = a.hand.node.getWorldMatrix(), V = m.getTranslation().constructor;
    return { dir: V.TransformNormal(V.TransformNormal(new V(0, 0, 1), m), inv), pos: V.TransformCoordinates(m.getTranslation(), inv) };
  };
  window.__arms = async () => {
    const out = [], ok = (name, pass, info) => out.push({ name, pass: !!pass, info });
    for (const hero of ['kai', 'aiko', 'ren', 'yuna']) {
      for (const [weapon, stance] of [['rifle', 'hold_2h'], ['pistol', 'hold_1h'], ['baton', 'hold_blade']]) {
        const got = await __armsSetup(weapon, hero), a = cq.lobby.arms;
        ok(`${hero}/${weapon}: stance`, got === stance, got);
        ok(`${hero}/${weapon}: in hand`, a.hand?.node.isEnabled() && a.hand.grow > 0.99, a.hand?.grow);
        ok(`${hero}/${weapon}: idle clip`, cq.lobby.hero.animator.clips.has(stance), stance);
        const { dir, pos } = local(), r = (v) => v.asArray().map(x => +x.toFixed(2));
        if (stance === 'hold_2h') ok(`${hero}/${weapon}: muzzle ahead`, dir.z > 0.5 && dir.y < 0.1, r(dir));
        if (stance === 'hold_1h') ok(`${hero}/${weapon}: muzzle down-ahead`, dir.z > 0.4 && dir.y < -0.2, r(dir));
        if (stance === 'hold_blade') ok(`${hero}/${weapon}: over the shoulder`, dir.y > 0.3 && dir.z < -0.3 && pos.y > 1.1, r(dir));
        ok(`${hero}/${weapon}: grip in front of the body`, pos.z > -0.1 && pos.y > 0.7, r(pos));
        // slung guns: muzzles up, close to the back, inside the shoulder width
        for (const b of a.back) {
          const inv = cq.lobby.hero.root.getWorldMatrix().clone().invert(), m = b.node.getWorldMatrix(), V = m.getTranslation().constructor;
          const d = V.TransformNormal(V.TransformNormal(new V(0, 0, 1), m), inv), p = V.TransformCoordinates(m.getTranslation(), inv);
          ok(`${hero}/${weapon}: back ${b.id}`, d.y > 0.8 && p.z < -0.05 && p.z > -0.3 && Math.abs(p.x) < 0.3, { d: r(d), p: r(p) });
        }
      }
    }
    __armsFree();
    const bad = out.filter(o => !o.pass);
    console.table(out);
    return { total: out.length, passed: out.length - bad.length, bad };
  };
})();

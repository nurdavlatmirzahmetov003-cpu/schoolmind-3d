// Chapter 5 «Тегін алмаз» (game scams, fake sites, QR phishing): the game hall on the avenue's east side. Tier 1 covers
// ten fake «free diamonds» QR stands along the avenue with «CLEAN» stickers; tier 2 runs the Site inspector on five web
// sites (real or fake? then find the red flags); tier 3 inspects the sites too, then races through checkpoint rings to
// the fake-site server before its signal moves (timer), and shoots down its guard drones.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import ch5 from '@content/chapters/ch5.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { useStory, type Line } from './storyStore';
import { kiosk, qrStand, checkpoint } from './props';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, line, obj, ground, type ChapterData, type ChapterResult } from './flow';

export const CH5 = ch5 as unknown as ChapterData;

/** rings every ~13 m along the walking route; the player must run through all before the timer ends */
async function chase(rt: ChapterRuntime, d: ChapterData, from: Vector3, goal: { x: number; z: number; label: string }) {
  const scene = rt.sb.world.scene, path = rt.grid.route(from, new Vector3(goal.x, 0, goal.z));
  const pts: { p: Vector3; yaw: number }[] = [];
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], L = Vector3.Distance(a, b), yaw = Math.atan2(b.x - a.x, b.z - a.z);
    for (let s = 13 - acc; s < L; s += 13) pts.push({ p: Vector3.Lerp(a, b, s / L), yaw });
    acc = (acc + L) % 13;
  }
  pts.push({ p: path[path.length - 1] ?? new Vector3(goal.x, 0, goal.z), yaw: 0 });
  const total = path.reduce((s, p, i) => i ? s + Vector3.Distance(path[i - 1], p) : 0, 0), limit = Math.round(total / 4.6 + 14);
  for (let attempt = 0; ; attempt++) {
    const rings = pts.map(r => checkpoint(scene, r.p.x, r.p.y, r.p.z, r.yaw));
    let left = limit, k = 0, failed = false;
    useStory.getState().set({ timer: { label: '⏱', left }, counter: { label: 'Сақиналар', n: 0, total: rings.length } });
    rings[0].set('#f472b6');
    const off = rt.onTick(dt => {
      left -= dt; useStory.getState().set({ timer: { label: '⏱', left: Math.max(0, left) } });
      for (const r of rings) r.mesh.rotation.z += dt * 0.8;
      if (left <= 0) failed = true;
    });
    for (; k < rings.length && !failed; k++) {
      const r = pts[k]; rings[k].set('#f472b6');
      rt.setObjective('chase', { ...obj(d, 'chase'), title: `${obj(d, 'chase').title} ${k + 1}/${rings.length}` }, { x: r.p.x, z: r.p.z, label: k === rings.length - 1 ? goal.label : `${k + 1}-сақина` }, d.hints.chase);
      await rt.until(() => failed || Math.hypot(rt.sb.player.motor.feet.x - r.p.x, rt.sb.player.motor.feet.z - r.p.z) < 2.6);
      if (failed) break;
      sparks(scene, r.p.add(new Vector3(0, 1.7, 0)), '#22d3ee', 30, 3); rings[k].mesh.setEnabled(false);
      useStory.getState().set({ counter: { label: 'Сақиналар', n: k + 1, total: rings.length } });
    }
    off(); rings.forEach(r => r.dispose()); useStory.getState().set({ timer: null, counter: null });
    if (!failed) return;
    rt.stats.mistakes++; await rt.say(line(d, 'chaseFail'));
    rt.sb.player.motor.teleport(from.add(new Vector3(0, 0.1, 0)));
  }
}

export async function chapter5(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH5, P = d.places, tier = rt.tier, scene = rt.sb.world.scene;
  await intro(rt, d, tier === 1 ? 5 : tier === 2 ? 6 : 9);
  await lesson(rt, d);
  await goTo(rt, d, 'exit', P.exit, 3);
  await goTo(rt, d, 'hall', P.hall, 3.5);
  const saule = await npc(rt, 'rp-sophia', P.saule.x, P.saule.z, Math.PI);
  saule.gesture('call'); await rt.say(line(d, 'saule'));

  if (tier === 1) {
    const pts = P.qrs as { x: number; z: number }[];
    const stands = await Promise.all(pts.map((q, i) => qrStand(scene, q.x, ground(rt, q.x, q.z), q.z + (q.z > 2 ? 0.7 : -0.7), q.z > 2 ? Math.PI : 0, i + 1)));
    rt.onDispose(() => stands.forEach(s => s.dispose()));
    await rt.say(line(d, 'qrIntro'));
    const done = pts.map(() => false), says = d.lines.qrSay as Line[];
    useStory.getState().set({ counter: { label: 'Таза QR', n: 0, total: pts.length } });
    for (let n = 0; n < pts.length; n++) {
      // the beacon always shows the nearest stand that is still dirty
      const f = rt.sb.player.motor.feet; const near = pts.map((q, i) => ({ q, i })).filter(o => !done[o.i]).sort((a, b) => Math.hypot(a.q.x - f.x, a.q.z - f.z) - Math.hypot(b.q.x - f.x, b.q.z - f.z))[0];
      rt.setObjective('qrs', obj(d, 'qrs'), { x: near.q.x, z: near.q.z, label: `QR · ${n + 1}/${pts.length}` }, d.hints.qrs);
      const i = await rt.interactAny(pts, 'E — «ТАЗА» стикерін жабыстыру', k => done[k]); done[i] = true;
      stands[i].cover(); sparks(scene, new Vector3(pts[i].x, 1.2, pts[i].z), '#4ade80', 30, 3);
      useStory.getState().set({ counter: { label: 'Таза QR', n: n + 1, total: pts.length } });
      if (n % 3 === 2) { useStory.getState().set({ hint: says[(n / 3 | 0) % says.length].text }); setTimeout(() => { if (useStory.getState().hint) useStory.getState().set({ hint: null }); }, 3500); }
    }
    useStory.getState().set({ counter: null });
    await rt.say(line(d, 'qrDone'));
  } else {
    const t = P.inspector, k = await kiosk(scene, t.x, ground(rt, t.x, t.z), t.z + 0.9, Math.PI, 'САЙТ ИНСПЕКТОРЫ', '5 сайт · лупа');
    rt.onDispose(() => k.dispose());
    await rt.say(line(d, 'inspectorIntro'));
    rt.setObjective('inspector', obj(d, 'inspector'), t, d.hints.inspector);
    await rt.interact(t.x, t.z, 'E — сайт инспекторы');
    await game(rt, d, 'sites', 'inspect', { tag: 'Сайт инспекторы', docs: d.sites });
  }

  if (tier === 3) {
    await rt.say(line(d, 'chaseIntro'));
    const from = rt.sb.player.motor.feet.clone();
    await chase(rt, d, from, P.chaseGoal);
    rt.safePoint.copyFrom(new Vector3(P.chaseGoal.x, 0.05, P.chaseGoal.z + 3));
    await rt.say(line(d, 'chaseDone'));
    await waves(rt, d, 'drones', [P.server], P.chaseGoal);
    await rt.say(line(d, 'serverDown'));
    await evidence(rt, d, P.chaseGoal);
  } else await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (QR-генератор)');
  await rt.say(line(d, 'found'));
  await rt.say(tier === 3 ? [{ who: 'Сәуле апай (телефонмен)', text: (d.lines.thanks as { text: string }[])[0].text }, (d.lines.thanks as never[])[1]] : line(d, 'thanks'));
  return finish(rt, d);
}

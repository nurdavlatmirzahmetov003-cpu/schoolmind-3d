// Chapter 10 «Бетперденің ар жағында» — the finale (evidence, incident response, the law instead of revenge).
// All tiers start in the cyber-police room in the Neon garage: Captain Arman and the Evidence board (nine evidence
// cards → Кім? Қалай? Қайда?, tiers 2–3 with the conclusion). MASK has landed his command mast on the central crossing,
// switched the city off again and holds Mira there.
//   tier 1: laser fences across the approach street → the picture-code door → MASK's drones switched off by «trust orbs»
//   tier 2: «method against method» (the police trap chat) → interrogation in 3 rounds → close 3 doors before he runs
//   tier 3: attack wave + the Clone → MASK's mech suit (3 generators feed its shield, BOLT and FROST open the core)
//           → chase to the mast top and the final QTE (the mask falls)
// Shared ending: the police hover car lands, Captain Arman arrests Damir, Mira is free, KAI's line, the city lights come
// back, fireworks, evidence №10, the closing film, the life-skill card and the certificate. Texts: content/chapters/ch10.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import ch10 from '@content/chapters/ch10.json';
import type { ChapterRuntime } from './runtime';
import { useStory, type Line } from './storyStore';
import { Relay } from './relay';
import { desk } from './chapter6';
import { sparks } from './fx';
import { MaskMech } from './maskboss';
import { lasers, trustOrbs, fireworks, lightsOn, closingFilm, solidBox, farewell, arrestFilm, type FilmShot, type FarewellLine, type FlashLine } from './finale';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, bossFight, line, obj, ground, shot, type ChapterData, type ChapterResult, type Place } from './flow';

export const CH10 = ch10 as unknown as ChapterData;
type Pt = { x: number; z: number };

/** the walkable span of the street at row z around x (scans the navigation grid both ways) */
function streetSpan(rt: ChapterRuntime, x: number, z: number) {
  const g = rt.grid, [ci, cj] = g.toCell(x, z), open = (i: number) => i >= 0 && i < g.w && g.walk[cj * g.w + i] > 0;
  let a = ci, b = ci; const max = Math.ceil(14 / g.cell);
  while (a - 1 >= ci - max && open(a - 1)) a--; while (b + 1 <= ci + max && open(b + 1)) b++;
  return { x0: g.x0 + a * g.cell - 0.3, x1: g.x0 + (b + 1) * g.cell + 0.3 };
}

/** a glowing gate across the street (the picture-code door / MASK's escape doors); `close()` drops the shutter */
function gate(rt: ChapterRuntime, p: Pt, width: number, along: 'x' | 'z', color: string, down = true) {
  const scene = rt.sb.world.scene, y = ground(rt, p.x, p.z), root = new TransformNode('gate', scene);
  root.position.set(p.x, y, p.z); if (along === 'z') root.rotation.y = Math.PI / 2;
  const frame = new PBRMaterial('gateFrame', scene); frame.albedoColor = Color3.FromHexString('#1b1d26'); frame.metallic = 0.8; frame.roughness = 0.35;
  const glow = new StandardMaterial('gateGlow', scene); glow.emissiveColor = Color3.FromHexString(color); glow.disableLighting = true; glow.alpha = 0.55; glow.alphaMode = 1;
  for (const s of [-1, 1]) { const post = MeshBuilder.CreateBox('gatePost', { width: 0.35, depth: 0.35, height: 3.4 }, scene); post.material = frame; post.parent = root; post.position.set(s * width / 2, 1.7, 0); }
  const top = MeshBuilder.CreateBox('gateTop', { width: width + 0.35, depth: 0.35, height: 0.3 }, scene); top.material = frame; top.parent = root; top.position.y = 3.4;
  const panel = MeshBuilder.CreatePlane('gatePanel', { width, height: 3.1, sideOrientation: 2 }, scene); panel.material = glow; panel.parent = root; panel.position.y = down ? 1.55 : 4.7; panel.isPickable = false;
  rt.onDispose(() => root.dispose(false, true));
  root.computeWorldMatrix(true);
  for (const sx of [-1, 1]) solidBox(rt, root, 0.4, 3.4, 0.4, new Vector3(sx * width / 2, 1.7, 0));
  const block = solidBox(rt, root, width, 3.1, 0.3, new Vector3(0, 1.55, 0)); if (!down) block.off();
  return {
    root, panel,
    async open() { for (let k = 0; k < 30; k++) { panel.position.y += 0.105; if (k % 5 === 0) sparks(scene, root.position.add(new Vector3(0, 0.2, 0)), color, 12, 3); await rt.wait(1 / 30); } panel.setEnabled(false); block.off(); },
    async close() { block.on(); panel.setEnabled(true); for (let k = 0; k < 15; k++) { panel.position.y = 4.7 - (3.15 * (k + 1)) / 15; await rt.wait(1 / 30); } sparks(scene, root.position.add(new Vector3(0, 0.2, 0)), color, 40, 5); },
  };
}

/** walk an NPC along a nav-grid route (resolves on arrival) */
async function walkTo(rt: ChapterRuntime, n: Awaited<ReturnType<typeof npc>>, to: Pt, speed = 3, stop?: () => boolean) {
  const end = new Vector3(to.x, ground(rt, to.x, to.z), to.z), path = rt.grid.route(n.root.position, end); if (!path.length) path.push(end);
  let seg = 0;
  await new Promise<void>(res => {
    const off = rt.onTick(dt => {
      let step = dt * speed;
      while (step > 0 && seg < path.length) { const b = path[seg], rest = Vector3.Distance(n.root.position, b); if (step >= rest) { n.root.position.copyFrom(b); step -= rest; seg++; } else { n.root.position.addInPlace(b.subtract(n.root.position).normalize().scale(step)); step = 0; n.face(b); } }
      n.update(dt, seg < path.length ? speed : 0);
      if (seg >= path.length || stop?.()) { off(); res(); }
    });
  });
}

export async function chapter10(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH10, P = d.places, tier = rt.tier;
  rt.district.setBlackout(0.7);
  await intro(rt, d, tier === 1 ? 10 : tier === 2 ? 11 : 14);
  await lesson(rt, d);

  // ---------------------------------------------------------------- the Evidence board (all tiers)
  const arman = await npc(rt, 'arman', P.arman.x, P.arman.z, Math.PI / 2);
  arman.gesture('call'); await rt.say(line(d, 'arman'));
  await desk(rt, P.boardDesk, 'ДӘЛЕЛДЕР ТАҚТАСЫ', '9 дәлел · MASK кім?');
  rt.setObjective('boardDesk', obj(d, 'boardDesk'), P.boardDesk, d.hints.boardDesk);
  await rt.interact(P.boardDesk.x, P.boardDesk.z, 'E — дәлелдер тақтасы');
  await game(rt, d, 'board', 'board', d.board[tier === 1 ? '1' : '2']);
  arman.gesture('respond'); await rt.say(line(d, 'boardDone'));
  arman.root.setEnabled(false);
  await goTo(rt, d, 'exit', P.exit, 3);

  // MASK's command mast on the central crossing (red until he is arrested) and Mira beside it
  const mast = await Relay.create(rt, P.mast.x, P.mast.z, 0.4, 14);
  // the avenue's parked cars next to the mast make room for MASK's stage and the arrest film's cameras (back when the
  // chapter ends; S6: 24 m — a parked taxi filled the foreground of Captain Arman's walk)
  type ParkedCar = { owner?: string; pos: { x: number; z: number }; root: { setEnabled(on: boolean): void } };
  const vs = rt.sb.vehicles as unknown as { cars: ParkedCar[] } | undefined;
  if (vs) {
    // … and the tier-3 safe point (crossing +8, −4): a car parked there blocked the camera after a revive
    const safe = { x: P.crossing.x + 8, z: P.crossing.z - 4 };
    const moved = vs.cars.filter(c => !c.owner && (Math.hypot(c.pos.x - P.mast.x, c.pos.z - P.mast.z) < 24 || Math.hypot(c.pos.x - safe.x, c.pos.z - safe.z) < 7));
    for (const c of moved) { c.root.setEnabled(false); vs.cars.splice(vs.cars.indexOf(c), 1); }
    rt.onDispose(() => { for (const c of moved) { c.root.setEnabled(true); vs.cars.push(c); } });
  }
  const mira = await npc(rt, 'mira', P.mira.x, P.mira.z, Math.PI / 2);
  let mask: Awaited<ReturnType<typeof npc>> | null = null;
  const crossing = P.crossing as Place;

  if (tier === 1) {
    await goTo(rt, d, 'laserStart', P.laserStart, 4);
    await rt.say(line(d, 'lasersIntro'));
    const fences = (P.lasers as { z: number; phase: number }[]).map(f => ({ ...f, ...streetSpan(rt, P.laserStart.x, f.z) }));
    rt.setObjective('lasers', obj(d, 'lasers'), { x: P.laserStart.x, z: P.laserGoal - 2, label: 'Дәліздің соңы' }, d.hints.lasers);
    await lasers(rt, new Vector3(P.laserStart.x, ground(rt, P.laserStart.x, P.laserStart.z), P.laserStart.z), fences, P.laserGoal);
    await rt.say(line(d, 'lasersDone'));
    const span = streetSpan(rt, P.door.x, P.door.z), door = gate(rt, { x: (span.x0 + span.x1) / 2, z: P.door.z }, Math.min(16, span.x1 - span.x0), 'x', '#a855f7');
    rt.setObjective('door', obj(d, 'door'), P.door, d.hints.door);
    await rt.interact(P.door.x, P.door.z + 1.5, 'E — сурет-код есік', 3);
    await rt.say(line(d, 'doorIntro'));
    await game(rt, d, 'doorCode', 'order', d.door);
    await door.open(); await rt.say(line(d, 'doorOpen'));
    await goTo(rt, d, 'crossing', crossing, 4);
    mask = await npc(rt, 'mask', P.mask.x, P.mask.z, Math.PI / 2);
    await rt.say(line(d, 'meetMask'));
    rt.setObjective('orbs', obj(d, 'orbs'));
    await trustOrbs(rt, mask.root.position, d.trust);
    await rt.say(line(d, 'orbsDone'));
  } else if (tier === 2) {
    await goTo(rt, d, 'crossing', crossing, 4);
    await desk(rt, P.trapDesk, 'ТҰЗАҚ ТЕРМИНАЛЫ', 'Кибер-полиция · рұқсат бар');
    await rt.say(line(d, 'trapIntro'));
    rt.setObjective('trapDesk', obj(d, 'trapDesk'), P.trapDesk, d.hints.trapDesk);
    await rt.interact(P.trapDesk.x, P.trapDesk.z, 'E — тұзақ терминалы');
    await game(rt, d, 'trap', 'chat', d.trap);
    mask = await npc(rt, 'mask', P.mask.x, P.mask.z, Math.PI / 2);
    sparks(rt.sb.world.scene, mask.root.position.add(new Vector3(0, 1, 0)), '#a855f7', 80, 6);
    await rt.say(line(d, 'trapDone'));
    await rt.say(line(d, 'interIntro'));
    await game(rt, d, 'interrogation', 'chat', d.interrogation);
    await rt.say(line(d, 'runs'));
    // three escape doors around the crossing: close them all before the timer runs out (no fail — he reopens them)
    const pts = (P.doors as Place[]).map(q => { const c = rt.grid.nearest(q.x, q.z); const v = c ? rt.grid.center(c[0], c[1]) : new Vector3(q.x, 0, q.z); return { x: v.x, z: v.z, label: q.label }; });
    const gates = (P.doors as (Place & { w: number; along: 'x' | 'z' })[]).map(q => gate(rt, q, q.w, q.along, '#f43f5e', false));
    await rt.say(line(d, 'doorsIntro'));
    let shut = [false, false, false], left = 45;
    const count = () => useStory.getState().set({ counter: { label: `Есіктер жабылды · ${Math.ceil(left)} с`, n: shut.filter(Boolean).length, total: 3 } });
    const off = rt.onTick(dt => { left -= dt; count(); });
    while (shut.some(s => !s)) {
      const next = pts.findIndex((_, i) => !shut[i]);
      rt.setObjective('doors', obj(d, 'doors'), pts[next], d.hints.doors);
      const i = await Promise.race([rt.interactAny(pts, 'E — есікті жабу', k => shut[k]), rt.until(() => left <= 0).then(() => -1)]);
      if (i < 0) { rt.stats.mistakes++; left = 45; for (const [k, g] of gates.entries()) if (shut[k]) { g.panel.position.y = 4.7; } shut = [false, false, false]; await rt.say(line(d, 'doorsLate')); continue; }
      shut[i] = true; await gates[i].close();
    }
    off(); useStory.getState().set({ counter: null });
    await rt.say(line(d, 'doorsDone'));
  } else {
    await goTo(rt, d, 'crossing', crossing, 4);
    rt.safePoint.copyFrom(new Vector3(crossing.x + 8, 0.05, crossing.z - 4)); // open part of the crossing, away from the street mouths
    await rt.say(line(d, 'waveIntro'));
    await waves(rt, d, 'wave', P.waves, crossing, 'wave', [['fisher', 'scout', 'worm'], ['scout', 'fisher', 'worm']]);
    await bossFight(rt, d, 'clone', 'clone', P.clone, 'cloneIntro', 'cloneDown');
    // phase 2: the mech suit
    rt.sb.rig.shake = 0.6; await rt.say(line(d, 'mechIntro'));
    await rt.startCombat([]);
    const c = rt.combat!, mech = new MaskMech(c, new Vector3(P.mech.x, 0, P.mech.z), P.gens);
    c.add(mech); c.boss = mech; await mech.ready;
    useStory.getState().set({ dronesLeft: c.alive });
    rt.setObjective('mech', obj(d, 'mech'), mech.gens[0] ? { x: mech.gens[0].root.position.x, z: mech.gens[0].root.position.z, label: 'Генератор' } : P.mech, d.hints.mech);
    let shown = -1;
    const offG = rt.onTick(() => { const n = mech.gens.filter(g => g.dead).length; if (n !== shown && mech.stage === 'shield') { shown = n; useStory.getState().set({ counter: { label: 'Генераторлар сөнді', n, total: mech.gens.length } }); const g = mech.gens.find(x => !x.dead); if (g) rt.setObjective('mech', obj(d, 'mech'), { x: g.root.position.x, z: g.root.position.z, label: 'Генератор' }, d.hints.mech); } });
    await rt.until(() => mech.stage !== 'shield' || !!mech.dead);
    offG(); useStory.getState().set({ counter: null });
    if (!mech.dead) {
      // BOLT marks the weak point, FROST knocks the chest plate loose
      const { Companion } = await import('../actors/companion');
      const bolt = new Companion(rt.sb.world.scene, 'kyran', rt.sb.world.shadows), frost = new Companion(rt.sb.world.scene, 'barys', rt.sb.world.shadows);
      await Promise.all([bolt.ready, frost.ready]);
      const m = mech.root.position, f = rt.sb.player.motor.feet;
      bolt.setHome(new Vector3(f.x + 1.2, f.y + 1.6, f.z - 0.8)); frost.setHome(new Vector3(f.x - 1.4, f.y, f.z + 0.6));
      const offC = rt.onTick(dt => { bolt.update(dt, m); frost.update(dt, m); }); rt.onDispose(() => { offC(); bolt.dispose(); frost.dispose(); });
      sparks(rt.sb.world.scene, bolt.root.position, '#ffb020', 40, 4); sparks(rt.sb.world.scene, frost.root.position, '#67e8f9', 40, 4);
      await rt.say(line(d, 'shieldDown'));
      // BOLT flies a beam to the chest, FROST charges and hits it
      const beam = MeshBuilder.CreateCylinder('boltBeam', { diameter: 0.08, height: 1 }, rt.sb.world.scene); const bm = new StandardMaterial('boltBeamM', rt.sb.world.scene); bm.emissiveColor = Color3.FromHexString('#ffb020'); bm.disableLighting = true; beam.material = bm; beam.isPickable = false;
      const chest = m.add(new Vector3(0, mech.size * 0.6, 0.9)), from = bolt.root.position.clone(), mid = Vector3.Center(from, chest);
      beam.position.copyFrom(mid); beam.scaling.y = Vector3.Distance(from, chest); beam.lookAt(chest); beam.rotation.x += Math.PI / 2;
      await rt.wait(0.8);
      const start = frost.root.position.clone(), hit = new Vector3(m.x, start.y, m.z).add(start.subtract(m).normalize().scale(2.6));
      for (let k = 0; k <= 20; k++) { frost.setHome(Vector3.Lerp(start, hit, k / 20)); await rt.wait(1 / 40); }
      rt.sb.rig.shake = 0.8; mech.open(); beam.dispose();
      for (let k = 0; k <= 20; k++) { frost.setHome(Vector3.Lerp(hit, start, k / 20)); await rt.wait(1 / 40); }
      await rt.say(line(d, 'coreOpen'));
      rt.setObjective('mech', obj(d, 'mech'), { x: m.x, z: m.z, label: 'MASK мех-костюмі' }, d.hints.mech);
    }
    await rt.until(() => !!mech.dead);
    await rt.until(() => !rt.combat || rt.combat.alive === 0);
    rt.endCombat();
    await rt.wait(1.5);
    await rt.say(line(d, 'mechDown'));
    // phase 3: MASK runs up his mast — chase him to its foot, climb, the final QTE
    mask = await npc(rt, 'mask', P.mech.x, P.mech.z, Math.PI);
    const top = ground(rt, P.mast.x, P.mast.z) + 12.5, m2 = mask;
    // he runs to the mast and climbs it while the hero gives chase
    // (when the hero is at the mast first — or the demo jumps ahead — he is already at the top: no long wait)
    let caught = false;
    const escape = (async () => {
      await walkTo(rt, m2, P.climb, 4.5, () => caught);
      for (let k = caught ? 30 : 0; k <= 30; k++) { m2.root.position.set(P.mast.x + 0.8, ground(rt, P.mast.x, P.mast.z) + (top - ground(rt, P.mast.x, P.mast.z)) * k / 30, P.mast.z + 0.8); await rt.wait(1 / 30); }
    })();
    rt.setObjective('climb', obj(d, 'climb'), P.climb, d.hints.climb);
    await rt.say(line(d, 'climb'));
    await rt.interact(P.climb.x, P.climb.z, 'E — мұнараға көтерілу', 2.6);
    caught = true; await escape;
    // the camera rises along the mast to the top
    const ov = { pos: new Vector3(P.mast.x + 5, ground(rt, P.mast.x, P.mast.z) + 2, P.mast.z + 5), target: mask.root.position.add(new Vector3(0, 1.4, 0)), fov: 0.9 }; rt.sb.rig.override = ov;
    for (let k = 0; k <= 45; k++) { ov.pos.y += (top + 2.5 - ov.pos.y) * 0.08; await rt.wait(1 / 30); }
    await rt.say(line(d, 'top'));
    rt.sb.rig.override = null;
    await game(rt, d, 'qte', 'qte', { ...d.qte, seconds: d.qte.seconds });
    sparks(rt.sb.world.scene, mask.root.position.add(new Vector3(0, 1.6, 0)), '#a855f7', 140, 8);
    await rt.say(line(d, 'maskFalls'));
    // he comes down; the police are waiting
    for (let k = 0; k <= 30; k++) { mask.root.position.y = top - (top - ground(rt, P.mast.x, P.mast.z)) * k / 30; await rt.wait(1 / 30); }
    mask.root.position.set(P.mask.x, ground(rt, P.mask.x, P.mask.z), P.mask.z);
  }

  // ---------------------------------------------------------------- shared ending: the arrest
  rt.setObjective('arrest', obj(d, 'arrest'));
  // S6: the arrest is one letterboxed film — the police land, the mask comes off, MASK runs and PIXEL cuts him off,
  // Captain Arman and the detective talk to him face to face, «five years ago», he is led to the car, Mira is free
  const A = P.armanArrest as Pt; arman.root.setEnabled(true); arman.root.position.set(A.x, ground(rt, A.x, A.z), A.z); arman.face(new Vector3(P.mask.x, 0, P.mask.z));
  if (mask) { mask.root.position.set(P.mask.x, ground(rt, P.mask.x, P.mask.z), P.mask.z); mask.face(arman.root.position); }
  const plain = mask ? null : await npc(rt, 'damir', P.mask.x, P.mask.z, Math.atan2(arman.root.position.x - P.mask.x, arman.root.position.z - P.mask.z));
  await arrestFilm(rt, { arman, mira, mask, damir: plain, damirAt: new Vector3(P.mask.x, 0, P.mask.z), carAt: new Vector3(P.police.x, 0, P.police.z), carYaw: -Math.PI / 2, toward: new Vector3(crossing.x, 0, crossing.z) },
    { police: line(d, 'police') as Line, unmask: d.lines.unmask as Line[], arrest: line(d, 'arrest') as Line[], mira: line(d, 'mira') as Line[], flash: d.lines.flashback as unknown as FlashLine[] });
  if (mask) mask.root.setEnabled(false);
  // MASK's module on the mast breaks loose and crashes; the mast turns cyan
  await mast.parasite.collapse(k => { rt.sb.rig.shake = Math.max(rt.sb.rig.shake, k); });
  mast.setFreed();

  // the city lights come back district by district, fireworks over the crossing
  rt.sb.rig.override = { pos: new Vector3(crossing.x + 18, 14, crossing.z + 30), target: new Vector3(crossing.x, 10, crossing.z - 20), fov: 1.0 };
  await lightsOn(rt, 0.7);
  const stopFw = fireworks(rt, new Vector3(crossing.x, ground(rt, crossing.x, crossing.z), crossing.z), 30); rt.onDispose(stopFw);
  await rt.say(line(d, 'lights'));
  rt.sb.rig.override = null;
  await rt.say(line(d, 'congrats'));
  await evidence(rt, d, P.evidence);
  await rt.say(line(d, 'found'));
  await closingFilm(rt, d.film as FilmShot[]);
  // v54 phase 6: one month later — the court (articles of the RK Criminal Code), the sentence, the cell, a card for the students
  { const { courtFilm } = await import('./court'); await courtFilm(rt, (d.lines as unknown as { court: import('./court').CourtLines }).court); }
  // the whole team — four heroes and four companions — congratulates the player on a floating stage, then «СОҢЫ»
  await farewell(rt, new Vector3(crossing.x, 0, crossing.z), d.lines.farewell as unknown as FarewellLine[], [mira.root, arman.root]);
  // the certificate follows in main.tsx once the chapter is saved as cleared (the server issues its code then)
  return finish(rt, d);
}

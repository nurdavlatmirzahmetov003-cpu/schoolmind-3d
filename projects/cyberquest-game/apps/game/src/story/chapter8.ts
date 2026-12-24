// Chapter 8 «Улы жаңарту» (malware, app permissions, worm): the robot workshop of the Neon garage, mechanic Ерлан.
// The garage robots took a fake «update» and their visors burn red. Tier 1 sorts app permissions and heals two robots
// with the official update; tier 2 unmasks the fake «Robo Update Pro» store page, stops the worm on the network map and
// heals the robots; tier 3 unmasks the page and the worm, then fights the hijacked robots (guards + «Брутфорс»), FROST
// lifts the heavy door, the «Құрт» nest falls, the virus core is hacked and its three supports shot down — the far Worm
// tower (tower 5) turns cyan. Texts: content/chapters/ch8.json.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import ch8 from '@content/chapters/ch8.json';
import type { ChapterRuntime } from './runtime';
import { sparks } from './fx';
import { Relay } from './relay';
import { desk } from './chapter6';
import { intro, lesson, goTo, game, npc, evidence, finish, waves, bossFight, towerTakedown, line, obj, ground, type ChapterData, type ChapterResult } from './flow';

export const CH8 = ch8 as unknown as ChapterData;

const glow = (rt: ChapterRuntime, hex: string) => { const m = new StandardMaterial('visor' + hex, rt.sb.world.scene); m.emissiveColor = Color3.FromHexString(hex); m.disableLighting = true; return m; };

/** two hijacked workshop robots (red visors); E installs the official update and they turn cyan */
async function heal(rt: ChapterRuntime, d: ChapterData) {
  const P = d.places, pts = P.robots as { x: number; z: number }[];
  const bots = await Promise.all(pts.map(p => npc(rt, 'robot-police', p.x, p.z, Math.PI)));
  const visors = bots.map(b => { const v = MeshBuilder.CreateBox('sickVisor', { width: 0.24, height: 0.05, depth: 0.05 }, rt.sb.world.scene); v.parent = b.root; v.position.set(0, 1.52, 0.11); v.material = glow(rt, '#ff1a3c'); v.isPickable = false; return v; });
  await rt.say(line(d, 'healIntro'));
  const done = pts.map(() => false);
  for (let n = 0; n < pts.length; n++) {
    const left = done.findIndex(x => !x);
    rt.setObjective('heal', { ...obj(d, 'heal'), title: `${obj(d, 'heal').title} ${n + 1}/${pts.length}` }, { x: pts[left].x, z: pts[left].z, label: `${left + 1}-робот` }, d.hints.heal);
    const i = await rt.interactAny(pts, 'E — ресми жаңартуды орнату', k => done[k]); done[i] = true;
    visors[i].material = glow(rt, '#22d3ee'); bots[i].gesture('respond');
    sparks(rt.sb.world.scene, new Vector3(pts[i].x, 1.5, pts[i].z), '#22d3ee', 50, 4);
    if (n === 0) await rt.say(line(d, 'healed'));
  }
}

/** the heavy steel shutter in front of the virus core; FROST lifts it */
async function heavyDoor(rt: ChapterRuntime, d: ChapterData) {
  const scene = rt.sb.world.scene, P = d.places, at = new Vector3(P.door.x, ground(rt, P.door.x, P.door.z), P.door.z);
  const steel = new PBRMaterial('doorSteel', scene); steel.albedoColor = Color3.FromHexString('#3a3f4a'); steel.metallic = 0.85; steel.roughness = 0.45;
  const door = MeshBuilder.CreateBox('heavyDoor', { width: 3.2, height: 3.0, depth: 0.25 }, scene); door.material = steel; door.position.set(at.x, at.y + 1.5, at.z); door.rotation.y = Math.PI / 2;
  const hazard = [new PBRMaterial('hazY', scene), new PBRMaterial('hazK', scene)]; hazard[0].albedoColor = Color3.FromHexString('#f2c12e'); hazard[1].albedoColor = Color3.FromHexString('#15161a'); for (const h of hazard) { h.metallic = 0.2; h.roughness = 0.6; }
  for (let i = 0; i < 8; i++) { const s = MeshBuilder.CreateBox('hazard', { width: 0.4, height: 0.22, depth: 0.27 }, scene); s.material = hazard[i % 2]; s.parent = door; s.position.set(-1.4 + i * 0.4, -1.25, 0); }
  rt.onDispose(() => door.dispose(false, true));
  await rt.say(line(d, 'doorIntro'));
  rt.setObjective('door', obj(d, 'door'), P.door, d.hints.door);
  await rt.interact(P.door.x, P.door.z, 'E — FROST-ты шақыру', 2.8);
  const { Companion } = await import('../actors/companion');
  const frost = new Companion(scene, 'barys', rt.sb.world.shadows); await frost.ready;
  frost.setHome(new Vector3(at.x - 1.6, at.y, at.z + 1.2)); frost.setMood('happy', 4);
  const off = rt.onTick(dt => frost.update(dt, door.position)); rt.onDispose(() => { off(); frost.dispose(); });
  sparks(scene, at.add(new Vector3(-1.6, 1, 1.2)), '#67e8f9', 50, 4);
  await rt.say(line(d, 'door'));
  // the shutter rises with sparks along its rails
  for (let k = 0; k < 45; k++) { door.position.y += 0.07; if (k % 6 === 0) sparks(scene, door.position.add(new Vector3(0, -1.5, 1.6)), '#ffb347', 14, 3); await rt.wait(1 / 30); }
  door.setEnabled(false);
}

export async function chapter8(rt: ChapterRuntime): Promise<ChapterResult> {
  const d = CH8, P = d.places, tier = rt.tier;
  await intro(rt, d, tier === 1 ? 6 : tier === 2 ? 8 : 12);
  await lesson(rt, d);
  await goTo(rt, d, 'workshop', P.workshop, 3);
  const erlan = await npc(rt, 'face-male', P.erlan.x, P.erlan.z, 0);
  erlan.gesture('call'); await rt.say(line(d, 'erlan'));

  if (tier === 1) {
    await desk(rt, P.permDesk, 'РҰҚСАТТАР', '6 қосымша · қауіпті ме?');
    await rt.say(line(d, 'permIntro'));
    rt.setObjective('permDesk', obj(d, 'permDesk'), P.permDesk, d.hints.permDesk);
    await rt.interact(P.permDesk.x, P.permDesk.z, 'E — рұқсат сұрыптаушы');
    await game(rt, d, 'perms', 'practice', { items: d.perms, tier: 1 });
  } else {
    await desk(rt, P.appDesk, 'ҚОСЫМША ЗЕРТХАНАСЫ', 'Robo Update Pro · тексеру');
    await rt.say(line(d, 'appIntro'));
    rt.setObjective('appDesk', obj(d, 'appDesk'), P.appDesk, d.hints.appDesk);
    await rt.interact(P.appDesk.x, P.appDesk.z, 'E — қосымша зертханасы');
    await game(rt, d, 'apps', 'inspect', { tag: 'Қосымша зертханасы', docs: [d.apps] });
    await desk(rt, P.netDesk, 'ЖЕЛІ КАРТАСЫ', '«Құрт» вирусы · 8 түйін');
    await rt.say(line(d, 'netIntro'));
    rt.setObjective('netDesk', obj(d, 'netDesk'), P.netDesk, d.hints.netDesk);
    await rt.interact(P.netDesk.x, P.netDesk.z, 'E — желі картасы');
    await game(rt, d, 'network', 'network', d.network);
  }

  if (tier === 3) {
    const relay = await Relay.create(rt, P.relay.x, P.relay.z, 0, 7.4); // the virus core mast fits under the garage roof
    rt.safePoint.copyFrom(new Vector3(P.workshop.x, 0.05, P.workshop.z));
    await rt.say(line(d, 'fightIntro'));
    await waves(rt, d, 'drones', P.waves, P.workshop, 'wave', [['guard', 'guard', 'brute'], ['brute', 'guard', 'guard']]);
    await heavyDoor(rt, d);
    await bossFight(rt, d, 'nest', 'nest', P.nest, 'nestIntro', 'nestDown');
    await rt.say(line(d, 'hackIntro'));
    rt.setObjective('hack', obj(d, 'hack'), P.terminal, d.hints.hack);
    await rt.interact(P.terminal.x, P.terminal.z, 'E — ядро терминалы', 2.6);
    await game(rt, d, 'hack', 'hack', d.hack);
    await towerTakedown(rt, d, 'supports', relay.parasite, P.supports, 'supportsIntro', 'collapse');
    relay.setFreed(); rt.district.towers.setState(4, 'restored');
    await evidence(rt, d, P.evidenceTower);
  } else {
    await heal(rt, d);
    await evidence(rt, d, P.evidence, 'pickup', 'E — дәлелді алу (жаңарту сервері)');
  }
  await rt.say(line(d, 'found'));
  if (tier !== 3) erlan.gesture('wave');
  await rt.say(line(d, 'thanks'));
  return finish(rt, d);
}

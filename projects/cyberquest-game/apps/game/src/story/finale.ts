// M9 finale set pieces used by chapter 10:
//   lasers()      — MASK's laser fences across the approach street (tier 1): beams blink on and off; touching a live
//                   beam only sends you back to the start of the fence line (no damage)
//   trustOrbs()   — MASK's drones hover around him; every safety rule PIXEL's quiz gets right sends a «trust orb» that
//                   switches one drone off (tier 1)
//   policeArrive()/arrest() — Captain Arman's police hover car lands with flashing lights; MASK is arrested, Mira is free
//   arrestFilm()  — S6: all of that as one letterboxed film (MASK tries to run, PIXEL cuts him off, face-to-face talk)
//   fireworks()   — rockets and bursts over the crossing (cyan, violet, gold)
//   lightsOn()    — the city lights come back district by district, every tower turns cyan
//   closingFilm() — the closing film animatic: camera shots over the saved city with timed lines
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { ChapterRuntime } from './runtime';
import { useStory, waitAnswer, type Line } from './storyStore';
import { sparks, sparkTexture, disposeKeepTexture } from './fx';
import { ground } from './flow';
import { laserState } from './active';
import { setMusic } from '../app/audio';
import { musicHold } from '../app/musicDirector';
import { Hero, type HeroId } from '../actors/hero';
import { Companion, COMPANION_SPECS, type CompanionId, type Mood } from '../actors/companion';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';

/** fix B2: an invisible static box collider (doors, the police car) that can be switched on and off */
export function solidBox(rt: ChapterRuntime, parent: TransformNode, w: number, h: number, d: number, at: Vector3) {
  const scene = rt.sb.world.scene, box = MeshBuilder.CreateBox('solid', { width: w, height: h, depth: d }, scene);
  box.parent = parent; box.position.copyFrom(at); box.isVisible = false; box.isPickable = false;
  let agg: PhysicsAggregate | null = null; const saved = new Map<number, number>();
  // the nav grid must know about the box too, otherwise routes (hints, the test driver, enemies) lead straight into it
  const cells = () => { box.computeWorldMatrix(true); const b = box.getBoundingInfo().boundingBox, g = rt.grid, out: number[] = [];
    const [i0, j0] = g.toCell(b.minimumWorld.x, b.minimumWorld.z), [i1, j1] = g.toCell(b.maximumWorld.x, b.maximumWorld.z);
    for (let j = Math.max(0, j0); j <= Math.min(g.h - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(g.w - 1, i1); i++) out.push(j * g.w + i); return out; };
  const on = () => {
    if (agg) return; box.computeWorldMatrix(true);
    if (scene.getPhysicsEngine()) agg = new PhysicsAggregate(box, PhysicsShapeType.BOX, { mass: 0, friction: 0.6 }, scene);
    for (const k of cells()) { if (!saved.has(k)) saved.set(k, rt.grid.walk[k]); rt.grid.walk[k] = 0; }
  };
  const off = () => { agg?.dispose(); agg = null; for (const [k, v] of saved) rt.grid.walk[k] = v; saved.clear(); };
  rt.onDispose(() => { off(); box.dispose(); });
  on(); return { on, off };
}

const glow = (scene: Scene, name: string, hex: string, alpha = 1) => { const m = new StandardMaterial(name, scene); m.emissiveColor = Color3.FromHexString(hex); m.disableLighting = true; m.alpha = alpha; if (alpha < 1) m.alphaMode = 1; return m; };

// ---------------------------------------------------------------- laser fences
export async function lasers(rt: ChapterRuntime, start: Vector3, fences: { z: number; x0: number; x1: number; phase: number }[], goalZ: number) {
  const scene = rt.sb.world.scene, on = glow(scene, 'laserOn', '#ff1a3c'), off = glow(scene, 'laserOff', '#3a0a14', 0.35);
  const beams: { meshes: Mesh[]; z: number; x0: number; x1: number; phase: number; live: boolean }[] = [];
  for (const f of fences) {
    const y0 = ground(rt, (f.x0 + f.x1) / 2, f.z), meshes: Mesh[] = [];
    for (const [k, h] of [0.35, 0.8, 1.3].entries()) {
      const b = MeshBuilder.CreateCylinder('laser', { diameter: 0.04, height: f.x1 - f.x0, tessellation: 6 }, scene); b.rotation.z = Math.PI / 2;
      b.position.set((f.x0 + f.x1) / 2, y0 + h, f.z); b.material = on; b.isPickable = false; meshes.push(b); void k;
    }
    for (const x of [f.x0, f.x1]) { const p = MeshBuilder.CreateBox('laserPost', { width: 0.25, depth: 0.25, height: 1.6 }, scene); p.position.set(x, y0 + 0.8, f.z); p.material = glow(scene, 'laserPost', '#2b0d18'); meshes.push(p); }
    beams.push({ meshes, ...f, live: true });
  }
  let t = 0, resets = 0;
  laserState.now = { beams, t: () => t }; // the demo autopilot (and the test driver) wait for a dark beam
  if (import.meta.env.DEV) (window as any).__lasers = laserState.now;
  const off2 = rt.onTick(dt => {
    t += dt; const feet = rt.sb.player.motor.feet;
    for (const b of beams) {
      const live = ((t + b.phase) % 2.6) < 1.4; if (live !== b.live) { b.live = live; for (const m of b.meshes.slice(0, 3)) m.material = live ? on : off; }
      if (live && Math.abs(feet.z - b.z) < 0.35 && feet.x > b.x0 && feet.x < b.x1 && feet.y - ground(rt, feet.x, feet.z) < 1.3) {
        resets++; rt.stats.mistakes += resets <= 2 ? 1 : 0; sparks(scene, feet.add(new Vector3(0, 0.9, 0)), '#ff1a3c', 40, 3);
        rt.sb.player.motor.teleport(start.add(new Vector3(0, 0.1, 0)));
        useStory.getState().set({ hint: 'Лазер жанып тұрғанда өтпе! Сөнгенін күт те, жүгіріп өт.' }); setTimeout(() => useStory.getState().set({ hint: null }), 3000);
      }
    }
  });
  await rt.until(() => rt.sb.player.motor.feet.z < goalZ);
  off2(); for (const b of beams) for (const m of b.meshes) m.dispose();
  laserState.now = null; if (import.meta.env.DEV) (window as any).__lasers = null;
}

// ---------------------------------------------------------------- trust orbs
export async function trustOrbs(rt: ChapterRuntime, around: Vector3, quiz: unknown[]) {
  const scene = rt.sb.world.scene, c = await LoadAssetContainerAsync('models-opt/drone.glb', scene), drones: TransformNode[] = [];
  for (let i = 0; i < 3; i++) {
    const inst = c.instantiateModelsToScene(n => `${n}_t${i}`, false, { doNotInstantiate: true }); const r = new TransformNode('trustDrone', scene);
    const m = inst.rootNodes[0] as TransformNode; m.parent = r; m.scaling.scaleInPlace(1.6); for (const g of inst.animationGroups) g.start(true);
    r.position.copyFrom(around.add(new Vector3(Math.cos(i * 2.1) * 4, 3 + i * 0.4, Math.sin(i * 2.1) * 4))); drones.push(r);
  }
  let t = 0; const off = rt.onTick(dt => { t += dt; drones.forEach((d, i) => { if (!d.isDisposed()) { d.position.y += Math.sin(t * 2 + i) * dt * 0.4; d.rotation.y += dt * 0.6; } }); });
  rt.stats.mistakes += await rt.ask<number>('practice', { items: quiz, tier: rt.tier });
  // one orb per drone, launched from PIXEL
  for (const d of drones) {
    const orb = MeshBuilder.CreateSphere('trustOrb', { diameter: 0.5, segments: 16 }, scene); orb.material = glow(scene, 'trustOrb', '#67e8f9');
    const from = rt.sb.player.motor.feet.add(new Vector3(-0.8, 2, 0)), to = d.position.clone();
    for (let k = 0; k <= 20; k++) { orb.position.copyFrom(Vector3.Lerp(from, to, k / 20)); orb.position.y += Math.sin(k / 20 * Math.PI) * 1.5; await rt.wait(1 / 40); }
    sparks(scene, to, '#67e8f9', 80, 6); sparks(scene, to, '#ffffff', 30, 4); orb.dispose(); d.dispose(false, true);
  }
  off(); c.dispose();
}

// ---------------------------------------------------------------- police + arrest
export async function policeArrive(rt: ChapterRuntime, at: Vector3, yaw: number) {
  const scene = rt.sb.world.scene, c = await LoadAssetContainerAsync('models-opt/car-hover.glb', scene);
  const inst = c.instantiateModelsToScene(n => `${n}_police`, true, { doNotInstantiate: true }); const root = new TransformNode('policeCar', scene);
  const m = inst.rootNodes[0] as TransformNode; m.parent = root; m.rotation.y = Math.PI; root.rotation.y = yaw;
  const red = glow(scene, 'polRed', '#ff2d55'), blue = glow(scene, 'polBlue', '#3b82f6');
  const bar = [MeshBuilder.CreateBox('polBarR', { width: 0.5, height: 0.12, depth: 0.22 }, scene), MeshBuilder.CreateBox('polBarB', { width: 0.5, height: 0.12, depth: 0.22 }, scene)];
  bar[0].material = red; bar[1].material = blue; bar.forEach((b, i) => { b.parent = root; b.position.set(i ? 0.28 : -0.28, 1.5, 0); });
  const lr = new PointLight('polLightR', new Vector3(-0.3, 1.8, 0), scene), lb = new PointLight('polLightB', new Vector3(0.3, 1.8, 0), scene); lr.parent = lb.parent = root;
  lr.diffuse = Color3.FromHexString('#ff2d55'); lb.diffuse = Color3.FromHexString('#3b82f6'); lr.range = lb.range = 14;
  const gy = ground(rt, at.x, at.z); root.position.set(at.x, gy + 18, at.z);
  let t = 0; const off = rt.onTick(dt => { t += dt; const a = Math.floor(t * 4) % 2 === 0; lr.intensity = a ? 30 : 0; lb.intensity = a ? 0 : 30; red.alpha = a ? 1 : 0.3; blue.alpha = a ? 0.3 : 1; });
  for (let k = 0; k <= 60; k++) { const f = k / 60; root.position.y = gy + 0.6 + 17.4 * (1 - f) * (1 - f); await rt.wait(1 / 30); }
  rt.onDispose(() => { off(); root.dispose(false, true); lr.dispose(); lb.dispose(); c.dispose(); });
  { const { min, max } = m.getHierarchyBoundingVectors(true), sz = max.subtract(min), mid = min.add(max).scale(0.5).subtract(root.position);
    // world box → local (root is rotated about Y only): use the larger horizontal size on both axes for a safe footprint
    const foot = Math.max(sz.x, sz.z); solidBox(rt, root, foot * 0.55, Math.max(1, sz.y * 0.8), foot, new Vector3(0, mid.y, 0)); }
  return root;
}

// ---------------------------------------------------------------- fireworks
function burst(scene: Scene, at: Vector3, hex: string, count = 420) {
  const ps = new ParticleSystem('fw', count, scene); ps.particleTexture = sparkTexture(scene); ps.emitter = at.clone();
  ps.createSphereEmitter(0.5, 1); const c = Color4.FromHexString(hex + 'ff');
  ps.color1 = c; ps.color2 = new Color4(1, 1, 1, 1); ps.colorDead = new Color4(c.r, c.g, c.b, 0);
  ps.minSize = 0.9; ps.maxSize = 2.0; ps.minLifeTime = 1.4; ps.maxLifeTime = 2.6; ps.minEmitPower = 18; ps.maxEmitPower = 30; ps.updateSpeed = 0.02;
  ps.gravity = new Vector3(0, -4, 0); ps.blendMode = ParticleSystem.BLENDMODE_ADD; ps.manualEmitCount = count; ps.targetStopDuration = 3; disposeKeepTexture(ps); ps.start();
  const l = new PointLight('fwLight', at.clone(), scene); l.diffuse = Color3.FromHexString(hex); l.intensity = 120; l.range = 80;
  let k = 0; const o = scene.onBeforeRenderObservable.add(() => { k++; l.intensity = Math.max(0, 120 - k * 3); if (l.intensity <= 0) { scene.onBeforeRenderObservable.remove(o); l.dispose(); } });
}
export function fireworks(rt: ChapterRuntime, center: Vector3, seconds = 16) {
  const scene = rt.sb.world.scene, colors = ['#22d3ee', '#a855f7', '#fbbf24', '#f472b6', '#4ade80'];
  let t = 0, next = 0;
  const off = rt.onTick(dt => {
    t += dt; next -= dt; if (t > seconds) { off(); return; }
    if (next <= 0) {
      next = 0.35 + Math.random() * 0.5;
      const at = center.add(new Vector3((Math.random() - 0.5) * 60, 45 + Math.random() * 35, (Math.random() - 0.5) * 50 - 20));
      // the rocket trail, then the burst
      const trail = MeshBuilder.CreateSphere('rocket', { diameter: 0.4, segments: 6 }, scene); trail.material = glow(scene, 'rocket', '#fff3c4'); trail.position.set(at.x, center.y, at.z);
      const col = colors[Math.floor(Math.random() * colors.length)]; let k = 0;
      const o = scene.onBeforeRenderObservable.add(() => { k++; trail.position.y += (at.y - center.y) / 40; if (k >= 40) { scene.onBeforeRenderObservable.remove(o); trail.dispose(); burst(scene, at, col); if (Math.random() < 0.4) burst(scene, at.add(new Vector3(4, 3, 0)), colors[(colors.indexOf(col) + 2) % colors.length], 220); } });
    }
  });
  return off;
}

// ---------------------------------------------------------------- the city lights come back
export async function lightsOn(rt: ChapterRuntime, from = 1) {
  for (let i = 0; i < 5; i++) { rt.district.towers.setState(i, 'restored'); await rt.wait(0.35); }
  for (let k = 0; k <= 40; k++) { rt.district.setBlackout(from * (1 - k / 40)); await rt.wait(0.08); }
}

// ---------------------------------------------------------------- closing film (animatic)
export interface FilmShot { from: [number, number, number]; to: [number, number, number]; look: [number, number, number]; lines: Line[]; fov?: number }
export async function closingFilm(rt: ChapterRuntime, shots: FilmShot[]) {
  const ov = { pos: new Vector3(), target: new Vector3(), fov: 0.8 }; rt.sb.rig.override = ov; setMusic('credits'); musicHold(true);
  try {
    for (const s of shots) {
      let t = 0; ov.fov = s.fov ?? 0.8; ov.target.set(...s.look);
      const off = rt.onTick(dt => { t += dt; const f = Math.min(1, t / 9); Vector3.LerpToRef(new Vector3(...s.from), new Vector3(...s.to), f * f * (3 - 2 * f), ov.pos); });
      ov.pos.set(...s.from);
      await rt.say(s.lines); off();
    }
  } finally { rt.sb.rig.override = null; musicHold(false); }
}

// ---------------------------------------------------------------- farewell: the whole team says goodbye
// Owner request: «біздің 4 персонаждар мен көмекшілер барлығы шығып құттықтап қоштассын» — and «not in the middle of
// the road: a beautiful backdrop, fireworks and confetti behind, ending with a film-like "СОҢЫ"». The team stands on a
// floating neon stage above the crossing, the night city and the fireworks behind them, confetti falling; each one
// steps up with its own gesture / emotion and line, everybody dances and waves, then the camera pulls back and the
// film title «СОҢЫ» closes the story.
export interface FarewellLine extends Line { by: string; gesture?: string; emoji?: string; companionMood?: Mood }

/** confetti: small spinning paper quads in the five brand colours, falling over the stage */
function confetti(scene: Scene, at: Vector3, size: number) {
  const tex = new DynamicTexture('confettiTex', 16, scene, false), c = tex.getContext() as CanvasRenderingContext2D;
  c.fillStyle = '#fff'; c.fillRect(2, 5, 12, 6); tex.hasAlpha = true; tex.update();
  const ps = new ParticleSystem('confetti', 1400, scene); ps.particleTexture = tex;
  const box = ps.createBoxEmitter(new Vector3(-0.6, -1, -0.6), new Vector3(0.6, -0.4, 0.6), new Vector3(-size, 0, -size), new Vector3(size, 0.5, size)); void box;
  ps.emitter = at.clone(); ps.emitRate = 260; ps.minSize = 0.09; ps.maxSize = 0.18; ps.minLifeTime = 4; ps.maxLifeTime = 6;
  ps.minEmitPower = 0.4; ps.maxEmitPower = 1.2; ps.gravity = new Vector3(0, -0.9, 0); ps.minAngularSpeed = -6; ps.maxAngularSpeed = 6;
  ps.addColorGradient(0, Color4.FromHexString('#22d3eeff'), Color4.FromHexString('#f472b6ff'));
  ps.addColorGradient(0.5, Color4.FromHexString('#fbbf24ff'), Color4.FromHexString('#a855f7ff'));
  ps.addColorGradient(1, Color4.FromHexString('#4ade80ff'), Color4.FromHexString('#ffffff00'));
  ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.start();
  return () => { ps.stop(); setTimeout(() => { ps.dispose(); }, 6500); };
}

/** the stage: a glowing disc with neon rings, an arch behind the row, light pillars and a banner */
function stage(scene: Scene, at: Vector3, yaw: number) {
  const root = new TransformNode('farewellStage', scene); root.position.copyFrom(at); root.rotation.y = yaw;
  const disc = MeshBuilder.CreateCylinder('stageDisc', { diameter: 11, height: 0.35, tessellation: 64 }, scene); disc.parent = root; disc.position.y = -0.175;
  const dm = new StandardMaterial('stageDiscMat', scene); dm.diffuseColor = Color3.FromHexString('#101433'); dm.specularColor = new Color3(0.4, 0.4, 0.6); dm.emissiveColor = Color3.FromHexString('#0b0f2a'); disc.material = dm;
  const rings: Mesh[] = [];
  for (const [d, hex, y] of [[11.1, '#22d3ee', 0.01], [8.4, '#a855f7', 0.02], [5.6, '#f472b6', 0.03]] as [number, string, number][]) {
    const r = MeshBuilder.CreateTorus('stageRing', { diameter: d, thickness: 0.08, tessellation: 96 }, scene); r.parent = root; r.position.y = y; r.material = glow(scene, 'stageRing' + hex, hex); rings.push(r);
  }
  // the arch behind the row and two light pillars
  const arch = MeshBuilder.CreateTorus('stageArch', { diameter: 9.2, thickness: 0.16, tessellation: 96 }, scene); arch.parent = root; arch.rotation.x = Math.PI / 2; arch.position.set(0, 0, 1.6); arch.material = glow(scene, 'stageArch', '#22d3ee');
  const arch2 = MeshBuilder.CreateTorus('stageArch2', { diameter: 10.2, thickness: 0.07, tessellation: 96 }, scene); arch2.parent = root; arch2.rotation.x = Math.PI / 2; arch2.position.set(0, 0, 1.75); arch2.material = glow(scene, 'stageArch2', '#f472b6');
  const beamMat = new StandardMaterial('stageBeam', scene); beamMat.emissiveColor = new Color3(0.35, 0.8, 1); beamMat.disableLighting = true; beamMat.alpha = 0.18; beamMat.backFaceCulling = false;
  for (const x of [-4.8, 4.8]) { const b = MeshBuilder.CreateCylinder('stageBeam', { diameterTop: 1.4, diameterBottom: 0.25, height: 30, tessellation: 16, cap: 0 }, scene); b.parent = root; b.position.set(x, 15, 1.2); b.material = beamMat; }
  // banner: brand mark + «РАХМЕТ, ДЕТЕКТИВ!» glowing above the arch
  const tex = new DynamicTexture('stageBanner', { width: 1024, height: 256 }, scene, true), c = tex.getContext() as CanvasRenderingContext2D;
  c.clearRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = '#22d3ee'; c.shadowBlur = 28; c.fillStyle = '#e0fbff'; c.font = '900 80px Arial'; c.fillText('РАХМЕТ, ДЕТЕКТИВ!', 512, 110);
  c.shadowColor = '#f472b6'; c.fillStyle = '#ffd6f0'; c.font = '800 44px Arial'; c.fillText('CYBERQUEST · АЛМАТЫ 2040', 512, 200); tex.hasAlpha = true; tex.update();
  const bm = new StandardMaterial('stageBannerMat', scene); bm.diffuseTexture = tex; bm.emissiveColor = Color3.White(); bm.disableLighting = true; bm.useAlphaFromDiffuseTexture = true; bm.backFaceCulling = false;
  const banner = MeshBuilder.CreatePlane('stageBanner', { width: 6.4, height: 1.6 }, scene); banner.parent = root; banner.position.set(0, 3.45, 1.7); banner.rotation.y = Math.PI; banner.material = bm;
  // key light from the camera side, coloured rim lights from behind
  const key = new PointLight('stageKey', new Vector3(0, 4, -5), scene); key.parent = root; key.intensity = 60; key.range = 16; key.diffuse = Color3.FromHexString('#fff4e6');
  const rimA = new PointLight('stageRimA', new Vector3(-4, 3, 3), scene); rimA.parent = root; rimA.intensity = 40; rimA.range = 12; rimA.diffuse = Color3.FromHexString('#22d3ee');
  const rimB = new PointLight('stageRimB', new Vector3(4, 3, 3), scene); rimB.parent = root; rimB.intensity = 40; rimB.range = 12; rimB.diffuse = Color3.FromHexString('#f472b6');
  for (const m of root.getChildMeshes()) m.isPickable = false;
  let t = 0;
  const spin = (dt: number) => { t += dt; rings.forEach((r, i) => { r.rotation.y += dt * (i % 2 ? -0.4 : 0.3); }); rimA.intensity = 34 + Math.sin(t * 2.1) * 10; rimB.intensity = 34 + Math.cos(t * 1.7) * 10; banner.position.y = 3.45 + Math.sin(t * 1.2) * 0.06; };
  return { root, spin, dispose: () => { key.dispose(); rimA.dispose(); rimB.dispose(); root.dispose(false, true); tex.dispose(); } };
}

export async function farewell(rt: ChapterRuntime, toward: Vector3, lines: FarewellLine[], hide: TransformNode[] = []) {
  const scene = rt.sb.world.scene, shadows = rt.sb.world.shadows;
  const gy = ground(rt, toward.x, toward.z), H = gy + 24; // the stage floats above the crossing, over the street lights
  // view direction: the camera must stand in open air and the sky behind the row must be free for the fireworks
  const eng = scene.getPhysicsEngine() as unknown as { raycastToRef(a: Vector3, b: Vector3, r: PhysicsRaycastResult): void } | null, ray = new PhysicsRaycastResult();
  const free = (a: Vector3, b: Vector3) => { if (!eng) return 1; eng.raycastToRef(a, b, ray); return ray.hasHit ? Vector3.Distance(a, ray.hitPointWorld) / Vector3.Distance(a, b) : 1; };
  const C = new Vector3(toward.x, H, toward.z);
  let best = { score: -1e9, dir: new Vector3(0, 0, 1) };
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, d = new Vector3(Math.sin(a), 0, Math.cos(a));
    const cam = C.subtract(d.scale(9)).add(new Vector3(0, 1.6, 0));
    const score = free(C.add(new Vector3(0, 1.5, 0)), cam) * 3 + free(C.add(new Vector3(0, 3, 0)), C.add(d.scale(60)).add(new Vector3(0, 12, 0))) * 2 + free(C.add(new Vector3(0, 1.5, 0)), cam.add(new Vector3(-3 * d.z, 0, 3 * d.x))) + free(C.add(new Vector3(0, 1.5, 0)), cam.add(new Vector3(3 * d.z, 0, -3 * d.x)));
    if (score > best.score) best = { score, dir: d };
  }
  const dir = best.dir, side = new Vector3(dir.z, 0, -dir.x);
  const cam = C.subtract(dir.scale(9)).add(new Vector3(0, 1.7, 0));
  const set = stage(scene, C, Math.atan2(dir.x, dir.z));
  const at = (along: number, fwd: number, up = 0) => C.add(side.scale(along)).add(dir.scale(-fwd)).add(new Vector3(0, up, 0));
  const faceCam = (p: Vector3) => Math.atan2(cam.x - p.x, cam.z - p.z);
  rt.setObjective('farewell', { key: 'farewell', title: 'Команда сені құттықтайды', why: 'Іс жабылды — қала қауіпсіз', what: 'Достарыңмен қоштас', control: 'E / Space — жалғастыру' });
  setMusic('credits'); musicHold(true);

  const HEROES: HeroId[] = ['kai', 'aiko', 'ren', 'yuna'], COMP: CompanionId[] = ['ayu', 'barys', 'kyran', 'tulki'];
  const heroes = await Promise.all(HEROES.map(id => Hero.load(id, scene, shadows)));
  heroes.forEach((h, i) => { const p = at(-1.95 + i * 1.3, 0); h.root.position.copyFrom(p); h.root.rotation.y = faceCam(p); });
  // companions at both ends of the row: the walkers in front, the flyers hovering above them (nobody hides a face)
  const SPOT: Record<CompanionId, [number, number, number]> = { ayu: [-3.1, 0.3, 1.45], barys: [-2.7, 1.0, 0], kyran: [3.1, 0.3, 1.55], tulki: [2.6, 1.0, 0] };
  const comps = COMP.map(id => { const c = new Companion(scene, id, shadows); const [a, f, up] = SPOT[id]; c.setHome(at(a, f, up)); return c; });
  await Promise.all(comps.map(c => c.ready));
  const playerHero = rt.sb.player.hero; playerHero?.root.setEnabled(false);
  for (const n of hide) n.setEnabled(false);
  const idle = { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false };
  const ov = { pos: cam.clone(), target: at(0, 0, 1.2), fov: 0.78 }; rt.sb.rig.override = ov;
  let t = 0;
  const off = rt.onTick(dt => {
    t += dt; set.spin(dt);
    for (const h of heroes) h.animator.update(dt, idle); for (const c of comps) c.update(dt, cam);
    // a slow, gentle drift so the shot breathes
    ov.pos.copyFrom(cam.add(side.scale(Math.sin(t * 0.15) * 0.8)).add(new Vector3(0, Math.sin(t * 0.21) * 0.15, 0)));
  });
  const stopConfetti = confetti(scene, at(0, 0.5, 7), 5);
  // fireworks far behind the row (the helper bursts 45–80 m above its centre)
  const fwCentre = C.add(dir.scale(48)).add(new Vector3(0, -40, 0)); // bursts 5–40 m above the stage, inside the shot
  let stopFw = fireworks(rt, fwCentre, 120);
  const cleanup = () => { off(); stopFw(); stopConfetti(); for (const h of heroes) h.dispose(); for (const c of comps) c.dispose(); set.dispose(); playerHero?.root.setEnabled(true); musicHold(false); };
  rt.onDispose(cleanup);
  try {
    for (const h of heroes) h.animator.play('wave', { fadeIn: 0.25, fadeOut: 0.4 });
    for (const c of comps) c.setMood('happy', 2);
    await rt.wait(1.4);
    for (const l of lines) {
      const hi = HEROES.indexOf(l.by as HeroId), ci = COMP.indexOf(l.by as CompanionId);
      if (hi >= 0 && l.gesture) heroes[hi].animator.play(l.gesture, { fadeIn: 0.25, fadeOut: 0.4 });
      if (ci >= 0) { const c = comps[ci]; c.poke(); if (l.companionMood) c.setMood(l.companionMood, 4); if (l.emoji) c.emoji(l.emoji); }
      await rt.say({ who: l.who, text: l.text, mood: l.mood });
    }
    // everybody together: dance, hearts, a big volley of fireworks, then goodbye
    heroes.forEach((h, i) => h.animator.play(i % 2 ? 'dance2' : 'dance', { fadeIn: 0.3, fadeOut: 0.5 }));
    comps.forEach((c, i) => { c.setMood('love', 6); setTimeout(() => c.emoji(['\u{1F496}', '\u{1F389}', '✨', '\u{1F44B}'][i]), i * 250); });
    stopFw(); stopFw = fireworks(rt, fwCentre, 120); for (let i = 0; i < 3; i++) burstNow(rt, fwCentre, i);
    await rt.wait(6);
    for (const h of heroes) h.animator.play('byebye', { fadeIn: 0.3, fadeOut: 0.5 });
    comps.forEach(c => { c.poke(); c.emoji('\u{1F44B}'); });
    await rt.wait(1.2);
    // the end: the camera pulls back and up, letterbox, «СОҢЫ», fade to black (like the opening film)
    await theEnd(rt, ov, dir, side);
  } finally { rt.sb.rig.override = null; cleanup(); }
}

/** three bursts right away (the finale volley) */
function burstNow(rt: ChapterRuntime, centre: Vector3, i: number) {
  const colors = ['#22d3ee', '#f472b6', '#fbbf24'];
  setTimeout(() => burst(rt.sb.world.scene, centre.add(new Vector3((i - 1) * 18, 58 + i * 6, (i - 1) * 6)), colors[i]), i * 280);
}

/** film-style ending card over the pulled-back shot */
async function theEnd(rt: ChapterRuntime, ov: { pos: Vector3; target: Vector3 }, dir: Vector3, side: Vector3) {
  const st = useStory.getState(), from = ov.pos.clone(), to = ov.pos.subtract(dir.scale(7)).add(new Vector3(0, 4.5, 0)).add(side.scale(1.5)), look0 = ov.target.clone();
  let t = 0, skipped = false; const T = 7.5;
  const off = rt.onTick(dt => { t += dt; const f = Math.min(1, t / T), e = f * f * (3 - 2 * f); Vector3.LerpToRef(from, to, e, ov.pos); ov.target.copyFrom(look0.add(new Vector3(0, e * 2.2, 0))); });
  const frame = (title: string | null, black: number) => st.set({ film: { line: null, caption: null, title, black } });
  const skip = waitAnswer().then(() => { skipped = true; });
  try {
    frame(null, 0); await Promise.race([rt.wait(1.6), skip]);
    if (!skipped) { frame('СОҢЫ', 0); await Promise.race([rt.wait(3.4), skip]); }
    for (let k = 1; k <= 30 && !skipped; k++) { frame('СОҢЫ', k / 30 * 0.85); await rt.wait(1 / 30); }
    if (!skipped) await Promise.race([rt.wait(1.6), skip]);
  } finally { off(); useStory.getState().set({ film: null }); }
}

// ---------------------------------------------------------------- A20: the mask comes off, and «five years ago»
// Owner request: «Дамирдің маскасы шешіліп, 5 жыл бұрын осы персонаждармен басқа кейіпте нағыз Дамир болып бірге
// фотоға түскені видео болып көрсетілсін — түсінікті болу үшін». The mask cracks and falls, Damir is under it; when he
// says why he did it, the picture turns to old footage: the «СЕНІМ» launch day in the team's garage, everybody in one
// group photo — the flash freezes it into a polaroid, the fake letter is stamped over it and the photo cracks.
export interface FlashLine extends Line { photo?: boolean; letter?: boolean; crack?: boolean }
type NpcT = import('../actors/npc').Npc;

/** a dark mask with glowing eye slits that drops to the ground and rolls a little */
function fallingMask(scene: Scene, at: Vector3, yaw: number, floor: number) {
  const root = new TransformNode('fallenMask', scene); root.position.copyFrom(at); root.rotation.y = yaw;
  const shell = MeshBuilder.CreateSphere('maskShell', { diameterX: 0.2, diameterY: 0.27, diameterZ: 0.12, segments: 24, slice: 0.5 }, scene);
  shell.rotation.x = -Math.PI / 2; shell.parent = root;
  const sm = new StandardMaterial('maskShellMat', scene); sm.diffuseColor = Color3.FromHexString('#0b0b12'); sm.specularColor = new Color3(0.5, 0.45, 0.6); sm.specularPower = 64; shell.material = sm;
  for (const x of [-0.045, 0.045]) { const e = MeshBuilder.CreateBox('maskEye', { width: 0.05, height: 0.012, depth: 0.02 }, scene); e.parent = root; e.position.set(x, 0.03, 0.055); e.rotation.z = x < 0 ? 0.25 : -0.25; e.material = glow(scene, 'maskEye', '#f472b6'); }
  let vy = 1.2, t = 0, spin = 4;
  const obs = scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000); t += dt;
    vy -= 9.8 * dt; root.position.y += vy * dt; root.position.x += Math.sin(yaw) * dt * 0.6; root.position.z += Math.cos(yaw) * dt * 0.6;
    root.rotation.x += spin * dt;
    if (root.position.y < floor + 0.05) { root.position.y = floor + 0.05; vy = Math.abs(vy) * 0.3; spin *= 0.4; if (vy < 0.4) { vy = 0; root.rotation.x = Math.PI / 2; scene.onBeforeRenderObservable.remove(obs); } }
    if (t > 4) scene.onBeforeRenderObservable.remove(obs);
  });
  return root;
}

/** MASK → Damir: a close shot, the mask cracks with sparks and falls, the man under it looks up */
export async function unmask(rt: ChapterRuntime, mask: NpcT, lines: Line[], faceTo: Vector3, say: (l: Line[]) => Promise<void> = l => rt.say(l)) {
  const scene = rt.sb.world.scene, { Npc } = await import('../actors/npc');
  const damir = await Npc.load('damir', scene, rt.sb.world.shadows); damir.root.setEnabled(false);
  const p = mask.root.position.clone(), yaw = Math.atan2(faceTo.x - p.x, faceTo.z - p.z), fwd = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  damir.root.position.copyFrom(p); damir.face(faceTo);
  const off = rt.onTick(dt => { if (!damir.scripted) damir.update(dt, 0); }); // a cutscene that directs him updates him itself
  rt.onDispose(() => { off(); damir.dispose(); });
  rt.sb.rig.override = { pos: p.add(fwd.scale(2.3)).add(new Vector3(0.5, 1.6, 0)), target: p.add(new Vector3(0, 1.45, 0)), fov: 0.55 };
  try {
    mask.gesture('bow'); await rt.wait(1.2);
    const head = p.add(new Vector3(0, 1.62, 0)).add(fwd.scale(0.12));
    sparks(scene, head, '#f472b6', 120, 4); sparks(scene, head, '#ffffff', 50, 3); useStory.getState().set({ hitFlash: Date.now() });
    mask.root.setEnabled(false); damir.root.setEnabled(true); damir.gesture('respond');
    fallingMask(scene, head, yaw, ground(rt, p.x, p.z));
    await rt.wait(0.8);
    await say(lines);
  } finally { rt.sb.rig.override = null; }
  return damir;
}

/** the «five years ago» film: old-footage grade, the launch-day group photo, the fake letter, the crack */
export async function flashback(rt: ChapterRuntime, lines: FlashLine[]) {
  const scene = rt.sb.world.scene, shadows = rt.sb.world.shadows, story = useStory.getState(), { Npc } = await import('../actors/npc');
  const { ColorCurves } = await import('@babylonjs/core/Materials/colorCurves');
  const { CreateScreenshotAsync } = await import('@babylonjs/core/Misc/screenshotTools');
  const { speak, speaking, stopVoice } = await import('../app/voice');
  // the team's garage on the launch day: everybody in one row facing the camera, a banner behind
  const Z = 128.4, gx = (x: number) => new Vector3(x, ground(rt, x, Z), Z);
  const cam = new Vector3(0.35, 1.55, 120.6), look = new Vector3(0.35, 1.15, Z);
  const faceCam = (p: Vector3) => Math.atan2(cam.x - p.x, cam.z - p.z);
  const heroes = await Promise.all((['yuna', 'ren', 'kai', 'aiko'] as HeroId[]).map(id => Hero.load(id, scene, shadows)));
  const [damir, mira] = await Promise.all([Npc.load('damir', scene, shadows), Npc.load('mira', scene, shadows)]);
  const ayu = new Companion(scene, 'ayu', shadows); await ayu.ready;
  const ROW: [{ root: TransformNode }, number][] = [[heroes[0], -2.15], [heroes[1], -1.2], [damir, -0.2], [mira, 0.75], [heroes[2], 1.7], [heroes[3], 2.65]];
  for (const [a, x] of ROW) { const p = gx(x); a.root.position.copyFrom(p); a.root.rotation.y = faceCam(p); }
  damir.face(cam); mira.face(cam); ayu.setHome(gx(0.27).add(new Vector3(0, 1.25, -0.55))); ayu.setMood('happy', 30);
  const banner = (() => {
    const tex = new DynamicTexture('launchBanner', { width: 1024, height: 256 }, scene, true), c = tex.getContext() as CanvasRenderingContext2D;
    c.fillStyle = '#0b1b3a'; c.fillRect(0, 0, 1024, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#7dd3fc'; c.font = '900 84px Arial'; c.fillText('«СЕНІМ» ТОРАБЫ', 512, 105); c.fillStyle = '#fde68a'; c.font = '700 44px Arial'; c.fillText('ІСКЕ ҚОСЫЛДЫ · 2035', 512, 195); tex.update();
    const m = new StandardMaterial('launchBannerMat', scene); m.diffuseTexture = tex; m.emissiveColor = new Color3(0.6, 0.6, 0.6); m.backFaceCulling = false;
    const pl = MeshBuilder.CreatePlane('launchBanner', { width: 4.4, height: 1.1 }, scene); pl.position = gx(0.3).add(new Vector3(0, 2.75, 1.6)); pl.rotation.y = Math.PI; pl.material = m;
    return () => { pl.dispose(); m.dispose(); tex.dispose(); };
  })();
  const key = new PointLight('flashKey', cam.add(new Vector3(0, 1.2, 1.5)), scene); key.intensity = 25; key.range = 14; key.diffuse = Color3.FromHexString('#ffe9c9');
  const idle = { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false };
  const off = rt.onTick(dt => { for (const h of heroes) h.animator.update(dt, idle); damir.update(dt, 0); mira.update(dt, 0); ayu.update(dt, cam); });
  // old-footage grade
  const ip = scene.imageProcessingConfiguration, before = { curves: ip.colorCurvesEnabled, cc: ip.colorCurves, vig: ip.vignetteEnabled, vw: ip.vignetteWeight };
  const cc = new ColorCurves(); cc.globalSaturation = -62; cc.globalHue = 32; cc.globalDensity = 28; ip.colorCurves = cc; ip.colorCurvesEnabled = true; ip.vignetteEnabled = true; ip.vignetteWeight = 3;
  // the game renders without the post-process image pipeline: tint the canvas itself like old film as well
  const canvas = scene.getEngine().getRenderingCanvas(), oldFilter = canvas?.style.filter ?? '';
  if (canvas) { canvas.style.transition = 'filter 0.6s'; canvas.style.filter = 'sepia(0.8) saturate(0.8) contrast(1.06) brightness(0.96)'; }
  const playerHero = rt.sb.player.hero; playerHero?.root.setEnabled(false);
  rt.sb.rig.override = { pos: cam.clone(), target: look.clone(), fov: 0.92 };
  let skipped = false; const skip = waitAnswer().then(() => { skipped = true; });
  const frame: { line: Line | null; photo: { src: string; caption: string; letter?: boolean; crack?: boolean } | null; black: number } = { line: null, photo: null, black: 1 };
  const show = () => story.set({ film: { line: frame.line, title: null, caption: '5 жыл бұрын · 2035', black: frame.black, sepia: true, photo: frame.photo, cine: true } });
  const pause = (s: number) => Promise.race([rt.wait(s), skip]);
  let cleaned = false;
  const cleanup = () => { if (cleaned) return; cleaned = true; off(); for (const h of heroes) h.dispose(); damir.dispose(); mira.dispose(); ayu.dispose(); banner(); key.dispose(); playerHero?.root.setEnabled(true);
    ip.colorCurves = before.cc; ip.colorCurvesEnabled = before.curves; ip.vignetteEnabled = before.vig; ip.vignetteWeight = before.vw; if (canvas) canvas.style.filter = oldFilter; };
  rt.onDispose(cleanup);
  try {
    for (let k = 10; k >= 0 && !skipped; k--) { frame.black = k / 10; show(); await rt.wait(0.05); }
    for (const l of lines) {
      if (skipped) break;
      frame.line = { who: l.who, text: l.text, mood: l.mood };
      if (l.letter && frame.photo) frame.photo = { ...frame.photo, letter: true };
      if (l.crack && frame.photo) frame.photo = { ...frame.photo, crack: true };
      show(); void speak(l.who, l.text);
      if (l.photo) { rt.sb.rig.override = { pos: new Vector3(0.3, 1.45, 123.3), target: new Vector3(0.3, 1.2, Z), fov: 0.78 }; heroes.forEach((h, i) => h.animator.play(i % 2 ? 'wave' : 'respond', { fadeIn: 0.25, fadeOut: 0.4 })); damir.gesture('respond'); mira.gesture('wave'); }
      const t0 = performance.now(), min = 2.2 + l.text.length * 0.035;
      await pause(min); while (!skipped && speaking() && performance.now() - t0 < 12000) await pause(0.1);
      if (l.photo && !skipped) {
        // the flash, then the moment freezes into a polaroid
        const flash = document.createElement('div'); Object.assign(flash.style, { position: 'fixed', inset: '0', background: '#fff', zIndex: '90', pointerEvents: 'none', transition: 'opacity 0.9s' });
        document.body.appendChild(flash); requestAnimationFrame(() => { flash.style.opacity = '0'; }); setTimeout(() => flash.remove(), 1000);
        // grab the frame the player sees (the render-target path skipped the skinned characters)
        const src = await CreateScreenshotAsync(scene.getEngine(), rt.sb.rig.camera, { width: 1280, height: 720 });
        frame.photo = { src, caption: '2035 · «СЕНІМ» командасы' }; frame.line = null; show(); await pause(2.4);
      }
    }
    if (!skipped) await pause(1.2);
    for (let k = 0; k <= 10; k++) { frame.black = k / 10; show(); await rt.wait(0.05); }
  } finally { stopVoice(); rt.sb.rig.override = null; story.set({ film: null }); cleanup(); }
}

// ---------------------------------------------------------------- S6: the arrest as a film
// Owner (screens 8, 9): «тұтқындау мен Мира босағанда кейіпкерлер бір-біріне арқасымен тұрады … ашылу фильміндей кино
// болсын: кадрлар, letterbox, субтитр, кейіпкерлер бір-біріне қарайды, сәл экшен (MASK қашуға тырысады, PIXEL ұстайды,
// полиция шамдары) — оқиға түсінікті». One letterboxed film with subtitles, every line shot so the speaker and the
// listener face each other (two-shots in profile, over-the-shoulder close-ups):
//   the police car lands (red / blue bar) → the mask comes off → Damir runs, PIXEL cuts him off, he gives up →
//   Captain Arman walks up: «you are arrested» → Damir: why → «five years ago» → the detective answers → Arman leads
//   him to the car → Mira runs to the detective: thank you.  A click skips the rest (everyone ends where they should).
export interface ArrestLines { police: Line; unmask: Line[]; arrest: Line[]; mira: Line[]; flash: FlashLine[] }
export async function arrestFilm(rt: ChapterRuntime, cast: { arman: NpcT; mira: NpcT; mask: NpcT | null; damir: NpcT | null; damirAt: Vector3; carAt: Vector3; carYaw: number; toward: Vector3 }, L: ArrestLines) {
  const story = useStory.getState(), { speak, speaking, stopVoice } = await import('../app/voice');
  const hero = rt.sb.player, { arman, mira } = cast;
  const up = (v: Vector3, h: number) => v.add(new Vector3(0, h, 0)), flat = (v: Vector3) => new Vector3(v.x, 0, v.z);
  const onGround = (v: Vector3) => {
    const c = rt.grid.nearest(v.x, v.z), p = c ? rt.grid.center(c[0], c[1]) : null;
    return p && Math.hypot(p.x - v.x, p.z - v.z) > 0.9 ? new Vector3(p.x, p.y, p.z) : new Vector3(v.x, ground(rt, v.x, v.z), v.z);
  };
  // ---- subtitles in the letterboxed frame; a click skips the film ----
  let line: Line | null = null, skipped = false;
  const show = () => story.set({ film: { line, title: null, caption: null, black: 0, cine: true } });
  // a click resolves the waiter; flashback() takes the waiter over for itself (waitAnswer resolves the previous one),
  // so each arming carries a token and a stale resolution is ignored
  let armId = 0; const arm = () => { const id = ++armId; void waitAnswer().then(() => { if (id === armId) skipped = true; }); };
  const pause = (s: number) => (skipped ? Promise.resolve() : Promise.race([rt.wait(s), new Promise<void>(r => { const o = rt.onTick(() => { if (skipped) { o(); r(); } }); })]));
  const say = async (ls: Line | Line[]) => {
    for (const l of Array.isArray(ls) ? ls : [ls]) {
      if (skipped) break; line = l; show(); if (l.who === 'PIXEL' && l.mood) rt.ayu.setMood(l.mood as Mood, 5);
      void speak(l.who, l.text); const t0 = performance.now(); await pause(2.2 + l.text.length * 0.035);
      while (!skipped && speaking() && performance.now() - t0 < 12000) await pause(0.1);
    }
    line = null; show(); stopVoice();
  };
  // ---- the camera: cuts with a slow drift, optionally following a point ----
  const ov = { pos: new Vector3(), target: new Vector3(), fov: 0.72 }; let drift = Vector3.Zero(), follow: (() => Vector3) | null = null, followK = 3;
  const cut = (pos: Vector3, look: Vector3, fov = 0.72, d = Vector3.Zero(), f: (() => Vector3) | null = null, k = 3) => { ov.pos.copyFrom(pos); ov.target.copyFrom(look); ov.fov = fov; drift = d; follow = f; followK = k; rt.sb.rig.override = ov; };
  const toward = cast.toward; // the open crossing: cameras stand on that side of the actors
  const sideOf = (perp: Vector3, at: Vector3) => (Vector3.Dot(perp, toward.subtract(at)) >= 0 ? 1 : -1);
  /** both faces in profile: the camera square to the line between them, on the open side */
  const twoShot = (a: Vector3, b: Vector3, dist = 1) => {
    const mid = a.add(b).scale(0.5), ax = flat(b.subtract(a)), len = ax.length(); ax.normalize();
    let perp = new Vector3(-ax.z, 0, ax.x); perp = perp.scale(sideOf(perp, mid));
    cut(up(mid.add(perp.scale(len * 0.85 + 1.9 * dist)), 1.6), up(mid, 1.38), 0.7, perp.scale(0.05).add(ax.scale(0.04)));
  };
  /** over the listener's shoulder onto the speaker's face */
  const overShoulder = (speaker: Vector3, listener: Vector3) => {
    const d = flat(speaker.subtract(listener)).normalize(); let perp = new Vector3(-d.z, 0, d.x); perp = perp.scale(sideOf(perp, listener));
    cut(up(listener.subtract(d.scale(0.9)).add(perp.scale(0.55)), 1.66), up(speaker, 1.5), 0.5, perp.scale(0.025));
  };
  const heroFace = (p: Vector3) => { const f = hero.motor.feet; hero.yaw = Math.atan2(p.x - f.x, p.z - f.z); rt.sb.rig.yaw = hero.yaw; };
  const heroMove = (clip: string) => { const a = hero.hero?.animator; if (a?.has(clip)) a.play(clip, { fadeIn: 0.25, fadeOut: 0.4 }); };
  // ---- the cast walks on routes; everyone is updated here while the film directs them ----
  let damir = cast.damir; const moving = new Map<NpcT, number>();
  arman.scripted = mira.scripted = true; if (damir) damir.scripted = true; if (cast.mask) cast.mask.scripted = true; // MASK kept turning to the player: his back to the unmask shot
  const walk = (n: NpcT, to: Vector3, speed: number) => new Promise<void>(res => {
    const path = rt.grid.route(n.root.position, to); if (!path.length) path.push(to); let seg = 0; moving.set(n, speed);
    const off = rt.onTick(dt => {
      let step = dt * speed;
      while (step > 0 && seg < path.length) { const b = path[seg], rest = Vector3.Distance(n.root.position, b); if (step >= rest) { n.root.position.copyFrom(b); step -= rest; seg++; } else { n.root.position.addInPlace(b.subtract(n.root.position).normalize().scale(step)); step = 0; n.face(b); } }
      if (seg >= path.length || skipped) { if (skipped) n.root.position.copyFrom(path[path.length - 1]); moving.set(n, 0); off(); res(); }
    });
  });
  const offTick = rt.onTick(dt => {
    ov.pos.addInPlace(drift.scale(dt)); if (follow) Vector3.LerpToRef(ov.target, follow(), Math.min(1, dt * followK), ov.target);
    for (const n of [arman, mira, damir, cast.mask]) if (n?.scripted && n.root.isEnabled()) n.update(dt, moving.get(n) ?? 0);
  });
  const heroShown = hero.hero?.meshes.some(m => m.isVisible) ?? true; hero.hero?.setVisible(true); // first-person players see their detective in the film
  const crowd = rt.district.life?.crowd;
  arm(); show();
  try {
    // 1. the police hover car comes down out of the night sky, red and blue
    const D0 = onGround(cast.damirAt), A0 = arman.root.position.clone();
    const away = flat(D0.subtract(A0)).normalize(); let perp = new Vector3(-away.z, 0, away.x); perp = perp.scale(sideOf(perp, D0));
    const E = onGround(D0.add(away.scale(3.2))), AG = onGround(E.subtract(away.scale(1.35))), K = onGround(D0.add(perp.scale(2.2)).subtract(away.scale(0.5))), M = onGround(K.add(away.scale(1.25))); // K: the detective stands back, off the runner's line
    hero.motor.teleport(up(K, 0.05)); heroFace(D0); if (crowd) crowd.quiet = { at: D0.add(cast.carAt).scale(0.5), r: 17 }; // no passers-by walking through the set
    // from the open crossing, the camera tilts down with the car (policeArrive: 2 s, y = 0.6 + 17.4·(1 − f)²)
    const carG = new Vector3(cast.carAt.x, ground(rt, cast.carAt.x, cast.carAt.z), cast.carAt.z), fromX = flat(toward.subtract(carG)).normalize(), t0 = performance.now();
    const carY = () => { const f = Math.min(1, (performance.now() - t0) / 2000); return 0.6 + 17.4 * (1 - f) * (1 - f) + 0.6; };
    cut(up(carG.add(fromX.scale(8.5)).add(new Vector3(-fromX.z, 0, fromX.x).scale(2.2)), 4.6), up(carG, 15), 0.78, fromX.scale(-0.35), () => up(carG, carY()), 5); // a crane shot over the street furniture
    const [car] = await Promise.all([policeArrive(rt, cast.carAt, cast.carYaw), say(L.police)]);
    sparks(rt.sb.world.scene, car.position.add(new Vector3(0, 0.3, 0)), '#3b82f6', 60, 6);
    arman.face(D0);
    // 2. the mask comes off (a close-up; lower tiers: Damir is already unmasked)
    if (cast.mask) { damir = await unmask(rt, cast.mask, L.unmask, A0, l => say(l)); damir.scripted = true; }
    else if (damir) { damir.face(A0); cut(up(D0.add(flat(A0.subtract(D0)).normalize().scale(2.3)), 1.6), up(D0, 1.45), 0.55); await say(L.unmask); }
    const dm = damir!;
    // 3. he runs — PIXEL cuts him off, he raises his hands
    cut(up(E.add(away.scale(3)).add(perp.scale(3.5)), 1.7), up(D0, 1.2), 0.74, Vector3.Zero(), () => up(dm.root.position, 1.15), 4); // ahead of him: he runs at the camera, PIXEL drops in between
    dm.face(E); const run = walk(dm, E, 4.4);
    await pause(0.45); rt.ayuSpot = up(E.add(away.scale(0.95)), 1.3); rt.ayu.setMood('angry', 4); rt.ayu.emoji('🛑');
    await run; dm.face(up(E.add(away), 0));
    sparks(rt.sb.world.scene, up(E.add(away.scale(0.95)), 1.3), '#22d3ee', 90, 6); rt.sb.rig.shake = Math.max(rt.sb.rig.shake, 0.25);
    dm.gesture('respond'); heroFace(E); await pause(1.3);
    // 4. Captain Arman walks up; they face each other
    cut(up(AG.add(perp.scale(4.5)).subtract(away.scale(1.5)), 1.7), up(AG, 1.3), 0.75, Vector3.Zero(), () => up(arman.root.position.add(dm.root.position).scale(0.5), 1.3), 2);
    dm.face(A0); await walk(arman, AG, 2.1); arman.face(E); dm.face(AG);
    twoShot(AG, E); await say(L.arrest[0]);
    overShoulder(E, AG); await say(L.arrest[1]);
    // 5. «five years ago» (its own film), then back here
    if (!skipped) { armId++; await flashback(rt, L.flash); arm(); show(); hero.hero?.setVisible(true); } // a skipped film skips it too
    // 6. the detective answers him, face to face
    dm.face(K); heroFace(E); overShoulder(K, E); heroMove('respond'); await say(L.arrest[2]);
    arman.face(E); overShoulder(AG, E); arman.gesture('guide'); await say(L.arrest.slice(3));
    // 7. led to the police car; PIXEL comes back to the detective
    rt.ayuSpot = null;
    const door = onGround(car.position.add(flat(E.subtract(car.position)).normalize().scale(2.1)));
    { const back = flat(E.subtract(door)).normalize(); // behind them, towards the flashing car
      cut(up(E.add(back.scale(3.2)).add(perp.scale(1.4)), 2.1), up(door, 1.1), 0.72, back.scale(-0.45)); }
    const toCar = walk(dm, door, 1.7); await pause(0.5); await Promise.all([toCar, walk(arman, onGround(door.add(flat(E.subtract(door)).normalize().scale(1.2))), 1.7)]);
    dm.face(car.position); await pause(0.4);
    sparks(rt.sb.world.scene, up(door, 1), '#3b82f6', 70, 5); dm.root.setEnabled(false); arman.face(K); await pause(0.9);
    // 8. Mira is free: she runs to the detective
    mira.face(M); cut(up(M.add(perp.scale(5)).subtract(away.scale(2.5)), 1.8), up(mira.root.position, 1.2), 0.78, Vector3.Zero(), () => up(mira.root.position, 1.25), 3);
    await walk(mira, M, 3.4); mira.face(K); heroFace(M); mira.gesture('wave'); heroMove('wave');
    twoShot(K, M, 0.9); await say(L.mira[0]);
    rt.ayuSpot = up(K.add(M).scale(0.5).add(perp.scale(0.5)), 2.05); rt.ayu.setMood('happy', 5); await pause(0.6); await say(L.mira.slice(1));
    return dm;
  } finally {
    offTick(); stopVoice(); rt.ayuSpot = null; rt.sb.rig.override = null; if (crowd) crowd.quiet = null;
    arman.scripted = mira.scripted = false; if (cast.mask) cast.mask.scripted = false; if (damir) { damir.scripted = false; damir.root.setEnabled(false); }
    if (!heroShown) hero.hero?.setVisible(false);
    armId++; story.set({ film: null }); story.answer(); // close the film and the pending skip waiter
  }
}

// v54 phase 6 — the new ending after the arrest: one month later MASK (Damir Seitkali) stands trial, the judge reads the
// articles of the Criminal Code of the Republic of Kazakhstan he broke, he has the last word, the sentence is read «in the
// name of the Republic of Kazakhstan», then a short scene in his cell and a clear card for the students.
// Owner: «MASK ұсталады, полиция алып кетеді, сот: ҚР Қылмыстық кодексінің баптары, қанша жыл, MASK тор артында;
// оқушыларға салдары туралы анық хабар. Кино сапасында».
// The articles and their punishments were read from the official text on adilet.zan.kz on 2026-12-12 (see
// docs/V54-FINALE-LAW-KZ.md); the lines live in content/chapters/ch10.json → lines.court.
// Both sets (the courtroom and the cell) are built here from primitives with painted canvas textures, far below the
// city, and removed afterwards. A click skips the film.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import type { ChapterRuntime } from './runtime';
import { useStory, waitAnswer, type Line, type FilmLaw } from './storyStore';
import { setMusic, gunSfx } from '../app/audio';
import { musicHold } from '../app/musicDirector';
import { Hero, type HeroId } from '../actors/hero';

export interface Charge extends Line { art: string; name: string; max: string }
export interface CourtLines {
  intro: Line[]; open: Line[]; witness: Line[]; charges: Charge[]; lastWord: Line[]; verdict: Line[]; verdictCard: string;
  closing: Line[]; cell: Line[]; lesson: { title: string; points: string[]; source: string }; lessonLine: Line[];
}

// ---------------------------------------------------------------- painted textures
type Ctx = CanvasRenderingContext2D;
function paint(scene: Scene, name: string, w: number, h: number, draw: (c: Ctx) => void) {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, true); draw(t.getContext() as Ctx); t.update(); return t;
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
/** planks: rows of boards with a little colour change and grain */
function wood(c: Ctx, w: number, h: number, base: [number, number, number], rows: number, vertical = false) {
  const n = rows, sz = (vertical ? w : h) / n;
  for (let i = 0; i < n; i++) {
    const k = 0.85 + rnd() * 0.3, col = `rgb(${base.map(v => Math.min(255, Math.round(v * k))).join(',')})`;
    c.fillStyle = col; if (vertical) c.fillRect(i * sz, 0, sz, h); else c.fillRect(0, i * sz, w, sz);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); if (vertical) { c.moveTo(i * sz, 0); c.lineTo(i * sz, h); } else { c.moveTo(0, i * sz); c.lineTo(w, i * sz); } c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 1;
    for (let g = 0; g < 6; g++) { c.beginPath(); const o = rnd() * sz; if (vertical) { c.moveTo(i * sz + o, 0); c.bezierCurveTo(i * sz + o + 3, h * 0.3, i * sz + o - 3, h * 0.7, i * sz + o, h); } else { c.moveTo(0, i * sz + o); c.bezierCurveTo(w * 0.3, i * sz + o + 3, w * 0.7, i * sz + o - 3, w, i * sz + o); } c.stroke(); }
    if (!vertical) for (let x = rnd() * 300; x < w; x += 260 + rnd() * 200) { c.strokeStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.moveTo(x, i * sz); c.lineTo(x, (i + 1) * sz); c.stroke(); }
  }
}
function concrete(c: Ctx, w: number, h: number, base: number) {
  c.fillStyle = `rgb(${base},${base},${base + 6})`; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = base + (rnd() - 0.5) * 46; c.fillStyle = `rgba(${v},${v},${v + 6},.35)`; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); }
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; for (let y = 0; y < h; y += h / 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(40,30,20,.08)'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 60, 10 + rnd() * 30, 0, 0, 7); c.fill(); }
}
/** the court's emblem: scales of justice in gold on a sky-blue disc, the court's name under it */
function emblem(c: Ctx) {
  c.clearRect(0, 0, 1024, 1024);
  const g = c.createRadialGradient(512, 420, 40, 512, 420, 340); g.addColorStop(0, '#1fb6d6'); g.addColorStop(1, '#0a6f8f');
  c.fillStyle = g; c.beginPath(); c.arc(512, 420, 330, 0, 7); c.fill();
  c.lineWidth = 16; c.strokeStyle = '#e9c46a'; c.beginPath(); c.arc(512, 420, 330, 0, 7); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.arc(512, 420, 300, 0, 7); c.stroke();
  // wreath of small leaves
  c.fillStyle = '#e9c46a';
  for (let i = 0; i < 26; i++) { const a = Math.PI * (0.62 + i * 0.03), side = i % 2 ? 1 : -1; for (const s of [1, -1]) { const x = 512 + Math.cos(s > 0 ? a : Math.PI - a) * 255, y = 420 + Math.sin(a) * 255; c.save(); c.translate(x, y); c.rotate((s > 0 ? a : Math.PI - a) + side * 0.6); c.beginPath(); c.ellipse(0, 0, 22, 9, 0, 0, 7); c.fill(); c.restore(); } }
  // the scales
  c.strokeStyle = '#ffe08a'; c.fillStyle = '#ffe08a'; c.lineCap = 'round';
  c.lineWidth = 14; c.beginPath(); c.moveTo(512, 220); c.lineTo(512, 560); c.stroke();
  c.beginPath(); c.moveTo(430, 580); c.lineTo(594, 580); c.stroke();
  c.lineWidth = 12; c.beginPath(); c.moveTo(332, 290); c.lineTo(692, 290); c.stroke();
  c.beginPath(); c.arc(512, 210, 20, 0, 7); c.fill();
  for (const x of [352, 672]) {
    c.lineWidth = 4; c.beginPath(); c.moveTo(x, 290); c.lineTo(x - 55, 420); c.moveTo(x, 290); c.lineTo(x + 55, 420); c.stroke();
    c.beginPath(); c.moveTo(x - 70, 420); c.quadraticCurveTo(x, 480, x + 70, 420); c.closePath(); c.fill();
  }
  c.textAlign = 'center'; c.fillStyle = '#f5e6c4'; c.font = '800 64px Arial'; c.fillText('АЛМАТЫ ҚАЛАЛЫҚ СОТЫ', 512, 860);
  c.font = '600 34px Arial'; c.fillStyle = '#d6c08a'; c.fillText('ӘДІЛДІК · ЗАҢ · ТЕҢДІК', 512, 920);
}
/** a bright day outside the tall windows: sky, a pale Alatau line and city towers */
function windowView(c: Ctx) {
  const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#cfe8ff'); g.addColorStop(1, '#fff6e4'); c.fillStyle = g; c.fillRect(0, 0, 256, 512);
  c.fillStyle = '#b8c7de'; c.beginPath(); c.moveTo(0, 300); for (let x = 0; x <= 256; x += 32) c.lineTo(x, 260 + Math.sin(x * 0.05) * 30); c.lineTo(256, 512); c.lineTo(0, 512); c.fill();
  c.fillStyle = '#9fb1cc'; for (let i = 0; i < 6; i++) { const x = i * 44 + rnd() * 10, hh = 80 + rnd() * 140; c.fillRect(x, 512 - hh - 120, 30, hh + 120); }
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 0, 256, 512);
}

// ---------------------------------------------------------------- the sets
interface StageSet { root: TransformNode; lights: (PointLight | SpotLight | HemisphericLight)[]; dispose(): void; at(x: number, y: number, z: number): Vector3 }
function mat(scene: Scene, name: string, opts: { tex?: DynamicTexture; color?: string; emissive?: string | Color3; spec?: number; alpha?: number; uv?: [number, number] }) {
  const m = new StandardMaterial(name, scene);
  if (opts.tex) { m.diffuseTexture = opts.tex; if (opts.uv) { (m.diffuseTexture as DynamicTexture).uScale = opts.uv[0]; (m.diffuseTexture as DynamicTexture).vScale = opts.uv[1]; } }
  if (opts.color) m.diffuseColor = Color3.FromHexString(opts.color);
  if (opts.emissive) m.emissiveColor = typeof opts.emissive === 'string' ? Color3.FromHexString(opts.emissive) : opts.emissive;
  m.specularColor = new Color3(opts.spec ?? 0.12, opts.spec ?? 0.12, opts.spec ?? 0.12); m.specularPower = 48; m.maxSimultaneousLights = 10;
  if (opts.alpha !== undefined) { m.alpha = opts.alpha; m.backFaceCulling = false; }
  return m;
}
function box(scene: Scene, root: TransformNode, name: string, w: number, h: number, d: number, x: number, y: number, z: number, m: StandardMaterial) {
  const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene); b.parent = root; b.position.set(x, y + h / 2, z); b.material = m; b.isPickable = false; b.receiveShadows = true; return b;
}

/** the courtroom, local +z towards the judge. Room 14 × 18 m, 6 m high */
function courtroom(scene: Scene, origin: Vector3): StageSet & { gavel: TransformNode } {
  const root = new TransformNode('courtSet', scene); root.position.copyFrom(origin);
  const texs: DynamicTexture[] = []; const T = (n: string, w: number, h: number, f: (c: Ctx) => void) => { const t = paint(scene, n, w, h, f); texs.push(t); return t; };
  const floorT = T('courtFloor', 1024, 1024, c => wood(c, 1024, 1024, [122, 78, 46], 16)), darkT = T('courtDark', 512, 512, c => wood(c, 512, 512, [70, 40, 24], 6, true));
  const panelT = T('courtPanel', 512, 512, c => { c.fillStyle = '#cdbb98'; c.fillRect(0, 0, 512, 512); c.strokeStyle = 'rgba(120,90,50,.25)'; c.lineWidth = 6; c.strokeRect(24, 24, 464, 464); c.lineWidth = 2; c.strokeRect(44, 44, 424, 424); });
  const emblemT = T('courtEmblem', 1024, 1024, emblem); emblemT.hasAlpha = true;
  const winT = T('courtWin', 256, 512, windowView);
  const M = {
    floor: mat(scene, 'cFloor', { tex: floorT, uv: [3, 4], spec: 0.25 }), dark: mat(scene, 'cDark', { tex: darkT, spec: 0.3 }), panel: mat(scene, 'cPanel', { tex: panelT, uv: [6, 2] }),
    ceil: mat(scene, 'cCeil', { color: '#d9d2c4', emissive: '#0c0b09' }), glass: mat(scene, 'cGlass', { color: '#cfe9ff', alpha: 0.16, spec: 0.9 }), metal: mat(scene, 'cMetal', { color: '#3b3f46', spec: 0.6 }),
    drape: mat(scene, 'cDrape', { color: '#1aa3c4', emissive: '#06222a' }), leather: mat(scene, 'cLeather', { color: '#1c120e', spec: 0.1 }), win: mat(scene, 'cWin', { tex: winT, emissive: new Color3(0.95, 0.95, 0.95) }),
  };
  M.win.disableLighting = true;
  const W = 14, D = 18, H = 6;
  // shell
  const floor = MeshBuilder.CreateGround('cFloor', { width: W, height: D }, scene); floor.parent = root; floor.material = M.floor; floor.receiveShadows = true;
  const ceil = MeshBuilder.CreatePlane('cCeil', { width: W, height: D }, scene); ceil.parent = root; ceil.rotation.x = -Math.PI / 2; ceil.position.y = H; ceil.material = M.ceil;
  const wall = (name: string, w: number, x: number, z: number, ry: number) => {
    const up = MeshBuilder.CreatePlane(name, { width: w, height: H - 1.3 }, scene); up.parent = root; up.position.set(x, 1.3 + (H - 1.3) / 2, z); up.rotation.y = ry; up.material = M.panel;
    const lo = MeshBuilder.CreatePlane(name + 'Lo', { width: w, height: 1.3 }, scene); lo.parent = root; lo.position.set(x, 0.65, z); lo.rotation.y = ry; lo.material = M.dark;
  };
  wall('cWallN', W, 0, D / 2, 0); wall('cWallS', W, 0, -D / 2, Math.PI); wall('cWallE', D, W / 2, 0, Math.PI / 2); wall('cWallW', D, -W / 2, 0, -Math.PI / 2);
  // tall windows on the east wall with light falling in
  for (const z of [-5, 0, 5]) {
    const w = MeshBuilder.CreatePlane('cWin', { width: 1.6, height: 3.4 }, scene); w.parent = root; w.position.set(W / 2 - 0.02, 3.2, z); w.rotation.y = Math.PI / 2; w.material = M.win;
    for (const dz of [-0.82, -0.27, 0.27, 0.82]) box(scene, root, 'cWinFrame', 0.1, 3.5, 0.07, W / 2 - 0.05, 1.45, z + dz, M.dark);
    for (const y of [1.45, 4.9]) box(scene, root, 'cWinSill', 0.16, 0.08, 1.74, W / 2 - 0.06, y, z, M.dark);
    const beam = MeshBuilder.CreatePlane('cBeam', { width: 1.6, height: 7 }, scene); beam.parent = root; beam.position.set(W / 2 - 2.6, 2.2, z - 0.2); beam.rotation.set(0, Math.PI / 2, 0.75);
    const bm = new StandardMaterial('cBeamM', scene); bm.emissiveColor = new Color3(1, 0.93, 0.78); bm.disableLighting = true; bm.alpha = 0.07; bm.backFaceCulling = false; beam.material = bm;
  }
  // the judges' platform and bench
  box(scene, root, 'cDais', 9, 0.6, 3.2, 0, 0, 7.4, M.dark);
  for (const x of [-1.9, 0, 1.9]) { box(scene, root, 'cChair', 0.75, 1.55, 0.18, x, 0.6, 8.05, M.leather); }
  const emb = MeshBuilder.CreatePlane('cEmblem', { width: 2.7, height: 2.7 }, scene); emb.parent = root; emb.position.set(0, 4.5, D / 2 - 0.05); emb.rotation.y = scene.useRightHandedSystem ? Math.PI : 0;
  const em = new StandardMaterial('cEmblemM', scene); em.diffuseTexture = emblemT; em.useAlphaFromDiffuseTexture = true; em.emissiveColor = new Color3(0.42, 0.4, 0.37); em.backFaceCulling = false; em.specularColor = Color3.Black(); emb.material = em;
  for (const x of [-3.6, 3.6]) { const dr = MeshBuilder.CreateCylinder('cDrape', { diameterTop: 0.5, diameterBottom: 0.9, height: 4.6, tessellation: 18 }, scene); dr.parent = root; dr.position.set(x, 2.9, D / 2 - 0.45); dr.scaling.z = 0.35; dr.material = M.drape; }
  // the judge's bench, the judge and the gavel are Sketchfab models (CC BY), loaded in courtFilm; the gavel holder sits on the bench
  const gavel = new TransformNode('cGavel', scene); gavel.parent = root; gavel.position.set(0.95, 1.55, 5.9);
  // the defendant's glass box (west side)
  box(scene, root, 'cDockBase', 2.6, 0.25, 3.4, -5.3, 0, 2.6, M.dark);
  for (const [w, d, x, z] of [[2.6, 0.05, -5.3, 0.9], [2.6, 0.05, -5.3, 4.3], [0.05, 3.4, -4.0, 2.6]] as const) box(scene, root, 'cDockGlass', w, 2.35, d, x, 0.25, z, M.glass);
  for (const [x, z] of [[-4.0, 0.9], [-4.0, 4.3], [-6.6, 0.9], [-6.6, 4.3]]) box(scene, root, 'cDockPost', 0.07, 2.4, 0.07, x, 0.25, z, M.metal);
  box(scene, root, 'cDockTop', 0.07, 0.07, 3.4, -4.0, 2.6, 2.6, M.metal);
  // witness stand (east), two tables, the barrier and the public benches
  box(scene, root, 'cStand', 1.1, 1.15, 0.7, 4.3, 0, 3.0, M.dark); box(scene, root, 'cStandTop', 1.25, 0.05, 0.8, 4.3, 1.15, 3.0, M.leather);
  for (const x of [-2.6, 2.6]) { box(scene, root, 'cTable', 2.4, 0.78, 0.9, x, 0, 0.6, M.dark); box(scene, root, 'cTableTop', 2.5, 0.04, 1.0, x, 0.78, 0.6, M.leather); }
  box(scene, root, 'cRail', 5.2, 0.08, 0.08, -3.4, 0.95, -2.2, M.dark); box(scene, root, 'cRail', 5.2, 0.08, 0.08, 3.4, 0.95, -2.2, M.dark);
  for (let x = -5.8; x <= 5.8; x += 0.5) if (Math.abs(x) > 0.8) box(scene, root, 'cBaluster', 0.06, 0.95, 0.06, x, 0, -2.2, M.dark);
  for (const z of [-4.4, -5.9, -7.4]) for (const x of [-3.6, 3.6]) { box(scene, root, 'cPew', 5, 0.45, 0.5, x, 0, z, M.dark); box(scene, root, 'cPewBack', 5, 0.55, 0.08, x, 0.45, z - 0.24, M.dark); }
  // lights: warm ceiling lamps, the window daylight, a soft fill
  const lights: (PointLight | HemisphericLight | SpotLight)[] = [];
  const hemi = new HemisphericLight('cHemi', new Vector3(0.2, 1, -0.1), scene); hemi.intensity = 0.3; hemi.diffuse = Color3.FromHexString('#fff1dc'); hemi.groundColor = Color3.FromHexString('#3a2a1e'); lights.push(hemi);
  for (const [x, z] of [[-3.5, 5], [3.5, 5], [-3.5, -1], [3.5, -1], [0, -5.5]]) { const l = new PointLight('cLamp', origin.add(new Vector3(x, H - 0.5, z)), scene); l.intensity = 4.5; l.range = 10; l.diffuse = Color3.FromHexString('#ffe2b8'); lights.push(l); }
  const sun = new SpotLight('cSun', origin.add(new Vector3(W / 2 + 1, 5.5, 0)), new Vector3(-1, -0.75, 0.1), 1.3, 2, scene); sun.intensity = 10; sun.range = 22; sun.diffuse = Color3.FromHexString('#fff3dc'); lights.push(sun);
  const judgeKey = new SpotLight('cJudgeKey', origin.add(new Vector3(0, 5.2, 3)), new Vector3(0, -0.6, 1), 0.9, 4, scene); judgeKey.intensity = 5; judgeKey.range = 10; lights.push(judgeKey);
  for (const m of root.getChildMeshes()) m.isPickable = false;
  return { root, lights, gavel, at: (x, y, z) => origin.add(new Vector3(x, y, z)), dispose: () => { for (const l of lights) l.dispose(); root.dispose(false, true); for (const t of texs) t.dispose(); } };
}

/** the cell: 3 × 4 m concrete room, a bunk, a high barred window with moonlight, bars at the front (local −z) */
function cell(scene: Scene, origin: Vector3): StageSet {
  const root = new TransformNode('cellSet', scene); root.position.copyFrom(origin);
  const conT = paint(scene, 'cellCon', 512, 512, c => concrete(c, 512, 512, 104)), floorT = paint(scene, 'cellFloor', 512, 512, c => concrete(c, 512, 512, 64));
  const con = mat(scene, 'cellConM', { tex: conT, uv: [2, 1] }), fl = mat(scene, 'cellFloorM', { tex: floorT, uv: [2, 2] }), metal = mat(scene, 'cellMetal', { color: '#2b2f36', spec: 0.7 }), cloth = mat(scene, 'cellCloth', { color: '#4b5563' });
  const W = 3.2, D = 4, H = 3.2;
  const floor = MeshBuilder.CreateGround('cellFloor', { width: W, height: D }, scene); floor.parent = root; floor.material = fl;
  const ceil = MeshBuilder.CreatePlane('cellCeil', { width: W, height: D }, scene); ceil.parent = root; ceil.rotation.x = -Math.PI / 2; ceil.position.y = H; ceil.material = con;
  for (const [w, x, z, ry] of [[W, 0, D / 2, 0], [D, W / 2, 0, Math.PI / 2], [D, -W / 2, 0, -Math.PI / 2]] as const) { const p = MeshBuilder.CreatePlane('cellWall', { width: w, height: H }, scene); p.parent = root; p.position.set(x, H / 2, z); p.rotation.y = ry; p.material = con; }
  // the barred window, high on the back wall, the night sky behind it
  const sky = MeshBuilder.CreatePlane('cellSky', { width: 0.9, height: 0.6 }, scene); sky.parent = root; sky.position.set(0.3, 2.45, D / 2 - 0.01);
  const sm = new StandardMaterial('cellSkyM', scene); sm.emissiveColor = Color3.FromHexString('#152447'); sm.disableLighting = true; sky.material = sm;
  const moonDisc = MeshBuilder.CreateDisc('cellMoonDisc', { radius: 0.09, tessellation: 32 }, scene); moonDisc.parent = root; moonDisc.position.set(0.48, 2.58, D / 2 - 0.025); moonDisc.rotation.y = scene.useRightHandedSystem ? 0 : Math.PI;
  const mdm = new StandardMaterial('cellMoonDiscM', scene); mdm.emissiveColor = Color3.FromHexString('#e8f0ff'); mdm.disableLighting = true; mdm.backFaceCulling = false; moonDisc.material = mdm;
  for (let x = -0.3; x <= 0.31; x += 0.15) box(scene, root, 'cellWinBar', 0.045, 0.66, 0.045, 0.3 + x, 2.12, D / 2 - 0.04, metal);
  // the bunk with a grey blanket
  box(scene, root, 'cellBunk', 0.8, 0.45, 2, -1.15, 0, 0.6, metal); box(scene, root, 'cellMattress', 0.78, 0.12, 1.95, -1.15, 0.45, 0.6, cloth);
  // the bars at the front (the camera looks through them)
  for (let x = -W / 2 + 0.15; x < W / 2; x += 0.2) { const b = MeshBuilder.CreateCylinder('cellBar', { diameter: 0.035, height: H, tessellation: 8 }, scene); b.parent = root; b.position.set(x, H / 2, -D / 2); b.material = metal; }
  box(scene, root, 'cellBarH', W, 0.06, 0.06, 0, 1.05, -D / 2, metal); box(scene, root, 'cellBarH', W, 0.06, 0.06, 0, 2.3, -D / 2, metal);
  const lights: (PointLight | SpotLight | HemisphericLight)[] = [];
  const moon = new SpotLight('cellMoon', origin.add(new Vector3(0.3, 2.6, D / 2 + 0.6)), new Vector3(-0.15, -0.8, -1), 0.7, 3, scene); moon.intensity = 24; moon.range = 9; moon.diffuse = Color3.FromHexString('#9ab8ff'); lights.push(moon);
  const fill = new PointLight('cellFill', origin.add(new Vector3(0, 2.2, -3)), scene); fill.intensity = 2.0; fill.range = 8; fill.diffuse = Color3.FromHexString('#9aa9c7'); lights.push(fill);
  const beam = MeshBuilder.CreatePlane('cellBeam', { width: 0.9, height: 3.4 }, scene); beam.parent = root; beam.position.set(0.2, 1.5, 0.9); beam.rotation.set(-0.95, 0, 0);
  const bm = new StandardMaterial('cellBeamM', scene); bm.emissiveColor = new Color3(0.6, 0.72, 1); bm.disableLighting = true; bm.alpha = 0.08; bm.backFaceCulling = false; beam.material = bm;
  for (const m of root.getChildMeshes()) m.isPickable = false;
  return { root, lights, at: (x, y, z) => origin.add(new Vector3(x, y, z)), dispose: () => { for (const l of lights) l.dispose(); root.dispose(false, true); conT.dispose(); floorT.dispose(); } };
}

const DESK_YAW = Math.PI, JUDGE_YAW = Math.PI, GAVEL_YAW = 0;

// ---------------------------------------------------------------- the film
export async function courtFilm(rt: ChapterRuntime, L: CourtLines, opts: { from?: number } = {}) {
  const from = opts.from ?? 0, at = (n: number) => from <= n;
  const scene = rt.sb.world.scene, shadows = rt.sb.world.shadows, story = useStory.getState();
  const { Npc } = await import('../actors/npc');
  const { speak, speaking, stopVoice } = await import('../app/voice');
  // far below the city: nothing of it is seen from inside the closed rooms
  const CO = new Vector3(0, -240, 0), CE = new Vector3(40, -240, 0);
  const court = courtroom(scene, CO), jail = cell(scene, CE);
  const [damir, arman, mira] = await Promise.all([Npc.load('damir', scene), Npc.load('arman', scene), Npc.load('mira', scene)]);
  const heroes = await Promise.all((['kai', 'aiko', 'ren', 'yuna'] as HeroId[]).map(id => Hero.load(id, scene, shadows)));
  // a courtroom is no place for the emoji bursts the gestures show in the city (👉 🙋)
  for (const a of [damir, arman, mira, ...heroes]) a.animator.onShot = null;
  // Sketchfab models (CC BY, credited in docs/ASSET_LICENSES.md): «a judge» by sitisaidah1981, «Courtroom Judge Desk» by
  // clarkelsmith, «Judge's Gavel» by rynnytry — decimated and compressed by tools/pipeline (models-opt/court-*.glb)
  const { LoadAssetContainerAsync } = await import('@babylonjs/core/Loading/sceneLoader');
  const [deskC, judgeC, gavelC] = await Promise.all(['court-desk', 'court-judge', 'court-gavel'].map(id => LoadAssetContainerAsync(`models-opt/${id}.glb`, scene)));
  const mount = (c: typeof deskC, parent: TransformNode, x: number, y: number, z: number, yaw: number, s = 1) => {
    c.addAllToScene(); const r = c.meshes[0]; r.parent = parent; r.position.set(x, y, z); r.rotationQuaternion = null; r.rotation.y = yaw; r.scaling.scaleInPlace(s);
    for (const m of c.meshes) { m.isPickable = false; m.receiveShadows = true; if (/^edge_color/.test(m.material?.name ?? '')) m.setEnabled(false); } // SketchUp edge lines
    for (const mt of c.materials) if ('maxSimultaneousLights' in mt) (mt as StandardMaterial).maxSimultaneousLights = 10;
    return r;
  };
  const desk = mount(deskC, court.root, 0, 0.6, 6.1, DESK_YAW, 0.85);
  const judgeRoot = new TransformNode('cJudge', scene); judgeRoot.parent = court.root; judgeRoot.position.set(0, 0.6, 6.85);
  const judgeModel = mount(judgeC, judgeRoot, 0, 0, 0, JUDGE_YAW);
  mount(gavelC, court.gavel, 0, 0, 0, GAVEL_YAW);
  void desk;
  // the judge is a static statue-like model: a slow breath and small turns of the body keep it alive
  let jt = 0; const judgeLook = { yaw: 0, want: 0 };
  const judge = {
    root: judgeRoot as TransformNode, meshes: judgeC.meshes,
    update(dt: number) { jt += dt; judgeLook.yaw += (judgeLook.want - judgeLook.yaw) * Math.min(1, dt * 2.5); judgeRoot.rotation.y = judgeLook.yaw + Math.sin(jt * 0.4) * 0.025; judgeModel.scaling.y = judgeModel.scaling.x * (1 + Math.sin(jt * 1.7) * 0.004); },
    gesture() { judgeLook.want = judgeLook.want ? 0 : (Math.random() < 0.5 ? -0.12 : 0.12); },
    dispose() { deskC.dispose(); judgeC.dispose(); gavelC.dispose(); judgeRoot.dispose(); },
  };
  // lighting: the sets' own lamps light only the sets and the cast, the city's lights skip them, and every material can
  // take all of a set's lamps (Babylon picks the first 4 lights of the scene by default — the city's came first)
  const castMeshes = [...damir.meshes, ...arman.meshes, ...mira.meshes, ...heroes.flatMap(h => h.meshes)];
  const courtMeshes = court.root.getChildMeshes(), jailMeshes = jail.root.getChildMeshes(), ours = [...courtMeshes, ...jailMeshes, ...castMeshes];
  const own = new Set([...court.lights, ...jail.lights]), others = scene.lights.filter(l => !own.has(l as never));
  for (const l of others) l.excludedMeshes.push(...ours);
  for (const l of court.lights) l.includedOnlyMeshes = [...courtMeshes, ...castMeshes];
  for (const l of jail.lights) l.includedOnlyMeshes = [...jailMeshes, ...damir.meshes];
  for (const m of castMeshes) if (m.material && 'maxSimultaneousLights' in m.material) (m.material as StandardMaterial).maxSimultaneousLights = 10;
  // the cast in the courtroom
  const place = (n: { root: TransformNode }, p: Vector3) => { n.root.position.copyFrom(p); };
  place(damir, court.at(-5.3, 0.25, 2.6)); damir.face(court.at(0, 1, 6));
  place(arman, court.at(4.3, 0, 3.55)); arman.face(court.at(0, 1, 6.5));
  place(mira, court.at(-1.5, 0, -3.25)); mira.face(court.at(0, 1, 6));
  const HP: [number, number][] = [[1.25, -3.3], [2.1, -3.45], [-2.4, -3.45], [3.0, -3.55]];
  heroes.forEach((h, i) => { const p = court.at(HP[i][0], 0, HP[i][1]); h.root.position.copyFrom(p); const t = court.at(0, 0, 6); h.root.rotation.y = Math.atan2(t.x - p.x, t.z - p.z); });
  const idle = { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false };
  const tick = rt.onTick(dt => { for (const h of heroes) h.animator.update(dt, idle); for (const n of [damir, arman, mira]) if (n.root.isEnabled()) n.update(dt, 0); judge.update(dt); });
  // the city's fog and the player's hero are off while the film plays
  const fog = scene.fogDensity, fogMode = scene.fogMode; scene.fogDensity = 0; scene.fogMode = 0;
  const playerHero = rt.sb.player.hero; playerHero?.root.setEnabled(false);
  // ---- frame state: subtitles, caption, the law panel, the verdict, the lesson card ----
  let skipped = false; const skip = waitAnswer().then(() => { skipped = true; });
  const frame: { line: Line | null; caption: string | null; black: number; title: string | null; law: FilmLaw | null } = { line: null, caption: null, black: 1, title: null, law: null };
  const show = () => story.set({ film: { line: frame.line, title: frame.title, caption: frame.caption, black: frame.black, cine: true, law: frame.law } });
  const pause = (s: number) => (skipped ? Promise.resolve() : Promise.race([rt.wait(s), skip]));
  const say = async (ls: Line[]) => {
    for (const l of ls) {
      if (skipped) break; frame.line = { who: l.who, text: l.text, mood: l.mood }; show(); void speak(l.who, l.text);
      const t0 = performance.now(); await pause(2.4 + l.text.length * 0.036);
      while (!skipped && speaking() && performance.now() - t0 < 14000) await pause(0.1);
    }
    frame.line = null; show(); stopVoice();
  };
  const fade = async (to: number, s = 0.6) => { const from = frame.black, n = 12; for (let k = 1; k <= n; k++) { frame.black = from + (to - from) * k / n; show(); await rt.wait(s / n); } };
  // ---- camera: cuts with a slow dolly ----
  const ov = { pos: new Vector3(), target: new Vector3(), fov: 0.7 }; let drift = Vector3.Zero(), tdrift = Vector3.Zero();
  const cut = (pos: Vector3, look: Vector3, fov = 0.7, d = Vector3.Zero(), td = Vector3.Zero()) => { ov.pos.copyFrom(pos); ov.target.copyFrom(look); ov.fov = fov; drift = d; tdrift = td; rt.sb.rig.override = ov; };
  const cam = rt.onTick(dt => { ov.pos.addInPlace(drift.scale(dt)); ov.target.addInPlace(tdrift.scale(dt)); });
  const C = (x: number, y: number, z: number) => court.at(x, y, z), J = (x: number, y: number, z: number) => jail.at(x, y, z);
  const strike = async (n = 1) => {
    for (let i = 0; i < n && !skipped; i++) {
      const g = court.gavel; for (let k = 0; k <= 6; k++) { g.rotation.x = -0.9 * Math.sin(k / 6 * Math.PI); await rt.wait(0.025); }
      gunSfx('gavel'); rt.sb.rig.shake = Math.max(rt.sb.rig.shake, 0.06); await rt.wait(0.28);
    }
  };
  setMusic('investigation'); musicHold(true);
  const cleanup = () => {
    tick(); cam(); stopVoice(); rt.sb.rig.override = null; story.set({ film: null }); story.answer();
    for (const n of [damir, arman, mira]) n.dispose(); judge.dispose(); for (const h of heroes) h.dispose();
    for (const l of others) l.excludedMeshes = l.excludedMeshes.filter(m => !ours.includes(m));
    court.dispose(); jail.dispose(); scene.fogDensity = fog; scene.fogMode = fogMode; playerHero?.root.setEnabled(true); musicHold(false);
  };
  try {
    if (from > 1) { frame.black = 0; show(); }
    // 1. title over black, then the room from the back corner
    if (at(1)) {
      frame.caption = 'БІР АЙДАН КЕЙІН · АЛМАТЫ ҚАЛАЛЫҚ СОТЫ'; show(); await pause(1.2);
      cut(C(-5.6, 3.7, -8.3), C(0.4, 1.6, 5), 0.85, new Vector3(0.18, -0.05, 0.12), new Vector3(0.05, 0, 0));
      await fade(0, 1.2); await say(L.intro); frame.caption = null; show();
    }
    // 2. the judge opens the hearing
    if (at(2)) {
      cut(C(0.45, 2.1, 2.7), C(0, 2.5, 6.85), 0.5, new Vector3(0, 0, 0.05)); await strike(1); judge.gesture(); await say(L.open);
    }
    // 3. Captain Arman as a witness
    if (at(3)) {
      cut(C(1.6, 1.75, 5.0), C(4.3, 1.62, 3.55), 0.48, new Vector3(-0.03, 0, -0.03)); arman.gesture('guide'); await say(L.witness);
    }
    // 4. the charges, one by one (the panel fills in on the right), with Damir's face in the glass box between them
    if (at(4)) {
      frame.law = { items: L.charges.map(c => ({ art: c.art, name: c.name, max: c.max, on: false })), verdict: null };
      for (let i = 0; i < L.charges.length && !skipped; i++) {
        frame.law.items.forEach((it, k) => { it.on = k <= i; (it as { cur?: boolean }).cur = k === i; });
        if (i % 2 === 0) cut(C(-0.6, 2.15, 3.3), C(0, 2.45, 6.85), 0.5, new Vector3(0.02, 0, 0.03));
        else cut(C(-2.7, 1.62, 3.4), C(-5.3, 1.75, 2.6), 0.5, new Vector3(0, 0, -0.03));
        await say([L.charges[i]]);
      }
      frame.law.items.forEach(it => { (it as { cur?: boolean }).cur = false; }); show();
    }
    // 5. the last word: Damir, then Mira listening
    if (at(5)) {
      cut(C(-2.5, 1.62, 1.9), C(-5.3, 1.78, 2.6), 0.42, new Vector3(0, 0, 0.03)); frame.law = null; show();
      await say(L.lastWord.slice(0, 1)); damir.gesture('respond'); await say(L.lastWord.slice(1));
      cut(C(-0.7, 1.6, -1.2), C(-1.5, 1.55, -3.25), 0.45); await pause(1.6);
    }
    // 6. the verdict from a low angle, the gavel, the stamp
    if (at(6)) {
      cut(C(0, 1.25, 3.7), C(0, 2.35, 6.85), 0.58, new Vector3(0, 0.02, 0.06)); judge.gesture();
      await say(L.verdict.slice(0, 1));
      frame.law = { items: L.charges.map(c => ({ art: c.art, name: c.name, max: c.max, on: true })), verdict: L.verdictCard }; show(); await strike(2); await pause(1.4);
      frame.law = null; show(); await say(L.verdict.slice(1));
    }
    // 7. the team in the public rows
    if (at(7)) {
      cut(C(0.3, 1.75, 0.4), C(0.4, 1.45, -3.4), 0.62, new Vector3(0, 0, -0.08)); await say(L.closing);
    }
    // 8. the cell: night, moonlight through the bars
    if (at(8)) {
      await fade(1, 0.8);
      place(damir, J(0.3, 0, 1.15)); damir.face(J(0.3, 2.4, 3)); judge.root.setEnabled(false); arman.root.setEnabled(false); mira.root.setEnabled(false); heroes.forEach(h => h.root.setEnabled(false));
      cut(J(0.55, 1.55, -3.4), J(0.2, 1.5, 1.2), 0.62, new Vector3(0, 0, 0.12)); frame.caption = 'ТҮЗЕУ МЕКЕМЕСІ · ТҮН'; show();
      await rt.wait(0.3); await fade(0, 1.2); await say(L.cell.slice(0, 1));
      damir.face(J(0.3, 1.6, -3)); await pause(0.8); frame.caption = null; show();
      cut(J(0.45, 1.62, -2.6), J(0.3, 1.6, 1.15), 0.5); await say(L.cell.slice(1)); // outside the front bars, so they stay in the shot
    }
    // 9. the card for the students
    if (at(9)) {
      await fade(0.88, 0.9); story.set({ film: { line: null, title: null, caption: null, black: 0.88, cine: true, law: null, lesson: L.lesson } });
      await pause(1.2); for (const l of L.lessonLine) { if (skipped) break; story.set({ film: { line: l, title: null, caption: null, black: 0.88, cine: true, law: null, lesson: L.lesson } }); void speak(l.who, l.text); const t0 = performance.now(); await pause(2.5 + l.text.length * 0.036); while (!skipped && speaking() && performance.now() - t0 < 14000) await pause(0.1); }
      await pause(6);
      await fade(1, 0.6);
    }
  } finally { cleanup(); }
}

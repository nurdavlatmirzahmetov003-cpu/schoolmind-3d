// S5 L1 (owner: «кіру беті — сайттағы CyberQuest логотипі 3D / анимациямен; 4 детектив пен көмекшілер әдемі
// қозғалып тұрады (тұру, қол бұлғау, би); камера баяу айналады, бірақ кейіпкерлер камераға қарайды; неон, бөлшектер,
// креативті»). The login stage of the lobby scene:
//   · the four detectives in an arc on the neon stage and the four companion bots in front of them, all turned to the
//     camera; one after another they wave, dance, bow, raise a hand… (each emote with its own effect, emoteFx)
//   · above them a hologram of the website's logo: the CQ mark (rounded plate + the two neon strokes + the spark dot,
//     built from public/brand/cyberquest-mark.svg's paths as glowing tubes) over the CYBERQUEST · АЛМАТЫ 2040 wordmark
//   · rising neon motes and the mark's glow
//   · the camera sweeps a slow arc; the whole group is framed into the part of the screen the login form leaves free
// Everything loads progressively (Kai first) and is disposed when the player enters the lobby.
import type { Scene } from '@babylonjs/core/scene';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Hero, type HeroId } from '../actors/hero';
import { Companion, type CompanionId } from '../actors/companion';
import { emoteFx } from '../actors/emoteFx';
import { sparkTexture } from '../story/fx';

const UP = Vector3.Up();
/** the team on the stage (left-handed scene, the camera in front at +z): the leads in front, the others a step back */
const HEROES: { id: HeroId; x: number; z: number; first: string }[] = [
  { id: 'kai', x: -0.7, z: -0.15, first: 'wave' }, { id: 'aiko', x: 0.7, z: -0.15, first: 'bow_proud' },
  { id: 'ren', x: -1.95, z: -0.5, first: 'respond' }, { id: 'yuna', x: 1.95, z: -0.5, first: 'dance' },
];
/** the bots: a low front row in the gaps between the detectives, BOLT flying over Ren's shoulder */
const BOTS: { id: CompanionId; at: Vector3 }[] = [
  { id: 'ayu', at: new Vector3(0, 0.5, 0.95) }, { id: 'barys', at: new Vector3(-1.35, 0.16, 0.85) },
  { id: 'tulki', at: new Vector3(1.35, 0.16, 0.85) }, { id: 'kyran', at: new Vector3(-2.35, 1.95, -0.6) },
];
/** what the detectives do between their idles */
/** height of the logo hologram's centre: the wordmark just over the detectives' heads */
const LOGO_Y = 2.98;
const MOVES = ['wave', 'dance', 'bow_proud', 'respond', 'dance2', 'byebye', 'guide', 'bow', 'call'];
/** the group's box (metres): width with the bots, height up to the top of the logo; its centre */
const GROUP = { w: 5.9, h: 3.95, c: new Vector3(0, 1.98, 0.1) };

/** SVG circular-arc command (endpoint form) → sampled points (the logo's strokes) */
function arc(x0: number, y0: number, r: number, large: boolean, sweep: boolean, x1: number, y1: number, n = 48) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = (x1 - x0) / 2, dy = (y1 - y0) / 2, d = Math.hypot(dx, dy);
  const h = Math.sqrt(Math.max(0, r * r - d * d)), s = large !== sweep ? 1 : -1;
  const cx = mx + s * h * (-dy / d), cy = my + s * h * (dx / d);
  let a0 = Math.atan2(y0 - cy, x0 - cx), a1 = Math.atan2(y1 - cy, x1 - cx);
  if (sweep && a1 < a0) a1 += Math.PI * 2; if (!sweep && a1 > a0) a1 -= Math.PI * 2;
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number]; });
}

export class LoginShow {
  private root: TransformNode; private logo: TransformNode;
  private heroes: { h: Hero; slot: (typeof HEROES)[number]; yaw: number; grow: number; next: number }[] = [];
  private bots: Companion[] = [];
  private glow: GlowLayer; private motes: ParticleSystem;
  private t = 0; private nextMove = 2.5; private alive = true; private moveIx = 0;
  readonly ready: Promise<void>;

  constructor(private scene: Scene, private shadows?: ShadowGenerator) {
    this.root = new TransformNode('loginShow', scene);
    this.glow = new GlowLayer('loginGlow', scene, { blurKernelSize: 40, mainTextureRatio: 0.5 }); this.glow.intensity = 0.6;
    this.logo = this.buildLogo();
    this.motes = this.buildMotes();
    this.ready = this.load();
  }

  // ---- the logo hologram ----
  private buildLogo() {
    const scene = this.scene, logo = new TransformNode('loginLogo', scene); logo.parent = this.root; logo.position.set(0, LOGO_Y, -0.6);
    const mark = new TransformNode('logoMark', scene); mark.parent = logo;
    const S = 1.0 / 48, P = (x: number, y: number) => new Vector3((x - 24) * S, (24 - y) * S, 0); // SVG (x right, y down) → mark plane (camera at +z: screen right is +x)
    // the rounded plate: a soft-edged glass tile
    const pt = new DynamicTexture('logoPlate', 256, scene, true), c = pt.getContext() as CanvasRenderingContext2D;
    c.clearRect(0, 0, 256, 256); c.fillStyle = 'rgba(41,36,85,0.92)'; c.beginPath(); c.roundRect(6, 6, 244, 244, 72); c.fill();
    c.strokeStyle = 'rgba(128,245,237,0.55)'; c.lineWidth = 5; c.stroke(); pt.hasAlpha = true; pt.update();
    const pm = new StandardMaterial('logoPlateMat', scene); pm.diffuseTexture = pt; pm.emissiveTexture = pt; pm.useAlphaFromDiffuseTexture = true; pm.disableLighting = true; pm.backFaceCulling = false;
    const plate = MeshBuilder.CreatePlane('logoPlate', { size: 48 * S }, scene); plate.parent = mark; plate.position.z = 0.03; plate.material = pm;
    const neon = (hex: string, k = 1.0) => { const m = new StandardMaterial('logoNeon' + hex, scene); m.emissiveColor = Color3.FromHexString(hex).scale(k); m.diffuseColor = Color3.Black(); m.disableLighting = true; return m; };
    const stroke = (pts: [number, number][], mat: StandardMaterial) => {
      const path = pts.map(([x, y]) => P(x, y)), r = 2 * S;
      const tube = MeshBuilder.CreateTube('logoStroke', { path, radius: r, tessellation: 16, cap: 0 }, scene); tube.parent = mark; tube.material = mat; this.glow.addIncludedOnlyMesh(tube);
      for (const p of [path[0], path[path.length - 1]]) { const cap = MeshBuilder.CreateSphere('logoCap', { diameter: 2 * r, segments: 12 }, scene); cap.parent = mark; cap.position.copyFrom(p); cap.material = mat; this.glow.addIncludedOnlyMesh(cap); }
    };
    const cyan = neon('#80f5ed'), pink = neon('#efa6f6');
    stroke(arc(35, 11, 17, true, false, 36, 35, 72), cyan);                                   // M35 11 a17 17 0 1 0 1 24
    stroke([...arc(30, 17, 9, true, false, 31, 30, 48), [39, 39]], pink);                        // M30 17 a9 9 0 1 0 1 13 l8 9
    stroke([[23, 23], [31, 31]], pink);                                                           // M23 23 l8 8
    const dot = MeshBuilder.CreateSphere('logoDot', { diameter: 6 * S, segments: 16 }, scene); dot.parent = mark; dot.position.copyFrom(P(36, 10)); dot.material = neon('#fff2ce', 1.2); this.glow.addIncludedOnlyMesh(dot);
    mark.position.y = 0.36;
    // the wordmark under it: gradient letters with a neon glow, like the website's header
    const wt = new DynamicTexture('logoWord', { width: 2048, height: 420 }, scene, true); wt.hasAlpha = true;
    const draw = () => {
      const g = wt.getContext() as CanvasRenderingContext2D; g.clearRect(0, 0, 2048, 420); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 230px "Exo 2 Variable", "Segoe UI", sans-serif'; (g as unknown as { letterSpacing: string }).letterSpacing = '22px';
      const grad = g.createLinearGradient(260, 0, 1790, 0); grad.addColorStop(0, '#6ee7ff'); grad.addColorStop(0.55, '#c084fc'); grad.addColorStop(1, '#f472b6');
      g.shadowColor = '#7c3aed'; g.shadowBlur = 40; g.fillStyle = grad; g.fillText('CYBERQUEST', 1024, 150); g.shadowBlur = 0; g.fillText('CYBERQUEST', 1024, 150);
      g.font = '700 92px "Exo 2 Variable", "Segoe UI", sans-serif'; (g as unknown as { letterSpacing: string }).letterSpacing = '40px';
      g.shadowColor = '#f472b6'; g.shadowBlur = 24; g.fillStyle = '#f9a8d4'; g.fillText('АЛМАТЫ · 2040', 1024, 338); wt.update();
    };
    draw(); void document.fonts?.load('900 100px "Exo 2 Variable"').then(() => { if (this.alive) draw(); });
    const wm = new StandardMaterial('logoWordMat', scene); wm.diffuseTexture = wt; wm.emissiveTexture = wt; wm.useAlphaFromDiffuseTexture = true; wm.disableLighting = true; wm.backFaceCulling = false;
    const word = MeshBuilder.CreatePlane('logoWord', { width: 3.0, height: 3.0 * 420 / 2048 }, scene); word.parent = logo; word.position.y = -0.5; word.material = wm;
    return logo;
  }

  private buildMotes() {
    const ps = new ParticleSystem('loginMotes', 420, this.scene); ps.particleTexture = sparkTexture(this.scene);
    ps.emitter = new Vector3(0, 0.2, 0); ps.minEmitBox = new Vector3(-4.2, 0, -2.5); ps.maxEmitBox = new Vector3(4.2, 0.4, 2.2);
    ps.color1 = new Color4(0.43, 0.9, 1, 0.9); ps.color2 = new Color4(0.96, 0.45, 0.8, 0.9); ps.colorDead = new Color4(0.5, 0.3, 1, 0);
    ps.minSize = 0.025; ps.maxSize = 0.075; ps.minLifeTime = 3; ps.maxLifeTime = 6.5; ps.emitRate = 70;
    ps.direction1 = new Vector3(-0.08, 1, -0.08); ps.direction2 = new Vector3(0.08, 1, 0.08); ps.minEmitPower = 0.25; ps.maxEmitPower = 0.6; ps.gravity = new Vector3(0, 0.02, 0);
    ps.blendMode = ParticleSystem.BLENDMODE_ADD; ps.start();
    return ps;
  }

  // ---- the team ----
  private async load() {
    for (const slot of HEROES) { // one by one, Kai first: the stage fills up while the rest downloads
      const h = await Hero.load(slot.id, this.scene, this.shadows); if (!this.alive) { h.dispose(); return; }
      h.root.parent = this.root; h.root.position.set(slot.x, 0.16, slot.z); h.root.scaling.setAll(0.001);
      this.heroes.push({ h, slot, yaw: 0, grow: 0, next: 0.9 + this.heroes.length * 0.5 });
      if (slot.id === 'kai') this.loadBots();
    }
  }
  private loadBots() {
    for (const b of BOTS) {
      const c = new Companion(this.scene, b.id, this.shadows); c.setHome(b.at); c.root.parent = this.root; this.bots.push(c);
      void c.ready.then(() => { if (this.alive) c.setMood('happy', 2); });
    }
  }

  /** where the camera stands and looks: a slow arc in front, the group fitted into `region` (normalized screen x0, y0,
   *  x1, y1 — the part the form leaves free) */
  camera(dt: number, aspect: number, region: [number, number, number, number]) {
    this.t += dt;
    const fov = 0.62, tv = Math.tan(fov / 2), [x0, y0, x1, y1] = region, fw = x1 - x0, fh = y1 - y0;
    const D = Math.max(GROUP.w / (2 * fw * aspect), GROUP.h / (2 * fh)) / tv * 1.04;
    const a = Math.sin(this.t * 0.11) * 0.3, el = 0.1 + Math.sin(this.t * 0.07) * 0.04;
    const back = new Vector3(Math.sin(a), el, Math.cos(a)).normalize(), f = back.negate();
    const right = Vector3.Cross(f, UP).normalize(), up = Vector3.Cross(right, f).normalize(); // screen right / up (left-handed: looking −z, right is +x)
    const halfH = D * tv, halfW = halfH * aspect, ox = ((x0 + x1) / 2 - 0.5) * 2 * halfW, oy = (0.5 - (y0 + y1) / 2) * 2 * halfH;
    const shift = right.scale(-ox).add(up.scale(-oy)), target = GROUP.c.add(shift);
    return { pos: GROUP.c.add(back.scale(D)).add(shift), target, fov };
  }

  update(dt: number, camPos: Vector3) {
    // the hologram turns a little towards the camera and breathes
    const ly = Math.atan2(camPos.x - this.logo.position.x, camPos.z - this.logo.position.z);
    this.logo.rotationQuaternion = Quaternion.RotationAxis(UP, ly * 0.85 + Math.sin(this.t * 0.6) * 0.12);
    this.logo.position.y = LOGO_Y + Math.sin(this.t * 1.1) * 0.05;
    this.glow.intensity = 0.55 + Math.sin(this.t * 2.3) * 0.08 + (Math.sin(this.t * 17) > 0.97 ? 0.3 : 0); // a hologram flicker now and then
    for (const e of this.heroes) {
      const h = e.h, p = h.root.position;
      if (e.grow === 0) emoteFx(h.root, 'equip'); // a sparkle ring as each detective steps in
      e.grow = Math.min(1, e.grow + dt * 1.8); const s = e.grow * e.grow * (3 - 2 * e.grow); h.root.scaling.setAll(Math.max(0.001, s));
      const want = Math.atan2(camPos.x - p.x, camPos.z - p.z) * 0.9; e.yaw += (want - e.yaw) * Math.min(1, dt * 4);
      h.root.rotationQuaternion = Quaternion.RotationAxis(UP, e.yaw);
      h.animator.update(dt, { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false });
      // each one's first move soon after appearing, then the shared rota
      if (e.next > 0) { e.next -= dt; if (e.next <= 0 && h.animator.has(e.slot.first)) h.animator.play(e.slot.first, { fadeIn: 0.25, fadeOut: 0.4 }); }
    }
    this.nextMove -= dt;
    if (this.nextMove <= 0 && this.heroes.length) {
      const idle = this.heroes.filter(e => !e.h.animator.playingShot && e.next <= 0);
      if (idle.length) {
        const e = idle[Math.floor(Math.random() * idle.length)], move = MOVES[this.moveIx++ % MOVES.length];
        if (e.h.animator.has(move)) e.h.animator.play(move, { fadeIn: 0.25, fadeOut: 0.4 });
        const b = this.bots[Math.floor(Math.random() * this.bots.length)]; b?.setMood(move.startsWith('dance') ? 'love' : 'happy', 2.5);
      }
      this.nextMove = 2.6 + Math.random() * 1.6;
    }
    for (const b of this.bots) b.update(dt, camPos);
  }

  dispose() {
    this.alive = false; this.motes.stop(); this.motes.dispose(false); this.glow.dispose();
    for (const e of this.heroes) e.h.dispose(); for (const b of this.bots) b.dispose();
    this.heroes = []; this.bots = []; this.root.dispose(false, true);
  }
}

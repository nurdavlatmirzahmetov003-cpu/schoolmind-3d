// Companions (M5): PIXEL the robot cat (guide), FROST the snow-leopard mech, BOLT the golden-eagle drone and SHADOW
// the cyber-fox. Each is a Blender-built GLB (tools/blender/*.py) with the same clip vocabulary (idle, move, run,
// happy, angry, sad, sleep, sit, surprised, special, play, eat). Moods drive both the body clip and the face:
// PIXEL draws its face on the visor screen, the others recolour their glowing eyes. Companions are never stuck in
// one emotion: calm → idle fidgets, long calm → sit, then sleep; enemies → angry; praise → happy; mistakes → sad.
import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';

export type CompanionId = 'ayu' | 'barys' | 'kyran' | 'tulki';
export type Mood = 'neutral' | 'happy' | 'angry' | 'sad' | 'surprised' | 'sleepy' | 'love' | 'thinking';
export type CompanionAction = 'play' | 'eat' | 'special' | 'sit' | 'happy' | 'sleep';

interface Spec { file: string; flying: boolean; hover: number; moveClip: string; runClip: string; eyes?: string; calm: string; face?: boolean; scale: number; loveClip: string; thinkClip: string;
  /** living-city stage: Sketchfab robots — logical clip name → the model's own clip, glowing materials recoloured by mood */
  robot?: boolean; clips?: Record<string, string>; glow?: RegExp; height?: number; fit?: 'y' | 'max';
  /** extra yaw so the model's face (eyes / screen) points along the root's +Z, i.e. at whatever the companion looks at */
  faceYaw?: number }
// Companions are robots (owner: «жануарлар емес, әр түрлі роботтар»): models from Sketchfab (CC BY, see ASSET_LICENSES),
// normalised by tools/blender/normalize.py. Their few clips are mapped to our mood vocabulary and a procedural layer
// (hop, spin, shake, droop, sway, lean) gives every mood a readable body language.
export const COMPANION_SPECS: Record<CompanionId, Spec> = {
  ayu: { file: 'robo-pixel', flying: true, hover: 0, moveClip: 'move', runClip: 'move', calm: '#67f3ff', scale: 1, loveClip: 'love', thinkClip: 'thinking', robot: true, glow: /body|screen/i, height: 0.75,
    clips: { idle: 'pose 1 - presentation', move: 'pose 1 - presentation', happy: 'pose 4 - warm welcome', love: 'pose 4 - warm welcome', wave: 'pose 3 - hello', play: 'pose 3 - hello', surprised: 'pose 2 - omfg', special: 'pose 2 - omfg', sad: 'pose 5 - sit sad', sleep: 'pose 5 - sit sad', sit: 'pose 5 - sit sad', thinking: 'pose 6 - presentation flipped', eat: 'pose 4 - warm welcome', angry: 'pose 6 - presentation flipped' } },
  barys: { file: 'robo-frost', flying: false, hover: 0, moveClip: 'move', runClip: 'move', calm: '#7df9ff', scale: 1, loveClip: 'idle', thinkClip: 'idle', robot: true, glow: /robot/i, height: 1.15, faceYaw: Math.PI,
    clips: { idle: 'Take 001', move: 'Take 001' } },
  kyran: { file: 'robo-bolt', flying: true, hover: 0, moveClip: 'move', runClip: 'move', calm: '#ffb020', scale: 1, loveClip: 'happy', thinkClip: 'idle', robot: true, glow: /root/i, height: 0.95, fit: 'max', faceYaw: Math.PI,
    clips: { idle: 'Armature|idle', move: 'Armature|idle', angry: 'Armature|Attack ', special: 'Armature|Fire', surprised: 'Armature|DodgeLeft', happy: 'Armature|DodgeRight', play: 'Armature|DodgeLeft', eat: 'Armature|DodgeRight' } },
  tulki: { file: 'robo-shadow', flying: false, hover: 0, moveClip: 'move', runClip: 'move', calm: '#c084fc', scale: 1, loveClip: 'idle', thinkClip: 'idle', robot: true, glow: /body|mars|tiroir/i, height: 0.85, faceYaw: Math.PI,
    clips: { idle: 'Take 001', move: 'Take 001' } },
};
const MOOD_EYES: Partial<Record<Mood, string>> = { angry: '#ff3355', sad: '#6fa8ff', love: '#ff7eb6', surprised: '#ffe066', sleepy: '#334155' };
/** clip + loop flag per mood (spec-dependent names resolved at runtime) */
const moodClip = (s: Spec, m: Mood): [string, boolean] => ({
  neutral: ['idle', true], happy: ['happy', false], angry: ['angry', true], sad: ['sad', true], surprised: ['surprised', false],
  sleepy: ['sleep', true], love: [s.loveClip, s.loveClip === 'wave'], thinking: [s.thinkClip, s.thinkClip !== 'special'],
} as Record<Mood, [string, boolean]>)[m];

export class Companion {
  readonly root: TransformNode;
  readonly pick: Mesh;
  readonly ready: Promise<void>;
  spec: Spec;
  mood: Mood = 'neutral';
  protected face: DynamicTexture | null = null; private model: TransformNode | null = null; private meshes: AbstractMesh[] = [];
  private eyeMats: PBRMaterial[] = []; private glowMats: { m: PBRMaterial; base: Color3 }[] = []; private pose = { y: 0, rx: 0, ry: 0, rz: 0 }; private eyeColor = new Color3(); private eyeTarget = new Color3();
  private groups = new Map<string, AnimationGroup>(); private clip: AnimationGroup | null = null; private clipName = ''; private fades: [AnimationGroup, number, number][] = [];
  private t = Math.random() * 10; private blink = 0; private nextBlink = 2; private moodTimer = 0; private spin = 0; private drawn = '';
  private home = new Vector3(); private last = new Vector3(); private speed = 0; private idleFor = 0; private visible = true; private acting = false;

  constructor(scene: Scene, readonly id: CompanionId, shadows?: ShadowGenerator) {
    this.spec = COMPANION_SPECS[id];
    this.root = new TransformNode('companion_' + id, scene);
    if (this.spec.face) this.face = new DynamicTexture('ayuFace', { width: 512, height: 320 }, scene, true);
    this.pick = MeshBuilder.CreateSphere('companionPick', { diameter: id === 'barys' ? 1.3 : 0.8 }, scene); this.pick.parent = this.root; this.pick.isVisible = false; this.pick.isPickable = true;
    if (!this.spec.flying) this.pick.position.y = id === 'barys' ? 0.6 : 0.35;
    this.ready = this.load(scene, shadows);
  }

  get flying() { return this.spec.flying; }
  get homePos() { return this.home; }
  get clips() { return [...this.groups.keys()]; }

  private async load(scene: Scene, shadows?: ShadowGenerator) {
    const c = this.container = await LoadAssetContainerAsync(`models-opt/${this.spec.file}.glb`, scene);
    c.addAllToScene();
    const model = this.model = c.meshes[0] as unknown as TransformNode; model.parent = this.root; model.scaling.scaleInPlace(this.spec.scale); model.rotationQuaternion = null;
    let faceMat: StandardMaterial | null = null;
    if (this.face) { faceMat = new StandardMaterial('ayuFaceMat', scene); faceMat.diffuseColor.set(0, 0, 0); faceMat.emissiveTexture = this.face; faceMat.specularColor.set(0.6, 0.6, 0.7); faceMat.specularPower = 96; }
    for (const m of c.meshes) {
      if (!m.getTotalVertices()) continue;
      m.isPickable = false; shadows?.addShadowCaster(m); this.meshes.push(m);
      m.alwaysSelectAsActiveMesh = !!m.skeleton; // skinned bodies move beyond their bind-pose bounds
      if (faceMat && m.material?.name === 'AYU_Face') m.material = faceMat;
      if (this.spec.eyes && m.material?.name === this.spec.eyes && !this.eyeMats.includes(m.material as PBRMaterial)) this.eyeMats.push(m.material as PBRMaterial);
      const mt = m.material as PBRMaterial | null;
      if (this.spec.glow && mt && this.spec.glow.test(mt.name) && 'emissiveColor' in mt && !this.glowMats.some(g => g.m === mt)) this.glowMats.push({ m: mt, base: mt.emissiveColor.clone() });
    }
    this.eyeColor = Color3.FromHexString(this.spec.calm); this.eyeTarget = this.eyeColor.clone();
    for (const g of c.animationGroups) { g.stop(); this.groups.set(g.name, g); }
    if (this.spec.clips) for (const [logical, real] of Object.entries(this.spec.clips)) { const g = this.groups.get(real); if (g) this.groups.set(logical, g); }
    if (this.spec.height) this.fitRobot(model);
    model.setEnabled(this.visible);
    this.playClip('idle', true);
    this.draw(true);
  }

  /** Sketchfab robots come in any unit: measure the real (skinned, rest-pose) geometry and scale it to the spec height,
   *  feet on the ground and centred — skinned glTF bounds alone are not reliable */
  private fitRobot(model: TransformNode) {
    const lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9), tmp = new Vector3();
    model.computeWorldMatrix(true);
    for (const m of this.meshes) {
      m.computeWorldMatrix(true); m.skeleton?.returnToRest(); m.skeleton?.prepare(true);
      const pd = m.getPositionData(true, true); if (!pd) continue; const wm = m.getWorldMatrix();
      for (let i = 0; i < pd.length; i += 3) { Vector3.TransformCoordinatesFromFloatsToRef(pd[i], pd[i + 1], pd[i + 2], wm, tmp); lo.minimizeInPlace(tmp); hi.maximizeInPlace(tmp); }
    }
    const size = hi.subtract(lo); if (size.y <= 0) return;
    const ref = this.spec.fit === 'max' ? Math.max(size.x, size.y, size.z) : size.y, s = this.spec.height! / ref;
    const at = this.root.getAbsolutePosition();
    model.scaling.scaleInPlace(s);
    model.position.set(-((lo.x + hi.x) / 2 - at.x) * s, -(lo.y - at.y) * s, -((lo.z + hi.z) / 2 - at.z) * s);
    this.base = model.position.clone();
  }
  private base = new Vector3();
  private skinBase: { m: PBRMaterial; albedo: Color3; emissive: Color3 }[] = [];
  /** colour variant: multiplies the albedo of every body material and recolours the glowing parts */
  setSkin(tint: string, glow: string) {
    const apply = () => {
      if (!this.skinBase.length) for (const m of new Set(this.meshes.map(x => x.material).filter(Boolean)) as Set<PBRMaterial>) if ('albedoColor' in m && !this.eyeMats.includes(m)) this.skinBase.push({ m, albedo: m.albedoColor.clone(), emissive: m.emissiveColor.clone() });
      const t = Color3.FromHexString(tint), g = Color3.FromHexString(glow);
      for (const b of this.skinBase) {
        b.m.albedoColor = b.albedo.multiply(t);
        const e = b.emissive; if (e.r + e.g + e.b > 0.2) b.m.emissiveColor = g.scale(Math.max(e.r, e.g, e.b));
        if (b.m.emissiveTexture && !this.face) b.m.emissiveColor = g; // baked glow lines take the skin colour
      }
      this.spec = { ...this.spec, calm: glow }; this.eyeTarget = Color3.FromHexString(MOOD_EYES[this.mood] ?? glow);
    };
    void this.ready.then(apply);
  }
  setVisible(v: boolean) { this.visible = v; this.model?.setEnabled(v); }
  private talkOpen = 0; private talkShape = '-';
  /** M11 lip sync: mouth openness 0–1 and shape (O / A / E / -) from the voice frames. A visor face draws a mouth;
   *  the Sketchfab robots (PIXEL included) have none, so their glowing screen pulses and the head nods with the syllables */
  setTalk(open: number, shape: string) { this.talkOpen += (open - this.talkOpen) * 0.6; if (this.talkOpen < 0.01) this.talkOpen = 0; this.talkShape = shape; if (this.face) this.draw(); }
  setHome(p: Vector3) { this.home.copyFrom(p); this.root.position.copyFrom(p); this.last.copyFrom(p); }
  /** happy reaction to a click/tap */
  poke() { if (this.spec.face) this.spin = 1; this.setMood('happy', 2.2); }
  // ---- lobby viewer (A18): drag to turn the companion all the way round; it turns back to the camera later ----
  private userYaw = 0; private userHold = 0;
  turnBy(d: number) { this.userYaw += d; this.userHold = 4; }
  /** a floating emoji bubble above the companion (pops, rises, fades) */
  emoji(e: string) {
    const scene = this.root.getScene(), tex = new DynamicTexture('cmpEmoji', 256, scene, true), c = tex.getContext() as CanvasRenderingContext2D;
    c.clearRect(0, 0, 256, 256); c.font = '180px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 128, 140); tex.hasAlpha = true; tex.update();
    // the Fluent 3D picture replaces the font glyph as soon as it is loaded (public/emoji, see ui/fancy.tsx)
    const img = new Image(); img.onload = () => { c.clearRect(0, 0, 256, 256); c.drawImage(img, 16, 16, 224, 224); tex.update(); };
    img.src = `emoji/${[...e].filter(ch => ch !== '️').map(ch => ch.codePointAt(0)!.toString(16)).join('-')}.webp`;
    const m = new StandardMaterial('cmpEmojiMat', scene); m.diffuseTexture = tex; m.emissiveColor = Color3.White(); m.disableLighting = true; m.useAlphaFromDiffuseTexture = true; m.backFaceCulling = false;
    const plane = MeshBuilder.CreatePlane('cmpEmoji', { size: 0.42 }, scene); plane.material = m; plane.billboardMode = 7; plane.isPickable = false;
    const top = (this.spec.height ?? 0.8) + (this.spec.flying ? 0.15 : 0.25);
    let t = 0; const obs = scene.onBeforeRenderObservable.add(() => {
      t += Math.min(0.05, scene.getEngine().getDeltaTime() / 1000); const k = Math.min(1, t / 0.25);
      plane.position.set(this.root.position.x, this.root.position.y + top + t * 0.25, this.root.position.z);
      plane.scaling.setAll(k < 1 ? 0.4 + 0.75 * Math.sin(k * Math.PI * 0.62) : 1); m.alpha = t > 1.4 ? Math.max(0, 1 - (t - 1.4) / 0.5) : 1;
      if (t > 1.9) { obs.remove(); plane.dispose(); m.dispose(); tex.dispose(); }
    });
  }
  setMood(m: Mood, seconds = 0) {
    if (m !== this.mood || !this.acting) { this.mood = m; this.acting = false; const [clip, loop] = moodClip(this.spec, m); this.playClip(clip, loop); }
    this.moodTimer = seconds; this.idleFor = 0;
    this.eyeTarget = Color3.FromHexString(MOOD_EYES[m] ?? this.spec.calm);
  }
  /** one-off action (feeding, playing with a toy, the special ability); returns when it ends */
  act(a: CompanionAction): Promise<void> {
    const g = this.groups.get(a) ?? this.groups.get(a === 'eat' ? 'happy' : a === 'play' ? 'happy' : 'idle');
    if (!g) return Promise.resolve();
    this.acting = true; this.idleFor = 0; this.mood = a === 'eat' || a === 'play' || a === 'happy' ? 'happy' : 'neutral'; this.eyeTarget = Color3.FromHexString(MOOD_EYES[this.mood] ?? this.spec.calm); this.drawn = '';
    this.playClip(g.name, a === 'sit' || a === 'sleep');
    if (a === 'sit' || a === 'sleep') return Promise.resolve();
    return new Promise(res => g.onAnimationGroupEndObservable.addOnce(() => { this.acting = false; res(); }));
  }

  private playClip(name: string, loop: boolean) {
    const g = this.groups.get(name) ?? this.groups.get('idle'); if (!g) return;
    if (this.clipName === g.name && g.isPlaying) return;
    const prev = this.clip; this.clip = g; this.clipName = g.name;
    g.start(loop, 1); g.setWeightForAllAnimatables(0);
    this.fades = this.fades.filter(f => f[0] !== g && f[0] !== prev);
    this.fades.push([g, 0, 1]); if (prev && prev !== g) this.fades.push([prev, 1, -1]);
    if (!loop) g.onAnimationGroupEndObservable.addOnce(() => {
      if (this.clip !== g) return; this.acting = false;
      const [back, l] = moodClip(this.spec, this.mood); this.playClip(l ? back : 'idle', true);
    });
  }

  private draw(force = false) {
    if (!this.face) return;
    const key = this.mood + (this.blink > 0 ? 'b' : '') + (this.talkOpen > 0.08 ? Math.round(this.talkOpen * 6) + this.talkShape : '');
    if (key === this.drawn && !force) return; this.drawn = key;
    const c = this.face.getContext() as CanvasRenderingContext2D, W = 512, H = 320;
    c.fillStyle = '#05060f'; c.fillRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(120,140,255,0.16)'); g.addColorStop(0.45, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const col = this.mood === 'angry' ? '#ff4d6d' : this.mood === 'love' ? '#ff7eb6' : this.mood === 'sad' ? '#7dd3fc' : this.mood === 'thinking' ? '#a78bfa' : '#67f3ff';
    c.strokeStyle = c.fillStyle = col; c.lineWidth = 20; c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = 30;
    const ey = 150;
    const eye = (x: number, side: number) => {
      if (this.blink > 0 || this.mood === 'sleepy') { c.beginPath(); c.moveTo(x - 46, ey); c.quadraticCurveTo(x, ey + (this.mood === 'sleepy' ? 16 : 6), x + 46, ey); c.stroke(); return; }
      switch (this.mood) {
        case 'happy': c.beginPath(); c.arc(x, ey + 22, 46, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); break;
        case 'angry': c.beginPath(); c.ellipse(x, ey + 8, 38, 40, 0, 0, Math.PI * 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(x - 70 * side, ey - 70); c.lineTo(x + 70 * side, ey - 6); c.lineTo(x + 70 * side, ey - 90); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; break;
        case 'sad': c.beginPath(); c.ellipse(x, ey + 14, 34, 38, 0, 0, Math.PI * 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(x + 70 * side, ey - 56); c.lineTo(x - 70 * side, ey + 4); c.lineTo(x - 70 * side, ey - 80); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; break;
        case 'surprised': c.beginPath(); c.arc(x, ey, 48, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(x, ey, 14, 0, Math.PI * 2); c.fill(); break;
        case 'love': c.beginPath(); c.moveTo(x, ey + 48); c.bezierCurveTo(x - 80, ey - 6, x - 44, ey - 62, x, ey - 22); c.bezierCurveTo(x + 44, ey - 62, x + 80, ey - 6, x, ey + 48); c.fill(); break;
        case 'thinking': c.beginPath(); c.ellipse(x, ey, 36, 50, 0, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0; c.fillStyle = '#05060f'; c.beginPath(); c.arc(x + 14, ey - 18, 16, 0, Math.PI * 2); c.fill(); c.fillStyle = col; c.shadowBlur = 30; break;
        default: {
          const gr = c.createRadialGradient(x, ey + 20, 6, x, ey, 56); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, '#2a3cff');
          c.fillStyle = gr; c.beginPath(); c.ellipse(x, ey, 40, 54, 0, 0, Math.PI * 2); c.fill();
          c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 14 * side + 6, ey - 22, 13, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(x - 12, ey + 20, 6, 0, Math.PI * 2); c.fill(); c.fillStyle = col; c.shadowBlur = 30;
        }
      }
    };
    eye(160, -1); eye(352, 1);
    if (this.mood === 'happy' || this.mood === 'love' || this.mood === 'neutral') { c.shadowBlur = 0; c.fillStyle = 'rgba(255,110,170,0.35)'; for (const x of [96, 416]) { c.beginPath(); c.ellipse(x, ey + 64, 30, 14, 0, 0, Math.PI * 2); c.fill(); } c.shadowBlur = 30; c.fillStyle = col; }
    c.lineWidth = 14; c.beginPath();
    if (this.talkOpen > 0.08) { // M11 lip sync: an open mouth from the voice frames (O round · A open · E wide)
      const o = Math.min(1, this.talkOpen), w = this.talkShape === 'O' ? 26 : this.talkShape === 'E' ? 52 : 40, h = 8 + o * (this.talkShape === 'E' ? 22 : 40);
      c.ellipse(256, 236, w * (0.75 + o * 0.25), h, 0, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0; c.fillStyle = '#05060f';
      c.beginPath(); c.ellipse(256, 236 + h * 0.15, w * 0.6 * (0.75 + o * 0.25), Math.max(2, h * 0.55), 0, 0, Math.PI * 2); c.fill(); c.fillStyle = col; c.shadowBlur = 30;
      this.face.update(); return;
    }
    if (this.mood === 'happy' || this.mood === 'love') c.arc(256, 226, 30, Math.PI * 0.12, Math.PI * 0.88);
    else if (this.mood === 'angry') { c.moveTo(220, 262); c.lineTo(240, 248); c.lineTo(256, 262); c.lineTo(272, 248); c.lineTo(292, 262); }
    else if (this.mood === 'sad') c.arc(256, 280, 26, Math.PI * 1.2, Math.PI * 1.8);
    else if (this.mood === 'surprised') c.arc(256, 252, 18, 0, Math.PI * 2);
    else if (this.mood === 'sleepy') { c.font = 'bold 54px Segoe UI, Arial'; c.fillText('z', 410, 90); c.font = 'bold 36px Segoe UI, Arial'; c.fillText('z', 450, 52); c.moveTo(240, 250); c.lineTo(272, 250); }
    else { c.moveTo(236, 240); c.quadraticCurveTo(246, 254, 256, 242); c.quadraticCurveTo(266, 254, 276, 240); }
    c.stroke();
    this.face.update();
  }

  update(dt: number, lookAt?: Vector3) {
    this.t += dt;
    // cross-fades
    for (const f of this.fades) { f[1] = Math.max(0, Math.min(1, f[1] + f[2] * dt * 6)); f[0].setWeightForAllAnimatables(f[1]); if (f[1] <= 0 && f[2] < 0) f[0].stop(); }
    this.fades = this.fades.filter(f => (f[2] > 0 ? f[1] < 1 : f[1] > 0));
    this.nextBlink -= dt; if (this.nextBlink <= 0) { this.blink = 0.13; this.nextBlink = 2.2 + Math.random() * 3; }
    if (this.blink > 0) this.blink -= dt;
    if (this.moodTimer > 0) { this.moodTimer -= dt; if (this.moodTimer <= 0) this.setMood('neutral'); }
    // calm for long: ground companions sit down, later everybody dozes off
    if (this.mood === 'neutral' && !this.acting) {
      this.idleFor += dt;
      if (!this.spec.flying && this.idleFor > 20 && this.idleFor - dt <= 20) this.playClip('sit', true);
      if (this.idleFor > 45) this.setMood('sleepy');
    }
    this.draw();
    // eyes follow the mood colour; blinking dims them
    Color3.LerpToRef(this.eyeColor, this.eyeTarget, Math.min(1, dt * 6), this.eyeColor);
    const k = this.blink > 0 ? 0.15 : 1;
    for (const m of this.eyeMats) m.emissiveColor.copyFrom(this.eyeColor.scale(k * 1.6));
    // position: hover for flyers, ground for walkers
    const bounce = this.spin > 0 ? Math.sin((1 - this.spin) * Math.PI) * 0.22 : 0;
    if (this.spec.flying) this.root.position.set(this.home.x + Math.sin(this.t * 0.7) * 0.03, this.home.y + Math.sin(this.t * 1.9) * 0.03 + bounce, this.home.z);
    else this.root.position.copyFrom(this.home);
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 1.4);
    if (this.spec.robot && this.model) this.robotBody(dt);
    const v = Vector3.Distance(this.root.position, this.last) / Math.max(dt, 1e-3); this.last.copyFrom(this.root.position);
    this.speed += (v - this.speed) * Math.min(1, dt * 4);
    const moving = this.speed > (this.spec.flying ? 2.2 : 0.35);
    if (!this.acting) {
      if (moving && (this.mood === 'neutral' || this.mood === 'sleepy' || this.mood === 'angry')) {
        if (this.mood === 'sleepy') this.setMood('neutral');
        this.idleFor = 0; this.playClip(this.speed > 3.2 ? this.spec.runClip : this.spec.moveClip, true);
      } else if ((this.clipName === this.spec.moveClip || this.clipName === this.spec.runClip) && !moving) { const [c, l] = moodClip(this.spec, this.mood); this.playClip(l ? c : 'idle', true); }
    }
    // face the walking direction while moving, otherwise the point of interest
    let yaw = this.root.rotation.y;
    if (moving && !this.spec.flying) { const d = this.home.subtract(this.last); void d; }
    if (lookAt) yaw = Math.atan2(lookAt.x - this.root.position.x, lookAt.z - this.root.position.z);
    if (this.userHold > 0) this.userHold -= dt;
    else if (this.userYaw) { this.userYaw = Math.atan2(Math.sin(this.userYaw), Math.cos(this.userYaw)); this.userYaw *= 1 - Math.min(1, dt * 1.6); if (Math.abs(this.userYaw) < 1e-3) this.userYaw = 0; }
    yaw += this.userYaw;
    let dy = yaw - this.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.root.rotation.y += dy * Math.min(1, dt * (this.userHold > 0 ? 14 : 5)) + (this.spec.flying ? Math.sin(this.t * 0.9) * 0.002 : 0);
  }
  /** robots: mood body language on top of their own clips, and their glow follows the mood colour */
  private robotBody(dt: number) {
    const t = this.t, m = this.acting ? 'happy' : this.mood, want = { y: 0, rx: 0, ry: 0, rz: 0 };
    switch (m) {
      case 'happy': want.y = Math.abs(Math.sin(t * 7)) * 0.12; want.ry = Math.sin(t * 3) * 0.5; break;
      case 'love': want.y = 0.04 + Math.sin(t * 2) * 0.03; want.rz = Math.sin(t * 2.2) * 0.18; break;
      case 'angry': want.rx = 0.22; want.ry = Math.sin(t * 38) * 0.05; want.y = -0.03; break;
      case 'sad': want.rx = 0.3; want.y = -0.08; want.rz = Math.sin(t * 0.8) * 0.05; break;
      case 'surprised': want.y = 0.16 * Math.max(0, Math.sin(t * 5)); want.rx = -0.2; break;
      case 'sleepy': want.y = -0.12 + Math.sin(t * 1.2) * 0.015; want.rx = 0.35; want.rz = 0.1; break;
      case 'thinking': want.rz = 0.22; want.ry = Math.sin(t * 0.7) * 0.3; break;
      default: want.rz = Math.sin(t * 1.3) * 0.04; want.y = this.spec.flying ? Math.sin(t * 1.9) * 0.04 : 0;
    }
    want.rx += Math.min(0.35, this.speed * 0.06); // lean into the movement
    want.rx += this.talkOpen * 0.09; want.y += this.talkOpen * 0.015; // talking: small nods on the syllables
    const k = Math.min(1, dt * 6), p = this.pose;
    p.y += (want.y - p.y) * k; p.rx += (want.rx - p.rx) * k; p.ry += (want.ry - p.ry) * k; p.rz += (want.rz - p.rz) * k;
    this.model!.position.set(this.base.x, this.base.y + p.y, this.base.z); this.model!.rotation.set(p.rx, p.ry + (this.spec.faceYaw ?? 0), p.rz);
    const sleepy = this.mood === 'sleepy' ? 0.25 : 1, blink = (this.blink > 0 ? 0.35 : 1) * (1 + this.talkOpen * 1.6);
    for (const g of this.glowMats) { const e = g.base; const lvl = Math.max(e.r, e.g, e.b, 0.6); g.m.emissiveColor.copyFrom(this.eyeColor.scale(lvl * sleepy * blink)); }
  }
  /** frees everything the model brought: materials and textures no mesh uses any more (PIXEL's replaced face) and the
   *  animation groups stayed behind before (S5: the login stage builds and frees four companions each time) */
  dispose() { this.root.dispose(false, true); this.container?.dispose(); this.face?.dispose(); }
  private container: AssetContainer | null = null;
}

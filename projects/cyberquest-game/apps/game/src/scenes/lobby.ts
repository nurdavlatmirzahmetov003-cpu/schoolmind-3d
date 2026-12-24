// Lobby scene: the selected hero and the companion on a neon stage in front of an Almaty 2040 night backdrop.
// In 'auth' mode it is the login screen's stage (S5): the whole team and the logo hologram (scenes/loginShow.ts).
import type { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import '@babylonjs/core/Culling/ray';
import { createWorld, type World } from '../engine/boot';
import { Hero, type HeroId } from '../actors/hero';
import { Companion, type CompanionId, type Mood } from '../actors/companion';
import { LobbyArms, type ArmsSkin } from './lobbyArms';
import { LoginShow } from './loginShow';
import { loginLayout } from '../app/loginLayout';

export type LobbyMode = 'auth' | 'lobby';
const UP = new Vector3(0, 1, 0);

/** Paints a 360° night skyline: sky, stars, Alatau mountains, towers with lit windows, the TV tower. */
function paintBackdrop(tex: DynamicTexture) {
  const c = tex.getContext() as CanvasRenderingContext2D, W = 4096, H = 1024;
  const rnd = (() => { let s = 20401; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#03040f'); sky.addColorStop(0.45, '#120a3a'); sky.addColorStop(0.72, '#3b1466'); sky.addColorStop(0.86, '#7a1f6e'); sky.addColorStop(1, '#0a0a22');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { const y = rnd() * H * 0.6; c.globalAlpha = 0.3 + rnd() * 0.7; c.fillStyle = rnd() > 0.85 ? '#a5f3fc' : '#ffffff'; c.fillRect(rnd() * W, y, rnd() > 0.9 ? 3 : 2, 2); }
  c.globalAlpha = 1;
  // two mountain layers (periodic so the 360° wrap has no seam)
  const ridge = (base: number, amp: number, color: string, snow: boolean, seed: number) => {
    // sharp peaks: sums of |sin| with integer frequencies stay periodic over the full circle
    const h = (x: number) => { const u = x / W * Math.PI * 2; return base - amp * (0.18 + 0.42 * Math.abs(Math.sin(u * 4 + seed)) + 0.24 * Math.abs(Math.sin(u * 9 + seed * 2.3)) + 0.11 * Math.abs(Math.sin(u * 23 + seed * 5.1)) + 0.05 * Math.abs(Math.sin(u * 57 + seed))); };
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) c.lineTo(x, h(x)); c.lineTo(W, H); c.closePath(); c.fill();
    if (snow) { c.strokeStyle = '#c7d2fe70'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W; x += 4) c.lineTo(x, h(x)); c.stroke(); }
  };
  ridge(690, 300, '#1c1650', true, 1.3); ridge(750, 190, '#110d33', false, 4.1);
  // city: three depth layers of towers
  for (const [baseY, minH, maxH, col, win] of [[800, 60, 190, '#151238', 0.25], [860, 90, 280, '#0d0b26', 0.4], [930, 120, 330, '#070616', 0.55]] as const) {
    let x = 0;
    while (x < W) {
      const w = 34 + rnd() * 70, h = minH + rnd() * (maxH - minH) * (rnd() > 0.85 ? 1.35 : 1), top = baseY - h;
      c.fillStyle = col; c.fillRect(x, top, w, H - top);
      const hue = rnd() > 0.5 ? '#67e8f9' : rnd() > 0.5 ? '#f0abfc' : '#fde68a';
      for (let wy = top + 8; wy < baseY + 40; wy += 11) for (let wx = x + 5; wx < x + w - 5; wx += 9) if (rnd() < win) { c.globalAlpha = 0.35 + rnd() * 0.65; c.fillStyle = hue; c.fillRect(wx, wy, 4, 5); }
      c.globalAlpha = 1;
      if (rnd() > 0.7) { c.fillStyle = hue; c.fillRect(x, top - 3, w, 3); } // neon roof line
      if (rnd() > 0.88) { c.fillStyle = '#ff4fd8'; c.fillRect(x + w / 2 - 1, top - 40, 2, 40); c.beginPath(); c.arc(x + w / 2, top - 42, 4, 0, 7); c.fill(); }
      x += w + rnd() * 14;
    }
  }
  // Kok-Tobe style TV tower
  const tx = W * 0.5, base = 760;
  c.fillStyle = '#1e1b4b'; c.beginPath(); c.moveTo(tx - 26, base); c.lineTo(tx - 7, base - 300); c.lineTo(tx + 7, base - 300); c.lineTo(tx + 26, base); c.fill();
  c.fillRect(tx - 22, base - 330, 44, 34); c.fillRect(tx - 3, base - 470, 6, 140);
  c.fillStyle = '#67e8f9'; c.fillRect(tx - 22, base - 322, 44, 5); c.fillStyle = '#ff4fd8'; c.fillRect(tx - 22, base - 308, 44, 4); c.beginPath(); c.arc(tx, base - 472, 6, 0, 7); c.fill();
  // horizon glow
  const glow = c.createLinearGradient(0, 700, 0, H); glow.addColorStop(0, '#f0abfc00'); glow.addColorStop(0.5, '#a855f733'); glow.addColorStop(1, '#22d3ee22');
  c.fillStyle = glow; c.fillRect(0, 700, W, H - 700);
  tex.update();
}

const COMPANION_NAMES: Record<CompanionId, string> = { ayu: 'PIXEL', barys: 'FROST', kyran: 'BOLT', tulki: 'SHADOW' };
/** every companion's own emotions, shown one after another on each tap (A18) */
const COMPANION_EMOTES: Record<CompanionId, { mood: Mood; emoji: string; line: string }[]> = {
  ayu: [
    { mood: 'happy', emoji: '\u{1F604}', line: 'Сәлем, детектив! Бүгін кімді құтқарамыз?' },
    { mood: 'love', emoji: '\u{1F496}', line: 'Сен — менің ең үздік серіктесімсің!' },
    { mood: 'surprised', emoji: '\u{1F632}', line: 'Ой! Тағы бір күдікті хабарлама ма?' },
    { mood: 'thinking', emoji: '\u{1F914}', line: 'Хм... Бұл сілтеме күмәнді сияқты.' },
    { mood: 'angry', emoji: '\u{1F620}', line: 'MASK-ке біздің қалада жол жоқ!' },
    { mood: 'sleepy', emoji: '\u{1F634}', line: 'Ұйқым келді... бірақ қала бізді күтіп тұр!' },
  ],
  barys: [
    { mood: 'happy', emoji: '\u2744\uFE0F', line: 'FROST дайын! Қорғаныс қалқаны қосулы.' },
    { mood: 'love', emoji: '\u{1F499}', line: 'Сенімен бірге кез келген шабуылға төтеп береміз.' },
    { mood: 'surprised', emoji: '\u26A1', line: 'Датчиктер бір нәрсені сезді!' },
    { mood: 'angry', emoji: '\u{1F6E1}\uFE0F', line: 'Ешбір вирус бұл қалқаннан өтпейді!' },
    { mood: 'sleepy', emoji: '\u{1F634}', line: 'Қуатты үнемдеу режимі... з-з-з.' },
  ],
  kyran: [
    { mood: 'happy', emoji: '\u{1F985}', line: 'BOLT әуеде! Жоғарыдан бәрі көрінеді.' },
    { mood: 'surprised', emoji: '\u{1F4E1}', line: 'Жаңа сигнал! Тексеріп көрейік.' },
    { mood: 'love', emoji: '\u{1F31F}', line: 'Сенің командаңда ұшу — мақтаныш!' },
    { mood: 'angry', emoji: '\u{1F525}', line: 'Дрондарды көрсем, бірден хабарлаймын!' },
    { mood: 'sleepy', emoji: '\u{1F634}', line: 'Қанаттарым демалсын...' },
  ],
  tulki: [
    { mood: 'happy', emoji: '\u{1F98A}', line: 'SHADOW осында... байқамадың ба?' },
    { mood: 'thinking', emoji: '\u{1F575}\uFE0F', line: 'Із қалдырмай жүру — менің өнерім.' },
    { mood: 'surprised', emoji: '\u{1F440}', line: 'Көлеңкеде біреу жасырынып тұр!' },
    { mood: 'love', emoji: '\u{1F49C}', line: 'Сенімен бірге құпияларды ашу қызық!' },
    { mood: 'sleepy', emoji: '\u{1F634}', line: 'Көлеңкеде аздап мызғып алайын...' },
  ],
};

export class LobbyScene {
  readonly world: World;
  hero: Hero | null = null; heroId: HeroId | null = null;
  /** the equipped companion (property keeps its historic name) */
  ayu: Companion;
  mode: LobbyMode = 'auth';
  onHeroClick?: () => void; onCompanionClick?: (who: string, line: string) => void;
  private emoteStep = 0;
  /** a tap on the companion: its next emotion — face / body clip, emoji bubble and its own line */
  companionEmote() {
    const list = COMPANION_EMOTES[this.ayu.id], e = list[this.emoteStep++ % list.length];
    if (e.mood === 'happy') this.ayu.poke(); else this.ayu.setMood(e.mood, 3);
    this.ayu.emoji(e.emoji); this.onCompanionClick?.(COMPANION_NAMES[this.ayu.id], e.line);
  }
  private camera: FreeCamera; private heroPick: Mesh; private rings: Mesh[] = [];
  private t = 0; private heroYaw = 0; private targetYaw = 0; private orbit = 0; private loading: Promise<void> | null = null;
  private parallax = { x: 0, y: 0 }; private camPos = new Vector3(0, 1.35, 5.4); private bg!: Mesh; private bgMat!: StandardMaterial; private bgK = 0.3; private camTarget = new Vector3(0, 1.0, 0);

  private constructor(world: World) {
    this.world = world;
    const scene = world.scene;
    scene.clearColor = new Color4(0.01, 0.01, 0.04, 1); scene.fogDensity = 0.018; scene.fogColor = new Color3(0.07, 0.04, 0.16);
    world.sun.position.set(5, 12, 6); world.sun.direction = new Vector3(-0.35, -1, -0.45).normalize(); world.sun.intensity = 2.8;
    this.camera = new FreeCamera('lobbyCam', this.camPos.clone(), scene); this.camera.minZ = 0.1; this.camera.maxZ = 400; this.camera.fov = 0.6; this.camera.inputs.clear();
    scene.activeCamera = this.camera;

    // ---- backdrop ----
    const tex = new DynamicTexture('skyline', { width: 4096, height: 1024 }, scene, true); paintBackdrop(tex); tex.wrapU = 1;
    const wallMat = new StandardMaterial('skylineMat', scene); wallMat.emissiveTexture = tex; wallMat.disableLighting = true; wallMat.backFaceCulling = false; wallMat.fogEnabled = false;
    const wall = MeshBuilder.CreateCylinder('skylineWall', { diameter: 180, height: 56, tessellation: 64, cap: 0 }, scene); wall.position.y = 14; wall.material = wallMat; wall.isPickable = false; wall.applyFog = false;
    tex.uScale = -1; // seen from inside the cylinder
    // v54: the website's painted Almaty 2040 night (Alatau, Kök-Töbe tower, sakura streets) fills the view behind the stage,
    // held by the camera so it always covers the screen (object-fit: cover); the old flat skyline, floor and beams hide
    wall.setEnabled(false);
    const bgMat = new StandardMaterial('lobbyBgMat', scene); bgMat.disableLighting = true; bgMat.fogEnabled = false; bgMat.backFaceCulling = false;
    bgMat.emissiveTexture = new Texture('photos/lobby-almaty.webp', scene, true, true); bgMat.emissiveColor = new Color3(0.36, 0.34, 0.4); // the scene's exposure 1.25 + ACES + bloom would wash a painting out
    this.bg = MeshBuilder.CreatePlane('lobbyBg', { size: 1 }, scene); this.bg.material = bgMat; this.bgMat = bgMat; this.bg.isPickable = false; this.bg.applyFog = false;
    this.bg.parent = this.camera; this.bg.position.z = scene.useRightHandedSystem ? -150 : 150; // in front of the camera in either handedness this.bg.infiniteDistance = false;

    // ---- stage ----
    const groundMat = new PBRMaterial('lobbyGround', scene); groundMat.albedoColor = new Color3(0.02, 0.025, 0.06); groundMat.roughness = 0.28; groundMat.metallic = 0.6;
    const ground = MeshBuilder.CreateDisc('lobbyGroundDisc', { radius: 80, tessellation: 64 }, scene); ground.rotation.x = Math.PI / 2; ground.material = groundMat; ground.receiveShadows = true; ground.isPickable = false; ground.setEnabled(false);
    const stageTex = new DynamicTexture('stageTex', { width: 1024, height: 1024 }, scene, true);
    const g = stageTex.getContext() as CanvasRenderingContext2D; g.fillStyle = '#1c1040'; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512);
    for (const [r, w, col] of [[500, 10, '#fbbf24'], [470, 3, '#f472b6'], [380, 2, '#c084fc88'], [250, 2, '#f472b688'], [120, 4, '#fde68a']] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    g.strokeStyle = '#f9a8d466'; g.lineWidth = 2; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r0 = i % 4 === 0 ? 400 : 440; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 468, Math.sin(a) * 468); g.stroke(); }
    stageTex.update();
    const stageMat = new PBRMaterial('stageMat', scene); stageMat.albedoTexture = stageTex; stageMat.emissiveTexture = stageTex; stageMat.emissiveColor = new Color3(1.1, 1.1, 1.3); stageMat.roughness = 0.35; stageMat.metallic = 0.5;
    const stage = MeshBuilder.CreateCylinder('stage', { diameter: 5, height: 0.16, tessellation: 72 }, scene); stage.position.y = 0.08; stage.material = stageMat; stage.receiveShadows = true; stage.isPickable = false;
    const neon = (hex: string, k: number) => { const m = new PBRMaterial('neon' + hex, scene); const col = Color3.FromHexString(hex); m.albedoColor = col; m.emissiveColor = col.scale(k); m.roughness = 0.4; return m; };
    const ringA = MeshBuilder.CreateTorus('ringA', { diameter: 5.06, thickness: 0.05, tessellation: 96 }, scene); ringA.position.y = 0.16; ringA.material = neon('#fbbf24', 1.2); ringA.isPickable = false;
    // two thin halo rings: one hugging the floor, one high above the hero's head (nothing crosses the character)
    const ringB = MeshBuilder.CreateTorus('ringB', { diameter: 7.4, thickness: 0.02, tessellation: 96 }, scene); ringB.position.y = 0.3; ringB.rotation.x = 0.05; ringB.material = neon('#c084fc', 1.0); ringB.isPickable = false;
    const ringC = MeshBuilder.CreateTorus('ringC', { diameter: 9.5, thickness: 0.02, tessellation: 96 }, scene); ringC.position.y = 3.6; ringC.rotation.z = 0.1; ringC.material = neon('#f472b6', 0.9); ringC.isPickable = false;
    this.rings = [ringB, ringC];
    // light pillars around the stage
    const beamMat = new StandardMaterial('beamMat', scene); beamMat.emissiveColor = new Color3(0.25, 0.75, 1); beamMat.disableLighting = true; beamMat.alpha = 0.16; beamMat.backFaceCulling = false;
    // v54: the cyan light pillars are gone (they cut through the painted city)
    for (let i = 0; i < 0; i++) { const a = i / 8 * Math.PI * 2 + 0.4; const b = MeshBuilder.CreateCylinder('beam' + i, { diameterTop: 0.5, diameterBottom: 0.12, height: 26, tessellation: 12, cap: 0 }, scene); b.position.set(Math.cos(a) * (11 + (i % 3) * 3), 13, Math.sin(a) * (11 + (i % 3) * 3)); b.material = beamMat; b.isPickable = false; }

    // ---- actors ----
    this.ayu = new Companion(scene, 'ayu', world.shadows); this.ayu.setHome(LobbyScene.companionHome('ayu'));
    this.heroPick = MeshBuilder.CreateCylinder('heroPick', { diameter: 0.8, height: 1.8 }, scene); this.heroPick.position.y = 1.05; this.heroPick.isVisible = false; this.heroPick.isPickable = true;

    // ---- pointer: drag rotates the hero, click selects ----
    let downX = 0, moved = 0, dragging = false, turnCompanion = false;
    scene.onPointerObservable.add(pi => {
      const e = pi.event as PointerEvent;
      if (pi.type === PointerEventTypes.POINTERDOWN) {
        dragging = true; downX = e.clientX; moved = 0;
        // a drag that starts on the companion turns the companion (360°), anywhere else the hero
        turnCompanion = this.mode === 'lobby' && scene.pick(scene.pointerX, scene.pointerY, m => m === this.ayu.pick)?.pickedMesh === this.ayu.pick;
      }
      else if (pi.type === PointerEventTypes.POINTERMOVE) {
        const cv = scene.getEngine().getRenderingCanvas()!; this.parallax.x = e.clientX / cv.clientWidth - 0.5; this.parallax.y = e.clientY / cv.clientHeight - 0.5;
        if (dragging && this.mode === 'lobby') { const dx = e.clientX - downX; downX = e.clientX; moved += Math.abs(dx); if (turnCompanion) this.ayu.turnBy(dx * 0.013); else this.targetYaw += dx * 0.011; }
      } else if (pi.type === PointerEventTypes.POINTERUP) {
        dragging = false;
        if (moved < 6 && this.mode === 'lobby') {
          const hit = scene.pick(scene.pointerX, scene.pointerY, m => m === this.heroPick || m === this.ayu.pick);
          if (hit?.pickedMesh === this.heroPick) this.onHeroClick?.(); else if (hit?.pickedMesh === this.ayu.pick) this.companionEmote();
        }
      }
    });
    scene.onBeforeRenderObservable.add(() => this.update(Math.min(scene.getEngine().getDeltaTime() / 1000, 0.1)));
  }

  static async create(engine: Engine): Promise<LobbyScene> {
    return new LobbyScene(await createWorld(engine, { physics: false, shadowRange: 5 }));
  }

  /** Loads (or swaps to) a hero; the old one stays visible until the new one is ready. */
  setHero(id: HeroId): Promise<void> {
    if (id === this.heroId) return this.loading ?? Promise.resolve();
    this.heroId = id;
    return this.loading = (async () => {
      const h = await Hero.load(id, this.world.scene, this.world.shadows);
      if (this.heroId !== id) { h.dispose(); return; } // a newer selection won
      this.hero?.dispose(); this.hero = h; h.root.position.set(0, 0.16, 0);
      if (this.arms) { const w = this.weaponState; h.root.computeWorldMatrix(true); void this.arms.set(h, w.equipped, w.owned, w.skinOf); }
      this.ayu.setMood('happy', 1.5);
    })();
  }
  /** S3: the equipped weapon in the hero's hands, other long guns on the back */
  arms: LobbyArms | null = null;
  private weaponState: { equipped: string | null; owned: string[]; skinOf: (id: string) => ArmsSkin | undefined } = { equipped: null, owned: [], skinOf: () => undefined };
  setWeapons(equipped: string | null, owned: string[], skinOf: (id: string) => ArmsSkin | undefined) {
    this.weaponState = { equipped, owned, skinOf }; this.arms ??= new LobbyArms(this.world.scene);
    void this.arms.set(this.hero ?? null, equipped, owned, skinOf);
  }
  playEmote(clip: string) {
    const a = this.hero?.animator; if (!a || !a.has(clip)) return;
    a.play(clip, { fadeIn: 0.25, fadeOut: 0.4 });
    this.targetYaw = 0; this.ayu.setMood(clip.startsWith('dance') ? 'love' : clip === 'punch' || clip === 'kick' ? 'surprised' : 'happy', 3);
  }
  setMode(m: LobbyMode) {
    this.mode = m; if (m === 'lobby') this.targetYaw = 0;
    // the login show lives only on the login screen: built when it opens, freed when the player is in
    if (m === 'lobby' && this.show) { this.show.dispose(); this.show = null; }
    this.ayu.setVisible(m === 'lobby');
  }
  /** S5: the login screen's stage (null in the lobby) */
  show: LoginShow | null = null;
  /** true while the login screen itself is up (not the boot screen: a signed-in player goes straight to the lobby) */
  loginStage = false;

  /** where each companion stands/hovers next to the hero */
  static companionHome(id: CompanionId) {
    return id === 'ayu' ? new Vector3(1.0, 0.62, 0.35) : id === 'kyran' ? new Vector3(1.15, 1.25, 0.2) : id === 'barys' ? new Vector3(1.45, 0.16, 0.25) : new Vector3(1.15, 0.16, 0.5);
  }
  private companionId: CompanionId = 'ayu';
  /** swap the companion shown next to the hero (the old one stays until the new model is ready) */
  async setCompanion(id: CompanionId) {
    if (id === this.companionId) return; this.companionId = id;
    const c = new Companion(this.world.scene, id, this.world.shadows); c.setHome(LobbyScene.companionHome(id));
    await c.ready; if (this.companionId !== id) { c.dispose(); return; }
    this.ayu.dispose(); this.ayu = c; c.setMood('happy', 2);
  }

  private update(dt: number) {
    this.t += dt;
    this.heroYaw += (this.targetYaw - this.heroYaw) * Math.min(1, dt * 9);
    const h = this.hero;
    if (this.mode === 'auth' && this.loginStage && !this.show) { this.show = new LoginShow(this.world.scene, this.world.shadows); this.ayu.setVisible(false); }
    h?.root.setEnabled(this.mode === 'lobby'); // on the login screen the team stands there instead
    if (h && this.mode === 'lobby') {
      h.root.rotationQuaternion = Quaternion.RotationAxis(UP, this.heroYaw);
      h.animator.update(dt, { speed: 0, dirX: 0, dirZ: 1, grounded: true, vy: 0, airTime: 0, crouching: false, sliding: false, holdIdle: this.arms?.stance });
      this.arms?.update(dt, h);
    } else this.arms?.update(dt, null); // the login screen: no weapon floating where the hidden hero stood
    this.rings[0].rotation.y += dt * 0.25; this.rings[1].rotation.y -= dt * 0.18;
    // camera: slow orbit behind the login panel, gentle parallax in the lobby
    let pos: Vector3, target: Vector3, fov: number;
    if (this.mode === 'auth' && this.show) {
      // S5: a slow arc in front of the team; the group framed into the part of the screen the login form leaves free
      const eng = this.world.engine, c = this.show.camera(dt, eng.getRenderWidth() / Math.max(1, eng.getRenderHeight()), loginLayout.region);
      pos = c.pos; target = c.target; fov = c.fov;
      this.show.update(dt, this.camPos);
    } else {
      const portrait = this.world.engine.getRenderWidth() < this.world.engine.getRenderHeight();
      pos = new Vector3(this.parallax.x * -0.35, 1.22 + this.parallax.y * 0.12, portrait ? 8.4 : 4.9);
      target = new Vector3(0, 0.9, 0); fov = 0.6;
    }
    const k = Math.min(1, dt * 2.5);
    Vector3.LerpToRef(this.camPos, pos, k, this.camPos); Vector3.LerpToRef(this.camTarget, target, k, this.camTarget);
    this.camera.position.copyFrom(this.camPos); this.camera.setTarget(this.camTarget); this.camera.fov += (fov - this.camera.fov) * k;
    { // backdrop covers the view at any aspect (image 1672×941)
      const eng = this.world.engine, asp = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight()), vh = 2 * 150 * Math.tan(this.camera.fov / 2), vw = vh * asp, img = 1672 / 941;
      // dimmer behind the sign-in team and the logo (they must stand out), a little brighter in the lobby
      this.bgK += ((this.mode === 'auth' ? 0.19 : 0.27) - this.bgK) * k; this.bgMat.emissiveColor.set(this.bgK, this.bgK * 0.94, this.bgK * 1.12);
      const w = Math.max(vw, vh * img) * 1.04; this.bg.scaling.set(w, w / img, 1); this.bg.position.y = -(w / img - vh) * 0.45; }
    if (this.mode === 'lobby') this.ayu.update(dt, this.camPos);
  }
}

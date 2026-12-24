// Movement sandbox (from milestone M1): physics controller, mocap animation graph, cameras and all input devices.
// Until story chapters exist (M3) the lobby's START button opens this arena.
import type { Engine } from '@babylonjs/core/Engines/engine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createWorld, type World } from '../engine/boot';
import { buildArena } from '../world/arena';
import { Input, type Device, type InputFrame } from '../gameplay/input';

/** Anything the player can walk in: where to start and what to animate each frame. */
export interface PlayArea { spawn: Vector3; spawnYaw?: number; update(t: number, dt: number): void }
import { CameraRig } from '../gameplay/camera';
import { Player } from '../gameplay/player';
import { Hero, HERO_NAMES, type HeroId } from '../actors/hero';
import { installTouchControls } from '../ui/touch';

export interface SandboxHud { hero: string; fps: number; view: string; device: Device; state: string; speed: number; grounded: boolean; crouching: boolean; pos: [number, number, number]; anim: string }

export class Sandbox {
  readonly input: Input; readonly rig: CameraRig; readonly player: Player;
  heroId: HeroId = 'kai';
  hud: SandboxHud = { hero: '', fps: 60, view: 'tpp', device: 'kbm', state: '', speed: 0, grounded: true, crouching: false, pos: [0, 0, 0], anim: '' };
  /** seconds of active play since the last call to takePlaySeconds() */
  private played = 0;
  private time = 0; private manual = false; private held = false; private switching = false; private touchRoot: HTMLElement | null;
  private active = false;

  /** per-frame hook for chapter logic (quests, companions, enemies); runs after the player update */
  onFrame?: (dt: number, input: InputFrame) => void;
  /** when true the player ignores movement input (dialogue, minigames, cutscenes) */
  frozen = false;
  /** 0 on foot · 1 driving · 2 driving and leaning out of the window to shoot */
  carState = 0;
  /** drivable cars (living-city stage); while driving, the on-foot controller gets no movement input */
  vehicles?: { update(dt: number, f: InputFrame): number; setEnabled(on: boolean): void; heroCar(hero: string, x: number, z: number, yaw: number): Promise<unknown> };
  /** talking to city people and robots (living-city stage) */
  talk?: { update(dt: number, f: InputFrame, blocked: boolean): void; talking: boolean };

  private constructor(readonly world: World, canvas: HTMLCanvasElement, readonly arena: PlayArea) {
    const { scene } = world;
    this.input = new Input(canvas); this.input.enabled = false;
    this.rig = new CameraRig(scene);
    this.rig.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.player = new Player(scene, this.rig, arena.spawn);
    if (arena.spawnYaw !== undefined) { this.player.yaw = arena.spawnYaw; this.rig.yaw = arena.spawnYaw; }
    this.touchRoot = installTouchControls(this.input, new URLSearchParams(location.search).has('touch'));
    if (this.touchRoot) this.touchRoot.style.display = 'none';
    scene.onBeforeRenderObservable.add(() => { if (!this.manual) this.frame(Math.min(world.engine.getDeltaTime() / 1000, 0.1)); });
  }

  /** `build` creates the playable area; the default is the movement test arena. */
  static async create(engine: Engine, canvas: HTMLCanvasElement, build?: (world: World) => Promise<PlayArea>): Promise<Sandbox> {
    const world = await createWorld(engine, { physics: true });
    return new Sandbox(world, canvas, build ? await build(world) : buildArena(world.scene, world.shadows));
  }

  get hasTouch() { return !!this.touchRoot; }
  /** Called when the sandbox becomes the visible scene or is left. */
  setActive(on: boolean) {
    this.active = on; this.input.enabled = on;
    if (this.touchRoot) this.touchRoot.style.display = on ? '' : 'none';
    if (!on && document.pointerLockElement) document.exitPointerLock();
  }
  async setHero(id: HeroId) {
    if (this.switching || (id === this.heroId && this.player.hero)) return; this.switching = true;
    try { const h = await Hero.load(id, this.world.scene, this.world.shadows); this.player.setHero(h); h.setVisible(this.rig.mode === 'tpp'); this.heroId = id; }
    finally { this.switching = false; }
  }
  takePlaySeconds() { const s = Math.floor(this.played); this.played -= s; return s; }

  private frame(dt: number) {
    if (!this.active && !this.manual) return;
    this.time += dt; this.played += dt;
    const f = this.input.poll(dt);
    if (this.frozen) { f.moveX = f.moveY = 0; f.jump = f.crouch = f.sprint = f.emote = false; }
    this.arena.update(this.time, dt);
    const car = this.talk?.talking ? 0 : (this.vehicles?.update(dt, this.frozen ? { ...f, moveX: 0, moveY: 0, vehicle: false, lookX: 0, lookY: 0 } : f) ?? 0);
    this.carState = car;
    this.talk?.update(dt, f, car > 0 || this.frozen || !!this.rig.override); // no street chat during camera shots / cutscenes
    // in a car the hero takes no movement input; leaning out of the window to shoot (car = 2) uses the crouch pose
    this.player.update(dt, car ? { ...f, moveX: 0, moveY: 0, jump: false, jumpHeld: false, crouch: false, crouchHeld: car === 2, sprint: false, lookX: 0, lookY: 0 } : f);
    this.onFrame?.(dt, f);
    const m = this.player.motor, p = m.feet;
    this.world.sun.position.copyFrom(p).subtractInPlace(this.world.sun.direction.scale(25)); // keep the shadow frustum around the player
    const fps = this.world.engine.getFps();
    this.hud = {
      hero: HERO_NAMES[this.heroId], fps: Number.isFinite(fps) ? this.hud.fps + (fps - this.hud.fps) * 0.05 : this.hud.fps, view: this.rig.mode, device: f.device,
      state: this.player.hero?.animator.state ?? '', speed: m.speed, grounded: m.grounded, crouching: m.crouching, pos: [p.x, p.y, p.z], anim: this.player.hero?.animator.debug() ?? '',
    };
  }

  // ---- test hooks (dev builds): fixed 60 Hz stepping and frozen photos ----
  /** renderEvery > 1 skips drawing most frames (physics and game logic still run every step) to make long tests fast */
  advance(seconds: number, onStep?: () => void, renderEvery = 1) {
    const scene = this.world.scene; this.manual = true; scene.useConstantAnimationDeltaTime = true;
    for (let i = 0, n = Math.round(seconds * 60); i < n; i++) { this.frame(1 / 60); if (i % renderEvery === 0 || i === n - 1) scene.render(); onStep?.(); }
    scene.useConstantAnimationDeltaTime = false; this.manual = this.held;
  }
  photo(x: number, y: number, z: number, lookY = 1) {
    this.manual = true; const p = this.player.motor.feet, s = Math.sin(this.player.yaw), c = Math.cos(this.player.yaw), cam = this.rig.camera;
    cam.position.set(p.x + s * z - c * x, p.y + y, p.z + c * z + s * x); cam.setTarget(new Vector3(p.x, p.y + lookY, p.z)); cam.fov = 0.8;
    this.world.scene.render(); this.held = true;
  }
  release() { this.held = false; this.manual = false; }
}

// Third-person (over the shoulder, collision aware) and first-person camera rig.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Scene } from '@babylonjs/core/scene';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';

export type ViewMode = 'tpp' | 'fpp';
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export class CameraRig {
  readonly camera: FreeCamera;
  mode: ViewMode = 'tpp';
  /** yaw 0 looks along +Z; positive pitch looks down */
  yaw = Math.PI; pitch = 0.18;
  distance = 3.6; shoulder = 1; // +1 right shoulder, −1 left
  reducedMotion = false;
  private curDist = 3.6; private armedK = 0; private fov = 0.95; private side = 1; private eye = 1.6;
  private ray = new PhysicsRaycastResult();
  private pivot = new Vector3();

  constructor(private scene: Scene) {
    this.camera = new FreeCamera('playerCam', new Vector3(0, 2, -5), scene);
    this.camera.minZ = 0.06; this.camera.maxZ = 900; this.camera.fov = this.fov;
    this.camera.inputs.clear();
    scene.activeCamera = this.camera;
  }

  get forward() { return new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); }
  /** horizontal forward and right vectors for camera-relative movement */
  get flatForward() { return new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  get flatRight() { return new Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); }

  look(dx: number, dy: number) {
    this.yaw -= dx; // right-handed scene: turning right decreases yaw
    this.pitch = clamp(this.pitch + dy, this.mode === 'fpp' ? -1.45 : -1.1, this.mode === 'fpp' ? 1.45 : 1.25);
  }
  toggle() { this.mode = this.mode === 'tpp' ? 'fpp' : 'tpp'; }
  zoom(steps: number) { this.distance = clamp(this.distance + steps * 0.4, 1.8, 7); }

  /** cutscene control: when set, the camera shows exactly this shot */
  override: { pos: Vector3; target: Vector3; fov?: number } | null = null;

  /** camera shake (explosions, a tower module crashing down); decays by itself, off with reduced motion */
  shake = 0;
  update(dt: number, feet: Vector3, opts: { eyeHeight: number; aiming: boolean; speed: number; sprinting: boolean; armed?: boolean }) {
    this.place(dt, feet, opts);
    if (this.shake > 0) {
      const k = this.reducedMotion ? 0 : this.shake * 0.12; this.shake = Math.max(0, this.shake - dt * 1.6);
      this.camera.position.addInPlace(new Vector3((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k));
    }
  }
  private place(dt: number, feet: Vector3, opts: { eyeHeight: number; aiming: boolean; speed: number; sprinting: boolean; armed?: boolean }) {
    const cam = this.camera, fwd = this.forward;
    if (this.override) { cam.position.copyFrom(this.override.pos); cam.setTarget(this.override.target); cam.fov = this.override.fov ?? 0.8; this.fov = cam.fov; return; }
    this.eye += (opts.eyeHeight - this.eye) * Math.min(1, dt * 12);
    const targetFov = this.mode === 'fpp' ? 1.2 : opts.aiming ? 0.72 : 0.95 + (!this.reducedMotion && opts.sprinting && opts.speed > 4.5 ? 0.09 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 7); cam.fov = this.fov;

    if (this.mode === 'fpp') {
      this.pivot.set(feet.x, feet.y + this.eye, feet.z);
      cam.position.copyFrom(this.pivot).addInPlace(this.flatForward.scale(0.1));
      cam.setTarget(cam.position.add(fwd));
      return;
    }
    // third person: pivot above the shoulder, camera behind along the view direction
    this.side += (this.shoulder - this.side) * Math.min(1, dt * 8);
    // v54 aim fix: with a weapon out the camera moves further over the shoulder and a little higher, so the hero's head
    // no longer sits next to the crosshair and hides what is ahead
    this.armedK += ((opts.armed ? 1 : 0) - this.armedK) * Math.min(1, dt * 5);
    const sideOff = (opts.aiming ? 0.7 : 0.38 + 0.22 * this.armedK) * this.side;
    this.pivot.set(feet.x, feet.y + this.eye - 0.05 + 0.12 * this.armedK, feet.z).addInPlace(this.flatRight.scale(sideOff));
    const want = opts.aiming ? Math.min(this.distance, 2.1) : this.distance;
    // collision: cast from the head towards the camera and stay in front of anything solid
    const head = new Vector3(feet.x, feet.y + this.eye - 0.05, feet.z);
    const desired = this.pivot.subtract(fwd.scale(want));
    let allowed = want;
    const eng = this.scene.getPhysicsEngine() as any;
    if (eng) {
      eng.raycastToRef(head, desired, this.ray);
      if (this.ray.hasHit) allowed = Math.max(0.35, Vector3.Distance(head, this.ray.hitPointWorld) - 0.28);
    }
    // pull in immediately, ease back out
    this.curDist = allowed < this.curDist ? allowed : this.curDist + (allowed - this.curDist) * Math.min(1, dt * 5);
    cam.position.copyFrom(this.pivot).subtractInPlace(fwd.scale(this.curDist));
    cam.setTarget(this.pivot.add(fwd.scale(6)));
  }
}

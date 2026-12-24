// Character motor: Havok character controller driven at a fixed 60 Hz step.
// Owns velocity, grounded state, jump (coyote time + buffer + variable height), crouch and slide.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { PhysicsCharacterController, CharacterSupportedState } from '@babylonjs/core/Physics/v2/characterController';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';

export const TUNING = {
  radius: 0.32, standHeight: 1.76, crouchHeight: 1.15, slideHeight: 0.9,
  walkSpeed: 1.45, runSpeed: 3.4, sprintSpeed: 5.9, crouchSpeed: 1.25, strafeSpeed: 2.6,
  groundAccel: 26, groundDecel: 30, airAccel: 9,
  gravity: 24, jumpHeight: 1.15, lowJumpGravity: 2.3, maxFall: 30,
  coyote: 0.12, jumpBuffer: 0.13,
  slideMinSpeed: 4.2, slideBoost: 1.12, slideDecel: 4.6, slideTime: 0.95, slideEndSpeed: 2.0,
  stepHeight: 0.38, maxSlopeDeg: 48,
};

export interface MotorCommand {
  /** desired horizontal velocity in world space (already includes speed) */
  wish: Vector3;
  jump: boolean; jumpHeld: boolean;
  crouchToggle: boolean; crouchHeld: boolean; sprinting: boolean;
}
export interface MotorEvents { jumped?: () => void; landed?: (impactSpeed: number, airTime: number) => void; slideStart?: () => void; }

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
const STEP = 1 / 60, MAX_STEPS = 5;

export class CharacterMotor {
  readonly ctrl: PhysicsCharacterController;
  readonly velocity = new Vector3();
  /** interpolated feet position for rendering */
  readonly feet = new Vector3();
  grounded = false; crouching = false; sliding = false;
  airTime = 0; groundNormal = new Vector3(0, 1, 0);
  events: MotorEvents = {};
  private height = TUNING.standHeight;
  private prev = new Vector3(); private cur = new Vector3();
  private acc = 0; private coyote = 0; private buffer = 0; private noGround = 0; private slideT = 0;
  private slideDir = new Vector3(); private wantCrouch = false;
  private ray = new PhysicsRaycastResult();
  private safe = new Vector3(); private safeTimer = 0; private lastVy = 0;
  /** active climb onto a low step: the capsule is carried up and forward at walking pace */
  private stepping: { dx: number; dz: number; left: number; targetY: number; speed: number } | null = null;
  private jumping = false; private ray2 = new PhysicsRaycastResult();

  constructor(private scene: Scene, feet: Vector3) {
    const center = feet.add(new Vector3(0, this.height / 2, 0));
    this.ctrl = new PhysicsCharacterController(center, { capsuleHeight: this.height, capsuleRadius: TUNING.radius }, scene);
    // step climbing is handled by findStep() below: the built-in step-up needs ~6 m/s to trigger at 60 Hz
    this.ctrl.maxSlopeCosine = Math.cos(TUNING.maxSlopeDeg * Math.PI / 180);
    this.ctrl.acceleration = 1; this.ctrl.maxAcceleration = 1000; // acceleration is shaped here, not in the solver
    this.cur.copyFrom(feet); this.prev.copyFrom(feet); this.feet.copyFrom(feet); this.safe.copyFrom(feet);
  }

  get speed() { return Math.hypot(this.velocity.x, this.velocity.z); }
  get capsuleHeight() { return this.height; }

  teleport(feet: Vector3) {
    this.ctrl.setPosition(feet.add(new Vector3(0, this.height / 2, 0)));
    this.velocity.setAll(0); this.ctrl.setVelocity(this.velocity);
    this.cur.copyFrom(feet); this.prev.copyFrom(feet); this.feet.copyFrom(feet);
  }

  /** Advances the simulation by a variable frame time using fixed sub-steps; returns the number of steps run. */
  update(dt: number, cmd: MotorCommand): number {
    this.acc += Math.min(dt, 0.25);
    if (cmd.jump) this.buffer = TUNING.jumpBuffer;
    if (cmd.crouchToggle) this.wantCrouch = !this.wantCrouch;
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS) { this.step(STEP, cmd); this.acc -= STEP; steps++; }
    if (steps === MAX_STEPS) this.acc = 0; // drop the backlog after a long hitch instead of spiralling
    Vector3.LerpToRef(this.prev, this.cur, this.acc / STEP, this.feet);
    return steps;
  }

  private setHeight(h: number) {
    if (h === this.height) return;
    this.ctrl.setShapeOptions({ capsuleHeight: h, capsuleRadius: TUNING.radius }, true);
    this.height = h; this.ctrl.footOffset = h / 2;
  }

  private startStep(dx: number, dz: number, speed: number) {
    const s = this.findStep(dx, dz);
    return s ? { dx, dz, left: s.left, targetY: s.targetY, speed } : null;
  }
  /** true when walkable ground lies just below the feet (result in this.ray) */
  private groundBelow(): boolean {
    const f = this.cur, eng = this.scene.getPhysicsEngine() as any;
    eng.raycastToRef(new Vector3(f.x, f.y + 0.15, f.z), new Vector3(f.x, f.y - TUNING.stepHeight - 0.08, f.z), this.ray);
    return this.ray.hasHit && this.ray.hitNormalWorld.y >= this.ctrl.maxSlopeCosine;
  }

  /** true when a capsule of height h fits above the feet */
  private fits(h: number): boolean {
    const f = this.cur, eng = this.scene.getPhysicsEngine() as any;
    eng.raycastToRef(new Vector3(f.x, f.y + this.height - 0.1, f.z), new Vector3(f.x, f.y + h + 0.05, f.z), this.ray);
    return !this.ray.hasHit;
  }
  private headroom(): boolean { return this.fits(TUNING.standHeight); }

  /** Looks for a low, walkable step directly ahead. Returns the forward distance to climb and the top height. */
  private findStep(dx: number, dz: number): { left: number; targetY: number } | null {
    const T = TUNING, f = this.cur, eng = this.scene.getPhysicsEngine() as any, r = T.radius;
    const cast = (y: number, len: number, res: PhysicsRaycastResult) => { eng.raycastToRef(new Vector3(f.x, f.y + y, f.z), new Vector3(f.x + dx * len, f.y + y, f.z + dz * len), res); return res; };
    // an obstacle at shin height that faces us …
    const low = cast(0.06, r + 0.07, this.ray);
    // (bevelled edges and short steep lips count as steps too; long gentle slopes are left to the solver)
    if (!low.hasHit || low.hitNormalWorld.y > 0.9) return null;
    if (low.hitNormalWorld.x * dx + low.hitNormalWorld.z * dz > -0.45) return null;
    const dist = Math.hypot(low.hitPointWorld.x - f.x, low.hitPointWorld.z - f.z);
    // … with free space above the step for the body
    if (cast(T.stepHeight + 0.05, r + 0.5, this.ray2).hasHit || cast(this.height - 0.08, r + 0.5, this.ray2).hasHit) return null;
    // the top must be walkable and within reach
    const px = f.x + dx * (dist + 0.07), pz = f.z + dz * (dist + 0.07);
    eng.raycastToRef(new Vector3(px, f.y + T.stepHeight + 0.1, pz), new Vector3(px, f.y + 0.02, pz), this.ray2);
    if (!this.ray2.hasHit || this.ray2.hitNormalWorld.y < this.ctrl.maxSlopeCosine) return null;
    const rise = this.ray2.hitPointWorld.y - f.y;
    if (rise < 0.04 || rise > T.stepHeight) return null;
    return { left: dist + 0.05, targetY: this.ray2.hitPointWorld.y + 0.012 };
  }

  private step(dt: number, cmd: MotorCommand) {
    const T = TUNING, c = this.ctrl;
    this.prev.copyFrom(this.cur);
    if (this.stepping) {
      // carried climb: rise first, travel forward at the commanded pace; no solver involved for these few frames
      const st = this.stepping, move = Math.min(st.left, st.speed * dt);
      this.cur.y = Math.min(st.targetY, this.cur.y + 4.5 * dt);
      if (this.cur.y >= st.targetY - 0.06) { this.cur.x += st.dx * move; this.cur.z += st.dz * move; st.left -= move; }
      this.velocity.set(st.dx * st.speed, 0, st.dz * st.speed);
      c.setPosition(new Vector3(this.cur.x, this.cur.y + this.height / 2, this.cur.z)); c.setVelocity(this.velocity);
      this.grounded = true; this.airTime = 0; this.coyote = T.coyote;
      if (cmd.jump) this.buffer = T.jumpBuffer;
      if (st.left <= 1e-4 && this.cur.y >= st.targetY - 1e-3) this.stepping = null;
      return;
    }
    const support = c.checkSupport(dt, DOWN);
    const wasGrounded = this.grounded;
    this.noGround = Math.max(0, this.noGround - dt);
    this.grounded = support.supportedState === CharacterSupportedState.SUPPORTED && this.noGround === 0;
    const v = this.velocity; v.copyFrom(c.getVelocity());

    if (this.grounded) {
      if (!wasGrounded) { this.events.landed?.(Math.max(0, -this.lastVy), this.airTime); }
      this.jumping = false;
      this.airTime = 0; this.coyote = T.coyote; this.groundNormal.copyFrom(support.averageSurfaceNormal);
    } else { this.airTime += dt; this.coyote = Math.max(0, this.coyote - dt); }
    this.buffer = Math.max(0, this.buffer - dt);

    // ---- crouch / slide state ----
    const crouchIntent = this.wantCrouch || cmd.crouchHeld;
    const hv = Math.hypot(v.x, v.z);
    if (!this.sliding && this.grounded && cmd.crouchToggle && cmd.sprinting && hv > T.slideMinSpeed) {
      this.sliding = true; this.slideT = T.slideTime; this.wantCrouch = false;
      this.slideDir.set(v.x / hv, 0, v.z / hv);
      const boost = Math.min(hv * T.slideBoost, T.sprintSpeed * 1.15);
      v.x = this.slideDir.x * boost; v.z = this.slideDir.z * boost;
      this.events.slideStart?.();
    }
    if (this.sliding) {
      this.slideT -= dt;
      if (this.slideT <= 0 || hv < T.slideEndSpeed || !this.grounded && this.airTime > 0.25) this.sliding = false;
    }
    // capsule height follows the stance, but only grows when there is room above
    let h = this.sliding ? T.slideHeight : crouchIntent ? T.crouchHeight : T.standHeight;
    if (h > this.height && !this.fits(h)) h = h === T.standHeight && this.height < T.crouchHeight && this.fits(T.crouchHeight) ? T.crouchHeight : this.height;
    this.setHeight(h);
    this.crouching = this.height < T.standHeight - 0.01;

    // ---- horizontal velocity shaping ----
    let tx = cmd.wish.x, tz = cmd.wish.z;
    if (this.sliding) {
      const s = Math.max(0, hv - T.slideDecel * dt);
      // a little steering while sliding
      this.slideDir.x += tx * 0.02; this.slideDir.z += tz * 0.02; this.slideDir.normalize();
      tx = this.slideDir.x * s; tz = this.slideDir.z * s;
    }
    const wishLen = Math.hypot(tx, tz);
    const rate = this.sliding ? 1000 : this.grounded ? (wishLen > hv * 0.98 || wishLen > 0.1 && (tx * v.x + tz * v.z) > 0 ? T.groundAccel : T.groundDecel) : T.airAccel;
    const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz), maxD = rate * dt;
    let hx = v.x, hz = v.z;
    if (dl <= maxD) { hx = tx; hz = tz; } else { hx += dx / dl * maxD; hz += dz / dl * maxD; }
    if (!this.grounded && wishLen < 0.05) { hx = v.x; hz = v.z; } // keep momentum in the air without input

    // ---- vertical ----
    let out: Vector3;
    const canJump = (this.grounded || this.coyote > 0) && this.buffer > 0 && (!this.crouching || this.headroom());
    if (canJump) {
      this.sliding = false; this.wantCrouch = false;
      out = new Vector3(hx, Math.sqrt(2 * T.gravity * T.jumpHeight), hz);
      this.buffer = 0; this.coyote = 0; this.noGround = 0.12; this.grounded = false; this.jumping = true;
      this.events.jumped?.();
    } else if (this.grounded && !this.sliding && wishLen > 0.5 && (this.stepping = this.startStep(tx / wishLen, tz / wishLen, Math.max(wishLen, 1.2)))) {
      return;
    } else if (this.grounded) {
      const desired = new Vector3(hx, 0, hz);
      const fwd = wishLen > 0.01 ? new Vector3(tx / wishLen, 0, tz / wishLen) : new Vector3(0, 0, 1);
      out = c.calculateMovement(dt, fwd, support.averageSurfaceNormal, v, support.averageSurfaceVelocity, desired, UP);
      // keep the requested horizontal speed on slopes and stay glued to the ground
      out.subtractInPlace(support.averageSurfaceVelocity);
      if (out.dot(UP) > 1e-3) {
        const len = out.length(); out.normalize();
        const horiz = len / Math.max(0.3, support.averageSurfaceNormal.dot(UP));
        const side = Vector3.Cross(support.averageSurfaceNormal, out);
        out = Vector3.Cross(side, UP).scale(horiz);
      }
      out.addInPlace(support.averageSurfaceVelocity);
    } else if (!this.jumping && this.noGround === 0 && this.airTime < 0.12 && v.y <= 0.5 && this.groundBelow()) {
      // walking down stairs and small ledges: stay glued to the ground instead of taking off
      const drop = Math.min(this.cur.y - this.ray.hitPointWorld.y, 7 * dt);
      const p0 = c.getPosition(); c.setPosition(new Vector3(p0.x, p0.y - drop, p0.z));
      this.grounded = true; this.airTime = 0; this.coyote = T.coyote;
      out = new Vector3(hx, 0, hz);
    } else {
      let vy = v.y;
      const g = T.gravity * (vy > 0 && !cmd.jumpHeld ? T.lowJumpGravity : 1);
      vy = Math.max(-T.maxFall, vy - g * dt);
      out = new Vector3(hx, vy, hz);
    }

    this.lastVy = out.y;
    c.setVelocity(out);
    c.integrate(dt, support, new Vector3(0, -T.gravity, 0));
    const p = c.getPosition();
    this.cur.set(p.x, p.y - this.height / 2, p.z);
    this.velocity.copyFrom(c.getVelocity());

    // remember a safe spot and recover from falling out of the world
    if (this.grounded) { this.safeTimer += dt; if (this.safeTimer > 0.5) { this.safe.copyFrom(this.cur); this.safeTimer = 0; } }
    if (this.cur.y < -30) { this.teleport(this.safe.add(new Vector3(0, 0.3, 0))); }
  }
}

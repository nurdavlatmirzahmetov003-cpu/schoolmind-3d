// Player: turns input into motor commands, orients the hero, drives the animator and the camera.
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { CharacterMotor, TUNING } from './motor';
import type { InputFrame } from './input';
import { CameraRig } from './camera';
import type { Hero } from '../actors/hero';

const AXIS_Z = new Vector3(0, 0, 1);
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Player {
  readonly motor: CharacterMotor;
  hero: Hero | null = null;
  /** facing: 0 = +Z */
  yaw = Math.PI;
  mood: 'neutral' | 'happy' | 'sad' | 'proud' | 'tired' | 'angry' = 'neutral';
  private lean = 0; private yawRate = 0; private landKick = 0; private wish = new Vector3();
  private sprintLatch = false;
  /** holding a weapon (M7 combat): faces the crosshair, plays the armed clips, no sprint */
  armed = false;

  constructor(private scene: Scene, readonly rig: CameraRig, spawn: Vector3) {
    this.motor = new CharacterMotor(scene, spawn);
    this.motor.events.jumped = () => this.hero?.animator.play('jump', { fadeIn: 0.06, fadeOut: 0.22, from: 0.3 });
    this.motor.events.landed = (impact, airTime) => {
      if (airTime < 0.22) return;
      const hard = Math.min(1, impact / 14), moving = Math.min(1, this.motor.speed / 4);
      // running landings barely interrupt the run; standing or hard landings play the full recovery
      this.hero?.animator.play('land', { fadeIn: 0.05, fadeOut: 0.3, from: 0.02, rate: 1.15 + moving * 0.5, scale: Math.max(0.35, 1 - moving * 0.6 + hard * 0.3) });
      this.landKick = hard;
    };
  }

  setHero(h: Hero) { this.hero?.dispose(); this.hero = h; h.root.position.copyFrom(this.motor.feet); }

  update(dt: number, inp: InputFrame) {
    const m = this.motor, rig = this.rig, anim = this.hero?.animator;
    rig.look(inp.lookX, inp.lookY);
    if (inp.view) { rig.toggle(); this.hero?.setVisible(rig.mode === 'tpp'); }
    if (inp.shoulder) rig.shoulder *= -1;
    if (inp.zoom) rig.zoom(inp.zoom);

    // emotes: any movement cancels them
    const moving = Math.hypot(inp.moveX, inp.moveY) > 0.1;
    if (inp.emote && anim && m.grounded && !moving) anim.play(anim.playingShot === 'wave' ? 'bow' : 'wave', { fadeIn: 0.25, fadeOut: 0.35 });
    if (moving && (anim?.playingShot === 'wave' || anim?.playingShot === 'bow')) anim.cancelShot();

    // ---- desired velocity, relative to the camera ----
    const mag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
    const strafe = inp.aim || this.armed || rig.mode === 'fpp';
    if (inp.sprint && mag > 0.5) this.sprintLatch = true; else if (!inp.sprint || mag < 0.3) this.sprintLatch = false;
    const sprinting = this.sprintLatch && !m.crouching && !strafe && inp.moveY > 0.2;
    let top = m.crouching ? TUNING.crouchSpeed : sprinting ? TUNING.sprintSpeed : inp.walk ? TUNING.walkSpeed : strafe ? TUNING.strafeSpeed : TUNING.runSpeed;
    if (strafe && inp.moveY < -0.3) top = Math.min(top, 1.6); // backpedal is slower
    // analog sticks: light tilt walks, full tilt runs
    const speed = mag < 0.02 ? 0 : mag < 0.55 && !sprinting ? Math.min(top, TUNING.walkSpeed) * (0.55 + mag * 0.8) : top;
    this.wish.copyFrom(rig.flatForward.scale(inp.moveY)).addInPlace(rig.flatRight.scale(inp.moveX));
    if (mag > 0.02) this.wish.normalize().scaleInPlace(speed); else this.wish.setAll(0);

    m.update(dt, { wish: this.wish, jump: inp.jump, jumpHeld: inp.jumpHeld, crouchToggle: inp.crouch, crouchHeld: inp.crouchHeld, sprinting });

    // ---- facing ----
    const v = m.velocity, hs = m.speed;
    let targetYaw = this.yaw;
    if (strafe) targetYaw = rig.yaw;
    else if (m.sliding) targetYaw = Math.atan2(v.x, v.z);
    else if (mag > 0.05) targetYaw = Math.atan2(this.wish.x, this.wish.z);
    const turn = wrap(targetYaw - this.yaw);
    const stepYaw = turn * Math.min(1, dt * (strafe ? 18 : m.grounded ? 11 : 5));
    this.yaw = wrap(this.yaw + stepYaw);
    this.yawRate += (stepYaw / Math.max(dt, 1e-4) - this.yawRate) * Math.min(1, dt * 8);
    // lean into turns while running (purely visual)
    const leanTarget = rig.reducedMotion || strafe ? 0 : Math.max(-0.22, Math.min(0.22, -this.yawRate * hs * 0.012));
    this.lean += (leanTarget - this.lean) * Math.min(1, dt * 6);
    this.landKick = Math.max(0, this.landKick - dt * 3);

    const hero = this.hero;
    if (hero) {
      hero.root.position.copyFrom(m.feet);
      hero.root.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), this.yaw).multiply(Quaternion.RotationAxis(AXIS_Z, this.lean));
      // movement direction in character space (x = left, z = forward)
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const fz = hs > 0.05 ? (v.x * sin + v.z * cos) / hs : 0, fx = hs > 0.05 ? (v.x * cos - v.z * sin) / hs : 0;
      hero.animator.update(dt, { speed: hs, dirX: strafe ? fx : 0, dirZ: strafe ? fz : 1, grounded: m.grounded, vy: v.y, airTime: m.airTime, crouching: m.crouching, sliding: m.sliding, mood: this.mood, armed: this.armed });
    }
    const eye = m.crouching ? (m.sliding ? 0.75 : 1.05) : 1.62;
    rig.update(dt, m.feet, { eyeHeight: eye - this.landKick * 0.08, aiming: inp.aim && rig.mode === 'tpp', speed: hs, sprinting, armed: this.armed });
  }
}

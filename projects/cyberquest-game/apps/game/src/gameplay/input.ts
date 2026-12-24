// Unified input: keyboard + mouse, gamepad (standard mapping) and touch produce one InputFrame per rendered frame.
// Edge-triggered actions (jump, crouch, view, …) are true for exactly one frame.

export type Device = 'kbm' | 'gamepad' | 'touch';

export interface InputFrame {
  moveX: number; moveY: number;        // −1..1, x = right, y = forward (analog)
  lookX: number; lookY: number;        // radians to turn this frame (x = yaw right, y = pitch down)
  sprint: boolean; walk: boolean;
  jump: boolean; jumpHeld: boolean;
  crouch: boolean; crouchHeld: boolean;
  aim: boolean;                        // strafe/aim stance (RMB, LT, touch aim)
  fire: boolean; fireHeld: boolean;    // LMB while the pointer is captured, RT, touch fire
  map: boolean; backpack: boolean;     // M, Tab / I
  interact: boolean; view: boolean; hint: boolean; emote: boolean; shoulder: boolean;
  vehicle: boolean;                    // F: get in / out of a car (living-city stage)
  zoom: number;                        // camera distance change (+ = farther)
  hero: number;                        // 1..5 when a hero key was pressed, else 0
  slot: number;                        // 1..7 weapon slot key (M7 combat), else 0
  reload: boolean;                     // R
  device: Device;
}

const KEY_SENS = 0.0023;   // rad per mouse pixel
const PAD_LOOK = 2.6;      // rad/s at full stick
const TOUCH_SENS = 0.0052; // rad per touch pixel

export class Input {
  device: Device = 'kbm';
  /** values a test or the touch UI can set; merged into the next frame */
  readonly virtual = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, aim: false, crouchHeld: false, jumpHeld: false, fireHeld: false };
  private lmbFire = false; private lmbHeld = false;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mdx = 0; private mdy = 0; private wheel = 0;
  private dragging = false; private rmb = false; private lockRefused = false;
  private padPrev: boolean[] = [];
  private queued = new Set<string>(); // actions queued by touch buttons / tests
  onDeviceChange?: (d: Device) => void;
  /** when false (menus, lobby) keys and the mouse are ignored and the pointer is not captured */
  enabled = true;
  /** look sensitivity multiplier and vertical inversion from the settings */
  sensitivity = 1; invertY = false;

  constructor(private canvas: HTMLCanvasElement) {
    addEventListener('keydown', e => {
      if (!this.enabled || (e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code); this.setDevice('kbm');
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.dragging = false; this.rmb = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousedown', e => {
      if (!this.enabled) return;
      const locked = document.pointerLockElement === canvas;
      // any click on the 3D view captures the pointer: the camera then turns freely 360° (no screen edge); where the
      // browser refuses (some embeds) dragging with either button still turns it
      if (!locked) { this.dragging = true; this.capture(); }
      if (e.button === 2) this.rmb = true;
      // the left button fires when the pointer is captured — or always, where the browser refuses to capture it
      if (e.button === 0 && (locked || this.lockRefused)) { this.lmbFire = true; this.lmbHeld = true; }
      this.setDevice('kbm');
    });
    addEventListener('mouseup', e => { if (e.button === 2) this.rmb = false; if (e.button === 0) this.lmbHeld = false; if (!(e.buttons & 3)) this.dragging = false; });
    addEventListener('mousemove', e => { if (document.pointerLockElement === canvas || this.dragging || this.rmb) { this.mdx += e.movementX; this.mdy += e.movementY; } });
    canvas.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    addEventListener('gamepadconnected', () => this.setDevice('gamepad'));
  }

  /** capture the mouse (raw movement when the browser offers it, so fast turns are not accelerated or clipped) */
  private capture() {
    const c = this.canvas as HTMLCanvasElement & { requestPointerLock(o?: { unadjustedMovement?: boolean }): Promise<void> | void };
    try {
      const p = c.requestPointerLock({ unadjustedMovement: true });
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => { try { (c.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => { this.lockRefused = true; }); } catch { this.lockRefused = true; } });
    } catch { try { c.requestPointerLock(); } catch { /* refused */ } }
  }
  private setDevice(d: Device) { if (this.device !== d) { this.device = d; this.onDeviceChange?.(d); } }
  /** queue a one-frame action from touch UI or tests: 'jump' | 'crouch' | 'view' | 'hint' | 'interact' | 'emote' | 'shoulder' */
  trigger(action: string) { this.queued.add(action); }
  touchLook(dx: number, dy: number) { this.virtual.lookX += dx * TOUCH_SENS; this.virtual.lookY += dy * TOUCH_SENS; this.setDevice('touch'); }
  touchMove(x: number, y: number) { this.virtual.moveX = x; this.virtual.moveY = y; this.setDevice('touch'); }

  private key(...codes: string[]) { return codes.some(c => this.keys.has(c)); }
  private hit(...codes: string[]) { return codes.some(c => this.pressed.has(c)); }

  /** Collects the frame's input and clears edge-triggered state. */
  poll(dt: number): InputFrame {
    const f: InputFrame = {
      moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, walk: false, jump: false, jumpHeld: false, crouch: false, crouchHeld: false,
      aim: false, fire: false, fireHeld: false, map: false, backpack: false,
      interact: false, view: false, hint: false, emote: false, shoulder: false, vehicle: false, zoom: 0, hero: 0, slot: 0, reload: false, device: this.device,
    };
    f.fire = this.lmbFire; f.fireHeld = this.lmbHeld; this.lmbFire = false;
    f.map = this.hit('KeyM'); f.backpack = this.hit('Tab', 'KeyI');
    // keyboard + mouse
    if (this.key('KeyW', 'ArrowUp')) f.moveY += 1;
    if (this.key('KeyS', 'ArrowDown')) f.moveY -= 1;
    if (this.key('KeyD', 'ArrowRight')) f.moveX += 1;
    if (this.key('KeyA', 'ArrowLeft')) f.moveX -= 1;
    f.sprint = this.key('ShiftLeft', 'ShiftRight'); f.walk = this.key('AltLeft', 'KeyZ');
    f.jump = this.hit('Space'); f.jumpHeld = this.key('Space');
    f.crouch = this.hit('KeyC', 'ControlLeft'); f.crouchHeld = this.key('ControlLeft');
    f.aim = this.rmb;
    f.interact = this.hit('KeyE'); f.vehicle = this.hit('KeyF'); f.view = this.hit('KeyT'); f.hint = this.hit('KeyV'); f.emote = this.hit('KeyB'); f.shoulder = this.hit('KeyQ');
    f.lookX = this.mdx * KEY_SENS; f.lookY = this.mdy * KEY_SENS; f.zoom = this.wheel;
    for (let i = 1; i <= 7; i++) if (this.hit('Digit' + i)) { f.slot = i; if (i <= 5) f.hero = i; }
    f.reload = this.hit('KeyR');

    // gamepad (standard mapping)
    const pad = navigator.getGamepads?.().find(p => p && p.connected && p.mapping === 'standard') ?? null;
    if (pad) {
      const dz = (x: number) => { const a = Math.abs(x); return a < 0.16 ? 0 : Math.sign(x) * (a - 0.16) / 0.84; };
      const lx = dz(pad.axes[0]), ly = dz(pad.axes[1]), rx = dz(pad.axes[2]), ry = dz(pad.axes[3]);
      const b = pad.buttons.map(x => x.pressed), was = this.padPrev; const down = (i: number) => b[i] && !was[i];
      if (lx || ly || rx || ry || b.some(Boolean)) this.setDevice('gamepad');
      if (lx || ly) { f.moveX = lx; f.moveY = -ly; }
      f.lookX += rx * Math.abs(rx) * PAD_LOOK * dt; f.lookY += ry * Math.abs(ry) * PAD_LOOK * 0.7 * dt;
      f.sprint ||= b[10]; f.jump ||= down(0); f.jumpHeld ||= b[0]; f.crouch ||= down(1);
      f.aim ||= (pad.buttons[6]?.value ?? 0) > 0.3;
      const rt = (pad.buttons[7]?.value ?? 0) > 0.5, rtWas = !!(this as any).rtWas; (this as any).rtWas = rt;
      f.fire ||= rt && !rtWas; f.fireHeld ||= rt; f.map ||= down(13); f.backpack ||= down(8);
      f.interact ||= down(2); f.hint ||= down(12); f.emote ||= down(15); f.view ||= down(11); f.shoulder ||= down(4);
      this.padPrev = b;
    }

    // touch / virtual
    const vt = this.virtual;
    if (vt.moveX || vt.moveY) { f.moveX = vt.moveX; f.moveY = vt.moveY; }
    f.lookX += vt.lookX; f.lookY += vt.lookY; vt.lookX = 0; vt.lookY = 0;
    f.sprint ||= vt.sprint; f.aim ||= vt.aim; f.crouchHeld ||= vt.crouchHeld; f.jumpHeld ||= vt.jumpHeld; f.fireHeld ||= vt.fireHeld;
    for (const a of this.queued) (f as any)[a] = true;
    if (this.queued.has('jump')) f.jumpHeld = true;
    this.queued.clear();

    f.lookX *= this.sensitivity; f.lookY *= this.sensitivity * (this.invertY ? -1 : 1);
    const l = Math.hypot(f.moveX, f.moveY); if (l > 1) { f.moveX /= l; f.moveY /= l; }
    this.pressed.clear(); this.mdx = 0; this.mdy = 0; this.wheel = 0;
    f.device = this.device;
    return f;
  }
}

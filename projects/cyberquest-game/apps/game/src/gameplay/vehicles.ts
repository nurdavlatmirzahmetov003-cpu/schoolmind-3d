// Drivable hover cars (living-city stage). Every hero has an own car parked at the garage gate when a chapter starts
// (fast travel to quests); more cars wait on the avenue. Walk up and press F to get in; W/S throttle and brake,
// A/D steer, Shift boost, Space drift (handbrake), F again (slow) to get out.
// Physics: momentum with lateral grip (the car slides in fast turns, drifts with the handbrake), hover suspension
// (spring + damper), weight transfer (pitch on throttle/brake, roll in turns), bounces off walls with a camera kick.
// Cars hover on the navigation grid's street heights and treat non-street cells (buildings, barriers) as walls.
// In a fight (tier 3) the hero leans out of the driver's window and shoots: the mouse turns the camera (aim), the left
// button fires along the view (handled by the chapter's combat) while the car keeps moving.
// Models: Sketchfab, CC BY (docs/ASSET_LICENSES.md), normalised by tools/blender/normalize.py.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { InputFrame } from './input';
import type { NavGrid } from '../world/navgrid';

export interface CarSpec { model: string; name: string; glow: string; tint?: string; maxSpeed: number; hover: number; grip: number }
const MODELS = { cyber: 'car-cyber', hover: 'car-hover' } as const;
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const STREET_CARS: CarSpec[] = [
  { model: MODELS.cyber, name: 'Киберкупе', glow: '#22d3ee', maxSpeed: 26, hover: 0.42, grip: 7 },
  { model: MODELS.hover, name: 'Ұшқыр', glow: '#f472b6', maxSpeed: 30, hover: 0.55, grip: 5.5 },
];
/** each detective's own car (colour + model) */
export const HERO_CARS: Record<string, CarSpec> = {
  kai: { model: MODELS.cyber, name: 'KAI · «Найзағай»', glow: '#38bdf8', tint: '#9fb7ff', maxSpeed: 28, hover: 0.42, grip: 7.5 },
  aiko: { model: MODELS.hover, name: 'AIKO · «Сакура»', glow: '#f472b6', tint: '#ffd0e6', maxSpeed: 31, hover: 0.55, grip: 6 },
  ren: { model: MODELS.cyber, name: 'REN · «Жалын»', glow: '#fb923c', tint: '#ffb38a', maxSpeed: 32, hover: 0.42, grip: 6.5 },
  yuna: { model: MODELS.hover, name: 'YUNA · «Аврора»', glow: '#4ade80', tint: '#c8ffd8', maxSpeed: 29, hover: 0.55, grip: 6.5 },
};
interface Car { spec: CarSpec; root: TransformNode; body: TransformNode; pos: Vector3; vel: Vector3; yaw: number; y: number; vy: number; steer: number; light: PointLight; owner?: string; dispose(): void }

/** what the driving system needs from the sandbox (kept small to avoid an import cycle) */
export interface Driver {
  readonly feet: Vector3; yaw: number; setHidden(h: boolean): void; teleport(p: Vector3): void;
  camera(o: { pos: Vector3; target: Vector3; fov: number } | null): void;
  /** is a fight going on (tier 3 chapter combat)? then the hero leans out of the window to shoot */
  fighting(): boolean;
}

export class Vehicles {
  cars: Car[] = []; driving: Car | null = null; gunner = false; private boostT = 0;
  /** energy drink: a few seconds of extra top speed */
  boost(seconds: number) { this.boostT = Math.max(this.boostT, seconds); }
  private hud: HTMLDivElement; private camPos = new Vector3(); private t = 0; private kick = 0; private aimYaw = 0; private aimPitch = 0.12; private lookIdle = 9;
  private conts = new Map<string, Promise<AssetContainer>>(); private n = 0;
  constructor(private scene: Scene, private grid: NavGrid, private driver: Driver) {
    this.hud = document.createElement('div');
    this.hud.className = 'glass cut-sm';
    Object.assign(this.hud.style, { position: 'absolute', left: '50%', bottom: '17%', transform: 'translateX(-50%)', padding: '8px 18px', fontWeight: '700', fontSize: '18px', color: '#67e8f9', pointerEvents: 'none', display: 'none', zIndex: '20', whiteSpace: 'nowrap' });
    document.body.appendChild(this.hud);
  }
  private container(model: string) { let p = this.conts.get(model); if (!p) { p = LoadAssetContainerAsync(`models-opt/${model}.glb`, this.scene); this.conts.set(model, p); } return p; }

  async add(spec: CarSpec, x: number, z: number, yaw: number, owner?: string) {
    const c = await this.container(spec.model), k = this.n++;
    const inst = c.instantiateModelsToScene(n => `${n}_car${k}`, true, { doNotInstantiate: true });
    const root = new TransformNode(`car${k}`, this.scene), body = new TransformNode(`carBody${k}`, this.scene); body.parent = root;
    const model = inst.rootNodes[0] as TransformNode; model.parent = body; model.rotationQuaternion = null; model.rotation.y = Math.PI; // the models' noses point to −Z
    const tinted = new Map<PBRMaterial, PBRMaterial>(); // one tinted copy per material, even when meshes share it
    for (const m of root.getChildMeshes(false)) {
      m.isPickable = false;
      const mt = m.material as PBRMaterial | null; if (!spec.tint || !mt || !('albedoColor' in mt)) continue;
      let cl = tinted.get(mt);
      if (!cl) {
        cl = mt.clone(`${mt.name}_${k}`) as PBRMaterial; cl.albedoColor = mt.albedoColor.multiply(Color3.FromHexString(spec.tint));
        if (cl.emissiveColor && (cl.emissiveColor.r + cl.emissiveColor.g + cl.emissiveColor.b) > 0.2) cl.emissiveColor = Color3.FromHexString(spec.glow);
        tinted.set(mt, cl);
      }
      m.material = cl;
    }
    for (const mt of tinted.keys()) mt.dispose(false, true); // v55: the untinted copies are not used any more (were leaked per car)
    // hover glow under the car + a soft light on the street
    const g = new StandardMaterial(`carGlow${k}`, this.scene); g.disableLighting = true; g.emissiveColor = Color3.FromHexString(spec.glow); g.alpha = 0.55;
    const pad = MeshBuilder.CreateDisc(`carPad${k}`, { radius: 1.25, tessellation: 32 }, this.scene); pad.material = g; pad.rotation.x = Math.PI / 2; pad.scaling.z = 2; pad.parent = root; pad.position.y = -spec.hover + 0.06; pad.isPickable = false;
    const light = new PointLight(`carLight${k}`, new Vector3(0, -0.2, 0), this.scene); light.parent = root; light.diffuse = Color3.FromHexString(spec.glow); light.intensity = 2.5; light.range = 6;
    const cell = this.grid.nearest(x, z), p = cell ? this.grid.center(cell[0], cell[1]) : new Vector3(x, 0, z);
    const car: Car = { spec, root, body, pos: new Vector3(p.x, p.y, p.z), vel: new Vector3(), yaw, y: p.y + spec.hover, vy: 0, steer: 0, light, owner,
      dispose: () => { root.dispose(false, true); inst.dispose(); g.dispose(); } }; // v55: materials + textures first (inst.dispose alone keeps the cloned textures)
    root.position.set(p.x, car.y, p.z); root.rotation.y = yaw;
    this.cars.push(car); return car;
  }
  /** park cars at walkable spots (x, z, yaw) */
  async spawn(spots: [number, number, number][]) { for (const [k, [x, z, yaw]] of spots.entries()) await this.add(STREET_CARS[k % STREET_CARS.length], x, z, yaw); }
  /** the hero's own car at the given spot (replaces the previous hero car) */
  async heroCar(hero: string, x: number, z: number, yaw: number) {
    if (this.driving?.owner) this.exit();
    for (const c of this.cars.filter(c => c.owner)) { c.dispose(); this.cars.splice(this.cars.indexOf(c), 1); }
    const spec = HERO_CARS[hero] ?? HERO_CARS.kai; return this.add(spec, x, z, yaw, hero);
  }

  /** street height under a point, robust to one-cell spikes (bins, manholes, bollards): median of five samples,
   *  null (a wall) when most samples are off the street */
  floor(x: number, z: number): number | null {
    const hs = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].map(([dx, dz]) => this.cell(x + dx, z + dz)).filter((h): h is number => h !== null);
    if (hs.length < 3) return null; hs.sort((a, b) => a - b); return hs[Math.floor(hs.length / 2)];
  }
  private cell(x: number, z: number): number | null {
    const [i, j] = this.grid.toCell(x, z); if (i < 0 || j < 0 || i >= this.grid.w || j >= this.grid.h || this.grid.walk[j * this.grid.w + i] === 0) return null;
    return this.grid.center(i, j).y;
  }

  /** 0 = on foot, 1 = driving, 2 = driving and leaning out of the window to shoot */
  update(dt: number, f: InputFrame): number {
    this.t += dt;
    for (const c of this.cars) if (c !== this.driving) { c.body.position.y = Math.sin(this.t * 2 + c.pos.x) * 0.04; }
    if (!this.driving) {
      const p = this.driver.feet; let near: Car | null = null, best = 3.2;
      for (const c of this.cars) { const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z); if (d < best) { best = d; near = c; } }
      this.show(near ? `F — «${near.spec.name}» көлігіне отыру` : '');
      if (near && f.vehicle) this.enter(near);
      return 0;
    }
    const c = this.driving, s = c.spec;
    const fwd = new Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), side = new Vector3(fwd.z, 0, -fwd.x);
    // ---- momentum physics: engine along the nose, grip kills sideways speed (less when drifting) ----
    const throttle = f.moveY, steer = f.moveX, boost = f.sprint, drift = f.jumpHeld;
    let vf = Vector3.Dot(c.vel, fwd), vs = Vector3.Dot(c.vel, side);
    this.boostT = Math.max(0, this.boostT - dt);
    const maxV = (boost ? s.maxSpeed * 1.35 : s.maxSpeed) * (this.boostT > 0 ? 1.3 : 1);
    if (throttle > 0.05) vf += (vf < 0 ? 20 : 9.5 * (1 - Math.max(0, vf) / (maxV * 1.05))) * throttle * dt;
    else if (throttle < -0.05) vf += (vf > 0 ? -20 : -6) * -throttle * dt;
    else vf -= vf * Math.min(1, 0.55 * dt);
    vf = Math.max(-9, Math.min(maxV, vf));
    vs *= Math.exp(-(drift ? s.grip * 0.25 : s.grip) * dt);
    c.steer += (steer - c.steer) * Math.min(1, dt * 6);
    const turn = c.steer * (drift ? 2.6 : 1.9) * Math.min(1, Math.abs(vf) / 5) * Math.sign(vf || 1) * (1 - Math.min(0.45, Math.abs(vf) / 90));
    c.yaw -= turn * dt; // the scene is right-handed: decreasing yaw turns right (same as the camera rig) — D / right stick → right
    c.vel = fwd.scale(vf).add(side.scale(vs));
    const next = c.pos.add(c.vel.scale(dt));
    // ---- collisions against non-street cells, probed at the bumper corners in the direction of travel ----
    const dirSign = vf >= 0 ? 1 : -1, probes = [-0.85, 0, 0.85].map(o => next.add(fwd.scale(2.3 * dirSign)).add(side.scale(o)));
    const here = this.floor(c.pos.x, c.pos.z) ?? c.pos.y;
    const bad = probes.map(q => { const h = this.floor(q.x, q.z); return h === null || Math.abs(h - here) > 0.6; });
    if (bad[1] || (bad[0] && bad[2])) { // head-on: bounce back, shake the camera
      if (Math.abs(vf) > 0.1) { this.kick = Math.min(1, Math.abs(vf) / 15); c.vel = fwd.scale(-vf * 0.3).add(side.scale(vs * 0.5)); c.vy += Math.abs(vf) * 0.05; }
    } else {
      // scraping one side (a pole, a kerb corner): slide along and turn gently away instead of stopping dead
      if (bad[0] !== bad[2]) { const away = bad[0] ? 1 : -1; next.addInPlace(side.scale(away * 0.06)); c.yaw += away * 0.6 * dt * Math.sign(vf || 1); c.vel.scaleInPlace(0.99); }
      c.pos.copyFrom(next);
    }
    // ---- hover suspension: spring + damper towards street height + hover gap ----
    const fl = this.floor(c.pos.x, c.pos.z) ?? here;
    c.vy += ((fl + s.hover - c.y) * 60 - c.vy * 9) * dt; c.y += c.vy * dt; c.pos.y = fl;
    c.root.position.set(c.pos.x, c.y + Math.sin(this.t * 3) * 0.02, c.pos.z); c.root.rotation.y = c.yaw;
    const accel = throttle > 0.05 ? -0.035 : throttle < -0.05 && vf > 1 ? 0.06 : 0;
    c.body.rotation.z += (-c.steer * 0.12 * Math.min(1, Math.abs(vf) / 10) - vs * 0.012 - c.body.rotation.z) * Math.min(1, dt * 5);
    c.body.rotation.x += (accel - c.body.rotation.x) * Math.min(1, dt * 4);
    // ---- the hero: inside the car, or leaning out of the driver's window in a fight ----
    const fight = this.driver.fighting();
    if (fight !== this.gunner) { this.gunner = fight; this.driver.setHidden(!fight); if (!fight) { this.aimYaw = 0; this.aimPitch = 0.12; } }
    const seat = this.gunner ? c.pos.add(side.scale(-0.95)).add(fwd.scale(0.2)) : c.pos;
    this.driver.teleport(new Vector3(seat.x, fl + (this.gunner ? 0.05 : 0.05), seat.z)); this.driver.yaw = c.yaw + (this.gunner ? this.aimYaw : 0);
    // ---- chase camera (free aim with the mouse while shooting), pulled in when a building stands behind ----
    // free 360° look with the mouse / right stick (also while just driving); after 1.5 s without looking the camera
    // swings back behind the car. Mouse right → look right (yaw decreases, as for the hero camera)
    if (f.lookX || f.lookY) { this.lookIdle = 0; this.aimYaw = wrapAngle(this.aimYaw - f.lookX); this.aimPitch = Math.max(-0.35, Math.min(0.5, this.aimPitch + f.lookY)); }
    else if (!this.gunner && (this.lookIdle += dt) > 1.5) { this.aimYaw *= Math.max(0, 1 - dt * 2.5); this.aimPitch += (0.12 - this.aimPitch) * Math.min(1, dt * 2); }
    const camYaw = c.yaw + this.aimYaw, cf = new Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    let back = (this.gunner ? 6 : 7.5) + Math.abs(vf) * 0.08;
    while (back > 2.2) { const q = c.root.position.subtract(cf.scale(back)); if (this.cell(q.x, q.z) !== null) break; back -= 0.5; }
    const want = c.root.position.subtract(cf.scale(back)).add(new Vector3(0, 2.2 + back * 0.08 + (this.gunner ? this.aimPitch * 4 : (this.aimPitch - 0.12) * 3), 0));
    Vector3.LerpToRef(this.camPos, want, Math.min(1, dt * 5), this.camPos);
    this.kick = Math.max(0, this.kick - dt * 2.5);
    const shake = new Vector3(Math.sin(this.t * 61) * this.kick * 0.25, Math.sin(this.t * 47) * this.kick * 0.2, 0);
    const target = c.root.position.add(cf.scale(this.gunner ? 12 : 4)).add(new Vector3(0, this.gunner ? 1.6 - this.aimPitch * 6 : 1 - (this.aimPitch - 0.12) * 3, 0));
    this.driver.camera({ pos: this.camPos.add(shake), target, fov: 0.85 + Math.min(0.25, Math.abs(vf) / 120) });
    this.show(`${c.spec.name} · ${Math.round(Math.abs(vf) * 3.6)} км/сағ${this.gunner ? ' · ЛКМ — терезеден ату' : ''} · F — түсу`);
    if (f.vehicle && Math.abs(vf) < 5) { this.exit(); return 0; }
    return this.gunner ? 2 : 1;
  }

  enter(c: Car) {
    this.driving = c; c.vel.set(0, 0, 0); this.driver.setHidden(true); this.gunner = false;
    const fwd = new Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)); this.camPos = c.root.position.subtract(fwd.scale(7.5)).add(new Vector3(0, 2.8, 0));
  }
  exit() {
    const c = this.driving; if (!c) return; this.driving = null; c.vel.set(0, 0, 0); this.gunner = false;
    const side = new Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    let out = c.pos.add(side.scale(-1.8)); if (this.floor(out.x, out.z) === null) out = c.pos.add(side.scale(1.8));
    const fl = this.floor(out.x, out.z) ?? c.pos.y; this.driver.teleport(new Vector3(out.x, fl + 0.05, out.z));
    this.driver.camera(null); this.driver.setHidden(false); this.show('');
  }
  private show(text: string) { if (this.hud.textContent !== text) this.hud.textContent = text; this.hud.style.display = text ? '' : 'none'; }
  setEnabled(on: boolean) { if (!on) { if (this.driving) this.exit(); this.show(''); } for (const c of this.cars) c.root.setEnabled(on); }
}

// Living city (milestone M4): pedestrians on the sidewalks, cars on the streets with traffic lights, flying cars above
// the street canyons. Everything is driven by the navigation grid (sidewalk = raised walkable cells, road = cells at
// street level) so it fits the supplied city without hand-placed paths.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Ships } from './ships';
import type { NavGrid } from './navgrid';

// living-city stage: photo-scanned people (Renderpeople, CC BY), two more realistic citizens and two walking city
// robots (police patrol, service unit), all carrying the same retargeted mocap clips (tools/pipeline/retarget.mjs)
const CITIZENS = ['rp-eric', 'rp-carla', 'rp-nathan', 'robot-police', 'rp-claudia', 'rp-sophia', 'scifi-male', 'rp-manuel', 'face-male']; // robot-ob: its retarget still bends the legs — back in after a fix
/** standing height range per model (metres) */
/** height of the normalised model file (tools/blender/normalize.py: feet on y = 0, real metres) */
const NATIVE: Record<string, number> = { 'rp-eric': 1.8, 'rp-carla': 1.68, 'rp-claudia': 1.7, 'rp-nathan': 1.8, 'rp-sophia': 1.66, 'rp-manuel': 1.78, 'scifi-male': 1.78, 'face-male': 1.8, 'robot-police': 2.0, 'robot-ob': 1.9 };
const HEIGHT: Record<string, [number, number]> = { 'robot-police': [1.95, 2.05], 'robot-ob': [1.85, 1.95], 'rp-carla': [1.62, 1.72], 'rp-claudia': [1.62, 1.72], 'rp-sophia': [1.6, 1.7] };
const PALETTE = ['#2b4c7e', '#7e2b3c', '#2f6b4f', '#6b5a2f', '#4a3b6b', '#2b6b6b', '#8a8f99', '#1f2430', '#b0703a', '#5c2b6b', '#c9c2b0', '#36454f'].map(h => Color3.FromHexString(h));
const PAINT = ['#d8dde6', '#1c1f26', '#9aa3ad', '#8b1e2d', '#1f4e8c', '#2e6b4a', '#c7a43a', '#5a2d82', '#e0e4ea', '#30343c'].map(h => Color3.FromHexString(h));
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
let seed = 2041; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export interface LifeOptions { pedestrians: number; cars: number; flyers: number }
export interface Player { feet: Vector3 }

/** soft dark ellipse under people and cars (no real-time shadows for them: it grounds them cheaply) */
let blob: Mesh | null = null;
function blobShadow(scene: Scene) {
  if (blob && !blob.isDisposed()) return blob;
  const tex = new DynamicTexture('blobShadow', 64, scene, false), c = tex.getContext() as CanvasRenderingContext2D;
  const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); tex.hasAlpha = true; tex.update();
  const m = new StandardMaterial('blobShadow', scene); m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.opacityTexture = tex; m.disableLighting = true; m.zOffset = -2;
  blob = MeshBuilder.CreateGround('blobShadow', { width: 1, height: 1 }, scene); blob.material = m; blob.isVisible = false; blob.isPickable = false;
  return blob;
}

// ---------------------------------------------------------------- pedestrians
export interface Ped {
  root: TransformNode; meshes: AbstractMesh[]; groups: Map<string, AnimationGroup>; speeds: Record<string, number>;
  i: number; j: number; dir: number; target: Vector3; offset: number; gait: string; speed: number;
  id: string; state: 'walk' | 'stop' | 'talk'; timer: number; waitT: number; current: AnimationGroup | null; visible: boolean; yaw: number; greeted: boolean;
}

class Crowd {
  peds: Ped[] = [];
  /** S6: a film keeps the street around its set clear of passers-by */
  quiet: { at: Vector3; r: number } | null = null;
  constructor(private scene: Scene, private grid: NavGrid) {}
  /** sidewalk: walkable, raised above the street (curb) and not a roof/prop top */
  side(i: number, j: number) { const g = this.grid; if (!g.ok(i, j)) return false; const y = g.floor[j * g.w + i]; return y >= 0.025 && y < 0.35; }

  async spawn(count: number) {
    const meta = await (await fetch('data/clips.json')).json();
    const containers = await Promise.all(CITIZENS.map(id => LoadAssetContainerAsync(`models-opt/${id}.glb`, this.scene)));
    const cells: [number, number][] = [];
    const g = this.grid; for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (this.side(i, j) && g.walk[j * g.w + i] === 1) cells.push([i, j]);
    for (let n = 0; n < count && cells.length; n++) {
      const k = n % CITIZENS.length, c = containers[k];
      const inst = c.instantiateModelsToScene(name => `${name}_p${n}`, true, { doNotInstantiate: true });
      const root = new TransformNode(`ped${n}`, this.scene), model = inst.rootNodes[0] as TransformNode; model.parent = root;
      const meshes = model.getChildMeshes(false).filter(m => m.getTotalVertices() > 0);
      // material variation: clothes get a palette colour, skin/eyes/hair keep theirs
      const tint = PALETTE[Math.floor(rnd() * PALETTE.length)], tint2 = PALETTE[Math.floor(rnd() * PALETTE.length)];
      for (const m of meshes) {
        m.isPickable = false; m.refreshBoundingInfo({ applySkeleton: false });
        const mat = m.material as PBRMaterial | null; if (!mat || !('albedoColor' in mat)) continue;
        if (/jacket/i.test(mat.name)) mat.albedoColor = tint.clone(); else if (/pants/i.test(mat.name)) mat.albedoColor = tint2.scale(0.6); else if (/accent/i.test(mat.name)) mat.albedoColor = Color3.FromHSV(rnd() * 360, 0.7, 0.9);
      }
      const id = CITIZENS[k], [h0, h1] = HEIGHT[id] ?? [1.7, 1.85], want = h0 + rnd() * (h1 - h0);
      if (NATIVE[id]) model.scaling.scaleInPlace(want / NATIVE[id]); // skinned-mesh bounds are unreliable: the file is already in metres
      else { const { min, max } = model.getHierarchyBoundingVectors(true), h = max.y - min.y, s = want / (h || 1); model.scaling.scaleInPlace(s); model.position.y -= min.y * s; }
      const sh = blobShadow(this.scene).createInstance('pedShadow'); sh.parent = root; sh.scaling.set(0.9, 1, 0.9); sh.position.y = 0.03; sh.isPickable = false;
      const groups = new Map(inst.animationGroups.map(a => [a.name.replace(`_p${n}`, ''), a])); for (const a of groups.values()) a.stop();
      const [ci, cj] = cells.splice(Math.floor(rnd() * cells.length), 1)[0];
      const p: Ped = { id: CITIZENS[k], root, meshes, groups, speeds: Object.fromEntries(Object.entries(meta[CITIZENS[k]] ?? {}).map(([name, v]: [string, any]) => [name, v.speed || 1.2])),
        i: ci, j: cj, dir: Math.floor(rnd() * 4), target: g.center(ci, cj), offset: (rnd() - 0.5) * 0.7, gait: ['walk', 'walk', 'walk', 'walk_happy', 'walk_tired', 'walk_sad'][Math.floor(rnd() * 6)],
        speed: 0, state: 'walk', timer: 4 + rnd() * 20, waitT: 0, current: null, visible: true, yaw: 0, greeted: false };
      p.speed = (p.speeds[p.gait] ?? 1.2) * (0.9 + rnd() * 0.2);
      root.position.copyFrom(p.target);
      this.peds.push(p); this.pickNext(p);
    }
    // the containers stay alive (not in the scene): the clones share their geometry and textures
  }

  play(p: Ped, name: string, speedRatio = 1) {
    const g = p.groups.get(name) ?? p.groups.get('idle')!;
    if (p.current !== g) { p.current?.stop(); g.start(true, speedRatio); p.current = g; } else g.speedRatio = speedRatio;
  }

  /** choose the next cell along the sidewalk: mostly straight on, turn at corners, never straight back unless stuck */
  private pickNext(p: Ped) {
    const opts: number[] = [];
    for (let d = 0; d < 4; d++) {
      if (d === (p.dir + 2) % 4) continue;
      const [di, dj] = DIRS[d]; if (!this.side(p.i + di, p.j + dj) || !this.side(p.i + 2 * di, p.j + 2 * dj)) continue;
      opts.push(d);
    }
    let d = p.dir;
    if (!opts.length) d = (p.dir + 2) % 4; else if (!opts.includes(p.dir) || rnd() < 0.06) d = opts[Math.floor(rnd() * opts.length)];
    p.dir = d; const [di, dj] = DIRS[d];
    if (this.side(p.i + di, p.j + dj)) { p.i += di; p.j += dj; }
    const c = this.grid.center(p.i, p.j);
    // walk a little to one side of the cell line so people do not queue in single file
    c.x += -dj * p.offset; c.z += di * p.offset; p.target = c;
  }

  update(dt: number, cam: Vector3, player: Player | null) {
    for (const p of this.peds) {
      const dCam = Vector3.DistanceSquared(p.root.position, cam), q = this.quiet, vis = dCam < 75 * 75 && !(q && Vector3.DistanceSquared(p.root.position, q.at) < q.r * q.r);
      if (vis !== p.visible) { p.visible = vis; p.root.setEnabled(vis); if (!vis) { p.current?.stop(); p.current = null; } }
      const pos = p.root.position;
      // the player: stop, look, sometimes wave or answer
      let blocked = false;
      if (player) {
        const dx = player.feet.x - pos.x, dz = player.feet.z - pos.z, d2 = dx * dx + dz * dz;
        if (d2 < 1.6 * 1.6) { blocked = true; p.yaw = Math.atan2(dx, dz); if (p.state !== 'talk') { p.state = 'talk'; p.timer = 3.5; if (vis) this.play(p, p.greeted ? 'respond' : 'wave'); p.greeted = true; } }
      }
      if (p.state === 'talk') { p.timer -= dt; if (p.timer <= 0 && !blocked) { p.state = 'walk'; } }
      else if (p.state === 'stop') { p.timer -= dt; if (p.timer <= 0) { p.state = 'walk'; p.timer = 10 + rnd() * 25; } }
      else {
        p.timer -= dt;
        if (p.timer <= 0) { p.state = 'stop'; p.timer = 3 + rnd() * 5; if (vis) this.play(p, rnd() < 0.45 ? 'call' : 'idle'); continue; }
        // keep distance from people ahead
        const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
        let wait = false;
        for (const o of this.peds) { if (o === p) continue; const ox = o.root.position.x - pos.x, oz = o.root.position.z - pos.z; if (ox * ox + oz * oz < 0.8 && ox * fx + oz * fz > 0) { wait = true; break; } }
        if (wait) {
          // give way: after a moment turn around (two people facing each other would otherwise wait forever)
          p.waitT += dt; if (vis) this.play(p, 'idle');
          if (p.waitT > 1.2) { p.waitT = 0; p.dir = (p.dir + 2) % 4; p.offset = -p.offset; this.pickNext(p); }
          continue;
        }
        p.waitT = 0;
        const to = p.target.subtract(pos); to.y = 0; const len = to.length();
        if (len < 0.15) { this.pickNext(p); continue; }
        const step = Math.min(len, p.speed * dt); pos.addInPlace(to.scale(step / len));
        // stand on the floor under the feet (the cell being walked through), not the next cell's: that one can be a kerb or
        // a raised plaza, and people used to float across the whole cell (owner report, fix A4)
        const [ci, cj] = this.grid.toCell(pos.x, pos.z), here = this.grid.floor[cj * this.grid.w + ci];
        const fl = Number.isFinite(here) ? here : this.grid.floor[p.j * this.grid.w + p.i];
        if (Number.isFinite(fl)) pos.y += (fl - pos.y) * Math.min(1, dt * 10);
        const want = Math.atan2(to.x, to.z); let dy = want - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 7);
        if (vis) this.play(p, p.gait, p.speed / (p.speeds[p.gait] ?? p.speed));
      }
      if (vis && (p.state === 'talk')) { /* face the player */ }
      p.root.rotation.y = p.yaw;
    }
  }
}

// ---------------------------------------------------------------- traffic
interface Lane { axis: 'x' | 'z'; c: number; dir: 1 | -1; from: number; to: number; stops: { at: number; light: Light }[] }
interface Light { x: number; z: number; offset: number }
interface Car { lane: Lane; s: number; v: number; root: TransformNode; v0: number }

/** streets from the grid: runs of road columns (north–south) and rows (east–west) */
function findStreets(grid: NavGrid) {
  const road = (i: number, j: number) => grid.ok(i, j) && (grid.floor[j * grid.w + i] || 0) < 0.025;
  const [, jA] = grid.toCell(0, -40), [, jB] = grid.toCell(0, 42), [iA] = grid.toCell(-85, 0), [iB] = grid.toCell(85, 0);
  const cols: number[] = [];
  for (let i = 0; i < grid.w; i++) { let n = 0, t = 0; for (let j = jA; j <= jB; j++) { const z = grid.z0 + j + 0.5; if (z > -8 && z < 10) continue; t++; if (road(i, j)) n++; } cols.push(n / Math.max(1, t)); }
  const runs = (f: number[], lim: number) => { const out: [number, number][] = []; let s = -1; f.forEach((v, k) => { if (v > lim && s < 0) s = k; if ((v <= lim || k === f.length - 1) && s >= 0) { out.push([s, v > lim ? k : k - 1]); s = -1; } }); return out; };
  const ns = runs(cols, 0.55).filter(([a, b]) => b - a >= 2).map(([a, b]) => ({ x0: grid.x0 + a, x1: grid.x0 + b + 1 }));
  const rows: number[] = [];
  for (let j = 0; j < grid.h; j++) { let n = 0, t = 0; for (let i = iA; i <= iB; i++) { const x = grid.x0 + i + 0.5; if (ns.some(s => x > s.x0 - 1 && x < s.x1 + 1)) continue; t++; if (road(i, j)) n++; } rows.push(n / Math.max(1, t)); }
  const ew = runs(rows, 0.55).filter(([a, b]) => b - a >= 4).map(([a, b]) => ({ z0: grid.z0 + a, z1: grid.z0 + b + 1 }));
  return { ns, ew };
}

class Traffic {
  lanes: Lane[] = []; cars: Car[] = []; lights: Light[] = [];
  /** S6: a film's set (the crowd's quiet zone): cars there are hidden (they queued behind the actors in the frame) */
  quiet: { at: Vector3; r: number } | null = null;
  private optics: PBRMaterial[] = []; private bodies: Mesh[] = [];
  constructor(private scene: Scene, private grid: NavGrid) {}

  async build(count: number) {
    const { ns, ew } = findStreets(this.grid);
    const avenue = ew[0];
    // no traffic on the dead-end street to the garage (x ≈ 0, it continues south to the garage only)
    const streets = ns.filter(s => !(s.x0 < 3 && s.x1 > -3));
    if (avenue) for (const s of streets) this.lights.push({ x: (s.x0 + s.x1) / 2, z: (avenue.z0 + avenue.z1) / 2, offset: rnd() * 26 });
    const stopsFor = (axis: 'x' | 'z', dir: 1 | -1) => {
      if (!avenue) return [];
      if (axis === 'z') return this.lights.map(l => ({ at: dir > 0 ? avenue.z0 - 1.5 : avenue.z1 + 1.5, light: l })).filter(st => this.lights.includes(st.light));
      return this.lights.map(l => { const s = streets.find(q => (q.x0 + q.x1) / 2 === l.x)!; return { at: dir > 0 ? s.x0 - 1.5 : s.x1 + 1.5, light: l }; });
    };
    streets.forEach((s, k) => {
      // the cross streets are narrow (≈4 m): one-way, alternating north and south like Manhattan's
      const c = (s.x0 + s.x1) / 2, dir: 1 | -1 = k % 2 ? 1 : -1;
      const lane: Lane = { axis: 'z', c, dir, from: -190 * dir, to: 190 * dir, stops: [] };
      lane.stops = stopsFor('z', dir).filter(st => st.light.x === c);
      this.lanes.push(lane);
    });
    if (avenue) {
      const c = (avenue.z0 + avenue.z1) / 2, w = avenue.z1 - avenue.z0;
      this.lanes.push({ axis: 'x', c: c + w / 4, dir: 1, from: -200, to: 200, stops: stopsFor('x', 1) }, { axis: 'x', c: c - w / 4, dir: -1, from: 200, to: -200, stops: stopsFor('x', -1) });
    }
    if (!this.lanes.length) return;
    // car model: one sedan, instanced; the body gets a per-car paint colour
    const cont = await LoadAssetContainerAsync('models-opt/traffic.glb', this.scene);
    cont.addAllToScene();
    // source meshes stay enabled but invisible: their instances are what is drawn
    for (const m of cont.meshes) { m.isPickable = false; if (m.getTotalVertices() > 0) { m.isVisible = false; if (/body/i.test(m.material?.name ?? '')) { (m as Mesh).registerInstancedBuffer('color', 4); (m as Mesh).instancedBuffers.color = new Color4(1, 1, 1, 1); this.bodies.push(m as Mesh); } } }
    // head and tail lights: the optics texture glows at night
    for (const m of cont.materials as PBRMaterial[]) if (/optics/i.test(m.name) && m.albedoTexture) { m.emissiveTexture = m.albedoTexture; m.emissiveColor = new Color3(0.3, 0.3, 0.3); this.optics.push(m); }
    const shadow = blobShadow(this.scene);
    const perLane = Math.max(1, Math.round(count / this.lanes.length));
    for (const lane of this.lanes) for (let n = 0; n < perLane; n++) {
      const root = new TransformNode('car', this.scene);
      const inst = cont.instantiateModelsToScene(nm => nm, false, { doNotInstantiate: false });
      const r = inst.rootNodes[0] as TransformNode; r.parent = root;
      const paint = PAINT[Math.floor(rnd() * PAINT.length)];
      for (const m of r.getChildMeshes(false)) { m.isPickable = false; m.isVisible = true; if ((m as any).sourceMesh && this.bodies.includes((m as any).sourceMesh)) (m as any).instancedBuffers.color = new Color4(paint.r, paint.g, paint.b, 1); }
      const sh = shadow.createInstance('carShadow'); sh.parent = root; sh.scaling.set(2.6, 1, 5.2); sh.position.y = 0.03; sh.isPickable = false;
      const len = Math.abs(lane.to - lane.from);
      this.cars.push({ lane, s: (n / perLane) * len + rnd() * 8, v: 8, root, v0: 9 + rnd() * 4 });
    }
  }

  setNight(k: number) { for (const m of this.optics) m.emissiveColor = new Color3(1, 1, 1).scale(0.15 + 1.6 * k); }

  /** is the light green for this axis? (north–south and east–west alternate, 3 s all-red in between) */
  private green(l: Light, axis: 'x' | 'z', t: number) { const c = (t + l.offset) % 26; return axis === 'z' ? c < 11 : c >= 13 && c < 24; }

  update(dt: number, t: number, cam: Vector3, obstacles: Vector3[]) {
    const byLane = new Map<Lane, Car[]>();
    for (const c of this.cars) { let a = byLane.get(c.lane); if (!a) byLane.set(c.lane, a = []); a.push(c); }
    for (const [lane, cars] of byLane) {
      cars.sort((a, b) => b.s - a.s); // leader first
      const len = Math.abs(lane.to - lane.from);
      cars.forEach((car, idx) => {
        const pos = lane.from + lane.dir * car.s;
        // nearest obstacle ahead: the car in front, a red light, the player or a pedestrian on the lane
        let gap = 1e9;
        if (idx > 0) gap = cars[idx - 1].s - car.s - 5;
        for (const st of lane.stops) { const ahead = (st.at - pos) * lane.dir; if (ahead > -0.5 && ahead < gap + 5 && !this.green(st.light, lane.axis, t)) { if (!(ahead < 2 && car.v > 6)) gap = Math.min(gap, ahead - 0.5); } } // too close at speed: run the amber
        for (const o of obstacles) {
          const along = ((lane.axis === 'z' ? o.z : o.x) - pos) * lane.dir, side = Math.abs((lane.axis === 'z' ? o.x : o.z) - lane.c);
          if (side < 1.7 && along > 0 && along < 30) gap = Math.min(gap, along - 4);
        }
        // intelligent-driver model
        const a0 = 2.2, b = 3.5, s0 = 2, v = car.v, dv = idx > 0 ? v - cars[idx - 1].v : v;
        const sStar = s0 + v * 1.1 + (v * dv) / (2 * Math.sqrt(a0 * b));
        let acc = a0 * (1 - Math.pow(v / car.v0, 4) - (gap < 1e8 ? Math.pow(Math.max(0, sStar) / Math.max(0.1, gap), 2) : 0));
        acc = Math.max(-9, Math.min(a0, acc));
        car.v = Math.max(0, v + acc * dt); car.s += car.v * dt;
        // past the end of the lane (far outside the city, hidden by fog): re-enter at the start behind the last car
        if (car.s > len) { const last = cars[cars.length - 1]; car.s = Math.min(0, last && last !== car ? last.s - 12 : 0); car.v = car.v0 * 0.8; }
        const p = lane.from + lane.dir * car.s;
        if (lane.axis === 'z') { car.root.position.set(lane.c, 0.02, p); car.root.rotation.y = lane.dir > 0 ? 0 : Math.PI; }
        else { car.root.position.set(p, 0.02, lane.c); car.root.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        const d2 = Vector3.DistanceSquared(car.root.position, cam), q = this.quiet; car.root.setEnabled(d2 < 160 * 160 && !(q && Vector3.DistanceSquared(car.root.position, q.at) < q.r * q.r));
      });
    }
  }
}

// ---------------------------------------------------------------- flying cars
interface Flyer { root: TransformNode; a: Vector3; b: Vector3; u: number; speed: number; phase: number }

class Skyway {
  flyers: Flyer[] = []; private glow: StandardMaterial | null = null;
  constructor(private scene: Scene) {}
  async build(count: number, lanesX: number[], laneZ: number) {
    const cab = await LoadAssetContainerAsync('models-opt/sf-skycab.glb', this.scene);
    cab.addAllToScene(); for (const m of cab.meshes) { m.isPickable = false; if (m.getTotalVertices() > 0) m.isVisible = false; }
    const glow = this.glow = new StandardMaterial('hoverGlow', this.scene); glow.disableLighting = true; glow.emissiveColor = Color3.FromHexString('#38bdf8');
    const ring = MeshBuilder.CreateDisc('hoverGlow', { radius: 1.1, tessellation: 24 }, this.scene); ring.material = glow; ring.rotation.x = Math.PI / 2; ring.isVisible = false; ring.isPickable = false;
    // height-separated skyways: along the avenue at 30 m, along north–south streets at 38 m and 46 m
    const routes: [Vector3, Vector3][] = [];
    for (const dir of [1, -1]) routes.push([new Vector3(-260 * dir, 30, laneZ + 3 * dir), new Vector3(260 * dir, 30, laneZ + 3 * dir)]);
    lanesX.forEach((x, k) => { const h = k % 2 ? 46 : 38; for (const dir of [1, -1]) routes.push([new Vector3(x + 2.5 * dir, h, -260 * dir), new Vector3(x + 2.5 * dir, h, 260 * dir)]); });
    for (let n = 0; n < count; n++) {
      const [a, b] = routes[n % routes.length];
      const root = new TransformNode('flyer', this.scene);
      // only the Sky Cab flying taxis use the skyways: car-shaped hover cars in the air read as «flying cars» (owner, fix A4)
      const inst = cab.instantiateModelsToScene(nm => nm, false, { doNotInstantiate: false });
      const r = inst.rootNodes[0] as TransformNode; r.parent = root;
      for (const m of r.getChildMeshes(false)) { m.isPickable = false; m.isVisible = true; }
      const g = ring.createInstance('hoverGlowI'); g.parent = root; g.position.y = 0.05; g.isPickable = false;
      this.flyers.push({ root, a, b, u: rnd(), speed: 16 + rnd() * 10, phase: rnd() * 6 });
    }
  }
  setNight(k: number) { if (this.glow) this.glow.emissiveColor = Color3.FromHexString('#38bdf8').scale(0.3 + k); }
  update(dt: number, t: number) {
    for (const f of this.flyers) {
      const len = Vector3.Distance(f.a, f.b); f.u += (f.speed * dt) / len; if (f.u > 1) f.u -= 1;
      Vector3.LerpToRef(f.a, f.b, f.u, f.root.position); f.root.position.y += Math.sin(t * 1.3 + f.phase) * 0.35;
      const d = f.b.subtract(f.a); f.root.rotation.y = Math.atan2(d.x, d.z); f.root.rotation.z = Math.sin(t * 0.9 + f.phase) * 0.05;
    }
  }
}

export class CityLife {
  crowd: Crowd; traffic: Traffic; sky: Skyway; ships: Ships; private t = 0;
  constructor(private scene: Scene, grid: NavGrid) { this.crowd = new Crowd(scene, grid); this.traffic = new Traffic(scene, grid); this.sky = new Skyway(scene); this.ships = new Ships(scene); }
  static async create(scene: Scene, grid: NavGrid, o: LifeOptions) {
    const life = new CityLife(scene, grid);
    await Promise.all([life.crowd.spawn(o.pedestrians), life.traffic.build(o.cars)]);
    const lanesX = [...new Set(life.traffic.lights.map(l => l.x))];
    await Promise.all([life.sky.build(o.flyers, lanesX, life.traffic.lights[0]?.z ?? 1), life.ships.build()]);
    return life;
  }
  setNight(k: number) { this.traffic.setNight(k); this.sky.setNight(k); }
  update(dt: number, cam: Vector3, player: Player | null) {
    this.t += dt;
    this.crowd.update(dt, cam, player); this.traffic.quiet = this.crowd.quiet;
    const obstacles = this.crowd.peds.filter(p => p.visible).map(p => p.root.position); if (player) obstacles.push(player.feet);
    this.traffic.update(dt, this.t, cam, obstacles);
    this.sky.update(dt, this.t); this.ships.update(dt, this.t);
  }
}

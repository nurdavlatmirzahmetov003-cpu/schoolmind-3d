// World-space story effects: objective beacons, AYU's route dots, the glowing evidence pickup, scan points, sparks.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { PointLight } from '@babylonjs/core/Lights/pointLight';

const glow = (scene: Scene, name: string, hex: string, alpha = 1) => {
  const m = new StandardMaterial(name, scene); const c = Color3.FromHexString(hex);
  m.emissiveColor = c; m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.disableLighting = true; m.alpha = alpha;
  if (alpha < 1) { m.backFaceCulling = false; m.alphaMode = 1; /* additive */ }
  return m;
};

let sparkTex: DynamicTexture | null = null;
export function sparkTexture(scene: Scene) {
  if (sparkTex && sparkTex.getScene() === scene) return sparkTex;
  const t = new DynamicTexture('spark', { width: 64, height: 64 }, scene, false); const c = t.getContext() as CanvasRenderingContext2D;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.update(); t.hasAlpha = true; sparkTex = t; return t;
}

/** dispose a one-shot particle system when it stops but keep its (shared) texture — `disposeOnStop` would dispose the
 *  shared spark texture too and every later burst would render nothing */
export function disposeKeepTexture(ps: ParticleSystem) { ps.onStoppedObservable.addOnce(() => setTimeout(() => ps.dispose(false), 0)); }

/** One-shot burst of sparks (bounded, auto-disposed). */
export function sparks(scene: Scene, at: Vector3, color: string, count = 40, power = 4) {
  const ps = new ParticleSystem('sparks', count, scene); ps.particleTexture = sparkTexture(scene);
  ps.emitter = at.clone(); ps.minEmitBox = ps.maxEmitBox = Vector3.Zero();
  const c = Color4.FromHexString(color + 'ff'); ps.color1 = c; ps.color2 = new Color4(1, 1, 1, 1); ps.colorDead = new Color4(c.r, c.g, c.b, 0);
  ps.minSize = 0.04; ps.maxSize = 0.14; ps.minLifeTime = 0.25; ps.maxLifeTime = 0.7;
  ps.manualEmitCount = count; ps.direction1 = new Vector3(-1, 0.4, -1); ps.direction2 = new Vector3(1, 1.4, 1);
  ps.minEmitPower = power * 0.5; ps.maxEmitPower = power; ps.gravity = new Vector3(0, -9, 0); ps.blendMode = ParticleSystem.BLENDMODE_ADD;
  ps.targetStopDuration = 0.9; disposeKeepTexture(ps); ps.start();
}

/** Tall light column + ground ring + floating diamond: "go here". */
export class Beacon {
  readonly root: TransformNode; private ring: Mesh; private gem: Mesh; private t = 0;
  constructor(scene: Scene, pos: Vector3, color = '#22d3ee') {
    this.root = new TransformNode('beacon', scene); this.root.position.copyFrom(pos);
    const col = MeshBuilder.CreateCylinder('beaconCol', { diameterTop: 0.25, diameterBottom: 0.9, height: 14, tessellation: 24, cap: 0 }, scene);
    col.material = glow(scene, 'beaconColMat', color, 0.22); col.position.y = 7; col.parent = this.root; col.isPickable = false;
    this.ring = MeshBuilder.CreateTorus('beaconRing', { diameter: 2.2, thickness: 0.06, tessellation: 64 }, scene);
    this.ring.material = glow(scene, 'beaconRingMat', color); this.ring.position.y = 0.06; this.ring.parent = this.root; this.ring.isPickable = false;
    this.gem = MeshBuilder.CreatePolyhedron('beaconGem', { type: 1, size: 0.22 }, scene);
    this.gem.material = glow(scene, 'beaconGemMat', color); this.gem.position.y = 2.6; this.gem.parent = this.root; this.gem.isPickable = false;
    const l = new PointLight('beaconLight', new Vector3(0, 1.2, 0), scene); l.parent = this.root; l.diffuse = Color3.FromHexString(color); l.intensity = 3; l.range = 7;
  }
  update(dt: number) { this.t += dt; this.ring.scaling.setAll(1 + Math.sin(this.t * 3) * 0.08); this.gem.rotation.y += dt * 2; this.gem.position.y = 2.6 + Math.sin(this.t * 2) * 0.15; }
  dispose() { this.root.dispose(false, true); }
}

/** Glowing dots along a path, drawn for a few seconds after V. */
export class RouteDots {
  private dots: Mesh[] = []; private t = 0; private life = 0; private mat: StandardMaterial;
  constructor(private scene: Scene) { this.mat = glow(scene, 'routeMat', '#67e8f9', 0.9); }
  show(points: Vector3[], seconds = 9) {
    this.clear(); this.t = 0; this.life = seconds;
    const base = MeshBuilder.CreateDisc('routeDot', { radius: 0.16, tessellation: 12 }, this.scene); base.rotation.x = Math.PI / 2; base.material = this.mat; base.isPickable = false; base.isVisible = false;
    for (let s = 0; s < points.length - 1; s++) {
      const a = points[s], b = points[s + 1], d = Vector3.Distance(a, b), n = Math.max(1, Math.floor(d / 1.1));
      for (let k = 0; k < n; k++) { const p = Vector3.Lerp(a, b, k / n); const inst = base.createInstance('rd'); inst.position.set(p.x, p.y + 0.05, p.z); this.dots.push(inst as unknown as Mesh); }
    }
    this.dots.push(base);
  }
  update(dt: number) {
    if (!this.dots.length) return; this.t += dt;
    const fade = Math.min(1, (this.life - this.t) / 1.5); this.mat.alpha = Math.max(0, fade) * (0.6 + 0.3 * Math.sin(this.t * 6));
    if (this.t > this.life) this.clear();
  }
  clear() { for (const d of this.dots) d.dispose(); this.dots = []; }
  dispose() { this.clear(); this.mat.dispose(); }
}

/** The evidence item: a glowing bracelet (or, with `model`, an empty spinner the chapter puts the real evidence model
 *  into) that spins and pulses above a halo. */
export class Pickup {
  readonly root: TransformNode; readonly spinner: TransformNode; private t = 0; private light: PointLight;
  constructor(scene: Scene, pos: Vector3, color = '#f472b6', model = false) {
    this.root = new TransformNode('pickup', scene); this.root.position.copyFrom(pos);
    this.spinner = new TransformNode('pickupSpin', scene); this.spinner.parent = this.root; this.spinner.position.y = 0.9;
    const parts: Mesh[] = [];
    if (!model) {
      const band = MeshBuilder.CreateTorus('bracelet', { diameter: 0.34, thickness: 0.06, tessellation: 40 }, scene); band.material = glow(scene, 'braceletMat', color); band.parent = this.spinner; band.rotation.x = 1.1;
      const gem = MeshBuilder.CreateSphere('braceletGem', { diameter: 0.1 }, scene); gem.material = glow(scene, 'braceletGemMat', '#67e8f9'); gem.parent = band; gem.position.set(0.17, 0, 0); parts.push(band, gem);
    }
    const halo = MeshBuilder.CreateDisc('braceletHalo', { radius: 0.8, tessellation: 32 }, scene); halo.material = glow(scene, 'haloMat', color, 0.25); halo.rotation.x = Math.PI / 2; halo.position.y = 0.03; halo.parent = this.root; parts.push(halo);
    this.light = new PointLight('pickupLight', new Vector3(0, 1, 0), scene); this.light.parent = this.root; this.light.diffuse = Color3.FromHexString(color); this.light.intensity = 4; this.light.range = 5;
    for (const m of parts) m.isPickable = false;
  }
  update(dt: number) { this.t += dt; this.spinner.rotation.y += dt * 1.6; this.spinner.position.y = 0.9 + Math.sin(this.t * 2.2) * 0.08; this.light.intensity = 3 + Math.sin(this.t * 4); }
  dispose() { this.root.dispose(false, true); }
}

/** Small cyan ground marker for scan points; turns grey when checked. */
export class ScanPoint {
  readonly root: Mesh; done = false; private mat: StandardMaterial; private t = Math.random() * 6;
  constructor(scene: Scene, pos: Vector3) {
    this.mat = glow(scene, 'scanMat', '#22d3ee', 0.85);
    this.root = MeshBuilder.CreateTorus('scanPoint', { diameter: 1.2, thickness: 0.05, tessellation: 40 }, scene);
    this.root.material = this.mat; this.root.position.set(pos.x, pos.y + 0.05, pos.z); this.root.isPickable = false;
  }
  check() { this.done = true; this.mat.emissiveColor = Color3.FromHexString('#475569'); }
  update(dt: number) { this.t += dt; if (!this.done) this.root.scaling.setAll(1 + Math.sin(this.t * 4) * 0.12); }
  dispose() { this.root.dispose(); }
}

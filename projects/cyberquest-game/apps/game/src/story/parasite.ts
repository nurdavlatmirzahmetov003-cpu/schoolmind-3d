// M7 tower destruction: MASK's parasite module clamped around the spire of a captured signal tower (red ring clamp,
// spikes, a pulsing core, cables down to three supports on the plaza). When the supports are shot down the module
// breaks loose: it tilts, falls along the tower with sparks, smashes on the plaza in a burst of debris and dust, and
// the camera shakes. The same collapse drives a whole tower in later chapters (ch7 «Көз мұнарасы»).
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { glowMat } from './enemies';
import { sparks } from './fx';

const metal = (scene: Scene, name: string, hex: string, rough = 0.35) => { const m = new PBRMaterial(name, scene); m.albedoColor = Color3.FromHexString(hex); m.metallic = 0.9; m.roughness = rough; return m; };

export class Parasite {
  readonly root: TransformNode; private core: Mesh; private light: PointLight; private t = 0; private debris: { m: Mesh; v: Vector3; w: Vector3; life: number }[] = [];
  /** where the support cables attach */
  readonly anchor: Vector3;
  fallen = false;
  constructor(private scene: Scene, at: Vector3, private ground: number, radius = 3.2) {
    this.root = new TransformNode('maskParasite', scene); this.root.position.copyFrom(at);
    const dark = metal(scene, 'parasiteDark', '#16181f', 0.3), plate = metal(scene, 'parasitePlate', '#2b2f3a', 0.45), red = glowMat(scene, 'parasiteRed', '#ff1a3c');
    const clamp = MeshBuilder.CreateTorus('parasiteClamp', { diameter: radius * 2, thickness: 0.9, tessellation: 48 }, scene); clamp.material = dark; clamp.parent = this.root;
    const band = MeshBuilder.CreateTorus('parasiteBand', { diameter: radius * 2 + 0.05, thickness: 0.18, tessellation: 64 }, scene); band.material = red; band.parent = this.root; band.position.y = 0.32;
    const lower = MeshBuilder.CreateTorus('parasiteLower', { diameter: radius * 1.7, thickness: 0.5, tessellation: 40 }, scene); lower.material = plate; lower.parent = this.root; lower.position.y = -0.9;
    // armoured plates and spikes all around the clamp
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const p = MeshBuilder.CreateBox('parasitePlateBox', { width: 1.0, height: 1.6, depth: 0.35 }, scene); p.material = plate; p.parent = this.root;
      p.position.set(c * (radius + 0.35), -0.3, s * (radius + 0.35)); p.rotation.y = -a + Math.PI / 2;
      if (i % 2 === 0) {
        const sp = MeshBuilder.CreateCylinder('parasiteSpike', { diameterTop: 0, diameterBottom: 0.45, height: 2.4, tessellation: 8 }, scene); sp.material = dark; sp.parent = this.root;
        sp.position.set(c * (radius + 0.9), 0.9, s * (radius + 0.9)); sp.rotation.set(0, 0, 0); sp.rotation.z = -c * 0.7; sp.rotation.x = s * 0.7;
        const tip = MeshBuilder.CreateSphere('parasiteTip', { diameter: 0.22, segments: 8 }, scene); tip.material = red; tip.parent = sp; tip.position.y = 1.15;
      }
    }
    this.core = MeshBuilder.CreateSphere('parasiteCore', { diameter: 1.4, segments: 24 }, scene); this.core.material = glowMat(scene, 'parasiteCore', '#ff2d55'); this.core.parent = this.root; this.core.position.set(radius + 1.1, -0.6, 0);
    const pod = MeshBuilder.CreateCylinder('parasitePod', { diameter: 1.2, height: 1.1, tessellation: 12 }, scene); pod.material = dark; pod.parent = this.root; pod.position.set(radius + 0.55, -0.6, 0);
    pod.visibility = 1; this.core.scaling.setAll(0.9);
    for (const m of this.root.getChildMeshes(false)) m.isPickable = false;
    this.light = new PointLight('parasiteLight', Vector3.Zero(), scene); this.light.parent = this.root; this.light.position.copyFrom(this.core.position); this.light.diffuse = Color3.FromHexString('#ff2d55'); this.light.intensity = 40; this.light.range = 18;
    this.anchor = at.add(new Vector3(radius + 1.1, -1.4, 0));
  }

  update(dt: number) {
    this.t += dt;
    if (!this.fallen) { const k = 0.85 + Math.sin(this.t * 4) * 0.15; this.core.scaling.setAll(k); this.light.intensity = 30 + Math.sin(this.t * 4) * 12; }
    for (const d of this.debris) {
      d.life -= dt; d.v.y -= 14 * dt; d.m.position.addInPlace(d.v.scale(dt)); d.m.rotation.addInPlace(d.w.scale(dt));
      if (d.m.position.y < this.ground + 0.15) { d.m.position.y = this.ground + 0.15; d.v.scaleInPlace(0.35); d.v.y = Math.abs(d.v.y) * 0.4; d.w.scaleInPlace(0.5); }
      if (d.life < 1) d.m.visibility = Math.max(0, d.life);
      if (d.life <= 0) d.m.dispose();
    }
    this.debris = this.debris.filter(d => d.life > 0);
  }

  /** break loose, fall and smash on the plaza; `shake(power)` kicks the camera */
  async collapse(shake: (p: number) => void) {
    if (this.fallen) return; this.fallen = true;
    const scene = this.scene, r = this.root;
    sparks(scene, this.anchor, '#ff2d55', 120, 8); sparks(scene, r.position, '#ffb347', 90, 7); shake(0.4);
    // shudder, then fall: gravity, a slow tumble, sparks trailing along the tower
    for (let i = 0; i < 24; i++) { r.position.x += (Math.random() - 0.5) * 0.08; r.position.z += (Math.random() - 0.5) * 0.08; await frame(scene); }
    let vy = 0; const spin = new Vector3(0.6, 0.15, 0.45);
    while (r.position.y > this.ground + 1.2) {
      const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000 || 1 / 60);
      vy -= 13 * dt; r.position.y += vy * dt; r.position.x += dt * 1.2; r.rotation.addInPlace(spin.scale(dt));
      if (Math.random() < 0.5) sparks(scene, r.position.add(new Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), '#ff7a3c', 12, 3);
      this.update(dt); await frame(scene);
    }
    // impact: a burst of debris and dust, the light dies
    const at = r.position.clone(); at.y = this.ground + 0.5;
    sparks(scene, at, '#ffb347', 260, 14); sparks(scene, at, '#ff2d55', 160, 10); sparks(scene, at, '#9ca3af', 220, 6); sparks(scene, at, '#ffffff', 60, 9); shake(1);
    const mats = [metal(scene, 'debrisA', '#1d2029'), metal(scene, 'debrisB', '#363b47', 0.5), glowMat(scene, 'debrisGlow', '#ff2d55')];
    for (let i = 0; i < 26; i++) {
      const m = MeshBuilder.CreateBox('debris', { width: 0.2 + Math.random() * 0.7, height: 0.1 + Math.random() * 0.3, depth: 0.2 + Math.random() * 0.6 }, scene);
      m.material = mats[i % 9 === 0 ? 2 : i % 2]; m.position.copyFrom(at); m.isPickable = false;
      const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 7;
      this.debris.push({ m, v: new Vector3(Math.cos(a) * sp, 4 + Math.random() * 7, Math.sin(a) * sp), w: new Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), life: 5 + Math.random() * 3 });
    }
    r.rotation.set(1.35, r.rotation.y, 0.25); r.position.y = this.ground + 0.9;
    this.core.material = glowMat(scene, 'parasiteDead', '#3a1018'); this.light.dispose();
    for (let i = 0; i < 90; i++) { this.update(1 / 60); await frame(scene); }
  }

  dispose() { for (const d of this.debris) d.m.dispose(); this.debris = []; this.light.dispose(); this.root.dispose(false, true); }
}

const frame = (scene: Scene) => new Promise<void>(res => { const o = scene.onAfterRenderObservable.addOnce(() => res()); void o; setTimeout(res, 50); });

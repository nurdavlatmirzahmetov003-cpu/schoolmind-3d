// Movement test arena (milestone M1): stairs, ramps, jump platforms, a crouch tunnel, pushable crates, a moving lift.
// Everything visible has a matching static/dynamic Havok body.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PhysicsAggregate } from '@babylonjs/core/Physics/v2/physicsAggregate';
import { PhysicsShapeType, PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';

export interface Arena { spawn: Vector3; update(t: number): void; }

export function buildArena(scene: Scene, shadows: ShadowGenerator): Arena {
  const mat = (name: string, color: string, emissive = 0, rough = 0.6, metal = 0.2) => {
    const m = new PBRMaterial(name, scene); const c = Color3.FromHexString(color);
    m.albedoColor = c; m.roughness = rough; m.metallic = metal; if (emissive) m.emissiveColor = c.scale(emissive); return m;
  };
  const concrete = mat('concrete', '#232a44', 0, 0.75, 0.05), steel = mat('steel', '#3a4670', 0, 0.35, 0.8);
  const cyan = mat('neonCyan', '#35e0ff', 0.9), magenta = mat('neonMagenta', '#ff4fd8', 0.9), violet = mat('neonViolet', '#9b6bff', 0.8), amber = mat('amber', '#ffb347', 0.8);
  const crateMat = mat('crate', '#5b6aa8', 0, 0.5, 0.3);

  const solid = (m: Mesh, mass = 0) => { m.receiveShadows = true; shadows.addShadowCaster(m); return new PhysicsAggregate(m, PhysicsShapeType.BOX, { mass, friction: 0.7, restitution: 0.05 }, scene); };
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, material = concrete, mass = 0, rotX = 0, rotY = 0) => {
    const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z); m.rotation.set(rotX, rotY, 0); m.material = material; solid(m, mass); return m;
  };
  const strip = (w: number, d: number, x: number, y: number, z: number, material: PBRMaterial) => {
    const m = MeshBuilder.CreateBox('strip', { width: w, height: 0.03, depth: d }, scene); m.position.set(x, y, z); m.material = material; return m;
  };

  // ---- floor with a neon grid ----
  const floor = MeshBuilder.CreateBox('floor', { width: 120, height: 1, depth: 120 }, scene);
  floor.position.y = -0.5;
  const tex = new DynamicTexture('floorGrid', { width: 1024, height: 1024 }, scene, true);
  const g = tex.getContext() as CanvasRenderingContext2D;
  g.fillStyle = '#070a16'; g.fillRect(0, 0, 1024, 1024);
  g.strokeStyle = '#1d2c66'; g.lineWidth = 3;
  for (let i = 0; i <= 1024; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
  g.strokeStyle = '#3f8bff'; g.lineWidth = 8; g.strokeRect(3, 3, 1018, 1018);
  tex.update(); tex.wrapU = tex.wrapV = 1; tex.uScale = tex.vScale = 15; // 1 = WRAP: tile the grid
  const floorMat = new PBRMaterial('floorMat', scene);
  floorMat.albedoTexture = tex; floorMat.roughness = 0.55; floorMat.metallic = 0.1;
  floorMat.emissiveTexture = tex; floorMat.emissiveColor = new Color3(0.9, 1.0, 1.5); // only the grid lines glow
  floor.material = floorMat; floor.receiveShadows = true;
  new PhysicsAggregate(floor, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene);

  // perimeter walls
  for (const [x, z, w, d] of [[0, 60, 120, 1], [0, -60, 120, 1], [60, 0, 1, 120], [-60, 0, 1, 120]] as const) box('wall', w, 6, d, x, 3, z, steel);

  // ---- stairs (12 steps, 0.18 m rise) up to a deck ----
  for (let i = 0; i < 12; i++) { box('step', 3.2, 0.18, 0.32, -10, 0.09 + i * 0.18, 6 + i * 0.32); if (i % 3 === 0) strip(3.2, 0.04, -10, 0.185 + i * 0.18, 5.86 + i * 0.32, cyan); }
  box('deck', 6, 0.3, 6, -10, 2.01, 12.8, steel);
  box('deckRail', 6, 1, 0.1, -10, 2.66, 15.75, violet);

  // ---- ramps: gentle (15°), steep but walkable (35°), too steep (55°) ----
  const ramp = (x: number, deg: number, material: PBRMaterial) => {
    const len = 7, a = deg * Math.PI / 180;
    box('ramp' + deg, 3, 0.2, len, x, Math.sin(a) * len / 2 - 0.05, 8 + Math.cos(a) * len / 2, concrete, 0, -a);
    strip(3, 0.3, x, 0.02, 7.6, material);
  };
  ramp(-2, 15, cyan); ramp(2.5, 35, amber); ramp(7, 55, magenta);

  // ---- jump platforms of rising height, then a gap run ----
  [[0.5, 14, -4], [1.0, 17.5, -4], [1.5, 21, -4], [2.0, 24.5, -4], [2.0, 29.5, -4], [2.0, 35, -4]].forEach(([h, x, z], i) => {
    box('plat' + i, 2.6, h, 2.6, x, h / 2, z, steel); strip(2.6, 2.6, x, h + 0.015, z, i % 2 ? magenta : cyan).scaling.set(1, 1, 1);
  });

  // ---- low obstacles for step-up / vault feel ----
  box('curb', 4, 0.3, 0.6, 0, 0.15, -8); box('ledge', 4, 0.55, 0.6, 5, 0.275, -8); box('wallLow', 4, 1.0, 0.4, 10, 0.5, -8, steel);

  // ---- crouch tunnel (1.35 m clearance) ----
  box('tunnelL', 0.4, 2.4, 6, -16.2, 1.2, -6, steel); box('tunnelR', 0.4, 2.4, 6, -13.8, 1.2, -6, steel);
  box('tunnelTop', 2.8, 1.05, 6, -15, 1.875, -6, steel); strip(2, 0.25, -15, 0.02, -2.7, amber); strip(2, 0.25, -15, 0.02, -9.3, amber);

  // ---- slide lane: low beam to slide under ----
  box('beamPostL', 0.3, 1.2, 0.3, 18.6, 0.6, 8, steel); box('beamPostR', 0.3, 1.2, 0.3, 23.4, 0.6, 8, steel);
  box('beam', 5.1, 0.35, 0.35, 21, 1.22, 8, magenta);

  // ---- pushable crates ----
  for (let i = 0; i < 5; i++) box('crate' + i, 0.8, 0.8, 0.8, -4 + (i % 3) * 0.9, 0.4 + Math.floor(i / 3) * 0.85, -14, crateMat, 25);

  // ---- pillars for camera collision tests ----
  for (let i = 0; i < 4; i++) { const p = MeshBuilder.CreateCylinder('pillar' + i, { diameter: 1.1, height: 6 }, scene); p.position.set(-20 + i * 3.5, 3, 20); p.material = steel; p.receiveShadows = true; shadows.addShadowCaster(p); new PhysicsAggregate(p, PhysicsShapeType.CYLINDER, { mass: 0 }, scene); }

  // ---- moving lift (animated body) ----
  const lift = MeshBuilder.CreateBox('lift', { width: 3, height: 0.3, depth: 3 }, scene);
  lift.position.set(14, 0.15, 14); lift.material = violet; lift.receiveShadows = true; shadows.addShadowCaster(lift);
  const liftBody = new PhysicsAggregate(lift, PhysicsShapeType.BOX, { mass: 0, friction: 0.9 }, scene);
  liftBody.body.setMotionType(PhysicsMotionType.ANIMATED); liftBody.body.disablePreStep = false;
  box('liftTop', 4, 0.3, 4, 14, 3.35, 19, steel);

  return {
    spawn: new Vector3(0, 0.05, 0),
    update(t: number) { lift.position.y = 0.15 + (Math.sin(t * 0.6) * 0.5 + 0.5) * 3.2; },
  };
}

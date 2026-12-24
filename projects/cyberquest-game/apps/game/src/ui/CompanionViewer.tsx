// 360° 3D companion viewer for the shop and the companion panel (M5): its own small Babylon engine and scene, the
// real companion model with all its moods and clips, drag to turn all the way round, wheel/pinch to zoom, slow
// auto-turn when idle. Toys and food appear as little 3D props when the player plays with or feeds the companion.
import { useEffect, useRef } from 'react';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import '@babylonjs/core/Behaviors/Cameras/autoRotationBehavior';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { Companion, type CompanionId, type Mood } from '../actors/companion';

export interface ViewerApi { mood(m: Mood): void; act(a: 'play' | 'eat' | 'special' | 'sit' | 'sleep' | 'happy'): Promise<void>; toy(id: string): Promise<void>; food(id: string): Promise<void> }

const FRAME: Record<CompanionId, { home: [number, number, number]; target: number; radius: number }> = {
  ayu: { home: [0, 0.3, 0], target: 0.68, radius: 2.0 },
  barys: { home: [0, 0.02, 0], target: 0.58, radius: 3.4 },
  kyran: { home: [0, 0.55, 0], target: 0.8, radius: 2.3 },
  tulki: { home: [0, 0.02, 0], target: 0.45, radius: 2.2 },
};

export function CompanionViewer({ id, className = '', api, skin }: { id: CompanionId; className?: string; api?: (a: ViewerApi | null) => void; skin?: { tint: string; glow: string } }) {
  const ref = useRef<HTMLCanvasElement>(null); const comp = useRef<Companion | null>(null);
  useEffect(() => { if (skin) comp.current?.setSkin(skin.tint, skin.glow); }, [skin?.tint, skin?.glow]);
  useEffect(() => {
    const canvas = ref.current!; let alive = true;
    const engine = new Engine(canvas, true, { stencil: true, alpha: true }, true);
    engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 0);
    const f = FRAME[id];
    const cam = new ArcRotateCamera('viewerCam', Math.PI / 2 + 0.6, 1.25, f.radius, new Vector3(0, f.target, 0), scene);
    cam.lowerRadiusLimit = f.radius * 0.45; cam.upperRadiusLimit = f.radius * 1.8; cam.wheelDeltaPercentage = 0.01; cam.pinchDeltaPercentage = 0.01;
    cam.lowerBetaLimit = 0.1; cam.upperBetaLimit = 1.75; cam.minZ = 0.02; cam.panningSensibility = 0; cam.fov = 0.52;
    cam.attachControl(canvas, true); cam.useAutoRotationBehavior = true;
    if (cam.autoRotationBehavior) { cam.autoRotationBehavior.idleRotationSpeed = 0.25; cam.autoRotationBehavior.idleRotationWaitTime = 2500; }
    scene.environmentTexture = new HDRCubeTexture('env/studio_small_09_1k.hdr', scene, 256, false, true, false, true); scene.environmentIntensity = 0.9;
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.15;
    const hemi = new HemisphericLight('h', new Vector3(0.2, 1, 0.3), scene); hemi.intensity = 0.55; hemi.groundColor = new Color3(0.2, 0.15, 0.3);
    const key = new DirectionalLight('k', new Vector3(-0.5, -1, -0.6), scene); key.intensity = 2.2;
    // pedestal with neon rings
    const ped = MeshBuilder.CreateCylinder('ped', { diameter: Math.max(0.9, f.radius * 0.62), height: 0.06, tessellation: 64 }, scene); ped.position.y = -0.03;
    const pm = new PBRMaterial('ped', scene); pm.albedoColor = Color3.FromHexString('#0b1024'); pm.metallic = 0.4; pm.roughness = 0.55; pm.environmentIntensity = 0.35; ped.material = pm;
    const ring = MeshBuilder.CreateTorus('ring', { diameter: Math.max(0.9, f.radius * 0.62) + 0.01, thickness: 0.02, tessellation: 96 }, scene);
    const rm = new StandardMaterial('ring', scene); rm.emissiveColor = Color3.FromHexString('#22d3ee'); rm.disableLighting = true; ring.material = rm;
    const c = new Companion(scene, id); c.setHome(new Vector3(...f.home)); comp.current = c; if (skin) c.setSkin(skin.tint, skin.glow);
    let t = 0, prop: Mesh | null = null, propUpdate: ((t: number) => void) | null = null;
    const clearProp = () => { prop?.dispose(false, true); prop = null; propUpdate = null; };
    const glow = (hex: string) => { const m = new StandardMaterial('p' + hex, scene); m.emissiveColor = Color3.FromHexString(hex); m.diffuseColor = Color3.FromHexString(hex).scale(0.4); return m; };
    // front of the companion (it faces +Z in the model)
    const front = (d: number, y = 0.05) => new Vector3(f.home[0], y, f.home[2] + d);
    // the simple shape is the stand-in while the real item model (the same one as in the shop/backpack) loads, then it is hidden
    const dress = (p: Mesh, item: string) => {
      LoadAssetContainerAsync(`models-opt/item-${item}.glb`, scene).then(ct => {
        if (!alive || prop !== p) { ct.dispose(); return; }
        ct.addAllToScene(); const r = ct.meshes[0]; r.computeWorldMatrix(true);
        const { min, max } = r.getHierarchyBoundingVectors(true);
        r.position.set(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2); r.parent = p;
        p.isVisible = false; p.rotation.x = p.rotation.z = 0;
      }).catch(() => { /* keep the stand-in */ });
    };
    const toyProp = (toy: string) => {
      clearProp(); const near = id === 'barys' ? 0.9 : 0.55;
      if (toy === 'toy_ball') { prop = MeshBuilder.CreateSphere('ball', { diameter: 0.14 }, scene); prop.material = glow('#f472b6'); propUpdate = k => { prop!.position.set(Math.sin(k * 3) * 0.35, 0.07 + Math.abs(Math.sin(k * 6)) * 0.35, f.home[2] + near); }; }
      else if (toy === 'toy_yarn') { prop = MeshBuilder.CreateTorusKnot('yarn', { radius: 0.05, tube: 0.014, radialSegments: 64 }, scene); prop.material = glow('#a78bfa'); propUpdate = k => { prop!.position.copyFrom(front(near, 0.06)); prop!.position.x = Math.sin(k * 2) * 0.3; prop!.rotation.z = k * 6; }; }
      else if (toy === 'toy_laser') { prop = MeshBuilder.CreateDisc('laser', { radius: 0.03, tessellation: 24 }, scene); prop.rotation.x = Math.PI / 2; prop.material = glow('#ff2d55'); propUpdate = k => { prop!.position.set(Math.sin(k * 4.1) * 0.5, 0.012, f.home[2] + near + Math.cos(k * 2.7) * 0.25); }; }
      else if (toy === 'toy_disc') { prop = MeshBuilder.CreateCylinder('disc', { diameter: 0.22, height: 0.02, tessellation: 40 }, scene); prop.material = glow('#22d3ee'); propUpdate = k => { const a = k * 2.2; prop!.position.set(Math.cos(a) * 0.8, 0.5 + Math.sin(k * 3) * 0.15, Math.sin(a) * 0.8); prop!.rotation.y = k * 14; }; }
      else { prop = MeshBuilder.CreateCapsule('mouse', { radius: 0.03, height: 0.11 }, scene); prop.rotation.x = Math.PI / 2; const m = glow('#67e8f9'); m.alpha = 0.7; prop.material = m; propUpdate = k => { const a = k * 2.5; prop!.position.set(Math.cos(a) * 0.6, 0.035, f.home[2] + Math.sin(a) * 0.6); prop!.rotation.y = -a; }; }
      if (toy !== 'toy_laser') dress(prop, toy);
    };
    const foodProp = (food: string) => {
      clearProp(); const near = id === 'barys' ? 0.62 : id === 'tulki' ? 0.42 : 0.3;
      const y = c.flying ? f.home[1] - 0.05 : 0.04;
      if (food === 'snack_cookie') { prop = MeshBuilder.CreateCylinder('cookie', { diameter: 0.1, height: 0.02, tessellation: 24 }, scene); const m = new StandardMaterial('cookie', scene); m.diffuseColor = Color3.FromHexString('#c08a4a'); prop.material = m; }
      else if (food === 'snack_berry') { prop = MeshBuilder.CreateSphere('berry', { diameter: 0.07 }, scene); prop.material = glow('#e11d48'); }
      else if (food === 'snack_fish') { prop = MeshBuilder.CreateCapsule('fish', { radius: 0.03, height: 0.16 }, scene); prop.rotation.z = Math.PI / 2; prop.material = glow('#38bdf8'); }
      else { prop = MeshBuilder.CreateBox('battery', { width: 0.05, height: 0.1, depth: 0.05 }, scene); prop.material = glow('#fbbf24'); }
      dress(prop, food); prop.position.copyFrom(front(near, y)); const t0 = t;
      propUpdate = k => { const e = k - t0; prop!.scaling.setAll(Math.max(0.001, 1 - Math.max(0, e - 0.6) / 1.2)); prop!.rotation.y = e * 2; };
    };
    const api_: ViewerApi = {
      mood: m => { clearProp(); c.setMood(m, 6); },
      act: a => c.act(a),
      toy: async toyId => { toyProp(toyId); cam.autoRotationBehavior && (cam.autoRotationBehavior.idleRotationWaitTime = 6000); await c.act(id === 'kyran' ? 'play' : 'play'); setTimeout(() => alive && clearProp(), 1500); },
      food: async foodId => { foodProp(foodId); await c.act('eat'); clearProp(); c.setMood('happy', 3); },
    };
    void c.ready.then(() => { if (alive) api?.(api_); });
    if (import.meta.env.DEV) (window as any).__viewer = { engine, scene, companion: c, camera: cam, api: api_ };
    scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(engine.getDeltaTime() / 1000, 0.1); t += dt;
      c.update(dt); propUpdate?.(t); ring.rotation.y += dt * 0.4;
      // the companion keeps facing the toy while playing
      if (prop) c.root.rotation.y = Math.atan2(prop.position.x - c.root.position.x, prop.position.z - c.root.position.z);
    });
    engine.runRenderLoop(() => scene.render());
    const ro = new ResizeObserver(() => engine.resize()); ro.observe(canvas);
    return () => { alive = false; api?.(null); ro.disconnect(); engine.stopRenderLoop(); scene.dispose(); engine.dispose(); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className={`block h-full w-full touch-none outline-none ${className}`} aria-label="3D көрініс: айналдыру үшін сүйреңіз" />;
}

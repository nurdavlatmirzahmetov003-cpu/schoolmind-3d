// Generic 360° viewer for weapons, armour and items (M5): its own small Babylon engine, the optimized GLB on a neon
// pedestal, auto-framed from the model's bounds, drag to turn, wheel/pinch to zoom, slow auto-turn when idle.
// Weapon skins recolour the "WPN_Glow" (energy cells, coils) and "WPN_Accent" (slide, covers) materials live.
import { useEffect, useRef } from 'react';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/core/Behaviors/Cameras/autoRotationBehavior';
import '@babylonjs/loaders/glTF';
import { applyModelFixes } from '../actors/modelFixes';
import { Cloth } from '../actors/cloth';
import { FACING, frontAlpha } from './modelFacing';

export interface ModelSkin { glow: string; accent?: string }

/** `onReady` (animated models, e.g. heroes): play one of the model's clips; it falls back to its looping idle */
export interface ViewerClips { play(name: string): void; clips: string[] }
export function ModelViewer({ model, skin, className = '', lift = 0, onReady, front = false }: { model: string; skin?: ModelSkin; className?: string; lift?: number; onReady?: (api: ViewerClips) => void; front?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null); const mats = useRef<PBRMaterial[]>([]);
  const paint = (s?: ModelSkin) => {
    for (const m of mats.current) {
      if (m.name.startsWith('WPN_Glow')) { const c = Color3.FromHexString(s?.glow ?? '#22d3ee'); m.emissiveColor = c; m.albedoColor = c.scale(0.5); }
      else if (m.name.startsWith('WPN_Accent') && s?.accent) m.albedoColor = Color3.FromHexString(s.accent).toLinearSpace();
    }
  };
  useEffect(() => paint(skin), [skin?.glow, skin?.accent]);
  useEffect(() => {
    const canvas = ref.current!; let alive = true, refit: (() => void) | null = null;
    const engine = new Engine(canvas, true, { stencil: true, alpha: true }, true);
    engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, 2));
    const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 0);
    // models face +Z: start from a three-quarter side view (weapons read best side-on, armour from the front-left)
    const cam = new ArcRotateCamera('mvCam', front ? -Math.PI / 2 + 0.35 : model.startsWith('wpn-') ? Math.PI - 0.45 : -Math.PI / 2 - 0.55, front && !(model in FACING) ? 1.42 : 1.22, 1, Vector3.Zero(), scene); // `front`: characters face the viewer
    cam.wheelDeltaPercentage = 0.01; cam.pinchDeltaPercentage = 0.01; cam.lowerBetaLimit = 0.05; cam.upperBetaLimit = Math.PI - 0.05; cam.minZ = 0.01; cam.panningSensibility = 0; cam.fov = 0.5;
    cam.attachControl(canvas, true); cam.useAutoRotationBehavior = true;
    if (cam.autoRotationBehavior) { cam.autoRotationBehavior.idleRotationSpeed = 0.35; cam.autoRotationBehavior.idleRotationWaitTime = 2000; }
    scene.environmentTexture = new HDRCubeTexture('env/studio_small_09_1k.hdr', scene, 256, false, true, false, true); scene.environmentIntensity = 1.0;
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.2;
    const hemi = new HemisphericLight('h', new Vector3(0.2, 1, 0.3), scene); hemi.intensity = 0.5; hemi.groundColor = new Color3(0.2, 0.15, 0.3);
    const key = new DirectionalLight('k', new Vector3(-0.5, -1, -0.6), scene); key.intensity = 2.4;
    LoadAssetContainerAsync(`models-opt/${model}.glb`, scene).then(ct => {
      if (!alive) { ct.dispose(); return; }
      ct.addAllToScene(); mats.current = ct.materials as PBRMaterial[]; paint(skin); applyModelFixes(model, ct.transformNodes); Cloth.attach(scene, ct.transformNodes); // coats and cloaks hang as in the game, not stuck out in the bind pose
      // animated models stand in their idle loop; one-shot clips (wave, dance…) return to it
      const groups = ct.animationGroups; for (const g of groups) g.stop();
      const idle = groups.find(g => g.name === 'idle') ?? (groups.length && !groups.some(g => g.name === 'walk') ? groups[0] : undefined); // robots: their own first clip
      if (idle) idle.start(true);
      // owner: «models open showing their back» — face the camera at the model's real front: for skeletons the feet
      // say where it looks (ankle → toe), robots and vehicles use the table; then frame from that side
      // measured on the first animated frame: retargeted idles turn the hips, so the bind pose can look another way
      if (front) scene.onAfterAnimationsObservable.addOnce(() => {
        const upd = (n: import('@babylonjs/core/node').Node) => { (n as TransformNode).computeWorldMatrix?.(true); n.getChildren().forEach(upd); };
        upd(ct.meshes[0]); // parents first: the bone positions below must be final
        const yaw = frontAlpha(model, ct.transformNodes);
        if (yaw !== null) cam.alpha = yaw + 0.3; // a touch of three-quarter so the face reads as 3D
      });
      onReady?.({ clips: groups.map(g => g.name), play: name => {
        const g = groups.find(x => x.name === name); if (!g || !idle) return;
        for (const x of groups) if (x !== g) x.stop();
        g.start(false); g.onAnimationGroupEndObservable.addOnce(() => { if (!g.isPlaying) idle.start(true); });
      } });
      const root = ct.meshes[0]; for (const m of ct.meshes) { m.computeWorldMatrix(true); if (m.skeleton) m.alwaysSelectAsActiveMesh = true; } // skinned bounds are the bind pose: never cull
      const { min, max } = root.getHierarchyBoundingVectors(true); const size = max.subtract(min), ctr = min.add(max).scale(0.5);
      const L = Math.max(size.x, size.y, size.z);
      // sit the model on the pedestal (raised a little for long guns so they float like on a display stand)
      const floor = 0.02 + lift * L; root.position.addInPlace(new Vector3(-ctr.x, floor - min.y, -ctr.z));
      // owner B7: «қару тік тұрып, кадрдан шығып кетеді» — weapons are modelled along X or Z: look at the gun from its
      // side (perpendicular to the long axis, a touch of three-quarter), and fit the frame by width as well as height
      if (model.startsWith('wpn-')) cam.alpha = size.x >= size.z ? -Math.PI / 2 + 0.3 : 0.3;
      cam.target.set(0, floor + size.y / 2, 0);
      const fit = () => {
        const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight()), tv = Math.tan(cam.fov / 2), th = tv * Math.min(aspect, 2.2);
        cam.radius = Math.max(L * (model.startsWith('wpn-') ? 0.95 : 1.75) + 0.05, size.y * 1.35 / (2 * tv), Math.max(size.x, size.z) * 1.25 / (2 * th)) * (model.startsWith('wpn-') ? 1.18 : 1);
        cam.lowerRadiusLimit = L * 0.6; cam.upperRadiusLimit = Math.max(L * 3.2, cam.radius * 1.5);
      };
      fit(); refit = fit;
      const d = Math.max(0.35, Math.hypot(size.x, size.z) * 1.05);
      const ped = MeshBuilder.CreateCylinder('ped', { diameter: d, height: 0.02, tessellation: 64 }, scene); ped.position.y = 0.01;
      const pm = new StandardMaterial('ped', scene); pm.diffuseColor = Color3.FromHexString('#0b1024'); pm.specularColor = new Color3(0.2, 0.25, 0.4); ped.material = pm;
      const ring = MeshBuilder.CreateTorus('ring', { diameter: d + 0.004, thickness: Math.max(0.006, d * 0.02), tessellation: 96 }, scene); ring.position.y = 0.02;
      const rm = new StandardMaterial('ring', scene); rm.emissiveColor = Color3.FromHexString(skin?.glow ?? '#22d3ee'); rm.disableLighting = true; ring.material = rm;
    }).catch(e => console.warn('ModelViewer', model, e));
    engine.runRenderLoop(() => scene.render());
    const ro = new ResizeObserver(() => { engine.resize(); refit?.(); }); ro.observe(canvas);
    (window as unknown as { __mviewer?: unknown }).__mviewer = { scene, cam };
    // B1: switching models quickly disposed the engine while Babylon was still compiling a shader (the BRDF / post
    // process effect), whose callback then threw «reading 'program'» into the error counter: stop drawing at once,
    // free the GPU only when the pending effects have settled
    return () => {
      alive = false; ro.disconnect(); mats.current = []; engine.stopRenderLoop();
      let done = false; const kill = () => { if (!done) { done = true; engine.dispose(); } };
      scene.executeWhenReady(kill); setTimeout(kill, 4000);
    };
  }, [model]);
  return <canvas ref={ref} className={`h-full w-full touch-none outline-none ${className}`} aria-label="3D модель: сүйреп айналдыр" />;
}

/** full-screen 3D preview (any item, weapon or evidence): drag to turn 360°, wheel/pinch to zoom, Esc or click outside closes */
export function Viewer3DModal({ model, title, sub, skin, onClose }: { model: string; title: string; sub?: string; skin?: ModelSkin; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopPropagation(); onClose(); } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [onClose]);
  return <div className="pe absolute inset-0 z-50 flex items-center justify-center bg-[#04061ae6] p-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-label={title}>
    <div className="glass cut relative flex h-[min(78vh,640px)] w-[min(92vw,900px)] flex-col">
      <header className="flex items-center gap-3 border-b border-cyan/25 px-5 py-3"><span className="h-6 w-1.5 grad-bg" /><div className="min-w-0 flex-1"><h2 className="grad-text m-0 truncate text-2xl font-extrabold">{title}</h2>{sub && <p className="m-0 truncate text-sm text-muted">{sub}</p>}</div>
        <button className="btn cut-sm pe h-10 w-10" onClick={onClose} aria-label="Жабу">✕</button></header>
      <div className="relative min-h-0 flex-1 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)]">
        <ModelViewer key={model} model={model} skin={skin} />
        <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-sm text-muted">Тінтуірмен сүйреп 360° айналдыр · дөңгелекпен жақындат / алыстат</div>
      </div>
    </div>
  </div>;
}

// Engine boot: one Babylon engine shared by all scenes; helpers to build a lit, right-handed scene
// (image-based lighting, moon light with shadows, post FX) with or without Havok physics.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent'; // registers scene.enablePhysics
import '@babylonjs/core/Physics/v2/physicsEngineComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import '@babylonjs/loaders/glTF';
import HavokPhysics from '@babylonjs/havok';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';

// After every load the glTF loader raises maxSimultaneousLights of EVERY scene material to the scene's light count
// ("enough lights to have all lights together"). With the city's street, garage and car lights that passes WebGL's
// uniform-buffer limit (12 per shader) and any material that recompiles afterwards silently never draws (weapons and
// enemies added mid-fight vanished). Cap the property itself; with light sorting each mesh gets its nearest lights.
export const MAX_LIGHTS = 6;
for (const C of [PBRMaterial, StandardMaterial]) {
  for (let pr = C.prototype as object | null; pr; pr = Object.getPrototypeOf(pr)) {
    const d = Object.getOwnPropertyDescriptor(pr, 'maxSimultaneousLights');
    if (!d?.set || !d.get) continue;
    Object.defineProperty(pr, 'maxSimultaneousLights', { ...d, set(v: number) { d.set!.call(this, Math.min(v, MAX_LIGHTS)); } });
    break;
  }
}
import havokWasmUrl from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';

export interface World { engine: Engine; scene: Scene; shadows: ShadowGenerator; sun: DirectionalLight; pipeline: DefaultRenderingPipeline }

export function createEngine(canvas: HTMLCanvasElement): Engine {
  MeshoptCompression.Configuration = { decoder: { url: new URL('vendor/meshopt_decoder.js', location.href).href } };
  const engine = new Engine(canvas, true, { stencil: true, powerPreference: 'high-performance' }, true);
  addEventListener('resize', () => engine.resize());
  return engine;
}

let havok: Promise<unknown> | null = null;

/** A lit night scene. `physics: true` adds Havok (loaded once and reused). */
export async function createWorld(engine: Engine, opts: { physics: boolean; shadowRange?: number }): Promise<World> {
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true; // glTF conventions: +Y up, characters face +Z
  scene.skipPointerMovePicking = true; // nothing in the 3D view reacts to hovering; saves a ray cast per mouse move
  scene.clearColor = new Color4(0.02, 0.03, 0.08, 1);
  // with many street/garage/car lights, each mesh is lit by its nearest ones (materials have few light slots)
  scene.requireLightSorting = true;
  scene.fogMode = Scene.FOGMODE_EXP2; scene.fogColor = new Color3(0.03, 0.04, 0.11); scene.fogDensity = 0.012;

  if (opts.physics) {
    havok ??= HavokPhysics({ locateFile: () => havokWasmUrl });
    if (!scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, await havok))) throw new Error('Havok physics failed to start');
  }

  const env = new HDRCubeTexture('env/moonless_golf_1k.hdr', scene, 256, false, true, false, true);
  scene.environmentTexture = env; scene.environmentIntensity = 0.4;
  const ip = scene.imageProcessingConfiguration;
  ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.25; ip.contrast = 1.08;

  const fill = new HemisphericLight('fill', new Vector3(0.2, 1, 0.1), scene);
  fill.intensity = 0.35; fill.diffuse = new Color3(0.55, 0.65, 1); fill.groundColor = new Color3(0.25, 0.12, 0.35);
  const sun = new DirectionalLight('moon', new Vector3(-0.45, -1, -0.35), scene);
  sun.intensity = 2.4; sun.diffuse = new Color3(0.8, 0.86, 1);
  const r = opts.shadowRange ?? 18;
  sun.shadowMinZ = 1; sun.shadowMaxZ = 60; sun.autoUpdateExtends = false;
  sun.orthoLeft = -r; sun.orthoRight = r; sun.orthoTop = r; sun.orthoBottom = -r;
  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.0015; shadows.normalBias = 0.02; shadows.darkness = 0.25;

  const pipeline = new DefaultRenderingPipeline('post', true, scene);
  pipeline.bloomEnabled = true; pipeline.bloomThreshold = 0.82; pipeline.bloomWeight = 0.45; pipeline.bloomKernel = 48; pipeline.bloomScale = 0.5;
  pipeline.fxaaEnabled = true;
  return { engine, scene, shadows, sun, pipeline };
}

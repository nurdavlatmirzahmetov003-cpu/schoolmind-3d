// Animation lab (milestone M0): loads the five heroes with their retargeted clips side by side
// so a person can compare every clip on every rig.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/loaders/glTF';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';

const HEROES = [
  { id: 'kai', name: 'KAI' }, { id: 'aiko', name: 'AIKO' }, { id: 'ren', name: 'REN' },
  { id: 'yuna', name: 'YUNA' }, { id: 'mask', name: 'MASK' },
];
const LABELS: Record<string, string> = {
  idle: 'Тұру', walk: 'Жүру', walk_back: 'Артқа', strafe_left: 'Солға', strafe_right: 'Оңға', jog: 'Желу', run: 'Жүгіру', sprint: 'Спринт',
  jump: 'Секіру', fall: 'Құлау', land: 'Қону', walk_happy: 'Қуанышты', walk_sad: 'Мұңды', walk_proud: 'Мақтаншақ',
  walk_tired: 'Шаршаған', walk_angry: 'Ашулы', wave: 'Қол бұлғау', bow: 'Иілу',
};
const MODEL_DIR = new URLSearchParams(location.search).get('dir') || 'models-opt';

MeshoptCompression.Configuration = { decoder: { url: new URL('vendor/meshopt_decoder.js', location.href).href } };

const canvas = document.getElementById('c') as HTMLCanvasElement;
const status = document.getElementById('status')!;
const engine = new Engine(canvas, true, { stencil: true }, true);
const scene = new Scene(engine);
scene.useRightHandedSystem = true; // keep glTF conventions: +Y up, characters face +Z
scene.clearColor = new Color4(0.03, 0.04, 0.09, 1);

const env = new HDRCubeTexture('env/studio_small_09_1k.hdr', scene, 256, false, true, false, true);
scene.environmentTexture = env;
scene.environmentIntensity = 0.9;
scene.imageProcessingConfiguration.toneMappingEnabled = true;
scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
scene.imageProcessingConfiguration.exposure = 1.1;

const camera = new ArcRotateCamera('cam', Math.PI / 2, 1.32, 9, new Vector3(0, 1.0, 0), scene);
camera.lowerRadiusLimit = 2; camera.upperRadiusLimit = 25; camera.wheelDeltaPercentage = 0.02; camera.minZ = 0.05;
camera.attachControl(canvas, true);

const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, -0.6), scene);
sun.position = new Vector3(6, 12, 8); sun.intensity = 2.2;
const shadows = new ShadowGenerator(2048, sun);
shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 24; shadows.darkness = 0.35;

// neon floor with a grid
const floor = MeshBuilder.CreateGround('floor', { width: 30, height: 30 }, scene);
const grid = new DynamicTexture('grid', { width: 1024, height: 1024 }, scene, true);
const g = grid.getContext() as CanvasRenderingContext2D;
g.fillStyle = '#0a1024'; g.fillRect(0, 0, 1024, 1024);
g.strokeStyle = '#2b5cff55'; g.lineWidth = 2;
for (let i = 0; i <= 1024; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
grid.update(); grid.wrapU = grid.wrapV = 1; grid.uScale = grid.vScale = 4; // 1 = WRAP: tile the grid
const floorMat = new PBRMaterial('floorMat', scene);
floorMat.albedoTexture = grid; floorMat.metallic = 0.1; floorMat.roughness = 0.55; floorMat.emissiveTexture = grid; floorMat.emissiveColor = new Color3(0.35, 0.45, 1);
floor.material = floorMat; floor.receiveShadows = true;

const pipeline = new DefaultRenderingPipeline('pp', true, scene, [camera]);
pipeline.bloomEnabled = true; pipeline.bloomThreshold = 0.75; pipeline.bloomWeight = 0.35; pipeline.fxaaEnabled = true;

type Hero = { id: string; name: string; root: TransformNode; groups: Map<string, AnimationGroup>; height: number };
const heroes: Hero[] = [];

async function loadHero(h: { id: string; name: string }, x: number): Promise<Hero> {
  const container = await LoadAssetContainerAsync(`${MODEL_DIR}/${h.id}.glb`, scene);
  container.addAllToScene();
  const holder = new TransformNode(h.id + '_holder', scene);
  const gltfRoot = container.meshes[0];
  gltfRoot.parent = holder;
  for (const g of container.animationGroups) g.stop();
  // measure the skinned height in the bind pose and normalise to ~1.78 m
  const meshes = container.meshes.filter(m => m.getTotalVertices() > 0) as AbstractMesh[];
  for (const m of meshes) { m.refreshBoundingInfo({ applySkeleton: true }); shadows.addShadowCaster(m); m.receiveShadows = true; }
  const { min, max } = gltfRoot.getHierarchyBoundingVectors(true);
  const height = max.y - min.y;
  const target = h.id === 'mask' ? 1.9 : 1.78;
  if (height > 0.3 && Math.abs(height - target) > 0.08) holder.scaling.setAll(target / height);
  holder.position.set(x, -min.y * holder.scaling.y, 0);
  const groups = new Map(container.animationGroups.map(g => [g.name, g]));
  return { ...h, root: holder, groups, height };
}

const clipNames = new Set<string>();
let current = '';
function play(name: string) {
  current = name;
  for (const h of heroes) {
    for (const g of h.groups.values()) g.stop();
    const g = h.groups.get(name);
    if (g) g.start(true, 1, g.from, g.to, false);
  }
  document.querySelectorAll('#ui button').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.clip === name));
}

(async () => {
  const t0 = performance.now();
  const loaded = await Promise.all(HEROES.map((h, i) => loadHero(h, (i - 2) * 1.6)));
  heroes.push(...loaded);
  for (const h of heroes) for (const n of h.groups.keys()) clipNames.add(n);
  const ui = document.getElementById('ui')!;
  for (const n of clipNames) {
    const b = document.createElement('button'); b.textContent = LABELS[n] || n; b.dataset.clip = n; b.onclick = () => play(n); ui.appendChild(b);
  }
  play('walk');
  const secs = ((performance.now() - t0) / 1000).toFixed(1);
  scene.onAfterRenderObservable.add(() => {
    status.textContent = `${heroes.map(h => `${h.name} h=${h.height.toFixed(2)}m ×${h.root.scaling.x.toFixed(2)}`).join('  ')}\n` +
      `клип: ${LABELS[current] || current} · ${engine.getFps().toFixed(0)} FPS · жүктелу ${secs}s · модельдер: ${MODEL_DIR}`;
  });
  // test hook: freeze every hero at a fraction of a clip
  const pose = (name: string, t: number) => { play(name); for (const h of heroes) { const g = h.groups.get(name); if (g) { g.goToFrame(g.from + (g.to - g.from) * t); g.pause(); } } scene.render(); };
  (window as any).cq = { scene, heroes, play, pose, camera };
})().catch(e => { status.textContent = 'Қате: ' + e.message; console.error(e); });

engine.runRenderLoop(() => scene.render());
addEventListener('resize', () => engine.resize());

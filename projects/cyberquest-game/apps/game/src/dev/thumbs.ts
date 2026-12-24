// S4 G1 (owner: «галереяда әр модельдің карточкасында эмодзи емес, сол модельдің өз беті болсын») — the portrait
// renderer behind `tools/pipeline/thumbs.mjs`. Dev only (never imported by the game): the tool loads it into the dev
// page, draws every gallery model once and saves `public/thumbs/<model>.webp`.
//   characters (a head joint, `front`): a head-and-shoulders bust from the front, a touch of three-quarter
//   everything else: the whole model, three-quarter (weapons side-on), fitted to the square
// Transparent background: the card paints its own category-coloured backdrop behind it.
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { applyModelFixes } from '../actors/modelFixes';
import { Cloth } from '../actors/cloth';
import { FACING, frontAlpha, headNode } from '../ui/modelFacing';
import { CATEGORIES } from '../ui/galleryData';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
/** bust framing overrides: span = share of the body height in the square, up = target lift as a share of the span */
const BUST: Record<string, { span?: number; up?: number }> = { 'robot-police': { span: 0.46, up: 0.16 } }; // a tall helmet over its head joint

/** every gallery model once: [model, front] */
export function thumbList(): [string, boolean][] {
  const seen = new Map<string, boolean>();
  for (const c of CATEGORIES()) for (const e of c.items) seen.set(e.model, (seen.get(e.model) ?? false) || !!e.front);
  return [...seen];
}

/** a square transparent webp data URL of `model` */
export async function renderThumb(model: string, front: boolean, size = 320): Promise<{ url: string; kind: 'bust' | 'full' }> {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  canvas.style.cssText = `position:fixed;left:-${size + 10}px;top:0;width:${size}px;height:${size}px`; document.body.appendChild(canvas);
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false, stencil: true }, false);
  const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 0);
  try {
    const cam = new ArcRotateCamera('tc', front ? -Math.PI / 2 + 0.35 : model.startsWith('wpn-') ? Math.PI - 0.45 : -Math.PI / 2 - 0.55, 1.22, 3, Vector3.Zero(), scene);
    cam.fov = 0.42; cam.minZ = 0.01;
    scene.environmentTexture = new HDRCubeTexture('env/studio_small_09_1k.hdr', scene, 256, false, true, false, true); scene.environmentIntensity = 1.0;
    const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.25;
    const hemi = new HemisphericLight('h', new Vector3(0.2, 1, 0.3), scene); hemi.intensity = 0.55; hemi.groundColor = new Color3(0.2, 0.15, 0.3);
    const key = new DirectionalLight('k', new Vector3(-0.5, -1, -0.6), scene); key.intensity = 2.4;
    const rim = new DirectionalLight('r', new Vector3(0.4, -0.3, 1), scene); rim.intensity = 1.6; rim.diffuse = Color3.FromHexString('#7dd3fc'); // a cool edge light from behind

    const ct = await LoadAssetContainerAsync(`models-opt/${model}.glb`, scene);
    ct.addAllToScene(); applyModelFixes(model, ct.transformNodes); const cloth = Cloth.attach(scene, ct.transformNodes);
    const groups = ct.animationGroups; for (const g of groups) g.stop();
    const idle = groups.find(g => g.name === 'idle') ?? (groups.length && !groups.some(g => g.name === 'walk') ? groups[0] : undefined); idle?.start(true);
    for (const m of ct.meshes) { m.computeWorldMatrix(true); if (m.skeleton) m.alwaysSelectAsActiveMesh = true; }
    await scene.whenReadyAsync();
    // let the idle (and the cloth) settle for a moment
    engine.runRenderLoop(() => scene.render()); await wait(1400); engine.stopRenderLoop();
    const upd = (n: import('@babylonjs/core/node').Node) => { (n as TransformNode).computeWorldMatrix?.(true); n.getChildren().forEach(upd); };
    const root = ct.meshes[0]; upd(root);

    // bounds of what is drawn (hidden helper meshes made the drone and the planes tiny)
    const min = new Vector3(Infinity, Infinity, Infinity), max = min.scale(-1);
    for (const m of ct.meshes) if (m.getTotalVertices() > 0 && m.isVisible && m.isEnabled() && m.visibility > 0) { const b = m.getBoundingInfo().boundingBox; min.minimizeInPlace(b.minimumWorld); max.maximizeInPlace(b.maximumWorld); }
    if (!Number.isFinite(min.x)) { const b = root.getHierarchyBoundingVectors(true); min.copyFrom(b.min); max.copyFrom(b.max); }
    const ext = max.subtract(min), ctr = min.add(max).scale(0.5), hb = root.getHierarchyBoundingVectors(true), bodyH = hb.max.y - hb.min.y;
    const yaw = front ? frontAlpha(model, ct.transformNodes) : null; if (yaw !== null) cam.alpha = yaw + 0.3;
    if (model.startsWith('wpn-')) cam.alpha = ext.x >= ext.z ? -Math.PI / 2 + 0.3 : 0.3;
    const head = front && !(model in FACING) ? headNode(ct.transformNodes) : null, tv = Math.tan(cam.fov / 2);
    let kind: 'bust' | 'full' = 'full';
    const humanoid = bodyH > 1.2 && ct.transformNodes.some(n => /hips|pelvis|spine/i.test(n.name)); // not the companion bots' «head» parts
    if (head && humanoid) {
      // the bust: from the top of the head to mid-chest, the eyes a little above the middle of the square
      // (skinned meshes keep bind-pose boxes, so the bust goes by the head joint and the rig's height)
      const o = BUST[model] ?? {}; kind = 'bust'; const H = head.getAbsolutePosition(), span = Math.max(0.5, bodyH * (o.span ?? 0.32));
      cam.target.copyFrom(H.add(new Vector3(0, span * (o.up ?? 0.02), 0))); cam.beta = 1.5; cam.radius = span / (2 * tv);
    } else {
      cam.target.copyFrom(ctr); cam.beta = model.startsWith('wpn-') ? 1.35 : ext.y < 0.35 * Math.max(ext.x, ext.z) ? 0.95 : 1.2; // flat drones and planes: a little from above
      // fit the box as the camera sees it: its corners in the view basis (flat cars and planes filled a third before)
      const f = new Vector3(Math.cos(cam.alpha) * Math.sin(cam.beta), Math.cos(cam.beta), Math.sin(cam.alpha) * Math.sin(cam.beta)).normalize(); // target → camera
      const right = Vector3.Cross(Vector3.Up(), f).normalize(), up = Vector3.Cross(f, right).normalize();
      let half = 0, near = 0;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const c = new Vector3(x, y, z).subtract(ctr); half = Math.max(half, Math.abs(Vector3.Dot(c, right)), Math.abs(Vector3.Dot(c, up))); near = Math.max(near, Vector3.Dot(c, f));
      }
      cam.radius = (half * 1.14) / tv + near;
    }
    for (let i = 0; i < 3; i++) scene.render();
    const url = canvas.toDataURL('image/webp', 0.9);
    cloth?.dispose(); ct.dispose();
    return { url, kind };
  } finally {
    engine.stopRenderLoop(); scene.dispose(); engine.dispose(); canvas.remove();
  }
}

/** debugging the framing: the head-like and hip-like joints a model has */
export async function probe(model: string) {
  const engine = new Engine(document.createElement('canvas')), scene = new Scene(engine);
  try {
    const ct = await LoadAssetContainerAsync(`models-opt/${model}.glb`, scene), names = ct.transformNodes.map(n => n.name);
    return { head: headNode(ct.transformNodes)?.name ?? null, heads: names.filter(n => /head|skull|face/i.test(n)).slice(0, 8), hips: names.filter(n => /hips|pelvis|spine/i.test(n)).slice(0, 3), n: names.length };
  } finally { scene.dispose(); engine.dispose(); }
}

/** debugging the framing: each drawn mesh's box */
export async function boxes(model: string) {
  const engine = new Engine(document.createElement('canvas')), scene = new Scene(engine);
  try {
    const ct = await LoadAssetContainerAsync(`models-opt/${model}.glb`, scene); ct.addAllToScene();
    return ct.meshes.filter(m => m.getTotalVertices() > 0).map(m => { m.computeWorldMatrix(true); const b = m.getBoundingInfo().boundingBox; return [m.name, m.isVisible, m.visibility, b.minimumWorld.asArray().map(x => +x.toFixed(2)), b.maximumWorld.asArray().map(x => +x.toFixed(2)), ct.animationGroups.length]; });
  } finally { scene.dispose(); engine.dispose(); }
}

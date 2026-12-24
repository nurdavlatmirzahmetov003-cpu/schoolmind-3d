// Runtime story props (M6): office kiosks with a live screen, security cameras that sweep and spot the player
// (chapter 3 stealth), «free diamonds» QR stands and wall stickers (chapter 5), chase checkpoint rings.
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { PhysicsRaycastResult } from '@babylonjs/core/Physics/physicsRaycastResult';

const cache = new Map<string, Promise<AssetContainer>>();
async function place(scene: Scene, id: string, x: number, y: number, z: number, yaw: number) {
  let p = cache.get(id); if (!p || (await p).scene !== scene) { p = LoadAssetContainerAsync(`models-opt/${id}.glb`, scene); cache.set(id, p); }
  const inst = (await p).instantiateModelsToScene(n => n, true, { doNotInstantiate: true });
  const root = new TransformNode(id, scene); (inst.rootNodes[0] as TransformNode).parent = root;
  root.position.set(x, y, z); root.rotation.y = yaw;
  for (const m of root.getChildMeshes(false)) m.isPickable = false;
  return { root, dispose: () => { root.dispose(false, true); inst.dispose(); } }; // v55: the cloned materials + textures go too
}
function paintMat(root: TransformNode, name: string, scene: Scene, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const t = new DynamicTexture(name + 'Tex', { width: w, height: h }, scene, true); draw(t.getContext() as CanvasRenderingContext2D); t.update();
  for (const m of root.getChildMeshes(false)) {
    const mt = m.material as PBRMaterial | null; if (!mt?.name.startsWith(name)) continue;
    // planar UVs over the panel's two largest local axes (u across, v up): the whole picture on the front face
    const pos = m.getVerticesData('position'); if (pos) {
      const n = pos.length / 3, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i * 3 + a]); mx[a] = Math.max(mx[a], pos[i * 3 + a]); }
      const ext = [0, 1, 2].map(a => mx[a] - mn[a]), thin = ext.indexOf(Math.min(...ext)), ax = [0, 1, 2].filter(a => a !== thin), [ua, va] = ax[0] === 0 ? [0, ax[1]] : [ax[0], ax[1]];
      const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = (pos[i * 3 + ua] - mn[ua]) / (ext[ua] || 1); uv[i * 2 + 1] = (pos[i * 3 + va] - mn[va]) / (ext[va] || 1); }
      m.setVerticesData('uv', uv, false);
    }
    const c = mt.clone(name + '_' + root.uniqueId) as PBRMaterial; c.albedoTexture = t; c.emissiveTexture = t; c.emissiveColor = new Color3(0.85, 0.85, 0.85); m.material = c;
  }
  return t;
}

/** an office / info kiosk; its screen shows a title and a line */
export async function kiosk(scene: Scene, x: number, y: number, z: number, yaw: number, title: string, sub = '') {
  const k = await place(scene, 'prop-kiosk', x, y, z, yaw);
  paintMat(k.root, 'KIOSK_Screen', scene, 512, 420, c => {
    const g = c.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#0b1a3a'); g.addColorStop(1, '#14082e'); c.fillStyle = g; c.fillRect(0, 0, 512, 420);
    c.fillStyle = '#22d3ee'; c.font = 'bold 44px Arial'; c.textAlign = 'center'; c.fillText(title, 256, 120);
    c.fillStyle = '#e2e8f0'; c.font = '30px Arial'; c.fillText(sub, 256, 190);
    c.strokeStyle = '#f472b6'; c.lineWidth = 6; c.strokeRect(150, 250, 212, 90); c.fillStyle = '#f472b6'; c.font = 'bold 34px Arial'; c.fillText('КІРУ', 256, 308);
  });
  return k;
}

/** a security camera on a pole: sweeps left/right, sees the player in a cone (range, angle, line of sight) */
export class SecurityCamera {
  root!: TransformNode; head: TransformNode | null = null; cone!: Mesh; disabled = false; private t = Math.random() * 6; private led: PBRMaterial[] = [];
  private ray = new PhysicsRaycastResult(); private disposeModel: () => void = () => {};
  constructor(private scene: Scene, readonly x: number, readonly z: number, readonly yaw: number, readonly sweep = 0.75, readonly range = 10, readonly half = 0.42) {}
  async load(y = 0) {
    const p = await place(this.scene, 'prop-camera', this.x, y, this.z, this.yaw); this.root = p.root; this.disposeModel = p.dispose;
    this.head = this.root.getChildTransformNodes(false).find(n => n.name.startsWith('CamPivot')) ?? null;
    for (const m of this.root.getChildMeshes(false)) { const mt = m.material as PBRMaterial | null; if (mt?.name.startsWith('CAM_Led')) { const c = mt.clone('camLed' + this.root.uniqueId) as PBRMaterial; m.material = c; this.led.push(c); } }
    // translucent view cone (the area the camera sees), pointing along the head's +Z, tilted down to the street
    this.cone = MeshBuilder.CreateCylinder('camCone', { diameterTop: 0.05, diameterBottom: Math.tan(this.half) * 2 * this.range, height: this.range, tessellation: 32, cap: 0 }, this.scene);
    const cm = new StandardMaterial('camConeMat', this.scene); cm.emissiveColor = Color3.FromHexString('#ff2d55'); cm.disableLighting = true; cm.alpha = 0.13; cm.backFaceCulling = false; this.cone.material = cm; this.cone.isPickable = false;
    this.cone.setPivotPoint(new Vector3(0, this.range / 2, 0)); this.cone.position.set(this.x, 3.0 - this.range / 2, this.z);
  }
  /** current view direction on the ground plane */
  get dir() { const a = this.yaw + Math.sin(this.t * 0.9) * this.sweep; return { a, v: new Vector3(Math.sin(a), 0, Math.cos(a)) }; }
  update(dt: number) {
    if (this.disabled || !this.cone) return; this.t += dt; const { a } = this.dir;
    if (this.head) this.head.rotation.y = a - this.yaw;
    this.cone.rotation.set(-Math.PI / 2 + 0.28, a, 0); // apex at the lens, base along the view direction, tilted down
  }
  sees(p: Vector3): boolean {
    if (this.disabled) return false; const o = new Vector3(this.x, 2.9, this.z), to = p.add(new Vector3(0, 1.0, 0)).subtract(o);
    const flat = new Vector3(to.x, 0, to.z), d = flat.length(); if (d < 1.6 || d > this.range) return false;
    const ang = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(flat.normalize(), this.dir.v)))); if (ang > this.half) return false;
    const eng = this.scene.getPhysicsEngine() as unknown as { raycastToRef(a: Vector3, b: Vector3, r: PhysicsRaycastResult): void } | null;
    if (eng) { eng.raycastToRef(o, o.add(to.scale(0.97)), this.ray); if (this.ray.hasHit) return false; }
    return true;
  }
  alarm(on: boolean) { for (const l of this.led) l.emissiveColor = Color3.FromHexString(on ? '#ffffff' : '#ff2d55'); (this.cone.material as StandardMaterial).alpha = on ? 0.3 : 0.13; }
  disable() { this.disabled = true; this.cone.isVisible = false; for (const l of this.led) l.emissiveColor = Color3.FromHexString('#334155'); }
  dispose() { this.cone?.dispose(); this.disposeModel(); }
}

function qrPaint(c: CanvasRenderingContext2D, w: number, h: number, clean: boolean, seed: number) {
  if (clean) {
    c.fillStyle = '#0f2a1f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#4ade80'; c.lineWidth = 14; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#4ade80'; c.textAlign = 'center'; c.font = `bold ${w * 0.2}px Arial`; c.fillText('ТАЗА ✓', w / 2, h * 0.42);
    c.fillStyle = '#d1fae5'; c.font = `${w * 0.075}px Arial`; c.fillText('Тегін алмаз — тұзақ!', w / 2, h * 0.6); c.fillText('PIXEL · СЕНІМ', w / 2, h * 0.72); return;
  }
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#7c3aed'); g.addColorStop(1, '#db2777'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fde047'; c.textAlign = 'center'; c.font = `bold ${w * 0.12}px Arial`; c.fillText('ТЕГІН', w / 2, h * 0.14); c.fillText('10 000 💎', w / 2, h * 0.27);
  const s = w * 0.56, x0 = (w - s) / 2, y0 = h * 0.33, n = 21, q = s / n; c.fillStyle = '#fff'; c.fillRect(x0 - q, y0 - q, s + 2 * q, s + 2 * q); c.fillStyle = '#000';
  let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const finder = (i < 7 && j < 7) || (i > 13 && j < 7) || (i < 7 && j > 13); const ring = finder && ((i % 14 === 0 || i % 14 === 6 || j % 14 === 0 || j % 14 === 6) || ((i % 14) > 1 && (i % 14) < 5 && (j % 14) > 1 && (j % 14) < 5));
    if (finder ? ring : rnd() < 0.48) c.fillRect(x0 + i * q, y0 + j * q, q + 0.5, q + 0.5); }
  c.fillStyle = '#fff'; c.font = `bold ${w * 0.075}px Arial`; c.fillText('Сканерле — алмазды ал!', w / 2, h * 0.96);
}
/** an A-frame stand (or a flat wall sticker) with a fake «free diamonds» QR poster; cover() repaints it clean */
export async function qrStand(scene: Scene, x: number, y: number, z: number, yaw: number, seed: number, stand = true) {
  let root: TransformNode, dispose: () => void, tex: DynamicTexture;
  if (stand) {
    const p = await place(scene, 'prop-qrstand', x, y, z, yaw); root = p.root; dispose = p.dispose;
    tex = paintMat(root, 'QR_Poster', scene, 360, 512, c => qrPaint(c, 360, 512, false, seed));
  } else {
    root = new TransformNode('qrSticker', scene); root.position.set(x, y + 1.5, z); root.rotation.y = yaw;
    const pl = MeshBuilder.CreatePlane('qrSticker', { width: 0.6, height: 0.85 }, scene); pl.parent = root; pl.isPickable = false;
    tex = new DynamicTexture('qrStickerTex', { width: 360, height: 512 }, scene, true); qrPaint(tex.getContext() as CanvasRenderingContext2D, 360, 512, false, seed); tex.update();
    const m = new StandardMaterial('qrStickerMat', scene); m.diffuseTexture = tex; m.emissiveTexture = tex; m.emissiveColor = new Color3(0.6, 0.6, 0.6); m.backFaceCulling = false; pl.material = m;
    dispose = () => root.dispose(false, true);
  }
  return { root, dispose, cover: () => { qrPaint(tex.getContext() as CanvasRenderingContext2D, 360, 512, true, seed); tex.update(); } };
}

/** chase checkpoint: a standing glowing ring the player runs through */
export function checkpoint(scene: Scene, x: number, y: number, z: number, yaw: number, color = '#22d3ee') {
  const r = MeshBuilder.CreateTorus('checkpoint', { diameter: 3.2, thickness: 0.12, tessellation: 64 }, scene);
  const m = new StandardMaterial('checkpointMat', scene); m.emissiveColor = Color3.FromHexString(color); m.disableLighting = true; r.material = m; r.isPickable = false;
  r.position.set(x, y + 1.7, z); r.rotation.set(Math.PI / 2, yaw, 0);
  return { mesh: r, set(c: string) { m.emissiveColor = Color3.FromHexString(c); }, dispose: () => { r.dispose(); m.dispose(); } };
}

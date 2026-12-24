// S2 (owner: «эмоциямен іс-әрекеті келмейді … қош болды басқан кезде жүрек шығарсын») — every emote gets its own
// effect above / around the character, so the name, the motion and the picture all say the same thing:
//   Сәлем 👋 + sparkles · Қош бол 💖 hearts rising · Иілу ✨ ring · Мақтаншақ иілу 👑 + stars · Қол көтеру 🙋
//   Бері кел 📣 · Мына жаққа 👉 · Би ♪ ♫ notes · Кибер-би neon notes + ⚡ · Соққы 💥 · Тепкі 💥 🔥
// Billboards with the Fluent 3D emoji (public/emoji) or a neon glyph for the notes; textures are cached per scene.
// Hooked into Animator.play (Animator.onShot), so the lobby, the city, the chapters and the finale all show them.
import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';

type Mode = 'rise' | 'ring' | 'pop' | 'front' | 'orbit';
interface Burst { pics: string[]; n: number; mode: Mode; at: number; over: number; size: number; life: number; y?: number }
/** at / over: start and spread in seconds after the clip starts; size in metres; y: ring height as a share of the body */
const FX: Record<string, Burst[]> = {
  wave: [{ pics: ['👋'], n: 1, mode: 'pop', at: 0.4, over: 0, size: 0.4, life: 2.6 }, { pics: ['✨'], n: 6, mode: 'rise', at: 0.6, over: 2.4, size: 0.18, life: 1.4 }],
  byebye: [{ pics: ['💖'], n: 1, mode: 'pop', at: 0.3, over: 0, size: 0.48, life: 3.2 }, { pics: ['💖', '💜', '💙'], n: 14, mode: 'rise', at: 0.5, over: 4.5, size: 0.22, life: 1.9 }],
  bow: [{ pics: ['✨'], n: 8, mode: 'ring', at: 0.8, over: 0.3, size: 0.2, life: 1.3 }],
  bow_proud: [{ pics: ['👑'], n: 1, mode: 'pop', at: 0.5, over: 0, size: 0.42, life: 2.4 }, { pics: ['⭐', '🌟'], n: 8, mode: 'ring', at: 0.9, over: 0.4, size: 0.2, life: 1.4 }],
  respond: [{ pics: ['🙋'], n: 1, mode: 'pop', at: 0.3, over: 0, size: 0.4, life: 2 }],
  call: [{ pics: ['📣'], n: 1, mode: 'pop', at: 0.2, over: 0, size: 0.4, life: 2.2 }],
  guide: [{ pics: ['👉'], n: 1, mode: 'pop', at: 0.5, over: 0, size: 0.38, life: 2 }],
  dance: [{ pics: ['♪', '♫'], n: 26, mode: 'orbit', at: 0.2, over: 9, size: 0.3, life: 2.2 }],
  dance2: [{ pics: ['♫', '♪'], n: 28, mode: 'orbit', at: 0.2, over: 9, size: 0.3, life: 2 }, { pics: ['⚡'], n: 5, mode: 'rise', at: 0.5, over: 8, size: 0.22, life: 1.2 }],
  punch: [{ pics: ['💥'], n: 1, mode: 'front', at: 0.45, over: 0, size: 0.5, life: 0.9 }, { pics: ['💥'], n: 1, mode: 'front', at: 1.1, over: 0, size: 0.4, life: 0.8 }],
  equip: [{ pics: ['✨'], n: 8, mode: 'ring', at: 0, over: 0.25, size: 0.13, life: 1.1, y: 0.6 }], // lobby: a weapon taken in hand (S3 W2), round the hands, not the face
  kick: [{ pics: ['💥'], n: 1, mode: 'front', at: 0.6, over: 0, size: 0.55, life: 0.9 }, { pics: ['🔥'], n: 3, mode: 'front', at: 0.65, over: 0.3, size: 0.26, life: 1 }],
};
const NOTE_COLORS = ['#f472b6', '#22d3ee', '#a78bfa', '#fde047'];
const file = (e: string) => [...e].filter(c => c !== '️').map(c => c.codePointAt(0)!.toString(16)).join('-');

const cache = new WeakMap<Scene, Map<string, StandardMaterial>>();
function material(scene: Scene, pic: string, tint: string) {
  let m = cache.get(scene); if (!m) { m = new Map(); cache.set(scene, m); scene.onDisposeObservable.addOnce(() => cache.delete(scene)); }
  const key = pic + tint; const hit = m.get(key); if (hit) return hit;
  const tex = new DynamicTexture('fx_' + key, 128, scene, true), c = tex.getContext() as CanvasRenderingContext2D; tex.hasAlpha = true;
  c.clearRect(0, 0, 128, 128); c.textAlign = 'center'; c.textBaseline = 'middle';
  if (pic === '♪' || pic === '♫') { // neon music notes: a glow and a bright core
    c.font = 'bold 104px "Segoe UI Symbol","DejaVu Sans",sans-serif'; c.shadowColor = tint; c.shadowBlur = 18; c.fillStyle = tint; c.fillText(pic, 64, 70); c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.globalAlpha = 0.55; c.fillText(pic, 64, 70); c.globalAlpha = 1;
  } else {
    c.font = '96px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillText(pic, 64, 72);
    const img = new Image(); img.onload = () => { c.clearRect(0, 0, 128, 128); c.drawImage(img, 4, 4, 120, 120); tex.update(); }; img.src = `emoji/${file(pic)}.webp`;
  }
  tex.update();
  const mat = new StandardMaterial('fxm_' + key, scene); mat.diffuseTexture = tex; mat.emissiveColor = Color3.White(); mat.disableLighting = true;
  mat.useAlphaFromDiffuseTexture = true; mat.backFaceCulling = false; mat.disableDepthWrite = true;
  m.set(key, mat); return mat;
}

/** play the effect of `clip` on a character standing at `root` (height in metres) */
export function emoteFx(root: TransformNode, clip: string, height = 1.75) {
  const bursts = FX[clip]; if (!bursts) return;
  const scene = root.getScene(); let t = 0;
  const spawned: { at: number; b: Burst; i: number; done?: boolean }[] = [];
  for (const b of bursts) for (let i = 0; i < b.n; i++) spawned.push({ at: b.at + (b.n > 1 ? (b.over * i) / (b.n - 1) : 0) + Math.random() * 0.08, b, i });
  const live: { mesh: ReturnType<typeof MeshBuilder.CreatePlane>; age: number; life: number; start: Vector3; vel: Vector3; mode: Mode; size: number; phase: number; spin: number }[] = [];
  const obs = scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(0.05, scene.getEngine().getDeltaTime() / 1000); t += dt;
    if (root.isDisposed()) { finish(); return; }
    const m = root.getWorldMatrix(), base = root.getAbsolutePosition(), fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize(), right = Vector3.Cross(Vector3.Up(), fwd).normalize();
    const H = height * (root.scaling.y || 1);
    for (const s of spawned) if (!s.done && t >= s.at) {
      s.done = true; const { b, i } = s, pic = b.pics[i % b.pics.length];
      const mesh = MeshBuilder.CreatePlane('fx', { size: 1 }, scene); mesh.isPickable = false; mesh.billboardMode = 7;
      mesh.material = material(scene, pic, NOTE_COLORS[i % NOTE_COLORS.length]);
      const a = (i / Math.max(1, b.n)) * Math.PI * 2 + Math.random() * 0.4;
      let start: Vector3, vel = new Vector3(0, 0.45, 0);
      switch (b.mode) {
        case 'pop': start = base.add(new Vector3(0, H + 0.2, 0)); vel = new Vector3(0, 0.08, 0); break;
        case 'front': // in front of the striking side, not over the face
          start = base.add(fwd.scale(0.5)).add(new Vector3(0, H * (clip === 'kick' ? 0.5 : 0.72), 0)).add(right.scale(-0.3 + (Math.random() - 0.5) * 0.2));
          vel = fwd.scale(0.25).add(new Vector3(0, 0.15, 0)); break;
        case 'ring': start = base.add(new Vector3(Math.cos(a) * 0.45, H * (b.y ?? 0.85), Math.sin(a) * 0.45)); vel = new Vector3(Math.cos(a) * 0.35, b.y ? 0.25 : 0.5, Math.sin(a) * 0.35); break;
        case 'orbit': start = base.add(new Vector3(Math.cos(a) * 0.55, H * (0.6 + Math.random() * 0.5), Math.sin(a) * 0.55)); vel = new Vector3(0, 0.55, 0); break;
        default: start = base.add(new Vector3((Math.random() - 0.5) * 0.7, H * (0.75 + Math.random() * 0.3), (Math.random() - 0.5) * 0.5)); vel = new Vector3((Math.random() - 0.5) * 0.2, 0.55 + Math.random() * 0.25, 0);
      }
      live.push({ mesh, age: 0, life: b.life, start, vel, mode: b.mode, size: b.size, phase: a, spin: (Math.random() - 0.5) * 1.2 });
    }
    for (let k = live.length - 1; k >= 0; k--) {
      const p = live[k]; p.age += dt; const u = p.age / p.life;
      if (u >= 1) { p.mesh.dispose(); live.splice(k, 1); continue; }
      const pop = u < 0.15 ? 0.3 + 0.9 * Math.sin((u / 0.15) * Math.PI * 0.6) : 1; // spring in
      p.mesh.scaling.setAll(p.size * pop * (p.mode === 'front' ? 1 + u * 0.6 : 1));
      const sway = p.mode === 'rise' || p.mode === 'orbit' ? Math.sin(p.age * 5 + p.phase) * 0.06 : 0;
      p.mesh.position.set(p.start.x + p.vel.x * p.age + sway, p.start.y + p.vel.y * p.age, p.start.z + p.vel.z * p.age);
      if (p.mode === 'orbit') { const r = 0.55, a = p.phase + p.age * 1.6, c = root.getAbsolutePosition(); p.mesh.position.x = c.x + Math.cos(a) * r; p.mesh.position.z = c.z + Math.sin(a) * r; }
      p.mesh.visibility = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      p.mesh.rotation.z = p.spin * p.age;
    }
    if (live.length === 0 && spawned.every(s => s.done)) finish();
  });
  function finish() { obs.remove(); for (const p of live) p.mesh.dispose(); live.length = 0; }
}

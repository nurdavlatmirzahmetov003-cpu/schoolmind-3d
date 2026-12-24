// Diagnostics (M12, master prompt §19.10): an error reporter (uncaught errors → local ring buffer + the local API log),
// live performance numbers for the FPS overlay (F3 / Settings) and dynamic resolution on «Авто» quality.
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Scene } from '@babylonjs/core/scene';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { API_BASE, API_CROSS_ORIGIN } from './embed';

// ---------- error reporter ----------
const BUILD = '0.12';
export interface ErrorEntry { t: number; msg: string; stack?: string; where: string }
export const recentErrors: ErrorEntry[] = [];
const sent = new Set<string>(); let sentCount = 0;
function report(msg: string, stack?: string) {
  if (/ResizeObserver loop|Script error\.?$/i.test(msg)) return; // browser noise without information
  const e: ErrorEntry = { t: Date.now(), msg: msg.slice(0, 500), stack: stack?.slice(0, 4000), where: location.pathname.slice(0, 200) };
  recentErrors.push(e); if (recentErrors.length > 50) recentErrors.shift();
  try { localStorage.setItem('cq.errors', JSON.stringify(recentErrors.slice(-20))); } catch { /* storage blocked */ }
  if (sent.has(e.msg) || sentCount >= 10) return; sent.add(e.msg); sentCount++;
  void fetch(API_BASE + '/log', { method: 'POST', credentials: API_CROSS_ORIGIN ? 'include' : 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ msg: e.msg, stack: e.stack, where: e.where, ua: navigator.userAgent.slice(0, 300), build: BUILD }) }).catch(() => { /* offline: the local buffer keeps it */ });
}
/** errors caught on purpose (the render loop keeps going) still reach the log and the F3 counter */
export const reportError = (e: unknown) => report(String((e as Error)?.message ?? e), (e as Error)?.stack);
addEventListener('error', ev => report(ev.message || String(ev.error), ev.error?.stack));
addEventListener('unhandledrejection', ev => { const r = ev.reason; report(r?.message ?? String(r), r?.stack); });

// ---------- performance numbers ----------
let source: () => { engine: AbstractEngine; scene: Scene | null } = () => { throw new Error('no perf source'); };
let inst: { scene: Scene; i: SceneInstrumentation } | null = null;
export function setPerfSource(fn: typeof source) { source = fn; }
export interface Perf { fps: number; frameMs: number; drawCalls: number; meshes: number; tris: number; heapMB: number | null; scale: number; w: number; h: number }
export function perfNow(): Perf | null {
  let s; try { s = source(); } catch { return null; }
  const { engine, scene } = s; if (!scene) return null;
  if (inst?.scene !== scene) { inst?.i.dispose(); const i = new SceneInstrumentation(scene); i.captureFrameTime = true; inst = { scene, i }; }
  const mem = (performance as any).memory;
  return {
    fps: engine.getFps(), frameMs: inst.i.frameTimeCounter.lastSecAverage, drawCalls: inst.i.drawCallsCounter.current,
    meshes: scene.getActiveMeshes().length, tris: Math.round(scene.getActiveIndices() / 3), heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null,
    scale: engine.getHardwareScalingLevel(), w: engine.getRenderWidth(), h: engine.getRenderHeight(),
  };
}

// ---------- dynamic resolution («Авто»): trade render scale for a steady ~55–60 fps ----------
let dyn = { on: false, base: 1, extra: 0, low: 0, high: 0 };
/** called by applySettings: the quality's own scale, and whether «Авто» may move it */
export function dynamicResolution(engine: AbstractEngine, base: number, on: boolean) { dyn = { ...dyn, on, base, extra: on ? dyn.extra : 0 }; engine.setHardwareScalingLevel(base * (1 + dyn.extra)); dynEngine = engine; }
let dynEngine: AbstractEngine | null = null;
setInterval(() => {
  const e = dynEngine; if (!e || !dyn.on || document.hidden) return;
  const fps = e.getFps(); if (!Number.isFinite(fps) || fps <= 0) return;
  if (fps < 48) { dyn.low++; dyn.high = 0; } else if (fps > 58) { dyn.high++; dyn.low = 0; } else { dyn.low = 0; dyn.high = 0; }
  let changed = false;
  if (dyn.low >= 4 && dyn.extra < 0.7) { dyn.extra = Math.min(0.7, dyn.extra + 0.1); dyn.low = 0; changed = true; } // 2 s slow → render 10 % smaller
  if (dyn.high >= 10 && dyn.extra > 0) { dyn.extra = Math.max(0, dyn.extra - 0.05); dyn.high = 0; changed = true; } // 5 s smooth → a little sharper
  if (changed) e.setHardwareScalingLevel(dyn.base * (1 + dyn.extra));
}, 500);
export const dynamicExtra = () => dyn.extra;

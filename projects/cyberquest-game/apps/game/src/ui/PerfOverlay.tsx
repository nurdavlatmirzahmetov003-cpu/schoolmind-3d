// In-game performance overlay (M12, §19.10): FPS, frame time, draw calls, active meshes, triangles, JS heap and the
// render resolution. Toggle with F3 or Settings → Графика → «FPS көрсеткіші». Colours follow the §20 budgets.
import { useEffect, useState } from 'react';
import { useGame } from '../app/store';
import { perfNow, dynamicExtra, recentErrors, type Perf } from '../app/diagnostics';

export function PerfOverlay() {
  const on = useGame(s => s.profile.settings.showFps);
  const [hotkey, setHotkey] = useState(false), [p, setP] = useState<Perf | null>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'F3') { e.preventDefault(); setHotkey(v => !v); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const show = on || hotkey;
  useEffect(() => { if (!show) return; const t = setInterval(() => setP(perfNow()), 500); return () => clearInterval(t); }, [show]);
  if (!show || !p) return null;
  const c = (v: number, ok: number, warn: number, lowerIsBetter = true) => (lowerIsBetter ? v <= ok : v >= ok) ? '#4ade80' : (lowerIsBetter ? v <= warn : v >= warn) ? '#fde047' : '#f87171';
  return (
    <div className="pointer-events-none fixed bottom-2 right-2 z-[60] cut-sm bg-black/70 px-2.5 py-1.5 font-mono text-[11px] leading-snug text-white/85" aria-hidden>
      <div><b style={{ color: c(p.fps, 55, 30, false) }}>{p.fps.toFixed(0)} FPS</b> · {p.frameMs.toFixed(1)} ms</div>
      <div>draw <b style={{ color: c(p.drawCalls, 1500, 2500) }}>{p.drawCalls}</b> · mesh {p.meshes} · tris <b style={{ color: c(p.tris, 1.5e6, 2.5e6) }}>{(p.tris / 1000).toFixed(0)}k</b></div>
      <div>{p.w}×{p.h} · scale {p.scale.toFixed(2)}{dynamicExtra() > 0 ? ` (+${Math.round(dynamicExtra() * 100)}% авто)` : ''}{p.heapMB !== null ? ` · heap ${p.heapMB} MB` : ''}</div>
      {recentErrors.length > 0 && <div className="text-red-300">қателер: {recentErrors.length} · {recentErrors[recentErrors.length - 1].msg.slice(0, 110)} {(recentErrors[recentErrors.length - 1].stack ?? '').split('\n')[1]?.trim().replace(/https?:\/\/[^/]+\//, '').slice(0, 90)}</div>}
    </div>
  );
}

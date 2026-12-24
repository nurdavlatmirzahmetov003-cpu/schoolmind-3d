import { X, Crosshair, Cpu } from 'lucide-react';
import { TECH_ARTICLES } from '../../data/colonyData';
import { useColonyStore } from '../../store/useColonyStore';

export function TechCodexModal() {
  const infoMode = useColonyStore((s) => s.infoMode);
  const setInfoMode = useColonyStore((s) => s.setInfoMode);
  const selectBuilding = useColonyStore((s) => s.selectBuilding);

  if (!infoMode) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4">
      <div className="hud-panel hud-brackets rounded-2xl w-full max-w-4xl max-h-[84vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-cyan-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Cpu className="w-5 h-5 text-cyan-400" />
            <div>
              <div className="text-[10px] font-mono-tech text-cyan-300 tracking-widest">
                MARS 2099 // ENGINEERING CODEX
              </div>
              <h2 className="font-display font-bold text-lg sm:text-xl text-white">
                Mars Colonization Technologies
              </h2>
            </div>
          </div>
          <button
            onClick={() => setInfoMode(false)}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Articles Grid */}
        <div className="p-5 sm:p-6 overflow-y-auto sci-scroll grid grid-cols-1 md:grid-cols-2 gap-4">
          {TECH_ARTICLES.map((tech) => (
            <div
              key={tech.id}
              className="rounded-xl bg-slate-900/75 border border-slate-700/70 hover:border-cyan-400/45 p-4 flex flex-col justify-between gap-3 transition-all"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10px] font-mono-tech text-amber-300 bg-amber-500/10 border border-amber-400/25 px-2 py-0.5 rounded">
                    {tech.tag}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base text-white">{tech.title}</h3>
                <div className="text-xs text-cyan-300/85 mb-2">{tech.subtitle}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{tech.summary}</p>
                <ul className="mt-2.5 space-y-1 text-[11px] text-slate-400">
                  {tech.details.map((d, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-cyan-400 mt-0.5">›</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="flex gap-3">
                  {tech.metrics.map((m, i) => (
                    <div key={i}>
                      <div className="text-[9px] text-slate-400 uppercase">{m.label}</div>
                      <div className="text-xs font-mono-tech font-bold text-cyan-300">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setInfoMode(false);
                    selectBuilding(tech.buildingId, true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 text-[11px] font-display font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  INSPECT IN 3D
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { X, DoorOpen, LogOut, Cpu, Sparkles, Rocket, Car } from 'lucide-react';
import { BUILDINGS } from '../../data/colonyData';
import { useColonyStore } from '../../store/useColonyStore';
import { EnterableBuildingId } from '../../types/colony';

export function BuildingInfoPanel() {
  const selectedBuildingId = useColonyStore((s) => s.selectedBuildingId);
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const activeInteriorNode = useColonyStore((s) => s.activeInteriorNode);
  const spacecraftPhase = useColonyStore((s) => s.spacecraftPhase);

  const selectBuilding = useColonyStore((s) => s.selectBuilding);
  const enterBuilding = useColonyStore((s) => s.enterBuilding);
  const exitBuilding = useColonyStore((s) => s.exitBuilding);
  const setActiveInteriorNode = useColonyStore((s) => s.setActiveInteriorNode);
  const triggerInteriorAction = useColonyStore((s) => s.triggerInteriorAction);
  const triggerSpacecraftLanding = useColonyStore((s) => s.triggerSpacecraftLanding);
  const setCameraMode = useColonyStore((s) => s.setCameraMode);

  const activeId = enteredBuildingId ?? selectedBuildingId;
  if (!activeId) return null;

  const building = BUILDINGS.find((b) => b.id === activeId);
  if (!building) return null;

  const isInside = enteredBuildingId === building.id;

  return (
    <aside className="pointer-events-auto ml-auto w-[calc(100vw-24px)] sm:w-84 max-h-[calc(100vh-205px)] overflow-y-auto sci-scroll hud-panel hud-brackets holo-scanlines rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-2xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-mono-tech tracking-widest text-cyan-300">
            {building.code}
          </div>
          <h2 className="font-display font-bold text-lg text-white leading-snug">
            {building.name}
          </h2>
          <div className="text-xs text-slate-400">{building.category}</div>
        </div>

        <button
          onClick={() => (isInside ? exitBuilding() : selectBuilding(null))}
          className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          title={isInside ? 'Exit Building' : 'Close Panel'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Status Badge */}
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-cyan-500/25 text-[11px] font-mono-tech">
        <span
          className="w-2 h-2 rounded-full animate-hud-pulse shrink-0"
          style={{ backgroundColor: building.colorHex }}
        />
        <span className="text-emerald-300 truncate">{building.status}</span>
      </div>

      {/* Inside Mode: Interactive Terminals & Equipment */}
      {isInside && building.interactives ? (
        <div className="flex flex-col gap-3">
          <div className="text-[11px] font-mono-tech text-cyan-300/90 tracking-wider uppercase flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            INTERIOR TERMINALS (CLICK IN 3D OR BELOW)
          </div>

          <div className="flex flex-wrap gap-1.5">
            {building.interactives.map((node) => (
              <button
                key={node.id}
                onClick={() => setActiveInteriorNode(node)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  activeInteriorNode?.id === node.id
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-800/75 text-slate-300 hover:text-white border border-slate-700'
                }`}
              >
                {node.label}
              </button>
            ))}
          </div>

          {activeInteriorNode && (
            <div className="rounded-xl bg-slate-950/75 border border-cyan-400/30 p-3.5 flex flex-col gap-2.5">
              <div>
                <div className="text-[10px] font-mono-tech text-amber-300 tracking-wider">
                  {activeInteriorNode.subtitle}
                </div>
                <div className="font-display font-bold text-sm text-white">
                  {activeInteriorNode.label}
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activeInteriorNode.description}
              </p>

              <div className="grid grid-cols-1 gap-1.5 pt-1">
                {activeInteriorNode.metrics.map((m, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs bg-slate-900/80 rounded-md px-2.5 py-1.5"
                  >
                    <span className="text-slate-400">{m.label}</span>
                    <span
                      className={`font-mono-tech font-bold ${
                        m.accent === 'emerald'
                          ? 'text-emerald-300'
                          : m.accent === 'amber'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                      }`}
                    >
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>

              {activeInteriorNode.actionLabel && activeInteriorNode.actionType && (
                <button
                  onClick={() => triggerInteriorAction(activeInteriorNode.actionType)}
                  className="mt-1 w-full py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {activeInteriorNode.actionLabel}
                </button>
              )}
            </div>
          )}

          <button
            onClick={exitBuilding}
            className="w-full py-2.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/50 text-orange-200 font-display font-bold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            EXIT TO SURFACE
          </button>
        </div>
      ) : (
        <>
          {/* Exterior Building Description & Specs */}
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{building.purpose}</p>

          <div className="grid grid-cols-2 gap-2">
            {building.specs.map((spec, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-slate-900/75 border border-slate-700/60 px-2.5 py-2"
              >
                <div className="text-[10px] text-slate-400 uppercase">{spec.label}</div>
                <div className="text-xs font-mono-tech font-semibold text-white mt-0.5">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>

          {building.supportsInterior && (
            <button
              onClick={() => enterBuilding(building.id as EnterableBuildingId)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,240,255,0.3)] cursor-pointer transition-all"
            >
              <DoorOpen className="w-4 h-4" />
              ENTER BUILDING
            </button>
          )}

          {building.id === 'launchpad' && (
            <button
              onClick={() => triggerSpacecraftLanding(false)}
              disabled={spacecraftPhase !== 'landed'}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Rocket className="w-4 h-4" />
              {spacecraftPhase === 'landed'
                ? 'RUN LANDING ANIMATION'
                : `ARES-IX ${spacecraftPhase.toUpperCase()}...`}
            </button>
          )}

          {building.id === 'garage' && (
            <button
              onClick={() => {
                selectBuilding(null, false);
                setCameraMode('rover');
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <Car className="w-4 h-4" />
              DEPLOY &amp; DRIVE ROVER
            </button>
          )}
        </>
      )}
    </aside>
  );
}

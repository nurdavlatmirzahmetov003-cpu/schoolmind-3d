import { Sun, Sunset, CloudLightning, Play, Pause, Rocket, X, Sparkles } from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';
import { WeatherMode } from '../../types/colony';

export function EnvironmentPanel() {
  const activeNavPanel = useColonyStore((s) => s.activeNavPanel);
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const autoSunCycle = useColonyStore((s) => s.autoSunCycle);
  const ambientIntensity = useColonyStore((s) => s.ambientIntensity);
  const spacecraftPhase = useColonyStore((s) => s.spacecraftPhase);

  const setActiveNavPanel = useColonyStore((s) => s.setActiveNavPanel);
  const setWeatherMode = useColonyStore((s) => s.setWeatherMode);
  const setSunTimeHours = useColonyStore((s) => s.setSunTimeHours);
  const setAutoSunCycle = useColonyStore((s) => s.setAutoSunCycle);
  const setAmbientIntensity = useColonyStore((s) => s.setAmbientIntensity);
  const triggerSpacecraftLanding = useColonyStore((s) => s.triggerSpacecraftLanding);
  const triggerSpacecraftSequence = useColonyStore((s) => s.triggerSpacecraftSequence);

  if (activeNavPanel !== 'environment') return null;

  const modes: Array<{ id: WeatherMode; label: string; desc: string; icon: typeof Sun }> = [
    { id: 'clear', label: 'Clear Mars Day', desc: 'Crisp ochre sky, peak solar', icon: Sun },
    { id: 'sunset', label: 'Martian Sunset', desc: 'Blue twilight halo & dome glow', icon: Sunset },
    { id: 'storm', label: 'Dust Storm', desc: 'High winds, dense amber haze', icon: CloudLightning },
  ];

  const hh = Math.floor(sunTimeHours).toString().padStart(2, '0');
  const mm = Math.floor((sunTimeHours % 1) * 60)
    .toString()
    .padStart(2, '0');

  return (
    <div className="pointer-events-auto mx-auto w-[calc(100vw-24px)] max-w-md max-h-[calc(100vh-210px)] overflow-y-auto sci-scroll hud-panel hud-brackets holo-scanlines rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 shadow-2xl">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] font-mono-tech text-amber-300 tracking-widest">
            ATMOSPHERIC &amp; ORBITAL CONTROL
          </div>
          <h3 className="font-display font-bold text-base text-white">
            Mars Environment Deck
          </h3>
        </div>
        <button
          onClick={() => setActiveNavPanel('none')}
          className="p-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Weather Mode Selector (3 Required Modes) */}
      <div>
        <div className="text-[10px] font-mono-tech text-slate-400 uppercase mb-1.5">
          Weather &amp; Atmospheric Preset
        </div>
        <div className="grid grid-cols-3 gap-2">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = weatherMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setWeatherMode(m.id)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  active
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                    : 'bg-slate-900/70 border-slate-700/70 text-slate-300 hover:border-amber-400/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-slate-400'}`} />
                <div className="text-xs font-display font-bold leading-tight">{m.label}</div>
                <div className="text-[10px] text-slate-400 leading-tight">{m.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Day / Night & Animated Sunrise/Sunset */}
      <div className="rounded-xl bg-slate-900/65 border border-slate-700/60 p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-200">
            Martian Sol Cycle ({hh}:{mm})
          </span>
          <button
            onClick={() => setAutoSunCycle(!autoSunCycle)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-display font-bold flex items-center gap-1 cursor-pointer ${
              autoSunCycle
                ? 'bg-cyan-500 text-slate-950'
                : 'bg-slate-800 text-cyan-300 border border-cyan-500/30'
            }`}
          >
            {autoSunCycle ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {autoSunCycle ? 'CYCLE LIVE' : 'ANIMATE SUN'}
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={23.95}
          step={0.05}
          value={sunTimeHours}
          onChange={(e) => {
            setAutoSunCycle(false);
            setSunTimeHours(parseFloat(e.target.value));
          }}
          className="w-full accent-cyan-400 cursor-pointer"
        />
        <div className="flex justify-between text-[10px] font-mono-tech text-slate-400">
          <button onClick={() => { setAutoSunCycle(false); setSunTimeHours(1.5); }} className="hover:text-cyan-300 cursor-pointer">01:30 NIGHT</button>
          <button onClick={() => { setAutoSunCycle(false); setSunTimeHours(6.3); }} className="hover:text-cyan-300 cursor-pointer">06:20 DAWN</button>
          <button onClick={() => { setAutoSunCycle(false); setSunTimeHours(13.0); }} className="hover:text-cyan-300 cursor-pointer">13:00 NOON</button>
          <button onClick={() => { setAutoSunCycle(false); setSunTimeHours(18.2); }} className="hover:text-cyan-300 cursor-pointer">18:15 DUSK</button>
        </div>
      </div>

      {/* Adjustable Ambient Lighting */}
      <div className="rounded-xl bg-slate-900/65 border border-slate-700/60 p-3 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            Ambient Illumination
          </span>
          <span className="font-mono-tech text-cyan-300">{ambientIntensity.toFixed(2)}x</span>
        </div>
        <input
          type="range"
          min={0.35}
          max={1.75}
          step={0.05}
          value={ambientIntensity}
          onChange={(e) => setAmbientIntensity(parseFloat(e.target.value))}
          className="w-full accent-amber-400 cursor-pointer"
        />
      </div>

      {/* Spacecraft Landing Animation Triggers */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            triggerSpacecraftLanding(true);
            setActiveNavPanel('none');
          }}
          disabled={spacecraftPhase !== 'landed'}
          className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-[11px] tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5" />
          WATCH LANDING
        </button>
        <button
          onClick={triggerSpacecraftSequence}
          disabled={spacecraftPhase !== 'landed'}
          className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-orange-400/40 text-orange-200 font-display font-bold text-[11px] tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
        >
          LIFTOFF + LAND
        </button>
      </div>
    </div>
  );
}

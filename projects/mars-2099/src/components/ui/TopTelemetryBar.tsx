import {
  Volume2,
  VolumeX,
  Camera,
  BookOpen,
  Wind,
  Zap,
  Thermometer,
  Users,
  Rocket,
} from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';

export function TopTelemetryBar() {
  const weatherMode = useColonyStore((s) => s.weatherMode);
  const sunTimeHours = useColonyStore((s) => s.sunTimeHours);
  const greenhouseIrrigationOn = useColonyStore((s) => s.greenhouseIrrigationOn);
  const spacecraftPhase = useColonyStore((s) => s.spacecraftPhase);
  const audioMuted = useColonyStore((s) => s.audioMuted);
  const infoMode = useColonyStore((s) => s.infoMode);

  const toggleAudio = useColonyStore((s) => s.toggleAudio);
  const setPhotoMode = useColonyStore((s) => s.setPhotoMode);
  const setInfoMode = useColonyStore((s) => s.setInfoMode);
  const triggerSpacecraftLanding = useColonyStore((s) => s.triggerSpacecraftLanding);

  // Derive realistic simulated telemetry values based on time of Sol & weather
  const sunRad = ((sunTimeHours - 6) / 24) * Math.PI * 2;
  const sunFactor = Math.max(0, Math.sin(sunRad));

  const oxygenPct = greenhouseIrrigationOn ? 21.2 : 20.6;
  const energyMw =
    weatherMode === 'storm'
      ? (4.8 + sunFactor * 2.1).toFixed(1)
      : weatherMode === 'sunset'
        ? (9.4 + sunFactor * 3.2).toFixed(1)
        : (6.4 + sunFactor * 12.2).toFixed(1);

  const extTempC =
    weatherMode === 'storm'
      ? Math.round(-76 + sunFactor * 18)
      : Math.round(-82 + sunFactor * 48);

  const solHour = Math.floor(sunTimeHours).toString().padStart(2, '0');
  const solMin = Math.floor((sunTimeHours % 1) * 60)
    .toString()
    .padStart(2, '0');

  return (
    <header className="w-full flex flex-wrap items-center justify-between gap-2">
      {/* Brand Title & Sol Clock */}
      <div className="pointer-events-auto hud-panel hud-brackets rounded-xl px-3.5 py-2 flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-hud-pulse" />
            <span className="font-display font-bold text-sm sm:text-base tracking-widest text-white">
              MARS <span className="text-cyan-400">2099</span>
            </span>
          </div>
          <div className="text-[10px] font-mono-tech text-slate-400 tracking-wider">
            ARES PRIME // SOL 412 • {solHour}:{solMin} MTC
          </div>
        </div>
      </div>

      {/* Simulated Colony Telemetry Strip */}
      <div className="pointer-events-auto hud-panel holo-scanlines rounded-xl px-3 py-1.5 flex flex-col gap-0.5 order-3 lg:order-2 w-full lg:w-auto">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[9px] font-mono-tech uppercase tracking-widest text-amber-300 bg-amber-500/15 border border-amber-400/35 px-1.5 py-0.5 rounded">
            SIMULATED VALUES
          </span>
          <span className="text-[9px] font-mono-tech text-cyan-300/85 uppercase">
            {weatherMode === 'clear'
              ? 'CLEAR MARS DAY'
              : weatherMode === 'sunset'
                ? 'MARTIAN SUNSET'
                : 'DUST STORM ALERT'}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-3 sm:gap-5 pt-0.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-[9px] text-slate-400 leading-none">OXYGEN</div>
              <div className="font-mono-tech font-bold text-emerald-300">{oxygenPct}%</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div>
              <div className="text-[9px] text-slate-400 leading-none">ENERGY</div>
              <div className="font-mono-tech font-bold text-amber-300">{energyMw} MW</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Thermometer className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <div>
              <div className="text-[9px] text-slate-400 leading-none">TEMP</div>
              <div className="font-mono-tech font-bold text-cyan-300">{extTempC}°C</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <div>
              <div className="text-[9px] text-slate-400 leading-none">POPULATION</div>
              <div className="font-mono-tech font-bold text-white">148</div>
            </div>
          </div>
        </div>
      </div>

      {/* Utility Controls: Spacecraft Landing Quick-Trigger, Tech Codex, Photo Mode, Sound */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 order-2 lg:order-3">
        <button
          onClick={() => triggerSpacecraftLanding(true)}
          disabled={spacecraftPhase !== 'landed'}
          title="Watch Ares-IX Spacecraft Landing Sequence"
          className={`hud-panel px-2.5 sm:px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-display font-semibold tracking-wider transition-all cursor-pointer ${
            spacecraftPhase !== 'landed'
              ? 'border-orange-400 text-orange-300 bg-orange-500/20'
              : 'text-orange-200 hover:border-orange-400/65 hover:text-orange-300'
          }`}
        >
          <Rocket className="w-4 h-4 text-orange-400" />
          <span className="hidden xl:inline">
            {spacecraftPhase === 'landed' ? 'LANDING' : spacecraftPhase.toUpperCase()}
          </span>
        </button>

        <button
          onClick={() => setInfoMode(!infoMode)}
          title="Mars Technology Codex"
          className={`hud-panel px-2.5 sm:px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-display font-semibold tracking-wider transition-all cursor-pointer ${
            infoMode
              ? 'border-cyan-400 text-cyan-300 bg-cyan-500/20'
              : 'text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300'
          }`}
        >
          <BookOpen className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">TECH INFO</span>
        </button>

        <button
          onClick={() => setPhotoMode(true)}
          title="Photo Mode (Hide UI & Capture Screenshot)"
          className="hud-panel px-2.5 sm:px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-display font-semibold tracking-wider text-slate-200 hover:border-cyan-400/60 hover:text-cyan-300 transition-all cursor-pointer"
        >
          <Camera className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">PHOTO</span>
        </button>

        <button
          onClick={toggleAudio}
          title={audioMuted ? 'Enable Sci-Fi Atmospheric Audio' : 'Mute Audio'}
          className={`hud-panel px-2.5 sm:px-3 py-2 rounded-xl flex items-center gap-1.5 text-xs font-display font-semibold tracking-wider transition-all cursor-pointer ${
            !audioMuted
              ? 'border-orange-400/70 text-orange-300'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          {audioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span className="hidden md:inline">{audioMuted ? 'MUTED' : 'AUDIO'}</span>
        </button>
      </div>
    </header>
  );
}

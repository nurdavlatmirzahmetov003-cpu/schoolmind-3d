import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Camera,
  RotateCcw,
  Lightbulb,
  BatteryCharging,
  LogOut,
} from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';

export function RoverDashboard() {
  const cameraMode = useColonyStore((s) => s.cameraMode);
  const roverTelemetry = useColonyStore((s) => s.roverTelemetry);
  const roverCameraView = useColonyStore((s) => s.roverCameraView);

  const cycleRoverCameraView = useColonyStore((s) => s.cycleRoverCameraView);
  const resetRover = useColonyStore((s) => s.resetRover);
  const toggleRoverHeadlights = useColonyStore((s) => s.toggleRoverHeadlights);
  const setRoverInput = useColonyStore((s) => s.setRoverInput);
  const setFpsInput = useColonyStore((s) => s.setFpsInput);
  const setCameraMode = useColonyStore((s) => s.setCameraMode);

  const activeNavPanel = useColonyStore((s) => s.activeNavPanel);
  if (activeNavPanel === 'environment') return null;

  // Show lightweight Explorer Pad when walking in FPS or Interior mode
  if (cameraMode === 'fps' || cameraMode === 'interior') {
    const bindFps = (key: 'forward' | 'backward' | 'left' | 'right') => ({
      onPointerDown: () => setFpsInput(key, true),
      onPointerUp: () => setFpsInput(key, false),
      onPointerLeave: () => setFpsInput(key, false),
    });

    return (
      <div className="pointer-events-none flex items-end gap-3">
        <div className="pointer-events-auto hud-panel rounded-2xl p-3 flex flex-col gap-2">
          <div className="text-[10px] font-mono-tech text-cyan-300 tracking-widest">
            {cameraMode === 'interior' ? 'INTERIOR EXPLORATION' : 'SURFACE EVA WALK'}
          </div>
          <div className="text-[11px] text-slate-300">
            Drag to look 360° • <span className="text-white font-semibold">WASD / Arrows</span> to walk
          </div>
          <div className="flex items-center gap-2 pt-1">
            <div className="grid grid-cols-3 gap-1 w-28">
              <div />
              <button
                {...bindFps('forward')}
                className="p-2 rounded-lg bg-slate-800/85 hover:bg-cyan-500/25 active:bg-cyan-500 active:text-slate-950 border border-slate-700 flex justify-center cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <div />
              <button
                {...bindFps('left')}
                className="p-2 rounded-lg bg-slate-800/85 hover:bg-cyan-500/25 active:bg-cyan-500 active:text-slate-950 border border-slate-700 flex justify-center cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                {...bindFps('backward')}
                className="p-2 rounded-lg bg-slate-800/85 hover:bg-cyan-500/25 active:bg-cyan-500 active:text-slate-950 border border-slate-700 flex justify-center cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                {...bindFps('right')}
                className="p-2 rounded-lg bg-slate-800/85 hover:bg-cyan-500/25 active:bg-cyan-500 active:text-slate-950 border border-slate-700 flex justify-center cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {cameraMode === 'fps' && (
              <button
                onClick={() => setCameraMode('orbit')}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-display font-semibold text-slate-200 cursor-pointer"
              >
                ORBITAL VIEW
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (cameraMode !== 'rover') return null;

  const bindDrive = (key: 'forward' | 'backward' | 'left' | 'right') => ({
    onPointerDown: () => setRoverInput(key, true),
    onPointerUp: () => setRoverInput(key, false),
    onPointerLeave: () => setRoverInput(key, false),
  });

  const distLabel =
    roverTelemetry.distanceMeters >= 1000
      ? `${(roverTelemetry.distanceMeters / 1000).toFixed(2)} km`
      : `${Math.round(roverTelemetry.distanceMeters)} m`;

  return (
    <div className="pointer-events-none flex flex-wrap items-end gap-3">
      {/* Main Rover Telemetry Cluster */}
      <div className="pointer-events-auto hud-panel-amber hud-brackets rounded-2xl p-4 w-full sm:w-[360px] flex flex-col gap-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono-tech text-orange-300 tracking-widest">
              PATHFINDER-99 // 6x6 ROVER TELEMETRY
            </div>
            <div className="text-xs text-slate-400">
              WASD / Arrows Drive • C View • R Reset
            </div>
          </div>
          <button
            onClick={() => setCameraMode('orbit')}
            className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-[11px] font-display font-semibold flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
            EXIT
          </button>
        </div>

        {/* Speed, Battery, Distance, Slope */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-950/75 border border-orange-500/25 p-2.5">
            <div className="text-[9px] font-mono-tech text-slate-400">SPEED</div>
            <div className="font-mono-tech font-bold text-xl text-white">
              {roverTelemetry.speedKmh.toFixed(1)}
              <span className="text-[10px] text-orange-400 ml-1">km/h</span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/75 border border-orange-500/25 p-2.5">
            <div className="text-[9px] font-mono-tech text-slate-400 flex items-center justify-between">
              <span>BATTERY</span>
              {roverTelemetry.charging && (
                <BatteryCharging className="w-3 h-3 text-emerald-400" />
              )}
            </div>
            <div className="font-mono-tech font-bold text-xl text-emerald-300">
              {Math.round(roverTelemetry.battery)}%
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-400 to-emerald-400 transition-all"
                style={{ width: `${roverTelemetry.battery}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/75 border border-orange-500/25 p-2.5">
            <div className="text-[9px] font-mono-tech text-slate-400">DISTANCE</div>
            <div className="font-mono-tech font-bold text-lg text-cyan-300">{distLabel}</div>
            <div className="text-[9px] font-mono-tech text-slate-400">
              SLOPE {roverTelemetry.pitchDeg.toFixed(0)}°
            </div>
          </div>
        </div>

        {/* Rover Controls Row + Touch D-Pad */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={cycleRoverCameraView}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/85 hover:bg-cyan-500/20 border border-cyan-500/35 text-cyan-300 text-[11px] font-display font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              CAM: {roverCameraView.toUpperCase()} (C)
            </button>

            <button
              onClick={toggleRoverHeadlights}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-display font-semibold flex items-center gap-1 cursor-pointer ${
                roverTelemetry.headlightsOn
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-slate-800/85 border-slate-700 text-slate-400'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              LIGHTS
            </button>

            <button
              onClick={resetRover}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/85 hover:bg-orange-500/20 border border-slate-700 text-slate-200 text-[11px] font-display font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              RESET (R)
            </button>
          </div>

          {/* Touch & Mouse Driving D-Pad */}
          <div className="grid grid-cols-3 gap-1 w-28 shrink-0">
            <div />
            <button
              {...bindDrive('forward')}
              aria-label="Drive Forward"
              className="p-2 rounded-lg bg-slate-800 hover:bg-orange-500/30 active:bg-orange-500 active:text-slate-950 border border-orange-400/40 flex justify-center cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <div />
            <button
              {...bindDrive('left')}
              aria-label="Turn Left"
              className="p-2 rounded-lg bg-slate-800 hover:bg-orange-500/30 active:bg-orange-500 active:text-slate-950 border border-orange-400/40 flex justify-center cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              {...bindDrive('backward')}
              aria-label="Reverse"
              className="p-2 rounded-lg bg-slate-800 hover:bg-orange-500/30 active:bg-orange-500 active:text-slate-950 border border-orange-400/40 flex justify-center cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              {...bindDrive('right')}
              aria-label="Turn Right"
              className="p-2 rounded-lg bg-slate-800 hover:bg-orange-500/30 active:bg-orange-500 active:text-slate-950 border border-orange-400/40 flex justify-center cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

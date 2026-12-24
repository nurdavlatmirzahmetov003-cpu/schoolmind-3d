import { useState } from 'react';
import { Radar, ChevronDown, ChevronUp } from 'lucide-react';
import { BUILDINGS, PATHWAY_SEGMENTS } from '../../data/colonyData';
import { useColonyStore } from '../../store/useColonyStore';

export function ColonyMinimap() {
  const selectedBuildingId = useColonyStore((s) => s.selectedBuildingId);
  const cameraMode = useColonyStore((s) => s.cameraMode);
  const roverTelemetry = useColonyStore((s) => s.roverTelemetry);
  const cameraTracker = useColonyStore((s) => s.cameraTracker);
  const selectBuilding = useColonyStore((s) => s.selectBuilding);
  const setCameraMode = useColonyStore((s) => s.setCameraMode);

  const [mobileOpen, setMobileOpen] = useState(false);

  // Map world coordinates [-85..85] into SVG [0..164]
  const size = 164;
  const worldSpan = 168;
  const toSvg = (val: number) => ((val + worldSpan / 2) / worldSpan) * size;

  const camX = Math.max(8, Math.min(size - 8, toSvg(cameraTracker.x)));
  const camY = Math.max(8, Math.min(size - 8, toSvg(cameraTracker.z)));
  const camDeg = (-cameraTracker.yaw * 180) / Math.PI + 180;

  const rovX = Math.max(8, Math.min(size - 8, toSvg(roverTelemetry.x)));
  const rovY = Math.max(8, Math.min(size - 8, toSvg(roverTelemetry.z)));
  const rovDeg = (-roverTelemetry.yaw * 180) / Math.PI + 180;

  return (
    <div className="pointer-events-auto flex flex-col items-start">
      {/* Mobile Compact Toggle Pill */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="sm:hidden hud-panel px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-[10px] font-mono-tech text-cyan-300 mb-1.5 cursor-pointer"
      >
        <Radar className="w-3.5 h-3.5 text-cyan-400" />
        <span>RADAR MAP</span>
        {mobileOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <div
        className={`${
          mobileOpen ? 'flex' : 'hidden sm:flex'
        } flex-col hud-panel hud-brackets holo-scanlines rounded-xl p-2.5 w-[190px] shadow-2xl`}
      >
        <div className="flex items-center justify-between text-[9px] font-mono-tech text-cyan-300/90 tracking-widest mb-1.5">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-hud-pulse" />
            COLONY RADAR
          </span>
          <span className="text-orange-400">CLICK NODES</span>
        </div>

        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-[154px] rounded-lg bg-[#060a13]/95 border border-cyan-500/25 overflow-hidden"
        >
          <defs>
            <linearGradient id="radarSweepGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(0,240,255,0.26)" />
              <stop offset="100%" stopColor="rgba(0,240,255,0)" />
            </linearGradient>
          </defs>

          {/* Radar concentric rings & crosshairs */}
          <circle cx={size / 2} cy={size / 2} r={26} fill="none" stroke="rgba(0,240,255,0.12)" />
          <circle cx={size / 2} cy={size / 2} r={54} fill="none" stroke="rgba(0,240,255,0.12)" />
          <circle cx={size / 2} cy={size / 2} r={76} fill="none" stroke="rgba(0,240,255,0.08)" />
          <line x1={size / 2} y1={0} x2={size / 2} y2={size} stroke="rgba(0,240,255,0.08)" />
          <line x1={0} y1={size / 2} x2={size} y2={size / 2} stroke="rgba(0,240,255,0.08)" />

          {/* Subtle Rotating Radar Sweep */}
          <g transform={`translate(${size / 2}, ${size / 2})`}>
            <path d="M0,0 L0,-78 A78,78 0 0,1 52,-58 Z" fill="url(#radarSweepGrad)">
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0"
                to="360"
                dur="7s"
                repeatCount="indefinite"
              />
            </path>
          </g>

          {/* Colony Pathways */}
          {PATHWAY_SEGMENTS.map((seg, i) => (
            <line
              key={i}
              x1={toSvg(seg.from[0])}
              y1={toSvg(seg.from[1])}
              x2={toSvg(seg.to[0])}
              y2={toSvg(seg.to[1])}
              stroke={seg.pressurized ? 'rgba(0,240,255,0.5)' : 'rgba(255,107,44,0.35)'}
              strokeWidth={seg.pressurized ? 2.2 : 1.4}
              strokeDasharray={seg.pressurized ? undefined : '2 2'}
            />
          ))}

          {/* Clickable Building Markers */}
          {BUILDINGS.map((b) => {
            const bx = toSvg(b.position[0]);
            const by = toSvg(b.position[2]);
            const isSel = selectedBuildingId === b.id;
            return (
              <g
                key={b.id}
                onClick={() => selectBuilding(b.id, true)}
                className="cursor-pointer"
              >
                {isSel && (
                  <circle
                    cx={bx}
                    cy={by}
                    r={8.8}
                    fill="rgba(0,240,255,0.14)"
                    stroke="#00f0ff"
                    strokeWidth={1.3}
                  />
                )}
                <circle
                  cx={bx}
                  cy={by}
                  r={b.id === 'command' ? 5.4 : 4.2}
                  fill={b.colorHex}
                  stroke="#09101d"
                  strokeWidth={0.9}
                  opacity={0.95}
                />
                <title>{b.name} — Click to focus</title>
              </g>
            );
          })}

          {/* Camera View Frustum Cone & Ping */}
          <g transform={`translate(${camX}, ${camY}) rotate(${camDeg})`}>
            <polygon points="0,0 -9,-18 9,-18" fill="rgba(56,189,248,0.22)" />
            <circle cx={0} cy={0} r={3.1} fill="#38bdf8" stroke="#ffffff" strokeWidth={0.9} />
          </g>

          {/* Clickable Mars Rover Live Triangle */}
          <g
            transform={`translate(${rovX}, ${rovY}) rotate(${rovDeg})`}
            onClick={() => setCameraMode(cameraMode === 'rover' ? 'orbit' : 'rover')}
            className="cursor-pointer"
          >
            <polygon points="0,-5.5 4.0,4.2 -4.0,4.2" fill="#ff6b2c" stroke="#fff" strokeWidth={0.8} />
            <title>Pathfinder-99 Rover — Click to drive</title>
          </g>
        </svg>

        <div className="mt-1.5 flex items-center justify-between text-[9px] font-mono-tech text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" /> CAM
          </span>
          <button
            onClick={() => setCameraMode('rover')}
            className="flex items-center gap-1 hover:text-orange-300 cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-orange-500 inline-block" /> ROVER
          </button>
          <span className="text-cyan-300">8 SECTORS</span>
        </div>
      </div>
    </div>
  );
}

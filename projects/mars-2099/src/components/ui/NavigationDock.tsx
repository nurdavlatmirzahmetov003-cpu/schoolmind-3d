import { useState } from 'react';
import {
  Compass,
  RotateCw,
  DoorOpen,
  Car,
  CloudSun,
  RotateCcw,
  Footprints,
  Orbit,
} from 'lucide-react';
import { useColonyStore } from '../../store/useColonyStore';
import { BUILDINGS } from '../../data/colonyData';
import { EnterableBuildingId } from '../../types/colony';

export function NavigationDock() {
  const cameraMode = useColonyStore((s) => s.cameraMode);
  const autoTurntable = useColonyStore((s) => s.autoTurntable);
  const enteredBuildingId = useColonyStore((s) => s.enteredBuildingId);
  const selectedBuildingId = useColonyStore((s) => s.selectedBuildingId);
  const activeNavPanel = useColonyStore((s) => s.activeNavPanel);

  const setCameraMode = useColonyStore((s) => s.setCameraMode);
  const setAutoTurntable = useColonyStore((s) => s.setAutoTurntable);
  const enterBuilding = useColonyStore((s) => s.enterBuilding);
  const exitBuilding = useColonyStore((s) => s.exitBuilding);
  const setActiveNavPanel = useColonyStore((s) => s.setActiveNavPanel);
  const resetCameraOverview = useColonyStore((s) => s.resetCameraOverview);

  const [showBaseMenu, setShowBaseMenu] = useState(false);

  const enterableBuildings = BUILDINGS.filter((b) => b.supportsInterior);

  const handleExploreClick = () => {
    setShowBaseMenu(false);
    setActiveNavPanel('none');
    if (cameraMode === 'fps') {
      setCameraMode('orbit');
    } else {
      setCameraMode('fps');
    }
  };

  const handle360Click = () => {
    setShowBaseMenu(false);
    if (enteredBuildingId) exitBuilding();
    if (cameraMode !== 'orbit') {
      setCameraMode('orbit');
      setAutoTurntable(true);
    } else {
      setAutoTurntable(!autoTurntable);
    }
  };

  const handleEnterBaseClick = () => {
    setActiveNavPanel('none');
    if (enteredBuildingId) {
      setShowBaseMenu(!showBaseMenu);
      return;
    }
    const sel = BUILDINGS.find((b) => b.id === selectedBuildingId && b.supportsInterior);
    if (sel && !showBaseMenu) {
      enterBuilding(sel.id as EnterableBuildingId);
      setShowBaseMenu(false);
    } else {
      setShowBaseMenu(!showBaseMenu);
    }
  };

  const handleDriveRoverClick = () => {
    setShowBaseMenu(false);
    setActiveNavPanel('none');
    setCameraMode(cameraMode === 'rover' ? 'orbit' : 'rover');
  };

  const handleEnvironmentClick = () => {
    setShowBaseMenu(false);
    setActiveNavPanel(activeNavPanel === 'environment' ? 'none' : 'environment');
  };

  return (
    <div className="w-full flex flex-col items-center gap-2">
      {/* Enter Base Quick Selector Popover */}
      {showBaseMenu && (
        <div className="pointer-events-auto hud-panel rounded-xl p-2 flex flex-wrap items-center justify-center gap-1.5 border border-cyan-400/40 shadow-xl">
          <span className="text-[10px] font-mono-tech text-cyan-300 px-2 uppercase tracking-wider">
            SELECT INTERIOR:
          </span>
          {enterableBuildings.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                enterBuilding(b.id as EnterableBuildingId);
                setShowBaseMenu(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-display font-semibold tracking-wide transition-all cursor-pointer ${
                enteredBuildingId === b.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-cyan-500/20 hover:text-cyan-300 border border-slate-700'
              }`}
            >
              {b.name}
            </button>
          ))}
          {enteredBuildingId && (
            <button
              onClick={() => {
                exitBuilding();
                setShowBaseMenu(false);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-display font-semibold bg-orange-500/20 border border-orange-400/50 text-orange-300 hover:bg-orange-500/30 cursor-pointer"
            >
              EXIT TO SURFACE
            </button>
          )}
        </div>
      )}

      {/* Main 6-Button Futuristic Control Dock */}
      <nav
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-auto hud-panel hud-brackets rounded-2xl p-1.5 flex flex-wrap md:flex-nowrap items-center justify-center gap-1 lg:gap-1.5 max-w-full shadow-2xl"
      >
        {/* 1. EXPLORE COLONY */}
        <button
          onClick={handleExploreClick}
          className={`px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider transition-all cursor-pointer ${
            cameraMode === 'fps'
              ? 'bg-cyan-500 text-slate-950 shadow-[0_0_18px_rgba(0,240,255,0.45)]'
              : 'bg-slate-900/65 text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 border border-slate-700/70'
          }`}
        >
          {cameraMode === 'fps' ? (
            <Footprints className="w-3.5 h-3.5 text-slate-950 shrink-0" />
          ) : (
            <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          )}
          <span>EXPLORE COLONY</span>
        </button>

        {/* 2. 360° VIEW */}
        <button
          onClick={handle360Click}
          className={`px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider transition-all cursor-pointer ${
            cameraMode === 'orbit' && autoTurntable
              ? 'bg-cyan-500 text-slate-950 shadow-[0_0_18px_rgba(0,240,255,0.45)]'
              : cameraMode === 'orbit'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/45'
                : 'bg-slate-900/65 text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-300 border border-slate-700/70'
          }`}
        >
          {autoTurntable ? (
            <RotateCw className="w-3.5 h-3.5 text-slate-950 animate-spin shrink-0" />
          ) : (
            <Orbit className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          )}
          <span>360° VIEW</span>
        </button>

        {/* 3. ENTER BASE */}
        <button
          onClick={handleEnterBaseClick}
          className={`px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider transition-all cursor-pointer ${
            enteredBuildingId
              ? 'bg-emerald-500 text-slate-950 shadow-[0_0_18px_rgba(34,197,94,0.45)]'
              : 'bg-slate-900/65 text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 border border-slate-700/70'
          }`}
        >
          <DoorOpen
            className={`w-3.5 h-3.5 shrink-0 ${
              enteredBuildingId ? 'text-slate-950' : 'text-emerald-400'
            }`}
          />
          <span>ENTER BASE</span>
        </button>

        {/* 4. DRIVE ROVER */}
        <button
          onClick={handleDriveRoverClick}
          className={`px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider transition-all cursor-pointer ${
            cameraMode === 'rover'
              ? 'bg-orange-500 text-slate-950 shadow-[0_0_18px_rgba(249,115,22,0.5)]'
              : 'bg-slate-900/65 text-slate-200 hover:bg-orange-500/15 hover:text-orange-300 border border-slate-700/70'
          }`}
        >
          <Car
            className={`w-3.5 h-3.5 shrink-0 ${
              cameraMode === 'rover' ? 'text-slate-950' : 'text-orange-400'
            }`}
          />
          <span>DRIVE ROVER</span>
        </button>

        {/* 5. ENVIRONMENT */}
        <button
          onClick={handleEnvironmentClick}
          className={`px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider transition-all cursor-pointer ${
            activeNavPanel === 'environment'
              ? 'bg-amber-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
              : 'bg-slate-900/65 text-slate-200 hover:bg-amber-500/15 hover:text-amber-300 border border-slate-700/70'
          }`}
        >
          <CloudSun
            className={`w-3.5 h-3.5 shrink-0 ${
              activeNavPanel === 'environment' ? 'text-slate-950' : 'text-amber-400'
            }`}
          />
          <span>ENVIRONMENT</span>
        </button>

        {/* 6. RESET CAMERA */}
        <button
          onClick={() => {
            setShowBaseMenu(false);
            setActiveNavPanel('none');
            resetCameraOverview();
          }}
          className="px-2 lg:px-3.5 py-2 rounded-xl flex items-center gap-1 lg:gap-1.5 whitespace-nowrap text-[10px] lg:text-xs font-display font-bold tracking-wide lg:tracking-wider bg-slate-900/65 text-slate-200 hover:bg-slate-800 hover:text-cyan-300 border border-slate-700/70 transition-all cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>RESET CAMERA</span>
        </button>
      </nav>
    </div>
  );
}

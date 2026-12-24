import { MarsColonyScene } from './components/scene/MarsColonyScene';
import { IntroScreen } from './components/ui/IntroScreen';
import { TopTelemetryBar } from './components/ui/TopTelemetryBar';
import { NavigationDock } from './components/ui/NavigationDock';
import { ColonyMinimap } from './components/ui/ColonyMinimap';
import { BuildingInfoPanel } from './components/ui/BuildingInfoPanel';
import { EnvironmentPanel } from './components/ui/EnvironmentPanel';
import { RoverDashboard } from './components/ui/RoverDashboard';
import { TechCodexModal } from './components/ui/TechCodexModal';
import { PhotoModeBar } from './components/ui/PhotoModeBar';
import { useColonyStore } from './store/useColonyStore';

export function App() {
  const showIntro = useColonyStore((s) => s.showIntro);
  const photoMode = useColonyStore((s) => s.photoMode);
  const cameraMode = useColonyStore((s) => s.cameraMode);
  const setCameraMode = useColonyStore((s) => s.setCameraMode);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#080406]">
      {/* Real-Time Interactive 3D Mars Colony Canvas */}
      <MarsColonyScene />

      {/* Opening Holographic Mars Planet Intro Screen */}
      <IntroScreen />

      {/* Main Futuristic HUD (flow-aligned so top & bottom panels never collide at any viewport size) */}
      {!showIntro && !photoMode && (
        <>
          {/* Top HUD Stack: Telemetry Header + Below-Header Left Radar / Center Flyover / Right Info Panel */}
          <div className="pointer-events-none fixed top-0 left-0 right-0 z-30 p-2.5 sm:p-3.5 flex flex-col gap-2.5">
            <TopTelemetryBar />

            <div className="relative flex items-start justify-between gap-3">
              <ColonyMinimap />

              {cameraMode === 'flyover' && (
                <button
                  onClick={() => setCameraMode('orbit')}
                  className="pointer-events-auto mx-auto hud-panel px-4 py-2 rounded-full text-[11px] font-display font-semibold tracking-widest text-cyan-300 border border-cyan-400/45 hover:bg-cyan-500/20 cursor-pointer shadow-lg"
                >
                  ORBITAL APPROACH FLYOVER • CLICK TO TAKE 360° CONTROL
                </button>
              )}

              <BuildingInfoPanel />
            </div>
          </div>

          {/* Bottom HUD Stack: Active Context Deck (Environment / Rover / EVA) + Main 6-Button Navigation Dock */}
          <div className="pointer-events-none fixed bottom-2.5 sm:bottom-3.5 left-0 right-0 z-30 px-2.5 sm:px-3.5 flex flex-col gap-2">
            <div className="w-full flex items-end justify-between gap-3">
              <RoverDashboard />
              <EnvironmentPanel />
            </div>
            <NavigationDock />
          </div>

          <TechCodexModal />
        </>
      )}

      {/* Photo Mode Minimal Controls */}
      {!showIntro && <PhotoModeBar />}
    </main>
  );
}

export default App;

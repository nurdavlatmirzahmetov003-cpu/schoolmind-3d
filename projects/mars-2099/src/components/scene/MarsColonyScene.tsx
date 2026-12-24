import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { MarsEnvironment } from './MarsEnvironment';
import { MarsTerrain } from './MarsTerrain';
import { ColonyPathways } from './ColonyPathways';
import { CommandDome } from './buildings/CommandDome';
import { ResearchLab } from './buildings/ResearchLab';
import { GreenhouseDome } from './buildings/GreenhouseDome';
import { ColonyFacilities } from './buildings/ColonyFacilities';
import { AutonomousDrones } from './AutonomousDrones';
import { MarsRover } from './MarsRover';
import { CameraRig } from './CameraRig';
import { DEFAULT_OVERVIEW_CAM, useColonyStore } from '../../store/useColonyStore';

export function MarsColonyScene() {
  const selectBuilding = useColonyStore((s) => s.selectBuilding);

  return (
    <div id="mars-colony-canvas" className="fixed inset-0 z-0 w-full h-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: DEFAULT_OVERVIEW_CAM,
          fov: 48,
          near: 0.25,
          far: 550,
        }}
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        onPointerMissed={() => {
          const state = useColonyStore.getState();
          if (state.cameraMode === 'orbit' && state.selectedBuildingId) {
            selectBuilding(null, false);
          }
        }}
      >
        <Suspense fallback={null}>
          <MarsEnvironment />
          <MarsTerrain />
          <ColonyPathways />
          <CommandDome />
          <ResearchLab />
          <GreenhouseDome />
          <ColonyFacilities />
          <AutonomousDrones />
          <MarsRover />
          <CameraRig />
        </Suspense>
      </Canvas>
    </div>
  );
}

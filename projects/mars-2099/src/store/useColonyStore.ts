import { create } from 'zustand';
import {
  BuildingId,
  CameraMode,
  EnterableBuildingId,
  InteriorInteractiveNode,
  RoverCameraView,
  RoverTelemetry,
  SpacecraftPhase,
  WeatherMode,
} from '../types/colony';
import { BUILDINGS } from '../data/colonyData';
import { audioEngine } from '../utils/audioEngine';

export interface CameraGoal {
  position: [number, number, number];
  target: [number, number, number];
  instant?: boolean;
  nonce: number;
}

interface ColonyState {
  // Intro & overlays
  showIntro: boolean;
  photoMode: boolean;
  infoMode: boolean;
  activeNavPanel: 'none' | 'environment' | 'buildings';
  audioMuted: boolean;

  // Camera & selection
  cameraMode: CameraMode;
  autoTurntable: boolean;
  cameraGoal: CameraGoal;
  selectedBuildingId: BuildingId | null;
  enteredBuildingId: EnterableBuildingId | null;
  activeInteriorNode: InteriorInteractiveNode | null;

  // Interior interactive states
  greenhouseIrrigationOn: boolean;
  commandHoloMode: number; // 0: Terrain, 1: Orbitals, 2: Grid
  labLaserScanning: boolean;
  airlockDoorOpen: boolean;

  // Environment & Spacecraft
  weatherMode: WeatherMode;
  sunTimeHours: number; // 0..24
  autoSunCycle: boolean;
  ambientIntensity: number; // 0.2..1.75
  spacecraftPhase: SpacecraftPhase;
  spacecraftProgress: number; // 0..1 animation progress

  // Rover controls & telemetry
  roverCameraView: RoverCameraView;
  roverResetNonce: number;
  roverTelemetry: RoverTelemetry;
  roverInput: {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
  };
  fpsInput: {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
  };

  // Minimap live camera tracking
  cameraTracker: { x: number; z: number; yaw: number };

  // Actions
  dismissIntro: (startFlyover?: boolean) => void;
  toggleAudio: () => void;
  setPhotoMode: (val: boolean) => void;
  setInfoMode: (val: boolean) => void;
  setActiveNavPanel: (panel: 'none' | 'environment' | 'buildings') => void;

  setWeatherMode: (mode: WeatherMode) => void;
  setSunTimeHours: (hours: number) => void;
  setAutoSunCycle: (auto: boolean) => void;
  setAmbientIntensity: (val: number) => void;
  triggerSpacecraftSequence: () => void;
  triggerSpacecraftLanding: (focusPad?: boolean) => void;
  setSpacecraftState: (phase: SpacecraftPhase, progress: number) => void;

  selectBuilding: (id: BuildingId | null, moveCamera?: boolean) => void;
  enterBuilding: (id: EnterableBuildingId) => void;
  exitBuilding: () => void;
  setActiveInteriorNode: (node: InteriorInteractiveNode | null) => void;
  triggerInteriorAction: (action: InteriorInteractiveNode['actionType']) => void;

  setCameraMode: (mode: CameraMode) => void;
  setAutoTurntable: (val: boolean) => void;
  resetCameraOverview: () => void;
  flyToPosition: (position: [number, number, number], target: [number, number, number]) => void;

  cycleRoverCameraView: () => void;
  resetRover: () => void;
  toggleRoverHeadlights: () => void;
  setRoverTelemetry: (partial: Partial<RoverTelemetry>) => void;
  setRoverInput: (key: keyof ColonyState['roverInput'], pressed: boolean) => void;
  setFpsInput: (key: keyof ColonyState['fpsInput'], pressed: boolean) => void;
  setCameraTracker: (x: number, z: number, yaw: number) => void;
}

export const DEFAULT_OVERVIEW_CAM: [number, number, number] = [56, 36, 68];
export const DEFAULT_OVERVIEW_TARGET: [number, number, number] = [0, 3, 2];

// Parked right inside the open Rover Garage Hangar ([0, 0, 30]) on the inductive charging pad!
export const INITIAL_ROVER_POSE = {
  x: 0,
  y: 0,
  z: 31.2,
  yaw: 0,
};

export const useColonyStore = create<ColonyState>((set, get) => ({
  showIntro: true,
  photoMode: false,
  infoMode: false,
  activeNavPanel: 'none',
  audioMuted: true,

  cameraMode: 'orbit',
  autoTurntable: false,
  cameraGoal: {
    position: DEFAULT_OVERVIEW_CAM,
    target: DEFAULT_OVERVIEW_TARGET,
    nonce: 0,
  },
  selectedBuildingId: null,
  enteredBuildingId: null,
  activeInteriorNode: null,

  greenhouseIrrigationOn: true,
  commandHoloMode: 0,
  labLaserScanning: true,
  airlockDoorOpen: false,

  weatherMode: 'clear',
  sunTimeHours: 13.5,
  autoSunCycle: false,
  ambientIntensity: 1.0,
  spacecraftPhase: 'landed',
  spacecraftProgress: 0,

  roverCameraView: 'chase',
  roverResetNonce: 0,
  roverTelemetry: {
    x: INITIAL_ROVER_POSE.x,
    y: INITIAL_ROVER_POSE.y,
    z: INITIAL_ROVER_POSE.z,
    yaw: INITIAL_ROVER_POSE.yaw,
    speedKmh: 0,
    battery: 98,
    distanceMeters: 0,
    pitchDeg: 0,
    headlightsOn: true,
    charging: true,
  },
  roverInput: { forward: false, backward: false, left: false, right: false },
  fpsInput: { forward: false, backward: false, left: false, right: false },
  cameraTracker: { x: 56, z: 68, yaw: 0 },

  dismissIntro: (startFlyover = true) => {
    audioEngine.playUiClick(780);
    set((state) => ({
      showIntro: false,
      cameraMode: startFlyover ? 'flyover' : 'orbit',
      // Trigger dramatic Ares-IX retro-propulsive landing during the opening flyover!
      spacecraftPhase: startFlyover ? 'descending' : 'landed',
      spacecraftProgress: startFlyover ? 0.12 : 0,
      cameraGoal: {
        position: DEFAULT_OVERVIEW_CAM,
        target: DEFAULT_OVERVIEW_TARGET,
        nonce: state.cameraGoal.nonce + 1,
      },
    }));
  },

  toggleAudio: () => {
    const nextMuted = !get().audioMuted;
    audioEngine.setMuted(nextMuted);
    if (!nextMuted) audioEngine.playUiClick(820);
    set({ audioMuted: nextMuted });
  },

  setPhotoMode: (val) => {
    audioEngine.playUiClick(val ? 920 : 620);
    set({ photoMode: val, infoMode: false, activeNavPanel: 'none' });
  },

  setInfoMode: (val) => {
    audioEngine.playUiClick(720);
    set({ infoMode: val, activeNavPanel: val ? 'none' : get().activeNavPanel });
  },

  setActiveNavPanel: (panel) => {
    audioEngine.playUiClick(660);
    set({ activeNavPanel: panel, infoMode: false });
  },

  setWeatherMode: (mode) => {
    audioEngine.playUiClick(740);
    let sunTimeHours = get().sunTimeHours;
    if (mode === 'clear' && (sunTimeHours > 17.5 || sunTimeHours < 7)) {
      sunTimeHours = 13.5;
    } else if (mode === 'sunset') {
      sunTimeHours = 18.2;
    } else if (mode === 'storm') {
      sunTimeHours = 15.0;
    }
    set({ weatherMode: mode, sunTimeHours, autoSunCycle: false });
  },

  setSunTimeHours: (hours) => set({ sunTimeHours: ((hours % 24) + 24) % 24 }),
  setAutoSunCycle: (auto) => {
    audioEngine.playUiClick(700);
    set({ autoSunCycle: auto });
  },
  setAmbientIntensity: (val) => set({ ambientIntensity: val }),

  triggerSpacecraftSequence: () => {
    const phase = get().spacecraftPhase;
    audioEngine.playUiClick(880);
    if (phase === 'landed') {
      set({ spacecraftPhase: 'launching', spacecraftProgress: 0 });
    } else if (phase === 'orbiting') {
      set({ spacecraftPhase: 'descending', spacecraftProgress: 0 });
    }
  },

  triggerSpacecraftLanding: (focusPad = false) => {
    audioEngine.playUiClick(920);
    if (focusPad) {
      const pad = BUILDINGS.find((b) => b.id === 'launchpad');
      if (pad) {
        set((state) => ({
          spacecraftPhase: 'descending',
          spacecraftProgress: 0,
          cameraMode: 'orbit',
          enteredBuildingId: null,
          selectedBuildingId: 'launchpad',
          cameraGoal: {
            position: [pad.position[0] + 26, 18, pad.position[2] + 30],
            target: [pad.position[0], 9, pad.position[2]],
            nonce: state.cameraGoal.nonce + 1,
          },
        }));
        return;
      }
    }
    set({ spacecraftPhase: 'descending', spacecraftProgress: 0 });
  },

  setSpacecraftState: (phase, progress) =>
    set({ spacecraftPhase: phase, spacecraftProgress: progress }),

  selectBuilding: (id, moveCamera = true) => {
    if (!id) {
      set({ selectedBuildingId: null });
      return;
    }
    const b = BUILDINGS.find((item) => item.id === id);
    if (!b) return;
    audioEngine.playUiClick(760);

    if (moveCamera) {
      const target: [number, number, number] = [
        b.position[0] + b.cameraTargetOffset[0],
        b.position[1] + b.cameraTargetOffset[1],
        b.position[2] + b.cameraTargetOffset[2],
      ];
      const position: [number, number, number] = [
        b.position[0] + b.cameraFocusOffset[0],
        b.position[1] + b.cameraFocusOffset[1],
        b.position[2] + b.cameraFocusOffset[2],
      ];
      set((state) => ({
        selectedBuildingId: id,
        enteredBuildingId: null,
        activeInteriorNode: null,
        cameraMode: 'orbit',
        autoTurntable: false,
        cameraGoal: { position, target, nonce: state.cameraGoal.nonce + 1 },
      }));
    } else {
      set({ selectedBuildingId: id });
    }
  },

  enterBuilding: (id) => {
    const b = BUILDINGS.find((item) => item.id === id);
    if (!b || !b.supportsInterior || !b.interiorCenter || !b.interiorEntryPosition) return;
    audioEngine.playAirlockCycle();
    set((state) => ({
      selectedBuildingId: id,
      enteredBuildingId: id,
      activeInteriorNode: b.interactives?.[0] ?? null,
      airlockDoorOpen: true,
      cameraMode: 'interior',
      autoTurntable: false,
      activeNavPanel: 'none',
      infoMode: false,
      cameraGoal: {
        position: b.interiorEntryPosition!,
        target: [b.interiorCenter![0], 1.85, b.interiorCenter![2] - 1.5],
        nonce: state.cameraGoal.nonce + 1,
      },
    }));
  },

  exitBuilding: () => {
    const current = get().enteredBuildingId;
    audioEngine.playAirlockCycle();
    const b = BUILDINGS.find((item) => item.id === current);
    if (b) {
      const target: [number, number, number] = [
        b.position[0] + b.cameraTargetOffset[0],
        b.position[1] + b.cameraTargetOffset[1],
        b.position[2] + b.cameraTargetOffset[2],
      ];
      const position: [number, number, number] = [
        b.position[0] + b.cameraFocusOffset[0],
        b.position[1] + b.cameraFocusOffset[1],
        b.position[2] + b.cameraFocusOffset[2],
      ];
      set((state) => ({
        enteredBuildingId: null,
        activeInteriorNode: null,
        airlockDoorOpen: false,
        cameraMode: 'orbit',
        cameraGoal: { position, target, nonce: state.cameraGoal.nonce + 1 },
      }));
    } else {
      set({
        enteredBuildingId: null,
        activeInteriorNode: null,
        airlockDoorOpen: false,
        cameraMode: 'orbit',
      });
    }
  },

  setActiveInteriorNode: (node) => {
    audioEngine.playUiClick(840);
    set({ activeInteriorNode: node });
  },

  triggerInteriorAction: (action) => {
    audioEngine.playUiClick(900);
    if (action === 'toggle-irrigation') {
      set((s) => ({ greenhouseIrrigationOn: !s.greenhouseIrrigationOn }));
    } else if (action === 'toggle-holo') {
      set((s) => ({ commandHoloMode: (s.commandHoloMode + 1) % 3 }));
    } else if (action === 'toggle-scan') {
      set((s) => ({ labLaserScanning: !s.labLaserScanning }));
    } else if (action === 'toggle-door') {
      audioEngine.playAirlockCycle();
      set((s) => ({ airlockDoorOpen: !s.airlockDoorOpen }));
    }
  },

  setCameraMode: (mode) => {
    audioEngine.playUiClick(720);
    if (mode !== 'interior' && get().enteredBuildingId) {
      set({ enteredBuildingId: null, activeInteriorNode: null, airlockDoorOpen: false });
    }
    if (mode === 'fps') {
      set((state) => ({
        cameraMode: 'fps',
        autoTurntable: false,
        selectedBuildingId: null,
        cameraGoal: {
          position: [0, 1.85, 22],
          target: [0, 2.2, 0],
          nonce: state.cameraGoal.nonce + 1,
        },
      }));
      return;
    }
    set({ cameraMode: mode, autoTurntable: mode === 'orbit' ? get().autoTurntable : false });
  },

  setAutoTurntable: (val) => {
    audioEngine.playUiClick(690);
    set({ autoTurntable: val });
  },

  resetCameraOverview: () => {
    audioEngine.playUiClick(640);
    set((state) => ({
      cameraMode: 'orbit',
      autoTurntable: false,
      selectedBuildingId: null,
      enteredBuildingId: null,
      activeInteriorNode: null,
      airlockDoorOpen: false,
      cameraGoal: {
        position: DEFAULT_OVERVIEW_CAM,
        target: DEFAULT_OVERVIEW_TARGET,
        nonce: state.cameraGoal.nonce + 1,
      },
    }));
  },

  flyToPosition: (position, target) => {
    set((state) => ({
      cameraMode: 'orbit',
      autoTurntable: false,
      enteredBuildingId: null,
      activeInteriorNode: null,
      cameraGoal: {
        position,
        target,
        nonce: state.cameraGoal.nonce + 1,
      },
    }));
  },

  cycleRoverCameraView: () => {
    audioEngine.playUiClick(820);
    const order: RoverCameraView[] = ['chase', 'mast', 'orbit'];
    const cur = get().roverCameraView;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    set({ roverCameraView: next });
  },

  resetRover: () => {
    audioEngine.playUiClick(600);
    set((state) => ({
      roverResetNonce: state.roverResetNonce + 1,
      roverTelemetry: {
        ...state.roverTelemetry,
        x: INITIAL_ROVER_POSE.x,
        y: INITIAL_ROVER_POSE.y,
        z: INITIAL_ROVER_POSE.z,
        yaw: INITIAL_ROVER_POSE.yaw,
        speedKmh: 0,
        battery: 100,
        pitchDeg: 0,
        charging: true,
      },
    }));
  },

  toggleRoverHeadlights: () => {
    audioEngine.playUiClick(780);
    set((state) => ({
      roverTelemetry: {
        ...state.roverTelemetry,
        headlightsOn: !state.roverTelemetry.headlightsOn,
      },
    }));
  },

  setRoverTelemetry: (partial) =>
    set((state) => ({
      roverTelemetry: { ...state.roverTelemetry, ...partial },
    })),

  setRoverInput: (key, pressed) =>
    set((state) => ({
      roverInput: { ...state.roverInput, [key]: pressed },
    })),

  setFpsInput: (key, pressed) =>
    set((state) => ({
      fpsInput: { ...state.fpsInput, [key]: pressed },
    })),

  setCameraTracker: (x, z, yaw) => set({ cameraTracker: { x, z, yaw } }),
}));

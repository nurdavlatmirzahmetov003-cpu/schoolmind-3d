export type BuildingId =
  | 'command'
  | 'lab'
  | 'greenhouse'
  | 'solar'
  | 'launchpad'
  | 'garage'
  | 'comms'
  | 'moxie';

export type EnterableBuildingId = 'command' | 'lab' | 'greenhouse';

export type WeatherMode = 'clear' | 'sunset' | 'storm';

export type CameraMode = 'flyover' | 'orbit' | 'fps' | 'interior' | 'rover';

export type RoverCameraView = 'chase' | 'mast' | 'orbit';

export type SpacecraftPhase = 'landed' | 'launching' | 'orbiting' | 'descending';

export interface InteriorInteractiveNode {
  id: string;
  label: string;
  subtitle: string;
  description: string;
  metrics: { label: string; value: string; accent?: 'cyan' | 'amber' | 'emerald' }[];
  actionLabel?: string;
  actionType?: 'toggle-irrigation' | 'toggle-holo' | 'toggle-scan' | 'toggle-door';
}

export interface BuildingDefinition {
  id: BuildingId;
  name: string;
  code: string;
  category: string;
  position: [number, number, number];
  footprintRadius: number;
  cameraFocusOffset: [number, number, number];
  cameraTargetOffset: [number, number, number];
  supportsInterior: boolean;
  interiorEntryPosition?: [number, number, number];
  interiorCenter?: [number, number, number];
  interiorRadius?: number;
  purpose: string;
  status: string;
  statusLevel: 'OPTIMAL' | 'ACTIVE' | 'STANDBY';
  specs: { label: string; value: string }[];
  colorHex: string;
  interactives?: InteriorInteractiveNode[];
}

export interface TechArticle {
  id: string;
  title: string;
  subtitle: string;
  buildingId: BuildingId;
  tag: string;
  summary: string;
  details: string[];
  metrics: { label: string; value: string }[];
}

export interface RoverTelemetry {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedKmh: number;
  battery: number;
  distanceMeters: number;
  pitchDeg: number;
  headlightsOn: boolean;
  charging: boolean;
}

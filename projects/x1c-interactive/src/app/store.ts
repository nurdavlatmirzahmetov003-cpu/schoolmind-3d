import { create } from 'zustand';
import { UI, type UIKey, type L, type Lang } from '../data/i18n';
import type { CameraPresetId, PartId } from '../data/components';
import type { MaterialId } from '../data/materials';
import { MATERIAL_MAP } from '../data/materials';
import type { ObjectId } from '../simulation/objects';
import type { Phase } from '../simulation/engine';

export type ShellMode = 'solid' | 'xray' | 'hidden';
export type PageId = 'overview' | 'disassembly' | 'lesson' | 'lab' | 'materials' | 'ecosystem';

const PAGES: PageId[] = ['overview', 'disassembly', 'lesson', 'lab', 'materials', 'ecosystem'];

const initialPage = (): PageId => {
  if (typeof window === 'undefined') return 'overview';
  const h = window.location.hash.replace(/^#\/?/, '') as PageId;
  return PAGES.includes(h) ? h : 'overview';
};

export const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const savedLang = (() => {
  try {
    const v = localStorage.getItem('x1c-lang');
    return v === 'kk' || v === 'ru' || v === 'en' ? v : null;
  } catch {
    return null;
  }
})();

export interface LayerVis {
  shell: boolean;
  glass: boolean;
  motion: boolean;
  bed: boolean;
  filament: boolean;
}

export const ALL_LAYERS_ON: LayerVis = {
  shell: true,
  glass: true,
  motion: true,
  bed: true,
  filament: true,
};

export interface SimSnapshot {
  phase: Phase;
  running: boolean;
  progress: number;
  layer: number;
  totalLayers: number;
  nozzle: number;
  bed: number;
  elapsed: number;
  phaseProgress: number;
}

interface AppState {
  page: PageId;
  lang: Lang;
  lite: boolean;
  reducedMotion: boolean;

  // 3D viewer state
  doorOpen: boolean;
  topOpen: boolean;
  shellMode: ShellMode;
  disassembly: number; // 0..6
  hotspots: boolean;   // subtle pin dots only — never overlapping text pileups
  filamentRoute: boolean;
  selectedPart: PartId | null;
  hoveredPart: PartId | null;
  isolate: boolean;
  autoRotate: boolean;
  bigLabels: boolean;
  layerVis: LayerVis;

  // Interactive hardware states (used in Step-by-Step Practical Lesson)
  poweredOn: boolean;
  powerPlugged: boolean;
  wifiConnected: boolean;
  qrScreen: boolean;

  camera: {
    preset: CameraPresetId | null;
    custom?: { position: [number, number, number]; target: [number, number, number] };
    nonce: number;
  };
  modelSource: 'procedural' | 'glb';
  glbAvailable: boolean;

  // Print configuration
  objectId: ObjectId;
  materialId: MaterialId;
  color: string;
  layerHeight: number;
  demoSpeed: number;
  infill: number;
  nameText: string;
  showPath: boolean;
  showFinished: boolean;
  cutaway: boolean;
  viewMode: 'printed' | 'digital';

  sim: SimSnapshot;
  presentationOpen: boolean;

  set: (p: Partial<AppState>) => void;
  setPage: (page: PageId) => void;
  setLang: (l: Lang) => void;
  goCamera: (preset: CameraPresetId) => void;
  goCustomCamera: (position: [number, number, number], target: [number, number, number]) => void;
  selectPart: (id: PartId | null) => void;
  setMaterial: (id: MaterialId) => void;
  homeViewer: () => void;
}

export const useApp = create<AppState>((set, get) => ({
  page: initialPage(),
  lang: savedLang ?? 'kk',
  lite: false, // High-quality anti-aliased rendering ON by default!
  reducedMotion: prefersReducedMotion(),

  doorOpen: false,
  topOpen: false,
  shellMode: 'solid',
  disassembly: 0,
  hotspots: false,
  filamentRoute: false,
  selectedPart: null,
  hoveredPart: null,
  isolate: false,
  autoRotate: false,
  bigLabels: false,
  layerVis: { ...ALL_LAYERS_ON },

  poweredOn: true,
  powerPlugged: true,
  wifiConnected: true,
  qrScreen: false,

  camera: { preset: 'exterior', nonce: 0 },
  modelSource: 'procedural',
  glbAvailable: false,

  objectId: 'cube',
  materialId: 'PLA',
  color: MATERIAL_MAP.PLA.defaultColor,
  layerHeight: 0.2,
  demoSpeed: 1,
  infill: 15,
  nameText: 'X1C',
  showPath: true,
  showFinished: false,
  cutaway: false,
  viewMode: 'printed',

  sim: {
    phase: 'idle',
    running: false,
    progress: 0,
    layer: 0,
    totalLayers: 0,
    nozzle: 24,
    bed: 24,
    elapsed: 0,
    phaseProgress: 0,
  },

  presentationOpen: false,

  set: (p) => set(p),
  setPage: (page) => {
    try {
      window.history.replaceState(null, '', `#/${page}`);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    } catch {
      /* ignore */
    }
    const camDefault: CameraPresetId =
      page === 'lab' ? 'plate' : 'exterior';
    set({
      page,
      qrScreen: false,
      poweredOn: page === 'lesson' ? get().poweredOn : true,
      powerPlugged: page === 'lesson' ? get().powerPlugged : true,
      wifiConnected: page === 'lesson' ? get().wifiConnected : true,
      disassembly: page === 'disassembly' ? get().disassembly : 0,
      layerVis: { ...ALL_LAYERS_ON },
      isolate: false,
      shellMode: 'solid',
      camera: { preset: camDefault, nonce: get().camera.nonce + 1 },
    });
  },
  setLang: (lang) => {
    try {
      localStorage.setItem('x1c-lang', lang);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang;
    set({ lang });
  },
  goCamera: (preset) =>
    set({ camera: { preset, nonce: get().camera.nonce + 1 }, autoRotate: false }),
  goCustomCamera: (position, target) =>
    set({
      camera: { preset: null, custom: { position, target }, nonce: get().camera.nonce + 1 },
      autoRotate: false,
    }),
  selectPart: (id) => set({ selectedPart: id, isolate: id ? get().isolate : false }),
  setMaterial: (id) => set({ materialId: id }),
  homeViewer: () =>
    set({
      doorOpen: false,
      topOpen: false,
      shellMode: 'solid',
      disassembly: 0,
      hotspots: false,
      filamentRoute: false,
      selectedPart: null,
      isolate: false,
      poweredOn: true,
      powerPlugged: true,
      wifiConnected: true,
      qrScreen: false,
      layerVis: { ...ALL_LAYERS_ON },
      camera: { preset: 'exterior', nonce: get().camera.nonce + 1 },
    }),
}));

export const useT = () => {
  const lang = useApp((s) => s.lang);
  const t = (k: UIKey) => UI[k][lang];
  const tl = (l: L) => l[lang];
  return { t, tl, lang };
};

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Eye,
  Focus,
  GraduationCap,
  Home,
  Info,
  Keyboard,
  Layers,
  MapPin,
  PanelTopOpen,
  Play,
  PlayCircle,
  RefreshCw,
  Route,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useApp, useT, type ShellMode } from '../app/store';
import { PARTS, PART_MAP, type CameraPresetId, type PartId } from '../data/components';
import { SPECS } from '../data/content';
import { PrinterCanvas } from '../scene/PrinterCanvas';

const CAM_BUTTONS: {
  id: CameraPresetId;
  key: 'viewExterior' | 'viewFront' | 'viewInterior' | 'viewRear' | 'viewPlate' | 'viewToolhead';
}[] = [
  { id: 'exterior', key: 'viewExterior' },
  { id: 'front', key: 'viewFront' },
  { id: 'interior', key: 'viewInterior' },
  { id: 'rear', key: 'viewRear' },
  { id: 'plate', key: 'viewPlate' },
  { id: 'toolhead', key: 'viewToolhead' },
];

const NEXT_SHELL: Record<ShellMode, ShellMode> = {
  solid: 'xray',
  xray: 'hidden',
  hidden: 'solid',
};

// Logical exterior → interior → filament order so sequential walkthrough never jumps confusingly
const ORDERED_PARTS: PartId[] = [
  'body_shell',
  'glass_front_door',
  'glass_top',
  'touchscreen',
  'spool',
  'ptfe_tube',
  'build_plate',
  'z_axis',
  'motion_system',
  'print_head',
  'extruder',
  'nozzle',
  'fan_left',
  'chamber_fan',
  'chamber_camera',
  'frame',
];

export function HeroExplore() {
  const { t, tl } = useT();
  const doorOpen = useApp((s) => s.doorOpen);
  const topOpen = useApp((s) => s.topOpen);
  const shellMode = useApp((s) => s.shellMode);
  const pinDots = useApp((s) => s.hotspots);
  const filamentRoute = useApp((s) => s.filamentRoute);
  const selectedPart = useApp((s) => s.selectedPart);
  const isolate = useApp((s) => s.isolate);
  const autoRotate = useApp((s) => s.autoRotate);
  const camPreset = useApp((s) => s.camera.preset);
  const modelSource = useApp((s) => s.modelSource);
  const glbAvailable = useApp((s) => s.glbAvailable);
  const presentationOpen = useApp((s) => s.presentationOpen);

  const set = useApp((s) => s.set);
  const setPage = useApp((s) => s.setPage);
  const goCamera = useApp((s) => s.goCamera);
  const goCustomCamera = useApp((s) => s.goCustomCamera);
  const selectPart = useApp((s) => s.selectPart);
  const homeViewer = useApp((s) => s.homeViewer);

  const [glbHint, setGlbHint] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('./models/x1c.glb', { method: 'HEAD' })
      .then((r) => {
        const ct = r.headers.get('content-type') ?? '';
        if (alive && r.ok && !ct.includes('text/html')) set({ glbAvailable: true });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [set]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useApp.getState().presentationOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const st = useApp.getState();
      const k = e.key.toLowerCase();
      if (k === 'd') st.set({ doorOpen: !st.doorOpen });
      else if (k === 't') st.set({ topOpen: !st.topOpen });
      else if (k === 'e') st.set({ disassembly: st.disassembly > 0 ? 0 : 6 });
      else if (k === 'x') st.set({ shellMode: NEXT_SHELL[st.shellMode] });
      else if (k === 'h') st.set({ hotspots: !st.hotspots });
      else if (k === 'f') st.set({ filamentRoute: !st.filamentRoute });
      else if (k === 'r') st.homeViewer();
      else if (k >= '1' && k <= '6') {
        const idx = Number(k) - 1;
        if (CAM_BUTTONS[idx]) st.goCamera(CAM_BUTTONS[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Focuses a single part cleanly, opening door or X-ray shell automatically so it is clearly visible. */
  const inspectOnePart = (id: PartId) => {
    const info = PART_MAP[id];
    const needsDoor =
      id === 'build_plate' ||
      id === 'z_axis' ||
      id === 'print_head' ||
      id === 'nozzle' ||
      id === 'chamber_camera';
    const needsXray =
      id === 'motion_system' ||
      id === 'extruder' ||
      id === 'fan_left' ||
      id === 'chamber_fan' ||
      id === 'frame';

    set({
      selectedPart: id,
      doorOpen: needsDoor ? true : id === 'glass_front_door' ? false : doorOpen,
      shellMode: needsXray ? 'xray' : 'solid',
      filamentRoute: id === 'spool' || id === 'ptfe_tube',
      disassembly: 0,
      autoRotate: false,
    });
    goCustomCamera(info.camera.position, info.camera.target);
  };

  const seqIndex = selectedPart ? ORDERED_PARTS.indexOf(selectedPart) : -1;
  const partInfo = selectedPart ? PART_MAP[selectedPart] : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Clean Hero Header Strip */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-[#111824] via-[#0e141f] to-[#101c24] p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-3xl">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-400/12 px-3 py-0.5 text-xs font-semibold text-teal-200">
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
              {t('heroKicker')}
            </span>
            <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300">
              {t('reconstructionBadge')}
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
            Bambu Lab <span className="text-teal-300">X1-Carbon</span> · 3D Studio
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">{t('heroLead')}</p>
        </div>

        {/* Fast Page Launchers */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPage('lesson')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-teal-400/20 transition hover:bg-teal-300"
          >
            <GraduationCap className="h-4 w-4" />
            {t('heroCtaLesson')}
          </button>
          <button
            type="button"
            onClick={() => setPage('disassembly')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/14"
          >
            <Layers className="h-4 w-4 text-teal-300" />
            {t('heroCtaDisassembly')}
          </button>
          <button
            type="button"
            onClick={() => setPage('lab')}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/14"
          >
            <PlayCircle className="h-4 w-4 text-teal-300" />
            {t('heroCtaLab')}
          </button>
        </div>
      </div>

      {/* Main 3D Stage + Right One-by-One Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: High-Precision 3D Viewport */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0c1017] shadow-2xl lg:col-span-8">
          {/* Top Camera Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101620] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                <Camera className="h-3.5 w-3.5 text-teal-400" />
                {t('cameraViews')}:
              </span>
              {CAM_BUTTONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goCamera(c.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    camPreset === c.id
                      ? 'bg-teal-400 text-slate-950 font-bold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {t(c.key)}
                </button>
              ))}
            </div>

            {/* Model Source Switch */}
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/35 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  set({ modelSource: 'procedural' });
                  setGlbHint(false);
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  modelSource === 'procedural' ? 'bg-white text-slate-950' : 'text-slate-300'
                }`}
              >
                {t('procedural')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (glbAvailable) {
                    set({ modelSource: 'glb' });
                    setGlbHint(false);
                  } else {
                    setGlbHint(true);
                  }
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  modelSource === 'glb' ? 'bg-teal-400 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t('blenderGlb')}
              </button>
            </div>
          </div>

          {glbHint && !glbAvailable && (
            <div className="flex items-center justify-between gap-2 border-b border-amber-400/20 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-200">
              <span>{t('glbMissing')}</span>
              <button type="button" onClick={() => setGlbHint(false)} className="underline">
                {t('close')}
              </button>
            </div>
          )}

          {/* 3D Canvas */}
          <div className="relative h-[460px] w-full sm:h-[550px]">
            <PrinterCanvas defaultPreset="exterior" paused={presentationOpen} />

            {/* Clean Bottom Overlay Hint */}
            <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
              <span className="hud-glass rounded-xl px-3 py-1.5 text-[11px] text-slate-300">
                {t('viewerHint')}
              </span>
              <button
                type="button"
                onClick={homeViewer}
                className="hud-glass pointer-events-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-teal-300 transition hover:border-teal-400/60"
              >
                <Home className="h-3.5 w-3.5" />
                {t('home')}
              </button>
            </div>
          </div>

          {/* Clean Mechanical Controls Toolbar */}
          <div className="border-t border-white/10 bg-[#101620] p-3.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => set({ doorOpen: !doorOpen })}
                aria-pressed={doorOpen}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  doorOpen
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                {doorOpen ? t('closeDoor') : t('openDoor')}
              </button>

              <button
                type="button"
                onClick={() => set({ topOpen: !topOpen })}
                aria-pressed={topOpen}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  topOpen
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <PanelTopOpen className="h-3.5 w-3.5" />
                {topOpen ? t('lowerTop') : t('liftTop')}
              </button>

              <button
                type="button"
                onClick={() => set({ shellMode: NEXT_SHELL[shellMode] })}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  shellMode !== 'solid'
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {shellMode === 'solid'
                  ? t('shellSolid')
                  : shellMode === 'xray'
                    ? t('shellXray')
                    : t('shellHidden')}
              </button>

              <button
                type="button"
                onClick={() => set({ filamentRoute: !filamentRoute })}
                aria-pressed={filamentRoute}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  filamentRoute
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Route className="h-3.5 w-3.5" />
                {t('filamentRoute')}
              </button>

              <button
                type="button"
                onClick={() => set({ hotspots: !pinDots })}
                aria-pressed={pinDots}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  pinDots
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {t('pinDots')}
              </button>

              <button
                type="button"
                disabled={!selectedPart}
                onClick={() => set({ isolate: !isolate })}
                aria-pressed={isolate}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                  isolate
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                {t('isolate')}
              </button>

              <button
                type="button"
                onClick={() => set({ autoRotate: !autoRotate })}
                aria-pressed={autoRotate}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  autoRotate
                    ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                    : 'border-white/12 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('autoRotate')}
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Keyboard className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>
                <strong className="text-slate-300">{t('keyboard')}:</strong> {t('keyboardHelp')}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Single-Part Inspector + Sequential 1-by-1 Part Guide */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Active Part Card */}
          <motion.div
            key={selectedPart ?? 'none'}
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="porcelain-card rounded-3xl p-5"
          >
            {partInfo ? (
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-full bg-teal-600/15 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-900">
                      {seqIndex >= 0 ? `${seqIndex + 1} / ${ORDERED_PARTS.length}` : t('viewerTitle')}
                    </span>
                    <h2 className="mt-1.5 text-xl font-black text-slate-900">{tl(partInfo.name)}</h2>
                    <p className="text-xs font-semibold text-slate-500">{tl(partInfo.short)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectPart(null)}
                    aria-label={t('close')}
                    className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-2.5 text-xs leading-relaxed">
                  <div className="rounded-2xl bg-slate-100 p-3.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t('partPurpose')}
                    </div>
                    <p className="mt-1 text-slate-800">{tl(partInfo.purpose)}</p>
                  </div>

                  <div className="rounded-2xl bg-slate-100 p-3.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {t('partStage')}
                    </div>
                    <p className="mt-1 font-bold text-slate-900">{tl(partInfo.stage)}</p>
                  </div>

                  <div className="rounded-2xl border border-amber-300/80 bg-amber-50 p-3.5">
                    <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t('partNote')}
                    </div>
                    <p className="mt-1 text-amber-950">{tl(partInfo.note)}</p>
                  </div>
                </div>

                {/* Prev / Next One-by-One Navigation right inside the card! */}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const prev =
                        seqIndex <= 0 ? ORDERED_PARTS.length - 1 : seqIndex - 1;
                      inspectOnePart(ORDERED_PARTS[prev]);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('prev')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nxt = (seqIndex + 1) % ORDERED_PARTS.length;
                      inspectOnePart(ORDERED_PARTS[nxt]);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {t('next')}
                    <ChevronRight className="h-4 w-4 text-teal-300" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goCustomCamera(partInfo.camera.position, partInfo.camera.target)}
                    title={t('focus')}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
                  >
                    <Focus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-teal-700">
                  <Info className="h-4 w-4" />
                  {t('stepByStepParts')}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
                  {t('noPartSelected')}
                </p>
                <button
                  type="button"
                  onClick={() => inspectOnePart(ORDERED_PARTS[0])}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-extrabold text-white shadow hover:bg-slate-800"
                >
                  <Play className="h-4 w-4 text-teal-300" />
                  {t('seqStart')}
                </button>
              </div>
            )}
          </motion.div>

          {/* Clean Scrollable 1-to-16 Component Selector List */}
          <div className="flex flex-1 flex-col rounded-3xl border border-white/10 bg-[#111722] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                {t('allPartsList')}
              </h3>
              <span className="text-[11px] font-bold text-teal-300">{PARTS.length}</span>
            </div>

            <div className="grid max-h-[260px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-1">
              {ORDERED_PARTS.map((pid, idx) => {
                const p = PART_MAP[pid];
                const active = selectedPart === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => inspectOnePart(pid)}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? 'bg-teal-400 text-slate-950 font-bold shadow-sm'
                        : 'bg-white/[0.04] text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate">
                      <span className={`mr-2 font-mono text-[10px] ${active ? 'text-slate-900' : 'text-teal-300'}`}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {tl(p.name)}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Specifications Bar at bottom of Overview */}
      <div className="mt-6 rounded-3xl border border-white/10 bg-[#111722] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-teal-300" />
            <h2 className="text-base font-extrabold text-white">{t('specsTitle')}</h2>
          </div>
          <span className="text-xs text-slate-400">{t('specsNote')}</span>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {SPECS.map((s, i) => (
            <div key={i} className="rounded-2xl border border-white/8 bg-black/25 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-400">{tl(s.label)}</div>
              <div className="mt-0.5 text-xs font-bold text-white">{tl(s.value)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import {
  Camera,
  DoorOpen,
  Eye,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Route,
  Scissors,
  Sliders,
  Square,
  Timer,
  Video,
} from 'lucide-react';
import { useApp, useT } from '../app/store';
import { MATERIALS, MATERIAL_MAP, PALETTE } from '../data/materials';
import { PHASES, sim } from '../simulation/engine';
import { OBJECTS, OBJECT_MAP } from '../simulation/objects';
import { simControls, useJob } from '../simulation/useSimulation';
import { PrinterCanvas } from '../scene/PrinterCanvas';
import { phaseName } from '../scene/textures';

export function PrintingLab() {
  const { t, tl, lang } = useT();
  const objectId = useApp((s) => s.objectId);
  const materialId = useApp((s) => s.materialId);
  const color = useApp((s) => s.color);
  const layerHeight = useApp((s) => s.layerHeight);
  const demoSpeed = useApp((s) => s.demoSpeed);
  const infill = useApp((s) => s.infill);
  const nameText = useApp((s) => s.nameText);
  const showPath = useApp((s) => s.showPath);
  const showFinished = useApp((s) => s.showFinished);
  const cutaway = useApp((s) => s.cutaway);
  const viewMode = useApp((s) => s.viewMode);
  const doorOpen = useApp((s) => s.doorOpen);
  const simSnap = useApp((s) => s.sim);
  const presentationOpen = useApp((s) => s.presentationOpen);

  const set = useApp((s) => s.set);
  const setMaterial = useApp((s) => s.setMaterial);
  const goCamera = useApp((s) => s.goCamera);

  const job = useJob((s) => s.job);
  const mat = MATERIAL_MAP[materialId];

  // Illustrative real-world time estimate scaled by layer height, infill and material speed factor
  const baseMin = OBJECT_MAP[objectId].estMinutes(nameText);
  const estTotalMin = Math.max(
    6,
    Math.round(
      baseMin *
        (0.2 / layerHeight) *
        (0.82 + (infill / 100) * 0.9) *
        (1 / mat.speedFactor),
    ),
  );
  const estH = Math.floor(estTotalMin / 60);
  const estM = estTotalMin % 60;
  const estLabel =
    estH > 0 ? `${estH} ${t('hours')} ${estM} ${t('minutes')}` : `${estM} ${t('minutes')}`;

  const illustrativeMmS = Math.round(260 * mat.speedFactor);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-[#111926] via-[#0e1520] to-[#101f24] p-5 sm:p-6">
          <div className="max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-teal-400/35 bg-teal-400/10 px-3 py-0.5 text-xs font-semibold text-teal-300">
                {t('labKicker')}
              </span>
              <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-0.5 text-xs font-semibold text-amber-200">
                {t('simLabel')}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
              {t('labTitle')}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">{t('labLead')}</p>
          </div>
        </div>

        {/* Animated State Machine Stepper */}
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-[#10161f] p-3">
          <div className="flex min-w-[600px] items-center justify-between gap-1.5">
            {PHASES.map((p, idx) => {
              const isCurrent = simSnap.phase === p;
              const currentIdx = PHASES.indexOf(simSnap.phase);
              const isPast = idx < currentIdx;
              return (
                <div
                  key={p}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    isCurrent
                      ? 'bg-teal-400 text-slate-950 shadow-md shadow-teal-400/20'
                      : isPast
                        ? 'bg-teal-400/15 text-teal-200'
                        : 'bg-white/[0.03] text-slate-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isCurrent
                        ? 'bg-slate-950 animate-pulse'
                        : isPast
                          ? 'bg-teal-300'
                          : 'bg-slate-600'
                    }`}
                  />
                  <span>{phaseName(p, lang)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Split: Left 3D Lab Viewport + Telemetry + Mock Camera | Right Build Your Print Controls */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: 3D Print Stage + Live Telemetry */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0c1016] shadow-2xl">
              {/* Top Camera & View Mode Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#10161f] px-3.5 py-2">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => goCamera('plate')}
                    className="inline-flex items-center gap-1 rounded-md bg-teal-400/15 px-2.5 py-1 text-[11px] font-semibold text-teal-200 hover:bg-teal-400/25"
                  >
                    <Camera className="h-3 w-3" />
                    {t('followCamera')}
                  </button>
                  <button
                    type="button"
                    onClick={() => goCamera('toolhead')}
                    className="rounded-md bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                  >
                    {t('viewToolhead')}
                  </button>
                  <button
                    type="button"
                    onClick={() => goCamera('rear')}
                    className="rounded-md bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                  >
                    {t('viewRear')}
                  </button>
                  <button
                    type="button"
                    onClick={() => set({ doorOpen: !doorOpen })}
                    className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                  >
                    <DoorOpen className="h-3 w-3" />
                    {doorOpen ? t('closeDoor') : t('openDoor')}
                  </button>
                </div>

                {/* Before / After: Digital Model vs Printed Object */}
                <div
                  role="group"
                  aria-label={t('beforeAfter')}
                  className="flex items-center rounded-lg border border-white/10 bg-black/40 p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => set({ viewMode: 'digital' })}
                    className={`rounded px-2.5 py-1 font-semibold transition ${
                      viewMode === 'digital' ? 'bg-teal-400 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {t('digital')}
                  </button>
                  <button
                    type="button"
                    onClick={() => set({ viewMode: 'printed' })}
                    className={`rounded px-2.5 py-1 font-semibold transition ${
                      viewMode === 'printed' ? 'bg-white text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {t('printed')}
                  </button>
                </div>
              </div>

              {/* 3D Canvas */}
              <div className="relative h-[390px] w-full sm:h-[440px]">
                <PrinterCanvas defaultPreset="plate" paused={presentationOpen} />

                {/* Floating Simulation Honesty Badge */}
                <div className="pointer-events-none absolute top-3 left-3">
                  <span className="hud-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-amber-200">
                    <span className="h-2 w-2 rounded-full bg-amber-300" />
                    {t('simLabel')}
                  </span>
                </div>
              </div>

              {/* Transport & Scrubbing Bar */}
              <div className="border-t border-white/10 bg-[#10161f] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {!simSnap.running ? (
                    <button
                      type="button"
                      onClick={() =>
                        simSnap.phase === 'idle' || simSnap.phase === 'complete'
                          ? simControls.start()
                          : simControls.resume()
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-md shadow-teal-400/20 hover:bg-teal-300"
                    >
                      <Play className="h-4 w-4" />
                      {simSnap.phase === 'idle' || simSnap.phase === 'complete'
                        ? t('start')
                        : t('resume')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => simControls.pause()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                    >
                      <Pause className="h-4 w-4" />
                      {t('pause')}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => simControls.restart()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t('restart')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      simControls.reset();
                      set({ showFinished: false });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
                  >
                    <Square className="h-3.5 w-3.5" />
                    {t('reset')}
                  </button>

                  {/* View toggles */}
                  <div className="ml-auto flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => set({ showPath: !showPath })}
                      aria-pressed={showPath}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        showPath
                          ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      <Route className="h-3.5 w-3.5" />
                      {t('showPath')}
                    </button>

                    <button
                      type="button"
                      onClick={() => set({ cutaway: !cutaway, viewMode: 'printed' })}
                      aria-pressed={cutaway}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        cutaway
                          ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      <Scissors className="h-3.5 w-3.5" />
                      {t('cutaway')}
                    </button>

                    <button
                      type="button"
                      onClick={() => set({ showFinished: !showFinished, viewMode: 'printed' })}
                      aria-pressed={showFinished}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                        showFinished
                          ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t('showFinished')}
                    </button>
                  </div>
                </div>

                {/* Timeline Scrubber */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>
                      {t('timeline')} ({t('layer')} {simSnap.layer} / {simSnap.totalLayers || job?.totalLayers || 0})
                    </span>
                    <span className="font-mono font-bold text-teal-300">
                      {Math.round(simSnap.progress * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.5}
                    value={Math.round(simSnap.progress * 1000) / 10}
                    aria-label={t('timeline')}
                    onChange={(e) => {
                      set({ showFinished: false, viewMode: 'printed' });
                      simControls.scrub(Number(e.target.value) / 100);
                    }}
                    className="mt-1 w-full cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Telemetry Grid + Mocked Chamber Camera Card */}
            <div className="grid gap-4 sm:grid-cols-12">
              {/* Telemetry Readouts (explicitly marked Simulation) */}
              <div className="rounded-2xl border border-white/10 bg-[#121722] p-4 sm:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{t('phase')}: {phaseName(simSnap.phase, lang)}</span>
                  <span className="rounded bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    {t('simLabel')}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Layers className="h-3 w-3 text-teal-300" />
                      {t('layer')}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      {simSnap.layer}/{simSnap.totalLayers}
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Flame className="h-3 w-3 text-orange-400" />
                      {t('nozzle')}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-orange-300">
                      {Math.round(simSnap.nozzle)}° / {mat.nozzle}°C
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Flame className="h-3 w-3 text-sky-400" />
                      {t('bed')}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                      {Math.round(simSnap.bed)}° / {mat.bed}°C
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="text-[10px] text-slate-400">{t('selectMaterial')}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white">
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-white/25"
                        style={{ backgroundColor: color }}
                      />
                      {mat.name}
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="text-[10px] text-slate-400">{t('speed')}</div>
                    <div className="mt-1 font-mono text-sm font-bold text-white">
                      ~{illustrativeMmS} мм/с
                    </div>
                  </div>

                  <div className="rounded-xl bg-black/30 p-2.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Timer className="h-3 w-3 text-teal-300" />
                      {t('estimate')}
                    </div>
                    <div className="mt-1 text-sm font-bold text-white">{estLabel}</div>
                  </div>
                </div>
              </div>

              {/* Chamber Camera Card — Prominently Labeled DEMO VISUALIZATION */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0d1219] sm:col-span-5">
                <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <Video className="h-3.5 w-3.5 text-teal-300" />
                    {t('cameraCard')}
                  </span>
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-rose-200">
                    DEMO
                  </span>
                </div>

                {/* Schematic chamber view SVG synchronized to print progress & head X */}
                <div className="relative flex-1 bg-gradient-to-b from-[#131b24] to-[#0a0f14] p-3">
                  <svg viewBox="0 0 220 115" className="h-full w-full rounded-lg border border-white/5 bg-[#090d12]">
                    {/* Chamber grid lines */}
                    <line x1="20" y1="95" x2="200" y2="95" stroke="#c89f5d" strokeWidth="3" />
                    <line x1="35" y1="12" x2="185" y2="12" stroke="#334155" strokeWidth="2" />
                    {/* Growing part silhouette */}
                    <rect
                      x="78"
                      y={93 - Math.round((showFinished ? 1 : simSnap.progress) * 46)}
                      width="64"
                      height={Math.max(2, Math.round((showFinished ? 1 : simSnap.progress) * 46))}
                      rx="2"
                      fill={color}
                      opacity={simSnap.phase === 'idle' && !showFinished ? 0.2 : 0.9}
                    />
                    {/* Moving simulated toolhead */}
                    <g
                      transform={`translate(${110 + (sim.headX / 1.3) * 48}, ${
                        Math.max(18, 93 - Math.round((showFinished ? 1 : simSnap.progress) * 46) - 18)
                      })`}
                    >
                      <rect x="-12" y="-14" width="24" height="16" rx="3" fill="#cbd5e1" />
                      <polygon points="-3,2 3,2 0,7" fill="#f97316" />
                    </g>
                    {/* Corner viewfinder reticles */}
                    <path d="M8 20 V8 H20 M200 8 H212 V20 M8 95 V107 H20 M200 107 H212 V95" stroke="#2ee6d6" strokeWidth="1.2" fill="none" opacity="0.55" />
                  </svg>

                  <div className="mt-2 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-center text-[10px] font-bold text-amber-200">
                    {t('demoVisualization')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: "Build Your Print" Porcelain Parameter Studio */}
          <div className="porcelain-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-teal-700" />
                  <h3 className="text-lg font-extrabold text-slate-900">{t('labTitle')}</h3>
                </div>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                  FDM · 0.4 mm
                </span>
              </div>

              {/* 1. Select Object */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('selectObject')}
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {OBJECTS.map((o) => {
                    const active = objectId === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => set({ objectId: o.id })}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-teal-500'
                        }`}
                      >
                        <div className="text-xs font-bold">{tl(o.name)}</div>
                        <div className={`mt-0.5 text-[11px] ${active ? 'text-teal-300' : 'text-slate-500'}`}>
                          {tl(o.desc)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Live Nameplate Custom Text Input */}
                {objectId === 'nameplate' && (
                  <div className="mt-2.5">
                    <label htmlFor="nameplate-input" className="block text-[11px] font-semibold text-slate-600">
                      {t('nameText')}
                    </label>
                    <input
                      id="nameplate-input"
                      type="text"
                      maxLength={10}
                      value={nameText}
                      onChange={(e) => set({ nameText: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm font-bold uppercase text-slate-900"
                    />
                  </div>
                )}
              </div>

              {/* 2. Select Material */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('selectMaterial')}
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MATERIALS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMaterial(m.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                        materialId === m.id
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Filament Color */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('filamentColor')}
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {PALETTE.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => set({ color: sw.hex })}
                      title={tl(sw.name)}
                      aria-label={tl(sw.name)}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        color.toLowerCase() === sw.hex.toLowerCase()
                          ? 'scale-110 border-slate-950 ring-2 ring-teal-400'
                          : 'border-slate-300 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={color}
                    aria-label={t('filamentColor')}
                    onChange={(e) => set({ color: e.target.value })}
                    className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                  />
                </div>
              </div>

              {/* 4. Layer Height, Infill & Demo Rate */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <span className="block text-[11px] font-bold text-slate-600">{t('layerHeight')}</span>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {[0.12, 0.2, 0.28].map((lh) => (
                      <button
                        key={lh}
                        type="button"
                        onClick={() => set({ layerHeight: lh })}
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                          layerHeight === lh
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {lh.toFixed(2)} мм
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-600">{t('infill')}</span>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {[10, 15, 25, 40].map((inf) => (
                      <button
                        key={inf}
                        type="button"
                        onClick={() => set({ infill: inf })}
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                          infill === inf
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {inf}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-600">{t('demoSpeed')}</span>
                  <div className="mt-1.5 flex flex-col gap-1">
                    {[0.5, 1, 2, 4].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => set({ demoSpeed: sp })}
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                          demoSpeed === sp
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Honest Slicing Note */}
            <p className="mt-5 rounded-xl border border-slate-200 bg-slate-100 p-3 text-[11px] leading-relaxed text-slate-600">
              {t('slicingNote')}
            </p>
          </div>
        </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { ALL_LAYERS_ON, useApp, useT, type LayerVis } from '../app/store';
import { PART_MAP, type CameraPresetId, type PartId } from '../data/components';
import type { L } from '../data/i18n';
import { PrinterCanvas } from '../scene/PrinterCanvas';

interface DisStageSpec {
  level: number;
  part: PartId | null;
  camera: CameraPresetId;
  route?: boolean;
  title: L;
  detail: L;
}

const STAGES: DisStageSpec[] = [
  {
    level: 0,
    part: null,
    camera: 'exterior',
    title: {
      kk: '0-қадам: Толық жиналған Bambu Lab X1-Carbon',
      ru: 'Шаг 0: Полностью собранный Bambu Lab X1-Carbon',
      en: 'Stage 0: Fully Assembled Bambu Lab X1-Carbon',
    },
    detail: {
      kk: 'Барлық сыртқы панельдер, шыны есік, экран және ішкі осьтер бір тұтас жабық камераға жиналған. Бөлшектеуді бастау үшін «Келесі» немесе «Авто-бөлшектеу» батырмасын басыңыз.',
      ru: 'Все внешние панели, дверца, экран и внутренние оси собраны в единый закрытый корпус. Нажмите «Далее» или «Авто-разборка», чтобы изучить каждый слой.',
      en: 'All outer panels, glass door, display, and internal axes are assembled into a rigid enclosed chamber. Click Next or Auto-step to peel back each layer.',
    },
  },
  {
    level: 1,
    part: 'glass_top',
    camera: 'exterior',
    title: {
      kk: '1-қабат: Үстіңгі шыны қақпақ ашылады',
      ru: 'Слой 1: Снятие верхней стеклянной крышки',
      en: 'Stage 1: Top Tempered Glass Lid Lifts Off',
    },
    detail: {
      kk: 'Жоғарғы шыны камерадағы жылы ауаны ұстап тұрады және CoreXY қозғалыс жүйесіне жоғарыдан қарауға мүмкіндік береді.',
      ru: 'Верхнее стекло удерживает тёплый воздух в камере и открывает обзор на кинематику CoreXY сверху.',
      en: 'The top tempered glass seals warm chamber air inside and provides overhead visibility of the CoreXY gantry.',
    },
  },
  {
    level: 2,
    part: 'glass_front_door',
    camera: 'front',
    title: {
      kk: '2-қабат: Алдыңғы қорғаныс шыны есік',
      ru: 'Слой 2: Передняя стеклянная дверца',
      en: 'Stage 2: Front Smoked-Glass Door',
    },
    detail: {
      kk: 'Топсалы күңгірт шыны есік ішкі температураны тұрақты ұстап, ABS/ASA пластиктерінің майыспауын қамтамасыз етеді.',
      ru: 'Дверца на левых петлях стабилизирует температуру внутри и защищает от сквозняков при печати инженерными пластиками.',
      en: 'The left-hinged smoked glass door blocks drafts so engineering plastics print without warping.',
    },
  },
  {
    level: 3,
    part: 'touchscreen',
    camera: 'front',
    title: {
      kk: '3-қабат: 5 дюймдік сенсорлы басқару экраны',
      ru: 'Слой 3: 5-дюймовый сенсорный экран управления',
      en: 'Stage 3: 5-Inch Touchscreen Module',
    },
    detail: {
      kk: 'Алдыңғы жоғарғы панельдегі экран принтерді Wi-Fi желісіне қосуға, QR арқылы телефонмен байланыстыруға және температураны бақылауға арналған.',
      ru: 'Экран позволяет подключить Wi-Fi, привязать смартфон по QR-коду, загрузить филамент и контролировать печать.',
      en: 'Handles Wi-Fi setup, QR phone binding, filament loading, and live temperature/layer monitoring.',
    },
  },
  {
    level: 4,
    part: 'body_shell',
    camera: 'exterior',
    title: {
      kk: '4-қабат: Алюминий бүйір қабырғалар мен желдеткіштер',
      ru: 'Слой 4: Алюминиевые панели корпуса и вентиляторы',
      en: 'Stage 4: Brushed Aluminium Panels & Chamber Fans',
    },
    detail: {
      kk: 'Екі бүйірлік алюминий қабырға мен артқы панель ашылғанда, принтердің болат қаңқасы, бүйірлік салқындату желдеткіші және ауа сүзгісі толық көрінеді.',
      ru: 'Боковые алюминиевые стенки расходятся в стороны, полностью открывая стальную раму, боковой обдув и вытяжной вентилятор.',
      en: 'The curved aluminium side panels separate outward, revealing the rigid steel chassis, side blower, and rear exhaust fan.',
    },
  },
  {
    level: 5,
    part: 'spool',
    camera: 'rear',
    route: true,
    title: {
      kk: '5-қабат: Артқы катушка және PTFE филамент арнасы',
      ru: 'Слой 5: Задняя катушка и PTFE-тракт подачи',
      en: 'Stage 5: Rear Filament Spool & PTFE Guide Tube',
    },
    detail: {
      kk: 'Пластик жіп (филамент) артқы катушкадан тартылып, тефлон (PTFE) түтік арқылы үйкеліссіз тікелей басып шығару басына жеткізіледі.',
      ru: 'Пластиковая нить сматывается с задней катушки и по скользкой PTFE-трубке подаётся прямо в экструдер.',
      en: 'Filament unwinds from the rear spool and glides through the low-friction PTFE tube into the moving toolhead.',
    },
  },
  {
    level: 6,
    part: 'motion_system',
    camera: 'exterior',
    title: {
      kk: '6-қабат: CoreXY көміртек өзектері, Бас және PEI үстелі',
      ru: 'Слой 6: Механика CoreXY, головка и стол PEI',
      en: 'Stage 6: CoreXY Carbon Gantry, Toolhead & Heated Bed',
    },
    detail: {
      kk: 'Жоғарыда — қос көміртек өзекті CoreXY қозғалыс жүйесі мен 300 °C ыстық басы, төменде — 3 бұрандалы Z осімен қозғалатын 256×256 мм PEI үстелі.',
      ru: 'Сверху — лёгкая каретка CoreXY на двух карбоновых стержнях с хотэндом 300 °C, снизу — стол 256×256 мм на трёх винтах оси Z.',
      en: 'Above: twin carbon-rod CoreXY gantry with 300 °C hotend and Micro-LiDAR. Below: 256×256 mm PEI bed on 3 Z lead screws.',
    },
  },
];

const LAYER_KEYS: { key: keyof LayerVis; labelKey: 'layerShell' | 'layerGlass' | 'layerMotion' | 'layerBed' | 'layerFilament' }[] = [
  { key: 'shell', labelKey: 'layerShell' },
  { key: 'glass', labelKey: 'layerGlass' },
  { key: 'motion', labelKey: 'layerMotion' },
  { key: 'bed', labelKey: 'layerBed' },
  { key: 'filament', labelKey: 'layerFilament' },
];

export function DisassemblyPage() {
  const { t, tl } = useT();
  const disassembly = useApp((s) => s.disassembly);
  const selectedPart = useApp((s) => s.selectedPart);
  const layerVis = useApp((s) => s.layerVis);
  const presentationOpen = useApp((s) => s.presentationOpen);

  const set = useApp((s) => s.set);
  const goCamera = useApp((s) => s.goCamera);
  const goCustomCamera = useApp((s) => s.goCustomCamera);

  const [autoPlay, setAutoPlay] = useState(false);

  const activeStageIdx = Math.min(6, Math.max(0, Math.round(disassembly)));
  const stageSpec = STAGES[activeStageIdx];

  const applyStage = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(6, idx));
      const spec = STAGES[clamped];
      set({
        disassembly: spec.level,
        selectedPart: spec.part,
        filamentRoute: Boolean(spec.route),
        hotspots: false, // keep view clean — zero overlapping text!
        doorOpen: false,
        topOpen: false,
        shellMode: 'solid',
        isolate: false,
      });
      if (spec.part) {
        const c = PART_MAP[spec.part].camera;
        goCustomCamera(c.position, c.target);
      } else {
        goCamera(spec.camera);
      }
    },
    [set, goCamera, goCustomCamera],
  );

  // Auto-step disassembly & smooth reassembly at the end
  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      const cur = Math.round(useApp.getState().disassembly);
      if (cur >= 6) {
        setAutoPlay(false);
        applyStage(0);
      } else {
        applyStage(cur + 1);
      }
    }, 4200);
    return () => clearInterval(timer);
  }, [autoPlay, applyStage]);

  const toggleLayer = (k: keyof LayerVis) => {
    set({ layerVis: { ...layerVis, [k]: !layerVis[k] } });
  };

  const reassembleAll = () => {
    setAutoPlay(false);
    set({ layerVis: { ...ALL_LAYERS_ON } });
    applyStage(0);
  };

  const inspectedPart = selectedPart ? PART_MAP[selectedPart] : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-[#111722] p-5 sm:p-6 lg:flex-row lg:items-center">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-400/12 px-3 py-0.5 text-xs font-semibold text-teal-300">
            <Layers className="h-3.5 w-3.5" />
            {t('navDisassembly')} · 0 → 6
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            {t('disPageTitle')}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">{t('disPageLead')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!autoPlay && activeStageIdx === 6) applyStage(1);
              else if (!autoPlay && activeStageIdx === 0) applyStage(1);
              setAutoPlay((v) => !v);
            }}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
              autoPlay
                ? 'bg-amber-400 text-slate-950'
                : 'bg-teal-400 text-slate-950 shadow-lg shadow-teal-400/20 hover:bg-teal-300'
            }`}
          >
            {autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {t('disAutoPlay')}
          </button>

          <button
            type="button"
            onClick={reassembleAll}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/15"
          >
            <RotateCcw className="h-4 w-4 text-teal-300" />
            {t('disReassemble')}
          </button>
        </div>
      </div>

      {/* Main Split: 3D Disassembly Viewport + Step-by-Step Controls */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: 3D Stage */}
        <div className="flex flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0c1017] shadow-2xl lg:col-span-8">
          {/* Step Stepper Pills (0..6) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#101620] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAGES.map((st) => {
                const active = activeStageIdx === st.level;
                return (
                  <button
                    key={st.level}
                    type="button"
                    onClick={() => {
                      setAutoPlay(false);
                      applyStage(st.level);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-teal-400 text-slate-950 shadow'
                        : 'bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {st.level === 0 ? t('assembled') : `${st.level}-${t('stage').toLowerCase()}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3D Canvas */}
          <div className="relative h-[460px] w-full sm:h-[540px]">
            <PrinterCanvas defaultPreset="exterior" paused={presentationOpen} />

            {/* Clean Step Badge in top-left */}
            <div className="pointer-events-none absolute top-3.5 left-3.5 max-w-md">
              <div className="hud-glass rounded-2xl px-3.5 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                  {activeStageIdx} / 6
                </div>
                <div className="text-xs font-bold text-white sm:text-sm">
                  {tl(stageSpec.title)}
                </div>
              </div>
            </div>
          </div>

          {/* Smooth Reversible Slider */}
          <div className="border-t border-white/10 bg-[#101620] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white">{t('disassembly')}</span>
              <span className="font-mono font-bold text-teal-300">
                {Math.round((disassembly / 6) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={6}
              step={0.02}
              value={disassembly}
              aria-label={t('disassembly')}
              onChange={(e) => {
                setAutoPlay(false);
                const val = Number(e.target.value);
                const nearest = STAGES[Math.round(val)];
                set({
                  disassembly: val,
                  selectedPart: nearest?.part ?? null,
                  hotspots: false,
                });
              }}
              className="mt-2 w-full cursor-pointer"
            />
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-200/90">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              {t('disassemblyNote')}
            </p>
          </div>
        </div>

        {/* Right: Active Layer Explanation + Layer Visibility Filters */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Porcelain Step Explanation Card */}
          <motion.div
            key={`${activeStageIdx}-${selectedPart ?? 'stage'}`}
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="porcelain-card rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-extrabold text-teal-300">
                {activeStageIdx} / 6
              </span>
              {disassembly > 0 && (
                <button
                  type="button"
                  onClick={reassembleAll}
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  {t('assemble')}
                </button>
              )}
            </div>

            <h2 className="mt-3 text-lg font-black text-slate-900 sm:text-xl">
              {tl(stageSpec.title)}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
              {tl(stageSpec.detail)}
            </p>

            {/* If a part is clicked or linked to this stage, show its technical details cleanly */}
            {inspectedPart && (
              <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 text-xs">
                <div className="font-extrabold text-slate-900">
                  {tl(inspectedPart.name)} — <span className="font-medium text-slate-500">{tl(inspectedPart.short)}</span>
                </div>
                <div className="rounded-2xl bg-slate-100 p-3 text-slate-800">
                  <strong className="block text-[10px] uppercase tracking-wider text-slate-500">
                    {t('partPurpose')}
                  </strong>
                  {tl(inspectedPart.purpose)}
                </div>
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
                  <strong className="block text-[10px] uppercase tracking-wider text-amber-800">
                    {t('partNote')}
                  </strong>
                  {tl(inspectedPart.note)}
                </div>
              </div>
            )}

            {/* Prev / Next Step Controls */}
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                disabled={activeStageIdx === 0}
                onClick={() => {
                  setAutoPlay(false);
                  applyStage(activeStageIdx - 1);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                {t('prev')}
              </button>

              {activeStageIdx < 6 ? (
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    applyStage(activeStageIdx + 1);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800"
                >
                  {t('next')}
                  <ChevronRight className="h-4 w-4 text-teal-300" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={reassembleAll}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-teal-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t('disReassemble')}
                </button>
              )}
            </div>
          </motion.div>

          {/* Structural Layer Toggle Switches */}
          <div className="rounded-3xl border border-white/10 bg-[#111722] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                {t('disLayerFilters')}
              </h3>
              <button
                type="button"
                onClick={() => set({ layerVis: { ...ALL_LAYERS_ON } })}
                className="text-[11px] font-semibold text-teal-300 hover:underline"
              >
                {t('reset')}
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {LAYER_KEYS.map(({ key, labelKey }) => {
                const on = layerVis[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleLayer(key)}
                    aria-pressed={on}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                      on
                        ? 'border-teal-400/45 bg-teal-400/12 text-white'
                        : 'border-white/10 bg-black/25 text-slate-400'
                    }`}
                  >
                    <span>{t(labelKey)}</span>
                    {on ? (
                      <Eye className="h-4 w-4 text-teal-300" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

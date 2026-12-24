import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, FileText, Pause, Play, X } from 'lucide-react';
import { useApp, useT } from '../app/store';
import { LANGS } from '../data/i18n';
import { SLIDES, type SlideAction } from '../data/content';
import { simControls } from '../simulation/useSimulation';
import { PrinterCanvas } from '../scene/PrinterCanvas';

const AUTO_SECONDS = 22;

function runSlideAction(a: SlideAction) {
  const st = useApp.getState();
  const patch: Partial<typeof st> = {};
  if (a.door !== undefined) patch.doorOpen = a.door;
  if (a.top !== undefined) patch.topOpen = a.top;
  if (a.shell !== undefined) patch.shellMode = a.shell;
  if (a.disassembly !== undefined) patch.disassembly = a.disassembly;
  if (a.hotspots !== undefined) patch.hotspots = a.hotspots;
  if (a.route !== undefined) patch.filamentRoute = a.route;
  if (a.select !== undefined) patch.selectedPart = a.select;
  patch.isolate = false;
  patch.autoRotate = false;
  st.set(patch);
  st.goCamera(a.camera);

  if (a.print === 'start') {
    st.set({ demoSpeed: 2, showFinished: false, viewMode: 'printed' });
    simControls.restart();
  } else if (a.print === 'reset') {
    st.set({ showFinished: false });
    simControls.reset();
  } else if (a.print === 'finish') {
    simControls.finish();
  }
}

export function PresentationModal() {
  const { t, tl, lang } = useT();
  const open = useApp((s) => s.presentationOpen);
  const setLang = useApp((s) => s.setLang);
  const set = useApp((s) => s.set);

  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(false);
  const [showNotes, setShowNotes] = useState(true);

  const close = useCallback(() => {
    setAuto(false);
    set({ presentationOpen: false, bigLabels: false });
    document.body.style.overflow = '';
  }, [set]);

  // Initialize presentation when opened
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    set({ bigLabels: true });
    setIdx(0);
    runSlideAction(SLIDES[0].action);
    return () => {
      document.body.style.overflow = '';
      set({ bigLabels: false });
    };
  }, [open, set]);

  const go = useCallback((nextIdx: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
    setIdx(clamped);
    runSlideAction(SLIDES[clamped].action);
  }, []);

  // Auto-advance timer (3-5 minute guided classroom tour)
  useEffect(() => {
    if (!open || !auto) return;
    const timer = setInterval(() => {
      setIdx((cur) => {
        if (cur + 1 >= SLIDES.length) {
          setAuto(false);
          return cur;
        }
        const n = cur + 1;
        runSlideAction(SLIDES[n].action);
        return n;
      });
    }, AUTO_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [open, auto]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        if (idx + 1 < SLIDES.length) go(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (idx > 0) go(idx - 1);
      } else if (e.key.toLowerCase() === 'a') {
        setAuto((v) => !v);
      } else if (e.key.toLowerCase() === 'n') {
        setShowNotes((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, idx, go, close]);

  if (!open) return null;

  const slide = SLIDES[idx];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('presTitle')}
      className="fixed inset-0 z-50 flex flex-col bg-[#080b10] text-white"
    >
      {/* Top Progress Strip */}
      <div className="h-1.5 w-full bg-white/10">
        <div
          className="h-full bg-teal-400 transition-all duration-300"
          style={{ width: `${((idx + 1) / SLIDES.length) * 100}%` }}
        />
      </div>

      {/* Minimal Theater Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b0f16]/90 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-teal-400 px-2.5 py-1 text-xs font-black text-slate-950">
            {String(idx + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
          </span>
          <span className="text-xs font-semibold text-slate-300">X1C / INSIDE THE PRINT</span>
          <span className="hidden rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 text-[11px] text-amber-200 sm:inline-block">
            {t('simLabel')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAuto((v) => !v)}
            aria-pressed={auto}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
              auto
                ? 'border-teal-400 bg-teal-400 text-slate-950'
                : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
            }`}
          >
            {auto ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {t('presAuto')}
          </button>

          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            aria-pressed={showNotes}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold ${
              showNotes
                ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            {t('presNotes')}
          </button>

          <div className="flex items-center rounded-lg border border-white/15 bg-black/40 p-0.5">
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLang(l.id)}
                className={`rounded px-2 py-1 text-[11px] font-bold ${
                  lang === l.id ? 'bg-teal-400 text-slate-950' : 'text-slate-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={close}
            className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
            {t('presExit')}
          </button>
        </div>
      </div>

      {/* Full-bleed 3D Stage + Big Exhibition Titles + Optional Teacher Script */}
      <div className="relative flex-1 overflow-hidden">
        <PrinterCanvas defaultPreset="presentationIntro" />

        {/* Big Classroom Title Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24 }}
            className="hud-glass pointer-events-none absolute top-5 left-5 max-w-xl rounded-2xl p-5 sm:p-6"
          >
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
              {tl(slide.title)}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-teal-300 sm:text-lg">
              {tl(slide.subtitle)}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Dock: Teacher Script + Slide Navigation */}
        <div className="pointer-events-none absolute right-5 bottom-5 left-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {showNotes ? (
            <div className="porcelain-card pointer-events-auto max-w-3xl rounded-2xl p-4 sm:p-5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800">
                {t('presScriptTitle')}
              </div>
              <p className="mt-1 text-sm leading-relaxed font-medium text-slate-900 sm:text-base">
                {tl(slide.script)}
              </p>
            </div>
          ) : (
            <div />
          )}

          <div className="hud-glass pointer-events-auto flex items-center gap-2 self-end rounded-2xl p-2">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => go(idx - 1)}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              {t('prev')}
            </button>
            <button
              type="button"
              disabled={idx === SLIDES.length - 1}
              onClick={() => go(idx + 1)}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 disabled:opacity-35"
            >
              {t('next')}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

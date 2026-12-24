import { useState } from 'react';
import {
  Box,
  Gauge,
  GraduationCap,
  Layers,
  LayoutGrid,
  Menu,
  MonitorPlay,
  Palette,
  PlayCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import { useApp, useT, type PageId } from '../app/store';
import { LANGS, type UIKey } from '../data/i18n';

export const NAV_PAGES: { id: PageId; key: UIKey; Icon: typeof Box }[] = [
  { id: 'overview', key: 'navOverview', Icon: Box },
  { id: 'disassembly', key: 'navDisassembly', Icon: Layers },
  { id: 'lesson', key: 'navLesson', Icon: GraduationCap },
  { id: 'lab', key: 'navLab', Icon: PlayCircle },
  { id: 'materials', key: 'navMaterials', Icon: Palette },
  { id: 'ecosystem', key: 'navEcosystem', Icon: LayoutGrid },
];

export function Navbar() {
  const { t, lang } = useT();
  const page = useApp((s) => s.page);
  const setPage = useApp((s) => s.setPage);
  const setLang = useApp((s) => s.setLang);
  const lite = useApp((s) => s.lite);
  const homeViewer = useApp((s) => s.homeViewer);
  const set = useApp((s) => s.set);

  const [mobileOpen, setMobileOpen] = useState(false);

  const selectPage = (id: PageId) => {
    setMobileOpen(false);
    setPage(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0a0e14]/92 backdrop-blur-xl">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-teal-400 focus:px-3 focus:py-1.5 focus:text-xs focus:font-bold focus:text-slate-950"
      >
        {t('skipToContent')}
      </a>

      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left Brand — strictly single-line, zero wrapping */}
        <button
          type="button"
          onClick={() => selectPage('overview')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl py-1 pr-2 text-left transition hover:opacity-90"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-gradient-to-br from-slate-100 to-slate-400 text-[11px] font-black tracking-tight text-slate-950 shadow">
            X1C
          </span>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-tight text-white">X1-Carbon</span>
              <span className="rounded-md border border-teal-400/35 bg-teal-400/12 px-1.5 py-0.2 text-[10px] font-bold text-teal-300">
                {t('demoMode')}
              </span>
            </div>
          </div>
        </button>

        {/* Center Multi-Page Pill Navigation — strictly single-line whitespace-nowrap */}
        <nav
          aria-label="Pages"
          className="hidden items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.04] p-1 lg:flex"
        >
          {NAV_PAGES.map(({ id, key, Icon }) => {
            const active = page === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectPage(id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-teal-400 text-slate-950 shadow-sm shadow-teal-400/30 font-bold'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t(key)}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Compact Controls — strictly single-line */}
        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
          <button
            type="button"
            onClick={homeViewer}
            title={t('resetView')}
            aria-label={t('resetView')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 transition hover:border-teal-400/50 hover:bg-white/10 hover:text-teal-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => set({ presentationOpen: true })}
            title={t('presStart')}
            className="hidden h-8 items-center gap-1.5 rounded-xl border border-teal-400/35 bg-teal-400/12 px-3 text-xs font-bold text-teal-200 transition hover:bg-teal-400/22 sm:inline-flex"
          >
            <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xl:inline">{t('navPresentation')}</span>
          </button>

          <button
            type="button"
            onClick={() => set({ lite: !lite })}
            title={t('liteModeHint')}
            aria-pressed={lite}
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition ${
              lite
                ? 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden 2xl:inline">{t('liteMode')}</span>
          </button>

          {/* Language Switcher */}
          <div
            role="group"
            aria-label="Language"
            className="flex h-8 items-center rounded-xl border border-white/12 bg-black/45 p-0.5"
          >
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLang(l.id)}
                title={l.full}
                aria-pressed={lang === l.id}
                className={`h-full rounded-lg px-2 text-[11px] font-bold transition ${
                  lang === l.id
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile/Tablet Page Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile Pages"
          className="border-t border-white/10 bg-[#0d121a] px-4 py-3 lg:hidden"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {NAV_PAGES.map(({ id, key, Icon }) => {
              const active = page === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectPage(id)}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold ${
                    active
                      ? 'bg-teal-400 text-slate-950 font-bold'
                      : 'bg-white/5 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{t(key)}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}

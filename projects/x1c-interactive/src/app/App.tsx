import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useApp, useT, type PageId } from './store';
import { useJobBuilder, useSimulationLoop } from '../simulation/useSimulation';
import { Navbar } from '../components/Navbar';
import { HeroExplore } from '../components/HeroExplore';
import { DisassemblyPage } from '../components/DisassemblyPage';
import { WorkflowLessonPage } from '../components/WorkflowLessonPage';
import { PrintingLab } from '../components/PrintingLab';
import { MaterialsSection } from '../components/MaterialsSection';
import { EcosystemPage } from '../components/EcosystemPage';
import { PresentationModal } from '../components/PresentationModal';

const VALID_PAGES: PageId[] = [
  'overview',
  'disassembly',
  'lesson',
  'lab',
  'materials',
  'ecosystem',
];

export function App() {
  useJobBuilder();
  useSimulationLoop();

  const page = useApp((s) => s.page);
  const lang = useApp((s) => s.lang);
  const set = useApp((s) => s.set);
  const setPage = useApp((s) => s.setPage);
  const { t } = useT();

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => set({ reducedMotion: mq.matches });
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [set]);

  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '') as PageId;
      if (VALID_PAGES.includes(h) && h !== useApp.getState().page) {
        setPage(h);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [setPage]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0d13] text-slate-100">
      <Navbar />

      <main id="main-content" className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {page === 'overview' && <HeroExplore />}
            {page === 'disassembly' && <DisassemblyPage />}
            {page === 'lesson' && <WorkflowLessonPage />}
            {page === 'lab' && <PrintingLab />}
            {page === 'materials' && <MaterialsSection />}
            {page === 'ecosystem' && <EcosystemPage />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-white/8 bg-[#080b10] py-4">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-slate-400 sm:flex-row sm:px-6 sm:text-left">
          <span>{t('footerNote')}</span>
          <span className="font-mono text-[11px] text-slate-500">
            Bambu Lab X1-Carbon · Interactive 3D Educational Studio
          </span>
        </div>
      </footer>

      <PresentationModal />
    </div>
  );
}

import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { useApp } from '../lib/store'
import { fireworks, chime } from '../lib/fx'
import { speak } from '../lib/voice'
// Үй жануары тек деңгей көтерілгенде керек — бастапқы бөлікке кірмейді
const Pet = lazy(() => import('./Pet'))
import { levelFromXp, stageFromLevel } from '../lib/emotions'
import { HELPERS, ACHIEVEMENTS } from '../data/catalog'
import { BRAND } from '../lib/brand'

export default function Celebration() {
  const { s, celebration, setCelebration } = useApp()
  const helper = HELPERS.find(h => h.id === s.profile.helper) || HELPERS[0]
  useEffect(() => {
    if (!celebration) return
    fireworks(); chime('win')
    const n = s.profile.name
    const line = celebration.type === 'level'
      ? `Құттықтаймын${n ? ', ' + n : ''}! Сен ${celebration.level}-деңгейге көтерілдің! Мен сені мақтан тұтамын!`
      : `Керемет${n ? ', ' + n : ''}! Сен «${celebration.title}» жетістігін алдың! Жарайсың!`
    speak(line, { voice: helper.voice })
  }, [celebration]) // eslint-disable-line react-hooks/exhaustive-deps

  const lvl = levelFromXp(s.xp)
  return (
    <AnimatePresence>
      {celebration && (
        <motion.div className="fixed inset-0 z-[70] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#1A2F3A]/50 backdrop-blur-sm" onClick={() => setCelebration(null)} />
          <motion.div className="relative card !bg-white/95 w-full max-w-md p-6 text-center overflow-hidden"
            initial={{ scale: 0.6, rotate: -6, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ type: 'spring', damping: 14, stiffness: 200 }}>
            <div className="absolute inset-x-0 top-0 h-36 grad-bg-3 opacity-20 blob" />
            <div className="relative">
              <div className="flex justify-center -mb-2">
                <Suspense fallback={<div style={{ width: 150, height: 150 }} />}><Pet stage={stageFromLevel(lvl).stage} color={s.pet.color} equipped={s.pet.equipped} mood="love" size={150} talking /></Suspense>
              </div>
              <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }}
                className="inline-block bg-white rounded-2xl px-4 py-2 shadow-md text-sm font-bold mb-3 relative">
                {helper.emoji} «Құттықтаймын! Сен кереметсің!»
              </motion.div>
              {celebration.type === 'level'
                ? <><div className="text-6xl font-black grad-text font-display">{celebration.level}</div><h2 className="text-2xl font-black">Жаңа деңгей!</h2></>
                : <><div className="text-6xl">{celebration.ach?.icon}</div><h2 className="text-2xl font-black mt-1">{celebration.title}</h2></>}
              <p className="muted mt-1">{celebration.text}</p>
              {celebration.cert && <p className="mt-3 text-sm font-bold text-sky-700 bg-sky-50 rounded-xl p-2">📜 Мақтау қағазы «Жетістіктер» бөліміне қосылды!</p>}
              <button className="btn btn-primary w-full mt-5" onClick={() => setCelebration(null)}>Рақмет! 🎉</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Certificate({ cert, name, onClose }) {
  const a = ACHIEVEMENTS.find(x => x.id === cert.ach) || {}
  return (
    <div className="print-area relative bg-white rounded-3xl p-6 sm:p-10 text-center overflow-hidden border-[10px] border-double" style={{ borderColor: '#B8E4FF' }}>
      <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full grad-bg opacity-20 blur-2xl" />
      <div className="absolute -bottom-16 -right-16 w-48 h-48 rounded-full grad-bg-3 opacity-20 blur-2xl" />
      <div className="relative">
        <div className="flex justify-center items-center gap-2"><img src="/logo-96.png" width="44" height="44" alt="" /><b className="font-display text-xl"><span className="grad-text">Ayala</span> AI</b></div>
        <div className="text-xs tracking-[0.3em] muted mt-3 font-bold">МАҚТАУ ҚАҒАЗЫ</div>
        <div className="text-5xl my-3">{a.icon}</div>
        <p className="muted">Осы мақтау қағазы</p>
        <div className="text-3xl sm:text-4xl font-black font-display grad-text my-1">{name || 'Оқушы'}</div>
        <p className="muted">есімді оқушыға</p>
        <div className="text-xl font-black mt-2">«{a.title}»</div>
        <p className="muted text-sm">{a.desc} үшін беріледі</p>
        <div className="flex justify-between items-end mt-8 text-xs muted">
          <div>{new Date(cert.date).toLocaleDateString('kk-KZ')}</div>
          <div className="italic">«{BRAND.slogan}»</div>
          <div className="font-display font-black text-sky-600">🏅 Ayala</div>
        </div>
      </div>
      {onClose && <div className="relative mt-6 flex gap-2 justify-center print:hidden">
        <button className="btn btn-primary" onClick={() => window.print()}>🖨️ Басып шығару / PDF</button>
        <button className="btn btn-soft" onClick={onClose}>Жабу</button>
      </div>}
    </div>
  )
}

// Хабарламалар: шыны карточка, иконка тақтасы, уақыт жолағы, жоғары сүйреп жабу
export function Toasts() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="app-toasts fixed z-[120] top-[max(env(safe-area-inset-top),12px)] left-1/2 -translate-x-1/2 flex flex-col gap-2 items-center pointer-events-none w-[min(92vw,420px)]" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map(t => (
          <motion.div key={t.id} layout initial={{ y: document.documentElement.classList.contains('lesson-mode') ? -8 : -30, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -24, opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.8, bottom: 0 }}
            onDragEnd={(_, i) => { if (i.offset.y < -30) dismissToast?.(t.id) }}
            className="card card-strong pointer-events-auto w-full overflow-hidden !rounded-[20px] shadow-[0_18px_40px_-14px_rgba(30, 82, 110,.45)]">
            <div className="flex items-center gap-3 px-3.5 py-3">
              <span className="clay w-9 h-9 shrink-0 text-lg" style={{ background: t.kind === 'error' ? 'linear-gradient(140deg,#ff5f7e,#ff9a5c)' : t.kind === 'success' ? 'linear-gradient(140deg,#22c3a6,#5ff0c8)' : 'linear-gradient(140deg,var(--g1),var(--g2))', borderRadius: 12 }}><span className="relative z-[1]">{t.icon}</span></span>
              <span className="text-sm font-bold leading-snug">{t.text}</span>
            </div>
            <motion.div className="h-[3px] grad-bg origin-left" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: 3.2, ease: 'linear' }} />
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

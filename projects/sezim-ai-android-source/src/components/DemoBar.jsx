// Жоғарғы жолақтағы «ДЕМО» басқармасы: бір басумен рөл/жас ауыстыру, деректерді қайта толтыру, демодан шығу
// Тар телефонда (360–412px) шеттен аспайтын, мөлдір емес айқын қалқымалы панель.
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, GraduationCap, Users, School, ShieldCheck, RotateCcw, LogOut, Check, Play, LogIn } from 'lucide-react'
import { useApp } from '../lib/store'
import { switchRole, switchAge, switchGender, resetDemo, exitDemo, openDemoTour, ROLE_KK, AGE_KK, GENDER_KK } from '../lib/demo'
import { uiSound } from '../lib/fx'

const ROLE_IC = { student: GraduationCap, teacher: School, parent: Users, admin: ShieldCheck }

export default function DemoBar() {
  const { s, set, toast } = useApp()
  const [open, setOpen] = useState(false)
  const p = s.profile
  useEffect(() => {
    if (!open) return
    const f = (e) => { if (!e.target.closest?.('[data-demobar]')) setOpen(false) }
    const k = (e) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('pointerdown', f)
    addEventListener('keydown', k)
    return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', k) }
  }, [open])
  if (!p.demo) return null
  const childAge = p.childAge || p.age
  const item = 'flex items-center gap-3 w-full min-h-[44px] rounded-2xl px-3 py-2 text-[14.5px] font-bold transition text-left'
  return (
    <div className="relative" data-demobar>
      <button type="button" onClick={() => { uiSound('open'); setOpen(o => !o) }} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-1.5 min-h-[44px] pl-3.5 pr-2.5 rounded-full text-[13.5px] font-extrabold tracking-wide text-[var(--primary-soft-ink)] bg-[var(--primary-soft)] border border-[var(--border-strong)] hover:bg-[#D2ECFF] transition">
        ДЕМО <span className="hidden sm:inline font-bold">· {ROLE_KK[p.role] || 'Оқушы'}</span>
        <ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>{open && (
        <motion.div role="menu" aria-label="Демо рөл мен баптаулар"
          initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
          className="fixed sm:absolute right-3 sm:right-0 top-[calc(max(env(safe-area-inset-top),10px)+66px)] sm:top-auto sm:mt-2 w-[min(300px,calc(100vw-24px))] rounded-[22px] bg-[#FFFFFF] border-[1.5px] border-[var(--border-strong)] p-3 z-[80]"
          style={{ boxShadow: '0 22px 54px -14px rgba(14, 42, 68, .38)' }}>
          <div className="eyebrow px-2 pt-1 pb-2">Рөлді ауыстыру</div>
          <div className="grid gap-1">
            {['student', 'teacher', 'parent', 'admin'].map(r => {
              const Ic = ROLE_IC[r], on = p.role === r
              return (
                <button key={r} type="button" role="menuitemradio" aria-checked={on}
                  onClick={() => { switchRole(set, r); setOpen(false); toast(`${ROLE_KK[r]} режимі`, '🔁', 'success') }}
                  className={`${item} ${on ? 'bg-[var(--primary-soft)] text-[var(--primary-soft-ink)]' : 'hover:bg-[var(--surface-subtle)] text-[var(--ink)]'}`}>
                  <Ic size={19} />{ROLE_KK[r]}{on && <Check size={17} className="ml-auto" />}
                </button>
              )
            })}
          </div>
          {p.role !== 'admin' && (
            <>
              <div className="eyebrow px-2 pt-3 pb-2">{p.role === 'student' ? 'Жас санаты' : 'Баланың жасы'}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {['kid', 'teen', 'adult'].map(a => (
                  <button key={a} type="button" onClick={() => switchAge(set, a)}
                    className={`min-h-[44px] rounded-xl text-[12.5px] font-extrabold transition border ${childAge === a ? 'bg-[var(--primary)] border-[var(--primary)] text-white' : 'bg-[var(--surface-raised)] border-[var(--border)] hover:bg-[var(--surface-subtle)] text-[var(--ink)]'}`}>
                    {AGE_KK[a]}
                  </button>
                ))}
              </div>
              <div className="eyebrow px-2 pt-3 pb-2">{p.role === 'student' ? 'Жынысы' : 'Баланың жынысы'}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {['girl', 'boy'].map(g => (
                  <button key={g} type="button" onClick={() => switchGender(set, g)}
                    className={`min-h-[44px] rounded-xl text-[13px] font-extrabold transition border ${(p.gender || 'girl') === g ? 'bg-[var(--primary)] border-[var(--primary)] text-white' : 'bg-[var(--surface-raised)] border-[var(--border)] hover:bg-[var(--surface-subtle)] text-[var(--ink)]'}`}>
                    {GENDER_KK[g]}
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="h-px bg-[var(--border)] my-2.5" />
          <button type="button" onClick={() => { setOpen(false); openDemoTour() }}
            className={`${item} bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 mb-1`}>
            <Play size={17} />5 минуттық сценарий
          </button>
          <button type="button" onClick={async () => { await resetDemo(set, p); setOpen(false); toast('Демо деректер қалпына келтірілді', '✨', 'success') }}
            className={`${item} hover:bg-[var(--surface-subtle)] text-[var(--ink)]`}>
            <RotateCcw size={18} />Демоны тазарту (Reset)
          </button>
          <button type="button" onClick={() => { setOpen(false); exitDemo(set, { toAuth: true }) }}
            className={`${item} hover:bg-[var(--surface-subtle)] text-[var(--ink)]`}>
            <LogIn size={18} />Нақты аккаунтқа кіру
          </button>
          <button type="button" onClick={() => { setOpen(false); exitDemo(set) }}
            className={`${item} hover:bg-[var(--danger-soft)] text-[var(--danger)]`}>
            <LogOut size={18} />Демодан шығу
          </button>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

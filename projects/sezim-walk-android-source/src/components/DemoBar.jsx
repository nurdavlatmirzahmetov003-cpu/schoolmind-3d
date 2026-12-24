// Жоғарғы жолақтағы «ДЕМО» басқармасы: бір басумен рөл/жас ауыстыру, деректерді қайта толтыру, демодан шығу
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, GraduationCap, Users, School, RotateCcw, LogOut, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { switchRole, switchAge, switchGender, resetDemo, exitDemo, ROLE_KK, AGE_KK, GENDER_KK } from '../lib/demo'
import { uiSound } from '../lib/fx'

const ROLE_IC = { student: GraduationCap, parent: Users, teacher: School }

export default function DemoBar() {
  const { s, set, toast } = useApp()
  const [open, setOpen] = useState(false)
  const p = s.profile
  useEffect(() => { if (!open) return; const f = (e) => { if (!e.target.closest?.('[data-demobar]')) setOpen(false) }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f) }, [open])
  if (!p.demo) return null
  const childAge = p.childAge || p.age
  const item = 'flex items-center gap-3 w-full rounded-2xl px-3 py-2.5 text-[14.5px] font-bold transition'
  return (
    <div className="relative" data-demobar>
      <button onClick={() => { uiSound('open'); setOpen(o => !o) }} aria-expanded={open} aria-haspopup="menu"
        className="flex items-center gap-1.5 h-[44px] pl-3.5 pr-2.5 rounded-full text-[13.5px] font-extrabold tracking-wide text-[#1B67A0] bg-[#E0F4FF] hover:bg-[#D3EFFF] transition">
        ДЕМО <span className="hidden sm:inline font-bold text-[#2A6A9E]">· {ROLE_KK[p.role]}</span><ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>{open && (
        <motion.div role="menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}
          className="absolute right-0 mt-2 w-[290px] card card-strong p-2.5 z-50">
          <div className="eyebrow px-2 pt-1 pb-2">Рөл</div>
          <div className="grid gap-1">
            {['student', 'parent', 'teacher'].map(r => {
              const Ic = ROLE_IC[r], on = p.role === r
              return <button key={r} role="menuitemradio" aria-checked={on} onClick={() => { switchRole(set, r); setOpen(false); toast(`${ROLE_KK[r]} режимі`, '🔁', 'success') }}
                className={`${item} ${on ? 'bg-gradient-to-r from-[#E0F4FF] to-[#DDE6FF] text-[#1B67A0]' : 'hover:bg-white text-[var(--ink)]'}`}><Ic size={19} />{ROLE_KK[r]}{on && <Check size={17} className="ml-auto" />}</button>
            })}
          </div>
          <div className="eyebrow px-2 pt-3 pb-2">{p.role === 'student' ? 'Жас' : 'Баланың жасы'}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {['kid', 'teen', 'adult'].map(a => (
              <button key={a} onClick={() => switchAge(set, a)} className={`h-10 rounded-xl text-[13px] font-extrabold transition ${childAge === a ? 'bg-[#1B6FB0] text-white' : 'bg-white/80 hover:bg-white text-[var(--ink)]'}`}>{AGE_KK[a]}</button>
            ))}
          </div>
          <div className="eyebrow px-2 pt-3 pb-2">{p.role === 'student' ? 'Жынысы' : 'Баланың жынысы'}</div>
          <div className="grid grid-cols-2 gap-1.5">
            {['girl', 'boy'].map(g => (
              <button key={g} onClick={() => switchGender(set, g)} className={`h-10 rounded-xl text-[13px] font-extrabold transition ${(p.gender || 'girl') === g ? (g === 'boy' ? 'bg-[#1F74C4] text-white' : 'bg-[#1B6FB0] text-white') : 'bg-white/80 hover:bg-white text-[var(--ink)]'}`}>{GENDER_KK[g]}</button>
            ))}
          </div>
          <div className="h-px bg-[var(--line)] my-2.5" />
          <button onClick={() => { resetDemo(set, p); setOpen(false); toast('Демо деректер жаңартылды', '✨', 'success') }} className={`${item} hover:bg-white text-[var(--ink)]`}><RotateCcw size={18} />Деректерді жаңарту</button>
          <button onClick={() => { setOpen(false); exitDemo(set) }} className={`${item} hover:bg-rose-50 text-rose-600`}><LogOut size={18} />Демодан шығу</button>
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}

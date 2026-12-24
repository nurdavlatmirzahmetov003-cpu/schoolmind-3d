// Питомец атының ашылмалы мәзірі (макеттердегі «🐾 Airi ▾»): бөлімдер арасында ауысу + атын өзгерту
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Home, Cookie, Gamepad2, Moon, ShoppingBag, Sparkles, Pencil, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound } from '../lib/fx'

export const PawIcon = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}><ellipse cx="12" cy="16" rx="5.2" ry="4.4" /><ellipse cx="5.6" cy="10.4" rx="2.2" ry="2.7" transform="rotate(-18 5.6 10.4)" /><ellipse cx="18.4" cy="10.4" rx="2.2" ry="2.7" transform="rotate(18 18.4 10.4)" /><ellipse cx="9.2" cy="5.8" rx="2.1" ry="2.6" transform="rotate(-6 9.2 5.8)" /><ellipse cx="14.8" cy="5.8" rx="2.1" ry="2.6" transform="rotate(6 14.8 5.8)" /></svg>
)
const LINKS = [['', 'Бөлме', Home], ['feed', 'Тамақтандыру', Cookie], ['play', 'Ойнау', Gamepad2], ['sleep', 'Ұйықтау', Moon], ['shop', 'Дүкен', ShoppingBag], ['evo', 'Даму кезеңдері', Sparkles]]

export default function PetMenu({ className = '' }) {
  const { s, set } = useApp()
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(s.pet.name)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f)
  }, [open])
  const save = () => { const n = name.trim().slice(0, 16); if (n) set(x => ({ ...x, pet: { ...x.pet, name: n } })); setEdit(false); uiSound('pop') }
  return (
    <div ref={ref} className={`pm ${className}`}>
      <style>{CSS}</style>
      <button className="pm-btn" onClick={() => { setOpen(o => !o); uiSound('tap') }} aria-expanded={open} aria-haspopup="menu">
        <PawIcon className="pm-paw" /><span>{s.pet.name}</span><ChevronDown className={`pm-chev ${open ? 'up' : ''}`} strokeWidth={2.4} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" className="pm-menu" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}>
            {LINKS.map(([to, label, Icon]) => <a key={to} role="menuitem" href={'#/pet' + (to ? '/' + to : '')} onClick={() => setOpen(false)} className={location.hash === '#/pet' + (to ? '/' + to : '') ? 'on' : ''}><Icon strokeWidth={1.9} />{label}</a>)}
            <div className="pm-sep" />
            {edit
              ? <form className="pm-edit" onSubmit={(e) => { e.preventDefault(); save() }}><input autoFocus value={name} maxLength={16} onChange={(e) => setName(e.target.value)} aria-label="Питомец аты" /><button aria-label="Сақтау"><Check strokeWidth={2.6} /></button></form>
              : <button className="pm-rename" onClick={() => { setEdit(true); setName(s.pet.name) }}><Pencil strokeWidth={1.9} />Атын өзгерту</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const CSS = `
.pm { position: relative; z-index: 45; }
.pm-btn { display: inline-flex; align-items: center; gap: calc(14 * var(--u, 1px)); height: calc(60 * var(--u, 1px)); padding: 0 calc(22 * var(--u, 1px)); border-radius: 999px; background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 8px 24px -14px rgba(60, 146, 190,.5); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); font-size: calc(32 * var(--u, 1px)); font-weight: 600; color: #12242E; }
.pm-paw { width: calc(36 * var(--u, 1px)); height: calc(36 * var(--u, 1px)); color: #46B1F0; }
.pm-chev { width: calc(24 * var(--u, 1px)); height: calc(24 * var(--u, 1px)); transition: transform .2s; } .pm-chev.up { transform: rotate(180deg); }
.pm-menu { position: absolute; left: 0; top: calc(100% + 8px); width: 240px; padding: 8px; border-radius: 20px; background: rgba(255,255,255,.94); border: 1px solid #fff; box-shadow: 0 24px 50px -20px rgba(40, 117, 160,.45); backdrop-filter: blur(16px); }
.pm-menu a, .pm-rename { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border-radius: 12px; font-size: 14.5px; font-weight: 600; color: #273B46; text-align: left; }
.pm-menu a:hover, .pm-rename:hover { background: #EDF8FF; } .pm-menu a.on { background: #E6F6FF; color: #2F95CF; }
.pm-menu svg { width: 18px; height: 18px; color: #46B1F0; }
.pm-sep { height: 1px; background: #E8F2F8; margin: 6px 4px; }
.pm-edit { display: flex; gap: 6px; padding: 4px; } .pm-edit input { flex: 1; min-width: 0; height: 38px; border-radius: 12px; border: 1.5px solid #CFEDFF; padding: 0 10px; font-size: 14px; outline: none; } .pm-edit input:focus { border-color: #5CC3FF; }
.pm-edit button { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); } .pm-edit button svg { color: #fff; }
`

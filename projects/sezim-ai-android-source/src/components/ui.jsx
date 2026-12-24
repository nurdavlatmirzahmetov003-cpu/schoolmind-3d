import { forwardRef, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useSpring } from 'framer-motion'
import { X, Phone, ShieldAlert, Sparkles, Cpu, RotateCcw, Loader2, Heart, WifiOff, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { HELPERS } from '../data/catalog'
import { HELPLINES } from '../../shared/helplines.js'
import { BRAND } from '../lib/brand'
import { useApp } from '../lib/store'
import EmotionGem from './EmotionGem'
import { uiSound, haptic } from '../lib/fx'

export const finePointer = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches
const spring = { type: 'spring', stiffness: 380, damping: 30 }

// ================= ЛОГОТИП =================
export function LogoMark({ size = 40, animated = true }) {
  // Ayala AI белгісі: кіру бетінде қол бұлғап күтіп алатын робот (3D рендер, tools/make-icons-robot.py)
  return (
    // Өлшеміне сай сурет (Retina үшін 2×): 48 px дейін — 96, 80 px дейін — 160, үлкені — 256 (бұрын әрқашан 63 KB)
    <motion.img src={size <= 48 ? '/logo-96.png' : size <= 80 ? '/logo-160.png' : '/logo-mark.png'} width={size} height={size} alt="" aria-hidden draggable={false}
      className="shrink-0 select-none drop-shadow-[0_8px_16px_rgba(40,140,230,.38)]" style={{ width: size, height: size }}
      whileHover={animated ? { rotate: -6, scale: 1.06 } : undefined} transition={spring} />
  )
}

export function Logo({ size = 40, withText = true, className = '' }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      {withText && <div className="leading-none hidden min-[400px]:block lg:block">
        <div className="font-display font-black text-[1.2rem] tracking-tight"><span className="grad-text">Ayala</span><span className="text-ink/80"> AI</span></div>
        <div className="text-[10.5px] muted font-semibold mt-1 hidden sm:block">{BRAND.slogan}</div>
      </div>}
    </div>
  )
}

// ================= БАТЫРМА =================
// variant: primary | soft | ghost | glass | danger · size: sm | md | lg · magnetic: компьютерде курсорға тартылады
export const Button = forwardRef(function Button({ variant = 'primary', size = 'md', icon, iconRight, loading, magnetic = false, sound = 'tap', href, className = '', children, onClick, disabled, ...rest }, ref) {
  const x = useMotionValue(0), y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 250, damping: 18 }), sy = useSpring(y, { stiffness: 250, damping: 18 })
  const local = useRef(null)
  const move = (e) => {
    if (!magnetic || !finePointer() || !local.current) return
    const r = local.current.getBoundingClientRect()
    x.set((e.clientX - r.left - r.width / 2) * 0.22); y.set((e.clientY - r.top - r.height / 2) * 0.3)
  }
  const leave = () => { x.set(0); y.set(0) }
  const click = (e) => { if (sound) uiSound(sound); haptic(8); onClick?.(e) }
  const cls = `btn btn-${variant} ${size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : ''} ${!children ? 'btn-icon' : ''} ${className}`
  const Tag = href ? motion.a : motion.button
  return (
    <Tag ref={(n) => { local.current = n; if (typeof ref === 'function') ref(n); else if (ref) ref.current = n }}
      href={href} onClick={click} disabled={disabled || loading} onPointerMove={move} onPointerLeave={leave}
      style={{ x: sx, y: sy }} className={cls} {...rest}>
      {loading ? <Loader2 size={18} className="animate-spin" /> : icon}
      {children}
      {iconRight}
    </Tag>
  )
})

// ================= ИКОНКА ТАҚТАСЫ (clay) =================
export function IconTile({ children, from = 'var(--g1)', to = 'var(--g2)', size = 48, className = '', radius }) {
  return (
    <span className={`clay shrink-0 ${className}`} style={{ width: size, height: size, borderRadius: radius ?? size * 0.32, background: `linear-gradient(140deg, ${from}, ${to})`, '--tile': from, fontSize: size * 0.5 }}>
      <span className="relative z-[1] grid place-items-center">{children}</span>
    </span>
  )
}

// ================= КАРТОЧКА =================
// tilt: курсорға қарай 3D еңкею (тек компьютерде)
export function Card({ as = 'div', tilt = false, hover = false, strong = false, className = '', children, ...rest }) {
  const rx = useMotionValue(0), ry = useMotionValue(0)
  const srx = useSpring(rx, { stiffness: 200, damping: 20 }), sry = useSpring(ry, { stiffness: 200, damping: 20 })
  const M = motion[as] || motion.div
  const move = (e) => {
    if (!tilt || !finePointer()) return
    const r = e.currentTarget.getBoundingClientRect()
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 8); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8)
  }
  return (
    <M onPointerMove={move} onPointerLeave={() => { rx.set(0); ry.set(0) }} style={tilt ? { rotateX: srx, rotateY: sry, transformPerspective: 900 } : undefined}
      className={`card ${strong ? 'card-strong' : ''} ${hover ? 'card-hover' : ''} ${className}`} {...rest}>
      {children}
    </M>
  )
}

// ================= БЕТ ТАҚЫРЫБЫ =================
// Макеттегідей: үлкен қалың тақырып + «ДЕМО» белгісі, ішінде иконка тақтасы жоқ
export function PageHeader({ title, subtitle, right, eyebrow, demo }) {
  const app = useApp()
  if (demo === undefined) demo = !!app?.s?.profile?.demo
  return (
    <motion.div className="flex flex-wrap items-end justify-between gap-4 mb-7" initial="h" animate="v" variants={{ v: { transition: { staggerChildren: 0.07 } } }}>
      <div className="min-w-0">
        {eyebrow && <motion.div variants={{ h: { opacity: 0, y: 6 }, v: { opacity: 1, y: 0 } }} className="eyebrow mb-1">{eyebrow}</motion.div>}
        <motion.div variants={{ h: { opacity: 0, y: 14 }, v: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } } }} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[2.1rem] sm:text-[2.9rem] lg:text-[3.2rem] font-black leading-[1.05] tracking-tight text-[var(--ink)]">{title}</h1>
          {demo && <span className="px-3.5 py-1 rounded-full text-[0.88rem] font-extrabold tracking-wide text-[var(--primary-soft-ink)] bg-[var(--primary-soft)] border border-[var(--border)]">ДЕМО</span>}
        </motion.div>
        {subtitle && <motion.p variants={{ h: { opacity: 0, y: 8 }, v: { opacity: 1, y: 0 } }} className="text-[1.08rem] sm:text-[1.3rem] mt-2 text-[var(--ink-2)]">{subtitle}</motion.p>}
      </div>
      {right && <motion.div className="max-w-full min-w-0" variants={{ h: { opacity: 0, x: 10 }, v: { opacity: 1, x: 0 } }}>{right}</motion.div>}
    </motion.div>
  )
}

// Пайдаланушы аватары (жылтыр градиент шеңбер + бас әріп)
// Иллюстрацияланған аватар (макеттегі қыз бейнесі — SVG-мен салынған, сурет қиылмаған)
const AV_HAIR = ['#3B2618', '#2A1A12', '#5A3520', '#1A272E']
const AV_SKIN = ['#FFD9C4', '#F6CBB0', '#FCE0CF', '#EEC0A0']
const AV_TOP = ['#A2DCFF', '#8FC8FF', '#7FE3C6', '#FFB3D6']
export function Avatar({ name = '', size = 48, variant, boy = false }) {
  const h = [...(name || 'A')].reduce((a, c) => a + c.charCodeAt(0), 0)
  const v = variant ?? h
  const hair = AV_HAIR[v % 4], skin = AV_SKIN[(v >> 2) % 4], top = boy ? '#5B8CFF' : AV_TOP[name ? (v >> 1) % 4 : 0]
  const id = 'av' + useId().replace(/:/g, '')   // бетте бірнеше аватар болса да id қайталанбайды
  return (
    <span className="relative shrink-0 rounded-full overflow-hidden ring-[3px] ring-white shadow-[0_10px_22px_-12px_rgba(63, 168, 227,.7)] block" style={{ width: size, height: size }} title={name}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
        <defs>
          <radialGradient id={id + 'bg'} cx="50%" cy="35%" r="70%"><stop offset="0" stopColor="#F2F7FA" /><stop offset="1" stopColor="#D6E0E6" /></radialGradient>
          <linearGradient id={id + 'hd'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor="#74C2F0" /></linearGradient>
          <radialGradient id={id + 'sk'} cx="45%" cy="40%" r="65%"><stop offset="0" stopColor="#FFF1E8" /><stop offset="1" stopColor={skin} /></radialGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${id}bg)`} />
        {/* артқы шаш + құйрық */}
        {!boy && <path d="M22 48 C 18 70, 14 84, 22 96 L 34 96 C 30 82, 32 66, 34 52 Z" fill={hair} />}
        {!boy && <path d="M70 46 C 80 58, 84 70, 78 82 C 76 70, 72 62, 68 56 Z" fill={hair} />}
        {/* дене: худи */}
        <path d="M16 100 C 18 82, 32 74, 50 74 C 68 74, 82 82, 84 100 Z" fill={`url(#${id}hd)`} />
        {boy && <path d="M30 78 C 36 70, 64 70, 70 78 L 66 84 C 60 78, 40 78, 34 84 Z" fill="#3E6BE8" />}
        <path d="M36 76 C 40 86, 60 86, 64 76 C 58 80, 42 80, 36 76 Z" fill="#fff" opacity=".35" />
        <path d="M44 82 L 43 94 M56 82 L 57 94" stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" strokeLinecap="round" />
        {/* мойын */}
        <path d="M43 64 L 43 76 C 46 79, 54 79, 57 76 L 57 64 Z" fill={skin} />
        {/* бет */}
        <ellipse cx="50" cy="49" rx="20" ry="22" fill={`url(#${id}sk)`} />
        <ellipse cx="30.5" cy="51" rx="3.6" ry="5" fill={skin} />
        {/* шаш: шоқ + кекіл */}
        {!boy && <circle cx="45" cy="17" r="8" fill={hair} />}
        {boy
          ? <path d="M28 48 C 24 30, 34 20, 50 20 C 66 20, 76 30, 72 48 C 70 40, 67 36, 63 34 L 60 39 L 57 32 L 52 38 L 49 31 L 44 37 L 41 31 L 36 38 L 34 34 C 31 38, 29 42, 28 48 Z" fill={hair} />
          : <path d="M28 50 C 26 30, 38 22, 52 23 C 66 24, 74 34, 72 50 C 70 40, 64 32, 54 31 C 46 36, 36 38, 30 46 Z" fill={hair} />}
        <path d="M44 25 C 52 26, 60 30, 63 36" stroke="#fff" strokeOpacity=".22" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* көздер */}
        {[42, 59].map(x => <g key={x}><ellipse cx={x} cy="51" rx="4.1" ry="4.8" fill="#2B1D1A" /><circle cx={x + 1.3} cy="49.4" r="1.4" fill="#fff" /><path d={`M${x - 5} 45.5 Q ${x} 43 ${x + 5} 45.5`} stroke="#2B1D1A" strokeWidth="1.3" fill="none" strokeLinecap="round" /></g>)}
        {/* ұрт, мұрын, ауыз */}
        <ellipse cx="37" cy="58.5" rx="4.2" ry="2.6" fill="#FF9EA8" opacity=".55" />
        <ellipse cx="64" cy="58.5" rx="4.2" ry="2.6" fill="#FF9EA8" opacity=".55" />
        <path d="M50.5 55 q 1.2 2 -0.6 2.6" stroke="#D9937C" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M45.5 61.5 Q 50.5 65.5 55.5 61.5" stroke="#C4566A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    </span>
  )
}

// ================= МОДАЛ / ТӨМЕНГІ ПАРАҚ =================
// Телефонда — төменнен шығатын парақ (төмен сүйреп жабуға болады), компьютерде — ортадағы терезе
export function Modal({ open, onClose, children, title, wide = false }) {
  const [mobile, setMobile] = useState(() => typeof innerWidth !== 'undefined' && innerWidth < 640)
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    uiSound('open')
    const k = (e) => e.key === 'Escape' && closeRef.current?.()
    const r = () => setMobile(innerWidth < 640)
    addEventListener('keydown', k); addEventListener('resize', r)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); removeEventListener('resize', r); document.body.style.overflow = prev }
  }, [open])
  const close = () => { uiSound('close'); onClose?.() }
  return (
    createPortal(<AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="absolute inset-0 bg-[#1A2F3A]/35" style={{ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }} onClick={close} />
          <motion.div ref={panel} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
            drag={mobile ? 'y' : false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} dragListener={mobile}
            onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) close() }}
            className={`relative card card-strong w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[90dvh] overflow-y-auto overscroll-contain px-5 pb-6 pt-3 sm:p-7 rounded-b-none sm:rounded-b-[var(--radius)] safe-bottom`}
            initial={mobile ? { y: '100%' } : { opacity: 0, scale: 0.92, y: 24 }}
            animate={mobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={mobile ? { y: '100%' } : { opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}>
            <div className="sm:hidden mx-auto mb-3 h-1.5 w-11 rounded-full bg-black/15" />
            {title && <div className="flex items-center justify-between gap-3 mb-4"><h2 className="text-xl font-black">{title}</h2>
              <button data-close className="btn btn-ghost btn-sm btn-icon" onClick={close} aria-label="Жабу"><X size={20} /></button></div>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>, document.getElementById("root") || document.body)
  )
}

// ================= ТАБТАР / СЕГМЕНТ =================
export function Tabs({ tabs, value, onChange, size = 'md' }) {
  const id = useId()
  return (
    <div role="tablist" className="relative flex gap-1 overflow-x-auto no-scrollbar p-1 rounded-full w-fit max-w-full bg-white/55 border border-white shadow-[inset_0_1px_3px_rgba(30, 82, 110,.08)]">
      {tabs.map(t => {
        const on = value === t.id
        return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => { if (!on) { uiSound('toggle'); onChange(t.id) } }}
            className={`relative shrink-0 min-h-[44px] rounded-full font-bold transition-colors ${size === 'sm' ? 'px-3.5 py-2 text-[13.5px]' : 'px-4 py-2 text-sm'} ${on ? 'text-white' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'}`}>
            {on && <motion.span layoutId={id} className="absolute inset-0 rounded-full grad-bg shadow-[0_6px_16px_-6px_var(--g1)]" transition={spring} />}
            <span className="relative flex items-center gap-1.5 whitespace-nowrap">{t.icon}{t.label}</span>
          </button>
        )
      })}
    </div>
  )
}
export const Segmented = Tabs

// ================= АУЫСТЫРҒЫШ =================
export function Switch({ checked, onChange, label, desc, disabled }) {
  return (
    <div className="flex items-center gap-3 py-3">
      {(label || desc) && <div className="flex-1 min-w-0"><div className="font-semibold">{label}</div>{desc && <div className="text-xs muted mt-0.5">{desc}</div>}</div>}
      <button role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => { uiSound('toggle'); haptic(6); onChange(!checked) }}
        className={`relative shrink-0 w-[52px] h-[30px] rounded-full transition-colors duration-300 ${checked ? 'grad-bg' : 'bg-black/[.12]'}`}
        style={{ boxShadow: 'inset 0 2px 4px rgba(0,0,0,.12)' }}>
        <motion.span className="absolute top-[3px] w-6 h-6 rounded-full bg-white" style={{ boxShadow: '0 2px 6px rgba(30, 82, 110,.3), inset 0 -2px 0 rgba(0,0,0,.05)' }}
          animate={{ left: checked ? 25 : 3 }} transition={{ type: 'spring', stiffness: 600, damping: 30 }} />
      </button>
    </div>
  )
}

// ================= СЫРҒЫТПА =================
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, suffix = '', color }) {
  const fill = ((value - min) / (max - min)) * 100
  return (
    <label className="block">
      {label && <div className="flex justify-between text-sm font-bold mb-1"><span>{label}</span><span className="tabular-nums" style={{ color }}>{value}{suffix}</span></div>}
      <input type="range" className="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} style={{ '--fill': fill + '%' }} />
    </label>
  )
}

// ================= ПРОГРЕСС =================
export function Progress({ value, max = 100, className = '', grad = 'grad-bg' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  return (
    <div className={`h-2.5 rounded-full bg-black/[.06] overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,.06)] ${className}`} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={`relative h-full rounded-full ${grad} overflow-hidden`} initial={{ width: 0 }} animate={{ width: pct + '%' }} transition={{ type: 'spring', damping: 22, stiffness: 120 }}>
        <span className="absolute inset-0 opacity-40" style={{ background: 'linear-gradient(100deg, transparent 30%, rgba(255,255,255,.9) 50%, transparent 70%) 0 0/250% 100%', animation: 'shimmer 2.4s linear infinite' }} />
      </motion.div>
    </div>
  )
}

export function Ring({ value, max = 100, size = 56, stroke = 5, children }) {
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2, c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value / max))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs><linearGradient id={id}><stop offset="0" stopColor="var(--g1)" /><stop offset="1" stopColor="var(--g2)" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(26, 47, 58,.08)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ type: 'spring', damping: 24, stiffness: 90 }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

// Сан біртіндеп өседі
export function CountUp({ value, duration = 0.9, format = (v) => Math.round(v).toLocaleString('kk-KZ') }) {
  const ref = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const ctrl = animate(prev.current, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: v => { if (ref.current) ref.current.textContent = format(v) } })
    prev.current = value
    return () => ctrl.stop()
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className="tabular-nums">{format(0)}</span>
}

// ================= ЭМОЦИЯ ТАҢДАУ (жылтыр шарлар) =================
export function EmotionPicker({ value, onChange, compact = false }) {
  const rid = useId()
  return (
    <div className={`grid ${compact ? 'grid-cols-4 xl:grid-cols-8' : 'grid-cols-4'} gap-2 sm:gap-2.5`}>
      {EMO_KEYS.map((k, i) => {
        const e = EMOTIONS[k]; const on = value === k
        return (
          <motion.button key={k} type="button" aria-pressed={on} aria-label={e.kk} onClick={() => { uiSound('pop'); haptic(10); onChange(k) }}
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
            whileHover={{ y: -5 }} whileTap={{ scale: 0.88 }}
            className={`group relative rounded-[22px] pt-2 pb-2 px-1 flex flex-col items-center gap-1 transition-colors ${on ? 'bg-white shadow-[0_12px_26px_-12px_rgba(50, 134, 180,.4)]' : 'hover:bg-white/60'}`}>
            {on && <motion.span layoutId={rid} className="absolute inset-0 rounded-[22px] border-2" style={{ borderColor: e.color }} transition={spring} />}
            <motion.span animate={on ? { rotate: [0, -8, 8, 0], scale: 1.1 } : { scale: 1 }} transition={{ duration: 0.5 }} className="relative">
              <EmotionGem emotion={k} size={compact ? 46 : 58} glow={on} />
            </motion.span>
            <span className={`text-[11.5px] font-semibold leading-tight text-center ${on ? '' : 'text-[var(--ink-2)]'}`} style={on ? { color: e.dark } : undefined}>{e.kk}</span>
          </motion.button>
        )
      })}
    </div>
  )
}

// ================= ҰСАҚ КОМПОНЕНТТЕР =================
export function HelperAvatar({ id = 'robo', size = 44, talking = false }) {
  const h = HELPERS.find(x => x.id === id) || HELPERS[0]
  return (
    <motion.div className={`shrink-0 rounded-full bg-gradient-to-br ${h.grad} grid place-items-center ring-4 ring-white shadow-[0_8px_18px_-8px_rgba(30, 82, 110,.5)]`} style={{ width: size, height: size, fontSize: size * 0.55 }}
      animate={talking ? { scale: [1, 1.08, 1], rotate: [0, -4, 4, 0] } : { scale: 1 }} transition={{ duration: 0.7, repeat: talking ? Infinity : 0 }}>
      <span aria-hidden>{h.emoji}</span>
    </motion.div>
  )
}

export function Stat({ icon, label, value, sub, from, to, grad }) {
  return (
    <Card className="p-4 flex items-center gap-3">
      {grad ? <span className={`clay w-[46px] h-[46px] shrink-0 bg-gradient-to-br ${grad} text-xl`}><span className="relative z-[1]">{icon}</span></span>
        : <IconTile size={46} from={from} to={to}>{icon}</IconTile>}
      <div className="min-w-0"><div className="text-xs muted font-semibold">{label}</div><div className="text-xl font-black leading-tight truncate font-display">{value}</div>{sub && <div className="text-xs muted">{sub}</div>}</div>
    </Card>
  )
}

export function Badge({ children, tone = 'violet', className = '' }) {
  const t = {
    violet: 'bg-[#F1ECFC] text-[#5B3FA6] border border-[#D4C5F5]',
    green: 'bg-[#E4F8EE] text-[#0F764A] border border-[#A7E3C6]',
    amber: 'bg-[#FFF4DC] text-[#8A4F00] border border-[#FFD68A]',
    rose: 'bg-[#FDECEF] text-[#C2253E] border border-[#F5B8C2]',
    sky: 'bg-[#E1F2FF] text-[#135085] border border-[#CEE1F1]',
    grad: 'grad-bg text-white',
  }[tone] || 'bg-[#E1F2FF] text-[#135085]'
  return <span className={`inline-flex items-center gap-1 text-[12px] font-extrabold px-2.5 py-1 rounded-full whitespace-nowrap ${t} ${className}`}>{children}</span>
}

export function StatusBanner({ tone = 'info', title, text, action, className = '' }) {
  const Icon = { info: Info, lavender: Sparkles, success: CheckCircle2, warning: AlertTriangle, danger: ShieldAlert, offline: WifiOff }[tone] || Info
  return (
    <div className={`status-banner status-banner--${tone} ${className}`} role={tone === 'danger' || tone === 'offline' ? 'alert' : 'status'}>
      <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && <div className="font-extrabold">{title}</div>}
        {text && <div className="text-[13.5px] opacity-95 mt-0.5">{text}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function LoadingCard({ lines = 3, className = '' }) {
  return (
    <div className={`card card-solid p-5 grid gap-3 ${className}`} aria-busy="true" aria-label="Жүктелуде">
      <div className="flex items-center gap-3">
        <Skeleton w={46} h={46} round />
        <div className="flex-1 grid gap-2"><Skeleton h={15} w="58%" /><Skeleton h={12} w="36%" /></div>
      </div>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} h={13} w={i === lines - 1 ? '72%' : '100%'} />)}
    </div>
  )
}

export function Tooltip({ text, children }) {
  const [o, setO] = useState(false)
  return (
    <span className="relative inline-flex" onPointerEnter={() => finePointer() && setO(true)} onPointerLeave={() => setO(false)} onFocus={() => setO(true)} onBlur={() => setO(false)}>
      {children}
      <AnimatePresence>{o && <motion.span role="tooltip" initial={{ opacity: 0, y: 4, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 rounded-xl bg-[#1A2F3A] text-white text-xs font-semibold whitespace-nowrap pointer-events-none z-50 shadow-lg">{text}</motion.span>}</AnimatePresence>
    </span>
  )
}

export function Skeleton({ className = '', h = 16, w = '100%', round }) {
  return <div className={`skeleton ${className}`} style={{ height: h, width: w, borderRadius: round ? 999 : undefined }} />
}

export function Spinner({ label = 'Жүктелуде…' }) {
  return <div className="flex items-center gap-2 muted text-sm font-semibold" role="status"><span className="dot" /><span className="dot" /><span className="dot" /><span className="ml-1">{label}</span></div>
}

export function Empty({ icon = '🌱', title, text, action }) {
  return (
    <div className="text-center py-10 px-4">
      <div className="relative w-24 h-24 mx-auto mb-4 grid place-items-center">
        <span className="absolute inset-0 rounded-full grad-bg-3 opacity-20 blur-xl" />
        <span className="absolute inset-3 rounded-full bg-white/70 shadow-inner" />
        <span className="relative text-5xl floaty">{icon}</span>
      </div>
      <div className="font-black text-lg font-display">{title}</div>
      {text && <p className="muted mt-1 max-w-sm mx-auto text-[15px]">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Бірдеңе дұрыс болмады', text = 'Интернет байланысын тексеріп, қайта көр.', onRetry, icon = '🛠️' }) {
  return (
    <div className="text-center py-10 px-4">
      <motion.div className="text-5xl" aria-hidden="true" animate={{ rotate: [0, -8, 8, -4, 0] }} transition={{ duration: 0.8 }}>{icon}</motion.div>
      <div className="font-black text-lg font-display mt-3">{title}</div>
      <p className="muted mt-1 max-w-sm mx-auto">{text}</p>
      {onRetry && <Button className="mt-5" variant="soft" icon={<RotateCcw size={17} />} onClick={onRetry}>Қайта көру</Button>}
    </div>
  )
}

export function SourceBadge({ source }) {
  if (!source) return null
  if (source === 'gemini') return <Badge tone="green"><Sparkles size={12} /> Gemini ЖИ</Badge>
  if (source === 'safety') return <Badge tone="rose"><ShieldAlert size={12} /> Қауіпсіздік жүйесі</Badge>
  if (source === 'device') return <Badge tone="sky"><Cpu size={12} /> Құрылғыдағы ЖИ</Badge>
  if (source === 'support') return <Badge tone="rose"><Heart size={12} /> Қолдау режимі</Badge>
  return <Badge tone="amber"><Cpu size={12} /> Демо талдау (ЖИ емес)</Badge>
}

export function CrisisCard({ compact = false }) {
  return (
    <div className="rounded-[22px] border border-rose-200 bg-gradient-to-br from-rose-50 to-orange-50 p-4 shadow-[0_10px_30px_-16px_rgba(244,63,94,.5)]">
      <div className="flex items-center gap-2 font-black text-rose-700"><ShieldAlert size={20} /> Сен жалғыз емессің 💜</div>
      {!compact && <p className="text-sm mt-1 text-rose-900/80">Ата-анаңа немесе мұғаліміңе хабар жіберілді. Қазір сенімді ересек адаммен сөйлес.</p>}
      <div className="grid sm:grid-cols-3 gap-2 mt-3">
        {HELPLINES.map(h => (
          <a key={h.num} href={`tel:${h.num}`} className="flex items-center gap-2 bg-white rounded-2xl p-2.5 hover:shadow-md transition">
            <span className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-500 to-orange-400 text-white grid place-items-center shrink-0"><Phone size={16} /></span>
            <span className="leading-tight"><b className="text-lg">{h.num}</b><br /><span className="text-[11px] muted">{h.title}</span></span>
          </a>
        ))}
      </div>
    </div>
  )
}

// Экранға кіргенде пайда болу
export function Reveal({ children, delay = 0, y = 18, className = '' }) {
  return <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}>{children}</motion.div>
}

// Тінтуірге қарай жылжитын параллакс
export function useParallax(strength = 12) {
  const x = useMotionValue(0), y = useMotionValue(0)
  useEffect(() => {
    if (!finePointer()) return
    const f = (e) => { x.set((e.clientX / innerWidth - 0.5) * strength); y.set((e.clientY / innerHeight - 0.5) * strength) }
    addEventListener('pointermove', f, { passive: true })
    return () => removeEventListener('pointermove', f)
  }, [strength, x, y])
  return { x: useSpring(x, { stiffness: 60, damping: 20 }), y: useSpring(y, { stiffness: 60, damping: 20 }) }
}

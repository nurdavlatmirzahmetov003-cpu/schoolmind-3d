// Ayala v3 — сабақтың дизайн жүйесі (1-кезең). Сабақ ішінде тек осы компоненттер қолданылады.
// Button · IconButton · Chip · Card · Callout · ProgressDots · Tile · Stat · EmptyState · Modal · BottomSheet · Toast · Actions
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import './ui.css'

const cx = (...a) => a.filter(Boolean).join(' ')

// Батырма. variant: primary (экранда біреу) · secondary · soft · ghost · danger · ok; size: sm (44) · md (48) · lg (54)
// href берілсе — <a>; external — жаңа терезе. loading — айналма белгі және өшірулі.
export function Button({ variant = 'primary', size = 'md', block, icon, iconRight, loading, href, external, className, children, type = 'button', disabled, ...rest }) {
  const cls = cx('ui-btn', `ui-btn--${variant}`, size !== 'md' && `ui-btn--${size}`, block && 'ui-btn--block', className)
  const inner = <>{loading ? <span className="ui-spin" aria-hidden="true" /> : icon}{children != null && <span className="ui-btn-t">{children}</span>}{iconRight}</>
  if (href) return <a className={cls} href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} aria-disabled={disabled || undefined} data-variant={variant} {...rest}>{inner}</a>
  return <button type={type} className={cls} disabled={disabled || loading} data-variant={variant} {...rest}>{inner}</button>
}

// Тек иконкалы батырма — label міндетті (экран оқу құралдары үшін)
export function IconButton({ label, variant, className, children, ...rest }) {
  return <button type="button" className={cx('ui-ibtn', variant && `ui-ibtn--${variant}`, className)} aria-label={label} title={label} {...rest}>{children}</button>
}

// Белгі (басылмайды). onClick берілсе — таңдау чипі (aria-pressed).
export function Chip({ tone, on, onClick, className, children, ...rest }) {
  if (onClick) return <button type="button" className={cx('ui-chip', className)} aria-pressed={!!on} onClick={onClick} {...rest}>{children}</button>
  return <span className={cx('ui-chip', tone && `ui-chip--${tone}`, className)} {...rest}>{children}</span>
}

// Карточка. tone: tint (ішкі бөлім) · flat; title + num — нөмірленген тақырып
export function Card({ tone, pad, title, num, as: Tag = 'section', className, children, ...rest }) {
  return <Tag className={cx('ui-card', tone && `ui-card--${tone}`, pad && `ui-card--pad-${pad}`, className)} {...rest}>
    {title && <h3 className="ui-card-h">{num != null && <em className="ui-num">{num}</em>}{title}</h3>}
    {children}
  </Tag>
}

const CALLOUT_I = { tip: '💡', warn: '⚠️', info: 'ℹ️', ok: '✅', bad: '❗' }
export function Callout({ tone = 'info', icon, className, children, ...rest }) {
  return <div className={cx('ui-callout', `ui-callout--${tone}`, className)} role={tone === 'bad' || tone === 'warn' ? 'alert' : undefined} {...rest}>
    <span className="ui-callout-i" aria-hidden="true">{icon ?? CALLOUT_I[tone]}</span><div>{children}</div>
  </div>
}

export function ProgressDots({ total, current, label = true, className }) {
  if (!total || total < 2) return null
  return <div className={cx('ui-dots', className)} role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current + 1} aria-label={`${current + 1} / ${total}`}>
    {Array.from({ length: total }, (_, k) => <i key={k} className={k < current ? 'done' : k === current ? 'on' : ''} />)}
    {label && <small>{current + 1}/{total}</small>}
  </div>
}

// Таңдау плиткасы: иконка + жазу (+ түсіндірме); row — көлденең
export function Tile({ icon, title, sub, on, row, className, children, ...rest }) {
  return <button type="button" className={cx('ui-tile', row && 'ui-tile--row', className)} aria-pressed={on === undefined ? undefined : !!on} {...rest}>
    {icon != null && <span className="ui-tile-i" aria-hidden="true">{icon}</span>}
    {(title || sub) && <span>{title}{sub && <small style={{ display: 'block' }}>{sub}</small>}</span>}
    {children}
  </button>
}
export const Tiles = ({ min = 120, className, children, style }) => <div className={cx('ui-tiles', className)} style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, ...style }}>{children}</div>

export function Stat({ icon, value, label, className }) {
  return <div className={cx('ui-stat', className)}>{icon && <span className="ui-stat-i" aria-hidden="true">{icon}</span>}<b>{value}</b><small>{label}</small></div>
}

export function EmptyState({ icon = '🌱', title, text, action }) {
  return <div className="ui-empty"><span className="ui-empty-i" aria-hidden="true">{icon}</span>{title && <b>{title}</b>}{text && <p>{text}</p>}{action}</div>
}

export const Actions = ({ align, className, children }) => <div className={cx('ui-actions', align && `ui-actions--${align}`, className)}>{children}</div>

// Escape пернесімен жабу және фокусты ішке апару
function useDialog(open, onClose, ref) {
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    const t = setTimeout(() => ref.current?.querySelector('button, [href], input, textarea, select')?.focus?.(), 60)
    const k = (e) => { if (e.key === 'Escape' && onClose) onClose() }
    window.addEventListener('keydown', k)
    return () => { clearTimeout(t); window.removeEventListener('keydown', k); prev?.focus?.() }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}

// Ортадағы терезе (маңызды үзіліс: фокус, шаршау, үзіліс). closable=false — тек ішкі батырмамен жабылады.
export function Modal({ open, onClose, label, closable = true, className, children }) {
  const ref = useRef(null)
  useDialog(open, closable ? onClose : null, ref)
  return createPortal(<AnimatePresence>{open && (
    <motion.div className="ui-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => { if (closable && e.target === e.currentTarget) onClose?.() }}>
      <motion.div ref={ref} className={cx('ui-modal', className)} role="dialog" aria-modal="true" aria-label={label} initial={{ y: 24, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 16, opacity: 0 }} transition={{ duration: 0.22 }}>
        {closable && onClose && <IconButton className="ui-modal-x" label="Жабу" onClick={onClose}><X size={20} /></IconButton>}
        {children}
      </motion.div>
    </motion.div>)}</AnimatePresence>, document.body)
}

// Төменнен шығатын парақ (телефон) · оң жақ панель (≥ 1024 px)
export function BottomSheet({ open, onClose, title, icon, className, children }) {
  const ref = useRef(null)
  useDialog(open, onClose, ref)
  const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches
  return createPortal(<AnimatePresence>{open && (
    <motion.div className="ui-sheet-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="ui-sheet-bg" onClick={onClose} />
      <motion.div ref={ref} className={cx('ui-sheet', className)} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}
        initial={wide ? { x: 40, opacity: 0 } : { y: '100%' }} animate={wide ? { x: 0, opacity: 1 } : { y: 0 }} exit={wide ? { x: 40, opacity: 0 } : { y: '100%' }} transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}>
        <div className="ui-sheet-grip" aria-hidden="true" />
        <div className="ui-sheet-h">{icon}{title}</div>
        <IconButton className="ui-sheet-x" label="Жабу" onClick={onClose}><X size={20} /></IconButton>
        <div className="ui-sheet-b">{children}</div>
      </motion.div>
    </motion.div>)}</AnimatePresence>, document.body)
}

// Қысқа хабар (жауап, бонус). inline — орнында; әйтпесе төменгі жолақтың үстінде қалқып шығады.
export function Toast({ show, tone, inline, children }) {
  const node = <AnimatePresence>{show && <motion.div className={cx('ui-toast', tone && `ui-toast--${tone}`, inline && 'ui-toast--inline')} role="status" aria-live="polite"
    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}>{children}</motion.div>}</AnimatePresence>
  return inline ? node : createPortal(node, document.body)
}

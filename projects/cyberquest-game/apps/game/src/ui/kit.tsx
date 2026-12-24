// Shared UI pieces: icons from content ids, currency chips, stat bars, modal frame, toasts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { fullscreenAvailable, isFullscreen, toggleFullscreen } from '../app/embed';
import { motion, AnimatePresence } from 'motion/react';
import {
  Hand, UserRoundCheck, ThumbsUp, HandHeart, Megaphone, Signpost, Crown, Music, Disc3, Zap, Flame, Cross, BatteryCharging, RadioTower,
  ScanSearch, Flashlight, Binary, KeyRound, Compass, Backpack, Shield, HardHat, Coins, Gem, Ticket, X, Sparkles, Cookie, Cherry, Fish, CircleDot, Spline, Crosshair, Mouse, type LucideIcon } from 'lucide-react';
import { useGame } from '../app/store';
import { sfx } from '../app/audio';

const ICONS: Record<string, LucideIcon> = {
  hand: Hand, 'user-round-check': UserRoundCheck, 'thumbs-up': ThumbsUp, 'hand-heart': HandHeart, megaphone: Megaphone, signpost: Signpost, crown: Crown,
  music: Music, 'disc-3': Disc3, zap: Zap, flame: Flame, cross: Cross, 'battery-charging': BatteryCharging, 'radio-tower': RadioTower,
  'scan-search': ScanSearch, flashlight: Flashlight, binary: Binary, 'key-round': KeyRound, compass: Compass, backpack: Backpack,
  shield: Shield, 'hard-hat': HardHat, cookie: Cookie, cherry: Cherry, fish: Fish, 'circle-dot': CircleDot, spline: Spline, crosshair: Crosshair, mouse: Mouse,
};
export const Icon = ({ name, size = 22, className }: { name: string; size?: number; className?: string }) => { const C = ICONS[name] ?? Sparkles; return <C size={size} className={className} aria-hidden />; };

/** rendered 512 px icons of the 3D models (M5, tools/blender/items.py & weapons.py) */
const ART = new Set(['medkit', 'energy', 'emp', 'scanner', 'flashlight', 'decoder', 'lockpick', 'compass', 'backpack', 'vest1', 'vest2', 'vest3', 'helmet1', 'helmet2', 'helmet3', 'shield_cell',
  'ev_bracelet', 'ev_phone', 'ev_usb', 'ev_keycard', 'ev_qr', 'ev_chip', 'ev_router', 'ev_recorder', 'ev_photo', 'ev_token',
  'snack_cookie', 'snack_berry', 'snack_fish', 'snack_battery', 'toy_ball', 'toy_yarn', 'toy_laser', 'toy_disc', 'toy_mouse'].map(i => 'item-' + i)
  .concat(['pistol', 'smg', 'rifle', 'scatter', 'rail', 'emp_launcher', 'baton'].map(w => 'wpn-' + w)));
/** chapter evidence → its 3D evidence object (inventory «Дәлелдер») */
export const EVIDENCE_ART = ['ev_bracelet', 'ev_phone', 'ev_usb', 'ev_keycard', 'ev_qr', 'ev_recorder', 'ev_photo', 'ev_chip', 'ev_router', 'ev_token'];
/** the rendered model icon when one exists (art id like "item-medkit" / "wpn-rail"), otherwise the line icon */
export const Art = ({ art, icon = 'sparkles', size = 30, className }: { art: string; icon?: string; size?: number; className?: string }) =>
  ART.has(art) ? <img src={`icons/${art}.png`} alt="" width={Math.round(size * 1.7)} height={Math.round(size * 1.7)} draggable={false} className={`object-contain drop-shadow-[0_4px_10px_#0008] ${className ?? ''}`} />
    : <Icon name={icon} size={size} className={className} />;

export const CUR = { gold: { Icon: Coins, color: '#fbbf24', name: 'Алтын' }, diamonds: { Icon: Gem, color: '#67e8f9', name: 'Алмаз' }, tokens: { Icon: Ticket, color: '#f472b6', name: 'Жетон' } } as const;
export type CurrencyId = keyof typeof CUR;
export const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n.toLocaleString('ru-RU');

export function Price({ price, currency, className = '' }: { price: number; currency: CurrencyId; className?: string }) {
  const c = CUR[currency];
  return <span className={'inline-flex items-center gap-1 font-bold ' + className} style={{ color: c.color }}><c.Icon size={15} aria-hidden />{price === 0 ? 'Тегін' : fmt(price)}<span className="sr-only"> {c.name}</span></span>;
}

export function Btn({ children, onClick, kind = 'default', className = '', disabled, title, type = 'button' }: { children: ReactNode; onClick?: () => void; kind?: 'default' | 'primary' | 'gold'; className?: string; disabled?: boolean; title?: string; type?: 'button' | 'submit' }) {
  return <button type={type} title={title} disabled={disabled} onClick={() => { sfx('click'); onClick?.(); }} onPointerEnter={() => sfx('hover')}
    className={`btn cut-sm pe px-4 py-2 ${kind === 'primary' ? 'btn-primary' : kind === 'gold' ? 'btn-gold' : ''} ${className}`}>{children}</button>;
}

export function StatBar({ label, value, max = 100, color = '#6ee7ff' }: { label: string; value: number; max?: number; color?: string }) {
  return <div className="flex items-center gap-2 text-sm"><span className="w-28 shrink-0 text-muted">{label}</span>
    <div className="h-1.5 flex-1 bg-white/10" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}><div className="h-full" style={{ width: `${Math.min(100, value / max * 100)}%`, background: color, boxShadow: `0 0 8px ${color}` }} /></div>
    <span className="w-8 text-right tabular-nums">{value}</span></div>;
}

/** Full-screen menu panel with the cyber open animation. */
/** M12 accessibility: focus moves into an open dialog, Tab stays inside it, Esc closes it, focus returns afterwards */
export function useDialogFocus(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const before = document.activeElement as HTMLElement | null;
    const items = () => [...el.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
    const t = setTimeout(() => { if (!el.contains(document.activeElement)) (items()[0] ?? el).focus({ preventScroll: true }); }, 60);
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab') return;
      const list = items(); if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); } else if (!e.shiftKey && i === list.length - 1) { e.preventDefault(); list[0].focus(); }
    };
    addEventListener('keydown', key, true);
    return () => { clearTimeout(t); removeEventListener('keydown', key, true); if (before && document.contains(before)) before.focus({ preventScroll: true }); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

export function Modal({ title, subtitle, children, wide = true }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  const open = useGame(s => s.open);
  const ref = useDialogFocus(() => { sfx('close'); open(null); });
  return (
    <motion.div ref={ref} tabIndex={-1} className="pe absolute inset-0 flex items-center justify-center bg-[#04061acc] p-3 outline-none sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
      onClick={e => { if (e.target === e.currentTarget) open(null); }} role="dialog" aria-modal="true" aria-label={title}>
      <motion.div className={`glass cut scan relative flex max-h-full w-full flex-col ${wide ? 'max-w-6xl' : 'max-w-2xl'}`} style={{ height: wide ? 'min(86vh, 760px)' : undefined }}
        initial={{ opacity: 0, scaleY: 0.02, scaleX: 0.7 }} animate={{ opacity: 1, scaleY: 1, scaleX: 1 }} exit={{ opacity: 0, scaleY: 0.02 }} transition={{ type: 'spring', stiffness: 360, damping: 30 }}>
        <header className="flex items-center gap-3 border-b border-cyan/25 px-5 py-3">
          <span className="h-6 w-1.5 grad-bg" />
          <div className="min-w-0 flex-1"><h2 className="grad-text m-0 truncate text-2xl font-extrabold uppercase tracking-wider">{title}</h2>{subtitle && <p className="m-0 truncate text-sm text-muted">{subtitle}</p>}</div>
          <Wallet compact />
          <button className="btn cut-sm pe h-10 w-10" onClick={() => { sfx('close'); open(null); }} aria-label="Жабу"><X size={20} /></button>
        </header>
        <div className="scroll min-h-0 flex-1 p-4 sm:p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function Wallet({ compact = false }: { compact?: boolean }) {
  const p = useGame(s => s.profile);
  return <div className={`flex items-center ${compact ? 'gap-3 text-sm' : 'gap-2'}`}>
    {(Object.keys(CUR) as CurrencyId[]).map(k => { const c = CUR[k]; return (
      <div key={k} className={compact ? 'flex items-center gap-1 font-bold tabular-nums' : 'glass cut-sm flex items-center gap-1.5 px-3 py-1.5 font-bold tabular-nums'} title={c.name}>
        <c.Icon size={compact ? 15 : 18} style={{ color: c.color }} aria-hidden /><span>{fmt(p[k])}</span><span className="sr-only">{c.name}</span></div>); })}
  </div>;
}

export function Toasts() {
  const toasts = useGame(s => s.toasts);
  return <div className="absolute left-1/2 top-20 z-50 flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
    <AnimatePresence>{toasts.map(t => (
      <motion.div key={t.id} initial={{ opacity: 0, y: -14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
        className={`glass cut-sm px-4 py-2 text-sm font-semibold ${t.kind === 'warn' ? 'text-pink' : t.kind === 'reward' ? 'text-gold' : 'text-cyan'}`}>{t.text}</motion.div>))}
    </AnimatePresence></div>;
}

export const Tag = ({ children, color = '#6ee7ff' }: { children: ReactNode; color?: string }) => <span className="cut-sm px-2 py-0.5 text-xs font-bold uppercase tracking-wider" style={{ background: color + '26', color, border: `1px solid ${color}66` }}>{children}</span>;

/** M12: full screen on/off (inside the website iframe too, when the host allows it) */
export function FullscreenButton({ className = 'btn cut-sm pe h-11 w-11' }: { className?: string }) {
  const [on, setOn] = useState(isFullscreen());
  useEffect(() => { const f = () => setOn(isFullscreen()); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  if (!fullscreenAvailable()) return null;
  const label = on ? 'Толық экраннан шығу' : 'Толық экран';
  return <button className={className} onClick={() => { sfx('click'); void toggleFullscreen(); }} aria-label={label} title={label}>{on ? <Minimize size={20} /> : <Maximize size={20} />}</button>;
}

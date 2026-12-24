// Chapter overlay: HUD (objective, compass, prompt, PIXEL hint, health), dialogue, lesson, practice, SMS minigame,
// life-skill card, results, pause, map, film subtitles and loading. Everything reads useStory and answers the script.
import { Maximize } from 'lucide-react';
import { fullscreenAvailable, isFullscreen, toggleFullscreen } from '../../app/embed';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquareWarning, TriangleAlert, ShieldCheck, ChevronRight, ChevronLeft, Check, X, Star, Map as MapIcon, Pause, Play, Backpack,
  Settings as Cog, LogOut, Smartphone, Search, Sparkles, Heart, Crosshair, RotateCcw, Home, Gift, SkipForward,
} from 'lucide-react';
import { useStory, type Line } from '../../story/storyStore';
import { active } from '../../story/active';
import { useGame } from '../../app/store';
import { sfx } from '../../app/audio';
import { mouth } from '../../app/voice';
import { t, useLang } from '../../app/i18n';
import { aimState } from '../../app/aim';
import { Btn, Tag } from '../kit';
import { Head, DiffGame, InspectGame, WitnessGame, PasswordGame, OrderGame, ChatGame, IdentifyGame, HackGame } from './Games';
import { VoiceGame, PhotoGame, NetworkGame } from './Games2';
import { BoardGame, QteGame, CertificateView } from './Games3';

const WHO_COLOR: Record<string, string> = { PIXEL: '#67e8f9', MASK: '#f472b6', 'Жүйе': '#fbbf24', 'Баяндаушы': '#cbd5e1' };
const whoColor = (w: string) => WHO_COLOR[w] ?? '#c4b5fd';
const ICONS: Record<string, typeof ShieldCheck> = { 'message-square-warning': MessageSquareWarning, 'triangle-alert': TriangleAlert, 'shield-check': ShieldCheck };

// ---------------------------------------------------------------- HUD
function useView() {
  const [v, setV] = useState({ yaw: Math.PI, x: 0, z: 0 });
  useEffect(() => { const t = setInterval(() => { const sb = active.sb; if (sb) setV({ yaw: sb.rig.yaw, x: sb.player.motor.feet.x, z: sb.player.motor.feet.z }); }, 80); return () => clearInterval(t); }, []);
  return v;
}

function Compass() {
  const target = useStory(s => s.target); const v = useView();
  const W = 420, PX_PER_RAD = W / (Math.PI * 0.9);
  // bearing: yaw of a direction; camera yaw uses atan2(x, z)
  const rel = (b: number) => { let d = b - v.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return -d; };
  const marks = [{ l: 'С', b: Math.PI }, { l: 'Ш', b: -Math.PI / 2 }, { l: 'О', b: 0 }, { l: 'Б', b: Math.PI / 2 }]; // −Z north, −X east… labels in Kazakh initials
  const tb = target ? Math.atan2(target.x - v.x, target.z - v.z) : null, dist = target ? Math.hypot(target.x - v.x, target.z - v.z) : 0;
  return (
    <div className="glass cut-sm relative h-9 overflow-hidden" style={{ width: W }} aria-hidden>
      {marks.map(m => { const x = rel(m.b) * PX_PER_RAD; return Math.abs(x) < W / 2 ? <span key={m.l} className="absolute top-1.5 -translate-x-1/2 text-sm font-bold text-muted" style={{ left: W / 2 + x }}>{m.l}</span> : null; })}
      {Array.from({ length: 24 }, (_, i) => { const x = rel(i / 24 * Math.PI * 2) * PX_PER_RAD; return Math.abs(x) < W / 2 ? <span key={i} className="absolute bottom-0 h-1.5 w-px bg-white/30" style={{ left: W / 2 + x }} /> : null; })}
      {tb !== null && (() => { const x = Math.max(-W / 2 + 14, Math.min(W / 2 - 14, rel(tb) * PX_PER_RAD)); return <span className="absolute top-0.5 flex -translate-x-1/2 flex-col items-center text-[11px] font-bold text-cyan" style={{ left: W / 2 + x }}><span className="text-base leading-none">◆</span>{Math.round(dist)} м</span>; })()}
      <span className="absolute left-1/2 top-0 h-full w-px bg-cyan/50" />
    </div>
  );
}

function Objective() {
  const { objective, chapterTitle, step } = useStory();
  if (!objective) return null;
  return (
    <motion.div key={objective.key + objective.title} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="glass cut w-80 p-3 max-sm:w-64">
      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-violet"><span>{chapterTitle}</span><span>{Math.min(step[0], step[1])}/{step[1]}</span></div>
      <div className="mt-1 text-lg font-extrabold leading-tight text-white">{objective.title}</div>
      <div className="mt-1 text-sm text-white/85">{objective.what}</div>
      <div className="mt-1.5 text-xs text-muted"><span className="text-pink">Неге:</span> {objective.why}</div>
      <div className="mt-1 text-xs text-cyan">{objective.control}</div>
    </motion.div>
  );
}

function Health() {
  const hp = useStory(s => s.hp), maxHp = useStory(s => s.maxHp), left = useStory(s => s.dronesLeft), shield = useStory(s => s.shield), maxShield = useStory(s => s.maxShield), armor = useStory(s => s.armor);
  return <div className="flex items-center gap-3">
    <div className="glass cut-sm flex w-72 flex-col gap-1 px-3 py-2">
      <div className="flex items-center gap-2"><Heart size={16} className="text-pink" />
        <div className="h-2.5 flex-1 bg-white/10"><motion.div className="h-full" animate={{ width: `${hp / maxHp * 100}%` }} style={{ background: hp > 40 ? 'linear-gradient(90deg,#22d3ee,#4ade80)' : '#f43f5e' }} /></div><span className="w-8 text-right text-sm tabular-nums">{hp}</span></div>
      {(maxShield > 0 || armor > 0) && <div className="flex items-center gap-2 text-[11px] text-muted"><ShieldCheck size={14} className="text-cyan" />
        {maxShield > 0 && <div className="h-1.5 flex-1 bg-white/10"><div className="h-full bg-cyan shadow-[0_0_6px_#22d3ee]" style={{ width: `${shield / maxShield * 100}%` }} /></div>}
        {armor > 0 && <span title="Броня зақымды азайтады">броня −{armor}%</span>}</div>}
    </div>
    <div className="glass cut-sm flex items-center gap-2 px-3 py-2 text-sm"><Crosshair size={16} className="text-pink" />Жаулар: <b className="text-pink">{left}</b></div>
  </div>;
}

/** the weapon in the hands: name, level, ammo, reload bar and the keys */
function WeaponHud() {
  const w = useStory(s => s.weapon); if (!w) return null;
  const inf = !Number.isFinite(w.mag);
  return <div className="glass cut-sm flex min-w-56 items-center gap-3 px-3 py-2">
    <img src={`icons/wpn-${w.id}.png`} alt="" className="h-12 w-16 object-contain drop-shadow-[0_0_6px_#22d3ee88]" draggable={false} />
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2 text-sm font-bold"><span className="truncate">{w.slot}. {w.name}</span><span className="text-[10px] text-gold">{'★'.repeat(w.level)}</span></div>
      {w.reload > 0 ? <div className="mt-1 h-1.5 bg-white/10"><div className="h-full bg-gold" style={{ width: `${w.reload * 100}%` }} /></div>
        : <div className="font-mono text-2xl font-black leading-none tabular-nums" style={{ color: !inf && w.ammo <= w.mag * 0.2 ? '#f43f5e' : '#e0f2fe' }}>{inf ? '∞' : w.ammo}<span className="text-sm text-muted">{inf ? '' : ` / ${w.mag}`}</span></div>}
      <div className="text-[10px] text-muted">{w.reload > 0 ? 'Қайта оқталуда…' : '1–7 қару · R қайта оқтау · ЛКМ ату'}</div>
    </div></div>;
}

/** MASK's boss helper: name, phase pips, health and what to do now */
function BossBar() {
  const b = useStory(s => s.boss); if (!b) return null;
  return <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="glass cut-sm w-[min(560px,80vw)] px-4 py-2">
    <div className="flex items-center gap-2"><span className="font-black tracking-wide text-pink">{b.name}</span>
      <span className="ml-auto flex gap-1">{Array.from({ length: b.phases }, (_, i) => <span key={i} className={`h-2 w-5 ${i < b.phase ? 'bg-pink' : 'bg-white/15'}`} />)}</span></div>
    <div className="mt-1 h-3 bg-white/10"><motion.div className="h-full" animate={{ width: `${b.hp / b.max * 100}%` }} style={{ background: 'linear-gradient(90deg,#f43f5e,#d946ef)' }} /></div>
    <div className="mt-1 text-center text-xs text-gold">{b.note}</div></motion.div>;
}

/** crosshair with a hit marker (white) and a shut-down marker (red) */
function Reticle() {
  const hit = useStory(s => s.hitMark), weak = useStory(s => s.weakMark), kill = useStory(s => s.killMark);
  const [m, setM] = useState<0 | 1 | 2 | 3>(0);
  useEffect(() => { if (hit) { setM(1); const t = setTimeout(() => setM(0), 140); return () => clearTimeout(t); } }, [hit]);
  useEffect(() => { if (weak) { setM(3); const t = setTimeout(() => setM(0), 200); return () => clearTimeout(t); } }, [weak]);
  useEffect(() => { if (kill) { setM(2); const t = setTimeout(() => setM(0), 320); return () => clearTimeout(t); } }, [kill]);
  const c = m === 2 ? '#f43f5e' : m === 3 ? '#fde047' : '#ffffff';
  // M12 fix A1: the ring turns red when the shot would hit (directly or through aim assist)
  const [on, setOn] = useState(false);
  // v54: the ring opens up while the spread blooms (sustained fire) and closes for the precise first shot
  const [open, setOpen] = useState(0);
  useEffect(() => { const t = setInterval(() => { setOn(aimState.target); setOpen(aimState.spread); }, 60); return () => clearInterval(t); }, []);
  return <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
    <div style={{ transform: `scale(${1 + open * 0.9})` }} className={`h-6 w-6 rounded-full border-2 transition-[transform,colors] duration-100 ${on ? 'border-pink shadow-[0_0_10px_#f43f5e]' : 'border-cyan/80 shadow-[0_0_8px_#22d3ee]'}`} /><div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
    {m > 0 && [45, 135, 225, 315].map(a => <div key={a} className="absolute left-1/2 top-1/2 h-0.5 origin-left" style={{ width: m === 2 ? 14 : 10, background: c, transform: `rotate(${a}deg) translateX(${m === 2 ? 9 : 7}px)`, boxShadow: `0 0 6px ${c}` }} />)}
  </div>;
}

export function StoryHud() {
  const s = useStory();
  const [flash, setFlash] = useState(0);
  useEffect(() => { if (s.hitFlash) { setFlash(1); const t = setTimeout(() => setFlash(0), 180); return () => clearTimeout(t); } }, [s.hitFlash]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      const st = useStory.getState();
      if (st.film) { st.answer(); return; }
      if (st.mapOpen) { st.set({ mapOpen: false }); return; }
      if (useGame.getState().panel) return; // panels close themselves
      if (st.overlay?.kind === 'pause') st.set({ paused: false, overlay: null }); else if (!st.overlay && !st.dialog) void openPause();
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  const hidden = !!s.film || !!s.loading || s.objective?.key === 'farewell'; // the farewell stage is a cutscene
  return (
    <div className="absolute inset-0">
      {!hidden && <>
        <div className="absolute left-3 top-3 flex flex-col gap-2">
          <button className="btn cut-sm pe h-10 w-10" onClick={() => void openPause()} aria-label="Үзіліс"><Pause size={18} /></button>
          <Objective />
        </div>
        <div className="absolute left-1/2 top-3 flex -translate-x-1/2 flex-col items-center gap-1.5"><Compass />
          {s.timer && <div className={`glass cut-sm px-4 py-1 font-mono text-xl font-black ${s.timer.left < 10 ? 'text-pink' : 'text-gold'}`}>{s.timer.label} {Math.floor(s.timer.left / 60)}:{String(Math.max(0, Math.floor(s.timer.left % 60))).padStart(2, '0')}</div>}
          {s.counter && <div className="glass cut-sm px-4 py-1 text-sm font-bold text-cyan">{s.counter.label}: {s.counter.n}/{s.counter.total}</div>}
          {s.combat && <BossBar />}</div>
        <div className="absolute right-3 top-3 flex gap-2">
          <button className="btn cut-sm pe h-10 px-3 text-sm" onClick={() => s.set({ mapOpen: true })}><MapIcon size={16} />Карта · M</button>
          <button className="btn cut-sm pe h-10 px-3 text-sm" onClick={() => useGame.getState().open('inventory')}><Backpack size={16} />Рюкзак · Tab</button>
        </div>
        {s.combat && <div className="absolute bottom-24 left-3"><Health /></div>}
        {s.combat && <div className="absolute bottom-3 right-3"><WeaponHud /></div>}
        {s.combat && <Reticle />}
        <AnimatePresence>{s.prompt && !s.dialog && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-28 left-1/2 -translate-x-1/2"><div className="glass cut-sm px-5 py-2.5 text-lg font-bold text-cyan neon-line">{s.prompt}</div></motion.div>}</AnimatePresence>
        <AnimatePresence>{s.hint && !s.dialog && <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="absolute bottom-3 left-3 flex max-w-md items-end gap-2">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-cyan bg-[#0a1030] font-black text-cyan">PIXEL</div>
          <div className="glass cut-sm px-4 py-2.5 text-sm">{s.hint}</div></motion.div>}</AnimatePresence>
        {!s.hint && !s.dialog && !s.overlay && <div className="glass cut-sm absolute bottom-3 left-3 px-3 py-1.5 text-xs text-muted">V — PIXEL кеңесі · M — карта · Tab — рюкзак · Esc — үзіліс</div>}
      </>}
      <AnimatePresence>{flash > 0 && <motion.div initial={{ opacity: 0.6 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 160px 40px #f43f5ecc' }} />}</AnimatePresence>
      <AnimatePresence>{s.dialog && <Dialog key={s.dialog.text} line={s.dialog} />}</AnimatePresence>
      <AnimatePresence>{s.overlay && <OverlayHost key={s.overlay.kind + JSON.stringify(s.overlay.data).length} o={s.overlay} />}</AnimatePresence>
      <AnimatePresence>{s.mapOpen && <MapOverlay />}</AnimatePresence>
      {s.film && <FilmOverlay f={s.film} />}
      {s.loading && <Loading l={s.loading} />}
    </div>
  );
}

async function openPause() {
  const st = useStory.getState(); if (st.overlay || st.dialog || st.film) return;
  st.set({ paused: true, overlay: { kind: 'pause', data: null } });
}

// ---------------------------------------------------------------- dialogue
function Dialog({ line: src }: { line: Line }) {
  // M12: translate before the typewriter (partial text would not match the dictionary); the voice keeps the Kazakh line
  const lang = useLang(), line = useMemo(() => ({ ...src, text: t(src.text) }), [src, lang]);
  const [n, setN] = useState(0); const full = n >= line.text.length;
  useEffect(() => { if (full) return; const t = setTimeout(() => setN(x => Math.min(line.text.length, x + 2)), 16); return () => clearTimeout(t); }, [n, full, line.text.length]);
  const next = () => { if (!full) setN(line.text.length); else { sfx('click'); useStory.getState().answer(); } };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); next(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const c = whoColor(line.who);
  return (
    <motion.div className="pe absolute inset-x-0 bottom-0 flex justify-center p-3 sm:p-5" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} onClick={next}>
      {/* the name tag sits outside the clipped (.cut) box, otherwise its upper half is cut off */}
      <div className="relative w-full max-w-3xl cursor-pointer" role="dialog" aria-live="polite">
        <div className="glass cut scan p-4 pl-5 pt-5 sm:p-5 sm:pt-6">
          <p className="m-0 mt-1 min-h-14 text-lg leading-relaxed">{line.text.slice(0, n)}<span className="opacity-0">{line.text.slice(n)}</span></p>
          <div className="mt-1 flex items-center justify-end gap-1 text-xs text-muted">{full ? <>Жалғастыру · E / Space <ChevronRight size={14} /></> : '…'}</div>
        </div>
        <div className="absolute -top-3.5 left-5 z-10 flex items-center gap-2 cut-sm px-3 py-0.5 text-sm font-black tracking-widest" style={{ background: c, color: '#060a20' }}>{line.who}<VoiceMeter /></div>
      </div>
    </motion.div>
  );
}

/** M11: five bars that move with the voice of the line being spoken (hidden when the line has no recording) */
function VoiceMeter() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0; const lvl = [0, 0, 0, 0, 0];
    const tick = () => {
      const m = mouth(), el = ref.current;
      if (el) {
        el.style.opacity = m ? '1' : '0';
        [...el.children].forEach((b, i) => { const want = m ? m.open * (0.55 + 0.45 * Math.abs(Math.sin(performance.now() / (90 + i * 37) + i))) : 0; lvl[i] += (want - lvl[i]) * 0.5; (b as HTMLElement).style.transform = `scaleY(${0.15 + lvl[i] * 0.85})`; });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, []);
  return <span ref={ref} aria-hidden className="flex h-3.5 items-center gap-[2px] transition-opacity" style={{ opacity: 0 }}>{[0, 1, 2, 3, 4].map(i => <span key={i} className="block h-full w-[3px] origin-center rounded-sm" style={{ background: '#060a20', transform: 'scaleY(0.15)' }} />)}</span>;
}

// ---------------------------------------------------------------- overlays
// the overlay is passed in (not read from the store) because it keeps rendering during its exit animation,
// when the store value is already null
function OverlayHost({ o }: { o: { kind: string; data: any } | null }) {
  if (!o) return null; // an exiting overlay can be re-rendered after the store cleared it
  const G: Record<string, (p: { data: any }) => React.ReactNode> = { diff: DiffGame, inspect: InspectGame, witness: WitnessGame, password: PasswordGame, order: OrderGame, chat: ChatGame, identify: IdentifyGame, hack: HackGame, voice: VoiceGame, photo: PhotoGame, network: NetworkGame, board: BoardGame, qte: QteGame, certificate: CertificateView };
  const body = o.kind === 'lesson' ? <Lesson data={o.data} /> : o.kind === 'practice' ? <Practice data={o.data} /> : o.kind === 'sms' ? <SmsGame data={o.data} />
    : o.kind === 'card' ? <LifeCard data={o.data} /> : o.kind === 'results' ? <Results data={o.data} /> : G[o.kind] ? (() => { const C = G[o.kind]; return <C data={o.data} />; })() : <PauseMenu />;
  return <motion.div className="pe absolute inset-0 flex items-center justify-center bg-[#04061ad0] p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div className="glass cut scan relative flex max-h-full w-full max-w-4xl flex-col" initial={{ scaleY: 0.03, scaleX: 0.7, opacity: 0 }} animate={{ scaleY: 1, scaleX: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 340, damping: 30 }}>{body}</motion.div>
  </motion.div>;
}

function Lesson({ data }: { data: { slides: { title: string; icon: string; text: string; bullets: string[] }[]; tier: number } }) {
  const [i, setI] = useState(0); const s = data.slides[i], last = i === data.slides.length - 1, Ic = ICONS[s.icon] ?? ShieldCheck;
  return <>
    <Head tag="PIXEL-дің сабағы" title={s.title} right={<div className="flex gap-1.5">{data.slides.map((_, k) => <span key={k} className={`h-2 w-6 ${k <= i ? 'grad-bg' : 'bg-white/15'}`} />)}</div>} />
    <div className="scroll min-h-0 flex-1 p-5 sm:p-7">
      <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="flex flex-col gap-5 sm:flex-row">
        <div className="grid h-28 w-28 shrink-0 place-items-center self-center rounded-full border-2 border-cyan/60 bg-cyan/10 shadow-[0_0_30px_#22d3ee44]"><Ic size={58} className="text-cyan" /></div>
        <div className="flex-1"><p className="mt-0 text-xl leading-relaxed">{s.text}</p>
          {s.bullets.length > 0 && <ul className="m-0 flex list-none flex-col gap-2.5 p-0">{s.bullets.map((b, k) => <motion.li key={k} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + k * 0.08 }} className="flex items-start gap-3 text-lg">
            <span className="grad-bg mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black">{k + 1}</span>{b}</motion.li>)}</ul>}</div>
      </motion.div>
    </div>
    <footer className="flex items-center justify-between border-t border-cyan/20 px-5 py-3">
      <Btn disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={18} />Артқа</Btn>
      <span className="text-sm text-muted">{i + 1} / {data.slides.length}</span>
      <Btn kind="primary" onClick={() => last ? useStory.getState().answer() : setI(i + 1)}>{last ? <>Жаттығуға өту <Check size={18} /></> : <>Келесі <ChevronRight size={18} /></>}</Btn>
    </footer>
  </>;
}

type PItem = { type: 'choice'; q: string; options: string[]; answer: number; why: string } | { type: 'truefalse'; q: string; answer: boolean; why: string }
  | { type: 'sort'; q: string; bins: string[]; items: { text: string; bin: number; why: string }[] };
function Practice({ data }: { data: { items: PItem[]; tier: number; tag?: string } }) {
  const [i, setI] = useState(0), [mistakes, setMistakes] = useState(0), [fb, setFb] = useState<{ ok: boolean; why: string } | null>(null);
  const [sorted, setSorted] = useState<Record<number, number>>({}), [pick, setPick] = useState<number | null>(null);
  const it = data.items[i], last = i === data.items.length - 1;
  const judge = (ok: boolean, why: string) => { setFb({ ok, why }); sfx(ok ? 'reward' : 'error'); if (!ok) setMistakes(m => m + 1); };
  const next = () => { setFb(null); setPick(null); if (last) useStory.getState().answer(mistakes); else setI(i + 1); };
  return <>
    <Head tag={`${data.tag ?? 'Жаттығу'} · ${i + 1}/${data.items.length}`} title={it.q} right={<Tag color={mistakes ? '#f472b6' : '#4ade80'}>Қате: {mistakes}</Tag>} />
    <div className="scroll min-h-0 flex-1 p-5">
      {it.type === 'choice' && <div className="grid gap-3">{it.options.map((o, k) => <button key={k} disabled={!!fb?.ok} onClick={() => judge(k === it.answer, it.why)}
        className={`btn cut-sm pe justify-start px-4 py-4 text-left text-lg ${fb && k === it.answer && fb.ok ? 'border-green-400 bg-green-400/15' : ''}`}><Smartphone size={20} className="shrink-0 text-cyan" />{o}</button>)}</div>}
      {it.type === 'truefalse' && <div className="grid grid-cols-2 gap-3">{[true, false].map(v => <button key={String(v)} disabled={!!fb?.ok} onClick={() => judge(v === it.answer, it.why)}
        className="btn cut pe py-8 text-2xl font-black">{v ? <><Check size={26} className="text-green-400" />Дұрыс</> : <><X size={26} className="text-pink" />Бұрыс</>}</button>)}</div>}
      {it.type === 'sort' && <div>
        <p className="mt-0 text-muted">Хабарды таңда, содан кейін оны дұрыс себетке сал.</p>
        <div className="grid gap-2 sm:grid-cols-2">{it.items.map((m, k) => <button key={k} disabled={sorted[k] !== undefined} onClick={() => setPick(k)}
          className={`btn cut-sm pe justify-start px-3 py-3 text-left text-sm ${pick === k ? 'btn-primary' : ''} ${sorted[k] !== undefined ? 'opacity-40' : ''}`}><Smartphone size={16} className="shrink-0" />{m.text}</button>)}</div>
        <div className="mt-4 grid grid-cols-3 gap-2">{it.bins.map((b, bi) => <button key={b} disabled={pick === null} onClick={() => {
          if (pick === null) return; const ok = it.items[pick].bin === bi; judge(ok, it.items[pick].why); if (ok) { setSorted(s => ({ ...s, [pick]: bi })); setPick(null); } }}
          className="btn cut pe flex-col py-4" style={{ borderColor: ['#4ade80', '#fbbf24', '#f43f5e'][bi] + '99' }}><span className="text-lg font-black" style={{ color: ['#4ade80', '#fbbf24', '#f43f5e'][bi] }}>{b}</span>
          <span className="text-xs text-muted">{Object.values(sorted).filter(x => x === bi).length} хабар</span></button>)}</div>
      </div>}
      <AnimatePresence>{fb && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`cut-sm mt-4 border-l-4 p-3 ${fb.ok ? 'border-green-400 bg-green-400/10' : 'border-pink bg-pink/10'}`}>
        <b className={fb.ok ? 'text-green-300' : 'text-pink'}>{fb.ok ? 'Дұрыс!' : 'Тағы ойлан.'}</b> <span className="text-white/90">{fb.why}</span></motion.div>}</AnimatePresence>
    </div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3">
      <Btn kind="primary" disabled={!(fb?.ok && (it.type !== 'sort' || Object.keys(sorted).length === it.items.length))} onClick={next}>{last ? 'Аяқтау' : 'Келесі'} <ChevronRight size={18} /></Btn>
    </footer>
  </>;
}

type SmsData = { sms: { from: string; number: string; time: string; parts: { text: string; spot?: string | null; why?: string }[]; senderSpot: { spot: string; why: string }; need: Record<string, number>; actions: { text: string; ok: boolean; why: string }[] }; tier: number };
function SmsGame({ data }: { data: SmsData }) {
  const sms = data.sms, need = sms.need[String(data.tier)] ?? 3;
  const [found, setFound] = useState<string[]>([]), [last, setLast] = useState<string | null>(null), [mistakes, setMistakes] = useState(0);
  const [stage, setStage] = useState<'spot' | 'act'>('spot'), [act, setAct] = useState<{ ok: boolean; why: string } | null>(null);
  const spots = useMemo(() => [sms.senderSpot, ...sms.parts.filter(p => p.spot).map(p => ({ spot: p.spot!, why: p.why! }))], [sms]);
  const tap = (spot: string | null | undefined) => {
    if (stage !== 'spot') return;
    if (!spot) { setMistakes(m => m + 1); setLast('Бұл жерде қауіп жоқ. Басқа белгіні ізде.'); sfx('error'); return; }
    if (found.includes(spot)) return;
    setFound(f => [...f, spot]); setLast(spots.find(s => s.spot === spot)!.why); sfx('reward');
  };
  const doneSpots = found.length >= need;
  const finish = () => useStory.getState().answer(mistakes);
  const mark = (spot?: string | null) => spot && found.includes(spot) ? 'bg-pink/30 outline outline-2 outline-pink rounded' : 'hover:bg-cyan/15 rounded cursor-pointer';
  return <>
    <Head tag="Тергеу · хабарды тексер" title={stage === 'spot' ? `Қауіпті белгілерді тап (${found.length}/${need})` : 'Енді не істейміз?'} right={<Tag color={mistakes ? '#f472b6' : '#4ade80'}>Қате: {mistakes}</Tag>} />
    <div className="scroll grid min-h-0 flex-1 gap-5 p-5 md:grid-cols-[300px_1fr]">
      <div className="mx-auto w-[280px] rounded-[34px] border-4 border-[#2a3466] bg-[#060a1c] p-3 shadow-[0_0_40px_#7c3aed44]">
        <div className="mb-2 flex justify-between px-2 text-xs text-muted"><span>{sms.time}</span><span>5G ▮▮▮</span></div>
        <button className={`pe mb-3 flex w-full items-center gap-2 border-b border-white/10 px-2 pb-2 text-left ${mark(sms.senderSpot.spot)}`} onClick={() => tap(sms.senderSpot.spot)}>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-gold/20 font-black text-gold">K</span><span><b>{sms.from}</b><br /><span className="text-xs text-muted">{sms.number}</span></span></button>
        <div className="rounded-2xl rounded-tl-sm bg-[#1a2350] p-3 text-[15px] leading-relaxed">
          {sms.parts.map((p, k) => <span key={k} className={`pe ${p.spot ? mark(p.spot) : 'cursor-pointer hover:bg-white/5'} ${p.spot === 'link' ? 'text-cyan underline' : ''}`} onClick={() => tap(p.spot)}>{p.text}</span>)}
        </div>
        <div className="mt-2 text-center text-[11px] text-muted"><Search size={12} className="inline" /> Күмәнді жерді бас</div>
      </div>
      <div className="flex flex-col gap-3">
        {stage === 'spot' ? <>
          <p className="m-0 text-white/90">{data.tier === 1 ? 'Хабардағы қауіпті жерлерді тауып, үстінен бас. Кемінде 3 белгі бар.' : 'Хабарды мұқият оқы. Жіберушіні, мәтінді және сілтемені тексер.'}</p>
          <AnimatePresence mode="wait">{last && <motion.div key={last} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="cut-sm border-l-4 border-cyan bg-cyan/10 p-3">{last}</motion.div>}</AnimatePresence>
          <div className="flex flex-wrap gap-2">{spots.map(s => <Tag key={s.spot} color={found.includes(s.spot) ? '#f472b6' : '#475569'}>{found.includes(s.spot) ? { sender: 'Жіберуші', urgency: 'Асықтыру', money: 'Ақша сұрау', link: 'Жалған сілтеме' }[s.spot] : '???'}</Tag>)}</div>
          <div className="mt-auto flex justify-end"><Btn kind="primary" disabled={!doneSpots} onClick={() => { setStage('act'); setLast(null); }}>Әрекетті таңдау <ChevronRight size={18} /></Btn></div>
        </> : <>
          <div className="grid gap-2">{sms.actions.map((a, k) => <button key={k} disabled={!!act?.ok} onClick={() => { setAct({ ok: a.ok, why: a.why }); sfx(a.ok ? 'reward' : 'error'); if (!a.ok) setMistakes(m => m + 1); }}
            className={`btn cut-sm pe justify-start px-4 py-3 text-left ${act?.ok && a.ok ? 'border-green-400 bg-green-400/15' : ''}`}>{a.text}</button>)}</div>
          {act && <div className={`cut-sm border-l-4 p-3 ${act.ok ? 'border-green-400 bg-green-400/10' : 'border-pink bg-pink/10'}`}>{act.why}</div>}
          <div className="mt-auto flex justify-end"><Btn kind="primary" disabled={!act?.ok} onClick={finish}>Тергеуді жалғастыру <ChevronRight size={18} /></Btn></div>
        </>}
      </div>
    </div>
  </>;
}

function LifeCard({ data }: { data: { title: string; steps: string[]; evidence: string } }) {
  return <>
    <Head tag="Өмірде қадам-қадам · Кибер-кітапқа сақталды" title={data.title} right={<Tag color="#fbbf24">Дәлел: {data.evidence}</Tag>} />
    <div className="scroll p-5 sm:p-7"><ol className="m-0 flex list-none flex-col gap-3 p-0">{data.steps.map((s, i) => <motion.li key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.12 }} className="flex items-start gap-4">
      <span className="grad-bg grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-black">{i + 1}</span><span className="pt-1.5 text-xl leading-snug">{s}</span></motion.li>)}</ol></div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3"><Btn kind="primary" onClick={() => useStory.getState().answer()}><Check size={18} />Есте сақтадым</Btn></footer>
  </>;
}

function Results({ data }: { data: { stars: number; best: number; gold: number; xp: number; diamonds: number; mistakes: number; hints: number; downs: number; seconds: number; evidence: string | null; tier: number; skill: string; chapter: number; title: string; next: string | null } }) {
  return <>
    <Head tag={`${data.chapter}-бөлім аяқталды`} title={`${data.title} — шешілді!`} />
    <div className="scroll p-5 text-center sm:p-7">
      <div className="flex justify-center gap-3">{[1, 2, 3].map(i => <motion.div key={i} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.25, type: 'spring' }}>
        <Star size={64} className={i <= data.stars ? 'text-gold drop-shadow-[0_0_14px_#fbbf24]' : 'text-white/15'} fill={i <= data.stars ? 'currentColor' : 'none'} /></motion.div>)}</div>
      <p className="mt-3 text-lg">Меңгерілген дағды: <b className="text-cyan">{data.skill}</b></p>
      <div className="mx-auto mt-4 grid max-w-xl grid-cols-2 gap-2 text-left sm:grid-cols-4">
        {[['Қате', data.mistakes], ['Кеңес (V)', data.hints], ...(data.tier === 3 ? [['Құлау', data.downs]] : []), ['Уақыт', `${Math.floor(data.seconds / 60)}:${String(Math.round(data.seconds % 60)).padStart(2, '0')}`]].map(([k, v]) =>
          <div key={String(k)} className="cut-sm border border-white/15 bg-white/5 p-2.5"><div className="text-xs text-muted">{k}</div><div className="text-xl font-bold">{v}</div></div>)}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2 text-lg"><Gift className="text-gold" />
        <Tag color="#fbbf24">+{data.gold} алтын</Tag><Tag color="#c084fc">+{data.xp} XP</Tag>{data.diamonds > 0 && <Tag color="#67e8f9">+{data.diamonds} алмаз</Tag>}{data.evidence && <Tag color="#f472b6">Дәлел №{data.chapter}: {data.evidence}</Tag>}</div>
      <p className="mt-4 text-sm text-muted">Жұлдыздар: бөлімді аяқтау · аз қате (≤1) · {data.tier === 3 ? 'бірде-бір рет құламау' : 'аз кеңес (≤2)'}. {data.next ? `Келесі: ${data.chapter + 1}-бөлім «${data.next}» ашылды.` : 'Бұл деңгейдің соңғы бөлімі — енді басқа деңгейде немесе Полигонда сынап көр.'}</p>
    </div>
    <footer className="flex justify-between gap-2 border-t border-cyan/20 px-5 py-3">
      <Btn onClick={() => useStory.getState().answer('again')}><RotateCcw size={18} />Қайта ойнау</Btn>
      <div className="flex gap-2"><Btn onClick={() => useStory.getState().answer('lobby')}><Home size={18} />Лоббиге</Btn>
        {data.next && <Btn kind="primary" onClick={() => useStory.getState().answer('next')}>Келесі бөлім <ChevronRight size={18} /></Btn>}</div>
    </footer>
  </>;
}

function PauseMenu() {
  // the pause overlay is opened by the HUD, not by the script, so it closes itself
  useEffect(() => () => { useStory.getState().set({ paused: false }); }, []);
  const close = (after?: () => void) => { useStory.getState().set({ paused: false, overlay: null }); after?.(); };
  return <>
    <Head tag="Үзіліс" title={useStory.getState().chapterTitle || 'Ойын'} />
    <div className="grid gap-2 p-5 sm:grid-cols-2">
      <Btn kind="primary" className="py-4 text-lg" onClick={() => close()}><Play size={20} />Жалғастыру</Btn>
      <Btn className="py-4 text-lg" onClick={() => close(() => useStory.getState().set({ mapOpen: true }))}><MapIcon size={20} />Карта</Btn>
      <Btn className="py-4 text-lg" onClick={() => close(() => useGame.getState().open('inventory'))}><Backpack size={20} />Рюкзак</Btn>
      <Btn className="py-4 text-lg" onClick={() => close(() => useGame.getState().open('codex'))}><Sparkles size={20} />Кибер-кітап</Btn>
      <Btn className="py-4 text-lg" onClick={() => close(() => useGame.getState().open('settings'))}><Cog size={20} />Баптаулар</Btn>
      <Btn className="py-4 text-lg" onClick={() => close(() => useGame.getState().go('lobby'))}><LogOut size={20} />Лоббиге шығу</Btn>
      {fullscreenAvailable() && <Btn className="py-4 text-lg sm:col-span-2" onClick={() => void toggleFullscreen()}><Maximize size={20} />{isFullscreen() ? 'Толық экраннан шығу' : 'Толық экран'}</Btn>}
    </div>
    <p className="m-0 px-5 pb-4 text-sm text-muted">Лоббиге шықсаң, бөлім басынан басталады. Сабақтар мен Кибер-кітап сақталады.</p>
  </>;
}

// ---------------------------------------------------------------- map
function MapOverlay() {
  const cv = useRef<HTMLCanvasElement>(null), [routeOn, setRouteOn] = useState(false), v = useView(), target = useStory(s => s.target);
  const grid = active.rt?.grid;
  useEffect(() => { if (cv.current && grid) grid.paint(cv.current); }, [grid]);
  const route = useMemo(() => routeOn && grid && target && active.sb ? grid.route(active.sb.player.motor.feet, { x: target.x, y: 0, z: target.z } as never) : [], [routeOn, grid, target, v.x, v.z]);
  if (!grid) return null;
  const [px, pz] = grid.mapXY(v.x, v.z), tt = target ? grid.mapXY(target.x, target.z) : null;
  const S = Math.min((innerHeight * 0.78) / grid.h, (innerWidth * 0.86) / grid.w);
  return <motion.div className="pe absolute inset-0 flex items-center justify-center bg-[#04061ae6]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={e => { if (e.target === e.currentTarget) useStory.getState().set({ mapOpen: false }); }}>
    <div className="glass cut relative p-3">
      <div className="mb-2 flex items-center gap-3"><MapIcon className="text-cyan" /><b className="grad-text text-xl">Қала картасы</b><span className="text-xs text-muted">Көк — көшелер · күлгін — үйлер · ◆ — мақсат</span>
        <Btn className="ml-auto px-3 py-1 text-sm" onClick={() => setRouteOn(r => !r)}>{routeOn ? 'Маршрутты жасыру' : 'Маршрут құру'}</Btn>
        <button className="btn cut-sm pe h-9 w-9" onClick={() => useStory.getState().set({ mapOpen: false })} aria-label="Жабу"><X size={18} /></button></div>
      <div className="relative" style={{ width: grid.w * S, height: grid.h * S }}>
        <canvas ref={cv} className="absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />
        <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${grid.w} ${grid.h}`}>
          {route.length > 1 && <polyline points={route.map(p => grid.mapXY(p.x, p.z).join(',')).join(' ')} fill="none" stroke="#67e8f9" strokeWidth={0.8} strokeDasharray="1.5 1" />}
          {tt && <g transform={`translate(${tt[0]},${tt[1]})`}><circle r={3.2} fill="none" stroke="#f472b6" strokeWidth={0.5}><animate attributeName="r" values="2;4;2" dur="1.6s" repeatCount="indefinite" /></circle><path d="M0,-1.8 L1.8,0 L0,1.8 L-1.8,0Z" fill="#f472b6" /></g>}
          <g transform={`translate(${px},${pz}) rotate(${(-v.yaw * 180 / Math.PI) + 180})`}><path d="M0,-2.4 L1.6,1.8 L0,0.9 L-1.6,1.8Z" fill="#22d3ee" stroke="#fff" strokeWidth={0.3} /></g>
        </svg>
        {target && <div className="glass cut-sm absolute bottom-2 left-2 px-3 py-1.5 text-sm"><span className="text-pink">◆</span> {target.label} · {Math.round(Math.hypot(target.x - v.x, target.z - v.z))} м</div>}
      </div>
    </div>
  </motion.div>;
}

// ---------------------------------------------------------------- film + loading
function FilmOverlay({ f }: { f: NonNullable<ReturnType<typeof useStory.getState>['film']> }) {
  return <div className="absolute inset-0">
    <div className="absolute inset-x-0 top-0 h-[11vh] bg-black" /><div className="absolute inset-x-0 bottom-0 h-[11vh] bg-black" />
    <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: f.black }} />
    {/* A20 flashback: old-footage grain + vignette, then the group photo as a polaroid, the fake letter, the crack */}
    {f.sepia && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 45%, #1a0f05cc 100%)', mixBlendMode: 'multiply' }} />}
    {f.photo && <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <motion.div initial={{ opacity: 0, scale: 1.25, rotate: 0 }} animate={{ opacity: 1, scale: 1, rotate: -3 }} transition={{ duration: 0.7 }} className="relative bg-[#f4efe3] p-3 pb-12 shadow-[0_20px_60px_#000c]" style={{ width: 'min(62vw, 720px)' }}>
        <img src={f.photo.src} alt="" className="block w-full" style={{ filter: `sepia(${f.photo.crack ? 0.9 : 0.55}) contrast(1.05) ${f.photo.crack ? 'grayscale(0.6) brightness(0.8)' : ''}` }} />
        <div className="absolute bottom-3 left-0 right-0 text-center font-[cursive] text-xl text-[#3b2f20]">{f.photo.caption}</div>
        {f.photo.crack && <svg viewBox="0 0 100 70" preserveAspectRatio="none" className="absolute inset-3 bottom-12 h-[calc(100%-3.75rem)] w-[calc(100%-1.5rem)]"><motion.path d="M48 0 L52 18 L45 30 L55 44 L47 58 L53 70" stroke="#f4efe3" strokeWidth="1.6" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }} /><motion.path d="M52 18 L70 24 M45 30 L28 36 M55 44 L78 50" stroke="#f4efe3" strokeWidth="0.9" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.6 }} /></svg>}
        {f.photo.letter && <motion.div initial={{ opacity: 0, scale: 2.2, rotate: 8 }} animate={{ opacity: 1, scale: 1, rotate: 8 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="absolute -right-6 top-6 w-[58%] border-2 border-[#9f1239] bg-white p-3 text-left text-[#1f1f1f] shadow-xl">
          <div className="text-xs font-bold uppercase tracking-widest text-[#9f1239]">Хат · 2035</div>
          <div className="mt-1 text-sm font-semibold leading-snug">«Бас инженер Д. Сейітқали қала деректерін сатты!»</div>
          <div className="absolute -bottom-12 left-2 rotate-[-10deg] border-4 border-[#dc2626] bg-white/70 px-3 py-1 text-lg font-black tracking-widest text-[#dc2626]">ЖАЛҒАН · ТЕКСЕРІЛМЕДІ</div>
        </motion.div>}
      </motion.div></div>}
    {f.caption && <motion.div key={f.caption} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute left-[6vw] top-[14vh] font-mono text-lg tracking-[.3em] text-cyan">{f.caption}</motion.div>}
    {f.title && <motion.div key={f.title} initial={{ opacity: 0, scale: 1.2, letterSpacing: '0.6em' }} animate={{ opacity: 1, scale: 1, letterSpacing: '0.2em' }} transition={{ duration: 1.2 }}
      className="absolute inset-0 grid place-items-center text-center"><div><div className="grad-text text-6xl font-black sm:text-8xl">{f.title}</div>{f.title === 'CYBERQUEST' && <div className="mt-2 text-xl tracking-[.4em] text-pink">АЛМАТЫ · 2040</div>}
        {f.title === 'СОҢЫ' && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 1 }} className="mt-3 flex flex-col items-center gap-1"><div className="text-xl tracking-[.4em] text-cyan">CYBERQUEST · АЛМАТЫ 2040</div><div className="text-base tracking-[.2em] text-pink">Рахмет, детектив! Қала сенің арқаңда қауіпсіз.</div></motion.div>}</div></motion.div>}
    {/* v54 court film: the charges as a legal sheet on the right, then the verdict stamp */}
    {f.law && <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} className="pointer-events-none absolute right-[3vw] top-[13vh] w-[min(36vw,430px)] rounded-xl border border-[#d6c08a]/50 bg-[#f7f1e3]/95 p-4 text-[#2b2116] shadow-[0_20px_50px_#000a]">
      <div className="mb-2 flex items-center justify-between border-b border-[#2b2116]/20 pb-2"><span className="text-xs font-black uppercase tracking-[.2em] text-[#7c5a1e]">ҚР Қылмыстық кодексі</span><span className="text-[10px] font-bold text-[#7c5a1e]/80">adilet.zan.kz</span></div>
      <div className="flex flex-col gap-1.5">{f.law.items.map(it => <motion.div key={it.art} animate={{ opacity: it.on ? 1 : 0.28, scale: it.cur ? 1.03 : 1 }} className={`rounded-lg px-2.5 py-1.5 ${it.cur ? 'bg-[#fde68a]' : 'bg-transparent'}`}>
        <div className="flex items-baseline justify-between gap-2"><span className="text-sm font-black">{it.art}</span><span className="whitespace-nowrap text-xs font-black text-[#9f1239]">{it.max}</span></div>
        <div className="text-[13px] leading-snug">{it.name}</div></motion.div>)}</div>
      {f.law.verdict && <motion.div initial={{ opacity: 0, scale: 2.4, rotate: -14 }} animate={{ opacity: 1, scale: 1, rotate: -6 }} transition={{ type: 'spring', stiffness: 240, damping: 16 }}
        className="mt-3 border-4 border-[#b91c1c] px-3 py-2 text-center text-[#b91c1c]"><div className="text-xs font-black uppercase tracking-[.3em]">Үкім</div><div className="text-xl font-black leading-tight">{f.law.verdict}</div></motion.div>}
    </motion.div>}
    {/* v54 court film: the closing card for the students */}
    {f.lesson && <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 pb-[24vh] pt-[6vh]"><motion.div initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8 }}
      className="glass max-h-full w-[min(92vw,720px)] overflow-hidden p-5 text-left sm:p-6">
      <div className="grad-text mb-3 text-center text-3xl font-black tracking-[.25em] sm:mb-4 sm:text-4xl">{f.lesson.title}</div>
      <div className="flex flex-col gap-2 sm:gap-3">{f.lesson.points.map((p, i) => <motion.div key={i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.6 }} className="flex items-start gap-3 rounded-xl bg-white/8 p-3">
        <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[linear-gradient(135deg,#fde68a,#f59e0b)] text-base font-black text-[#3b2300]">{i + 1}</span><span className="text-base font-semibold leading-snug text-white sm:text-lg">{p}</span></motion.div>)}</div>
      <div className="mt-4 text-center text-xs text-white/60">{f.lesson.source}</div>
    </motion.div></div>}
    {f.line && <div className="absolute inset-x-0 bottom-[13vh] flex justify-center px-4"><motion.div key={f.line.text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex max-w-3xl flex-col items-center gap-1.5 text-center">
      {/* fix A7: the speaker's name is a coloured tag above the line (it used to blend into the text) */}
      <span className="cut-sm px-3 py-0.5 text-sm font-black tracking-widest" style={{ background: whoColor(f.line.who), color: '#060a20' }}>{f.line.who}</span>
      <span className="rounded-md bg-black/60 px-4 py-1.5 text-xl leading-relaxed text-white">{f.line.text}</span></motion.div></div>}
    {f.title !== 'СОҢЫ' && !f.cine && <div className="absolute left-4 top-[3vh] text-xs uppercase tracking-widest text-white/50">Аниматик · фильмнің нобайы</div>}
    <button className="btn cut-sm pe absolute right-4 top-[3vh] px-4 py-2 text-sm" onClick={() => useStory.getState().answer()}>Өткізу <SkipForward size={16} /></button>
  </div>;
}
function Loading({ l }: { l: { label: string; f: number } }) {
  return <div className="absolute inset-0 grid place-items-center" style={{ background: 'radial-gradient(ellipse at 50% 60%, #141b4a 0%, #070a18 75%)' }}>
    <div className="w-80 text-center"><div className="grad-text text-3xl font-black tracking-widest">АЛМАТЫ · 2040</div><div className="mt-2 text-muted">{l.label}</div>
      <div className="mt-4 h-1 bg-white/10"><motion.div className="grad-bg h-full" animate={{ width: `${Math.round(l.f * 100)}%` }} /></div>
      <p className="mt-6 text-sm text-white/70">Кеңес: бейтаныс сілтемені баспа — алдымен жіберушіні ресми жолмен тексер.</p></div>
  </div>;
}

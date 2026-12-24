import type React from 'react';
// Owner request A9 / A14 / A15: the lobby menu sections must not be «just text» — every section opens with a living
// banner (animated gradient, floating emoji stickers, an optional 3D model), rewards are shown as pictures (coins,
// gems, tickets, rendered item icons, emote emoji) and claims burst into confetti. Shared pieces for ui/panels.tsx.
import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Coins, Gem, Ticket, Sparkles } from 'lucide-react';
import { content, type Reward } from '../app/content';
import { Art } from './kit';

/** Microsoft Fluent Emoji 3D (MIT, public/emoji/<codepoints>.webp, 128 px; tools: assets-src/fluent-emoji) instead of
 *  the system font's flat emoji — owner: «качественный эмодзи». Falls back to the character if a file is missing. */
export const emojiFile = (e: string) => [...e].filter(c => c !== '\uFE0F').map(c => c.codePointAt(0)!.toString(16)).join('-');
export function Emoji({ e, size = 24, className = '', style }: { e: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span aria-hidden className={className} style={{ fontSize: size * 0.9, lineHeight: 1, ...style }}>{e}</span>;
  return <img src={`emoji/${emojiFile(e)}.webp`} alt="" aria-hidden draggable={false} width={size} height={size} onError={() => setBad(true)}
    className={`inline-block shrink-0 select-none object-contain ${className}`} style={{ width: size, height: size, ...style }} />;
}
/** a label that starts with an emoji ("💃 Эмоциялар"): the emoji as a 3D picture, the words as text */
const LEAD = /^(\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;
export function EmojiLabel({ text, size = 18 }: { text: string; size?: number }) {
  const m = LEAD.exec(text); if (!m) return <>{text}</>;
  return <><Emoji e={m[1]} size={size} /><span>{text.slice(m[0].length)}</span></>;
}

/** emoji sticker per emote category / emote id (the shop cards and the jackpot / pass rewards) */
export const EMOTE_EMOJI: Record<string, string> = {
  wave: '👋', bow: '🙇', respond: '🙋', byebye: '🤗', call: '📣', guide: '👉', bow_proud: '👑', dance: '💃', dance2: '🕺', punch: '🥊', kick: '🦵',
};
/** emoji per mission statistic */
export const STAT_EMOJI: Record<string, string> = {
  login: '🔑', emotesPlayed: '💃', codexOpened: '📖', playSeconds: '⏱️', purchases: '🛒', chaptersCleared: '📘', noMistakeChapters: '🏆',
  noHintChapters: '🧠', rangeRuns: '🎯', petFed: '🍪',
};
export const statEmoji = (stat: string) => STAT_EMOJI[stat] ?? (/drone|enemy|kill/i.test(stat) ? '🤖' : /star/i.test(stat) ? '⭐' : /chapter|level/i.test(stat) ? '📘' : /time|second/i.test(stat) ? '⏱️' : '🎯');
/** emoji per chapter (codex, chapter lists): its topic at a glance */
export const CHAPTER_EMOJI = ['📱', '✉️', '🔐', '🏦', '📶', '🕵️', '🖼️', '🤖', '🛡️', '🎭'];

/** the main picture of a reward: rendered item icon, emote emoji or the currency */
export function RewardArt({ r, size = 30 }: { r: Reward; size?: number }) {
  if (r.item) { const it = content.items.find(i => i.id === r.item) ?? content.petItems.find(i => i.id === r.item); return <Art art={`item-${r.item}`} icon={it?.icon} size={size} className="text-cyan" />; }
  if (r.emote) return <Emoji e={EMOTE_EMOJI[r.emote] ?? '✨'} size={size * 1.4} className="drop-shadow-[0_0_10px_#c084fc]" />;
  if (r.diamonds) return <Gem size={size * 1.1} className="text-[#67e8f9] drop-shadow-[0_0_12px_#67e8f9]" aria-hidden />;
  if (r.tokens) return <Ticket size={size * 1.1} className="text-pink drop-shadow-[0_0_12px_#f472b6]" aria-hidden />;
  if (r.gold) return <Coins size={size * 1.1} className="text-gold drop-shadow-[0_0_12px_#fbbf24]" aria-hidden />;
  return <Sparkles size={size} className="text-violet" aria-hidden />;
}

/** compact reward chips with icons (instead of «100 алтын · 60 XP» text) */
export function RewardChips({ r, className = '' }: { r: Reward; className?: string }) {
  const it = r.item ? (content.items.find(i => i.id === r.item) ?? content.petItems.find(i => i.id === r.item)) : null;
  const em = r.emote ? content.emotes.find(e => e.id === r.emote) : null;
  const chip = (key: string, node: ReactNode, color: string) => <span key={key} className="cut-sm inline-flex items-center gap-1 px-2 py-0.5 text-xs font-bold" style={{ background: color + '22', color, border: `1px solid ${color}55` }}>{node}</span>;
  return <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
    {!!r.gold && chip('g', <><Coins size={13} aria-hidden />{r.gold}<span className="sr-only"> алтын</span></>, '#fbbf24')}
    {!!r.diamonds && chip('d', <><Gem size={13} aria-hidden />{r.diamonds}<span className="sr-only"> алмаз</span></>, '#67e8f9')}
    {!!r.tokens && chip('t', <><Ticket size={13} aria-hidden />{r.tokens}<span className="sr-only"> жетон</span></>, '#f472b6')}
    {!!r.passXp && chip('x', <>⚡{r.passXp} XP</>, '#a78bfa')}
    {it && chip('i', <>{it.name} ×{r.count ?? 1}</>, '#4ade80')}
    {em && chip('e', <><Emoji e={EMOTE_EMOJI[em.id] ?? '✨'} size={14} /> {em.name}</>, '#c084fc')}
  </span>;
}

/** section banner: animated gradient, floating emoji stickers, title, text, an optional right-hand slot (3D, stats) */
export function Banner({ title, sub, emojis, from, to, right, children }: { title: string; sub?: string; emojis: string[]; from: string; to: string; right?: ReactNode; children?: ReactNode }) {
  return <div className="cut banner-flow relative mb-4 overflow-hidden border border-white/15 p-4 sm:p-5" style={{ backgroundImage: `linear-gradient(120deg, ${from}cc, #0a0f2e 45%, ${to}cc)` }}>
    <div className="pointer-events-none absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, #ffffff22 0 2px, transparent 3px), radial-gradient(circle at 70% 60%, #ffffff18 0 1.5px, transparent 2.5px)', backgroundSize: '38px 38px, 55px 55px' }} />
    {emojis.map((e, i) => <span key={i} aria-hidden className="sticker pointer-events-none absolute select-none" style={{ left: `${8 + (i * 23) % 84}%`, top: `${10 + (i * 37) % 70}%`, animationDelay: `${i * 0.7}s`, opacity: 0.9 }}><Emoji e={e} size={26 + (i % 3) * 10} /></span>)}
    <div className="relative flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1">
        <motion.h3 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="m-0 text-2xl font-black tracking-wide text-white drop-shadow sm:text-3xl">{title}</motion.h3>
        {sub && <p className="m-0 mt-1 max-w-2xl text-sm text-white/85">{sub}</p>}
        {children}
      </div>
      {right}
    </div>
  </div>;
}

/** confetti + emoji burst from a point on screen (a claim, a win) */
export function celebrate(x = innerWidth / 2, y = innerHeight / 2, emoji = ['✨', '🎉', '⭐', '💎', '🪙']) {
  const host = document.createElement('div'); Object.assign(host.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '80', overflow: 'hidden' });
  document.body.appendChild(host);
  const colors = ['#22d3ee', '#f472b6', '#fbbf24', '#a855f7', '#4ade80'];
  for (let i = 0; i < 46; i++) {
    const el = document.createElement('span'), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 220, isEmoji = i % 4 === 0;
    el.textContent = isEmoji ? emoji[i % emoji.length] : '';
    Object.assign(el.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: isEmoji ? 'auto' : '8px', height: isEmoji ? 'auto' : '12px', fontSize: '22px',
      background: isEmoji ? 'none' : colors[i % colors.length], borderRadius: '2px', transform: 'translate(-50%,-50%)', transition: 'transform 1.1s cubic-bezier(.15,.8,.25,1), opacity 1.1s ease-in' });
    host.appendChild(el);
    requestAnimationFrame(() => { el.style.transform = `translate(${Math.cos(a) * d - 4}px, ${Math.sin(a) * d + 120}px) rotate(${Math.random() * 720 - 360}deg)`; el.style.opacity = '0'; });
  }
  setTimeout(() => host.remove(), 1300);
}
/** the point to burst from: the centre of the clicked element */
export const at = (e: { currentTarget: Element }) => { const r = e.currentTarget.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] as const; };

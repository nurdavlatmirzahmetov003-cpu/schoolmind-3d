// Menu panels opened from the lobby. All lists come from /content/game.json; all actions change the saved profile.
import { startAutopilot } from '../app/autopilot';
import credits from '@content/credits.json';
import { useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Lock, Star, Gift, Ticket, Trophy, Volume2, Gamepad2, Accessibility, MonitorCog, Languages, ShieldCheck, ArrowUpCircle, Clock, Heart } from 'lucide-react';
import { useGame, type Panel, type PlayMode } from '../app/store';
import { content, levelXp, companionXp, LAST_PLAYABLE, type Reward, type Settings } from '../app/content';
import { CompanionViewer, type ViewerApi } from './CompanionViewer';
import type { CompanionId, Mood } from '../actors/companion';
import { Btn, Icon, Art, EVIDENCE_ART, Modal, Price, StatBar, Tag, CUR, fmt, type CurrencyId, FullscreenButton } from './kit';
import { ModelViewer, Viewer3DModal, type ViewerClips } from './ModelViewer';
import { weaponDef, upgradeCost, MAX_LEVEL, WEAPON_PRICE } from '../app/arsenal';
import { RANGE_SETS } from '../story/range';
import { sfx } from '../app/audio';
import { bonus as eventBonus, window as eventWindow, countdown as eventCountdown } from '../app/events';
import { Social, TeacherPanel, AchievementsSection, CertificatesSection, useServerMail } from './meta';
import { GalleryPanel } from './Gallery';
import { Banner, RewardArt, RewardChips, celebrate, EMOTE_EMOJI, statEmoji, CHAPTER_EMOJI, Emoji, EmojiLabel } from './fancy';

// ---------- helpers ----------
const rewardText = (r: Reward) => [r.gold && `${r.gold} алтын`, r.diamonds && `${r.diamonds} алмаз`, r.tokens && `${r.tokens} жетон`, r.passXp && `${r.passXp} XP`,
  r.item && `${content.items.find(i => i.id === r.item)?.name} ×${r.count ?? 1}`, r.emote && `эмоция «${content.emotes.find(e => e.id === r.emote)?.name}»`].filter(Boolean).join(' · ');
const Card = ({ children, className = '', active = false, onClick }: { children: ReactNode; className?: string; active?: boolean; onClick?: () => void }) => (
  <div onClick={onClick} className={`cut relative border p-3 ${active ? 'border-cyan bg-cyan/10 neon-line' : 'border-white/15 bg-white/5'} ${onClick ? 'pe cursor-pointer hover:border-cyan/70' : ''} ${className}`}>{children}</div>);
const Tabs = <T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) => (
  <div className="mb-4 flex flex-wrap gap-1.5" role="tablist">{tabs.map(([id, label]) => (
    <button key={id} role="tab" aria-selected={value === id} className={`btn cut-sm pe px-4 py-1.5 text-sm ${value === id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); onChange(id); }}><EmojiLabel text={label} /></button>))}</div>);
const Soon = ({ children }: { children: ReactNode }) => <div className="cut border border-dashed border-white/25 p-6 text-center text-muted"><Clock className="mx-auto mb-2" />{children}</div>;

// ---------- shop ----------
function Shop() {
  const { profile: p, buyEmote, buyItem, buyCompanion, buyPetItem } = useGame();
  const [tab, setTab] = useState<'emotes' | 'items' | 'companions' | 'pet' | 'outfits' | 'skins'>('emotes'); const [look, setLook] = useState(p.companion || 'ayu');
  const [preview, setPreview] = useState<{ model: string; title: string; sub?: string } | null>(null);
  // the deal of the day: a different real 3D item every day, turning on its stand in the banner
  const deals = content.items.filter(i => i.type !== 'armor' || p.tier >= (i.tier ?? 1)), deal = deals[Math.floor(Date.now() / 864e5) % deals.length];
  const afford = (price: number, cur: CurrencyId) => p[cur] >= price;
  return <Modal title="Дүкен" subtitle="Алтын мен алмаз тек ойында табылады. Нақты ақша жоқ.">
    <Banner title="Күн ұсынысы" sub={deal.desc} emojis={['🛒', '💎', '🪙', '✨', '🎁', '⭐']} from="#7c3aed" to="#0891b2"
      right={<div className="flex items-center gap-3">
        <button className="cut pe relative h-36 w-40 overflow-hidden border border-cyan/40 bg-[radial-gradient(circle_at_50%_65%,#1e2a66,#060818)]" title="3D-де қарау" onClick={() => setPreview({ model: `item-${deal.id}`, title: deal.name, sub: deal.desc })}>
          <ModelViewer key={deal.id} model={`item-${deal.id}`} /><span className="absolute right-1 top-1 bg-cyan px-1 text-[10px] font-black text-[#06102a]">360°</span></button>
        <div className="flex flex-col items-start gap-2"><Price price={deal.price} currency={deal.currency} className="text-lg" />
          <Btn kind="gold" onClick={() => { const ok = afford(deal.price, deal.currency); buyItem(deal.id); if (ok) celebrate(); }}>Алу</Btn></div></div>}>
      <div className="mt-2 text-lg font-extrabold text-cyan">{deal.name}</div></Banner>
    <Tabs value={tab} onChange={setTab} tabs={[['emotes', '💃 Эмоциялар'], ['items', '🎒 Заттар'], ['companions', '🤖 Көмекшілер'], ['pet', '🍪 Серік күтімі'], ['skins', '🎨 Қару скиндері']]} />
    {tab === 'emotes' && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{content.emotes.map(e => { const own = p.emotes.includes(e.id); return (
      <Card key={e.id} className={`shine ${own ? 'border-cyan/50' : ''}`}><div className="flex items-center justify-between"><Tag color="#c084fc">{e.category}</Tag>{own && <Check size={18} className="text-cyan" />}</div>
        <div className="relative my-2 grid h-24 place-items-center rounded-lg bg-[radial-gradient(circle,#7c3aed44,transparent_70%)]">
          <span className="float-y drop-shadow-[0_6px_14px_#000a]"><Emoji e={EMOTE_EMOJI[e.id] ?? '✨'} size={64} /></span>
          <Icon name={e.icon} size={20} className="absolute bottom-1 right-2 text-cyan/80" /></div>
        <div className="font-bold">{e.name}</div>
        <div className="mt-2 flex items-center justify-between"><Price price={e.price} currency={e.currency} />{own ? <span className="text-sm text-muted">Сатып алынған</span> : <Btn kind="gold" className="px-3 py-1 text-sm" onClick={() => { const ok = afford(e.price, e.currency); buyEmote(e.id); if (ok) celebrate(innerWidth / 2, innerHeight / 2, [EMOTE_EMOJI[e.id] ?? '✨', '🎉', '⭐']); }}>Алу</Btn>}</div></Card>); })}</div>}
    {tab === 'items' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{content.items.map(it => { const n = p.inventory[it.id] || 0, locked = !!it.tier && p.tier < it.tier, ownedTool = (it.type === 'tool' || it.type === 'armor') && n > 0; return (
      <Card key={it.id} className="shine flex gap-3"><button className="pe relative grid h-20 w-20 shrink-0 place-items-center rounded-md bg-[radial-gradient(circle,#22d3ee33,#0b1024_70%)] transition-transform hover:scale-105" title="3D-де қарау" onClick={() => setPreview({ model: `item-${it.id}`, title: it.name, sub: it.desc })}><Art art={`item-${it.id}`} icon={it.icon} size={40} className="text-cyan" /><span className="absolute bottom-0 right-0 bg-cyan px-1 text-[10px] font-black text-[#06102a]">360°</span></button>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 font-bold">{it.name}{it.type === 'armor' && <Tag color="#a78bfa">Броня +{it.armor}</Tag>}{n > 0 && it.type === 'consumable' && <span className="text-sm text-muted">×{n}</span>}</div>
          <div className="text-sm text-muted">{it.desc}</div>
          <div className="mt-2 flex items-center justify-between"><Price price={it.price} currency={it.currency} />
            {locked ? <span className="flex items-center gap-1 text-sm text-muted"><Lock size={14} />3-деңгей</span> : ownedTool ? <span className="text-sm text-muted">Сенде бар</span> : <Btn kind="gold" className="px-3 py-1 text-sm" onClick={() => { const ok = afford(it.price, it.currency); buyItem(it.id); if (ok) celebrate(); }}>Алу</Btn>}</div></div></Card>); })}</div>}
    {tab === 'companions' && <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
      <div className="cut relative h-[340px] overflow-hidden border border-cyan/30 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)]">
        <CompanionViewer key={look} id={look as CompanionId} />
        <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен жақында</div></div>
      <div className="grid grid-cols-1 gap-3">{content.companions.map(c => { const own = !!p.companions[c.id]; return (
        <Card key={c.id} className="flex gap-3" active={look === c.id} onClick={() => setLook(c.id)}><div className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 text-2xl font-black" style={{ borderColor: c.color, color: c.color, boxShadow: `0 0 18px ${c.color}55` }}>{c.name[0]}</div>
          <div className="min-w-0 flex-1"><div className="font-bold">{c.name} <span className="text-sm font-normal text-muted">· {c.kind}</span></div><div className="text-sm text-white/80">{c.trait}</div>
            <div className="mt-2 flex items-center justify-between"><Price price={c.price} currency={c.currency} />{own ? <span className="text-sm text-cyan">Сенің көмекшің</span> : <Btn kind="gold" className="px-3 py-1 text-sm" onClick={() => buyCompanion(c.id)}>Алу</Btn>}</div></div></Card>); })}</div></div>}
    {tab === 'pet' && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{content.petItems.map(it => { const n = p.inventory[it.id] || 0, owned = it.kind === 'toy' && p.toys.includes(it.id); return (
      <Card key={it.id} className="flex gap-3"><button className="pe relative grid h-16 w-16 shrink-0 place-items-center hover:brightness-125" title="3D-де қарау" onClick={() => setPreview({ model: `item-${it.id}`, title: it.name, sub: it.desc })} style={{ background: it.kind === 'food' ? '#fbbf2418' : '#f472b618' }}><Art art={`item-${it.id}`} icon={it.icon} size={30} className={it.kind === 'food' ? 'text-gold' : 'text-pink'} /><span className="absolute bottom-0 right-0 bg-cyan px-1 text-[10px] font-black text-[#06102a]">3D</span></button>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 font-bold">{it.name}<Tag color={it.kind === 'food' ? '#fbbf24' : '#f472b6'}>{it.kind === 'food' ? 'Тамақ' : 'Ойыншық'}</Tag>{n > 0 && <span className="text-sm text-muted">×{n}</span>}</div>
          <div className="text-sm text-muted">{it.desc}</div>
          <div className="mt-2 flex items-center justify-between"><Price price={it.price} currency={it.currency} />{owned ? <span className="text-sm text-cyan">Сенде бар</span> : <Btn kind="gold" className="px-3 py-1 text-sm" onClick={() => buyPetItem(it.id)}>Алу</Btn>}</div></div></Card>); })}</div>}
    {tab === 'skins' && <WeaponSkins />}
    {preview && <Viewer3DModal {...preview} onClose={() => setPreview(null)} />}
  </Modal>;
}

// ---------- event wheel ----------
// A14 / A15: a real prize wheel — every slot shows its prize as a picture, the rim lights chase while it spins, the
// win is shown big with confetti; the open odds stay next to it (tier 1 has no chance at all: a fixed reward track).
function Wheel() {
  const { profile: p, spinWheel } = useGame();
  const w = content.wheel, total = w.slots.reduce((s, x) => s + x.odds, 0), n = w.slots.length, seg = 360 / n;
  const [angle, setAngle] = useState(0), [busy, setBusy] = useState(false), [won, setWon] = useState<number | null>(null);
  const COLORS = ['#0e7490', '#6d28d9', '#be185d', '#1d4ed8', '#047857', '#b45309'];
  const spin = () => {
    const before = p.stats.wheelSpins || 0, idx = spinWheel(); if (idx === null) return;
    setWon(null);
    if (idx < 0) { setWon(before); celebrate(); return; } // tier 1: the next reward of the fixed track
    setBusy(true);
    setAngle(a => Math.ceil(a / 360) * 360 + 360 * 5 + (360 - (idx + 0.5) * seg));
    setTimeout(() => { setBusy(false); setWon(idx); sfx('reward'); celebrate(innerWidth / 2, innerHeight / 2, ['🎰', '🎉', '💎', '🪙', '⭐']); }, 2700);
  };
  const prize = won !== null ? (p.tier === 1 ? w.tier1Track[won % w.tier1Track.length] : w.slots[won]?.reward) : null;
  return <Modal title={w.name} subtitle={w.note}>
    <Banner title="Джекпот" sub="Жетондар миссиялардан келеді. Ықтималдықтар ашық — жасырын ештеңе жоқ." emojis={['🎰', '🪙', '💎', '🎁', '⭐', '🍀']} from="#be185d" to="#ca8a04"
      right={<div className="cut-sm flex items-center gap-2 border border-pink/50 bg-black/30 px-3 py-2"><Ticket size={22} className="text-pink" aria-hidden /><span className="text-2xl font-black tabular-nums text-pink">{p.tokens}</span><span className="text-sm text-white/80">жетон</span></div>} />
    <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
      <div className="flex flex-col items-center gap-4">
        {p.tier === 1 ? <div className="cut w-80 border border-violet/50 bg-violet/10 p-4 text-center"><Gift className="mx-auto text-violet" size={40} /><p className="mb-2 text-sm">Кіші детективтерге кездейсоқтық жоқ: әр жолы келесі сыйлық беріледі.</p>
          <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-left text-sm">{w.tier1Track.map((r, i) => <li key={i} className={`cut-sm flex items-center gap-2 px-2 py-1 ${(p.stats.wheelSpins || 0) % w.tier1Track.length === i ? 'claim-glow bg-gold/15 font-bold text-gold' : 'bg-white/5 text-white/85'}`}>
            <span className="grid h-8 w-8 place-items-center"><RewardArt r={r} size={18} /></span><RewardChips r={r} /></li>)}</ol></div>
          : <div className="relative h-80 w-80">
            {/* rim lights: chase while spinning */}
            {Array.from({ length: 24 }, (_, i) => <span key={i} className={`absolute h-2.5 w-2.5 rounded-full ${busy ? 'bulb' : ''}`} style={{ left: `${50 + 48.5 * Math.sin(i / 24 * Math.PI * 2)}%`, top: `${50 - 48.5 * Math.cos(i / 24 * Math.PI * 2)}%`, transform: 'translate(-50%,-50%)', color: i % 2 ? '#fbbf24' : '#22d3ee', background: 'currentColor', animationDelay: `${(i % 2) * 0.45}s` }} />)}
            <div className="absolute left-1/2 top-[-4px] z-10 h-0 w-0 -translate-x-1/2 border-x-[13px] border-t-[24px] border-x-transparent border-t-gold drop-shadow-[0_0_8px_#fbbf24]" />
            <motion.div className="absolute inset-[14px] rounded-full border-4 border-cyan/70 neon-line" animate={{ rotate: angle }} transition={{ duration: 2.6, ease: [0.15, 0.85, 0.2, 1] }}
              style={{ background: `conic-gradient(${w.slots.map((_, i) => `${COLORS[i % COLORS.length]} ${i / n * 100}% ${(i + 1) / n * 100}%`).join(',')})` }}>
              {/* a zero-size anchor at the wheel centre is rotated, then pushed out along the slot's middle: every prize sits
                  in the middle of its own slice, the same distance from the rim (the old anchor turned round a point below it) */}
              {w.slots.map((s, i) => <div key={i} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${(i + 0.5) * seg}deg) translateY(-94px)` }}>
                <div className="absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"><span className="grid h-10 w-10 place-items-center rounded-full bg-black/35 shadow-[inset_0_0_8px_#0008]"><RewardArt r={s.reward} size={17} /></span>
                  <span className="whitespace-nowrap text-xs font-black drop-shadow-[0_1px_2px_#000]">{s.reward.gold ?? s.reward.diamonds ?? s.reward.tokens ?? (s.reward.count ? `×${s.reward.count}` : '')}</span></div></div>)}
            </motion.div>
            <div className="absolute left-1/2 top-1/2 z-10 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-gold bg-[#0a0f2e] text-2xl shadow-[0_0_20px_#fbbf24aa]">🎰</div>
          </div>}
        <Btn kind="primary" className={`w-80 py-3 text-lg ${p.tokens >= w.cost && !busy ? 'claim-glow' : ''}`} disabled={busy} onClick={spin}>Айналдыру · {w.cost} жетон</Btn>
        <AnimatePresence>{prize && <motion.div key={String(won) + angle} initial={{ opacity: 0, scale: 0.6, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }} className="cut flex w-80 items-center gap-3 border border-gold/70 bg-gold/15 p-3 shadow-[0_0_30px_#fbbf2455]">
          <span className="float-y grid h-14 w-14 place-items-center"><RewardArt r={prize} size={30} /></span><div><div className="text-xs font-bold uppercase tracking-widest text-gold">Сенің ұтысың!</div><RewardChips r={prize} /></div></motion.div>}</AnimatePresence>
      </div>
      {p.tier !== 1 && <div><h3 className="mt-0 text-lg font-bold text-cyan">Ықтималдықтар (ашық)</h3>
        <div className="flex flex-col gap-1.5">{w.slots.map((s, i) => { const pc = s.odds / total * 100; return <div key={i} className="cut-sm flex items-center gap-3 bg-white/5 px-2 py-1.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: COLORS[i % COLORS.length] + '55' }}><RewardArt r={s.reward} size={16} /></span>
          <span className="min-w-0 flex-1 text-sm">{s.label}</span>
          <div className="hidden h-1.5 w-28 bg-white/10 sm:block"><div className="h-full" style={{ width: `${pc}%`, background: COLORS[i % COLORS.length] }} /></div>
          <span className="w-10 text-right text-sm tabular-nums text-muted">{pc.toFixed(0)}%</span></div>; })}</div></div>}
    </div></Modal>;
}

// ---------- pass ----------
// A14 / A15: the pass is a glowing road of 50 stops — every stop shows its prize picture; the ones ready to take pulse
// gold, the next big prize is previewed in the banner, claiming bursts into confetti.
function Pass() {
  const { profile: p, claimPass } = useGame(); const ps = content.pass, lvl = Math.floor(p.pass.xp / ps.xpPerLevel);
  const ready = ps.levels.filter(l => lvl >= l.level && !p.pass.claimed.includes(l.level));
  const next = ps.levels.find(l => l.level > lvl) ?? ps.levels[ps.levels.length - 1];
  const road = useRef<HTMLDivElement>(null);
  const claim = (level: number, x?: number, y?: number) => { claimPass(level); celebrate(x, y); };
  return <Modal title={ps.name} subtitle="Тегін жол. Тек косметикалық сыйлықтар, артықшылық сатылмайды.">
    <Banner title={`Кибер-пас · Lv.${lvl}`} sub="Миссиялар мен тараулар XP береді. Әр деңгейде — сыйлық." emojis={['🚀', '⭐', '🏆', '🎟️', '💎', '⚡']} from="#0891b2" to="#7c3aed"
      right={<div className="cut-sm flex items-center gap-3 border border-gold/50 bg-black/30 px-3 py-2"><span className="float-y grid h-14 w-14 place-items-center"><RewardArt r={next.reward} size={28} /></span>
        <div><div className="text-xs uppercase tracking-widest text-gold">Келесі сыйлық · {next.level}</div><RewardChips r={next.reward} /></div></div>}>
      <div className="mt-3 flex max-w-xl items-center gap-3"><div className="h-3 flex-1 overflow-hidden rounded-full bg-black/40"><motion.div className="grad-bg h-full" initial={{ width: 0 }} animate={{ width: `${p.pass.xp % ps.xpPerLevel / ps.xpPerLevel * 100}%` }} transition={{ duration: 0.8 }} /></div>
        <span className="text-sm tabular-nums text-white/85">{p.pass.xp % ps.xpPerLevel}/{ps.xpPerLevel} XP</span>
        <Btn kind="gold" className={ready.length ? 'claim-glow' : ''} disabled={!ready.length} onClick={() => ready.forEach(l => claim(l.level))}>Бәрін алу · {ready.length}</Btn></div>
    </Banner>
    <div ref={road} className="scroll relative flex gap-3 overflow-x-auto pb-3" role="list" aria-label="Кибер-пас жолы">
      {ps.levels.map(l => { const got = p.pass.claimed.includes(l.level), can = lvl >= l.level && !got, big = l.level % 10 === 0 || l.level % 5 === 0; return (
        <div key={l.level} role="listitem" className="relative flex w-32 shrink-0 flex-col items-center">
          {/* the road */}
          <div className={`absolute left-0 right-0 top-[38px] h-1.5 ${lvl >= l.level ? 'grad-bg' : 'bg-white/10'}`} />
          <div className={`relative z-[1] grid h-[80px] w-[80px] place-items-center rounded-full border-4 ${got ? 'border-cyan/60 bg-cyan/10' : can ? 'claim-glow border-gold bg-gold/20' : lvl >= l.level ? 'border-cyan bg-[#0b1024]' : 'border-white/20 bg-[#0b1024]'} ${big ? 'scale-110' : ''}`}>
            <span className={got ? 'opacity-50' : ''}><RewardArt r={l.reward} size={big ? 30 : 24} /></span>
            {got && <Check size={26} className="absolute text-cyan drop-shadow" />}
            {!got && !can && lvl < l.level && <Lock size={14} className="absolute bottom-1 text-muted" />}
          </div>
          <div className={`mt-2 text-sm font-black ${big ? 'text-gold' : ''}`}>{l.level}</div>
          <div className="min-h-9 text-center"><RewardChips r={l.reward} className="justify-center" /></div>
          {can && <Btn kind="gold" className="mt-1 px-3 py-1 text-xs" onClick={() => claim(l.level)}>Алу</Btn>}
        </div>); })}
    </div>
  </Modal>;
}

// ---------- missions ----------
function Missions() {
  const { profile: p, claimMission } = useGame(); const [tab, setTab] = useState<'daily' | 'weekly' | 'season'>('daily');
  const list = content.missions[tab], prefix = tab === 'daily' ? 'd:' : 'w:';
  const progOf = (m: { stat: string }) => tab === 'season' ? p.stats[m.stat] || 0 : p.missions.progress[prefix + m.stat] || 0;
  const claimable = list.filter(m => progOf(m) >= m.goal && !p.missions.claimed.includes(m.id));
  const b = eventBonus(), boosted = b.missionGold > 1 || b.missionTokens > 1 || b.missionPassXp > 1;
  const done = list.filter(m => p.missions.claimed.includes(m.id)).length;
  return <Modal title="Миссиялар" subtitle="Күнделікті тапсырмалар түн ортасында, апталық — дүйсенбіде жаңарады; маусымдық тапсырмалар маусым бойы тұрады.">
    <Banner title="Миссиялар" sub="Орында — алтын, жетон және пас XP ал." emojis={['🎯', '📘', '🏆', '⏱️', '🔑', '🍪']} from="#16a34a" to="#0891b2"
      right={<div className="relative grid h-20 w-20 place-items-center">
        <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90"><circle cx="20" cy="20" r="16" fill="none" stroke="#ffffff22" strokeWidth="4" /><circle cx="20" cy="20" r="16" fill="none" stroke="#4ade80" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${100.5 * done / Math.max(1, list.length)} 100.5`} /></svg>
        <span className="text-lg font-black">{done}/{list.length}</span></div>} />
    <div className="flex flex-wrap items-start justify-between gap-3"><Tabs value={tab} onChange={setTab} tabs={[['daily', '☀️ Күнделікті'], ['weekly', '📅 Апталық'], ['season', '🏆 Маусым']]} />
      <Btn kind="gold" className={claimable.length ? 'claim-glow' : ''} disabled={!claimable.length} onClick={() => { claimable.forEach(m => claimMission(m.id)); celebrate(); }}>Бәрін алу</Btn></div>
    {boosted && <div className="cut-sm mb-3 border border-pink/50 bg-pink/10 px-3 py-2 text-sm">🎉 Оқиға бонусы: {[b.missionGold > 1 && `алтын ×${b.missionGold}`, b.missionTokens > 1 && `жетон ×${b.missionTokens}`, b.missionPassXp > 1 && `Пас XP ×${b.missionPassXp}`].filter(Boolean).join(' · ')}</div>}
    <div className="grid gap-2.5 md:grid-cols-2">{list.map((m, i) => { const prog = Math.min(m.goal, progOf(m)), got = p.missions.claimed.includes(m.id), ready = prog >= m.goal && !got; return (
      <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <Card active={ready} className={`shine flex items-center gap-3 ${ready ? 'glow' : ''} ${got ? 'opacity-55' : ''}`}>
        <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl ${ready ? 'bg-gold/20' : 'bg-white/5'}`}><Emoji e={statEmoji(m.stat)} size={36} /></span>
        <div className="min-w-0 flex-1"><div className="font-bold">{m.name}</div>
          <div className="mt-1.5 flex items-center gap-2"><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="grad-bg h-full" style={{ width: `${prog / m.goal * 100}%` }} /></div>
            <span className="w-16 text-right text-xs tabular-nums text-muted">{m.stat === 'playSeconds' ? `${Math.floor(prog / 60)}/${m.goal / 60} мин` : `${prog}/${m.goal}`}</span></div>
          <RewardChips r={m.reward} className="mt-1.5" /></div>
        {got ? <span className="w-20 text-center text-sm text-cyan"><Check size={16} className="inline" /> Алынды</span> : <Btn kind={ready ? 'gold' : 'default'} className={`w-20 py-1.5 text-sm ${ready ? 'claim-glow' : ''}`} disabled={!ready} onClick={() => { claimMission(m.id); celebrate(); }}>{ready ? 'Алу' : 'Орында'}</Btn>}
      </Card></motion.div>); })}</div>
  </Modal>;
}

const EVENT_EMOJI: Record<string, string[]> = { launch: ['🎉', '🏙️', '🪙'], towerrush: ['🗼', '⚡', '🏃'], safeweek: ['🛡️', '🔐', '✅'], codexday: ['📖', '🧠', '💡'] };
function Events() {
  const now = new Date(), list = content.events.map(e => ({ e, w: eventWindow(e, now) })).sort((a, b) => Number(b.w.on) - Number(a.w.on));
  const live = list.filter(x => x.w.on).length;
  return <Modal title="Оқиғалар" subtitle="Қала оқиғалары кесте бойынша өтеді; жүріп жатқан оқиғаның бонусы өзі қосылады.">
    <Banner title="Қала оқиғалары" sub={live ? `Бонустар өзі қосылады · жүріп жатқан оқиғалар: ${live}` : 'Келесі оқиғаны күт — кестесі төменде.'} emojis={['🎉', '🗼', '🛡️', '📖', '🎆', '⏰']} from="#db2777" to="#2563eb" />
    <div className="grid gap-3 sm:grid-cols-2">{list.map(({ e, w }, i) => (
      <motion.div key={e.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
        className={`cut banner-flow shine relative overflow-hidden border p-4 ${w.on ? 'glow' : 'opacity-85'}`} style={{ borderColor: e.color + (w.on ? 'cc' : '55'), backgroundImage: `linear-gradient(130deg, ${e.color}55, #0a0f2e 55%, ${e.color}33)` }}>
        <div className="pointer-events-none absolute bottom-3 right-3 flex gap-1.5 text-3xl opacity-95">{(EVENT_EMOJI[e.id] ?? ['✨']).map((x, k) => <span key={k} className="sticker" style={{ animationDelay: `${k * 0.6}s` }}><Emoji e={x} size={36} /></span>)}</div>
        <div className="flex items-center gap-2"><Tag color={e.color}>{e.tag}</Tag>{w.on ? <Tag color="#4ade80">● Қазір жүріп жатыр</Tag> : <Tag color="#9fb0e0">Күтілуде</Tag>}</div>
        <h3 className="m-0 mt-2 text-xl font-black" style={{ color: e.color }}>{e.name}</h3><p className="m-0 mt-1 max-w-[85%] text-sm text-white/85">{e.desc}</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-black/35 px-3 py-1 text-xs font-bold"><Clock size={14} aria-hidden />{w.at ? (w.on ? `Аяқталуына: ${eventCountdown(w.at, now)}` : `Басталуына: ${eventCountdown(w.at, now)}`) : w.on ? 'Ұзақ мерзімді' : 'Аяқталды'}</div>
      </motion.div>))}</div></Modal>;
}

// ---------- codex ----------
function Codex() {
  const { profile: p, readCodex } = useGame(); const [sel, setSel] = useState(content.codex[0].id);
  const card = content.codex.find(c => c.id === sel)!;
  return <Modal title="Кибер-кітап" subtitle="Өмірде қадам-қадам: қауіп төнгенде не істеу керек">
    <div className="grid h-full gap-4 lg:grid-cols-[280px_1fr]">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:flex lg:flex-col">{content.codex.map(c => (
        <button key={c.id} className={`btn cut-sm pe justify-start gap-2 px-3 py-2 text-left text-sm ${sel === c.id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setSel(c.id); readCodex(c.id); }}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/30"><Emoji e={CHAPTER_EMOJI[c.chapter - 1] ?? '📘'} size={22} /></span><span className="flex-1"><span className="block text-[10px] uppercase tracking-widest opacity-70">{c.chapter}-бөлім</span>{c.title}</span>{p.codexRead.includes(c.id) && <Check size={15} />}</button>))}</div>
      <motion.div key={sel} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="cut border border-cyan/40 bg-cyan/5 p-5">
        <div className="mb-3 flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1"><Tag>{content.chapters[card.chapter - 1].title}</Tag><h3 className="mb-0 mt-2 text-2xl font-extrabold"><Emoji e={CHAPTER_EMOJI[card.chapter - 1] ?? '📘'} size={30} className="mr-2 align-[-4px]" />{card.title}</h3>
            <p className="m-0 mt-1 text-sm text-muted">Осы тараудың дәлелі — оң жақта, 360° айналдырып қара.</p></div>
          {EVIDENCE_ART[card.chapter - 1] && <div className="cut relative h-36 w-44 overflow-hidden border border-pink/40 bg-[radial-gradient(circle_at_50%_65%,#3b1a4f,#060818)]">
            <ModelViewer key={card.id} model={`item-${EVIDENCE_ART[card.chapter - 1]}`} /><span className="absolute right-1 top-1 bg-pink px-1 text-[10px] font-black text-[#1a0612]">360°</span></div>}
        </div>
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">{card.steps.map((s, i) => <motion.li key={i} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }} className="cut-sm flex gap-3 bg-white/5 p-2">
          <span className="grad-bg grid h-8 w-8 shrink-0 place-items-center rounded-full font-black">{i + 1}</span><span className="pt-1 text-lg leading-snug">{s}</span></motion.li>)}</ol>
        {!p.codexRead.includes(card.id) && <Btn kind="gold" className="claim-glow mt-5" onClick={() => { readCodex(card.id); celebrate(innerWidth / 2, innerHeight / 2, ['📖', '🧠', '⭐']); }}><Check size={18} />Оқыдым</Btn>}
      </motion.div></div></Modal>;
}

// ---------- inventory ----------
function Inventory() {
  const p = useGame(s => s.profile); const open = useGame(s => s.open);
  const owned = Object.entries(p.inventory).filter(([, n]) => n > 0); const [sel, setSel] = useState(owned[0]?.[0]);
  // the backpack holds tools, armour, consumables and companion care (food, toys): every one has a 3D model
  const find = (id?: string) => { const a = content.items.find(i => i.id === id); if (a) return { ...a, kind: a.type === 'tool' ? 'Құрал' : a.type === 'armor' ? `Броня +${a.armor}` : 'Шығыс заты' };
    const b = content.petItems.find(i => i.id === id); return b && { id: b.id, name: b.name, desc: b.desc, icon: b.icon, kind: b.kind === 'food' ? 'Серікке тамақ' : 'Серікке ойыншық' }; };
  const it = find(sel);
  const [preview, setPreview] = useState<{ model: string; title: string; sub?: string } | null>(null);
  return <Modal title="Рюкзак" subtitle={`${owned.length}/${p.backpackSlots} орын · Дәлелдер: ${p.evidence.length}/10`}>
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div><div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{Array.from({ length: p.backpackSlots }, (_, i) => { const e = owned[i], d = e && find(e[0]); return (
        <button key={i} className={`cut-sm pe relative grid aspect-square place-items-center border ${d ? (sel === d.id ? 'border-cyan bg-cyan/15' : 'border-white/20 bg-white/5') : 'border-white/10 bg-black/20'}`} onClick={() => d && setSel(d.id)} aria-label={d ? d.name : 'Бос орын'}>
          {d && <><Art art={`item-${d.id}`} icon={d.icon} size={28} className="text-cyan" />{e[1] > 1 && <span className="absolute bottom-0.5 right-1.5 text-xs font-bold">×{e[1]}</span>}</>}</button>); })}</div>
        <h3 className="mb-2 mt-5 text-lg font-bold text-violet">Дәлелдер</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{content.chapters.map(c => { const has = p.evidence.includes(c.evidence); return (
          <div key={c.id} onClick={() => has && setPreview({ model: `item-${EVIDENCE_ART[c.id - 1]}`, title: `Дәлел №${c.id}: ${c.evidence}`, sub: c.title })} className={`cut-sm border p-2 text-center text-xs ${has ? 'pe cursor-pointer border-gold/60 bg-gold/10 text-gold hover:bg-gold/20' : 'border-white/10 text-muted'}`}>{has ? <Art art={`item-${EVIDENCE_ART[c.id - 1]}`} icon="sparkles" size={26} className="mx-auto" /> : <Lock size={18} className="mx-auto" />}<div className="mt-1">№{c.id} {has ? c.evidence : '???'}</div></div>); })}</div></div>
      <Card>{it ? <><div className="cut relative h-52 overflow-hidden border border-cyan/30 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)]"><ModelViewer key={it.id} model={`item-${it.id}`} />
          <button className="btn cut-sm pe absolute right-1.5 top-1.5 px-2 py-1 text-xs" onClick={() => setPreview({ model: `item-${it.id}`, title: it.name, sub: it.desc })}>⛶ Үлкейту</button></div><h3 className="mb-1 mt-3 text-xl font-bold">{it.name}</h3>
        <Tag>{it.kind}</Tag><p className="text-sm text-white/85">{it.desc}</p><p className="m-0 text-sm text-muted">Саны: {p.inventory[it.id]}</p></> : <p className="text-muted">Рюкзак бос.</p>}
        <Btn className="mt-3 w-full" onClick={() => open('shop')}>Дүкенге өту</Btn></Card>
    </div>
    {preview && <Viewer3DModal {...preview} onClose={() => setPreview(null)} />}</Modal>;
}

// ---------- arsenal ----------
const WSTAT: [string, string][] = [['damage', 'Зақым'], ['rate', 'Жылдамдық'], ['range', 'Қашықтық'], ['accuracy', 'Дәлдік'], ['mobility', 'Ұтқырлық'], ['magazine', 'Оқжатар'], ['reload', 'Оқтау'], ['pierce', 'Броня тесу']];
function Arsenal() {
  const { profile: p, setWeaponSkin, buyItem, buyWeapon, upgradeWeapon, equipWeapon } = useGame(); const tier = p.tier;
  const [tab, setTab] = useState<'weapons' | 'armor'>('weapons'); const [sel, setSel] = useState(p.weapon ?? content.weapons[0].id); const w = content.weapons.find(x => x.id === sel)!;
  const owns = (id: string) => id === 'pistol' || !!p.weapons?.includes(id), lvOf = (id: string) => p.weaponLevels?.[id] ?? 1, inHand = p.weapon ?? 'pistol';
  const armor = content.items.filter(i => i.type === 'armor'); const [asel, setAsel] = useState(armor[0]?.id); const a = armor.find(x => x.id === asel);
  const ws = p.weaponSkins?.[w.id] ?? { own: [], on: 'default' }, skin = w.skins.find(k => k.id === ws.on);
  return <Modal title="Арсенал" subtitle="Импульс қарулары тек роботтар мен дрондарға қарсы. Қан жоқ, адамға зақым жоқ.">
    {tier < 3 && <div className="cut-sm mb-4 flex items-center gap-2 border border-gold/50 bg-gold/10 p-3 text-sm text-gold"><Lock size={18} />Қару тек «Кибер-операция» (15+) деңгейінде қолданылады. Сенің деңгейіңде MASK-ты дәлелмен жеңеміз.</div>}
    <Tabs value={tab} onChange={setTab} tabs={[['weapons', 'Қару'], ['armor', 'Броня']]} />
    {tab === 'weapons' && <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      <div className="flex flex-col gap-1.5">{content.weapons.map(x => <button key={x.id} className={`btn cut-sm pe justify-start gap-2 px-2 py-1.5 text-sm ${sel === x.id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setSel(x.id); }}>
        <Art art={`wpn-${x.id}`} size={22} /><span className="flex-1 text-left">{x.name}</span>
        {owns(x.id) ? <span className="text-[10px] text-gold">{'★'.repeat(lvOf(x.id))}</span> : <Lock size={13} className="opacity-60" />}{inHand === x.id && <Check size={14} className="text-cyan" />}</button>)}</div>
      <Card><div className="flex items-center justify-between"><h3 className="m-0 text-2xl font-extrabold">{w.name}</h3><Tag color="#f472b6">{w.class}</Tag></div>
        <div className="cut relative my-3 h-60 overflow-hidden border border-cyan/30 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)]">
          <ModelViewer key={w.id} model={`wpn-${w.id}`} skin={skin ? { glow: skin.glow, accent: skin.accent } : undefined} lift={0.12} />
          <div className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен жақында</div></div>
        <div className="mb-3 flex flex-wrap items-center gap-1.5"><span className="mr-1 text-sm text-muted">Скин:</span>
          <Btn className={`px-3 py-1 text-sm ${ws.on === 'default' ? 'btn-primary' : ''}`} onClick={() => setWeaponSkin(w.id, 'default')}><span className="h-3 w-3 rounded-full" style={{ background: '#22d3ee' }} />Стандарт</Btn>
          {w.skins.map(k => { const own = ws.own.includes(k.id); return <Btn key={k.id} kind={own ? 'default' : 'gold'} className={`px-3 py-1 text-sm ${ws.on === k.id ? 'btn-primary' : ''}`} onClick={() => setWeaponSkin(w.id, k.id)}>
            <span className="h-3 w-3 rounded-full" style={{ background: k.glow, boxShadow: `0 0 8px ${k.glow}` }} />{k.name}{!own && <Price price={k.price} currency={k.currency} className="text-xs" />}</Btn>; })}</div>
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">{WSTAT.map(([k, label]) => <StatBar key={k} label={label} value={w.stats[k]} color={k === 'damage' ? '#f472b6' : '#6ee7ff'} />)}</div>
        <WeaponLevel id={w.id} owned={owns(w.id)} level={lvOf(w.id)} inHand={inHand === w.id} tier={tier} onBuy={() => buyWeapon(w.id)} onUp={() => upgradeWeapon(w.id)} onEquip={() => equipWeapon(w.id)} /></Card>
    </div>}
    {tab === 'armor' && a && <div className="grid gap-4 lg:grid-cols-[250px_1fr]">
      <div className="flex flex-col gap-1.5">{armor.map(x => <button key={x.id} className={`btn cut-sm pe justify-start gap-2 px-2 py-1.5 text-sm ${asel === x.id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setAsel(x.id); }}>
        <Art art={`item-${x.id}`} size={22} /><span className="flex-1 text-left">{x.name}</span>{(p.inventory[x.id] ?? 0) > 0 && <Check size={14} className="text-cyan" />}</button>)}</div>
      <Card><div className="flex items-center justify-between"><h3 className="m-0 text-2xl font-extrabold">{a.name}</h3><Tag color="#a78bfa">Броня +{a.armor}</Tag></div>
        <div className="cut relative my-3 h-64 overflow-hidden border border-violet/30 bg-[radial-gradient(circle_at_50%_60%,#231a50,#060818)]">
          <ModelViewer key={a.id} model={`item-${a.id}`} />
          <div className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр</div></div>
        <p className="text-sm text-white/85">{a.desc}</p>
        <div className="flex items-center justify-between"><Price price={a.price} currency={a.currency} />{(p.inventory[a.id] ?? 0) > 0 ? <span className="text-sm text-cyan">Сенде бар</span>
          : a.tier && tier < a.tier ? <span className="flex items-center gap-1 text-sm text-muted"><Lock size={14} />3-деңгей</span> : <Btn kind="gold" className="px-3 py-1 text-sm" onClick={() => buyItem(a.id)}>Алу</Btn>}</div></Card>
    </div>}
  </Modal>;
}

/** M7: what the weapon really does at this level (and the next), buy / upgrade / take it into the hands */
function WeaponLevel({ id, owned, level, inHand, tier, onBuy, onUp, onEquip }: { id: string; owned: boolean; level: number; inHand: boolean; tier: number; onBuy: () => void; onUp: () => void; onEquip: () => void }) {
  const d = weaponDef(id, level), n = level < MAX_LEVEL ? weaponDef(id, level + 1) : null, cost = upgradeCost(level), price = WEAPON_PRICE[id];
  const fmt = (v: number, k = 1) => (Number.isFinite(v) ? Math.round(v * k * 10) / 10 : '∞');
  const rows: [string, number, number | undefined, string, number?][] = [
    ['Зақым (бір оқ)', d.dmg * d.pellets, n ? n.dmg * n.pellets : undefined, ''], ['Секундына оқ', d.rps, n?.rps, ''], ['Оқшан', d.mag, n?.mag, ''],
    ['Қайта оқтау', d.reload, n?.reload, ' с'], ['Қашықтық', d.range, n?.range, ' м'], ['Броня тесу', d.pierce, n?.pierce, '%', 100],
  ];
  return <div className="cut-sm mt-4 border border-cyan/25 bg-cyan/5 p-3">
    <div className="mb-2 flex items-center gap-2"><span className="font-bold">Деңгей</span><span className="text-gold">{'★'.repeat(level)}<span className="opacity-30">{'★'.repeat(MAX_LEVEL - level)}</span></span>
      {inHand && <Tag color="#22d3ee">Қолыңда</Tag>}</div>
    <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">{rows.map(([label, v, nv, unit, k]) => <div key={label} className="flex justify-between gap-2"><span className="text-muted">{label}</span>
      <span className="tabular-nums">{fmt(v, k)}{unit}{owned && nv !== undefined && nv !== v && Number.isFinite(nv) && <span className={(label === 'Қайта оқтау' ? nv < v : nv > v) ? 'text-green-400' : 'text-pink'}> → {fmt(nv, k)}</span>}</span></div>)}</div>
    <div className="mt-3 flex flex-wrap gap-2">
      {!owned ? (tier < 3 ? <span className="flex items-center gap-1 text-sm text-muted"><Lock size={14} />3-деңгейде ашылады</span>
        : <Btn kind="gold" className="px-4 py-1.5 text-sm" onClick={onBuy}>Сатып алу <Price price={price?.price ?? 0} currency={price?.currency ?? 'gold'} className="text-xs" /></Btn>)
        : <>{!inHand && <Btn className="btn-primary px-4 py-1.5 text-sm" onClick={onEquip}>Қолға алу</Btn>}
          {n ? <Btn kind="gold" className="px-4 py-1.5 text-sm" onClick={onUp}>Жетілдіру → {level + 1}-деңгей <Price price={cost.price} currency={cost.currency} className="text-xs" /></Btn>
            : <span className="text-sm text-gold">Ең жоғары деңгей</span>}</>}
    </div></div>;
}

function WeaponSkins() {
  const { profile: p, setWeaponSkin } = useGame();
  const [preview, setPreview] = useState<{ model: string; title: string; sub?: string; skin?: { glow: string; accent?: string } } | null>(null);
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{content.weapons.flatMap(w => w.skins.map(k => { const own = !!p.weaponSkins?.[w.id]?.own.includes(k.id), on = p.weaponSkins?.[w.id]?.on === k.id; return (
    <Card key={w.id + k.id} className="flex gap-3"><div className="pe relative grid h-16 w-20 shrink-0 cursor-pointer place-items-center hover:brightness-125" title="3D-де қарау" onClick={() => setPreview({ model: `wpn-${w.id}`, title: `${w.name} · ${k.name}`, sub: w.class, skin: { glow: k.glow, accent: k.accent } })} style={{ background: k.glow + '1c' }}><Art art={`wpn-${w.id}`} size={30} /><span className="absolute bottom-1 right-1 h-3 w-3 rounded-full" style={{ background: k.glow, boxShadow: `0 0 8px ${k.glow}` }} /></div>
      <div className="min-w-0 flex-1"><div className="font-bold">{k.name} <span className="text-sm font-normal text-muted">· {w.name}</span></div>
        <div className="mt-2 flex items-center justify-between"><Price price={k.price} currency={k.currency} />{on ? <span className="text-sm text-cyan">Киюлі</span> : <Btn kind={own ? 'default' : 'gold'} className="px-3 py-1 text-sm" onClick={() => setWeaponSkin(w.id, k.id)}>{own ? 'Кию' : 'Алу'}</Btn>}</div></div></Card>); }))}
    {preview && <Viewer3DModal {...preview} onClose={() => setPreview(null)} />}</div>;
}

// ---------- heroes ----------
function Heroes() {
  const { profile: p, patch, toast } = useGame(); const [sel, setSel] = useState(p.hero); const h = content.heroes.find(x => x.id === sel)!;
  const clips = useRef<ViewerClips | null>(null);
  const POSES: [string, string][] = [['wave', 'Сәлем'], ['bow', 'Иілу'], ['guide', 'Мына жаққа'], ['dance', 'Би']];
  return <Modal title="Кейіпкер" subtitle="Төрт детектив. Басып көр, 360° айналдыр, таңда: бәрі сенің командаңда.">
    <div className="grid gap-4 lg:grid-cols-[200px_1fr]">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:content-start">{content.heroes.map(x => <button key={x.id} className={`btn cut pe justify-start gap-3 px-3 py-3 ${sel === x.id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setSel(x.id); }}>
        <span className="grid h-10 w-10 place-items-center bg-black/30 text-lg font-black">{x.name[0]}</span><span className="text-left"><span className="block font-extrabold tracking-wider">{x.name}</span><span className="block text-xs opacity-80">Lv.{p.heroLevels[x.id] ?? 1}</span></span>
        {p.hero === x.id && <Check size={18} className="ml-auto" />}</button>)}</div>
      <Card><div className="grid gap-4 xl:grid-cols-[1fr_1.1fr]">
        {/* owner A10: the hero itself, standing and breathing — drag to turn 360°, wheel / pinch to zoom, try a gesture */}
        <div className="cut relative h-[360px] overflow-hidden border border-cyan/30 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)] sm:h-[440px]">
          <ModelViewer key={sel} model={sel} front onReady={a => { clips.current = a; }} />
          <div className="pointer-events-none absolute left-3 top-2"><h3 className="m-0 text-3xl font-black tracking-widest drop-shadow">{h.name}</h3><div className="text-sm text-cyan">{h.role}</div></div>
          <div className="absolute bottom-7 left-0 right-0 flex flex-wrap justify-center gap-1.5 px-2">{POSES.map(([clip, label]) => <button key={clip} className="btn cut-sm pe px-2.5 py-1 text-xs" onClick={() => { sfx('click'); clips.current?.play(clip); }}>{label}</button>)}</div>
          <div className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен / екі саусақпен жақында</div></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Btn kind={p.hero === sel ? 'default' : 'primary'} disabled={p.hero === sel} onClick={() => { patch(q => { q.hero = sel; }); toast(`${h.name} таңдалды`); }}>{p.hero === sel ? 'Таңдалған' : 'Таңдау'}</Btn></div>
          <p className="text-white/85">{h.bio}</p>
          <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2"><StatBar label="Денсаулық" value={h.stats.hp} max={120} color="#4ade80" /><StatBar label="Қорғаныс" value={h.stats.armor} max={40} color="#60a5fa" /><StatBar label="Жылдамдық" value={h.stats.speed} max={120} /><StatBar label="Қабілет күші" value={h.stats.power} color="#c084fc" /></div>
          <div className="mt-4 grid gap-3">
            <div className="cut-sm border border-pink/40 bg-pink/10 p-3"><Tag color="#f472b6">Белсенді · Q</Tag><div className="mt-1 font-bold">{h.active.name}</div><div className="text-sm text-white/80">{h.active.desc}</div><div className="text-xs text-muted">Қайта зарядталу: {h.active.cooldown} с</div></div>
            <div className="cut-sm border border-cyan/40 bg-cyan/10 p-3"><Tag>Пассив</Tag><div className="mt-1 font-bold">{h.passive.name}</div><div className="text-sm text-white/80">{h.passive.desc}</div></div></div>
        </div></div>
      </Card></div></Modal>;
}

// ---------- companions ----------
const MOODS: [Mood, string][] = [['happy', 'Қуанышты'], ['angry', 'Ашулы'], ['sad', 'Мұңды'], ['surprised', 'Таңданған'], ['love', 'Ғашық'], ['thinking', 'Ойланған'], ['sleepy', 'Ұйқылы'], ['neutral', 'Тыныш']];
const COMPANION_AVATAR: Record<string, string> = { ayu: '🤖', barys: '❄️', kyran: '🦅', tulki: '🦊' };
const MOOD_EMOJI: Record<string, string> = { happy: '😄', angry: '😠', sad: '😢', surprised: '😲', love: '😍', thinking: '🤔', sleepy: '😴', neutral: '😐' };
// A9 (owner: «the companion screen has no order»): one clear flow — the profile strip (who, level, XP, choose / buy)
// on top; the companion in 3D with its emotions right on the picture; then the numbered tabs Care · Emotions · Skill ·
// Skin with picture tiles for food and toys.
function Companions() {
  const { profile: p, patch, buyCompanion, toast, feedCompanion, playWithCompanion, setCompanionSkin } = useGame(); const [sel, setSel] = useState(p.companion); const [tryOn, setTryOn] = useState<string | null>(null); const [tab, setTab] = useState<'care' | 'emotions' | 'skill' | 'skin'>('care');
  const c = content.companions.find(x => x.id === sel)!, own = p.companions[c.id];
  const viewer = useRef<ViewerApi | null>(null); const [busy, setBusy] = useState(false);
  const foods = content.petItems.filter(i => i.kind === 'food'), toys = content.petItems.filter(i => i.kind === 'toy' && p.toys.includes(i.id));
  const run = async (fn: () => Promise<void> | void) => { if (busy) return; setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const xpPct = own ? (own.level >= 5 ? 100 : own.xp / companionXp(own.level) * 100) : 0;
  return <Modal title="Көмекшілер" subtitle="Басында тек PIXEL бар. Қалғандарын алтынға ал, тамақтандыр, ойна — деңгейі өседі.">
    {/* 1 · who: the four companions */}
    <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{content.companions.map(x => { const o = p.companions[x.id]; return (
      <button key={x.id} className={`btn cut pe shine justify-start gap-3 px-3 py-2.5 ${sel === x.id ? 'btn-primary' : ''} ${o ? '' : 'opacity-75'}`} onClick={() => { sfx('click'); setSel(x.id); setTryOn(null); }}>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 text-2xl" style={{ borderColor: x.color, boxShadow: `0 0 14px ${x.color}55` }}><Emoji e={COMPANION_AVATAR[x.id] ?? '🤖'} size={28} /></span>
        <span className="min-w-0 text-left"><span className="block font-extrabold">{x.name}</span><span className="block text-xs opacity-80">{o ? `Lv.${o.level}` : 'Құлыпта'}</span></span>
        {p.companion === x.id ? <Check size={18} className="ml-auto" /> : !o && <Lock size={16} className="ml-auto" />}</button>); })}</div>
    {/* 2 · the profile strip */}
    <div className="cut banner-flow mb-3 flex flex-wrap items-center gap-4 border p-3" style={{ borderColor: c.color + '88', backgroundImage: `linear-gradient(120deg, ${c.color}44, #0a0f2e 55%, ${c.color}22)` }}>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-black/30"><Emoji e={COMPANION_AVATAR[c.id] ?? '🤖'} size={38} /></span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-2"><h3 className="m-0 text-2xl font-black" style={{ color: c.color }}>{c.name}</h3><span className="text-sm text-white/80">{c.kind}</span></div>
        <div className="text-sm text-white/85">{c.trait}</div>
        {own && <div className="mt-1.5 flex max-w-md items-center gap-2"><span className="text-sm font-black text-gold">Lv.{own.level}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-black/40"><div className="h-full bg-gold transition-all" style={{ width: `${xpPct}%` }} /></div><span className="text-xs text-muted">{own.level >= 5 ? 'MAX' : `${own.xp}/${companionXp(own.level)} XP`}</span></div>}</div>
      {own ? <Btn kind={p.companion === sel ? 'default' : 'primary'} disabled={p.companion === sel} onClick={() => { patch(q => { q.companion = sel; }); toast(`${c.name} сенімен бірге`); celebrate(); }}>{p.companion === sel ? 'Таңдалған' : 'Таңдау'}</Btn>
        : <Btn kind="gold" className="claim-glow" onClick={() => { const ok = p[c.currency] >= c.price; buyCompanion(c.id); if (ok) celebrate(); }}>Алу · <Price price={c.price} currency={c.currency} className="!text-[#1a1200]" /></Btn>}
    </div>
    <div className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
      {/* 3 · the companion itself */}
      <div className="cut relative h-[340px] overflow-hidden border border-cyan/30 bg-[radial-gradient(circle_at_50%_60%,#1a2350,#060818)] sm:h-[400px]">
        <CompanionViewer key={sel} id={sel as CompanionId} api={a => { viewer.current = a; }} skin={c.skins.find(k => k.id === (tryOn ?? own?.skin ?? 'default'))} />
        <div className="absolute inset-x-2 top-2 flex flex-wrap justify-center gap-1">{MOODS.map(([m, label]) => <button key={m} className="btn cut-sm pe h-9 w-9 text-lg" title={label} aria-label={label} onClick={() => { sfx('click'); viewer.current?.mood(m); }}><Emoji e={MOOD_EMOJI[m]} size={24} /></button>)}</div>
        <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен / екі саусақпен жақында · жоғарыда — эмоциялар</div></div>
      {/* 4 · about, then the tabs */}
      <Card className="min-w-0">
        <p className="mt-0 text-white/85">{c.desc}</p>
        <div className="mb-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2"><StatBar label="Денсаулық" value={Math.min(100, c.stats.hp + (own ? (own.level - 1) * 5 : 0))} color="#4ade80" /><StatBar label="Жылдамдық" value={c.stats.speed} /><StatBar label="Күш" value={Math.min(100, c.stats.power + (own ? (own.level - 1) * 5 : 0))} color="#f472b6" /><StatBar label="Ақыл" value={c.stats.intellect} color="#c084fc" /></div>
        <Tabs value={tab} onChange={setTab} tabs={[['care', '🍪 Күтім'], ['emotions', '😊 Эмоциялар'], ['skill', '⚡ Қабілет'], ['skin', '🎨 Скин']]} />
        {tab === 'care' && (own ? <div className="flex flex-col gap-3">
          <div><div className="mb-1.5 text-sm font-bold text-gold">Тамақтандыру</div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{foods.map(f => { const n = p.inventory[f.id] || 0; return (
            <button key={f.id} className="btn cut-sm pe shine flex-col gap-1 px-2 py-2 text-xs" disabled={busy || n <= 0} title={f.desc} onClick={() => run(async () => { if (feedCompanion(c.id, f.id)) await viewer.current?.food(f.id); })}>
              <Art art={`item-${f.id}`} icon={f.icon} size={22} className="text-gold" /><span className="font-bold">{f.name}</span><span className="opacity-70">×{n}</span></button>); })}</div></div>
          <div><div className="mb-1.5 text-sm font-bold text-pink">Ойыншықпен ойнау</div>{toys.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{toys.map(t => (
            <button key={t.id} className="btn cut-sm pe shine flex-col gap-1 px-2 py-2 text-xs" disabled={busy} title={t.desc} onClick={() => run(async () => { if (playWithCompanion(c.id, t.id)) await viewer.current?.toy(t.id); })}>
              <Art art={`item-${t.id}`} icon={t.icon} size={22} className="text-pink" /><span className="font-bold">{t.name}</span></button>))}</div>
            : <div className="text-sm text-muted">Ойыншық жоқ — Дүкен → «Серік күтімі» бөлімінен ал.</div>}</div>
          <div className="text-xs text-muted">Тамақ пен ойын XP береді: деңгей өскенде денсаулығы мен күші артады (ең жоғары — 5).</div></div>
          : <div className="text-sm text-muted">Алдымен серікті сатып ал.</div>)}
        {tab === 'emotions' && <div><div className="grid grid-cols-4 gap-2">{MOODS.map(([m, label]) => <button key={m} className="btn cut-sm pe flex-col gap-0.5 px-1 py-2 text-xs" onClick={() => { sfx('click'); viewer.current?.mood(m); }}><Emoji e={MOOD_EMOJI[m]} size={30} />{label}</button>)}
          <button className="btn cut-sm pe flex-col gap-0.5 px-1 py-2 text-xs" onClick={() => void viewer.current?.act('sit')}><Emoji e="🪑" size={30} />Отыру</button><button className="btn cut-sm pe flex-col gap-0.5 px-1 py-2 text-xs" onClick={() => void viewer.current?.act('special')}><Emoji e="✨" size={30} />Қабілет</button></div>
          <p className="mb-0 mt-3 text-sm text-muted">Көмекші жай кезде ойнайды, ұзақ тыныш тұрса отырады, кейін ұйықтайды; жауды көргенде ашуланады, жеңгенде қуанады.</p></div>}
        {tab === 'skill' && <div className="cut-sm border border-cyan/40 bg-cyan/10 p-3"><div className="font-bold">⚡ {c.skill.name}</div><div className="text-sm text-white/80">{c.skill.desc}</div>
          <Btn className="mt-2 px-3 py-1.5 text-sm" onClick={() => void viewer.current?.act('special')}>Көрсету</Btn></div>}
        {tab === 'skin' && <div className="grid gap-2 sm:grid-cols-3">{c.skins.map(k => { const has = k.id === 'default' || !!own?.skins?.includes(k.id), worn = (own?.skin ?? 'default') === k.id; return (
          <Card key={k.id} active={(tryOn ?? own?.skin ?? 'default') === k.id} onClick={() => setTryOn(k.id)}>
            <div className="mb-2 h-10 w-full" style={{ background: `linear-gradient(90deg, ${k.tint}, ${k.glow})`, boxShadow: `0 0 14px ${k.glow}66` }} />
            <div className="font-bold">{k.name}</div>
            <div className="mt-2 flex items-center justify-between gap-2">{has ? <span className="text-xs text-cyan">{worn ? 'Киілген' : 'Сенде бар'}</span> : <Price price={k.price} currency={k.currency} />}
              {own && !worn && <Btn kind={has ? 'primary' : 'gold'} className="px-2.5 py-1 text-xs" onClick={() => { setCompanionSkin(c.id, k.id); setTryOn(null); }}>{has ? 'Кию' : 'Алу'}</Btn>}</div></Card>); })}
          <div className="text-xs text-muted sm:col-span-3">Скинді басып көр — 3D көріністе бірден өзгереді. Сатып алу тек өз серігіңе.</div></div>}
      </Card></div></Modal>;
}

// ---------- wardrobe (emote wheel editor) ----------
function Wardrobe() {
  const { profile: p, setWheelSlot, playEmote, open } = useGame(); const [slot, setSlot] = useState(0);
  return <Modal title="Гардероб" subtitle="Эмоция шеңберін жина: 8 орын, B пернесімен ойында көрсетіледі.">
    <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
      <div><h3 className="mt-0 text-lg font-bold text-cyan">Шеңбердегі 8 орын</h3>
        <div className="grid grid-cols-4 gap-2">{p.emoteWheel.map((id, i) => { const e = id && content.emotes.find(x => x.id === id); return (
          <button key={i} className={`cut-sm pe grid aspect-square place-items-center border text-xs ${slot === i ? 'border-cyan bg-cyan/15 neon-line' : 'border-white/20 bg-white/5'}`} onClick={() => { sfx('click'); setSlot(i); }} aria-label={`Орын ${i + 1}`}>
            {e ? <span className="flex flex-col items-center gap-0.5"><Icon name={e.icon} size={22} className="text-cyan" />{e.name}</span> : <span className="text-xl text-muted">+</span>}</button>); })}</div>
        <Btn className="mt-3 w-full" onClick={() => setWheelSlot(slot, null)} disabled={!p.emoteWheel[slot]}>Орынды босату</Btn>
        </div>
      <div><h3 className="mt-0 text-lg font-bold text-cyan">Менің эмоцияларым ({p.emotes.length}/{content.emotes.length})</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{content.emotes.map(e => { const own = p.emotes.includes(e.id), on = p.emoteWheel.includes(e.id); return (
          <Card key={e.id} className={own ? '' : 'opacity-50'}><div className="flex items-center gap-2"><Icon name={e.icon} size={24} className="text-cyan" /><span className="flex-1 font-bold">{e.name}</span>{on && <Check size={16} className="text-cyan" />}</div>
            {own ? <div className="mt-2 flex gap-1.5"><Btn className="flex-1 px-2 py-1 text-xs" onClick={() => setWheelSlot(slot, e.id)}>Орынға қою</Btn><Btn className="px-2 py-1 text-xs" onClick={() => { open(null); playEmote(e.id); }} title="Көру">▶</Btn></div>
              : <Btn className="mt-2 w-full px-2 py-1 text-xs" onClick={() => open('shop')}><Lock size={12} />Дүкенде</Btn>}</Card>); })}</div></div>
    </div></Modal>;
}

// ---------- lab (upgrades) ----------
function Lab() {
  const { profile: p, spend, patch, toast } = useGame();
  const up = (kind: 'hero' | 'comp', id: string, level: number, max: number) => { if (level >= max) return; if (!spend(150 * level, 'gold')) return; patch(q => { if (kind === 'hero') q.heroLevels[id] = level + 1; else q.companions[id].level = level + 1; }); sfx('reward'); toast('Деңгей көтерілді!', 'reward'); };
  const Row = ({ name, level, max, onUp, color }: { name: string; level: number; max: number; onUp: () => void; color: string }) => (
    <Card className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center font-black" style={{ background: color + '33', color }}>{name[0]}</span>
      <div className="flex-1"><div className="font-bold">{name} <span className="text-sm text-gold">Lv.{level}</span></div><div className="h-1.5 bg-white/10"><div className="h-full" style={{ width: `${level / max * 100}%`, background: color }} /></div></div>
      {level >= max ? <Tag color="#fbbf24">MAX</Tag> : <Btn kind="gold" className="px-3 py-1.5 text-sm" onClick={onUp}><ArrowUpCircle size={16} />{fmt(150 * level)}</Btn>}</Card>);
  return <Modal title="Зертхана" subtitle="Кейіпкерлер мен көмекшілерді алтынға дамыт. Әр деңгей: +2% денсаулық пен қабілет күші.">
    <div className="grid gap-5 lg:grid-cols-2"><div><h3 className="mt-0 text-lg font-bold text-cyan">Кейіпкерлер</h3><div className="flex flex-col gap-2">{content.heroes.map(h => <Row key={h.id} name={h.name} level={p.heroLevels[h.id] ?? 1} max={20} color="#6ee7ff" onUp={() => up('hero', h.id, p.heroLevels[h.id] ?? 1, 20)} />)}</div></div>
      <div><h3 className="mt-0 text-lg font-bold text-violet">Көмекшілер</h3><div className="flex flex-col gap-2">{content.companions.filter(c => p.companions[c.id]).map(c => <Row key={c.id} name={c.name} level={p.companions[c.id].level} max={5} color={c.color} onUp={() => up('comp', c.id, p.companions[c.id].level, 5)} />)}</div>
        <p className="text-sm text-muted">Қару мен броняны «Арсенал» бөлімінде жетілдір.</p></div></div></Modal>;
}

// ---------- profile ----------
function ProfilePanel() {
  const { profile: p, user, patch, toast } = useGame();
  const stats: [string, string][] = [['Ойнаған уақыт', `${Math.floor((p.stats.playSeconds || 0) / 60)} мин`], ['Көрсетілген эмоция', String(p.stats.emotesPlayed || 0)], ['Оқылған ереже', `${p.codexRead.length}/${content.codex.length}`], ['Сатып алу', String(p.stats.purchases || 0)], ['Дәлелдер', `${p.evidence.length}/10`], ['Кіру сериясы', `${p.loginStreak.count} күн`]];
  return <Modal title="Профиль" subtitle={user?.mode === 'account' ? user.email : user?.mode === 'demo' ? 'Демо режим: ештеңе сақталмайды' : 'Қонақ: прогресс тек осы браузерде'}>
    <div className="flex items-center gap-4"><div className="grad-bg cut grid h-20 w-20 place-items-center text-4xl font-black">{p.nickname[0]?.toUpperCase()}</div>
      <div className="flex-1"><div className="text-2xl font-black">{p.nickname}</div><div className="text-cyan">Деңгей {p.level} · {p.xp}/{levelXp(p.level)} XP</div><div className="mt-1 h-2 bg-white/10"><div className="grad-bg h-full" style={{ width: `${p.xp / levelXp(p.level) * 100}%` }} /></div></div></div>
    <h3 className="mb-2 mt-5 text-lg font-bold text-violet">Жас деңгейі</h3>
    <div className="grid gap-2 sm:grid-cols-3">{content.tiers.map(t => <Card key={t.id} active={p.tier === t.id} onClick={() => { if (p.tier !== t.id) { patch(q => { q.tier = t.id; }); toast(`Деңгей: ${t.name}`); } }}><div className="font-bold">{t.name}</div><div className="text-xs text-muted">{t.ages} жас</div><div className="mt-1 text-xs text-white/75">{t.desc}</div></Card>)}</div>
    <p className="mt-1 text-xs text-muted">Жас өзің көрсеткен бойынша қойылады; бұл нақты жас тексеруі емес. Ересек адам деңгейді осы жерден өзгерте алады.</p>
    <h3 className="mb-2 mt-4 text-lg font-bold text-violet">Статистика</h3>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{stats.map(([k, v]) => <div key={k} className="cut-sm border border-white/15 bg-white/5 p-2.5"><div className="text-xs text-muted">{k}</div><div className="text-lg font-bold">{v}</div></div>)}</div>
    <CertificatesSection />
    <AchievementsSection />
  </Modal>;
}

// ---------- settings ----------
function SettingsPanel() {
  const { profile: p, setSettings } = useGame(); const s = p.settings; const [tab, setTab] = useState<'gfx' | 'audio' | 'controls' | 'access' | 'lang' | 'credits'>('gfx');
  const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-3"><div><div className="font-semibold">{label}</div>{hint && <div className="text-sm text-muted">{hint}</div>}</div><div className="flex items-center gap-2">{children}</div></div>;
  const Seg = <K extends keyof Settings>({ k, opts }: { k: K; opts: [Settings[K], string][] }) => <div className="flex gap-1">{opts.map(([v, l]) => <button key={String(v)} className={`btn cut-sm pe px-3 py-1.5 text-sm ${s[k] === v ? 'btn-primary' : ''}`} aria-pressed={s[k] === v} onClick={() => { sfx('click'); setSettings({ [k]: v } as Partial<Settings>); }}>{l}</button>)}</div>;
  const Toggle = ({ k }: { k: keyof Settings }) => <button role="switch" aria-checked={!!s[k]} aria-label={TOGGLE_LABEL[k] ?? k} className={`pe focusable relative h-7 w-14 rounded-full border transition-colors ${s[k] ? 'border-cyan bg-cyan/40' : 'border-white/30 bg-white/10'}`} onClick={() => { sfx('click'); setSettings({ [k]: !s[k] } as Partial<Settings>); }}><span className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white transition-all ${s[k] ? 'left-7' : 'left-1'}`} style={{ width: 22, height: 22 }} /></button>;
  const Slider = ({ k, min = 0, max = 1, step = 0.05 }: { k: 'musicVolume' | 'sfxVolume' | 'voiceVolume' | 'sensitivity'; min?: number; max?: number; step?: number }) => <><input type="range" className="pe w-44 accent-cyan-400" min={min} max={max} step={step} value={s[k]} onChange={e => setSettings({ [k]: Number(e.target.value) } as Partial<Settings>)} aria-label={k} /><span className="w-10 text-right tabular-nums text-muted">{k === 'sensitivity' ? s[k].toFixed(1) : Math.round(s[k] * 100)}</span></>;
  return <Modal title="Баптаулар" wide={false}>
    <Tabs value={tab} onChange={setTab} tabs={[['gfx', 'Графика'], ['audio', 'Дыбыс'], ['controls', 'Басқару'], ['access', 'Қолжетімділік'], ['lang', 'Тіл'], ['credits', 'Авторлар']]} />
    {tab === 'gfx' && <><Row label="Сапа" hint="Авто: құрылғыға қарай таңдалады және кадр жиілігі түссе, ажыратымдылықты өзі азайтады"><MonitorCog size={18} className="text-muted" /><Seg k="quality" opts={[['auto', 'Авто'], ['low', 'Төмен'], ['medium', 'Орта'], ['high', 'Жоғары']]} /></Row>
      <Row label="Күн мен түн" hint="Қалада: нақты сағат, 24 минуттық күн немесе тек түн. 1-бөлім сюжет бойынша түнде өтеді"><Seg k="dayNight" opts={[['real', 'Нақты уақыт'], ['fast', 'Жылдам'], ['night', 'Тек түн']]} /></Row>
      <Row label="FPS көрсеткіші" hint="Кадр жиілігі, сызу шақырулары, үшбұрыштар, жад (F3 пернесі де қосады)"><Toggle k="showFps" /></Row>
      <Row label="Толық экран"><FullscreenButton /></Row></>}
    {tab === 'audio' && <><Row label="Музыка"><Volume2 size={18} className="text-muted" /><Slider k="musicVolume" /></Row><Row label="Эффектілер"><Slider k="sfxVolume" /></Row><Row label="Дауыс" hint="Кейіпкерлердің қазақша дауысы (диалог пен фильм)"><Slider k="voiceVolume" /></Row><Row label="Субтитрлер"><Toggle k="subtitles" /></Row></>}
    {tab === 'controls' && <><Row label="Камера сезімталдығы"><Gamepad2 size={18} className="text-muted" /><Slider k="sensitivity" min={0.3} max={2.5} step={0.1} /></Row><Row label="Тік осьті аудару"><Toggle k="invertY" /></Row><Row label="Автонысана" hint="Айқыш жауға жақын болса, оқ соған барады (геймпад пен сенсорда күштірек). 15+ деңгей"><Toggle k="aimAssist" /></Row>
      <Row label="Бастапқы көрініс"><Seg k="defaultView" opts={[['tpp', '3-ші жақ'], ['fpp', '1-ші жақ']]} /></Row>
      <div className="mt-3 text-sm text-muted">Пернелер: W A S D жүру · Shift спринт · Space секіру · C отыру/сырғу · T көрініс · Q иық · B эмоция · V кеңес · Esc лобби.<br />Геймпад пен сенсор автоматты түрде танылады. Геймпадпен мәзірде де жүруге болады: D-pad — таңдау, A — басу, B — артқа.</div></>}
    {tab === 'access' && <><Row label="Үлкен мәтін"><Accessibility size={18} className="text-muted" /><Toggle k="largeText" /></Row><Row label="Жоғары контраст"><Toggle k="highContrast" /></Row><Row label="Қозғалысты азайту" hint="Анимациялар мен камера әсерлерін азайтады"><Toggle k="reducedMotion" /></Row><Row label="Демалыс ескертуі" hint="45 минут сайын үзіліс жасауды ұсынады"><Toggle k="playReminder" /></Row></>}
    {tab === 'credits' && <Credits />}
    {tab === 'lang' && <Row label="Тіл" hint="Мәзір, тапсырмалар, сабақтар мен субтитрлер таңдалған тілде. Кейіпкерлердің дауысы қазақша қалады."><Languages size={18} className="text-muted" /><div data-no-i18n><Seg k="language" opts={[['kk', 'Қазақша'], ['ru', 'Русский'], ['en', 'English']]} /></div></Row>}
  </Modal>;
}

function MailPanel() {
  const { profile: p, claimMail } = useGame(), server = useServerMail();
  // M10: server letters (news, friend requests) first, then the built-in ones
  const all = [...server.map(m => ({ id: m.id, title: m.title, body: m.body, reward: m.reward as Reward, tag: m.kind === 'friend' ? 'Достар' : 'Жаңалық', server: true })),
    ...content.mail.map(m => ({ ...m, tag: 'Ойын', server: false }))];
  return <Modal title="Хаттар" wide={false}><div className="flex flex-col gap-3">{all.map(m => { const read = p.mailRead.includes(m.id), has = Object.keys(m.reward).length > 0; return (
    <Card key={m.id} className={read ? 'opacity-60' : ''}><div className="flex items-center justify-between gap-2"><h3 className="m-0 text-lg font-bold">{m.title}</h3><span className="flex gap-1"><Tag color="#9fb0e0">{m.tag}</Tag>{!read && <Tag color="#f472b6">Жаңа</Tag>}</span></div><p className="my-2 text-sm text-white/85">{m.body}</p>
      {read ? <span className="text-sm text-cyan"><Check size={15} className="inline" /> Оқылды</span> : <Btn kind="gold" className="px-3 py-1.5 text-sm" onClick={() => claimMail(m.id, m.server ? { reward: m.reward } : undefined)}>{has ? <><Gift size={16} />{rewardText(m.reward)}</> : 'Оқыдым'}</Btn>}</Card>); })}</div></Modal>;
}

const DEMO_PHASES: [NonNullable<Extract<PlayMode, { kind: 'chapter' }>['phase']>, string][] = [['play', 'Тергеу'], ['fight', 'Шайқас'], ['boss', 'Босс'], ['final', 'MASK мехы'], ['end', 'Соңы']];
/** fix G3: credits (generated from docs/ASSET_LICENSES.md by tools/credits/build-credits.mjs) — CC BY needs them in the game */
const CREDIT_GROUP: [RegExp, string][] = [[/^3D models/, '3D модельдер'], [/^Sketchfab/, 'Sketchfab модельдері (CC BY 4.0)'], [/^Audio/, 'Музыка мен дауыс'], [/^Software/, 'Бағдарламалар мен кітапханалар'], [/^Animation/, 'Анимация көздері'], [/^Environment/, 'Аспан карталары'], [/^City signage/, 'Қала жазулары'], [/^Characters made/, 'MPFB2 / MakeHuman кейіпкерлері'], [/^UI emoji/, 'Интерфейс эмодзилері (Fluent Emoji)']];
function Credits() {
  return <div className="flex flex-col gap-4 text-sm">
    <p className="m-0 text-muted">CyberQuest: Алматы 2040 — оқу ойыны. Төмендегі авторлардың еңбегі лицензиясына сай пайдаланылған; рахмет!</p>
    {credits.groups.map(g => <section key={g.title}>
      <h3 className="m-0 mb-1.5 text-base font-bold text-cyan">{CREDIT_GROUP.find(([re]) => re.test(g.title))?.[1] ?? g.title}</h3>
      <div className="overflow-x-auto" data-no-i18n><table className="w-full border-collapse text-xs">
        <thead><tr>{g.columns.map(c => <th key={c} className="border-b border-white/15 px-1.5 py-1 text-left font-semibold text-muted">{c}</th>)}</tr></thead>
        <tbody>{g.rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j} className="border-b border-white/5 px-1.5 py-1 align-top break-words">{c}</td>)}</tr>)}</tbody>
      </table></div>
    </section>)}
  </div>;
}
/** accessible names of the Settings switches (the visible label sits in the row) */
const TOGGLE_LABEL: Partial<Record<keyof Settings, string>> = { showFps: 'FPS көрсеткіші', subtitles: 'Субтитрлер', invertY: 'Тік осьті аудару', largeText: 'Үлкен мәтін', highContrast: 'Жоғары контраст', reducedMotion: 'Қозғалысты азайту', playReminder: 'Демалыс ескертуі', aimAssist: 'Автонысана' };
function Chapters() {
  const { profile: p, patch, play, user } = useGame(); const [tier, setTier] = useState(p.tier); const demo = user?.mode === 'demo'; const unlocked = p.chapters[tier]?.unlocked ?? 1; const starsOf = (id: number) => p.chapters[tier]?.stars?.[id] ?? 0;
  return <Modal title="Бөлімдер" subtitle={demo ? "Демо: кез келген бөлім мен кезеңге бірден өт (Тергеу · Шайқас · Босс · Соңы)." : "Үш жас деңгейі, әрқайсысында 10 бөлім. Әр бөлім алдыңғысын өткенде ашылады."}>
    <Tabs value={String(tier)} onChange={t => setTier(Number(t))} tabs={content.tiers.map(t => [String(t.id), `${t.name} · ${t.ages}`] as [string, string])} />
    <div className="cut-sm mb-3 flex flex-wrap items-center justify-between gap-2 border border-violet/40 bg-violet/10 p-3 text-sm"><span><ShieldCheck size={16} className="mr-1 inline text-violet" />{content.tiers[tier - 1].desc}</span>
      {p.tier !== tier ? <Btn className="px-3 py-1 text-sm" onClick={() => patch(q => { q.tier = tier; })}>Осы деңгейді таңдау</Btn> : <Tag>Таңдалған</Tag>}</div>
    <div className="grid gap-2.5 sm:grid-cols-2">{content.chapters.map(c => { const open = c.id <= unlocked; const playable = c.id <= LAST_PLAYABLE; return (
      <Card key={c.id} className={`flex gap-3 ${open ? '' : 'opacity-55'}`}><div className={`grid h-12 w-12 shrink-0 place-items-center text-xl font-black ${open ? 'grad-bg' : 'bg-white/10'}`}>{open ? c.id : <Lock size={18} />}</div>
        <div className="min-w-0 flex-1"><div className="font-bold">{c.title}</div><div className="text-sm text-cyan">{c.topic}</div><div className="text-xs text-muted">{c.place}</div>
          {/* demo (§17): jump straight into a phase of the chapter */}
          {demo && playable && <div className="mt-1.5 flex flex-wrap gap-1" role="group" aria-label={`${c.title}: кезеңге өту`}>{DEMO_PHASES.filter(([ph]) => (ph !== 'fight' && ph !== 'boss' && ph !== 'final') || tier === 3).filter(([ph]) => ph !== 'final' || c.id === 10).map(([ph, label]) =>
            <button key={ph} className="cut-sm border border-cyan/40 bg-cyan/10 px-2 py-0.5 text-[11px] font-bold text-cyan hover:bg-cyan/25" onClick={() => { sfx('click'); if (p.tier !== tier) patch(q => { q.tier = tier; }); play({ kind: 'chapter', chapter: c.id, phase: ph }); }}>{label}</button>)}
            <button className="cut-sm border border-gold/50 bg-gold/10 px-2 py-0.5 text-[11px] font-bold text-gold hover:bg-gold/25" onClick={() => { sfx('click'); if (p.tier !== tier) patch(q => { q.tier = tier; }); play({ kind: 'chapter', chapter: c.id }); startAutopilot(false); }}>▶ Автопилот</button></div>}</div>
        <div className="flex flex-col items-end gap-1.5"><div className="flex items-center gap-0.5">{[1, 2, 3].map(i => <Star key={i} size={14} className={i <= starsOf(c.id) ? 'text-gold' : 'text-white/25'} fill={i <= starsOf(c.id) ? 'currentColor' : 'none'} />)}</div>
          {playable && open ? <Btn kind="primary" className="px-3 py-1 text-xs" onClick={() => { if (p.tier !== tier) patch(q => { q.tier = tier; }); play({ kind: 'chapter', chapter: c.id }); }}>Ойнау</Btn> : <span className="text-xs text-muted">{playable ? 'Құлыпта' : 'Жақында'}</span>}</div></Card>); })}</div>
    <div className="mt-4 flex items-center justify-between gap-3 cut-sm border border-white/15 bg-white/5 p-3 text-sm"><span>Сынақ алаңы: жүру, секіру, сырғу және камераны сынап көруге арналған жер.</span><Btn className="px-3 py-1.5 text-sm" onClick={() => play({ kind: 'arena' })}>Сынақ алаңы</Btn></div>
    <div className="mt-2 flex items-center justify-between gap-3 cut-sm border border-white/15 bg-white/5 p-3 text-sm"><span>Қаланы аралау: тапсырмасыз еркін серуен — нақты уақыттағы күн мен түн, ауа райы, көшедегі тіршілік.</span><Btn className="px-3 py-1.5 text-sm" onClick={() => play({ kind: 'city' })}>Қаланы аралау</Btn></div>
    <div className="mt-2 flex items-center justify-between gap-3 cut-sm border border-pink/40 bg-pink/10 p-3 text-sm"><span>Маскты тап: сыныппен бір серверде — тапсырма орында, із жина, Кеңесте дәлелмен Маскты тап (4–12 ойыншы).</span><Btn className="px-3 py-1.5 text-sm" onClick={() => play({ kind: 'mask' })}>Маскты тап</Btn></div>
  </Modal>;
}

// ---------- «Полигон» training ground (M7) ----------
const RANGE_ART: Record<string, string> = { drones: 'wpn-smg', robots: 'wpn-rifle', worms: 'wpn-scatter', queen: 'wpn-rail', clone: 'item-scanner', echo: 'wpn-emp_launcher' };
/** the training target as a 3D model (the enemy itself) */
const RANGE_MODEL: Record<string, string> = { drones: 'drone', robots: 'robot-police', worms: 'drone', queen: 'drone', clone: 'scifi-male', echo: 'mech' };
const RANGE_EMOJI: Record<string, string> = { drones: '🛸', robots: '🤖', worms: '🪱', queen: '👑', clone: '👥', echo: '🔊' };
function RangePanel() {
  const { profile: p, play } = useGame(); const [sel, setSel] = useState(RANGE_SETS[0].id), [view, setView] = useState<'enemy' | 'weapon'>('enemy');
  const r = RANGE_SETS.find(x => x.id === sel)!, model = view === 'enemy' ? RANGE_MODEL[r.id] ?? 'drone' : RANGE_ART[r.id] ?? 'wpn-pistol';
  return <Modal title="Полигон" subtitle="Кез келген жауды немесе MASK көмекшісін таңдап, қаруыңды сына. Марапат жоқ — тек жаттығу.">
    <Banner title="Полигон" sub="Жауды 3D-де зерттеп ал, оған қай қару жақсы екенін көр — сосын сынап көр." emojis={['🎯', '🔫', '🛸', '🤖', '💥', '🛡️']} from="#dc2626" to="#7c3aed" />
    {p.tier < 3 ? <div className="cut-sm flex items-center gap-2 border border-gold/50 bg-gold/10 p-4 text-gold"><Lock size={18} />Полигон тек «Кибер-операция» (15+) деңгейінде ашылады.</div>
      : <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:content-start">{RANGE_SETS.map(x => <button key={x.id} className={`btn cut pe justify-start gap-3 px-3 py-2.5 text-left ${sel === x.id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); setSel(x.id); }}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/30"><Emoji e={RANGE_EMOJI[x.id] ?? '🎯'} size={28} /></span><span className="min-w-0"><span className="block font-extrabold">{x.name}</span><span className="block truncate text-xs opacity-80">{x.desc}</span></span></button>)}</div>
        <Card><div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
          <div className="cut relative h-[320px] overflow-hidden border border-pink/40 bg-[radial-gradient(circle_at_50%_60%,#3a1530,#060818)] sm:h-[380px]">
            <ModelViewer key={model} model={model} lift={view === 'weapon' ? 0.2 : 0} />
            <div className="absolute left-2 top-2 flex gap-1.5"><button className={`btn cut-sm pe px-3 py-1 text-xs ${view === 'enemy' ? 'btn-primary' : ''}`} onClick={() => setView('enemy')}>👾 Жау</button>
              <button className={`btn cut-sm pe px-3 py-1 text-xs ${view === 'weapon' ? 'btn-primary' : ''}`} onClick={() => setView('weapon')}>🔫 Ұсынылған қару</button></div>
            <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-xs text-muted">Сүйреп 360° айналдыр · дөңгелекпен жақында</div></div>
          <div className="flex min-w-0 flex-col gap-2">
            <h3 className="m-0 text-2xl font-black"><Emoji e={RANGE_EMOJI[r.id] ?? '🎯'} size={30} className="mr-2 align-[-4px]" />{r.name}</h3>
            <p className="m-0 text-white/85">{r.desc}</p>
            <div className="cut-sm border border-gold/40 bg-gold/10 p-3 text-sm"><Tag color="#fbbf24">Кеңес</Tag><div className="mt-1">{r.tip}</div></div>
            <div className="flex items-center gap-3"><div className="grid h-14 w-16 place-items-center bg-pink/10"><Art art={RANGE_ART[r.id] ?? 'wpn-pistol'} size={28} /></div><span className="text-sm text-muted">Осы жауға ыңғайлы қару</span></div>
            <Btn kind="primary" className="mt-auto py-3 text-lg" onClick={() => { sfx('click'); play({ kind: 'range', set: r.id }); }}>▶ Бастау</Btn>
          </div></div></Card></div>}
  </Modal>;
}

export const PANELS: Record<Exclude<Panel, null>, () => ReactNode> = {
  shop: Shop, wheel: Wheel, pass: Pass, missions: Missions, events: Events, codex: Codex, inventory: Inventory, arsenal: Arsenal, heroes: Heroes,
  companions: Companions, wardrobe: Wardrobe, lab: Lab, profile: ProfilePanel, settings: SettingsPanel, friends: Social, mail: MailPanel, chapters: Chapters, range: RangePanel,
  teacher: TeacherPanel, gallery: GalleryPanel,
};
// keep the currency table referenced for tree-shaking clarity
export type { CurrencyId }; void CUR;

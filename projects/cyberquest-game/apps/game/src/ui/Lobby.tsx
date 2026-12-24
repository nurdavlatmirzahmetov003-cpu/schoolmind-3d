// Lobby chrome around the 3D stage: profile and wallet, service menu, friends, bottom bar, mode + START, emote wheel.
import { startAutopilot } from '../app/autopilot';
import { embedded } from '../app/embed';
import { exitToHost } from '../app/embedBridge';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShoppingCart, Dices, BadgeCheck, ClipboardList, CalendarDays, BookOpenText, Backpack, Crosshair, UserCog, Cat, Shirt, FlaskConical,
  Mail, Users, Settings as Cog, LogOut, Globe, Bot, Sparkles, Play, ChevronRight, Map as MapIcon, Flame, Target, GraduationCap,
  Box,
} from 'lucide-react';
import { activeEvents } from '../app/events';
import { localPoints } from './meta';
import { useGame, type Panel } from '../app/store';
import { content, levelXp, LAST_PLAYABLE } from '../app/content';
import { Btn, Icon, Wallet, Tag, FullscreenButton } from './kit';
import { sfx } from '../app/audio';

const LEFT: [Panel, string, typeof ShoppingCart, string][] = [
  ['shop', 'Дүкен', ShoppingCart, '#fbbf24'], ['wheel', 'Джекпот', Dices, '#f472b6'], ['pass', 'Кибер-пас', BadgeCheck, '#c084fc'],
  ['missions', 'Миссиялар', ClipboardList, '#6ee7ff'], ['events', 'Оқиғалар', CalendarDays, '#fb923c'], ['codex', 'Кибер-кітап', BookOpenText, '#5eead4'],
  ['range', 'Полигон', Target, '#f43f5e'], ['gallery', '3D галерея', Box, '#a78bfa'],
];
const BOTTOM: [Panel, string, typeof Backpack][] = [
  ['inventory', 'Рюкзак', Backpack], ['arsenal', 'Арсенал', Crosshair], ['heroes', 'Кейіпкер', UserCog], ['companions', 'Көмекші', Cat], ['wardrobe', 'Гардероб', Shirt], ['lab', 'Зертхана', FlaskConical],
];

export function Lobby() {
  const { profile: p, user, open, play, logout, emoteWheelOpen, setEmoteWheel, patch } = useGame();
  const hero = content.heroes.find(h => h.id === p.hero)!, comp = content.companions.find(c => c.id === p.companion)!, tier = content.tiers[p.tier - 1];
  // СТАРТ continues the story: the newest unlocked chapter of the chosen tier (chapters 1–9 are playable)
  const chapter = content.chapters[Math.min(LAST_PLAYABLE, p.chapters[p.tier]?.unlocked ?? 1) - 1];
  const stars = p.chapters[p.tier]?.stars?.[chapter.id] ?? 0;
  const missions = content.missions.daily, done = missions.filter(m => (p.missions.progress['d:' + m.stat] || 0) >= m.goal && !p.missions.claimed.includes(m.id)).length;
  const unreadMail = content.mail.filter(m => !p.mailRead.includes(m.id)).length;
  const live = activeEvents()[0];

  return (
    <div className="absolute inset-0">
      {/* top-left: profile + wallet */}
      <motion.div className="absolute left-3 top-3 flex flex-wrap items-center gap-2" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
        <button className="glass focusable pe flex items-center gap-3 !rounded-full py-1.5 pl-1.5 pr-5 text-left" onClick={() => { sfx('open'); open('profile'); }} aria-label="Профиль">
          <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-full border-2 border-white/40 bg-[linear-gradient(135deg,#f9a8d4,#a78bfa)] text-xl font-black shadow-[0_4px_14px_#a855f766]"><img src={`thumbs/${hero.id}.webp`} alt="" className="h-full w-full object-cover object-top" onError={e => { e.currentTarget.style.display = 'none'; }} /></div>
          <div><div className="flex items-center gap-2 font-bold leading-tight">{p.nickname}{user?.mode !== 'account' && <Tag color={user?.mode === 'demo' ? '#fbbf24' : '#9fb0e0'}>{user?.mode === 'demo' ? 'Демо' : 'Қонақ'}</Tag>}</div>
            <div className="flex items-center gap-2 text-xs text-muted"><span className="font-bold text-cyan">Lv.{p.level}</span>
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/15"><div className="grad-bg h-full rounded-full" style={{ width: `${Math.min(100, p.xp / levelXp(p.level) * 100)}%` }} /></div></div></div>
        </button>
        <Wallet />
      </motion.div>

      {/* top-right: mail, friends, settings, exit */}
      <motion.div className="absolute right-3 top-3 flex items-center gap-2" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>
        {user?.role === 'teacher' && <button className="btn-gold cut-sm pe flex h-11 items-center gap-2 px-3 text-sm font-bold" onClick={() => { sfx('open'); open('teacher'); }}><GraduationCap size={18} />Сынып</button>}
        {([['mail', Mail, 'Хаттар', unreadMail], ['friends', Users, 'Рейтинг пен достар', 0], ['settings', Cog, 'Баптаулар', 0]] as const).map(([id, Ic, label, badge]) => (
          <button key={id} className="btn cut-sm pe relative h-11 w-11" onClick={() => { sfx('open'); open(id); }} aria-label={label} title={label}><Ic size={20} />
            {badge > 0 && <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-pink text-xs font-bold text-white">{badge}</span>}</button>))}
        <FullscreenButton />
        {embedded && <button className="btn cut-sm pe h-11 w-11" onClick={() => { sfx('close'); exitToHost(); }} aria-label="Сайтқа оралу" title="Сайтқа оралу"><Globe size={20} /></button>}
        <button className="btn cut-sm pe h-11 w-11" onClick={() => { sfx('close'); void logout(); }} aria-label="Шығу" title="Шығу"><LogOut size={20} /></button>
      </motion.div>

      {/* left: services */}
      {/* on short screens (phones in landscape) the menu becomes a compact two-column grid and the banner is hidden */}
      <motion.nav className="absolute left-3 top-[5.4rem] flex w-52 flex-col gap-1.5 [@media(max-height:520px)]:top-[5.1rem] [@media(max-height:520px)]:grid [@media(max-height:520px)]:w-[17rem] [@media(max-height:520px)]:grid-cols-2" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 }} aria-label="Қызметтер">
        <button className="cut pe focusable shine glow relative mb-1.5 overflow-hidden border border-white/25 p-3 text-left shadow-[0_10px_26px_#db277744] [@media(max-height:520px)]:hidden" style={{ background: 'linear-gradient(120deg,#7c3aed,#db2777 70%,#f59e0b)' }} onClick={() => { sfx('open'); open('events'); }}>
          <Tag color="#fbbf24">{live ? 'Қазір' : 'Оқиғалар'}</Tag><div className="mt-1 text-sm font-extrabold leading-tight">{live?.name ?? 'Қала оқиғалары'}</div><div className="line-clamp-1 text-xs text-white/70" title={live?.desc}>{live ? live.desc : 'Кестені қара'}</div></button>
        <div className="glass lb-rail [@media(max-height:520px)]:col-span-2 [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-2">
        {LEFT.map(([id, label, Ic, color]) => (
          <button key={id} className="lb-item pe focusable" onClick={() => { sfx('open'); open(id); }}>
            <span className="lb-ico" style={{ background: `linear-gradient(140deg, ${color}, ${color}99)` }}><Ic size={17} className="text-[#1b0b3a]" strokeWidth={2.4} /></span>{label}{id === 'missions' && done > 0 && <span className="ml-auto grid h-5 w-5 place-items-center rounded-full bg-pink text-xs">{done}</span>}</button>))}
        </div>
      </motion.nav>

      {/* right: friends + daily mission card */}
      <motion.aside className="absolute right-3 top-[5.4rem] flex w-64 flex-col gap-2 max-lg:hidden" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
        <div className="glass p-4">
          <div className="lb-k mb-3 flex items-center gap-2"><Sparkles size={14} className="text-gold" />Бүгін</div>
          <button className="pe focusable mb-3 flex w-full items-start gap-3 rounded-xl bg-white/5 p-2.5 text-left hover:bg-white/10" onClick={() => open('missions')}>
            <span className="lb-ico" style={{ background: 'linear-gradient(140deg,#6ee7ff,#38bdf8)' }}><ClipboardList size={17} className="text-[#0b1b3a]" strokeWidth={2.4} /></span>
            <span className="min-w-0 flex-1"><span className="block text-[.7rem] font-bold text-muted">Күнделікті тапсырма</span><span className="block text-sm font-bold leading-snug">{missions.find(m => !p.missions.claimed.includes(m.id))?.name ?? 'Бүгінгі тапсырмалар орындалды!'}</span></span>
            <ChevronRight size={16} className="mt-2 text-gold" /></button>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/5 p-2.5"><div className="flex items-center gap-1 text-[.7rem] font-bold text-muted"><Flame size={13} className="text-orange-400" />Кіру сериясы</div>
              <div className="flex items-end gap-1"><span className="text-2xl font-black text-gold">{p.loginStreak.count}</span><span className="pb-1 text-xs text-muted">күн</span></div></div>
            <button className="pe focusable rounded-xl bg-white/5 p-2.5 text-left hover:bg-white/10" onClick={() => open('friends')} title={user?.mode === 'account' ? 'Қала рейтингі мен достарың' : 'Рейтинг аккаунтпен ашылады'}><div className="flex items-center gap-1 text-[.7rem] font-bold text-muted"><Users size={13} className="text-violet" />Рейтинг</div>
              <div className="flex items-end gap-1"><span className="text-2xl font-black text-gold">{localPoints()}</span><span className="pb-1 text-xs text-muted">ұпай</span></div></button>
          </div>
        </div>
      </motion.aside>

      {/* center: name plates */}
      <div className="pointer-events-none absolute bottom-[13%] left-1/2 flex -translate-x-1/2 flex-col items-center text-center [@media(max-height:520px)]:bottom-[19%]">
        <div className="lb-plate"><div className="grad-text text-2xl font-black tracking-[.22em]">{hero.name}</div>
        <div className="text-sm font-semibold text-[#e9d5ff]">{hero.role} · {comp.name}</div></div>
        <div className="mt-1.5 text-xs text-white/60 drop-shadow-[0_1px_4px_#000]">Кейіпкерді бас — эмоция · сүйреп бұр</div>
      </div>

      {/* bottom bar */}
      <motion.nav className="glass lb-dock absolute bottom-3 left-3" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} aria-label="Бөлімдер">
        {BOTTOM.map(([id, label, Ic]) => (
          <button key={id} className="pe focusable [@media(max-width:900px)]:!min-w-[56px]" onClick={() => { sfx('open'); open(id); }}><Ic size={21} className="text-[#f9a8d4]" />{label}</button>))}
      </motion.nav>

      {/* bottom-right: mode + START */}
      <motion.div className="absolute bottom-3 right-3 flex w-72 flex-col gap-2 max-sm:w-56" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }}>
        {/* demo (A11 / A12): the hero plays by itself — for presenting the project; or jump straight to the finale */}
        {user?.mode === 'demo' && <div className="grid grid-cols-2 gap-1.5">
          <button className="btn cut-sm pe flex-col gap-0.5 px-2 py-2 text-xs" onClick={() => { sfx('reward'); patch(q => { q.stats.filmSeen = 0; }); play({ kind: 'chapter', chapter: 1 }); startAutopilot(true); }} title="Кейіпкер тапсырмаларды өзі орындайды (Esc — тоқтату)"><Bot size={20} className="text-cyan" />Автопилот</button>
          <button className="btn cut-sm pe flex-col gap-0.5 px-2 py-2 text-xs" onClick={() => { sfx('reward'); patch(q => { q.tier = 3; }); play({ kind: 'chapter', chapter: 10, phase: 'end' }); startAutopilot(false); }} title="MASK ұсталады, мұнара құлайды, салют, финал фильмі"><Sparkles size={20} className="text-gold" />Финалды көру</button>
        </div>}
        {/* v55: the class social-deduction round on the shared server */}
        <button className="glass pe focusable flex items-center gap-3 border border-pink/50 p-3 text-left hover:brightness-110" onClick={() => { sfx('open'); play({ kind: 'mask' }); }}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink/20 text-xl font-black text-pink">?</span>
          <span className="min-w-0"><b className="block text-sm">Маскты тап</b><span className="block text-xs text-muted">Сыныппен бірге · арамызда кім Маск?</span></span></button>
        <button className="glass pe focusable p-3.5 text-left hover:brightness-110" onClick={() => { sfx('open'); open('chapters'); }}>
          <div className="flex items-center justify-between"><Tag color="#c084fc">{tier.name}</Tag><span className="flex items-center gap-1 text-xs text-muted"><MapIcon size={13} />Бөлімдер</span></div>
          <div className="mt-1.5 text-sm font-bold">{chapter.id}-бөлім · {chapter.title}</div>
          <div className="flex items-center gap-2 text-xs text-muted"><span className="text-cyan">{chapter.topic}</span><span className="ml-auto text-gold">{'★'.repeat(stars)}<span className="text-white/25">{'★'.repeat(3 - stars)}</span></span></div>
        </button>
        <button className="btn-primary start-btn pe focusable flex items-center justify-center gap-3 !rounded-full py-4 text-3xl font-black tracking-[.2em] [@media(max-height:520px)]:py-2.5 [@media(max-height:520px)]:text-2xl" onClick={() => { sfx('reward'); play({ kind: 'chapter', chapter: 1 }); }}>
          <Play size={30} fill="currentColor" />СТАРТ</button>
      </motion.div>

      {/* emote wheel */}
      <AnimatePresence>{emoteWheelOpen && <EmoteWheel onClose={() => setEmoteWheel(false)} />}</AnimatePresence>
    </div>
  );
}

function EmoteWheel({ onClose }: { onClose: () => void }) {
  const { profile: p, playEmote, open } = useGame();
  const R = 150;
  return (
    <motion.div className="pe absolute inset-0 bg-[#04061a66]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-label="Эмоциялар">
      <motion.div className="absolute left-1/2 top-[46%] h-0 w-0" initial={{ scale: 0.4, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
        <div className="absolute -left-[190px] -top-[190px] h-[380px] w-[380px] rounded-full border border-cyan/40 bg-[#0a103040]" />
        <div className="absolute -left-[62px] -top-[62px] h-[124px] w-[124px] rounded-full border border-violet/50" />
        {p.emoteWheel.map((id, i) => {
          const a = i / 8 * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * R, y = Math.sin(a) * R, e = id ? content.emotes.find(k => k.id === id) : null;
          return (
            <button key={i} className={`btn pe absolute grid h-[84px] w-[84px] place-items-center rounded-full text-xs ${e ? 'border-cyan/70' : 'border-dashed border-white/30 text-muted'}`}
              style={{ left: x - 42, top: y - 42 }} onClick={ev => { ev.stopPropagation(); if (e) playEmote(e.id); else open('wardrobe'); }} aria-label={e ? e.name : 'Бос орын: эмоция қосу'}>
              {e ? <span className="flex flex-col items-center gap-0.5"><Icon name={e.icon} size={26} className="text-cyan" />{e.name}</span> : <span className="text-2xl">+</span>}
            </button>);
        })}
        <Btn className="absolute -left-[50px] -top-[18px] w-[100px] text-xs" onClick={() => open('wardrobe')}>Өзгерту</Btn>
      </motion.div>
    </motion.div>
  );
}

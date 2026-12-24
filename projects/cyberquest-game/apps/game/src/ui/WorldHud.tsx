// v55 · HUD of the shared world: the class and who is online, preset phrases (Y), the city race (start, countdown,
// next checkpoint, live order, finish). Hidden during films and when the player plays alone.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Users, MessageCircle, Flag } from 'lucide-react';
import { useWorld } from '../net/worldStore';
import { world, shortName } from '../net/world';
import { useStory } from '../story/storyStore';
import { useGame } from '../app/store';

const HERO_COLOR: Record<string, string> = { kai: '#60a5fa', aiko: '#f472b6', ren: '#a78bfa', yuna: '#fbbf24', mask: '#f43f5e' };
const dot = (hero: string) => <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HERO_COLOR[hero] ?? '#7fe6ff', boxShadow: `0 0 8px ${HERO_COLOR[hero] ?? '#7fe6ff'}` }} />;

export function WorldHud() {
  const w = useWorld(), film = useStory(s => !!s.film || !!s.loading), [open, setOpen] = useState(false), [now, setNow] = useState(performance.now());
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(performance.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => { world.sayOwn = text => { setMine(text); setTimeout(() => setMine(m => m === text ? null : m), 3000); }; return () => { world.sayOwn = undefined; }; }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (useWorld.getState().status !== 'on' || useGame.getState().panel) return;
      if (e.code === 'KeyY' && !e.repeat) { setOpen(o => !o); e.preventDefault(); return; }
      if (open && /^Digit[0-9]$/.test(e.code)) { const i = (Number(e.code.slice(5)) + 9) % 10; if (useWorld.getState().phrases[i]) { world.say(i); setOpen(false); } e.preventDefault(); e.stopPropagation(); }
      if (open && e.code === 'Escape') { setOpen(false); e.stopPropagation(); }
    };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [open]);
  if (w.status === 'off' || film) return null;
  if (w.status !== 'on') {
    const text = w.status === 'connecting' ? 'Сынып серверіне қосылуда…' : w.status === 'solo' ? w.note || 'Жалғыз ойын' : w.status === 'offline' ? 'Сынып сервері: кіру керек (сайтқа аккаунтпен кір)' : w.note || 'Сервер қатесі';
    return <div className="glass cut-sm pointer-events-none absolute right-[88px] top-16 max-w-xs px-3 py-1.5 text-xs text-muted"><Users size={12} className="mr-1 inline" />{text}</div>;
  }
  const host = !!w.you?.host, teacherOnline = w.peers.some(p => p.host), canStart = world.canRace && !w.race && (host || !teacherOnline);
  const race = w.race, startIn = race ? Math.ceil((race.startsAt - now) / 1000) : 0, left = race ? Math.max(0, Math.ceil((race.endsAt - now) / 1000)) : 0;
  return <>
    <div className="absolute right-[88px] top-16 flex w-64 flex-col gap-2">
      <div className="glass cut-sm px-3 py-2 text-sm">
        <div className="flex items-center gap-2 font-bold"><Users size={15} className="text-cyan" />{w.room} · онлайн {w.peers.length + 1}</div>
        <ul className="mt-1.5 flex flex-col gap-1 text-xs">
          <li className="flex items-center gap-2 text-gold">{dot(useGame.getState().profile.hero)}Сен{host && ' · мұғалім'}</li>
          {w.peers.slice(0, 7).map(p => <li key={p.id} className="flex items-center gap-2">{dot(p.hero)}<span className="truncate">{shortName(p.name)}</span>{p.host && <b className="text-[10px] text-gold">МҰҒАЛІМ</b>}</li>)}
          {w.peers.length > 7 && <li className="text-muted">тағы {w.peers.length - 7}…</li>}
          {!w.peers.length && <li className="text-muted">Сыныптастар әлі кірмеді — олар кірсе, осы қалада көрінеді.</li>}
        </ul>
        <div className="mt-2 flex gap-1.5">
          <button className="btn cut-sm pe h-8 flex-1 px-2 text-xs" onClick={() => setOpen(o => !o)}><MessageCircle size={13} />Сөз · Y</button>
          {canStart && <button className="btn cut-sm pe h-8 flex-1 border-gold/60 px-2 text-xs text-gold" onClick={() => world.startRace(4)}><Flag size={13} />Жарыс</button>}
          {race && host && <button className="btn cut-sm pe h-8 px-2 text-xs" onClick={() => world.stopRace()}>Тоқтату</button>}
        </div>
      </div>
      {race && <div className="glass cut-sm px-3 py-2 text-sm">
        <div className="flex items-center justify-between font-bold"><span className="text-gold"><Flag size={14} className="mr-1 inline" />Қала жарысы</span><span className="font-mono">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
        <div className="mt-1 text-xs text-muted">{race.finished ? `Мәре! ${race.finished}-орын` : `Бекет ${Math.min(race.next + 1, race.cps.length)}/${race.cps.length} — алтын сақинаға жүгір`}</div>
        <ol className="mt-1.5 flex flex-col gap-0.5 text-xs">{(() => { const mineAt = w.raceRows.findIndex(r => r.id === w.you?.id); const top = w.raceRows.slice(0, 6); return mineAt >= 6 ? [...top.slice(0, 5), w.raceRows[mineAt]] : top; })().map((r) => <li key={r.id} className={`flex items-center gap-2 ${r.id === w.you?.id ? 'text-gold' : ''}`}><b className="w-4">{r.place || w.raceRows.indexOf(r) + 1}</b>{dot(r.hero)}<span className="flex-1 truncate">{r.id === w.you?.id ? 'Сен' : shortName(r.name)}</span><span className="font-mono">{r.place ? <Flag size={12} className="inline text-gold" /> : `${r.cp}/${w.raceTotal}`}</span></li>)}</ol>
        {w.raceNote && <div className="mt-1 text-xs text-cyan">{w.raceNote}</div>}
      </div>}
    </div>
    <AnimatePresence>{race && startIn > 0 && <motion.div key={startIn} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 text-8xl font-black text-gold drop-shadow-[0_0_24px_rgba(255,201,79,.8)]">{startIn}</motion.div>}</AnimatePresence>
    <AnimatePresence>{open && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass cut pe absolute bottom-20 left-1/2 z-40 grid w-[min(560px,92vw)] -translate-x-1/2 grid-cols-2 gap-1.5 p-3">
      <div className="col-span-2 mb-1 text-center text-sm font-bold">Сыныптастарға айт <span className="text-muted">(1–0 немесе бас)</span></div>
      {w.phrases.map((p, i) => <button key={i} className="btn cut-sm h-9 justify-start px-3 text-sm" onClick={() => { world.say(i); setOpen(false); }}><b className="mr-2 text-gold">{(i + 1) % 10}</b>{p}</button>)}
    </motion.div>}</AnimatePresence>
    <AnimatePresence>{mine && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute bottom-36 left-1/2 -translate-x-1/2 rounded-2xl bg-white px-5 py-2 text-lg font-bold text-[#1b0d3c] shadow-xl">{mine}</motion.div>}</AnimatePresence>
  </>;
}

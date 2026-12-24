// v55 · «Маскты тап» screens: lobby (hero, ready, start), the secret role card, the defence bar and timer, station
// questions and phishing messages, the evidence notebook (N), MASK's sabotage panel, the Council (preset phrases,
// evidence cards, the vote with an attached trace), the verdict with PIXEL's lesson, and the ending with MVPs and XP.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Shield, Clock, NotebookPen, Users, Zap, RadioTower, Smartphone, Lightbulb, Gavel, Check, X, Crown, Award, Search } from 'lucide-react';
import { useMask, DEVICES, MASK_MAP, STATION, mmss, type Trace, type MaskPlayer } from '../net/maskStore';
import { useMaskNear, maskMode } from '../net/mask';
import { world, shortName } from '../net/world';
import { useWorld } from '../net/worldStore';
import { useGame } from '../app/store';
import { sfx } from '../app/audio';

const HERO_PICK: [string, string, string][] = [['kai', 'KAI', '#60a5fa'], ['aiko', 'AIKO', '#f472b6'], ['ren', 'REN', '#a78bfa'], ['yuna', 'YUNA', '#fbbf24']];
const heroColor = (h: string) => HERO_PICK.find(x => x[0] === h)?.[2] ?? (h === 'mask' ? '#f43f5e' : '#7fe6ff');
const KIND: Record<string, [string, typeof RadioTower]> = { tower: ['Мұнара бұзылды', RadioTower], phish: ['Фишинг хабарлама', Smartphone], lights: ['Жарық сөндірілді', Lightbulb] };
const Dev = ({ i }: { i: number | null | undefined }) => i == null ? null : <span className="inline-flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: DEVICES[i].hex, boxShadow: `0 0 6px ${DEVICES[i].hex}` }} />{DEVICES[i].name}</span>;

function useNow(ms = 250) { const [n, setN] = useState(performance.now()); useEffect(() => { const t = setInterval(() => setN(performance.now()), ms); return () => clearInterval(t); }, [ms]); return n; }
const meId = () => useWorld.getState().you?.id;

export function MaskHud() {
  const M = useMask(), W = useWorld(), now = useNow(), go = useGame(s => s.go);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const s = useMask.getState(); if (useGame.getState().panel) return;
      if (e.code === 'KeyN' && s.role) { s.set({ notebookOpen: !s.notebookOpen }); e.preventDefault(); }
      else if (e.code === 'KeyR' && s.phase === 'play') { maskMode?.report(); }
      else if (e.code === 'Escape') { if (s.notebookOpen) s.set({ notebookOpen: false }); else if (s.question?.kind === 'task') s.set({ question: null }); }
      else if (s.question && /^Digit[1-3]$/.test(e.code)) { answer(Number(e.code.slice(5)) - 1); e.preventDefault(); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  if (W.status !== 'on') return <div className="absolute inset-0 grid place-items-center"><div className="glass cut max-w-md p-6 text-center">
    <Users className="mx-auto mb-2 text-cyan" /><b className="text-lg">Маскты тап</b>
    <p className="text-sm text-muted">{W.status === 'off' ? 'Қала жүктелуде…' : W.status === 'connecting' ? 'Сынып серверіне қосылуда…' : W.status === 'solo' ? 'Бұл режимді сыныппен ойнайды: алдымен сайтта мұғалімнің сынып кодымен сыныпқа қосыл.' : W.status === 'offline' ? 'Сайтқа өз аккаунтыңмен кір — сонда сыныптастарыңмен ойнайсың.' : W.note || 'Сервер қатесі.'}</p>
    <button className="btn cut-sm pe mt-2 px-4 py-2" onClick={() => go('lobby')}><ArrowLeft size={16} />Лоббиге</button></div></div>;
  const left = M.phase === 'play' ? M.left - (now - M.syncedAt) : M.left, phaseLeft = M.phaseLeft - (now - M.syncedAt);
  const frozen = M.frozenUntil > now;
  return <div className="absolute inset-0">
    <div className="absolute left-3 top-3 flex items-start gap-2">
      <button className="btn cut-sm pe h-10 px-3 text-sm" onClick={() => go('lobby')}><ArrowLeft size={16} />Шығу</button>
      {M.phase !== 'lobby' && <RoleChip />}
    </div>
    {M.phase !== 'lobby' && M.phase !== 'end' && <TopBar left={left} />}
    {M.phase === 'play' && <Roster />}
    {M.phase === 'play' && M.role === 'mask' && <Sabotage now={now} />}
    {M.phase === 'play' && <div className="glass cut-sm pointer-events-none absolute bottom-3 left-3 px-3 py-1.5 text-xs text-muted">E — бекет / із · N — дәлел дәптері ({M.notebook.length}) · R — бұзылған мұнараны хабарлау · WASD — жүру</div>}
    <AnimatePresence>{M.prompt && !M.question && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass cut-sm pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 px-5 py-2 text-base font-bold text-cyan">{M.prompt}</motion.div>}</AnimatePresence>
    <AnimatePresence>{M.feedback && now - M.feedback.at < 4500 && <motion.div key={M.feedback.at} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`glass cut-sm pointer-events-none absolute left-1/2 top-24 max-w-xl -translate-x-1/2 px-5 py-2 text-center text-sm font-bold ${M.feedback.ok ? 'text-green-300' : 'text-pink'}`}>{M.feedback.text}</motion.div>}</AnimatePresence>
    {frozen && <div className="pointer-events-none absolute inset-0 grid place-items-center" style={{ boxShadow: 'inset 0 0 180px 40px rgba(255,30,80,.55)' }}><div className="glass cut px-6 py-3 text-center"><b className="text-2xl text-pink">Құрылғың бұзылды!</b><div className="text-sm">Фишингке алдандың. {Math.ceil((M.frozenUntil - now) / 1000)} с күт — сосын абай бол.</div></div></div>}
    {M.question && <QuestionBox />}
    {M.notebookOpen && <Notebook />}
    {M.phase === 'lobby' && <Lobby />}
    {(M.phase === 'council' || M.phase === 'vote' || M.phase === 'result') && <Council phaseLeft={phaseLeft} />}
    {M.phase === 'end' && M.end && <Ending />}
    <AnimatePresence>{M.role && M.phase === 'play' && now - M.roleCardAt < 8000 && <RoleCard />}</AnimatePresence>
  </div>;
}

function answer(a: number) { const q = useMask.getState().question; if (!q || a < 0 || a >= q.options.length) return; sfx('click'); world.send({ t: 'mAns', a }); }

function RoleChip() {
  const M = useMask(), mask = M.role === 'mask';
  return <div className={`glass cut-sm px-3 py-1.5 text-sm ${mask ? 'border border-pink/70' : ''}`}>
    <div className="font-black" style={{ color: mask ? '#ff4d6d' : '#7fe6ff' }}>{M.role ? (mask ? 'Сен — МАСК' : 'Сен — киберқорғаушы') : 'Бақылаушы'}</div>
    {mask && M.allies.length > 0 && <div className="text-xs text-muted">Серігің: {M.allies.map(a => shortName(a.name)).join(', ')}</div>}
    {M.role && <div className="text-xs text-muted">Құрылғың: <Dev i={M.players.find(p => p.id === meId())?.dev} /> · IP {M.players.find(p => p.id === meId())?.ip}</div>}
  </div>;
}

function TopBar({ left }: { left: number }) {
  const M = useMask(), d = Math.max(0, Math.min(100, M.defence));
  return <div className="absolute left-1/2 top-3 w-[min(560px,60vw)] -translate-x-1/2">
    <div className="glass cut-sm px-3 py-2">
      <div className="flex items-center gap-3 text-sm font-bold">
        <Shield size={16} className="text-cyan" /><span>Қала қорғанысы</span><span className="font-mono text-cyan">{Math.round(d)}%</span>
        <span className="ml-auto flex items-center gap-2">{M.towers.map((h, i) => <span key={i} title={STATION[i ? 't2' : 't1'].name} className={`flex items-center gap-0.5 text-xs ${h ? 'animate-pulse text-pink' : 'text-cyan'}`}><RadioTower size={14} />{i + 1}</span>)}
          {M.lights && <span className="flex items-center gap-0.5 text-xs text-gold animate-pulse"><Lightbulb size={14} />жарық жоқ</span>}
          <Clock size={14} className="text-gold" /><span className="font-mono text-gold">{mmss(left)}</span></span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${d}%`, background: d < 25 ? 'linear-gradient(90deg,#ff2d55,#ff7a45)' : 'linear-gradient(90deg,#22d3ee,#a78bfa,#4ade80)' }} /></div>
    </div>
  </div>;
}

function Roster() {
  const M = useMask(), me = meId();
  return <div className="glass cut-sm absolute right-3 top-3 w-60 px-3 py-2 text-xs">
    <div className="mb-1 flex items-center gap-1.5 text-sm font-bold"><Users size={14} className="text-cyan" />Ойыншылар</div>
    {M.players.filter(p => p.inRound).map(p => <div key={p.id} className={`flex items-center gap-1.5 py-0.5 ${p.on ? '' : 'opacity-45'}`}>
      <i className="inline-block h-2 w-2 rounded-full" style={{ background: heroColor(p.hero) }} />
      <span className={`flex-1 truncate ${p.id === me ? 'text-gold' : ''}`}>{p.id === me ? 'Сен' : shortName(p.name)}</span>
      {p.caught ? <b className="text-pink">МАСК</b> : p.cleared ? <span className="text-green-300">кінәсіз</span> : p.frozen ? <span className="text-pink">бұзылды</span> : <Dev i={p.dev} />}
      <span className="w-9 text-right font-mono text-muted">{p.ip?.slice(-3)}</span>
    </div>)}
    <div className="mt-1 text-[10px] text-muted">Түсі мен IP соңы — дәлелді салыстыру үшін.</div>
  </div>;
}

function Sabotage({ now }: { now: number }) {
  const M = useMask(), near = useMaskNear(), [pick, setPick] = useState(false);
  const cd = (k: 'tower' | 'phish' | 'lights') => Math.max(0, (M.sab?.[k] ?? 0) - (now - M.sabSyncedAt));
  const Btn = ({ k, label, Icon, ok, onClick }: { k: 'tower' | 'phish' | 'lights'; label: string; Icon: typeof Zap; ok: boolean; onClick: () => void }) => {
    const c = cd(k); return <button disabled={!ok || c > 0} onClick={onClick} className="btn cut-sm pe flex h-9 w-full items-center justify-start gap-2 px-3 text-xs disabled:opacity-40"><Icon size={14} className="text-pink" />{label}{c > 0 ? <span className="ml-auto font-mono">{Math.ceil(c / 1000)} с</span> : !ok ? <span className="ml-auto text-[10px] text-muted">жақын кел</span> : null}</button>;
  };
  return <div className="glass cut-sm absolute bottom-12 right-3 w-60 border border-pink/50 p-2">
    <div className="mb-1.5 text-xs font-black text-pink">МАСК · диверсия (құпия)</div>
    <div className="flex flex-col gap-1.5">
      <Btn k="tower" label="Мұнараны бұзу" Icon={RadioTower} ok={!!near.tower && !M.towers[near.tower === 't1' ? 0 : 1]} onClick={() => world.send({ t: 'mSab', kind: 'tower', st: near.tower })} />
      <Btn k="lights" label="Жарықты сөндіру" Icon={Lightbulb} ok={near.power && !M.lights} onClick={() => world.send({ t: 'mSab', kind: 'lights' })} />
      <Btn k="phish" label="Фишинг жіберу" Icon={Smartphone} ok={near.targets.length > 0} onClick={() => setPick(!pick)} />
      {pick && near.targets.map(t => <button key={t.id} className="btn cut-sm pe h-8 px-3 text-xs" onClick={() => { world.send({ t: 'mSab', kind: 'phish', target: t.id }); setPick(false); }}>→ {t.name}</button>)}
    </div>
    <div className="mt-1.5 text-[10px] leading-snug text-muted">Әр диверсия із қалдырады: уақыт, орын, құрылғы түсі не IP, жанында кім болғаны. Тапсырма орындап жүрген болып көрін.</div>
  </div>;
}

function QuestionBox() {
  const q = useMask(s => s.question)!; const phish = q.kind === 'phish';
  return <div className="pe absolute inset-0 grid place-items-center bg-[#04061a88]">
    <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`glass cut pe w-[min(560px,92vw)] p-5 ${phish ? 'border-2 border-pink/70' : ''}`}>
      <div className="mb-2 flex items-center gap-2 text-sm font-bold">{phish ? <><Smartphone size={16} className="text-pink" /><span className="text-pink">Жаңа хабарлама · {q.from}</span></> : <><Shield size={16} className="text-cyan" /><span className="text-cyan">{STATION[q.st ?? '']?.name}</span></>}</div>
      <div className={`mb-4 text-lg font-bold leading-snug ${phish ? 'rounded-xl bg-white/90 p-3 text-[#1b0d3c]' : ''}`}>{q.q}</div>
      {phish && <div className="mb-2 text-sm text-muted">Не істейсің?</div>}
      <div className="flex flex-col gap-2">{q.options.map((o, i) => <button key={i} className="btn cut-sm pe justify-start px-4 py-2.5 text-left text-sm" onClick={() => answer(i)}><b className="mr-2 text-gold">{i + 1}</b>{o}</button>)}</div>
      {!phish && <div className="mt-2 text-right text-xs text-muted">Esc — кейін</div>}
    </motion.div>
  </div>;
}

function TraceCard({ t, action }: { t: Trace; action?: React.ReactNode }) {
  const [title, Icon] = KIND[t.kind] ?? ['Із', Search];
  return <div className="cut-sm border border-[#ff9f1c]/50 bg-[#ff9f1c]/10 p-2.5 text-xs">
    <div className="flex items-center gap-1.5 text-sm font-bold"><Icon size={14} className="text-[#ff9f1c]" />{title}<span className="ml-auto font-mono text-gold">{t.time}</span></div>
    <div className="mt-1 text-muted">Орны: <b className="text-white">{t.place}</b></div>
    <div className="text-muted">{t.clue.dev != null ? <>Құрылғы түсі: <b className="text-white"><Dev i={t.clue.dev} /></b></> : <>IP соңғы цифры: <b className="font-mono text-white">…{t.clue.ipTail}</b></>}</div>
    <div className="text-muted">Жанында болғандар: <b className="text-white">{t.near.length ? t.near.map(shortName).join(', ') : '—'}</b></div>
    {action}
  </div>;
}

function Notebook() {
  const M = useMask(), council = M.phase === 'council' || M.phase === 'vote';
  return <div className="pe absolute inset-0 grid place-items-center bg-[#04061a99]" onClick={() => M.set({ notebookOpen: false })}>
    <div className="glass cut pe max-h-[80vh] w-[min(720px,94vw)] overflow-auto p-5" onClick={e => e.stopPropagation()}>
      <div className="mb-3 flex items-center gap-2 text-lg font-black"><NotebookPen className="text-[#ff9f1c]" />Дәлел дәптері<span className="ml-auto text-sm text-muted">N — жабу</span></div>
      {!M.notebook.length ? <p className="text-sm text-muted">Әлі із жоқ. Мұнара бұзылғанда, жарық сөнгенде не біреу фишингке алданғанда сол жерде қызғылт сары шам жанады — барып E бас.</p>
        : <div className="grid gap-2 sm:grid-cols-2">{M.notebook.map(t => <TraceCard key={t.id} t={t} action={council && <button className="btn cut-sm pe mt-2 h-8 w-full text-xs" onClick={() => { world.send({ t: 'mShow', tr: t.id }); sfx('open'); }}>Барлығына көрсету</button>} />)}</div>}
      <div className="mt-3 text-xs leading-relaxed text-muted">Кеңес: әр із бір белгіні айтады. Екі ізді салыстыр — уақыт, орын, түс, IP және жанында кім болғаны бір адамға сәйкес келсе, сол — басты күдікті. Дәлелсіз айыптама!</div>
    </div>
  </div>;
}

function RoleCard() {
  const M = useMask(), mask = M.role === 'mask';
  return <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 grid place-items-center bg-[#04061a99]">
    <div className={`glass cut w-[min(520px,92vw)] p-6 text-center ${mask ? 'border-2 border-pink' : 'border-2 border-cyan/70'}`}>
      <div className="text-xs uppercase tracking-[.3em] text-muted">Құпия рөлің</div>
      <div className="my-2 text-4xl font-black" style={{ color: mask ? '#ff4d6d' : '#7fe6ff' }}>{mask ? 'МАСК' : 'КИБЕРҚОРҒАУШЫ'}</div>
      <p className="text-sm leading-relaxed">{mask
        ? <>Ешкімге айтпа! Тапсырма орындап жүрген болып көрін. Мұнараны бұз, жарықты сөндір, фишинг жібер — бірақ әр әрекет із қалдырады. Қорғанысты 0-ге түсір немесе уақыт біткенше ұсталма.{M.allies.length ? <><br /><b>Серігің: {M.allies.map(a => shortName(a.name)).join(', ')}</b></> : null}</>
        : <>Бекеттерде кибер-тапсырма орында — қала қорғанысы 100%-ға жетсе, қала жеңеді. Бұзылған мұнараны екеу болып жөнде. Ізді жина, Кеңесте дәлелмен Маскты тап.</>}</p>
    </div>
  </motion.div>;
}

function Lobby() {
  const M = useMask(), W = useWorld(), me = M.players.find(p => p.id === W.you?.id), host = !!W.you?.host, hero = useGame(s => s.profile.hero);
  const ps = M.players.filter(p => !p.host && p.on), hostOn = M.players.some(p => p.host && p.on), allReady = ps.length >= M.min && ps.every(p => p.ready);
  const pickHero = (id: string) => { sfx('click'); useGame.getState().patch(q => { q.hero = id as typeof q.hero; }); void maskMode?.setHero(id); world.send({ t: 'hero', hero: id }); };
  return <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#0b0a2acc,#04061aee)]">
    <div className="glass cut pe w-[min(820px,94vw)] p-6">
      <div className="text-xs uppercase tracking-[.35em] text-pink">Сынып ойыны · {W.room}</div>
      <h2 className="m-0 mt-1 text-4xl font-black">Маскты тап</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">Алматы 2040, түн. Қаланың қорғаныс желісіне біреу іштен кірді — ол арамызда. PIXEL: «Бекеттерде тапсырма орындап, қаланы қорғаңдар. Әр диверсия із қалдырады — ізді жинап, Кеңесте дәлелмен Маскты табыңдар. Дәлелсіз айыптау — кибербуллинг!»</p>
      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <div>
          <div className="mb-2 text-sm font-bold">Кейіпкеріңді таңда</div>
          <div className="grid grid-cols-5 gap-2">{HERO_PICK.map(([id, name, c]) => <button key={id} onClick={() => pickHero(id)} className={`cut-sm border-2 py-3 text-xs font-black ${hero === id ? 'bg-white/15' : 'bg-white/5'}`} style={{ borderColor: hero === id ? c : 'transparent', color: c }}>{name}</button>)}
            <div className="cut-sm grid place-items-center border-2 border-dashed border-pink/50 bg-pink/10 text-2xl font-black text-pink" title="Маск кім екенін сервер құпия таңдайды">?</div></div>
          <p className="mt-2 text-xs text-muted">Маск костюмі ашық таңдалмайды: бүгін біреуіміз Маскпыз. Ол әшкереленгенде ғана кейпі өзгереді.</p>
          {!host && <button className={`btn cut-sm pe mt-3 h-11 w-full text-base font-black ${me?.ready ? 'border-green-400 text-green-300' : 'btn-primary'}`} onClick={() => { sfx('click'); world.send({ t: 'mReady', on: !me?.ready }); }}>{me?.ready ? <><Check size={18} />Дайынмын</> : 'Дайынмын!'}</button>}
          {(host || !hostOn) && <button disabled={host ? ps.length < M.min : !allReady} className="btn-primary cut-sm pe mt-2 h-11 w-full text-base font-black disabled:opacity-40" onClick={() => { sfx('reward'); world.send({ t: 'mStart' }); }}>Раундты бастау</button>}
          <p className="mt-2 text-xs text-muted">{ps.length < M.min ? `Кемінде ${M.min} ойыншы керек — қазір ${ps.length}.` : host ? 'Сіз — мұғалімсіз: раундты бастап, бақылайсыз (рөл берілмейді).' : hostOn ? 'Раундты мұғалім бастайды.' : allReady ? 'Барлығы дайын!' : 'Барлығы «Дайынмын» басқанда бастауға болады.'}</p>
        </div>
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Users size={15} className="text-cyan" />Ойыншылар ({ps.length}/12)</div>
          <div className="grid max-h-72 grid-cols-2 gap-1.5 overflow-auto">{M.players.filter(p => p.on).map(p => <div key={p.id} className="cut-sm flex items-center gap-2 bg-white/5 px-2.5 py-2 text-sm">
            <i className="inline-block h-3 w-3 rounded-full" style={{ background: heroColor(p.hero) }} /><span className="flex-1 truncate">{shortName(p.name)}</span>
            {p.host ? <Crown size={14} className="text-gold" /> : p.ready ? <Check size={15} className="text-green-300" /> : <span className="text-xs text-muted">күтуде</span>}</div>)}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-muted">
            <div className="cut-sm bg-white/5 p-2"><Shield size={16} className="mx-auto mb-1 text-cyan" />8 бекетте тапсырма</div>
            <div className="cut-sm bg-white/5 p-2"><Search size={16} className="mx-auto mb-1 text-[#ff9f1c]" />Іздерден дәлел</div>
            <div className="cut-sm bg-white/5 p-2"><Gavel size={16} className="mx-auto mb-1 text-violet" />Кеңес пен дауыс</div>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function Council({ phaseLeft }: { phaseLeft: number }) {
  const M = useMask(), me = meId(), [target, setTarget] = useState<string | null>(null), [tr, setTr] = useState<string | null>(null), [phraseFor, setPhraseFor] = useState<number | null>(null);
  const meP = M.players.find(p => p.id === me), canVote = M.phase === 'vote' && !!M.role && !meP?.caught && M.myVote === undefined && !M.voted.includes(me ?? '');
  const accusable = (p: MaskPlayer) => p.inRound && !p.cleared && !p.caught && p.id !== me;
  const say = (k: number, tgt?: string) => { world.send({ t: 'mSay', k, target: tgt }); sfx('click'); setPhraseFor(null); };
  const title = M.phase === 'council' ? 'Кеңес · талқылау' : M.phase === 'vote' ? 'Кеңес · дауыс беру' : 'Кеңес шешімі';
  const res = M.result;
  return <div className="pe absolute inset-0 overflow-auto bg-[#04061acc] p-4">
    <div className="mx-auto w-[min(1000px,96vw)]">
      <div className="glass cut-sm flex items-center gap-3 px-4 py-2"><Gavel className="text-violet" /><b className="text-xl">{title}</b>
        <span className="text-sm text-muted">{M.council ? `${shortName(M.council.by)} шақырды: ${M.council.reason}` : ''}</span>
        <span className="ml-auto font-mono text-2xl font-black text-gold">{mmss(phaseLeft)}</span></div>
      {M.phase !== 'result' ? <div className="mt-3 grid gap-3 md:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{M.players.filter(p => p.inRound).map(p => {
            const sel = target === p.id, voted = M.voted.includes(p.id);
            return <button key={p.id} disabled={!canVote || !accusable(p)} onClick={() => setTarget(sel ? null : p.id)} className={`cut-sm border-2 p-2.5 text-left text-xs transition ${sel ? 'border-pink bg-pink/15' : 'border-white/10 bg-white/5'} ${canVote && accusable(p) ? 'hover:border-pink/60' : ''}`}>
              <div className="flex items-center gap-1.5 text-sm font-bold"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: heroColor(p.hero) }} />{p.id === me ? 'Сен' : shortName(p.name)}{voted && <Check size={14} className="ml-auto text-green-300" />}</div>
              <div className="mt-1 text-muted"><Dev i={p.dev} /> · IP …{p.ip?.slice(-3)}</div>
              <div className="text-muted">Тапсырма: {p.tasks}{p.cleared ? ' · кінәсіз' : ''}{p.caught ? ' · МАСК' : ''}</div>
            </button>; })}</div>
          {M.phase === 'vote' && <div className="glass cut-sm mt-3 p-3">
            {!M.role ? <p className="text-sm text-muted">Мұғалім дауыс бермейді — оқушылар шешеді.</p> : !canVote ? <p className="text-sm text-green-300">Дауысың қабылданды. Басқаларды күтеміз…</p> : <>
              <div className="text-sm font-bold">1) Күдіктіні таңда · 2) Дәлел (ізді) тірке · 3) Дауыс бер</div>
              <div className="mt-2 flex flex-wrap gap-1.5">{M.notebook.map(t => <button key={t.id} onClick={() => setTr(tr === t.id ? null : t.id)} className={`cut-sm border px-2 py-1 text-xs ${tr === t.id ? 'border-gold bg-gold/20 text-gold' : 'border-white/15 bg-white/5'}`}>{KIND[t.kind]?.[0]} · {t.place} · {t.time}</button>)}
                {!M.notebook.length && <span className="text-xs text-muted">Дәптеріңде із жоқ — айыптай алмайсың, тек өткізіп жібере аласың.</span>}</div>
              <div className="mt-2 flex gap-2">
                <button disabled={!target || !tr} className="btn-primary cut-sm pe h-10 flex-1 font-black disabled:opacity-40" onClick={() => { world.send({ t: 'mVote', target, tr }); M.set({ myVote: target }); sfx('click'); }}>Дауыс беру{target ? `: ${shortName(M.players.find(p => p.id === target)?.name ?? '')}` : ''}</button>
                <button className="btn cut-sm pe h-10 px-4" onClick={() => { world.send({ t: 'mVote', target: null }); M.set({ myVote: null }); sfx('click'); }}>Өткізу</button>
              </div></>}
          </div>}
        </div>
        <div className="flex flex-col gap-2">
          {M.shown && <div><div className="mb-1 text-xs text-muted">{shortName(M.shown.by)} дәлел көрсетті:</div><TraceCard t={M.shown.trace} /></div>}
          <div className="glass cut-sm p-3">
            <div className="mb-1.5 text-sm font-bold">Сөйлесу (дайын сөздер)</div>
            <div className="flex flex-wrap gap-1.5">{MASK_MAP.phrases.map((ph, k) => <button key={k} className="btn cut-sm pe h-8 px-2.5 text-xs" onClick={() => ph.includes('{name}') ? setPhraseFor(phraseFor === k ? null : k) : say(k)}>{ph.replace('{name}', '…')}</button>)}</div>
            {phraseFor !== null && <div className="mt-2 flex flex-wrap gap-1.5">{M.players.filter(p => p.inRound && p.id !== me).map(p => <button key={p.id} className="cut-sm border border-cyan/40 bg-cyan/10 px-2 py-1 text-xs" onClick={() => say(phraseFor, p.id)}>{shortName(p.name)}</button>)}</div>}
            <div className="mt-2 flex flex-col gap-1 text-xs">{M.said.map((s, i) => <div key={i}><b className="text-cyan">{s.id === me ? 'Сен' : shortName(s.name)}:</b> {s.text}</div>)}</div>
          </div>
          <button className="btn cut-sm pe h-10 text-sm" onClick={() => M.set({ notebookOpen: true })}><NotebookPen size={15} />Дәлел дәптері ({M.notebook.length}) — көрсету</button>
        </div>
      </div> : res && <div className="glass cut mt-3 p-5 text-center">
        <div className="text-3xl font-black" style={{ color: res.wasMask ? '#4ade80' : res.out ? '#ff4d6d' : '#fbbf24' }}>{res.out ? (res.wasMask ? `${shortName(res.outName ?? '')} — МАСК!` : `${shortName(res.outName ?? '')} — кінәсіз`) : 'Ешкім шығарылмады'}</div>
        <div className="mx-auto mt-3 flex max-w-xl items-start gap-3 text-left"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-cyan bg-[#0a1030] text-xs font-black text-cyan">PIXEL</div><div className="glass cut-sm px-4 py-2.5 text-sm">{res.lesson}</div></div>
        {res.trace && <div className="mx-auto mt-3 max-w-sm text-left"><div className="mb-1 text-xs text-muted">Әшкерелеген дәлел:</div><TraceCard t={res.trace} /></div>}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs">{res.votes.map((v, i) => <span key={i} className="cut-sm bg-white/5 px-2 py-1">{shortName(v.byName)} → {v.targetName ? shortName(v.targetName) : 'өткізді'}</span>)}</div>
      </div>}
    </div>
  </div>;
}

function Ending() {
  const M = useMask(), W = useWorld(), e = M.end!, me = e.players.find(p => p.id === W.you?.id), go = useGame(s => s.go), town = e.winner === 'town';
  const hostOn = M.players.some(p => p.host && p.on), canNew = !!W.you?.host || !hostOn;
  const mvps = useMemo(() => [['Үздік детектив', e.mvp.detective, Search], ['Ең көп тапсырма', e.mvp.tasks, Shield], ['Әділ айыптаушы', e.mvp.fair, Award]] as const, [e]);
  return <div className="absolute inset-0 grid place-items-center overflow-auto bg-[#04061ad9] p-4">
    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass cut pe w-[min(820px,96vw)] p-6 text-center">
      <div className="text-xs uppercase tracking-[.35em] text-muted">Раунд аяқталды</div>
      <div className="my-1 text-5xl font-black" style={{ color: town ? '#4ade80' : '#ff4d6d' }}>{town ? 'Қала жеңді!' : 'Маск жеңді'}</div>
      <p className="text-sm text-muted">{e.why}</p>
      <div className="mx-auto mt-3 inline-flex items-center gap-3 cut-sm border border-pink/60 bg-pink/10 px-4 py-2"><b className="text-pink">Маск:</b>{e.masks.map(m => <span key={m.id} className="font-bold">{shortName(m.name)}{m.caught ? ' (әшкереленді)' : ''}</span>)}</div>
      <div className="mt-4 grid grid-cols-3 gap-2">{mvps.map(([t, who, Icon]) => <div key={t} className="cut-sm bg-white/5 p-3"><Icon className="mx-auto mb-1 text-gold" size={20} /><div className="text-xs text-muted">{t}</div><div className="font-bold">{who ? shortName(who.name) : '—'}</div></div>)}</div>
      {me && <div className="mt-4 text-lg">Сен: <b style={{ color: me.role === 'mask' ? '#ff4d6d' : '#7fe6ff' }}>{me.role === 'mask' ? 'Маск' : 'киберқорғаушы'}</b> · тапсырма {me.tasks} · із {me.traces} · <b className="text-gold">+{me.xp} XP</b> <span className="text-xs text-muted">(сайттағы профиліңе қосылды)</span></div>}
      <div className="mt-3 max-h-40 overflow-auto text-left text-xs">{e.players.map(p => <div key={p.id} className="flex gap-2 border-b border-white/5 py-1"><span className="flex-1">{shortName(p.name)}</span><span className={p.role === 'mask' ? 'text-pink' : 'text-cyan'}>{p.role === 'mask' ? 'Маск' : 'қорғаушы'}</span><span className="w-20 text-muted">тапс. {p.tasks}</span><span className="w-12 text-muted">із {p.traces}</span><span className="w-16 text-right text-gold">+{p.xp} XP</span></div>)}</div>
      <div className="mt-4 flex justify-center gap-2">
        {canNew && <button className="btn-primary cut-sm pe h-11 px-6 font-black" onClick={() => { sfx('click'); world.send({ t: 'mLobby' }); }}>Жаңа раунд</button>}
        <button className="btn cut-sm pe h-11 px-6" onClick={() => go('lobby')}><X size={16} />Шығу</button>
      </div>
    </motion.div>
  </div>;
}

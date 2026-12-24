// M8 minigames for chapters 6–9 (same contract as Games.tsx: opened with rt.ask(kind, data), answer with mistakes).
//   voice    — Voice detective: two recordings shown as a waveform with subtitles; play them, pick the deepfake and
//              mark its signs (one flat tone, no breaths, no room noise, rushes you) — ch6
//   photo    — Photo secrets: illustrated photos; find what gives away where you live or study and cover it with a
//              sticker (house number, school badge, ticket, geotag) — ch7
//   network  — Network map: a worm spreads one hop per turn; isolate nodes in the right order so it never reaches the
//              server room — ch8
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Play, Pause, Mic, ShieldCheck, Server, Router, Smartphone, Laptop, Bot, Bug, RotateCcw } from 'lucide-react';
import { Btn, Tag } from '../kit';
import { sfx } from '../../app/audio';
import { Head, Mist, Feedback, done, useMistakes } from './Games';

// ------------------------------------------------------------------------------------------------ voice
export type VoiceClip = { label: string; who: string; lines: string[]; fake: boolean };
export type VoiceData = { title: string; intro: string; clips: VoiceClip[]; signs: { label: string; present: boolean; why: string }[]; signsIntro: string };

/** deterministic waveform: a real voice has words, breaths (gaps), uneven loudness and a noise floor; the fake is even */
function wave(seed: number, fake: boolean, n = 120) {
  let s = seed * 9301 + 49297; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if (fake) { out.push(0.55 + Math.sin(i * 0.9) * 0.04 + rnd() * 0.05); continue; }
    const word = Math.sin(i * 0.33 + seed) * 0.5 + 0.5, gap = (i % 23) < 3 || (i % 41) < 2; // breaths between phrases
    out.push(gap ? 0.06 + rnd() * 0.05 : 0.12 + word * 0.7 * (0.6 + rnd() * 0.6));
  }
  return out;
}

function Waveform({ data, head, color }: { data: number[]; head: number; color: string }) {
  return <svg viewBox={`0 0 ${data.length * 4} 80`} className="h-20 w-full" preserveAspectRatio="none" aria-hidden>
    <line x1="0" y1="40" x2={data.length * 4} y2="40" stroke="#ffffff22" strokeWidth="1" />
    {data.map((v, i) => <rect key={i} x={i * 4 + 0.5} y={40 - v * 36} width="3" height={Math.max(1, v * 72)} rx="1" fill={i / data.length <= head ? color : color + '55'} />)}
    {head > 0 && head < 1 && <line x1={head * data.length * 4} y1="0" x2={head * data.length * 4} y2="80" stroke="#fff" strokeWidth="2" />}
  </svg>;
}

export function VoiceGame({ data }: { data: VoiceData }) {
  const { m, fb, judge } = useMistakes();
  const waves = useMemo(() => data.clips.map((c, i) => wave(i * 7 + 3, c.fake)), [data]);
  const [head, setHead] = useState<number[]>(data.clips.map(() => 0)), [playing, setPlaying] = useState(-1), [heard, setHeard] = useState<boolean[]>(data.clips.map(() => false));
  const [picked, setPicked] = useState(-1), [marked, setMarked] = useState<number[]>([]);
  // a timer (not requestAnimationFrame) so playback also finishes when the tab is in the background
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  const play = (k: number) => {
    clearInterval(timer.current); if (playing === k) { setPlaying(-1); return; }
    setPlaying(k); sfx('click'); const t0 = performance.now(), dur = 5200;
    timer.current = window.setInterval(() => { const f = Math.min(1, (performance.now() - t0) / dur); setHead(h => h.map((v, i) => (i === k ? f : v)));
      if (f >= 1) { clearInterval(timer.current); setPlaying(-1); setHeard(h => h.map((v, i) => v || i === k)); } }, 40);
  };
  const fakeIdx = data.clips.findIndex(c => c.fake), allHeard = heard.every(Boolean);
  const pick = (k: number) => { if (picked === fakeIdx) return; if (judge(k === fakeIdx, k === fakeIdx ? 'Дұрыс! Бұл жазба — жасанды дауыс. Енді оның белгілерін тап.' : 'Бұл — нағыз адамның дауысы: тыныс алады, дауысы көтеріліп-түседі, артында шу бар.')) setPicked(k); };
  const need = data.signs.filter(s => s.present).length, found = marked.filter(i => data.signs[i].present).length;
  const mark = (i: number) => { if (marked.includes(i)) return; const s = data.signs[i]; if (judge(s.present, s.why)) setMarked(x => [...x, i]); };
  return <>
    <Head tag="Дауыс детективі" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-3"><p className="m-0 text-white/90">{data.intro}</p>
        {data.clips.map((c, k) => { const lines = Math.ceil(head[k] * c.lines.length); return <div key={k} className={`cut-sm border p-3 ${picked === k ? 'border-pink bg-pink/10' : 'border-white/15 bg-white/5'}`}>
          <div className="mb-1 flex items-center gap-2"><Mic size={16} className="text-cyan" /><b>{c.label}</b><span className="text-sm text-muted">· {c.who}</span>
            <button className="btn cut-sm pe ml-auto px-3 py-1 text-sm" onClick={() => play(k)}>{playing === k ? <><Pause size={14} />Тоқтату</> : <><Play size={14} />{heard[k] ? 'Қайта тыңдау' : 'Тыңдау'}</>}</button></div>
          <Waveform data={waves[k]} head={head[k]} color={k === 0 ? '#22d3ee' : '#c084fc'} />
          <div className="min-h-12 text-sm italic text-white/85">{c.lines.slice(0, Math.max(lines, heard[k] ? c.lines.length : 0)).map((l, i) => <div key={i}>«{l}»</div>)}{!heard[k] && playing !== k && <span className="text-muted">Субтитр тыңдағанда шығады…</span>}</div>
          {allHeard && picked !== fakeIdx && <Btn className="mt-2 px-3 py-1 text-sm" onClick={() => pick(k)}>Бұл — жасанды дауыс</Btn>}
        </div>; })}
      </div>
      <div className="flex flex-col gap-2">
        <b className="text-violet">{data.signsIntro}</b>
        {picked !== fakeIdx ? <p className="m-0 text-sm text-muted">{allHeard ? 'Қай жазба жалған? Толқынды салыстыр: нағыз дауыста кідіріс (тыныс) пен әртүрлі қаттылық болады.' : 'Алдымен екі жазбаны да тыңда.'}</p>
          : data.signs.map((s, i) => <button key={i} onClick={() => mark(i)} className={`btn cut-sm pe justify-start px-3 py-2 text-left text-sm ${marked.includes(i) ? 'border-green-400/70 bg-green-400/15' : ''}`}><ShieldCheck size={15} className={marked.includes(i) ? 'text-green-400' : 'text-muted'} />{s.label}</button>)}
        {picked === fakeIdx && <Tag color="#22d3ee">Белгілер: {found}/{need}</Tag>}
        <Feedback fb={fb} />
        <Btn kind="primary" className="mt-auto" disabled={picked !== fakeIdx || found < need} onClick={() => done(m)}>Аяқтау <ChevronRight size={18} /></Btn>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ photo
export type PhotoSpot = { id: string; x: number; y: number; w: number; h: number; leak: boolean; label: string; why: string };
export type PhotoData = { title: string; intro: string; photos: { caption: string; scene: 'house' | 'school' | 'ticket' | 'selfie'; image?: string; overlays?: { x: number; y: number; w: number; h: number; text: string }[]; spots: PhotoSpot[] }[] };

/** small illustrated «photos» (SVG, 400×260) — all names, numbers and places are made up */
function Scene({ kind }: { kind: string }) {
  if (kind === 'house') return <g>
    <defs><linearGradient id="skyH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc4ff" /><stop offset="1" stopColor="#d7ecff" /></linearGradient></defs>
    <rect width="400" height="260" fill="url(#skyH)" /><rect y="200" width="400" height="60" fill="#5d8a4e" />
    <polygon points="80,110 200,40 320,110" fill="#b5523b" /><rect x="95" y="110" width="210" height="110" fill="#efe3c8" />
    <rect x="180" y="150" width="40" height="70" fill="#6b4226" /><rect x="115" y="130" width="45" height="40" fill="#9fd3ff" stroke="#fff" strokeWidth="3" /><rect x="240" y="130" width="45" height="40" fill="#9fd3ff" stroke="#fff" strokeWidth="3" />
    <rect x="228" y="152" width="34" height="22" rx="3" fill="#1f4e9c" /><text x="245" y="168" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff">27</text>
    <rect x="300" y="190" width="70" height="14" fill="#fff" /><text x="335" y="201" textAnchor="middle" fontSize="9" fill="#333">Шие к-сі</text>
    <circle cx="40" cy="175" r="28" fill="#3f7d3a" /><rect x="36" y="190" width="8" height="25" fill="#6b4226" />
    <circle cx="150" cy="232" r="10" fill="#f2b45a" /><text x="150" y="252" textAnchor="middle" fontSize="10" fill="#fff">мысық</text>
  </g>;
  if (kind === 'school') return <g>
    <rect width="400" height="260" fill="#cfe6ff" /><rect y="190" width="400" height="70" fill="#9aa4b2" />
    <rect x="30" y="40" width="340" height="150" fill="#e8d7b5" /><rect x="150" y="20" width="100" height="30" fill="#2c5aa0" /><text x="200" y="41" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">№ 54 мектеп</text>
    {[60, 120, 260, 320].map(x => <rect key={x} x={x} y="70" width="35" height="40" fill="#9fd3ff" />)}
    <circle cx="200" cy="140" r="22" fill="#f1c7a0" /><rect x="175" y="162" width="50" height="60" rx="8" fill="#203a6b" />
    <circle cx="210" cy="180" r="8" fill="#f5c542" /><text x="210" y="183" textAnchor="middle" fontSize="6" fontWeight="900" fill="#203a6b">54</text>
    <rect x="300" y="200" width="60" height="30" fill="#c0392b" /><text x="330" y="219" textAnchor="middle" fontSize="10" fill="#fff">доп</text>
    <text x="20" y="250" fontSize="11" fill="#222">Сабақтан соң 15:00-де аулада күтемін!</text>
  </g>;
  if (kind === 'ticket') return <g>
    <rect width="400" height="260" fill="#2a2140" /><rect x="40" y="50" width="320" height="160" rx="12" fill="#f7f1e3" />
    <rect x="40" y="50" width="80" height="160" rx="12" fill="#e9505b" /><text x="80" y="135" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff" transform="rotate(-90 80 135)">КОНЦЕРТ</text>
    <text x="135" y="85" fontSize="14" fontWeight="900" fill="#222">«Алатау жұлдыздары»</text><text x="135" y="108" fontSize="11" fill="#444">Сенбі · 19:00 · Орталық сарай</text>
    <text x="135" y="132" fontSize="12" fontWeight="700" fill="#b03a2e">Аты: Мира Серікқызы</text><text x="135" y="152" fontSize="11" fill="#444">Қатар 7 · Орын 12</text>
    {Array.from({ length: 30 }, (_, i) => <rect key={i} x={135 + i * 6} y="165" width={i % 3 ? 2 : 4} height="30" fill="#222" />)}
    <circle cx="340" cy="70" r="12" fill="#f5c542" />
  </g>;
  return <g>
    <defs><linearGradient id="skyS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb98a" /><stop offset="1" stopColor="#ffe3c2" /></linearGradient></defs>
    <rect width="400" height="260" fill="url(#skyS)" /><rect y="170" width="400" height="90" fill="#7bb070" />
    {[30, 90, 330].map(x => <g key={x}><circle cx={x} cy="140" r="30" fill="#f6a7c1" /><rect x={x - 4} y="160" width="8" height="30" fill="#6b4226" /></g>)}
    <circle cx="200" cy="120" r="40" fill="#f1c7a0" /><path d="M160 115 Q200 60 240 115 Q232 85 200 82 Q168 85 160 115" fill="#3b2a20" />
    <circle cx="186" cy="118" r="4" fill="#222" /><circle cx="214" cy="118" r="4" fill="#222" /><path d="M186 138 Q200 148 214 138" stroke="#a0522d" strokeWidth="3" fill="none" />
    <rect x="160" y="160" width="80" height="80" rx="20" fill="#8e44ad" />
    <rect x="12" y="14" width="190" height="26" rx="13" fill="#000a" /><text x="24" y="32" fontSize="12" fill="#fff">📍 Шие саябағы · Абай к-сі 15</text>
    <rect x="290" y="14" width="96" height="26" rx="13" fill="#000a" /><text x="300" y="32" fontSize="12" fill="#fff">🕑 қазір · жалғыз</text>
  </g>;
}

export function PhotoGame({ data }: { data: PhotoData }) {
  const { m, fb, setFb, judge } = useMistakes();
  const [k, setK] = useState(0), [covered, setCovered] = useState<string[]>([]);
  const ph = data.photos[k], leaks = ph.spots.filter(s => s.leak), left = leaks.filter(s => !covered.includes(s.id)).length;
  const tap = (s: PhotoSpot) => { if (covered.includes(s.id)) return; if (judge(s.leak, s.why) && s.leak) setCovered(c => [...c, s.id]); };
  const next = () => { setK(k + 1); setCovered([]); setFb(null); sfx('click'); };
  return <>
    <Head tag="Суреттегі құпия" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2"><Tag color="#c084fc">Сурет {k + 1}/{data.photos.length}</Tag><span className="text-sm text-white/85">{ph.caption}</span></div>
        <div className="relative overflow-hidden rounded-lg border-4 border-white shadow-[0_0_30px_#0008]">
          <svg viewBox="0 0 400 260" className="block w-full">
            {ph.image ? <image href={ph.image} x="0" y="0" width="400" height="260" preserveAspectRatio="xMidYMid slice" /> : <Scene kind={ph.scene} />}
            {ph.overlays?.map((o, i) => <g key={i}><rect x={o.x} y={o.y} width={o.w} height={o.h} rx={o.h / 2} fill="#000000aa" /><text x={o.x + 10} y={o.y + o.h / 2 + 4} fontSize="12" fill="#fff">{o.text}</text></g>)}
            {[...ph.spots].sort((a, b) => Number(a.leak) - Number(b.leak)).map(s => <g key={s.id} className="cursor-pointer" onClick={() => tap(s)}>
              <rect x={s.x} y={s.y} width={s.w} height={s.h} fill="transparent" stroke={covered.includes(s.id) ? 'none' : '#22d3ee66'} strokeDasharray="4 3" strokeWidth="1.5" rx="4" />
              {covered.includes(s.id) && <g><rect x={s.x - 3} y={s.y - 3} width={s.w + 6} height={s.h + 6} rx="6" fill="#22d3ee" stroke="#fff" strokeWidth="2" transform={`rotate(-4 ${s.x + s.w / 2} ${s.y + s.h / 2})`} />
                <text x={s.x + s.w / 2} y={s.y + s.h / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#06102a">ЖАСЫРЫН</text></g>}
            </g>)}</svg>
        </div>
        <p className="m-0 text-xs text-muted">Сызық белгілеген жерлерді бас. Жеке дерек болса — стикермен жабылады.</p>
      </div>
      <div className="flex flex-col gap-2"><p className="m-0 text-white/90">{data.intro}</p>
        <Tag color={left ? '#f472b6' : '#4ade80'}>Жабылмаған дерек: {left}</Tag>
        {leaks.filter(s => covered.includes(s.id)).map(s => <div key={s.id} className="cut-sm border border-green-400/50 bg-green-400/10 px-3 py-1.5 text-sm">✓ {s.label}</div>)}
        <Feedback fb={fb} />
        {k < data.photos.length - 1 ? <Btn kind="primary" className="mt-auto" disabled={left > 0} onClick={next}>Келесі сурет <ChevronRight size={18} /></Btn>
          : <Btn kind="primary" className="mt-auto" disabled={left > 0} onClick={() => done(m)}>Аяқтау <ChevronRight size={18} /></Btn>}
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ network
export type NetNode = { id: string; label: string; x: number; y: number; kind: 'pc' | 'server' | 'router' | 'phone' | 'robot' };
export type NetworkData = { title: string; intro: string; nodes: NetNode[]; edges: [string, string][]; infected: string[]; protect: string; win: string; lose: string };
const NET_ICON = { pc: Laptop, server: Server, router: Router, phone: Smartphone, robot: Bot };

export function NetworkGame({ data }: { data: NetworkData }) {
  const { m, fb, judge, setFb } = useMistakes();
  const [inf, setInf] = useState<string[]>(data.infected), [cut, setCut] = useState<string[]>([]), [turn, setTurn] = useState(0), [won, setWon] = useState(false);
  const nb = (id: string, c: string[]) => data.edges.filter(([a, b]) => (a === id || b === id) && !c.includes(a) && !c.includes(b)).map(([a, b]) => (a === id ? b : a));
  const reset = () => { setInf(data.infected); setCut([]); setTurn(0); setWon(false); };
  const isolate = (id: string) => {
    if (won || inf.includes(id) || cut.includes(id)) return;
    if (id === data.protect) { judge(false, 'Сервер бөлмесін өшірсек, бүкіл шеберхана тоқтайды. Вирустың ЖОЛЫН кес — оған жақын түйіндерді оқшаула.'); return; }
    const c = [...cut, id]; sfx('click');
    // the worm moves one hop along every link that is still open
    const spread = new Set(inf); for (const n of inf) for (const x of nb(n, c)) spread.add(x);
    const ni = [...spread];
    if (ni.includes(data.protect)) { judge(false, data.lose); setInf(ni); setCut(c); setTimeout(reset, 1400); return; }
    const frontier = ni.some(n => nb(n, c).some(x => !ni.includes(x)));
    setInf(ni); setCut(c); setTurn(turn + 1);
    if (!frontier) { setWon(true); judge(true, data.win); } else setFb({ ok: true, why: `${ni.length - data.infected.length} жаңа түйінге жетті. Келесі — қайсысы?` });
  };
  const pos = Object.fromEntries(data.nodes.map(n => [n.id, n]));
  return <>
    <Head tag="Желі картасы · «Құрт» вирусы" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 lg:grid-cols-[1.6fr_1fr]">
      <div className="relative overflow-hidden rounded-lg border border-cyan/25 bg-[radial-gradient(circle_at_50%_40%,#132048,#060818)]">
        <svg viewBox="0 0 500 320" className="block w-full">
          {data.edges.map(([a, b], i) => { const A = pos[a], B = pos[b], off = cut.includes(a) || cut.includes(b), hot = inf.includes(a) && inf.includes(b);
            return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={off ? '#ffffff14' : hot ? '#4ade80' : '#22d3ee88'} strokeWidth={hot ? 4 : 2.5} strokeDasharray={off ? '4 6' : undefined} />; })}
          {data.nodes.map(n => { const I = NET_ICON[n.kind], bad = inf.includes(n.id), off = cut.includes(n.id), prot = n.id === data.protect;
            const col = bad ? '#4ade80' : off ? '#64748b' : prot ? '#fbbf24' : '#22d3ee';
            return <g key={n.id} className="cursor-pointer" onClick={() => isolate(n.id)} transform={`translate(${n.x} ${n.y})`}>
              <circle r="24" fill="#0a1030" stroke={col} strokeWidth={bad || prot ? 3.5 : 2.5} />
              <foreignObject x="-12" y="-12" width="24" height="24"><div style={{ color: col, display: 'grid', placeItems: 'center', height: '100%' }}>{bad ? <Bug size={20} /> : <I size={20} />}</div></foreignObject>
              <text y="40" textAnchor="middle" fontSize="11" fill={off ? '#94a3b8' : '#e2e8f0'}>{n.label}{off ? ' ✂' : ''}</text></g>; })}
        </svg>
      </div>
      <div className="flex flex-col gap-2"><p className="m-0 text-white/90">{data.intro}</p>
        <div className="flex flex-wrap gap-2"><Tag color="#4ade80">Жұқтырған: {inf.length}</Tag><Tag color="#94a3b8">Оқшауланған: {cut.length}</Tag><Tag color="#fbbf24">Жүріс: {turn}</Tag></div>
        <p className="m-0 text-xs text-muted">Түйінді бассаң — ол желіден ажыратылады. Әр жүрістен кейін вирус бір қадам алға жылжиды. Сары — сервер бөлмесі: оны сақта.</p>
        <Feedback fb={fb} />
        <div className="mt-auto flex gap-2"><Btn className="px-3" onClick={reset} disabled={won}><RotateCcw size={16} />Қайта</Btn>
          <Btn kind="primary" className="flex-1" disabled={!won} onClick={() => done(m)}>Аяқтау <ChevronRight size={18} /></Btn></div>
      </div>
    </div>
  </>;
}

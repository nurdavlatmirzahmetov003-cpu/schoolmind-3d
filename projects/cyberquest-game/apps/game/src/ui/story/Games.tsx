// M6 minigames for chapters 2–5. Every game is an overlay the chapter script opens with rt.ask(kind, data) and every
// game answers with the number of mistakes (so one test driver can finish all of them with answer(0)).
//   diff      — spot the differences between a real and a fake letter (tier 1, ch2)
//   inspect   — inspect documents: e-mail with header/attachment, web sites, account logs; find the red flags, then
//               answer what to do / is it real (tier 2–3, ch2/ch4/ch5)
//   witness   — question three witnesses, pick the one telling the truth (ch2)
//   password  — build a strong pass-phrase from word bricks (tier 1) or type one against the cracking clock (tier 2–3)
//   order     — put the steps of a procedure in the right order (ch3/ch4)
//   chat      — branching chat simulator: answer people who ask for your code / money (ch4)
//   identify  — ask questions to tell the real Mira from the clones (ch4)
//   hack      — tower core: repeat the signal sequence to break MASK's lock (tier 3, towers)
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, ChevronRight, Search, Paperclip, Lock, LockOpen, Globe, ShieldAlert, Castle, Timer, MessageCircle, UserRound, Cpu, ArrowRight, Info } from 'lucide-react';
import { useStory } from '../../story/storyStore';
import { sfx } from '../../app/audio';
import { Btn, Tag } from '../kit';

export const Head = ({ tag, title, right }: { tag: string; title: string; right?: ReactNode }) => (
  <header className="flex items-center gap-3 border-b border-cyan/25 px-5 py-3"><span className="h-6 w-1.5 grad-bg" /><div className="min-w-0 flex-1"><div className="text-[11px] font-bold uppercase tracking-widest text-violet">{tag}</div><h2 className="grad-text m-0 truncate text-2xl font-extrabold">{title}</h2></div>{right}</header>);
export const Mist = ({ n }: { n: number }) => <Tag color={n ? '#f472b6' : '#4ade80'}>Қате: {n}</Tag>;
export const Feedback = ({ fb }: { fb: { ok: boolean; why: string } | null }) => <AnimatePresence mode="wait">{fb && <motion.div key={fb.why} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
  className={`cut-sm border-l-4 p-3 ${fb.ok ? 'border-green-400 bg-green-400/10' : 'border-pink bg-pink/10'}`}>{!/^(Дұрыс|Тамаша|Жарайсың|Бұл —)/.test(fb.why) && <b className={fb.ok ? 'text-green-300' : 'text-pink'}>{fb.ok ? 'Дұрыс! ' : 'Тағы ойлан. '}</b>}<span className="text-white/90">{fb.why}</span></motion.div>}</AnimatePresence>;
export const done = (mistakes: number) => useStory.getState().answer(mistakes);
export function useMistakes() { const [m, setM] = useState(0); const [fb, setFb] = useState<{ ok: boolean; why: string } | null>(null);
  const judge = (ok: boolean, why: string) => { setFb({ ok, why }); sfx(ok ? 'reward' : 'error'); if (!ok) setM(x => x + 1); return ok; };
  return { m, fb, setFb, judge }; }

// ------------------------------------------------------------------------------------------------ diff
type Row = { text: string; style?: string; diff?: string; spot?: string; why?: string; hover?: string };
export type DiffData = { title: string; intro: string; real: Row[]; fake: Row[]; diffs: { id: string; label: string; why: string }[] };
function LetterView({ rows, onTap, found, label, tone }: { rows: Row[]; onTap?: (r: Row) => void; found: string[]; label: string; tone: string }) {
  return <div className="flex flex-col"><div className="mb-1.5 text-center text-sm font-bold uppercase tracking-wider" style={{ color: tone }}>{label}</div>
    <div className="rounded-lg bg-[#f4f6fb] p-4 text-[#1b2238] shadow-[0_0_30px_#0006]">{rows.map((r, k) => {
      const hit = r.diff && found.includes(r.diff), cls = `${onTap ? 'cursor-pointer hover:bg-cyan-200/50' : ''} ${hit ? 'rounded bg-pink-300/60 outline outline-2 outline-pink-500' : 'rounded'}`;
      const tap = () => onTap?.(r);
      if (r.style === 'logo') return <div key={k} onClick={tap} className={`${cls} mb-2 flex items-center gap-2 p-1 text-xl font-black`}><span className="grid h-8 w-8 place-items-center rounded-md bg-[#1f6feb] text-white">{r.text[0]}</span>{r.text}</div>;
      if (r.style === 'from') return <div key={k} onClick={tap} className={`${cls} p-1 text-sm`}><b>Кімнен:</b> {r.text}</div>;
      if (r.style === 'subject') return <div key={k} onClick={tap} className={`${cls} mb-2 border-b border-slate-300 p-1 pb-2 text-base font-bold`}>{r.text}</div>;
      if (r.style === 'btn') return <div key={k} onClick={tap} className={`${cls} my-2 p-1`}><span className="inline-block rounded-md bg-[#1f6feb] px-4 py-2 font-bold text-white">{r.text}</span></div>;
      if (r.style === 'link') return <div key={k} onClick={tap} className={`${cls} p-1 text-[#1f5fd0] underline`}>{r.text}</div>;
      if (r.style === 'sign') return <div key={k} onClick={tap} className={`${cls} mt-2 p-1 text-sm italic text-slate-600`}>{r.text}</div>;
      return <p key={k} onClick={tap} className={`${cls} m-0 p-1 leading-relaxed`}>{r.text}</p>;
    })}</div></div>;
}
export function DiffGame({ data }: { data: DiffData }) {
  const { m, fb, judge } = useMistakes(); const [found, setFound] = useState<string[]>([]);
  const tap = (r: Row) => {
    if (!r.diff) { judge(false, 'Бұл жер екі хатта бірдей. Нағыз хатпен салыстырып қара.'); return; }
    if (found.includes(r.diff)) return;
    setFound(f => [...f, r.diff!]); judge(true, data.diffs.find(d => d.id === r.diff)!.why);
  };
  const all = found.length >= data.diffs.length;
  return <>
    <Head tag="Айырмашылықты тап" title={`${data.title} (${found.length}/${data.diffs.length})`} right={<Mist n={m} />} />
    <div className="scroll min-h-0 flex-1 p-4 sm:p-5">
      <p className="mt-0 text-white/90">{data.intro}</p>
      <div className="grid gap-4 md:grid-cols-2"><LetterView rows={data.real} found={[]} label="Нағыз хат (үлгі)" tone="#4ade80" /><LetterView rows={data.fake} onTap={tap} found={found} label="Күдікті хат · айырмашылықты бас" tone="#f472b6" /></div>
      <div className="mt-3 flex flex-wrap gap-2">{data.diffs.map(d => <Tag key={d.id} color={found.includes(d.id) ? '#f472b6' : '#475569'}>{found.includes(d.id) ? d.label : '???'}</Tag>)}</div>
      <div className="mt-3"><Feedback fb={fb} /></div>
    </div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3"><Btn kind="primary" disabled={!all} onClick={() => done(m)}>Аяқтау <ChevronRight size={18} /></Btn></footer>
  </>;
}

// ------------------------------------------------------------------------------------------------ inspect
type Q = { q: string; options: { text: string; ok: boolean; why: string }[] };
export type Doc = { kind: 'email' | 'site' | 'log'; heading: string; intro: string; need: number; verdictFirst?: boolean; labels: Record<string, string>;
  url?: { text: string; spot?: string; why?: string; lock?: boolean }; rows: Row[]; question?: Q };
export type InspectData = { tag: string; docs: Doc[] };
function DocView({ doc, found, tap, setHover }: { doc: Doc; found: string[]; tap: (r: Row) => void; setHover: (s: string | null) => void }) {
  const mark = (r: Row) => r.spot && found.includes(r.spot) ? 'rounded bg-pink/30 outline outline-2 outline-pink' : 'rounded hover:bg-cyan/15';
  const ev = (r: Row) => ({ onClick: () => tap(r), onMouseEnter: () => setHover(r.hover ?? null), onMouseLeave: () => setHover(null) });
  if (doc.kind === 'site') {
    const u = doc.url!;
    return <div className="overflow-hidden rounded-lg border border-white/15 bg-[#0b1024]">
      <div className="flex items-center gap-2 border-b border-white/10 bg-[#141a36] px-3 py-2">
        <span className="flex gap-1"><span className="h-2.5 w-2.5 rounded-full bg-pink/70" /><span className="h-2.5 w-2.5 rounded-full bg-gold/70" /><span className="h-2.5 w-2.5 rounded-full bg-green-400/70" /></span>
        <button className={`pe flex flex-1 cursor-pointer items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-left font-mono text-sm ${u.spot && found.includes(u.spot) ? 'outline outline-2 outline-pink' : 'hover:bg-cyan/15'}`} onClick={() => tap({ text: u.text, spot: u.spot, why: u.why })}>
          {u.lock ? <Lock size={13} className="text-green-400" /> : <LockOpen size={13} className="text-pink" />}{u.text}</button></div>
      <div className="flex flex-col gap-2 p-4">{doc.rows.map((r, k) => {
        const st = r.style;
        const body = st === 'logo' ? <div className="flex items-center gap-2 text-2xl font-black"><Globe className="text-cyan" />{r.text}</div>
          : st === 'banner' ? <div className="rounded-md bg-gradient-to-r from-violet/60 to-pink/50 p-3 text-center text-xl font-black">{r.text}</div>
          : st === 'timer' ? <div className="flex items-center justify-center gap-2 font-mono text-lg font-bold text-pink"><Timer size={18} />{r.text}</div>
          : st === 'field' ? <div className="rounded border border-white/25 bg-white/5 px-3 py-2 text-sm text-muted">{r.text}</div>
          : st === 'btn' ? <div className="text-center"><span className="inline-block rounded-md bg-cyan px-6 py-2 font-bold text-[#06102a]">{r.text}</span></div>
          : st === 'small' ? <div className="text-xs text-muted">{r.text}</div> : <div className="text-sm leading-relaxed text-white/90">{r.text}</div>;
        return <div key={k} className={`pe cursor-pointer p-1 ${mark(r)}`} {...ev(r)}>{body}</div>;
      })}</div></div>;
  }
  if (doc.kind === 'log') {
    return <div className="overflow-hidden rounded-lg border border-white/15 bg-[#0b1024] text-sm">
      {doc.rows.map((r, k) => { const cols = r.text.split('|'); return r.style === 'th'
        ? <div key={k} className="grid grid-cols-4 gap-2 bg-[#1a2350] px-3 py-2 text-xs font-bold uppercase tracking-wider text-violet">{cols.map((c, i) => <span key={i}>{c}</span>)}</div>
        : <div key={k} className={`pe grid cursor-pointer grid-cols-4 gap-2 border-t border-white/10 px-3 py-2.5 ${mark(r)}`} {...ev(r)}>{cols.map((c, i) => <span key={i} className={i === 0 ? 'font-bold' : 'text-white/85'}>{c}</span>)}</div>; })}</div>;
  }
  // e-mail client
  return <div className="overflow-hidden rounded-lg border border-white/15 bg-[#0b1024]">{doc.rows.map((r, k) => {
    const st = r.style, base = `pe cursor-pointer px-4 ${mark(r)}`;
    if (st === 'from') return <div key={k} className={`${base} flex items-center gap-2 border-b border-white/10 py-2.5`} {...ev(r)}><UserRound size={18} className="text-gold" /><span className="text-sm"><span className="text-muted">Кімнен: </span>{r.text}</span></div>;
    if (st === 'subject') return <div key={k} className={`${base} border-b border-white/10 py-2.5 text-lg font-bold`} {...ev(r)}>{r.text}</div>;
    if (st === 'meta') return <div key={k} className={`${base} bg-black/30 py-1 font-mono text-xs text-green-300/90`} {...ev(r)}>{r.text}</div>;
    if (st === 'link') return <div key={k} className={`${base} py-1 text-cyan underline`} {...ev(r)}>{r.text}</div>;
    if (st === 'btn') return <div key={k} className={`${base} py-2`} {...ev(r)}><span className="inline-block rounded-md bg-cyan px-5 py-2 font-bold text-[#06102a]">{r.text}</span></div>;
    if (st === 'attach') return <div key={k} className={`${base} my-2 flex w-fit items-center gap-2 border border-white/20 bg-white/5 py-2 text-sm`} {...ev(r)}><Paperclip size={16} className="text-violet" />{r.text}</div>;
    return <p key={k} className={`${base} m-0 py-1 leading-relaxed text-white/90`} {...ev(r)}>{r.text}</p>;
  })}</div>;
}
export function InspectGame({ data }: { data: InspectData }) {
  const { m, fb, setFb, judge } = useMistakes();
  const [di, setDi] = useState(0), [found, setFound] = useState<string[]>([]), [answered, setAnswered] = useState(false), [hover, setHover] = useState<string | null>(null);
  const doc = data.docs[di], lastDoc = di === data.docs.length - 1;
  const spotsDone = found.length >= doc.need;
  const stage: 'spot' | 'question' | 'done' = doc.verdictFirst ? (!answered ? 'question' : spotsDone ? 'done' : 'spot') : (!spotsDone ? 'spot' : (doc.question && !answered) ? 'question' : 'done');
  const allSpots = useMemo(() => { const s = new Set<string>(); for (const r of doc.rows) if (r.spot) s.add(r.spot); if (doc.url?.spot) s.add(doc.url.spot); return [...s]; }, [doc]);
  const tap = (r: Row) => {
    if (stage !== 'spot') return;
    if (!r.spot) { judge(false, 'Бұл жерде қауіп белгісі жоқ. Мұқият қара: жіберуші, сілтеме, мекенжай, асықтыру, сұралған деректер.'); return; }
    if (found.includes(r.spot)) return;
    setFound(f => [...f, r.spot!]); judge(true, r.why ?? '');
  };
  const next = () => { setFb(null); setFound([]); setAnswered(false); if (lastDoc) done(m); else setDi(di + 1); };
  return <>
    <Head tag={`${data.tag}${data.docs.length > 1 ? ` · ${di + 1}/${data.docs.length}` : ''}`} title={doc.heading} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="flex flex-col gap-1">
        <DocView key={di} doc={doc} found={found} tap={tap} setHover={setHover} />
        <div className="h-6 truncate font-mono text-xs text-muted">{hover ? <>↳ нақты адрес: <span className="text-gold">{hover}</span></> : doc.kind !== 'log' ? 'Кеңес: сілтеменің үстіне тінтуірді апарсаң (баспай), нақты адресі осында көрінеді.' : ''}</div>
      </div>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-white/90">{doc.intro}</p>
        {doc.need > 0 && <div className="flex flex-wrap items-center gap-2"><Search size={16} className="text-cyan" /><span className="text-sm text-muted">Белгілер: {found.length}/{doc.need}</span>
          {allSpots.map(s => <Tag key={s} color={found.includes(s) ? '#f472b6' : '#475569'}>{found.includes(s) ? doc.labels[s] ?? s : '???'}</Tag>)}</div>}
        {stage === 'question' && doc.question && <div className="flex flex-col gap-2"><b className="text-lg">{doc.question.q}</b>{doc.question.options.map((o, k) =>
          <button key={k} className="btn cut-sm pe justify-start px-4 py-3 text-left" onClick={() => { if (judge(o.ok, o.why)) setAnswered(true); }}>{o.text}</button>)}</div>}
        <Feedback fb={fb} />
        <div className="mt-auto flex justify-end"><Btn kind="primary" disabled={stage !== 'done'} onClick={next}>{lastDoc ? 'Тергеуді аяқтау' : 'Келесі құжат'} <ChevronRight size={18} /></Btn></div>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ witness
export type WitnessData = { title: string; intro: string; people: { name: string; role: string; color: string; statement: string; questions: { q: string; a: string }[]; truthful: boolean; why: string }[] };
export function WitnessGame({ data }: { data: WitnessData }) {
  const { m, fb, judge } = useMistakes(); const [asked, setAsked] = useState<Record<string, boolean>>({}), [solved, setSolved] = useState(false);
  const enough = Object.keys(asked).length >= Math.min(3, data.people.reduce((a, p) => a + p.questions.length, 0));
  return <>
    <Head tag="Куәгерлерден жауап алу" title={data.title} right={<Mist n={m} />} />
    <div className="scroll min-h-0 flex-1 p-4 sm:p-5">
      <p className="mt-0 text-white/90">{data.intro}</p>
      <div className="grid gap-3 md:grid-cols-3">{data.people.map((p, i) => <div key={i} className="cut flex flex-col gap-2 border border-white/15 bg-white/5 p-3">
        <div className="flex items-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-full border-2 text-lg font-black" style={{ borderColor: p.color, color: p.color }}>{p.name[0]}</span><div><b>{p.name}</b><div className="text-xs text-muted">{p.role}</div></div></div>
        <div className="rounded-md bg-black/30 p-2 text-sm italic">«{p.statement}»</div>
        {p.questions.map((q, k) => { const key = `${i}-${k}`; return asked[key]
          ? <div key={k} className="text-sm"><span className="text-cyan">— {q.q}</span><br /><span className="text-white/90">— {q.a}</span></div>
          : <button key={k} className="btn cut-sm pe justify-start px-3 py-2 text-left text-sm" onClick={() => { sfx('click'); setAsked(a => ({ ...a, [key]: true })); }}><MessageCircle size={14} className="shrink-0" />{q.q}</button>; })}
        <Btn kind="primary" className="mt-auto py-1.5 text-sm" disabled={!enough || solved} onClick={() => { if (judge(p.truthful, p.why)) setSolved(true); }}>Шындықты осы айтып тұр</Btn>
      </div>)}</div>
      {!enough && <p className="text-sm text-muted"><Info size={14} className="inline" /> Алдымен кемінде үш сұрақ қой — сосын шешім қабылда.</p>}
      <div className="mt-3"><Feedback fb={fb} /></div>
    </div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3"><Btn kind="primary" disabled={!solved} onClick={() => done(m)}>Жалғастыру <ChevronRight size={18} /></Btn></footer>
  </>;
}

// ------------------------------------------------------------------------------------------------ password
export type PasswordData = { mode: 'build' | 'type'; title: string; intro: string; bricks?: { text: string; kind: 'word' | 'digit' | 'symbol' | 'trap'; why?: string }[]; tips: string[] };
const COMMON = ['123456', 'qwerty', 'password', 'парол', 'құпия', 'admin', 'iloveyou', '111111', 'abc', 'almaty', 'алматы', 'kazakhstan', 'qazaqstan', 'football', 'dragon', 'monkey', 'aru', 'aidos'];
/** rough guesses-per-second model: a fast offline attack (10¹⁰/s); dictionary words, years and keyboard runs cost little */
export function crackSeconds(pw: string): number {
  if (!pw) return 0;
  const low = pw.toLowerCase(); let bits = 0;
  const words = low.split(/[^a-zа-яәіңғүұқөһ]+/i).filter(Boolean);
  const pool = (/[a-zа-яәіңғүұқөһ]/.test(pw) ? 26 + 9 : 0) + (/[A-ZА-ЯӘІҢҒҮҰҚӨҺ]/.test(pw) ? 26 : 0) + (/\d/.test(pw) ? 10 : 0) + (/[^\p{L}\d]/u.test(pw) ? 20 : 0);
  bits = pw.length * Math.log2(Math.max(pool, 10));
  if (COMMON.some(c => low.includes(c))) bits = Math.min(bits, 12 + Math.max(0, pw.length - 8) * 2);
  if (/(19|20)\d\d/.test(pw)) bits -= 8;
  if (/(.)\1\1/.test(pw)) bits -= 6;
  if (/^(?:[a-zа-я]+)(?:\d{1,4})$/i.test(pw) && words.length === 1) bits = Math.min(bits, 26);
  if (words.length >= 3 && pw.length >= 14) bits = Math.max(bits, 22 * words.length);
  return Math.pow(2, Math.max(0, bits)) / 1e10;
}
export function humanTime(s: number): string {
  if (s < 1) return 'бір сәтте'; if (s < 60) return `${Math.round(s)} секунд`; if (s < 3600) return `${Math.round(s / 60)} минут`; if (s < 86400) return `${Math.round(s / 3600)} сағат`;
  if (s < 31557600) return `${Math.round(s / 86400)} күн`; const y = s / 31557600; if (y < 1000) return `${Math.round(y)} жыл`; if (y < 1e6) return `${Math.round(y / 1000)} мың жыл`; if (y < 1e9) return `${Math.round(y / 1e6)} миллион жыл`; return 'миллиард жылдан көп';
}
export function PasswordGame({ data }: { data: PasswordData }) {
  const { m, fb, judge } = useMistakes(); const [parts, setParts] = useState<string[]>([]), [typed, setTyped] = useState(''), [ok, setOk] = useState(false);
  const pw = data.mode === 'build' ? parts.join('-') : typed;
  const secs = crackSeconds(pw), years = secs / 31557600;
  const level = Math.max(0, Math.min(4, pw.length === 0 ? 0 : years > 100 ? 4 : years > 1 ? 3 : secs > 86400 ? 2 : 1));
  const words = parts.filter(p => data.bricks?.find(b => b.text === p)?.kind === 'word').length;
  const goal = data.mode === 'build' ? words >= 3 && parts.some(p => /\d|[^\p{L}\d]/u.test(p)) && level >= 4 : pw.length >= 12 && years >= 100;
  const add = (b: NonNullable<PasswordData['bricks']>[number]) => {
    if (ok) return;
    if (b.kind === 'trap') { judge(false, b.why ?? 'Бұл — әлсіз «қағаз есік». Оны бұзушы бірінші болып тексереді.'); return; }
    sfx('click'); setParts(p => p.length >= 6 ? p : [...p, b.text]);
  };
  const check = () => { if (goal) { judge(true, data.mode === 'build' ? 'Қамал бекем! Ұзын сөз-фраза + сан не таңба — бұзу үшін ғасырлар керек.' : `Тамаша! Бұзуға шамамен ${humanTime(secs)} кетеді.`); setOk(true); }
    else judge(false, data.mode === 'build' ? 'Әлі әлсіз: кемінде 3 сөз және бір сан не таңба қос.' : 'Әлі тез бұзылады: кемінде 12 таңба, бірнеше сөз, сөздікте жоқ тіркес керек.'); };
  const towers = [0, 1, 2, 3].map(i => i < level);
  return <>
    <Head tag={data.mode === 'build' ? 'Құпиясөз құрастырушы' : 'Бұзушының уақыты'} title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-5 p-4 sm:p-5 md:grid-cols-[1fr_280px]">
      <div className="flex flex-col gap-3">
        <p className="m-0 text-white/90">{data.intro}</p>
        {data.mode === 'build' ? <>
          <div className="flex flex-wrap gap-2">{data.bricks!.map((b, k) => <button key={k} disabled={ok} onClick={() => add(b)}
            className={`btn cut-sm pe px-3 py-2 font-mono text-base ${b.kind === 'word' ? 'border-cyan/50' : b.kind === 'trap' ? 'border-white/20' : 'border-gold/50 text-gold'}`}>{b.text}</button>)}</div>
          <div className="cut-sm flex min-h-14 flex-wrap items-center gap-1.5 border border-cyan/40 bg-black/30 p-2 font-mono text-lg">{parts.length ? parts.map((p, k) => <span key={k} className="rounded bg-cyan/15 px-2 py-1">{p}</span>) : <span className="text-muted">Кірпіштерді бас — құпиясөз осында жиналады</span>}
            {parts.length > 0 && !ok && <button className="btn cut-sm pe ml-auto h-8 px-2 text-xs" onClick={() => setParts(p => p.slice(0, -1))}>Өшіру</button>}</div>
        </> : <input autoFocus disabled={ok} value={typed} onChange={e => setTyped(e.target.value)} placeholder="Құпиясөз-фраза ойлап тап (өз шын құпиясөзіңді жазба!)" className="cut-sm border border-cyan/40 bg-black/40 px-4 py-3 font-mono text-lg outline-none focus:border-cyan" aria-label="Құпиясөз" />}
        <div className="cut-sm border border-white/15 bg-white/5 p-3"><div className="flex items-center gap-2 text-sm text-muted"><Timer size={16} className="text-pink" />Бұзушыға керек уақыт:</div>
          <div className="mt-1 text-2xl font-black" style={{ color: ['#f43f5e', '#f43f5e', '#fbbf24', '#a3e635', '#4ade80'][level] }}>{pw ? humanTime(secs) : '—'}</div>
          <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map(i => <span key={i} className="h-2 flex-1" style={{ background: i < level ? ['#f43f5e', '#fbbf24', '#a3e635', '#4ade80'][level - 1] : '#ffffff20' }} />)}</div></div>
        <Feedback fb={fb} />
      </div>
      <div className="flex flex-col gap-3">
        <div className="cut grid h-40 grid-cols-4 items-end gap-1.5 border border-violet/40 bg-[radial-gradient(circle_at_50%_100%,#2a1f5a,#0a0d22)] p-3" aria-label={`Қамал деңгейі ${level}/4`}>
          {towers.map((on, i) => <motion.div key={i} animate={{ height: on ? `${45 + i * 15}%` : '8%' }} transition={{ type: 'spring', stiffness: 160, damping: 14 }} className="flex items-start justify-center rounded-t-sm" style={{ background: on ? 'linear-gradient(#67e8f9,#7c3aed)' : '#ffffff18' }}>{on && <Castle size={16} className="mt-1 text-white" />}</motion.div>)}</div>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">{data.tips.map((t, k) => <li key={k} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-cyan" />{t}</li>)}</ul>
        <div className="mt-auto flex flex-col gap-2"><Btn kind="primary" disabled={ok || !pw} onClick={check}><ShieldAlert size={18} />Құлыпты тексеру</Btn>
          <Btn disabled={!ok} onClick={() => done(m)}>Жалғастыру <ChevronRight size={18} /></Btn></div>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ order
export type OrderData = { title: string; intro: string; steps: { text: string; why: string }[] };
export function OrderGame({ data }: { data: OrderData }) {
  const { m, fb, judge } = useMistakes(); const [got, setGot] = useState<number[]>([]);
  const shuffled = useMemo(() => data.steps.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5) || a - b), [data]);
  const pick = (i: number) => { const want = got.length; if (i === want) { setGot(g => [...g, i]); judge(true, data.steps[i].why); } else judge(false, `Бұл қадам кейінірек. Алдымен: не істеу керек екенін ойла — ${data.steps[want].why}`); };
  return <>
    <Head tag="Дұрыс ретпен" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 md:grid-cols-2">
      <div className="flex flex-col gap-2"><p className="m-0 text-white/90">{data.intro}</p>{shuffled.map(i => <button key={i} disabled={got.includes(i)} onClick={() => pick(i)}
        className={`btn cut-sm pe justify-start px-4 py-3 text-left ${got.includes(i) ? 'opacity-35' : ''}`}><ArrowRight size={16} className="shrink-0 text-cyan" />{data.steps[i].text}</button>)}</div>
      <div className="flex flex-col gap-2"><b className="text-violet">Сенің жоспарың:</b>{data.steps.map((s, k) => <div key={k} className={`cut-sm flex items-center gap-3 border p-2.5 ${k < got.length ? 'border-green-400/60 bg-green-400/10' : 'border-white/10 text-muted'}`}>
        <span className="grad-bg grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black">{k + 1}</span>{k < got.length ? s.text : '…'}</div>)}<Feedback fb={fb} /></div>
    </div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3"><Btn kind="primary" disabled={got.length < data.steps.length} onClick={() => done(m)}>Дайын <ChevronRight size={18} /></Btn></footer>
  </>;
}

// ------------------------------------------------------------------------------------------------ chat
type ChatNode = { them: string[]; choices: { text: string; ok: boolean; why: string; reply?: string; next?: string }[] };
export type ChatData = { title: string; intro: string; chats: { contact: string; sub: string; color: string; start: string; nodes: Record<string, ChatNode> }[] };
export function ChatGame({ data }: { data: ChatData }) {
  const { m, fb, setFb, judge } = useMistakes();
  const [ci, setCi] = useState(0), [node, setNode] = useState(data.chats[0].start), [log, setLog] = useState<{ me: boolean; text: string }[]>(data.chats[0].nodes[data.chats[0].start].them.map(t => ({ me: false, text: t })));
  const [gone, setGone] = useState<string[]>([]), [ended, setEnded] = useState(false);
  const chat = data.chats[ci], n = chat.nodes[node], box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [log]);
  const choose = (c: ChatNode['choices'][number], k: number) => {
    setLog(l => [...l, { me: true, text: c.text }]);
    if (!judge(c.ok, c.why)) { setGone(g => [...g, `${node}-${k}`]); if (c.reply) setLog(l => [...l, { me: false, text: c.reply! }]); return; }
    const add: { me: boolean; text: string }[] = c.reply ? [{ me: false, text: c.reply }] : [];
    if (c.next) { add.push(...chat.nodes[c.next].them.map(t => ({ me: false, text: t }))); setNode(c.next); } else setEnded(true);
    setLog(l => [...l, ...add]);
  };
  const nextChat = () => { const c2 = data.chats[ci + 1]; setFb(null); setCi(ci + 1); setNode(c2.start); setEnded(false); setGone([]); setLog(c2.nodes[c2.start].them.map(t => ({ me: false, text: t }))); };
  const last = ci === data.chats.length - 1;
  return <>
    <Head tag={`Чат · ${ci + 1}/${data.chats.length}`} title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-4 p-4 sm:p-5 md:grid-cols-[320px_1fr]">
      <div className="mx-auto flex h-[430px] w-[310px] flex-col rounded-[30px] border-4 border-[#2a3466] bg-[#060a1c] p-3 shadow-[0_0_40px_#7c3aed44]">
        <div className="flex items-center gap-2 border-b border-white/10 pb-2"><span className="grid h-9 w-9 place-items-center rounded-full font-black" style={{ background: chat.color + '33', color: chat.color }}>{chat.contact[0]}</span><div><b>{chat.contact}</b><div className="text-[11px] text-muted">{chat.sub}</div></div></div>
        <div ref={box} className="scroll flex min-h-0 flex-1 flex-col gap-1.5 py-2">{log.map((l, k) => <motion.div key={k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] leading-snug ${l.me ? 'self-end rounded-br-sm bg-cyan/25' : 'self-start rounded-tl-sm bg-[#1a2350]'}`}>{l.text}</motion.div>)}</div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="m-0 text-white/90">{data.intro}</p>
        {!ended && n.choices.map((c, k) => gone.includes(`${node}-${k}`) ? null : <button key={k} className="btn cut-sm pe justify-start px-4 py-3 text-left" onClick={() => choose(c, k)}>{c.text}</button>)}
        <Feedback fb={fb} />
        <div className="mt-auto flex justify-end">{ended && (last ? <Btn kind="primary" onClick={() => done(m)}>Аяқтау <Check size={18} /></Btn> : <Btn kind="primary" onClick={nextChat}>Келесі хабар <ChevronRight size={18} /></Btn>)}</div>
      </div>
    </div>
  </>;
}

// ------------------------------------------------------------------------------------------------ identify
export type IdentifyData = { title: string; intro: string; suspects: { name: string; color: string }[]; questions: { q: string; answers: string[] }[]; real: number; why: string; wrong: string };
export function IdentifyGame({ data }: { data: IdentifyData }) {
  const { m, fb, judge } = useMistakes(); const [asked, setAsked] = useState<number[]>([]), [solved, setSolved] = useState(false);
  return <>
    <Head tag="Нағызын тап" title={data.title} right={<Mist n={m} />} />
    <div className="scroll min-h-0 flex-1 p-4 sm:p-5">
      <p className="mt-0 text-white/90">{data.intro}</p>
      <div className="mb-3 flex flex-wrap gap-2">{data.questions.map((q, k) => <button key={k} disabled={asked.includes(k)} onClick={() => { sfx('click'); setAsked(a => [...a, k]); }}
        className={`btn cut-sm pe px-3 py-2 text-left text-sm ${asked.includes(k) ? 'opacity-40' : ''}`}><MessageCircle size={14} />{q.q}</button>)}</div>
      <div className="grid gap-3 md:grid-cols-3">{data.suspects.map((s, i) => <div key={i} className="cut flex flex-col gap-2 border border-white/15 bg-white/5 p-3">
        <div className="flex items-center gap-2"><span className="grid h-11 w-11 place-items-center rounded-full border-2 font-black" style={{ borderColor: s.color, color: s.color }}>{i + 1}</span><b>{s.name}</b></div>
        {asked.map(k => <div key={k} className="text-sm"><span className="text-cyan">{data.questions[k].q}</span><br />— {data.questions[k].answers[i]}</div>)}
        <Btn kind="primary" className="mt-auto py-1.5 text-sm" disabled={!asked.length || solved} onClick={() => { if (judge(i === data.real, i === data.real ? data.why : data.wrong)) setSolved(true); }}>Бұл — нағыз</Btn></div>)}</div>
      <div className="mt-3"><Feedback fb={fb} /></div>
    </div>
    <footer className="flex justify-end border-t border-cyan/20 px-5 py-3"><Btn kind="primary" disabled={!solved} onClick={() => done(m)}>Жалғастыру <ChevronRight size={18} /></Btn></footer>
  </>;
}

// ------------------------------------------------------------------------------------------------ hack
export type HackData = { title: string; intro: string; rounds: number[] };
const GLYPHS = ['◆', '▲', '●', '■', '✚', '⬢'], PAD = ['#22d3ee', '#f472b6', '#fbbf24', '#a78bfa', '#4ade80', '#fb7185'];
export function HackGame({ data }: { data: HackData }) {
  const { m, fb, setFb, judge } = useMistakes();
  const [round, setRound] = useState(0), [seq, setSeq] = useState<number[]>([]), [show, setShow] = useState(-1), [input, setInput] = useState<number[]>([]), [phase, setPhase] = useState<'watch' | 'play' | 'won'>('watch');
  const make = (len: number) => Array.from({ length: len }, (_, i) => (i * 5 + len * 3 + round * 7 + Math.floor(Math.random() * 6)) % 6);
  const play = (s: number[]) => { setPhase('watch'); setInput([]); let i = 0; const tick = () => { if (i >= s.length * 2) { setShow(-1); setPhase('play'); return; } setShow(i % 2 === 0 ? s[i / 2] : -1); if (i % 2 === 0) sfx('hover'); i++; setTimeout(tick, i % 2 ? 560 : 200); }; setTimeout(tick, 500); };
  useEffect(() => { const s = make(data.rounds[round]); setSeq(s); play(s); }, [round]);
  const press = (k: number) => {
    if (phase !== 'play') return; const want = seq[input.length];
    if (k !== want) { judge(false, 'MASK-тың қорғанысы қате сигналды бұғаттады. Тізбекті тағы бір рет көр.'); play(seq); return; }
    const nx = [...input, k]; setInput(nx); sfx('click');
    if (nx.length === seq.length) { if (round === data.rounds.length - 1) { setPhase('won'); judge(true, 'Ядро ашылды! Мұнара енді «СЕНІМ» торабына бағынады.'); } else { setFb({ ok: true, why: `${round + 1}-қабат бұзылды. Келесі қабат ұзынырақ.` }); sfx('reward'); setRound(round + 1); } }
  };
  return <>
    <Head tag="Мұнара ядросы · хакерлік тапсырма" title={data.title} right={<Mist n={m} />} />
    <div className="scroll grid min-h-0 flex-1 gap-5 p-4 sm:p-5 md:grid-cols-[1fr_260px]">
      <div className="flex flex-col items-center gap-4">
        <p className="m-0 self-start text-white/90">{data.intro}</p>
        <div className="grid grid-cols-3 gap-3">{GLYPHS.map((g, k) => <button key={k} onClick={() => press(k)} aria-label={`Сигнал ${k + 1}`}
          className="pe grid h-24 w-24 place-items-center rounded-xl border-2 text-4xl font-black transition-transform active:scale-95"
          style={{ borderColor: PAD[k], color: show === k ? '#060a20' : PAD[k], background: show === k ? PAD[k] : PAD[k] + '14', boxShadow: show === k ? `0 0 34px ${PAD[k]}` : 'none' }}>{g}</button>)}</div>
        <div className="text-sm text-muted">{phase === 'watch' ? 'Қара: ядро сигнал тізбегін көрсетіп жатыр…' : phase === 'play' ? `Енді қайтала: ${input.length}/${seq.length}` : 'Ядро бұзылды!'}</div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2"><Cpu className="text-cyan" /><b>Қорғаныс қабаттары</b></div>
        {data.rounds.map((r, k) => <div key={k} className={`cut-sm flex items-center justify-between border p-2.5 text-sm ${k < round || phase === 'won' ? 'border-green-400/60 bg-green-400/10' : k === round ? 'border-cyan/60 bg-cyan/10' : 'border-white/10 text-muted'}`}>
          <span>{k + 1}-қабат</span><span>{r} сигнал</span>{(k < round || phase === 'won') && <Check size={16} className="text-green-400" />}</div>)}
        <Feedback fb={fb} />
        <Btn kind="primary" className="mt-auto" disabled={phase !== 'won'} onClick={() => done(m)}>Мұнараны қайтару <ChevronRight size={18} /></Btn>
      </div>
    </div>
  </>;
}

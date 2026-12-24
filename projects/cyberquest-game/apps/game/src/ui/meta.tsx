// M10 meta screens: achievements + certificates (Profile), city leaderboard and friends, the teacher / parent class view
// and server mail. Server data comes from the local API (apps/server); guests and the demo see an explanation instead.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen, Check, Star, Shield, KeyRound, Gem, Mic, Eye, Heart, Scale, Trophy, Layers, RadioTower, Swords, Target, Zap, Crosshair,
  TrendingUp, Flame, Users, Map as MapIcon, Music, Search, Gift, BadgeCheck, Crown, Lock, UserPlus, X, Circle, Printer, Download, Copy, RefreshCw, GraduationCap,
  type LucideIcon,
} from 'lucide-react';
import { useGame, api } from '../app/store';
import { content } from '../app/content';
import { ACHIEVEMENTS, ACH_GROUPS, progressOf } from '../app/achievements';
import { certificateData, hasCertificate } from '../app/certificate';
import { printCertificate, saveCertificate } from './story/Games3';
import { Btn, Modal, Tag } from './kit';
import { sfx } from '../app/audio';

const ICON: Record<string, LucideIcon> = {
  book: BookOpen, check: Check, star: Star, shield: Shield, key: KeyRound, gem: Gem, mic: Mic, eye: Eye, heart: Heart, scale: Scale, trophy: Trophy,
  layers: Layers, radio: RadioTower, swords: Swords, target: Target, zap: Zap, crosshair: Crosshair, trending: TrendingUp, flame: Flame, users: Users,
  map: MapIcon, music: Music, search: Search, gift: Gift, badge: BadgeCheck, crown: Crown,
};
const Seg = <T extends string>({ value, onChange, opts }: { value: T; onChange: (v: T) => void; opts: [T, string][] }) => (
  <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">{opts.map(([id, l]) => <button key={id} role="tab" aria-selected={value === id} className={`btn cut-sm pe px-3 py-1.5 text-sm ${value === id ? 'btn-primary' : ''}`} onClick={() => { sfx('click'); onChange(id); }}>{l}</button>)}</div>);
const Note = ({ children }: { children: ReactNode }) => <div className="cut-sm border border-dashed border-white/25 p-4 text-center text-sm text-muted">{children}</div>;
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return t === 0 ? 'әлі кірмеген' : m < 2 ? 'қазір' : m < 60 ? `${m} мин бұрын` : m < 1440 ? `${Math.round(m / 60)} сағ бұрын` : `${Math.round(m / 1440)} күн бұрын`; };

/** points shown to players without an account — the same formula the server uses (apps/server pointsOf) */
export function localPoints() {
  const p = useGame.getState().profile; let stars = 0;
  for (const t of Object.values(p.chapters)) for (const v of Object.values(t?.stars ?? {})) stars += Math.min(3, v);
  return Math.min(stars, 90) * 100 + Math.min(p.evidence.length, 10) * 150 + Math.min(p.codexRead.length, 10) * 40 + p.achievements.length * 25 + Math.max(0, p.level - 1) * 20;
}

// ------------------------------------------------------------------------------------------ achievements (Profile)
export function AchievementsSection() {
  const p = useGame(s => s.profile), [group, setGroup] = useState<string>('all');
  const got = ACHIEVEMENTS.filter(a => p.achievements.includes(a.id)).length;
  const list = ACHIEVEMENTS.filter(a => group === 'all' || a.group === group);
  return <section>
    <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 text-lg font-bold text-violet">Жетістіктер</h3><Tag color="#fbbf24">{got} / {ACHIEVEMENTS.length}</Tag></div>
    <Seg value={group} onChange={setGroup} opts={[['all', 'Барлығы'], ...Object.entries(ACH_GROUPS) as [string, string][]]} />
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{list.map(a => {
      const own = p.achievements.includes(a.id), [v, g] = progressOf(p, a.cond), I = ICON[a.icon] ?? Trophy;
      return <div key={a.id} className={`cut-sm flex gap-3 border p-2.5 ${own ? 'border-gold/60 bg-gold/10' : 'border-white/15 bg-white/5'}`} data-ach={a.id}>
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${own ? 'bg-gold/25 text-gold shadow-[0_0_14px_#fbbf2466]' : 'bg-white/10 text-white/35'}`}>{own ? <I size={22} /> : <Lock size={18} />}</div>
        <div className="min-w-0 flex-1"><div className="text-sm font-bold leading-tight">{a.name}</div><div className="text-xs text-muted">{a.desc}</div>
          {!own && <div className="mt-1 flex items-center gap-2"><div className="h-1 flex-1 bg-white/10"><div className="grad-bg h-full" style={{ width: `${Math.min(100, v / g * 100)}%` }} /></div><span className="text-[10px] tabular-nums text-muted">{Math.min(v, g)}/{g}</span></div>}
          {own && <div className="text-xs text-gold">+{a.reward.diamonds ?? 0} алмаз · алынды</div>}</div>
      </div>; })}</div>
  </section>;
}

// ------------------------------------------------------------------------------------------ certificates (Profile)
export function CertificatesSection() {
  const p = useGame(s => s.profile), [busy, setBusy] = useState(false);
  const tiers = content.tiers.filter(t => hasCertificate(p, t.id));
  const run = async (tier: number, how: 'print' | 'png') => { setBusy(true); try { const d = await certificateData(tier); if (how === 'print') printCertificate(d); else saveCertificate(d); } finally { setBusy(false); } };
  return <section>
    <h3 className="mb-2 mt-5 text-lg font-bold text-violet">Сертификаттар</h3>
    {!tiers.length ? <Note>Сертификат 10-бөлімді («Бетперденің ар жағында») аяқтағанда беріледі.</Note> :
      <div className="grid gap-2 sm:grid-cols-3">{tiers.map(t => <div key={t.id} className="cut-sm border border-gold/60 bg-gold/10 p-3">
        <div className="flex items-center gap-2 font-bold text-gold"><GraduationCap size={18} />{t.name}</div><div className="text-xs text-muted">Киберқауіпсіздік курсы · 10 дағды</div>
        <div className="mt-2 flex gap-1.5"><Btn className="px-2 py-1 text-xs" disabled={busy} onClick={() => run(t.id, 'print')}><Printer size={14} />PDF</Btn><Btn className="px-2 py-1 text-xs" disabled={busy} onClick={() => run(t.id, 'png')}><Download size={14} />PNG</Btn></div>
      </div>)}</div>}
  </section>;
}

// ------------------------------------------------------------------------------------------ leaderboard + friends
type Row = { rank: number; id: number; nickname: string; tier: number; points: number; me: boolean };
type Friend = { id: number; nickname: string; tier: number; points: number; online: boolean };

export function Social() {
  const { user } = useGame(), [tab, setTab] = useState<'board' | 'friends'>('board');
  const account = user?.mode === 'account' && user.role !== 'teacher';
  return <Modal title="Рейтинг пен достар" subtitle="Ұпай серверде есептеледі: жұлдыздар, дәлелдер, сабақтар, жетістіктер, деңгей. Тек лақап ат көрінеді.">
    <Seg value={tab} onChange={setTab} opts={[['board', 'Қала рейтингі'], ['friends', 'Достар']]} />
    {!account ? <div className="flex flex-col gap-3">
      <div className="cut flex items-center gap-3 border border-white/15 bg-white/5 p-3"><Trophy className="text-gold" size={30} /><div><div className="font-bold">{useGame.getState().profile.nickname}</div><div className="text-sm text-muted">Сенің ұпайың: <b className="text-gold">{localPoints()}</b></div></div></div>
      <Note>{user?.role === 'teacher' ? 'Мұғалім аккаунты рейтингке қатыспайды. Сынып нәтижесі «Сынып» бетінде.' : 'Рейтинг пен достар тек аккаунтпен ашылады (қонақ пен демо прогресі серверге жіберілмейді). Тіркелсең, қонақ прогресі аккаунтқа көшеді.'}</Note>
    </div> : tab === 'board' ? <Board /> : <Friends />}
  </Modal>;
}

function Board() {
  const { user } = useGame(), [scope, setScope] = useState<'all' | 'week' | 'friends' | 'class'>('all');
  const [data, setData] = useState<{ rows: Row[]; me: Row | null; total: number; note?: string } | null>(null), [err, setErr] = useState('');
  const load = () => { setErr(''); api<{ rows: Row[]; me: Row | null; total: number; note?: string }>(`/leaderboard?scope=${scope}`).then(setData).catch(e => setErr(e.message)); };
  useEffect(load, [scope]);
  const tierName = (t: number) => content.tiers.find(x => x.id === t)?.name ?? '';
  return <div>
    <div className="flex flex-wrap items-start justify-between gap-2"><Seg value={scope} onChange={setScope} opts={[['all', 'Барлық уақыт'], ['week', 'Осы апта'], ['friends', 'Достар'], ...(user?.classCode ? [['class', 'Сынып']] as [typeof scope, string][] : [])]} />
      <Btn className="px-2 py-1 text-xs" onClick={load}><RefreshCw size={14} />Жаңарту</Btn></div>
    {err ? <Note>{err}</Note> : !data ? <Note>Жүктелуде…</Note> : !data.rows.length ? <Note>{data.note ?? 'Әзірге ешкім жоқ.'}</Note> :
      <ol className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Рейтинг">{data.rows.map(r => (
        <li key={r.id} className={`cut-sm flex items-center gap-3 border px-3 py-2 ${r.me ? 'border-cyan bg-cyan/15' : 'border-white/10 bg-white/5'}`}>
          <span className={`w-8 text-center text-lg font-black ${r.rank === 1 ? 'text-gold' : r.rank === 2 ? 'text-white/80' : r.rank === 3 ? 'text-[#d97706]' : 'text-muted'}`}>{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span>
          <span className="flex-1 font-bold">{r.nickname}{r.me && <span className="ml-2 text-xs text-cyan">(сен)</span>}</span><span className="text-xs text-muted">{tierName(r.tier)}</span>
          <span className="w-20 text-right font-black tabular-nums text-gold">{r.points}</span></li>))}</ol>}
    {data?.me && data.me.rank > 50 && <div className="cut-sm mt-2 border border-cyan bg-cyan/15 px-3 py-2 text-sm">Сенің орның: <b>{data.me.rank}</b> / {data.total} · {data.me.points} ұпай</div>}
    {scope === 'week' && <p className="mt-2 text-xs text-muted">Апталық жарыс дүйсенбіде басталады: осы аптада жинаған ұпайың.</p>}
  </div>;
}

function Friends() {
  const { toast, addStat, profile } = useGame();
  const [data, setData] = useState<{ friends: Friend[]; incoming: { id: number; nickname: string }[]; outgoing: { id: number; nickname: string }[] } | null>(null);
  const [nick, setNick] = useState(''), [err, setErr] = useState('');
  const load = () => api<NonNullable<typeof data>>('/friends').then(d => {
    setData(d); // the «Бірге күштіміз» badge counts accepted friends
    if (d.friends.length > (profile.stats.friends || 0)) addStat('friends', d.friends.length - (profile.stats.friends || 0));
  }).catch(e => setErr(e.message));
  useEffect(() => { void load(); }, []);
  const add = async () => { setErr(''); try { const r = await api<{ status: string }>('/friends', 'POST', { nickname: nick.trim() }); toast(r.status === 'ok' ? `${nick} енді досың!` : `${nick} ойыншыға сұраныс жіберілді`, 'ok'); setNick(''); void load(); } catch (e: any) { setErr(e.message); } };
  const act = async (path: string, method: string) => { try { await api(path, method); void load(); } catch (e: any) { setErr(e.message); } };
  if (!data) return <Note>{err || 'Жүктелуде…'}</Note>;
  return <div className="flex flex-col gap-3">
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (nick.trim().length >= 2) void add(); }}>
      <input className="field cut-sm flex-1" value={nick} onChange={e => setNick(e.target.value)} maxLength={20} placeholder="Досыңның лақап аты" aria-label="Досыңның лақап аты" />
      <Btn kind="primary" type="submit" disabled={nick.trim().length < 2}><UserPlus size={16} />Қосу</Btn></form>
    {err && <p role="alert" className="m-0 border-l-2 border-pink bg-pink/10 px-3 py-2 text-sm text-pink">{err}</p>}
    {data.incoming.length > 0 && <div><div className="mb-1 text-sm font-bold text-gold">Саған сұраныс</div>{data.incoming.map(f => <div key={f.id} className="cut-sm mb-1 flex items-center gap-2 border border-gold/50 bg-gold/10 px-3 py-2">
      <span className="flex-1 font-bold">{f.nickname}</span><Btn kind="gold" className="px-2 py-1 text-xs" onClick={() => act(`/friends/${f.id}/accept`, 'POST')}><Check size={14} />Қабылдау</Btn><Btn className="px-2 py-1 text-xs" onClick={() => act(`/friends/${f.id}`, 'DELETE')}><X size={14} />Жоқ</Btn></div>)}</div>}
    <div><div className="mb-1 text-sm font-bold text-cyan">Достар · {data.friends.length}</div>
      {!data.friends.length ? <Note>Әзірге дос жоқ. Сыныптасыңның лақап атын жазып қос.</Note> : data.friends.map(f => <div key={f.id} className="cut-sm mb-1 flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-2">
        <Circle size={10} className={f.online ? 'fill-green-400 text-green-400' : 'text-white/30'} aria-label={f.online ? 'желіде' : 'желіде емес'} />
        <span className="flex-1 font-bold">{f.nickname}</span><span className="text-xs text-muted">{f.online ? 'желіде' : 'желіде емес'}</span><span className="w-16 text-right text-sm font-bold text-gold">{f.points}</span>
        <button className="pe text-muted hover:text-pink" aria-label={`${f.nickname} — достан шығару`} onClick={() => act(`/friends/${f.id}`, 'DELETE')}><X size={16} /></button></div>)}</div>
    {data.outgoing.length > 0 && <div className="text-xs text-muted">Жауап күтуде: {data.outgoing.map(f => f.nickname).join(', ')}</div>}
    <p className="m-0 text-xs text-muted">Қауіпсіздік: тек нақты танитын адамыңды қос. Ойында жеке хабар жоқ — тек лақап ат пен ұпай көрінеді.</p>
  </div>;
}

// ------------------------------------------------------------------------------------------ teacher / parent view
type Student = { id: number; nickname: string; tier: number; points: number; lastSeen: number; online: boolean; stars: Record<string, number>; codexRead: string[]; evidence: number; playMinutes: number; level: number; achievements: number; certificate: boolean };

export function TeacherPanel() {
  const [data, setData] = useState<{ code: string; students: Student[] } | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState<number | null>(null);
  const { toast } = useGame();
  const load = () => { setErr(''); api<{ code: string; students: Student[] }>('/teacher/class').then(setData).catch(e => setErr(e.message)); };
  useEffect(load, []);
  const chapters = content.chapters;
  return <Modal title="Сынып · мұғалім / ата-ана" subtitle="Тек осы кодпен тіркелген оқушылар көрінеді. Пошта мен жеке дерек көрсетілмейді.">
    {err ? <Note>{err}</Note> : !data ? <Note>Жүктелуде…</Note> : <>
      <div className="cut mb-4 flex flex-wrap items-center gap-3 border border-cyan/50 bg-cyan/10 p-3">
        <div className="flex-1"><div className="text-xs uppercase tracking-wider text-muted">Сынып коды</div><div className="text-3xl font-black tracking-widest text-cyan" data-class-code>{data.code}</div>
          <div className="text-xs text-muted">Оқушылар тіркелгенде «Сынып коды» жолына осыны жазады.</div></div>
        <Btn onClick={() => { void navigator.clipboard?.writeText(data.code).then(() => toast('Код көшірілді', 'ok')).catch(() => {}); }}><Copy size={16} />Көшіру</Btn>
        <Btn onClick={load}><RefreshCw size={16} />Жаңарту</Btn></div>
      {!data.students.length ? <Note>Әзірге оқушы жоқ.</Note> : <>
        <div className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
          ['Оқушылар', String(data.students.length)], ['Финалды өтті', String(data.students.filter(s => s.certificate).length)],
          ['Орташа бөлім', (data.students.reduce((a, s) => a + Object.values(s.stars).filter(v => v > 0).length, 0) / data.students.length).toFixed(1)],
          ['Желіде', String(data.students.filter(s => s.online).length)]].map(([k, v]) => <div key={k} className="cut-sm border border-white/15 bg-white/5 p-2.5"><div className="text-xs text-muted">{k}</div><div className="text-xl font-black">{v}</div></div>)}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm" aria-label="Оқушылар прогресі"><thead><tr className="text-left text-xs text-muted">
          <th className="py-1.5">Оқушы</th><th>Деңгей</th>{chapters.map(c => <th key={c.id} className="text-center" title={c.topic}>{c.id}</th>)}<th className="text-right">Кітап</th><th className="text-right">Уақыт</th><th className="text-right">Соңғы кіру</th></tr></thead>
          <tbody>{data.students.map(s => <Fragment key={s.id}>
            <tr className="pe cursor-pointer border-t border-white/10 hover:bg-white/5" onClick={() => setOpen(open === s.id ? null : s.id)}>
              <td className="py-2 font-bold"><Circle size={9} className={`mr-1.5 inline ${s.online ? 'fill-green-400 text-green-400' : 'text-white/30'}`} />{s.nickname}{s.certificate && <GraduationCap size={14} className="ml-1 inline text-gold" aria-label="сертификат" />}</td>
              <td className="text-xs text-muted">{content.tiers.find(t => t.id === s.tier)?.name}</td>
              {chapters.map(c => { const v = s.stars[c.id] ?? 0; return <td key={c.id} className="text-center"><span className={`inline-block h-5 w-5 rounded-sm text-[11px] font-bold leading-5 ${v === 0 ? 'bg-white/10 text-white/30' : v === 3 ? 'bg-green-500/70' : v === 2 ? 'bg-cyan/60' : 'bg-gold/60 text-black'}`} title={`${c.title}: ${v}★`}>{v || '·'}</span></td>; })}
              <td className="text-right tabular-nums">{s.codexRead.length}/10</td><td className="text-right tabular-nums">{s.playMinutes} мин</td><td className="text-right text-xs text-muted">{s.online ? 'қазір' : ago(s.lastSeen)}</td></tr>
            {open === s.id && <tr><td colSpan={chapters.length + 5} className="pb-3"><Mastery s={s} /></td></tr>}
          </Fragment>)}</tbody></table></div>
        <p className="mt-2 text-xs text-muted">Түстер: жасыл — 3★, көгілдір — 2★, сары — 1★, сұр — әлі өтпеген. Жолды бас — тақырып бойынша меңгеру.</p>
      </>}
    </>}
  </Modal>;
}
/** mastery per topic: stars of the chapter (0–3) plus whether its codex lesson was read */
function Mastery({ s }: { s: Student }) {
  return <div className="grid gap-1.5 sm:grid-cols-2">{content.chapters.map(c => {
    const codex = content.codex.find(k => k.chapter === c.id), v = s.stars[c.id] ?? 0, read = !!codex && s.codexRead.includes(codex.id), m = Math.round(((v / 3) * 0.8 + (read ? 0.2 : 0)) * 100);
    return <div key={c.id} className="flex items-center gap-2 text-xs"><span className="w-44 truncate" title={c.topic}>{c.id}. {c.topic}</span>
      <div className="h-2 flex-1 bg-white/10"><div className={`h-full ${m >= 80 ? 'bg-green-500' : m >= 40 ? 'bg-cyan' : 'bg-gold'}`} style={{ width: `${m}%` }} /></div><span className="w-9 text-right tabular-nums">{m}%</span></div>;
  })}</div>;
}

// ------------------------------------------------------------------------------------------ server mail
export type ServerMail = { id: string; kind: string; title: string; body: string; reward: Record<string, number>; at: number };
export function useServerMail() {
  const user = useGame(s => s.user), [mail, setMail] = useState<ServerMail[]>([]);
  useEffect(() => { if (user?.mode === 'account') api<{ mail: ServerMail[] }>('/mail').then(r => setMail(r.mail)).catch(() => {}); }, [user?.mode]);
  return mail;
}

// Start screen: sign in, register, guest and demo. Behind it the login stage (S5, scenes/loginShow.ts): the whole team
// under the 3D CyberQuest logo hologram; the form reports where it stands so the camera frames the team beside it
// (wide screens) or above it (phones).
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { LogIn, UserPlus, User, FlaskConical, Eye, EyeOff, ShieldCheck, WifiOff, Info } from 'lucide-react';
import { useGame } from '../app/store';
import { content } from '../app/content';
import { Btn } from './kit';
import { sfx } from '../app/audio';
import { loginLayout } from '../app/loginLayout';

const tierForAge = (age: number) => content.tiers[age <= 10 ? 0 : age <= 14 ? 1 : 2];

/** the website's CyberQuest mark (public/brand/cyberquest-mark.svg) */
function Mark({ size = 40 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden className="shrink-0 drop-shadow-[0_0_10px_#80f5ed66]">
    <rect width="48" height="48" rx="14" fill="#292455" /><path d="M35 11a17 17 0 1 0 1 24" stroke="#80f5ed" strokeWidth="4" strokeLinecap="round" />
    <path d="M30 17a9 9 0 1 0 1 13l8 9M23 23l8 8" stroke="#efa6f6" strokeWidth="4" strokeLinecap="round" /><circle cx="36" cy="10" r="3" fill="#fff2ce" /></svg>;
}

export function Auth() {
  const { login, register, guest, demo, serverOnline } = useGame();
  const [tab, setTab] = useState<'login' | 'register' | 'guest'>('login');
  const [f, setF] = useState({ nickname: '', email: '', password: '', age: '', classCode: '', terms: false, truthful: false, teacher: false });
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const age = Number(f.age), ageOk = Number.isInteger(age) && age >= 5 && age <= 120;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(s => ({ ...s, [k]: e.target.value }));
  // S5: tell the 3D stage which part of the screen the form leaves free (left of it on wide screens, above it on phones)
  const formRef = useRef<HTMLFormElement>(null), noteRef = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = formRef.current; if (!el) return;
    const upd = () => {
      const r = el.getBoundingClientRect(), W = innerWidth, H = innerHeight, note = noteRef.current?.getBoundingClientRect();
      const bottom = note && note.height > 0 ? Math.min(0.97, (note.top - 8) / H) : 0.97;
      loginLayout.region = r.left * H >= r.top * W ? [0.02, 0.03, Math.max(0.3, (r.left - 12) / W), bottom] : [0.02, 0.02, 0.98, Math.max(0.25, (r.top - 8) / H)];
    };
    upd(); const ro = new ResizeObserver(upd); ro.observe(el); addEventListener('resize', upd);
    return () => { ro.disconnect(); removeEventListener('resize', upd); };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    try {
      if (tab === 'guest') { if (!ageOk) throw new Error('Жасыңды жаз (5–120).'); guest(f.nickname.trim(), age); return; }
      if (serverOnline === false) throw new Error('Сервер қосылмаған. Қонақ не Демо режимін қолдан немесе серверді іске қос.');
      setBusy(true);
      if (tab === 'login') await login(f.email.trim(), f.password);
      else {
        if (f.nickname.trim().length < 2) throw new Error('Лақап ат кемінде 2 таңба болсын.');
        if (f.password.length < 8) throw new Error('Құпиясөз кемінде 8 таңба болсын.');
        if (!ageOk) throw new Error('Жасыңды жаз (5–120).');
        if (!f.terms || !f.truthful) throw new Error('Екі белгіні де қой: ережелер және жас туралы.');
        if (f.teacher && age < 18) throw new Error('Мұғалім не ата-ана аккаунты тек 18 жастан бастап.');
        await register({ nickname: f.nickname.trim(), email: f.email.trim(), password: f.password, age, classCode: f.teacher ? undefined : f.classCode.trim() || undefined, role: f.teacher ? 'teacher' : 'student' });
      }
    } catch (err: any) { setError(err.message || 'Қате'); sfx('error'); } finally { setBusy(false); }
  }

  const tabs = [['login', 'Кіру', LogIn], ['register', 'Тіркелу', UserPlus], ['guest', 'Қонақ', User]] as const;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-end gap-4 p-4 lg:flex-row lg:items-center lg:justify-end lg:px-[6vw]">
      <h1 className="sr-only">CYBERQUEST · АЛМАТЫ · 2040</h1>
      <motion.p ref={noteRef} className="pointer-events-none absolute bottom-5 left-[6vw] m-0 hidden max-w-md text-sm text-white/75 drop-shadow lg:block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.8 }}>
        MASK қаланың сенімін ұрлады. Төрт детектив пен PIXEL оны күшпен емес, біліммен табады. Сен кімсің?</motion.p>

      <motion.form ref={formRef} onSubmit={submit} className="glass cut scan pe scroll relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto p-5 shadow-[0_0_40px_#7c3aed33]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, type: 'spring', stiffness: 200, damping: 22 }}>
        <div className="mb-3 flex items-center gap-3"><Mark size={38} />
          <div className="min-w-0"><div className="grad-text text-xl font-black tracking-[.16em]">CYBERQUEST</div><div className="text-sm text-white/75">Үйрен. Зертте. Қаланы қорға.</div></div></div>
        <div className="mb-4 grid grid-cols-3 gap-1" role="tablist">
          {tabs.map(([id, label, Ic]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setError(''); sfx('click'); }}
              className={`btn cut-sm py-2 text-sm ${tab === id ? 'btn-primary' : ''}`}><Ic size={16} />{label}</button>))}
        </div>

        <div className="flex flex-col gap-2.5">
          {tab !== 'login' && <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-muted">Лақап ат{tab === 'guest' ? ' (міндетті емес)' : ''}</span>
            <input className="field cut-sm" value={f.nickname} onChange={set('nickname')} maxLength={20} placeholder="Мысалы: Айдос_07" autoComplete="nickname" /></label>}
          {tab !== 'guest' && <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-muted">Электрондық пошта</span>
            <input className="field cut-sm" type="email" required value={f.email} onChange={set('email')} placeholder="ati@poshta.kz" autoComplete="email" /></label>}
          {tab !== 'guest' && <label className="relative block"><span className="mb-1 block text-xs uppercase tracking-wider text-muted">Құпиясөз{tab === 'register' ? ' (кемінде 8 таңба)' : ''}</span>
            <input className="field cut-sm pr-11" type={show ? 'text' : 'password'} required value={f.password} onChange={set('password')} maxLength={72} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} />
            <button type="button" className="focusable absolute bottom-2 right-2 text-muted" onClick={() => setShow(s => !s)} aria-label={show ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету'}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button></label>}
          {tab !== 'login' && <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-muted">Жасың</span>
              <input className="field cut-sm" type="number" min={5} max={120} value={f.age} onChange={set('age')} placeholder="12" inputMode="numeric" /></label>
            {tab === 'register' && !f.teacher && <label className="block"><span className="mb-1 block text-xs uppercase tracking-wider text-muted">Сынып коды (міндетті емес)</span>
              <input className="field cut-sm" value={f.classCode} onChange={set('classCode')} maxLength={24} placeholder="7A-2040" /></label>}
          </div>}
          {tab !== 'login' && ageOk && <div className="cut-sm flex items-start gap-2 border border-violet/40 bg-violet/10 p-2.5 text-sm">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-violet" /><div><b className="text-violet">{tierForAge(age).name}</b> <span className="text-muted">({tierForAge(age).ages} жас)</span><br /><span className="text-white/80">{tierForAge(age).desc}</span></div></div>}
          {tab === 'register' && <div className="flex flex-col gap-1.5 text-sm text-white/85">
            <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-cyan-400" checked={f.terms} onChange={e => setF(s => ({ ...s, terms: e.target.checked }))} />Ойын ережелерімен таныстым және келісемін.</label>
            <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-cyan-400" checked={f.truthful} onChange={e => setF(s => ({ ...s, truthful: e.target.checked }))} />Жасымды дұрыс көрсеттім.</label>
            <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" className="mt-1 accent-gold" checked={f.teacher} onChange={e => setF(s => ({ ...s, teacher: e.target.checked }))} />Мен мұғалім / ата-анамын (18+): сынып коды беріледі, оқушылардың прогресін көремін.</label></div>}
          {tab === 'guest' && <p className="m-0 flex items-start gap-2 text-sm text-muted"><Info size={16} className="mt-0.5 shrink-0" />Қонақ прогресі тек осы браузерде сақталады. Кейін тіркелсең, ол аккаунтқа көшеді.</p>}
        </div>

        {error && <p role="alert" className="m-0 mt-3 border-l-2 border-pink bg-pink/10 px-3 py-2 text-sm text-pink">{error}</p>}
        <Btn type="submit" kind="primary" className="mt-4 w-full py-3 text-lg" disabled={busy}>{tab === 'login' ? <><LogIn size={20} />Кіру</> : tab === 'register' ? <><UserPlus size={20} />Тіркеліп, жалғастыру</> : <><User size={20} />Қонақ болып кіру</>}</Btn>
        <div className="my-3 flex items-center gap-3 text-xs uppercase tracking-widest text-muted"><span className="h-px flex-1 bg-white/15" />немесе<span className="h-px flex-1 bg-white/15" /></div>
        <Btn className="w-full py-2.5" onClick={demo} title="Барлығы ашық, ақша мен алмаз көп"><FlaskConical size={18} />Демо режим — бәрі ашық</Btn>

        <div className="mt-3 flex items-center justify-between text-xs text-muted">
          <span>v0.2 · M2</span>
          {serverOnline === false ? <span className="flex items-center gap-1 text-pink"><WifiOff size={13} />Сервер қосылмаған</span> : serverOnline ? <span className="text-cyan">● Сервер қосулы</span> : <span>…</span>}
        </div>
      </motion.form>
    </div>
  );
}

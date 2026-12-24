import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RotateCcw, Lightbulb, Lock, Unlock } from 'lucide-react'
import { useApp } from '../lib/store'
import { Progress, EmotionPicker } from '../components/ui'
import { Companion } from '../pages/Games'
import { EMPATHY, DETECTIVE, ESCAPE, PERSPECTIVES, FUTURE, MYSTERY } from '../data/content'
import { EMOTIONS } from '../lib/emotions'
import { SHOP } from '../data/catalog'
import { chime, fireworks, pop } from '../lib/fx'
import { speak } from '../lib/voice'

export const fits = (a, age) => !a || a === 'all' || a.split(',').includes(age)

// ---------------- Empathy Quest ----------------
export function EmpathyQuest() {
  const { s, set, reward, unlock } = useApp()
  const items = useMemo(() => EMPATHY.filter(x => fits(x.a, s.profile.age)), [s.profile.age])
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const done = i >= items.length
  const it = items[i]
  const level = it?.level || items.at(-1).level

  const choose = (o, k) => {
    if (pick !== null) return
    setPick(k); setScore(x => x + o.score)
    chime(o.score === 3 ? 'ok' : 'bad')
    if (o.score === 3) { pop(); reward({ xp: 15 * it.level, coins: 5 * it.level, reason: 'Эмпатиялық шешім' }) }
    speak(o.out + ' ' + o.why)
  }
  const next = () => {
    const nl = items[i + 1]?.level
    if (nl && nl > level) set(x => ({ ...x, games: { ...x.games, empathy: { level: nl, best: Math.max(score, x.games.empathy?.best || 0) } } }))
    if (level >= 3 || (nl && nl > 3)) unlock('empathy_3')
    if (i + 1 >= items.length) { fireworks(); set(x => ({ ...x, games: { ...x.games, empathy: { level: 4, best: Math.max(score, x.games.empathy?.best || 0), done: true } } })) }
    setPick(null); setI(i + 1)
  }
  if (done) return (
    <div className="card p-8 text-center max-w-xl mx-auto">
      <div className="text-7xl">🏆</div><h2 className="text-3xl font-black mt-2">Квест аяқталды!</h2>
      <p className="text-lg mt-1">Эмпатия ұпайың: <b className="grad-text text-2xl">{score}</b> / {items.length * 3}</p>
      <p className="muted mt-2">{score >= items.length * 2.5 ? 'Сен — нағыз эмпатия батырысың! 💜' : 'Жақсы нәтиже! Қайта ойнап, басқа нұсқалардың салдарын да көріп шық.'}</p>
      <button className="btn btn-primary mt-5" onClick={() => { setI(0); setScore(0) }}><RotateCcw size={18} /> Қайта ойнау</button>
    </div>
  )
  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-4">
      <div className="card p-5 sm:p-7">
        <div className="flex justify-between text-sm font-bold"><span>Деңгей {it.level}</span><span>{i + 1}/{items.length} · ⭐ {score}</span></div>
        <Progress value={i} max={items.length} className="mt-2" />
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
            <p className="text-xl sm:text-2xl font-bold mt-5 leading-snug">{it.s}</p>
            <div className="grid gap-2.5 mt-5">
              {it.options.map((o, k) => (
                <motion.button key={k} whileTap={{ scale: 0.98 }} onClick={() => choose(o, k)}
                  className={`text-left rounded-2xl p-4 border-2 font-semibold transition ${pick === null ? 'bg-white border-transparent hover:border-sky-300 hover:shadow-md' : o.score === 3 ? 'bg-emerald-50 border-emerald-400' : pick === k ? 'bg-amber-50 border-amber-300' : 'bg-white/50 border-transparent opacity-60'}`}>
                  <span className="text-sky-500 mr-2">{'ABC'[k]})</span>{o.t}
                </motion.button>
              ))}
            </div>
            {pick !== null && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl p-4 bg-gradient-to-br from-sky-50 to-sky-50">
                <div className="font-black">Салдары: {it.options[pick].out}</div>
                <p className="mt-1">💡 {it.options[pick].why}</p>
                {it.options[pick].score < 3 && <p className="mt-1 text-sm"><b>Басқа көзқарас:</b> {it.options.find(o => o.score === 3).t} — {it.options.find(o => o.score === 3).why}</p>}
                <button className="btn btn-primary mt-3" onClick={next}>Келесі →</button>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="card p-4 self-start"><Companion text={pick === null ? 'Ойлан: ол адам қазір не сезініп тұр? 🤔' : it.options[pick].score === 3 ? 'Керемет таңдау! Мен сені мақтан тұтамын! 🎉' : 'Бәрі үйренеді! Келесіде басқаша байқап көр 💜'} mood={pick === null ? 'normal' : it.options[pick].score === 3 ? 'love' : 'sad'} /></div>
    </div>
  )
}

// ---------------- Emotion Detective ----------------
export function Detective() {
  const { set, reward, unlock } = useApp()
  const [i, setI] = useState(0)
  const [picks, setPicks] = useState([])
  const [checked, setChecked] = useState(false)
  const [found, setFound] = useState(0)
  const c = DETECTIVE[i]
  if (!c) return (
    <div className="card p-8 text-center max-w-xl mx-auto"><div className="text-7xl">🕵️</div><h2 className="text-3xl font-black mt-2">Іс жабылды!</h2><p className="mt-1">Табылған дұрыс түсіндірмелер: <b>{found}</b></p><p className="muted mt-2">Есте сақта: сыртқы көрініс ішкі сезімді толық айтпайды. Әрқашан сұрап, тыңда.</p><button className="btn btn-primary mt-5" onClick={() => { setI(0); setFound(0) }}><RotateCcw size={18} /> Қайта</button></div>
  )
  const toggle = (k) => !checked && setPicks(p => p.includes(k) ? p.filter(x => x !== k) : [...p, k])
  const check = () => {
    setChecked(true)
    const good = picks.filter(p => c.valid.includes(p)).length
    setFound(f => f + good)
    if (good) { chime('ok'); reward({ xp: 12 * good, coins: 4 * good, reason: 'Эмоция детективі' }) } else chime('bad')
  }
  const next = () => {
    if (i + 1 >= DETECTIVE.length) { fireworks(); unlock('detective'); set(x => ({ ...x, games: { ...x.games, detective: { done: true } } })) }
    setI(i + 1); setPicks([]); setChecked(false)
  }
  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-4">
      <div className="card p-5 sm:p-7">
        <div className="text-sm font-bold muted">Іс №{i + 1}/{DETECTIVE.length}</div>
        <div className="mt-3 rounded-2xl bg-amber-50 border-2 border-dashed border-amber-200 p-4"><div className="text-lg font-bold">📖 {c.story}</div><div className="mt-2 text-amber-800">🔎 Айғақ: {c.clue}</div></div>
        <div className="font-bold mt-4">Ол қандай эмоция сезінуі мүмкін? (бірнешеуін таңдауға болады)</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
          {c.options.map(k => {
            const on = picks.includes(k), ok = c.valid.includes(k)
            return <button key={k} onClick={() => toggle(k)} className={`rounded-2xl p-3 border-2 transition ${checked ? (ok ? 'bg-emerald-50 border-emerald-400' : on ? 'bg-rose-50 border-rose-300' : 'bg-white/50 border-transparent opacity-60') : on ? 'bg-white border-sky-400 shadow' : 'bg-white/70 border-transparent'}`}><div className="text-3xl">{EMOTIONS[k].emoji}</div><div className="text-sm font-bold">{EMOTIONS[k].kk}</div></button>
          })}
        </div>
        {!checked ? <button className="btn btn-primary w-full mt-4" disabled={!picks.length} onClick={check}>Тексеру</button>
          : <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-2xl bg-sky-50 p-4"><b>🧠 Талдау:</b> {c.insight}<button className="btn btn-primary mt-3 w-full" onClick={next}>Келесі іс →</button></motion.div>}
      </div>
      <div className="card p-4 self-start"><Companion text={checked ? 'Бір жағдайда бірнеше дұрыс жауап болуы мүмкін — бұл қалыпты! 🧩' : 'Айғаққа мұқият қара: дене тілі не айтып тұр? 🔍'} mood="wow" /></div>
    </div>
  )
}

// ---------------- EQ Escape Room ----------------
export function EscapeRoom() {
  const { set, unlock, reward } = useApp()
  const [room, setRoom] = useState(0)
  const [wrong, setWrong] = useState(null)
  const [hint, setHint] = useState(false)
  const [opening, setOpening] = useState(false)
  const done = room >= ESCAPE.length
  const p = ESCAPE[room]
  const answer = (k) => {
    if (opening) return
    if (k === p.correct) {
      chime('win'); setOpening(true); pop(0.5, 0.4)
      reward({ xp: 20, coins: 8, reason: p.door + ' ашылды' })
      setTimeout(() => {
        setOpening(false); setHint(false); setWrong(null); setRoom(room + 1)
        if (room + 1 >= ESCAPE.length) { fireworks(); unlock('escape'); set(x => ({ ...x, games: { ...x.games, escape: { done: true } } })) }
      }, 1300)
    } else { chime('bad'); setWrong(k) }
  }
  return (
    <div className="grid lg:grid-cols-[1fr_300px] gap-4">
      <div className="card p-5 sm:p-7 relative overflow-hidden" style={{ background: 'linear-gradient(160deg, #F0F9FF, #e8f6ff)' }}>
        <div className="flex gap-2 justify-center mb-5">
          {ESCAPE.map((d, k) => <motion.div key={k} className={`w-12 h-16 sm:w-14 sm:h-20 rounded-t-2xl grid place-items-center text-xl border-4 ${k < room ? 'bg-emerald-300 border-emerald-500' : k === room ? 'bg-amber-200 border-amber-500' : 'bg-slate-200 border-slate-300'}`} animate={k === room && opening ? { rotateY: -75 } : {}} style={{ transformOrigin: 'left' }}>{k < room ? <Unlock size={20} /> : <Lock size={20} />}</motion.div>)}
        </div>
        {done ? (
          <div className="text-center py-6"><div className="text-7xl">🌈</div><h2 className="text-3xl font-black mt-2">Сен бөлмеден шықтың!</h2><p className="muted">Барлық 5 эмоциялық жұмбақ шешілді. Мақтау қағазы сенде!</p><button className="btn btn-primary mt-5" onClick={() => setRoom(0)}><RotateCcw size={18} /> Қайта ойнау</button></div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={room} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }}>
              <div className="text-center"><div className="chip">{p.door}</div><h2 className="text-2xl font-black mt-2">{p.title}</h2></div>
              <p className="text-lg font-semibold mt-3 text-center">{p.q}</p>
              <div className="grid grid-cols-2 gap-2.5 mt-5">
                {p.options.map((o, k) => <motion.button key={k} whileTap={{ scale: 0.95 }} animate={wrong === k ? { x: [0, -8, 8, -6, 6, 0] } : {}} onClick={() => answer(k)} className={`rounded-2xl p-4 font-bold text-lg border-2 transition ${wrong === k ? 'bg-rose-50 border-rose-300' : 'bg-white border-transparent hover:border-sky-300'}`}>{o}</motion.button>)}
              </div>
              <button className="btn btn-ghost btn-sm mt-3" onClick={() => setHint(true)}><Lightbulb size={16} /> Кеңес</button>
              {hint && <p className="text-sm bg-amber-50 rounded-xl p-2 mt-1">💡 {p.hint}</p>}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      <div className="card p-4 self-start"><Companion text={done ? 'Ура! Біз шықтық! 🎉' : wrong !== null ? 'Ештеңе етпейді, тағы ойланайық! Кеңесті қара 💡' : `${room + 1}-есік. Мен сенімен біргемін! 🔑`} mood={done ? 'love' : wrong !== null ? 'sad' : 'happy'} /></div>
    </div>
  )
}

// ---------------- Perspective Switch ----------------
export function Perspective() {
  const { s, reward } = useApp()
  const list = PERSPECTIVES.filter(x => fits(x.a, s.profile.age))
  const [i, setI] = useState(0)
  const [side, setSide] = useState(0)
  const [guess, setGuess] = useState([null, null])
  const [sol, setSol] = useState(null)
  const c = list[i % list.length]
  const sd = c.sides[side]
  const choose = (k) => { setSol(k); if (c.solutions[k].good) { chime('win'); pop(); reward({ xp: 30, coins: 10, reason: 'Ортақ шешім' }) } else chime('bad') }
  return (
    <div className="card p-5 sm:p-7">
      <p className="text-lg font-bold">📍 {c.situation}</p>
      <div className="grid sm:grid-cols-2 gap-3 mt-5">
        {c.sides.map((x, k) => (
          <motion.button key={k} onClick={() => setSide(k)} animate={{ scale: side === k ? 1 : 0.97 }} className={`rounded-3xl p-4 text-left border-2 transition ${side === k ? 'bg-white border-sky-400 shadow-xl' : 'bg-white/50 border-transparent'}`}>
            <div className="text-5xl">{x.emoji}</div><div className="font-black text-lg mt-1">{x.who} орнында</div>
            {guess[k] && <div className="text-sm mt-1">Сенің болжамың: {EMOTIONS[guess[k]].emoji} {EMOTIONS[guess[k]].kk} {x.feel.includes(guess[k]) ? '✅' : '🤔'}</div>}
          </motion.button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={side} initial={{ opacity: 0, rotateY: 90 }} animate={{ opacity: 1, rotateY: 0 }} exit={{ opacity: 0, rotateY: -90 }} className="mt-4 rounded-3xl bg-gradient-to-br from-sky-50 to-sky-50 p-4">
          <div className="font-black">🔄 Сен қазір — {sd.who}. Не сезінесің?</div>
          <div className="mt-2"><EmotionPicker compact value={guess[side]} onChange={(v) => { const g = [...guess]; g[side] = v; setGuess(g); chime(sd.feel.includes(v) ? 'ok' : 'tap') }} /></div>
          {guess[side] && <p className="mt-3 bg-white rounded-2xl p-3">💭 <b>{sd.who} ойы:</b> «{sd.thought}»<br /><span className="text-sm muted">Мүмкін сезімдер: {sd.feel.map(f => EMOTIONS[f].emoji + ' ' + EMOTIONS[f].kk).join(', ')}</span></p>}
        </motion.div>
      </AnimatePresence>
      {guess[0] && guess[1] && <div className="mt-5">
        <div className="font-black">🤝 Екеуінің сезімін ескеретін ортақ шешімді таңда:</div>
        <div className="grid gap-2 mt-2">{c.solutions.map((x, k) => <button key={k} disabled={sol !== null} onClick={() => choose(k)} className={`text-left rounded-2xl p-3 border-2 font-semibold ${sol === null ? 'bg-white border-transparent hover:border-sky-300' : x.good ? 'bg-emerald-50 border-emerald-400' : sol === k ? 'bg-rose-50 border-rose-300' : 'opacity-50 bg-white/50 border-transparent'}`}>{x.t}</button>)}</div>
        {sol !== null && <button className="btn btn-primary mt-3" onClick={() => { setI(i + 1); setSide(0); setGuess([null, null]); setSol(null) }}>Келесі жағдай →</button>}
      </div>}
    </div>
  )
}

// ---------------- Future Choices ----------------
export function FutureChoices() {
  const { s, set, reward, unlock } = useApp()
  const [node, setNode] = useState('start')
  const [path, setPath] = useState([])
  const endings = s.games.future?.endings || []
  const n = FUTURE[node]
  const choose = (c) => {
    setPath([...path, c.t]); setNode(c.to)
    const nx = FUTURE[c.to]
    if (nx.end && !endings.includes(nx.end)) {
      const all = [...endings, nx.end]
      set(x => ({ ...x, games: { ...x.games, future: { endings: all, done: all.length >= 4 } } }))
      reward({ xp: 20, coins: 8, reason: 'Жаңа аяқталу ашылды' }); pop()
      if (all.length >= 3) unlock('future')
    }
  }
  const ALL = ['a', 'b', 'c', 'd']
  return (
    <div className="grid lg:grid-cols-[1fr_280px] gap-4">
      <div className="card p-5 sm:p-7 min-h-[320px]">
        {path.length > 0 && <div className="flex flex-wrap gap-1 mb-3 text-xs">{path.map((p, k) => <span key={k} className="chip !text-[11px]">→ {p}</span>)}</div>}
        <AnimatePresence mode="wait">
          <motion.div key={node} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {n.end ? <div className="text-center py-4"><div className="text-7xl">{n.emoji}</div><h2 className="text-2xl font-black mt-2">{n.title}</h2><p className="mt-2 text-lg">{n.text}</p><button className="btn btn-primary mt-5" onClick={() => { setNode('start'); setPath([]) }}><RotateCcw size={18} /> Басқа жолды көру</button></div>
              : <><p className="text-xl font-bold">{n.text}</p><div className="grid sm:grid-cols-2 gap-3 mt-5">{n.choices.map(c => <motion.button key={c.t} whileTap={{ scale: 0.96 }} onClick={() => choose(c)} className="rounded-3xl p-5 bg-white hover:shadow-xl border-2 border-transparent hover:border-sky-300 text-lg font-bold transition">{c.t}</motion.button>)}</div></>}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="card p-4 self-start">
        <h3 className="font-black">🌳 Аяқталулар ағашы</h3>
        <div className="grid grid-cols-2 gap-2 mt-3">{ALL.map(e => { const f = Object.values(FUTURE).find(x => x.end === e); const open = endings.includes(e); return <div key={e} className={`rounded-2xl p-3 text-center ${open ? 'bg-emerald-50' : 'bg-black/5'}`}><div className="text-3xl">{open ? f.emoji : '❓'}</div><div className="text-xs font-bold">{open ? f.title : 'Жабық'}</div></div> })}</div>
        <p className="text-xs muted mt-2">{endings.length}/4 аяқталу ашылды</p>
      </div>
    </div>
  )
}

// ---------------- EQ Mystery Box ----------------
export function MysteryBox() {
  const { s, set, reward } = useApp()
  const [state, setState] = useState('closed')
  const [item, setItem] = useState(null)
  const [pick, setPick] = useState(null)
  const [prize, setPrize] = useState(null)
  const open = () => {
    setState('shaking')
    setTimeout(() => { setItem(MYSTERY[Math.floor(Math.random() * MYSTERY.length)]); setState('open'); chime('win'); pop(0.5, 0.45) }, 1200)
  }
  const complete = () => {
    const notOwned = SHOP.filter(x => !s.pet.owned.includes(x.id) && x.price <= 160)
    const gift = notOwned.length && Math.random() < 0.5 ? notOwned[Math.floor(Math.random() * notOwned.length)] : null
    if (gift) { set(x => ({ ...x, pet: { ...x.pet, owned: [...x.pet.owned, gift.id] } })); setPrize(`${gift.emoji} ${gift.name} — питомеціңе жаңа аксессуар!`) }
    else { setPrize('🪙 40 монета!'); reward({ xp: 0, coins: 40, reason: 'Құпия сандық' }) }
    reward({ xp: 25, reason: 'Құпия сандық тапсырмасы' }); fireworks()
    speak('Құттықтаймын! Сыйлығыңды ал!')
  }
  const reset = () => { setState('closed'); setItem(null); setPick(null); setPrize(null) }
  return (
    <div className="card p-6 sm:p-10 text-center max-w-2xl mx-auto overflow-hidden relative">
      <div className="absolute inset-0 bg-gradient-to-br from-amber-100/60 via-pink-100/50 to-sky-100/60" />
      <div className="relative">
        {state !== 'open' ? <>
          <motion.button onClick={open} disabled={state === 'shaking'} className="text-[120px] sm:text-[150px] leading-none" animate={state === 'shaking' ? { rotate: [0, -12, 12, -12, 12, 0], scale: [1, 1.1, 1.1, 1.15, 1.2, 1.3] } : { y: [0, -10, 0] }} transition={state === 'shaking' ? { duration: 1.2 } : { duration: 2, repeat: Infinity }}>🎁</motion.button>
          <h2 className="text-2xl font-black mt-4">Құпия сандықты аш!</h2><p className="muted">Ішінде кездейсоқ эмоциялық тапсырма мен сыйлық бар</p>
        </> : prize ? <>
          <div className="text-7xl">🎉</div><h2 className="text-2xl font-black mt-2">Сыйлығың:</h2><p className="text-xl font-bold mt-2 grad-text">{prize}</p>
          <button className="btn btn-primary mt-5" onClick={reset}>Тағы ашу</button>
        </> : <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <div className="text-7xl">{item.icon}</div>
          <p className="text-xl font-bold mt-3">{item.text}</p>
          {item.type === 'quiz' ? <div className="grid gap-2 mt-4 text-left">{item.options.map((o, k) => <button key={k} disabled={pick !== null} onClick={() => { setPick(k); chime(k === item.correct ? 'ok' : 'bad') }} className={`rounded-2xl p-3 border-2 font-semibold ${pick === null ? 'bg-white border-transparent' : k === item.correct ? 'bg-emerald-50 border-emerald-400' : pick === k ? 'bg-rose-50 border-rose-300' : 'bg-white/50 border-transparent opacity-60'}`}>{o}</button>)}</div> : null}
          <button className="btn btn-primary mt-5" disabled={item.type === 'quiz' && pick !== item.correct} onClick={complete}>{item.type === 'quiz' ? (pick !== null && pick !== item.correct ? 'Қайта ойлан…' : 'Сыйлықты алу') : 'Орындадым ✓'}</button>
          {item.type === 'quiz' && pick !== null && pick !== item.correct && <button className="btn btn-ghost mt-2" onClick={() => setPick(null)}>Қайта таңдау</button>}
        </motion.div>}
      </div>
    </div>
  )
}

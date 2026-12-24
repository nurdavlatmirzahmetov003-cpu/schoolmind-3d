import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Send, Trash2, Play, Wand2, GripVertical, Plus } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { Spinner, SourceBadge } from '../components/ui'
import Markdown from '../components/Markdown'
import { Companion } from '../pages/Games'
import { fits } from './Quests'
import { ROLEPLAYS, BOT_BLOCKS, TEAM_MISSIONS } from '../data/content'
import { api } from '../lib/api'
import { localAnalyze, EMOTIONS } from '../lib/emotions'
import { chime, fireworks, pop } from '../lib/fx'
import { speak } from '../lib/voice'
import { detectRisk } from '../../shared/safety.js'

// ---------------- AI Role Play ----------------
export const POLITE = /рақмет|кешір|өтінемін|түсінемін|сезім|қалай ойлайсың|бірге|келісейік|ренжіме|көмектесейін|тыңда/i
const RUDE = /ақымақ|жынды|тоқтат|бәрібір|өзің біл|сен кінәлі|ешқашан|әрқашан сен/i

export function localRole(text, turn) {
  const polite = POLITE.test(text), rude = RUDE.test(text)
  const reply = rude ? 'Сенің бұлай сөйлегенің маған ұнамады… Мен одан бетер ренжідім 😔' : polite ? (turn > 1 ? 'Жарайды… Сенің түсінгеніңе рақмет. Бірге шешейік 🙂' : 'Хм… Сен мені тыңдап тұрғаныңды сеземін. Жалғастыр.') : 'Түсінбедім… Сен не айтқың келеді?'
  const tip = rude ? '💡 Кеңес: «Сен» деп айыптаудың орнына «Мен ... сезінемін» деп айтып көр.' : polite ? '💡 Кеңес: Жақсы! Сезімді мойындап, шешім ұсындың. Енді нақты әрекет ұсын.' : '💡 Кеңес: Кейіпкердің сезімін атап көр: «Сен ренжіген сияқтысың…»'
  return `${reply}\n\n${tip}`
}

export function RolePlay() {
  const { s, reward, unlock } = useApp()
  const list = ROLEPLAYS.filter(r => fits(r.a, s.profile.age))
  const [sc, setSc] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const end = useRef(null)
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [msgs, busy])

  const start = (r) => { setSc(r); setMsgs([{ role: 'assistant', text: r.first }]); speak(r.first) }
  const send = async (finish = false) => {
    const t = finish ? 'аяқтау' : text.trim()
    if (!t || busy) return
    setText('')
    const next = [...msgs, { role: 'user', text: t }]
    setMsgs(next); setBusy(true)
    let reply, source
    try { const r = await api('/api/chat', { bot: 'roleplay', role: sc.role, scenario: sc.scenario, text: t, history: msgs, age: s.profile.age, name: s.profile.name }); reply = r.reply; source = r.source }
    catch {
      source = 'local'
      if (finish) {
        const user = next.filter(m => m.role === 'user' && m.text !== 'аяқтау')
        const p = user.filter(m => POLITE.test(m.text)).length
        reply = `**Қорытынды** 🎭\n- Хабарламалар: ${user.length}\n- Сыпайы, эмпатиялық жауаптар: ${p}\n- Стилің: ${p >= user.length / 2 ? 'ынтымақтастыққа бағытталған 🤝' : 'тікелей, кейде өткір ⚡'}\n\n**Даму бағыты:** сезімді атау + нақты шешім ұсыну.`
      } else reply = localRole(t, next.length)
    }
    setMsgs(m => [...m, { role: 'assistant', text: reply, source }])
    setBusy(false)
    speak(reply.split('💡')[0].slice(0, 300))
    if (finish) { reward({ xp: 40, coins: 15, reason: 'Рөлдік ойын' }); unlock('roleplay'); fireworks() }
  }

  if (!sc) return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {list.map(r => <motion.button key={r.id} whileHover={{ y: -3 }} onClick={() => start(r)} className="card p-5 text-left"><div className="text-4xl">{r.icon}</div><div className="font-black text-lg mt-2">{r.title}</div><p className="text-sm muted mt-1">{r.scenario}</p></motion.button>)}
    </div>
  )
  return (
    <div className="card flex flex-col h-[calc(100dvh-260px)] min-h-[440px] overflow-hidden">
      <div className="p-3 border-b border-black/5 flex items-center gap-2 bg-white/60"><span className="text-3xl">{sc.icon}</span><div className="min-w-0"><b>{sc.title}</b><div className="text-xs muted truncate">{sc.scenario}</div></div><button className="btn btn-soft btn-sm ml-auto" onClick={() => setSc(null)}>Ауыстыру</button></div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {msgs.map((m, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role !== 'user' && <span className="text-2xl">{sc.icon}</span>}
            <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${m.role === 'user' ? 'grad-bg text-white' : 'bg-white'}`}>{m.role === 'user' ? m.text : <Markdown text={m.text} />}{m.source && <div className="mt-1"><SourceBadge source={m.source} /></div>}</div>
          </motion.div>
        ))}
        {busy && <Spinner label="Кейіпкер жауап жазып жатыр…" />}
        <div ref={end} />
      </div>
      <form className="p-3 border-t border-black/5 flex gap-2" onSubmit={e => { e.preventDefault(); send() }}>
        <input className="input" value={text} onChange={e => setText(e.target.value)} placeholder="Сенің жауабың…" maxLength={500} />
        <button className="btn btn-primary !px-4" disabled={!text.trim() || busy} aria-label="Жіберу"><Send size={18} /></button>
        <button type="button" className="btn btn-soft hidden sm:inline-flex" disabled={busy || msgs.length < 3} onClick={() => send(true)}>Аяқтау</button>
      </form>
      <button type="button" className="btn btn-soft sm:hidden mx-3 mb-3" disabled={busy || msgs.length < 3} onClick={() => send(true)}>Аяқтау және қорытынды</button>
    </div>
  )
}

// ---------------- Tone Transformer ----------------
function localTone(t) {
  let x = t.replace(/!+/g, '.').replace(/\bсен ешқашан\b/gi, 'кейде сен').replace(/\bсен әрқашан\b/gi, 'жиі').replace(/ақымақ|жынды|топас/gi, '').replace(/\s+/g, ' ').trim()
  return [
    { style: 'Сыпайы', emoji: '🙂', text: `Өтінемін, ${x.charAt(0).toLowerCase() + x.slice(1)}` },
    { style: 'Сабырлы', emoji: '😌', text: `Маған мынаны айтқым келеді: ${x.toLowerCase()} Кейін сабырмен талқылайық.` },
    { style: 'Эмпатиялық', emoji: '💜', text: `Мен сенің де жағдайыңды түсінгім келеді. Бірақ ${x.toLowerCase()} — бұл маған ауыр тиді. Бірге шешейік пе?` },
  ]
}
export function ToneTransformer() {
  const { reward } = useApp()
  const [text, setText] = useState('')
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [fav, setFav] = useState(null)
  const examples = ['Сен ешқашан мені тыңдамайсың!', 'Үй жұмысын неге жасамадың, жалқау!', 'Тоқтат, сен мені ашуландырдың!']
  const go = async () => {
    setBusy(true); setFav(null)
    try {
      const r = await api('/api/generate', { prompt: `Мына хабарламаның мағынасын сақтап, 3 нұсқаға өзгерт. Тек JSON массиві қайтар: [{"style":"Сыпайы","emoji":"🙂","text":"..."},{"style":"Сабырлы","emoji":"😌","text":"..."},{"style":"Эмпатиялық","emoji":"💜","text":"..."}]. Әрқайсысы 1-2 сөйлем, қазақша. Хабарлама: «${text}»` })
      const m = r.text.match(/\[[\s\S]*\]/)
      setRes({ items: JSON.parse(m[0]), source: 'gemini' })
    } catch { setRes({ items: localTone(text), source: 'local' }) }
    setBusy(false)
  }
  const emo = text ? localAnalyze(text) : null
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="card p-5">
        <label className="font-bold" htmlFor="tone">Дөрекі немесе түсініксіз хабарламаны жаз</label>
        <textarea id="tone" className="input mt-2" value={text} onChange={e => setText(e.target.value)} maxLength={400} placeholder="Мысалы: Сен ешқашан мені тыңдамайсың!" />
        <div className="flex flex-wrap gap-1.5 mt-2">{examples.map(e => <button key={e} className="chip" onClick={() => setText(e)}>{e}</button>)}</div>
        {emo && text.length > 4 && <p className="text-sm mt-3">Бұл хабарламаның әсері: <b>{EMOTIONS[emo.emotion].emoji} {EMOTIONS[emo.emotion].kk}</b></p>}
        <button className="btn btn-primary w-full mt-4" disabled={text.trim().length < 4 || busy} onClick={go}>{busy ? <Spinner label="ЖИ өзгертіп жатыр…" /> : <><Wand2 size={18} /> Өзгерту</>}</button>
      </div>
      <div className="card p-5">
        {res ? <>
          <div className="flex justify-between items-center"><h3 className="font-black">Салыстыр 👇</h3><SourceBadge source={res.source} /></div>
          <div className="rounded-2xl bg-rose-50 p-3 mt-3"><div className="text-xs font-bold text-rose-600">Бастапқы</div>😠 {text}</div>
          {res.items.map((x, k) => (
            <motion.button key={k} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.12 }} onClick={() => { setFav(k); chime('ok'); reward({ xp: 15, coins: 5, reason: 'Сыпайы сөйлеу' }) }}
              className={`w-full text-left rounded-2xl p-3 mt-2 border-2 transition ${fav === k ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-transparent hover:border-sky-200'}`}>
              <div className="text-xs font-bold text-sky-600">{x.emoji} {x.style}</div>{x.text}
            </motion.button>
          ))}
          <p className="text-sm muted mt-3">Қай нұсқа досыңа ең жақсы әсер етеді? Таңда!</p>
        </> : <Companion text="Сөздің күші зор! Бір сөз көңілді көтереді немесе жаралайды. Кел, жылы нұсқасын табайық 💬" mood="happy" />}
      </div>
    </div>
  )
}

// ---------------- Build Your EmoBot ----------------
export function BotBuilder() {
  const { s, set, reward, unlock } = useApp()
  const [rules, setRules] = useState(() => s.bots?.[0]?.rules || [{ id: uid(), cond: 'anxiety', action: 'breath', loop: 'once' }])
  const [botName, setBotName] = useState(s.bots?.[0]?.name || 'МенБот')
  const [test, setTest] = useState('')
  const [log, setLog] = useState([])
  const [drag, setDrag] = useState(null)

  const C = BOT_BLOCKS.conditions, A = BOT_BLOCKS.actions, L = BOT_BLOCKS.loops
  const update = (id, k, v) => setRules(r => r.map(x => x.id === id ? { ...x, [k]: v } : x))
  const onDrop = (ruleId, slot) => { if (drag && drag.slot === slot) update(ruleId, slot, drag.id); setDrag(null) }
  const code = `def ${botName.replace(/\W/g, '') || 'bot'}(хабар):\n    эмоция = анықта(хабар)\n` + rules.map((r, i) => `    ${i ? 'elif' : 'if'} эмоция == "${C.find(c => c.id === r.cond)?.emo}":\n        ${r.loop === 'twice' ? 'for _ in range(2):\n            ' : r.loop === 'until' ? 'while not көңілі_жақсы():\n            ' : ''}жауап("${A.find(a => a.id === r.action)?.label}")`).join('\n') + '\n    else:\n        жауап("Мен тыңдап тұрмын 💜")'

  const run = () => {
    const t = test.trim(); if (!t) return
    const risk = detectRisk(t)
    const e = localAnalyze(t).emotion
    const rule = rules.find(r => C.find(c => c.id === r.cond)?.emo === e)
    const act = rule ? A.find(a => a.id === rule.action) : null
    const reply = risk.level === 'high' ? '🛑 Қауіпсіздік ережесі іске қосылды: сенімді ересек адамға айт, 150 сенім телефоны.' : act ? act.reply + (rule.loop === 'twice' ? ' (қайталау: 2 рет)' : rule.loop === 'until' ? ' (көңілің жақсарғанша жалғастырамын)' : '') : 'Мен тыңдап тұрмын 💜 (бұл эмоцияға ереже жоқ)'
    setLog(l => [...l, { me: t, emo: e, reply, rule: rule ? rules.indexOf(rule) + 1 : null }])
    setTest(''); chime(rule ? 'ok' : 'tap')
  }
  const save = () => {
    set(x => ({ ...x, bots: [{ name: botName, rules, date: new Date().toISOString() }] }))
    reward({ xp: 30, coins: 10, reason: 'EmoBot сақталды' })
    if (rules.length >= 3) { unlock('botbuilder'); fireworks() } else pop()
  }
  return (
    <div className="grid xl:grid-cols-[260px_1fr_340px] gap-4">
      <div className="card p-4">
        <h3 className="font-black">🧱 Блоктар</h3><p className="text-xs muted">Сүйреп апар немесе ережедегі тізімнен таңда</p>
        <div className="mt-3 text-xs font-black text-sky-600">ЕГЕР пайдаланушы…</div>
        <div className="flex flex-wrap gap-1.5 mt-1">{C.map(c => <span key={c.id} draggable onDragStart={() => setDrag({ slot: 'cond', id: c.id })} className="cursor-grab select-none px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-800 text-xs font-bold">{EMOTIONS[c.emo].emoji} {c.label}</span>)}</div>
        <div className="mt-3 text-xs font-black text-sky-600">ОНДА…</div>
        <div className="flex flex-wrap gap-1.5 mt-1">{A.map(a => <span key={a.id} draggable onDragStart={() => setDrag({ slot: 'action', id: a.id })} className="cursor-grab select-none px-2.5 py-1.5 rounded-xl bg-sky-100 text-sky-800 text-xs font-bold">{a.label}</span>)}</div>
        <div className="mt-3 text-xs font-black text-emerald-600">ЦИКЛ</div>
        <div className="flex flex-wrap gap-1.5 mt-1">{L.map(l => <span key={l.id} draggable onDragStart={() => setDrag({ slot: 'loop', id: l.id })} className="cursor-grab select-none px-2.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">🔁 {l.label}</span>)}</div>
      </div>

      <div className="card p-4 min-w-0">
        <div className="flex items-center gap-2"><span className="text-2xl">🤖</span><input className="input !min-h-[40px] max-w-[200px] font-bold" value={botName} onChange={e => setBotName(e.target.value)} maxLength={20} aria-label="Бот аты" /></div>
        <AnimatePresence>
          {rules.map((r, i) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }} className="mt-3 rounded-2xl bg-white p-3 border-2 border-dashed border-sky-200 flex flex-wrap items-center gap-2">
              <GripVertical size={16} className="muted" /><b className="text-sm">{i + 1}.</b>
              <span className="text-xs font-black text-sky-600">ЕГЕР</span>
              <select onDragOver={e => e.preventDefault()} onDrop={() => onDrop(r.id, 'cond')} value={r.cond} onChange={e => update(r.id, 'cond', e.target.value)} className="rounded-xl bg-sky-100 text-sky-800 font-bold text-sm px-2 py-1.5">{C.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
              <span className="text-xs font-black text-sky-600">→ ОНДА</span>
              <select onDragOver={e => e.preventDefault()} onDrop={() => onDrop(r.id, 'action')} value={r.action} onChange={e => update(r.id, 'action', e.target.value)} className="rounded-xl bg-sky-100 text-sky-800 font-bold text-sm px-2 py-1.5">{A.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
              <select onDragOver={e => e.preventDefault()} onDrop={() => onDrop(r.id, 'loop')} value={r.loop} onChange={e => update(r.id, 'loop', e.target.value)} className="rounded-xl bg-emerald-100 text-emerald-800 font-bold text-sm px-2 py-1.5">{L.map(l => <option key={l.id} value={l.id}>🔁 {l.label}</option>)}</select>
              <button className="ml-auto btn btn-ghost btn-sm !px-2 text-rose-500" onClick={() => setRules(x => x.filter(y => y.id !== r.id))} aria-label="Ережені өшіру"><Trash2 size={15} /></button>
            </motion.div>
          ))}
        </AnimatePresence>
        <div className="flex flex-wrap gap-2 mt-3">
          <button className="btn btn-soft btn-sm" onClick={() => setRules(r => [...r, { id: uid(), cond: C[r.length % C.length].id, action: A[r.length % A.length].id, loop: 'once' }])}><Plus size={15} /> Ереже қосу</button>
          <button className="btn btn-primary btn-sm" onClick={save}>💾 Сақтау {rules.length < 3 && '(3 ереже — жетістік)'}</button>
        </div>
        <div className="mt-4 text-xs font-black muted">🐍 Сенің ботыңның Python коды:</div>
        <pre className="mt-1 bg-[#1A2F3A] text-[#E7F7FF] rounded-2xl p-3 overflow-x-auto text-xs"><code>{code}</code></pre>
      </div>

      <div className="card p-4 flex flex-col">
        <h3 className="font-black flex items-center gap-1"><Play size={18} /> Тестілеу</h3>
        <div className="flex-1 overflow-y-auto max-h-80 space-y-2 mt-2">
          {log.length === 0 && <p className="text-sm muted">Мысалы: «Ертең емтихан, қобалжып жүрмін» деп жазып көр.</p>}
          {log.map((l, i) => <div key={i} className="text-sm"><div className="text-right"><span className="inline-block grad-bg text-white rounded-2xl px-3 py-1.5">{l.me}</span></div><div className="text-[11px] muted mt-1">Анықталды: {EMOTIONS[l.emo].emoji} {EMOTIONS[l.emo].kk}{l.rule ? ` · ${l.rule}-ереже` : ''}</div><div className="bg-white rounded-2xl px-3 py-1.5 mt-1">🤖 {l.reply}</div></div>)}
        </div>
        <form className="flex gap-2 mt-3" onSubmit={e => { e.preventDefault(); run() }}><input className="input !min-h-[42px]" value={test} onChange={e => setTest(e.target.value)} placeholder="Ботқа жаз…" /><button className="btn btn-primary !px-3" aria-label="Тестілеу"><Send size={16} /></button></form>
      </div>
    </div>
  )
}

// ---------------- Team Empathy ----------------
export function TeamEmpathy() {
  const { s, reward, unlock } = useApp()
  const list = TEAM_MISSIONS.filter(m => fits(m.a, s.profile.age))
  const [m, setM] = useState(null)
  const [answers, setAnswers] = useState({})
  const [members, setMembers] = useState([s.profile.name || 'Мен', ''])
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!m) return (
    <div>
      <p className="muted mb-3">Досыңмен (немесе сыныппен) бір экранда ойнаңдар. Ұпай ынтымақтастыққа беріледі — әр қадамға әр түрлі адам жауап берсе, бонус бар!</p>
      <div className="grid md:grid-cols-3 gap-3">{list.map(x => <button key={x.id} onClick={() => setM(x)} className="card card-hover p-5 text-left"><div className="text-4xl">🏆</div><div className="font-black text-lg mt-2">{x.title}</div><p className="text-sm muted mt-1">{x.text}</p></button>)}</div>
    </div>
  )
  const filled = m.steps.filter((_, i) => (answers[i]?.text || '').trim().length > 3).length
  const authors = new Set(Object.values(answers).filter(a => a.text?.trim()).map(a => a.by)).size
  const finish = async () => {
    setBusy(true)
    const plan = m.steps.map((st, i) => `${st} — ${answers[i]?.by || '?'}: ${answers[i]?.text || ''}`).join('\n')
    let fb, source = 'gemini'
    try { fb = (await api('/api/generate', { prompt: `Командалық эмпатия миссиясы: «${m.text}». Команданың жоспары:\n${plan}\nЖоспарды мейірімді бағала: 2 күшті жағы, 1 ұсыныс. Қысқа.` })).text }
    catch { source = 'local'; fb = `**Тамаша жоспар!** 🤝\n- ${filled} қадам толтырылды\n- ${authors} адам үлес қосты\n\n**Ұсыныс:** жоспарды нақты күнге бөліп, кім жауапты екенін белгілеңдер.` }
    const pts = filled * 10 + (authors >= 2 ? 30 : 0)
    setResult({ fb, source, pts }); setBusy(false)
    reward({ xp: pts, coins: Math.round(pts / 3), reason: 'Командалық миссия' }); unlock('team'); fireworks()
  }
  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-4">
      <div className="card p-5">
        <h2 className="font-black text-xl">{m.title}</h2><p className="mt-1">{m.text}</p>
        <div className="flex flex-wrap gap-2 mt-3 items-center"><span className="text-sm font-bold">Команда:</span>{members.map((x, i) => <input key={i} className="input !min-h-[38px] !w-36 !py-1" value={x} placeholder={`${i + 1}-қатысушы`} onChange={e => setMembers(ms => ms.map((y, j) => j === i ? e.target.value : y))} />)}<button className="btn btn-soft btn-sm" onClick={() => setMembers(ms => [...ms, ''])}><Plus size={14} /></button></div>
        {m.steps.map((st, i) => (
          <div key={i} className="mt-3 rounded-2xl bg-white/80 p-3">
            <div className="font-bold">{i + 1}. {st}</div>
            <div className="flex flex-wrap gap-1 mt-1.5">{members.filter(Boolean).map(x => <button key={x} className="chip !text-xs" aria-pressed={answers[i]?.by === x} onClick={() => setAnswers(a => ({ ...a, [i]: { ...a[i], by: x } }))}>{x}</button>)}</div>
            <input className="input mt-2 !min-h-[40px]" value={answers[i]?.text || ''} onChange={e => setAnswers(a => ({ ...a, [i]: { by: a[i]?.by || members[0], text: e.target.value } }))} placeholder="Идея…" />
          </div>
        ))}
        <button className="btn btn-primary w-full mt-4" disabled={filled < m.steps.length || busy} onClick={finish}>{busy ? <Spinner label="Бағалануда…" /> : `Жоспарды тапсыру (${filled}/${m.steps.length})`}</button>
      </div>
      <div className="card p-4 self-start">
        {result ? <><div className="flex justify-between"><b>Нәтиже: +{result.pts} XP</b><SourceBadge source={result.source} /></div><div className="mt-2"><Markdown text={result.fb} /></div><button className="btn btn-soft w-full mt-3" onClick={() => { setM(null); setAnswers({}); setResult(null) }}>Басқа миссия</button></>
          : <Companion text={authors >= 2 ? 'Керемет ынтымақ! Бонус +30 XP 🤝' : 'Әр қадамға әр түрлі адам жауап берсе — бонус бар!'} mood="happy" />}
      </div>
    </div>
  )
}

// 8-кезең: «Білгірге сұрақ қой» — сабақтың контекстін білетін ЖИ-репетитор (Сократ әдісі).
// Қауіпсіздік: 1–4-сыныпқа еркін чат жоқ (тек дайын батырмалар); жеке дерек жіберілмейді;
// бір сабаққа сұрақ лимиті; сервердегі күндік лимит пен қауіп сүзгісі (/api/chat) сақталады.
// ЖИ қолжетімсіз болса — сабақтың өз деректерінен (балама түсіндіру, кеңестер) жауап береді.
import { useEffect, useRef, useState } from 'react'
import { Send, MessageCircleQuestion } from 'lucide-react'
import { Button, IconButton, Chip, BottomSheet } from './ui'
import { API_BASE, getToken } from '../lib/api'
import { useApp } from '../lib/store'
import { subjectOf } from './catalog'
import Markdown from '../components/Markdown'
import { faqFor } from '../data/faq'

const LIMIT = 12
const PRESETS_KID = ['Қайта, оңайырақ түсіндірші', 'Мысал келтірші', 'Бұл не үшін керек?']
const PRESETS = ['Бағыт бер', 'Ұғымды түсіндір', 'Ұқсас мысал көрсет']
const LEVELS = ['Бағыт', 'Ұғым', 'Мысал']
// Телефон, email, ЖСН сияқты жеке деректер — жіберілмейді
const PII = /(\+?7|8)[\s-]?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|[\w.+-]+@[\w-]+\.[\w.]+|\b\d{12}\b/

const clean = (t) => String(t || '').replace(/[*#_`|]/g, ' ').replace(/\s+/g, ' ').trim()

// ---- «Тірі» контекст: тапсырма блоктары оқушының қазіргі әрекетін осында жазады (код, қате, таңдалған жауап)
let LIVE = null
export const setLive = (o) => { LIVE = o ? { ...o, at: Date.now() } : null }
// Кез келген жерден Білгір терезесін ашып, сұрақ жіберу
export const openAsk = (q = '') => window.dispatchEvent(new CustomEvent('ayala:ask', { detail: { q } }))
function liveText() {
  if (!LIVE || Date.now() - LIVE.at > 10 * 60000) return ''
  const L = LIVE
  if (L.kind === 'code') return `Оқушының қазіргі коды:\n${String(L.code || '').slice(0, 1500)}\n${L.error ? 'Соңғы қате: ' + String(L.error).slice(0, 300) : ''}${L.out ? '\nШығыс: ' + String(L.out).slice(0, 300) : ''}`
  if (L.kind === 'choice') return `Сұрақ: ${L.q}. Оқушы таңдаған жауап: «${L.picked}» (${L.ok ? 'дұрыс' : 'қате'}).`
  if (L.kind === 'task') return `Оқушы «${L.title}» тапсырмасында ${L.ok ? 'дұрыс жауап берді' : 'қателесті'}${L.detail ? ': ' + L.detail : ''}.`
  return ''
}

// Қазіргі қадамның мәтіні — репетиторға контекст
export function stepContext(lesson, step) {
  if (step === 'intro') return { kind: 'кіріспе', text: [lesson.hook?.q, ...(lesson.goal || [])].filter(Boolean).join(' · ') }
  if (step === 'quiz') return { kind: 'квиз', text: 'Оқушы қорытынды квиз тапсырып жатыр. Жауаптарды айтпа, тек ойлануға көмектес. Тақырып сұрақтары: ' + lesson.quiz.slice(0, 4).map(q => q.q).join(' / ') }
  if (step === 'reflect' || step === 'finish') return { kind: 'рефлексия', text: 'Оқушы сабақты аяқтап, рефлексия жасап жатыр.' }
  const b = lesson.blocks[step]
  if (!b) return { kind: '', text: '' }
  const parts = [b.title, b.body, b.task, b.why]
  if (b.t === 'fill') parts.push(b.items.map(i => i.text).join(' / '))
  if (b.t === 'order') parts.push('Ретке қою тапсырмасы')
  if (b.t === 'match') parts.push('Сәйкестендіру тапсырмасы')
  if (b.t === 'code') parts.push('Python тапсырмасы. Бастапқы код: ' + b.starter)
  return { kind: b.t, text: clean(parts.filter(Boolean).join('. ')) }
}

// Ағынды жауап (SSE): мәтін бөлшектеп келеді, оқушы жауапты бірден көреді
async function streamChat(body, onDelta) {
  const tok = getToken()
  const res = await fetch(API_BASE + '/api/chat/stream', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status)
  const rd = res.body.getReader(), dec = new TextDecoder()
  let buf = '', got = ''
  for (;;) {
    const { value, done } = await rd.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2)
      if (!line.startsWith('data:')) continue
      let ev; try { ev = JSON.parse(line.slice(5)) } catch { continue }
      if (ev.type === 'delta') { got += ev.text; onDelta(got) }
      if (ev.type === 'error') throw new Error(ev.code || 'AI_ERROR')
    }
  }
  return got
}

// ЖИ жоқ кезде: сабақтың өз деректерінен кеңес
function offline(lesson, step, i) {
  const b = typeof step === 'number' ? lesson.blocks[step] : null
  if (b?.t === 'code' && b.hints?.length) return b.hints[Math.min(i, b.hints.length - 1)].t
  if (b?.alt) return b.alt
  if (b?.why) return b.why
  if (b?.body) return clean(b.body).slice(0, 260) + '…'
  return `«${lesson.title}» тақырыбының басты ойы: ${lesson.goal?.[0] || ''}. Слайдтарды қайта оқып көр — асықпа!`
}

// Білгір чатының күйі: хабарлар, ағынды жауап, лимит. Көмекшілер панелінде де, бөлек парақта да қолданылады.
export function useTutor(lesson, step, onSay) {
  const { s } = useApp()
  const kid = lesson.grade <= 4
  const [msgs, setMsgs] = useState([])
  const [busy, setBusy] = useState(false)
  const [level, setLevel] = useState(0) // 5–11-сынып: ашылған кеңес деңгейі (1 бағыт → 2 ұғым → 3 мысал)
  const used = useRef(0)
  const box = useRef(null)
  const stepRef = useRef(step); stepRef.current = step
  const send = async (q, presetIdx = -1) => {
    q = String(q || '').trim()
    if (!q || busy) return
    if (PII.test(q)) { setMsgs(m => [...m, { role: 'model', text: '🔒 Жеке деректерді (телефон, email, ЖСН) жазба — оларды ешкімге, ЖИ-ге де бермейміз. Сұрағыңды оларсыз жаз.' }]); return }
    if (used.current >= LIMIT) { setMsgs(m => [...m, { role: 'model', text: 'Бұл сабақтағы сұрақ лимиті бітті. Слайдтарды қайта қарап, «Түсінбедім» батырмасын қолданып көр немесе мұғаліміңнен сұра 🙂' }]); return }
    used.current++
    if (presetIdx >= 0 && !kid) setLevel(l => Math.max(l, presetIdx + 1))
    const history = msgs.slice(-8)
    setMsgs(m => [...m, { role: 'user', text: q }, { role: 'model', text: '', live: true }]); setBusy(true)
    const ctx = stepContext(lesson, stepRef.current)
    const lt = liveText()
    const body = { bot: 'tutor', text: q, history, age: kid ? 'kid' : s.profile.age === 'adult' ? 'teen' : s.profile.age, name: s.profile.name,
      lesson: { grade: lesson.grade, subject: subjectOf(lesson.grade), title: lesson.title, stepKind: ctx.kind, step: ctx.text + (lt ? '\n' + lt : '') } }
    const put = (t, done = false) => setMsgs(m => { const c = [...m]; c[c.length - 1] = { role: 'model', text: t, live: !done }; return c })
    let reply = ''
    try {
      reply = await Promise.race([streamChat(body, (t) => { put(t); box.current?.scrollTo({ top: 1e6 }) }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 30000))])
    } catch { /* желі жоқ немесе ЖИ кілті жоқ */ }
    if (!reply) reply = '📘 (ЖИ қазір қолжетімсіз — сабақтың өз кеңесі) ' + offline(lesson, stepRef.current, Math.max(0, presetIdx))
    put(reply, true); setBusy(false)
    onSay?.({ who: 'study', text: clean(reply).slice(0, 160) + (clean(reply).length > 160 ? '…' : '') })
    setTimeout(() => box.current?.scrollTo({ top: 1e6, behavior: 'smooth' }), 50)
  }
  return { msgs, busy, send, kid, level, box, left: LIMIT - used.current }
}

// Чаттың өзі (парақсыз): хабарлар, тақырыптың жиі сұрақтары, кеңес деңгейлері (5–11) немесе дайын батырмалар (1–4), енгізу жолы
export function TutorPanel({ tutor, lesson }) {
  const { msgs, busy, send, kid, level, box } = tutor
  const [text, setText] = useState('')
  return <div className="ask">
    <style>{CSS}</style>
    <div className="ask-msgs" ref={box} aria-live="polite">
      {!msgs.length && <p className="ask-hi">{kid ? 'Сәлем! Не көмек керек? Төмендегі батырманы бас 👇' : 'Қай жері түсініксіз? Сұрағыңды жаз немесе кеңестің деңгейін таңда.'}</p>}
      {!msgs.length && <div className="ask-faq"><small>Жиі қойылатын сұрақтар</small>{faqFor(lesson, kid ? 2 : 4).map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>}
      {msgs.map((m, i) => (m.role === 'model' && !m.text) ? null : <div key={i} className={'ask-m ' + m.role + (m.live ? ' live' : '')}>{m.role === 'model' ? <Markdown text={m.text} /> : m.text}</div>)}
      {busy && !msgs[msgs.length - 1]?.text && <div className="ask-m model ask-dots"><i /><i /><i /></div>}
    </div>
    <div className="ask-foot">
      {kid ? <div className="ask-pre">{PRESETS_KID.map(p => <Chip key={p} disabled={busy} onClick={() => send(p)}>{p}</Chip>)}</div>
        : <div className="ask-pre ask-lv" role="group" aria-label="Кеңес деңгейі">{PRESETS.map((p, i) => <Chip key={p} disabled={busy || i > level} onClick={() => send(p, i)} title={i > level ? 'Алдымен алдыңғы деңгейді аш' : ''}><b>{i + 1}</b> {LEVELS[i]}</Chip>)}</div>}
      {!kid && <form className="ask-in" onSubmit={e => { e.preventDefault(); send(text); setText('') }}>
        <input value={text} onChange={e => setText(e.target.value.slice(0, 400))} placeholder="Сұрағыңды жаз…" aria-label="Сұрақ" />
        <IconButton variant="primary" type="submit" label="Жіберу" disabled={busy || !text.trim()} onClick={(e) => { e.preventDefault(); send(text); setText('') }}><Send size={18} /></IconButton>
      </form>}
    </div>
  </div>
}

// Бөлек парақ (сабақтан тыс жерлерде): openAsk('...') шақыруымен ашылады
export default function Ask({ lesson, step, onSay, button = true }) {
  const tutor = useTutor(lesson, step, onSay)
  const [open, setOpen] = useState(false)
  const sendRef = useRef(tutor.send); sendRef.current = tutor.send
  useEffect(() => {
    const h = (e) => { setOpen(true); const q = e.detail?.q; if (q) setTimeout(() => sendRef.current(q), 150) }
    window.addEventListener('ayala:ask', h)
    return () => window.removeEventListener('ayala:ask', h)
  }, [])
  return <>
    {button && <Button variant="soft" size="sm" className="ask-open" icon={<MessageCircleQuestion size={18} />} onClick={() => setOpen(true)}>Білгірге сұрақ</Button>}
    <BottomSheet open={open} onClose={() => setOpen(false)} className="ask-sheet" title={<span className="ask-t"><b>Білгір</b><small>{tutor.kid ? 'Батырманы таңда' : `Бірге ойланамыз · ${tutor.left} сұрақ қалды`}</small></span>} icon={<img className="ask-av" src="/robots/study.webp" alt="" />}>
      <TutorPanel tutor={tutor} lesson={lesson} />
    </BottomSheet>
  </>
}

const CSS = `
.ask { display: flex; flex-direction: column; min-height: 0; }
.ask-sheet .ui-sheet-b { display: flex; flex-direction: column; padding-bottom: 0; }
.ask-lv .ui-chip b { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--ui-primary-soft, #E8F1FF); font-size: 12px; }
.ask-av { width: 36px; height: 36px; object-fit: contain; flex: none; }
.ask-t { display: flex; flex-direction: column; } .ask-t small { font: 600 var(--ui-fs-xs)/1.3 var(--ui-font); color: var(--ui-muted); }
.ask-msgs { flex: 1; overflow: auto; display: flex; flex-direction: column; gap: 8px; min-height: 140px; padding-bottom: 8px; }
.ask-hi { color: var(--ui-muted); font-size: var(--ui-fs-sm); margin: 0; }
.ask-faq { display: grid; gap: 6px; } .ask-faq small { font-size: var(--ui-fs-xs); font-weight: 800; color: var(--ui-muted); text-transform: uppercase; letter-spacing: .03em; }
.ask-faq details { border-radius: var(--ui-r-sm); background: var(--ui-surface-2); border: 1px solid var(--ui-line); padding: 10px 12px; }
.ask-faq summary { cursor: pointer; font-size: var(--ui-fs-sm); font-weight: 700; color: var(--ui-primary-soft-ink); min-height: 24px; }
.ask-faq p { margin: 6px 0 0; font-size: var(--ui-fs-sm); line-height: 1.45; color: var(--ui-ink-2); }
.ask-m { max-width: 88%; padding: 9px 12px; border-radius: 14px; font-size: var(--ui-fs-sm); line-height: 1.5; }
.ask-m.user { align-self: flex-end; background: var(--ui-primary); color: #fff; border-bottom-right-radius: 4px; }
.ask-m.model { align-self: flex-start; background: var(--ui-surface-2); border: 1px solid var(--ui-line); border-bottom-left-radius: 4px; color: var(--ui-ink); }
.ask-m.model p { margin: 0 0 6px; } .ask-m.model p:last-child { margin: 0; }
.ask-m pre { white-space: pre-wrap; font-size: 12px; background: #fff; padding: 6px; border-radius: 8px; }
.ask-m.live::after { content: '▍'; animation: askc 1s infinite; color: var(--ui-primary); } @keyframes askc { 50% { opacity: 0; } }
.ask-dots { display: flex; gap: 4px; } .ask-dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--ui-muted); animation: askb 1s infinite; }
.ask-dots i:nth-child(2) { animation-delay: .15s; } .ask-dots i:nth-child(3) { animation-delay: .3s; } @keyframes askb { 50% { transform: translateY(-4px); opacity: .5; } }
.ask-foot { position: sticky; bottom: 0; background: var(--ui-surface); padding: 8px 0 12px; border-top: 1px solid var(--ui-line); }
.ask-pre { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 6px; } .ask-pre .ui-chip { flex: none; }
.ask-in { display: flex; gap: 8px; align-items: center; }
.ask-in input { flex: 1; min-width: 0; min-height: var(--ui-tap); border: 1.5px solid var(--ui-line-2); border-radius: var(--ui-r-pill); padding: 0 16px; font: 500 var(--ui-fs-md) var(--ui-font); color: var(--ui-ink); }
.ask-in input:focus { outline: none; border-color: var(--ui-primary); }
`

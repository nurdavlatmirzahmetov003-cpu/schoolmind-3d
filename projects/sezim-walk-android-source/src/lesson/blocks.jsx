// Сабақ блоктары (6-кезең). Әр блок: { block, onResult(ok, xp), onDone(), helper(msg) } алады.
// onResult — әр жауаптан кейін (эмоция мониторы мен XP үшін), onDone — блок аяқталып, «Әрі қарай» ашылғанда.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, Reorder } from 'framer-motion'
import { Check, X, Lightbulb, Play, RotateCcw, ExternalLink, GripVertical, HelpCircle, Volume2, MessageCircleQuestion } from 'lucide-react'
import { Group, pagesOf, pageText } from './Content'
import { Button, IconButton, Chip, Card, Callout, ProgressDots, Tile, Tiles, Toast, Actions, BottomSheet } from './ui'
import PlatformCard from '../components/PlatformCard'
import { PLATFORM_INFO } from '../data/platforms'
import { setLive, openAsk } from './Ask'
import { focus } from './Wellbeing'
import { useSubNav, useEntry, useReport } from './nav'
import Markdown from '../components/Markdown'
import { uiSound, chime, haptic } from '../lib/fx'
import { XP } from './game'
import { PF } from './curriculum'
import { speak } from '../lib/voice'

const shuffle = (a, seed = 7) => { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]] } return r }

// ---------- Таңдау сұрағы (кіріспе, слайд тексеруі, квиз) ----------
// confirm — алдымен таңдау, сосын төменгі жолақтағы «Тексеру» (commitRef арқылы); onSelect — таңдау өзгергенде
export function Choice({ q, a, c, why, onAnswer, compact = false, confirm = false, commitRef, onSelect }) {
  const [pick, setPick] = useState(null)
  const [sel, setSel] = useState(null)
  const done = pick !== null
  // Жауап уақыты: тым жылдам басуды байқау үшін; фокус режимінде нұсқалар 1,8 с кейін ашылады
  const t0 = useRef(Date.now())
  const [wait, setWait] = useState(() => Date.now() < focus.until)
  useEffect(() => { t0.current = Date.now(); if (Date.now() < focus.until) { setWait(true); const x = setTimeout(() => setWait(false), 1800); return () => clearTimeout(x) } setWait(false) }, [q])
  // Сұрақ мәтініне байланған тұрақты араластыру: әр жолы бірдей, бірақ дұрыс жауап бір орында тұрмайды
  const order = useMemo(() => {
    let h = 2166136261
    for (const ch of String(q)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
    const idx = a.map((_, i) => i)
    for (let k = idx.length - 1; k > 0; k--) { h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0; const r = h % (k + 1); [idx[k], idx[r]] = [idx[r], idx[k]] }
    return idx
  }, [q, a])
  const choose = (i) => {
    if (done || wait || i === null) return
    setPick(i); const ok = i === c
    setLive({ kind: 'choice', q, picked: a[i], ok })
    window.dispatchEvent(new CustomEvent('ayala:answer', { detail: { ms: Date.now() - t0.current, ok, len: String(q).length + a.join(' ').length } }))
    ok ? chime('win') : chime('bad'); haptic(ok ? 12 : [20, 40, 20])
    onAnswer?.(ok, i)
  }
  if (commitRef) commitRef.current = () => choose(sel)
  const tap = (i) => { if (!confirm) return choose(i); if (done || wait) return; uiSound('tap'); setSel(i); onSelect?.(i) }
  return (
    <div className={'lc-choice' + (compact ? ' compact' : '')}>
      <p className="lc-q">{q}</p>
      {wait && <p className="lc-read">👀 Алдымен сұрақты түгел оқы…</p>}
      <div className="lc-opts" style={compact ? { gridTemplateColumns: `repeat(${a.some(t => String(t).length > 22) ? Math.min(a.length, 2) : Math.min(a.length, 4)}, 1fr)` } : undefined}>
        {order.map((i, pos) => {
          const t = a[i]
          const st = !done ? (sel === i ? ' sel' : '') : i === c ? ' ok' : i === pick ? ' bad' : ' dim'
          return (
            <motion.button key={i} type="button" className={'lc-opt' + st} onClick={() => tap(i)} whileTap={!done ? { scale: 0.97 } : undefined} disabled={wait || (done && i !== c && i !== pick)} aria-pressed={pick === i || (!done && sel === i)}>
              <span className="lc-opt-k">{String.fromCharCode(65 + pos)}</span><span>{t}</span>
              {done && i === c && <Check size={18} className="lc-opt-i" />}{done && i === pick && i !== c && <X size={18} className="lc-opt-i" />}
            </motion.button>
          )
        })}
      </div>
      <AnimatePresence>{done && why && <motion.p className={'lc-why ' + (pick === c ? 'ok' : 'bad')} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>{pick === c ? '✅ Дұрыс! ' : '💡 '}{why}</motion.p>}</AnimatePresence>
    </div>
  )
}

// ---------- Слайд визуалдары ----------
const WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1]
function Bulb({ on, onClick, label }) {
  return (
    <button type="button" className={'lc-bulb' + (on ? ' on' : '')} onClick={onClick} aria-pressed={on} aria-label={label}>
      <span className="lc-bulb-g" /><b>{on ? 1 : 0}</b>
    </button>
  )
}
function Visual({ v }) {
  const [bits, setBits] = useState(v?.bits || [])
  if (!v) return null
  if (v.kind === 'bulbs') return (
    <div className="lc-vis"><div className="lc-bulbs">{bits.map((b, i) => <Bulb key={i} on={!!b} label={`${i + 1}-бит`} onClick={() => { uiSound('tap'); setBits(x => x.map((y, j) => j === i ? 1 - y : y)) }} />)}</div>
      <small>Шамды басып көр: {bits.length === 1 ? 'бір бит — екі күй' : `${bits.join('')} — бір байт`}</small></div>
  )
  if (v.kind === 'units') return (
    <div className="lc-vis lc-stairs">{['Бит', 'Байт', 'КБ', 'МБ', 'ГБ'].map((u, i) => (
      <motion.div key={u} className="lc-step" style={{ height: 34 + i * 22 }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.12 }}>
        <b>{u}</b>{i > 0 && <small>×{i === 1 ? 8 : 1024}</small>}
      </motion.div>
    ))}</div>
  )
  // Кішкентайларға: үлкен эмодзи-суреттер, әрқайсысының астында атауы («🖥️ Монитор|⌨️ Пернетақта»)
  if (v.kind === 'emoji') return (
    <div className="lc-vis lc-emo">{v.items.map((it, i) => { const [e, ...t] = it.split(' '); return (
      <motion.div key={i} className="lc-emo-i" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.1, type: 'spring', stiffness: 260, damping: 16 }}><span>{e}</span><small>{t.join(' ')}</small></motion.div>
    ) })}</div>
  )
  if (v.kind === 'weights') {
    const bin = v.value.toString(2).padStart(8, '0').split('').map(Number)
    return (
      <div className="lc-vis"><div className="lc-weights">{WEIGHTS.map((w, i) => (
        <div key={w} className={'lc-w' + (bin[i] ? ' on' : '')}><small>{w}</small><b>{bin[i]}</b></div>
      ))}</div><small>{WEIGHTS.filter((w, i) => bin[i]).join(' + ')} = {v.value}</small></div>
    )
  }
  return null
}

// ---------- Слайд ----------
export function Slide({ block, onResult, onDone, helper, kid }) {
  const [alt, setAlt] = useState(false)
  const [answered, setAnswered] = useState(!block.check)
  const [sel, setSel] = useState(null)
  const commit = useRef(null)
  const pages = useMemo(() => pagesOf(block.body), [block.body])
  const quiz = !!(block.check || block.alt)
  const total = pages.length + (quiz ? 1 : 0)
  // Беттер төменгі жолақпен ауысады; қайта кіргенде — сол бет, артқа қайтқанда — соңғы бет
  const e = useEntry('page')
  const [pg, setPg] = useState(e === 'end' ? total - 1 : typeof e === 'number' ? Math.min(e, total - 1) : 0)
  const last = pg === total - 1, onQuiz = quiz && last
  useEffect(() => { if (last && !block.check) onDone() }, [last]) // eslint-disable-line react-hooks/exhaustive-deps
  const report = useReport()
  useEffect(() => { report({ page: pg }) }, [pg]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (d) => setPg(p => Math.max(0, Math.min(total - 1, p + d)))
  // Тексеру беті: алдымен жауапты таңдайды, сосын «Тексеру»; жауап берілген соң — қадамның «Әрі қарай» батырмасы
  const checking = onQuiz && block.check && !answered
  useSubNav({ back: pg > 0 ? () => go(-1) : null,
    next: !last ? () => go(1) : checking ? () => commit.current?.() : null,
    label: !last ? (pg === total - 2 && quiz ? 'Өзіңді тексер' : 'Әрі қарай') : 'Тексеру',
    disabled: checking && sel === null, hint: 'Жауапты таңда', total, cur: pg }, [pg, total, checking, sel === null])
  const listen = () => speak(onQuiz && block.check ? `${block.check.q} ${block.check.a.join(', ')}` : pageText(pages[pg]), { force: true })
  return (
    <div className="lc-slide">
      <div className="lc-sh"><h2 className="lc-h">{block.title}</h2>
        {kid ? <Button size="sm" variant="soft" icon={<Volume2 size={18} />} onClick={listen}>Тыңдау</Button>
          : <IconButton className="lc-listen-i" label="Дауыстап оқу" onClick={listen}><Volume2 size={20} /></IconButton>}</div>
      <AnimatePresence mode="wait">
        <motion.div key={pg} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
          {!onQuiz && <>
            {pg === 0 && <Visual v={block.visual} />}
            <div className="lx page">{pages[pg].map((g, k) => <Group key={k} g={g} i={k} lead={pg === 0 && k === 0} />)}</div>
          </>}
          {onQuiz && <div className="lc-qpage">
            {block.check ? <div className="lc-check"><Chip>Өзіңді тексер</Chip><Choice {...block.check} confirm commitRef={commit} onSelect={setSel} onAnswer={(ok) => { onResult(ok, ok ? XP.check : 0); if (!answered) { setAnswered(true); onDone() } }} /></div>
              : <Callout tone="ok">Бұл бөлімді оқып шықтың! Түсініксіз жері болса — төмендегі батырма.</Callout>}
            {block.alt && <Button variant="secondary" size="sm" className="lc-dunno" icon={<HelpCircle size={18} />} onClick={() => { uiSound('open'); setAlt(true) }}>Түсінбедім</Button>}
          </div>}
        </motion.div>
      </AnimatePresence>
      {block.alt && <BottomSheet open={alt} onClose={() => setAlt(false)} title="Басқаша түсіндірейін" icon={<img className="lc-alt-av" src="/robots/study.webp" alt="" />}>
        <p className="lc-alt-t">{block.alt}</p>
        <Button block icon={<MessageCircleQuestion size={18} />} onClick={() => { setAlt(false); setTimeout(() => openAsk(`«${block.title}» бөлімін түсінбедім. Басқаша, қарапайым мысалмен түсіндірші.`), 260) }}>Білгірден сұрау</Button>
        <Button block variant="ghost" onClick={() => { setAlt(false); helper({ who: 'study', text: 'Жарайсың! Енді сұраққа тағы бір қарап көр.' }) }}>Енді түсіндім</Button>
      </BottomSheet>}
    </div>
  )
}

// ---------- Екілік шамдар симуляциясы ----------
export function BinarySim({ block, onResult, onDone, helper }) {
  const [ti, setTi] = useState(0)
  const [bits, setBits] = useState(Array(8).fill(0))
  const [tries, setTries] = useState(0)
  const target = block.targets[ti]
  const sum = bits.reduce((a, b, i) => a + b * WEIGHTS[i], 0)
  const solved = ti >= block.targets.length
  useEffect(() => {
    if (solved || sum !== target) return
    chime('win'); haptic([10, 30, 10]); onResult(true, XP.binary)
    const t = setTimeout(() => { setTi(i => i + 1); setBits(Array(8).fill(0)); setTries(0) }, 900)
    return () => clearTimeout(t)
  }, [sum]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (solved) onDone() }, [solved]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tries === 10) helper({ who: 'study', text: block.hint }) }, [tries]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lc-sim">
      <h2 className="lc-h">{block.title}</h2>
      {!solved ? <>
        <p className="lc-target">Жина: <b>{target}</b> <span className="lc-prog">{ti + 1} / {block.targets.length}</span></p>
        <div className="lc-weights big">{WEIGHTS.map((w, i) => (
          <button key={w} type="button" className={'lc-w' + (bits[i] ? ' on' : '')} aria-pressed={!!bits[i]} aria-label={`${w} салмағы`}
            onClick={() => { uiSound('tap'); setTries(t => t + 1); setBits(b => b.map((x, j) => j === i ? 1 - x : x)) }}>
            <small>{w}</small><span className="lc-bulb-g" /><b>{bits[i]}</b>
          </button>
        ))}</div>
        <p className={'lc-sum' + (sum === target ? ' ok' : sum > target ? ' over' : '')}>Қазір: <b>{sum}</b> · екілік: <code>{bits.join('')}</code>{sum > target && ' — көп болып кетті, бір шамды сөндір'}</p>
      </> : <motion.p className="lc-done" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>🎉 Барлық санды жинадың! Енді сен екілік кодты оқи аласың.</motion.p>}
    </div>
  )
}

// ---------- Ретке қою (сүйреп немесе батырмамен) ----------
export function Order({ block, onResult, onDone }) {
  const [items, setItems] = useState(() => shuffle(block.items, block.items.length * 3 + 1))
  const [state, setState] = useState(null) // null | 'ok' | 'bad'
  const check = () => {
    const ok = items.every((t, i) => t === block.items[i])
    setState(ok ? 'ok' : 'bad'); ok ? chime('win') : chime('bad')
    onResult(ok, ok ? XP.order : 0); if (ok) onDone()
  }
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= items.length) return; const n = [...items]; [n[i], n[j]] = [n[j], n[i]]; setItems(n); setState(null) }
  // «Тексеру» — төменгі жолақтың негізгі батырмасы; дұрыс болған соң «Әрі қарай»
  useSubNav(state !== 'ok' ? { next: check, label: 'Тексеру' } : null, [state === 'ok'])
  return (
    <div>
      <h2 className="lc-h">{block.title}</h2>
      <p className="lc-sub">Сүйреп ауыстыр немесе ↑ ↓ батырмаларын бас.</p>
      <Reorder.Group axis="y" values={items} onReorder={(v) => { setItems(v); setState(null) }} className="lc-order">
        {items.map((t, i) => (
          <Reorder.Item key={t} value={t} className={'lc-ord' + (state === 'ok' ? ' ok' : state === 'bad' ? (t === block.items[i] ? ' ok' : ' bad') : '')}>
            <GripVertical size={22} className="lc-grip" /><span className="lc-ord-n">{i + 1}</span><span className="lc-ord-t">{t}</span>
            {state && <span className="lc-ord-i" aria-label={t === block.items[i] ? 'дұрыс' : 'қате'}>{(state === 'ok' || t === block.items[i]) ? <Check size={18} /> : <X size={18} />}</span>}
            <span className="lc-ord-btns"><IconButton label="Жоғары" onClick={() => move(i, -1)}>↑</IconButton><IconButton label="Төмен" onClick={() => move(i, 1)}>↓</IconButton></span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      {state === 'ok' && <p className="lc-why ok">✅ Дұрыс! {block.why}</p>}
      {state === 'bad' && <><p className="lc-why bad">Жасыл ✓ қадамдар дұрыс орында тұр. Қызыл ✗ қадамдарды ауыстырып, қайта тексер.</p>
        <Button size="sm" variant="ghost" className="lc-retry" icon={<RotateCcw size={16} />} onClick={() => { uiSound('tap'); setState(null) }}>Қайта көру</Button></>}
    </div>
  )
}

// ---------- Сәйкестендіру ----------
export function Match({ block, onResult, onDone }) {
  // Оң жақтағы жауаптар қайталануы мүмкін («Болады», «Болмайды») — әр батырманы индексімен ажыратамыз, мәтінді trim-мен салыстырамыз
  const rights = useMemo(() => shuffle(block.pairs.map((p, i) => ({ v: p[1].trim(), i })), 11), [block])
  const [sel, setSel] = useState(null)
  const [done, setDone] = useState({}) // сол жақ индексі → оң жақ батырма индексі
  const [bad, setBad] = useState(null)
  const all = Object.keys(done).length === block.pairs.length
  const usedR = new Set(Object.values(done))
  const pickRight = (r) => {
    if (sel === null) return
    const ok = block.pairs[sel][1].trim() === r.v
    if (ok) { setDone(d => ({ ...d, [sel]: r.i })); chime('ok'); setSel(null) } else { setBad(r.i); chime('bad'); setTimeout(() => setBad(null), 600) }
    onResult(ok, 0)
  }
  useEffect(() => { if (all) { onResult(true, XP.match); onDone() } }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <h2 className="lc-h">{block.title}</h2>
      <p className="lc-sub">Алдымен сол жақтағысын, сосын оған сәйкесін бас.</p>
      <div className="lc-match">
        <div>{block.pairs.map((p, i) => <button key={i} type="button" className={'lc-m' + (done[i] !== undefined ? ' ok' : sel === i ? ' sel' : '')} disabled={done[i] !== undefined} onClick={() => { uiSound('tap'); setSel(i) }}>{p[0]}</button>)}</div>
        <div>{rights.map(r => { const used = usedR.has(r.i); return <button key={r.i} type="button" className={'lc-m' + (used ? ' ok' : bad === r.i ? ' bad' : '')} disabled={used} onClick={() => pickRight(r)}>{r.v}</button> })}</div>
      </div>
      {all && <p className="lc-why ok">✅ Барлық жұп табылды!</p>}
    </div>
  )
}

// ---------- Бос орынды толтыру ----------
export function Fill({ block, onResult, onDone }) {
  const [ans, setAns] = useState({})
  const all = block.items.every((it, i) => ans[i] === it.a)
  useEffect(() => { if (all) onDone() }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <h2 className="lc-h">{block.title}</h2>
      <div className="lc-fill">
        {block.items.map((it, i) => {
          const [pre, post] = it.text.split('___'); const v = ans[i]
          return (
            <div key={i} className="lc-fl">
              <p>{pre}<span className={'lc-blank' + (v === undefined ? '' : v === it.a ? ' ok' : ' bad')}>{v ?? '___'}{v !== undefined && <i aria-hidden="true">{v === it.a ? '✓' : '✗'}</i>}</span>{post}</p>
              {v !== undefined && v !== it.a && <small className="lc-fl-retry">Басқа нұсқаны таңдап көр</small>}
              <div className="lc-chips">{it.options.map(o => <Chip key={o} className={'lc-chip' + (v === o ? (o === it.a ? ' ok' : ' bad') : '')} on={v === o} disabled={v === it.a}
                onClick={() => { const ok = o === it.a; setAns(a => ({ ...a, [i]: o })); ok ? chime('ok') : chime('bad'); onResult(ok, ok ? XP.fill : 0) }}>{o}</Chip>)}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Python тапсырмасы — жалқау жүктеу ----------
// Редактор (CodeMirror) мен Python бөлек файлда: тек Python қадамына келгенде жүктеледі.
const CodeTaskLazy = lazy(() => import('./CodeTask'))
function CodeTask(props) {
  return <Suspense fallback={<div className="lc-code-wait" role="status"><h2 className="lc-h">{props.block.title}</h2><div className="lc-code-sk"><span className="ui-spin" aria-hidden="true" />Код редакторы ашылып жатыр…</div></div>}>
    <CodeTaskLazy {...props} />
  </Suspense>
}

// ---------- Платформа (ішкі зертхана немесе сыртқы сайт) ----------
export const PLATFORMS = {
  'ayala-lab': { name: 'Ayala зертханасы', logo: '/logo-mark.png', about: 'Сайттың ішінде, тіркелусіз' },
}
export function Platform({ block, onResult, onDone }) {
  const p = PLATFORMS[block.platform] || (PF[block.platform] && { name: PF[block.platform].name, logo: '/logo-mark.png', about: /^https?:/.test(PF[block.platform].url) ? 'Сыртқы сайт — жаңа терезеде ашылады' : 'Сайттың ішінде, тіркелусіз' }) || { name: block.platform, logo: '/logo-mark.png' }
  const [done, setDone] = useState(false)
  const ext = /^https?:/.test(block.href)
  // «Орындадым» — төменгі жолақтың негізгі әрекеті; белгілеген соң «Әрі қарай»
  const mark = () => { setDone(true); chime('ok'); onResult(true, XP.platform); onDone() }
  useSubNav(!done ? { next: mark, label: 'Орындадым' } : null, [done])
  return (
    <div>
      <h2 className="lc-h">{block.title}</h2>
      <p className="lc-task">{block.task}</p>
      {PLATFORM_INFO[block.platform] ? <div className="lc-where"><Chip>Қайда орындаймыз?</Chip><PlatformCard id={block.platform} href={block.href} compact /></div>
        : <Card tone="tint" className="lc-plat">
          <img src={p.logo} alt="" /><div><b>{p.name}</b><small>{p.about}</small></div>
          <Button href={block.href} external={ext} iconRight={ext ? <ExternalLink size={15} /> : null} onClick={() => uiSound('open')}>Ашу</Button>
        </Card>}
      {!done ? <p className="lc-sub lc-plat-n">Платформада орындап болған соң, төмендегі «Орындадым» батырмасын бас.</p> : <Callout tone="ok">Жарайсың! Тапсырма белгіленді.</Callout>}
    </div>
  )
}

// ---------- Квиз ----------
export function Quiz({ quiz, onResult, onFinish }) {
  // Қайта кіргенде: сұрақ нөмірі, жүректер, қалқан және ұпай сақталады
  const e = useEntry('quiz')
  const R = e && e.i < quiz.length ? e : null
  const [i, setI] = useState(R?.i || 0)
  const [ans, setAns] = useState(null)
  const [hearts, setHearts] = useState(R?.hearts ?? 3)
  const [shield, setShield] = useState(R?.shield || 'ready') // ready → armed → used
  const [fx, setFx] = useState(null)
  const right = useRef(R?.right || 0), fast = useRef(R?.fast || 0), shown = useRef(Date.now()), hard = useRef(R?.hard || null)
  const q = quiz[i]
  useEffect(() => { if (!fx) return; const t = setTimeout(() => setFx(null), 2500); return () => clearTimeout(t) }, [fx])
  const report = useReport()
  useEffect(() => { shown.current = Date.now(); report({ quiz: { i, hearts, shield: shield === 'armed' ? 'ready' : shield, right: right.current, fast: fast.current, hard: hard.current } }) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (ok) => {
    setAns(ok)
    const ms = Date.now() - shown.current, quick = ms >= 2500 && ms < 12000
    if (ok) { right.current++; if (quick) fast.current++; onResult(true, XP.quiz + (quick ? 2 : 0)); setFx(quick ? '⚡ Жылдам жауап! +2 XP' : null) }
    else if (shield === 'armed') { setShield('used'); setFx('🛡️ Қалқан жүректі сақтап қалды!'); onResult(false, 0, { shielded: true }) }
    else { setHearts(h => Math.max(0, h - 1)); setFx('💔 −1 жүрек'); if (!hard.current) hard.current = q.q; onResult(false, 0, { quiz: true }) }
  }
  const next = () => { if (ans === null) return; setFx(null); if (i + 1 < quiz.length) { setI(i + 1); setAns(null) } else onFinish(right.current / quiz.length, { hearts, fast: fast.current, hard: hard.current }) }
  useSubNav({ next, label: i + 1 < quiz.length ? 'Келесі сұрақ' : 'Нәтижені көру', disabled: ans === null, hint: 'Алдымен жауап бер' }, [i, ans])
  return (
    <div>
      {/* Бір жол: ⚔️ 3/10 · ❤️❤️❤️ · 🛡️ (360 px-те де сынбайды) */}
      <div className="lc-qhead">
        <span className="lc-qn" aria-label={`Квиз-арена: ${i + 1}-сұрақ, барлығы ${quiz.length}`}>⚔️ {i + 1}/{quiz.length}</span>
        <span className="lc-hearts" aria-label={hearts + ' жүрек'}>{[0, 1, 2].map(k => <motion.i key={k} animate={{ scale: k < hearts ? 1 : 0.7, opacity: k < hearts ? 1 : 0.25 }}>❤️</motion.i>)}</span>
        <Chip className={'lc-shield ' + shield} on={shield === 'armed'} disabled={shield !== 'ready' || ans !== null} onClick={() => { uiSound('tap'); setShield('armed') }}
          aria-label={shield === 'ready' ? 'Қалқан: бір қате жауапта жүрек жоғалмайды' : shield === 'armed' ? 'Қалқан қосулы' : 'Қалқан қолданылды'} title="Бір қате жауапта жүрек жоғалмайды">🛡️{shield === 'armed' ? ' қосулы' : ''}</Chip>
      </div>
      <div className="lc-qbar"><i style={{ width: (i / quiz.length) * 100 + '%' }} /></div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }}>
          <Choice {...q} onAnswer={answer} />
        </motion.div>
      </AnimatePresence>
      <Toast show={!!fx} tone={fx?.startsWith('💔') ? 'bad' : fx?.startsWith('🛡') ? 'info' : 'ok'}>{fx}</Toast>
    </div>
  )
}

// Мәтін өрісі: жазған сайын биіктейді; телефонда фокус алғанда пернетақтаның үстіне шығады
function Area({ value, onChange, ...rest }) {
  const ref = useRef(null)
  useEffect(() => { const el = ref.current; if (!el) return; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, 240) + 'px' }, [value])
  return <textarea ref={ref} value={value} onChange={onChange} onFocus={(e) => { const el = e.target; setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300) }} {...rest} />
}

// ---------- Рефлексия ----------
const LIGHTS = [{ id: 'green', e: '🟢', t: 'Түсіндім, өзім түсіндіре аламын' }, { id: 'yellow', e: '🟡', t: 'Түсіндім, бірақ сұрағым бар' }, { id: 'red', e: '🔴', t: 'Әлі түсінбедім, көмек керек' }]
const THUMBS = [{ id: 'up', e: '👍', t: 'Бәрі түсінікті' }, { id: 'side', e: '👌', t: 'Жартылай' }, { id: 'down', e: '👎', t: 'Қиын болды' }]
const METHODS = [{ id: 'stars', t: '⭐⭐🙏 Екі жұлдыз, бір тілек' }, { id: '321', t: '3-2-1' }, { id: 'thumb', t: '👍 Басбармақ' }]
export function Reflection({ onSubmit, goals = [], inClass = false }) {
  const [light, setLight] = useState(null)
  const [method, setMethod] = useState('stars')
  const [stars, setStars] = useState('')
  const [wish, setWish] = useState('')
  const [t3, setT3] = useState('')
  const [t2, setT2] = useState('')
  const [t1, setT1] = useState('')
  const [thumb, setThumb] = useState(null)
  const [can, setCan] = useState([])
  const [question, setQuestion] = useState('')
  const toggle = (k) => { uiSound('tap'); setCan(c => c.includes(k) ? c.filter(x => x !== k) : [...c, k]) }
  const parts = ['light', ...(goals.length ? ['can'] : []), 'write', 'ask']
  const [p, setP] = useState(0)
  const cur = parts[p]
  const lastP = p === parts.length - 1
  const submit = () => onSubmit({ light, method, stars: stars.trim(), wish: wish.trim(), three: [t3, t2, t1].map(x => x.trim()), thumb, can, question: question.trim() })
  useSubNav({ back: p > 0 ? () => setP(x => x - 1) : null, next: lastP ? submit : () => setP(x => x + 1), label: lastP ? 'Аяқтау' : 'Әрі қарай', disabled: !light, hint: 'Бағдаршамнан түс таңда', total: parts.length, cur: p }, [p, !light, lastP])
  return (
    <div className="lc-refl">
      <div className="lc-sh"><h2 className="lc-h">Рефлексия</h2></div>
      {cur === 'light' && <Card tone="tint" title="«Бағдаршам»" num={1}>
        <p className="lc-sub">Өзіңе адал баға бер — бұл тек өзіңе және мұғалімге (анонимді жиынтықта) көмектеседі.</p>
        <div className="lc-lights">{LIGHTS.map(l => <Tile key={l.id} row className="lc-light" icon={l.e} title={l.t} on={light === l.id} onClick={() => { uiSound('tap'); setLight(l.id) }} />)}</div>
        {light === 'red' && <Callout tone="info">Түсінбеу — қалыпты. Білгірге сұрақ қойып немесе «Түсінбедім» батырмасымен қайта оқып көр. Мұғалімге де белгі барады (атың көрсетілмейді).</Callout>}
      </Card>}
      {cur === 'can' && <Card tone="tint" title="Мен не істей аламын?" num={2}>
        <div className="lc-can">{goals.map((g, k) => <Tile key={k} row className="lc-can-i" icon={can.includes(k) ? '✅' : '⬜'} title={g} on={can.includes(k)} onClick={() => toggle(k)} />)}</div>
      </Card>}
      {cur === 'write' && <Card tone="tint" title="Ойыңды жаз" num={goals.length ? 3 : 2}>
        <div className="lc-methods" role="tablist">{METHODS.map(m => <Chip key={m.id} role="tab" aria-selected={method === m.id} on={method === m.id} onClick={() => setMethod(m.id)}>{m.t}</Chip>)}</div>
        {method === 'stars' && <>
          <label className="lc-lbl">⭐⭐ Екі жұлдыз: бүгін не жақсы шықты?<Area value={stars} onChange={e => setStars(e.target.value)} maxLength={300} rows={2} placeholder="Мысалы: екілік кодты өзім аудардым" /></label>
          <label className="lc-lbl">🙏 Бір тілек: келесі жолы нені жақсартқым келеді?<Area value={wish} onChange={e => setWish(e.target.value)} maxLength={300} rows={2} placeholder="Мысалы: кодты асықпай тексеремін" /></label>
        </>}
        {method === '321' && <>
          <label className="lc-lbl">3️⃣ Үйренген 3 жаңа нәрсе<Area value={t3} onChange={e => setT3(e.target.value)} maxLength={300} rows={2} /></label>
          <label className="lc-lbl">2️⃣ Маған қызық болған 2 нәрсе<Area value={t2} onChange={e => setT2(e.target.value)} maxLength={200} rows={2} /></label>
          <label className="lc-lbl">1️⃣ Әлі де бар 1 сұрағым<Area value={t1} onChange={e => setT1(e.target.value)} maxLength={200} rows={1} /></label>
        </>}
        {method === 'thumb' && <Tiles min={96} className="lc-thumbs">{THUMBS.map(t => <Tile key={t.id} className="lc-thumb" icon={t.e} title={t.t} on={thumb === t.id} onClick={() => { uiSound('tap'); setThumb(t.id) }} />)}</Tiles>}
      </Card>}
      {cur === 'ask' && <Card tone="tint" title="Сұрағым бар" num="?">
        <label className="lc-lbl">Мұғалімге анонимді сұрақ (міндетті емес){!inClass && <small> · сыныпқа қосылсаң, мұғаліміңе барады</small>}<Area value={question} onChange={e => setQuestion(e.target.value)} maxLength={200} rows={2} placeholder="Мысалы: while мен for-дың айырмасын тағы түсіндіресіз бе?" /></label>
      </Card>}
    </div>
  )
}

export const BLOCKS = { slide: Slide, binary: BinarySim, order: Order, match: Match, fill: Fill, code: CodeTask, platform: Platform }
export { RotateCcw }

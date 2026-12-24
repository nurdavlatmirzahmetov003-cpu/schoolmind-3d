// 03-кезең: 6 сабаққа арналған қолжетімді интерактивті практика виджеттері (D1–D6).
// Әр виджет: пернетақта + түрту (tap-to-select), сәтті және түзетуге болатын қате кезінде
// анық қазақша кері байланыс, және 3 балдық практика рубрикасына дәлел береді.
import { useEffect, useMemo, useState } from 'react'
import { Check, RotateCcw, Play, Pause, StepForward, StepBack, ShieldCheck, MessageSquareHeart, SearchCheck, Repeat, BarChart3, Crosshair } from 'lucide-react'
import { generateSortSteps, D6_KNN_DATASET, D6_UNLABELED_DATASET, evaluateKnn } from './classPlans'
import { uiSound, chime } from '../lib/fx'

// =========================================================================
// D1 · Қауіпсіздік қалқаны (Safety Shield) — пернетақта/басу арқылы сұрыптау
// =========================================================================
const D1_CARDS = [
  { id: 'c1', text: 'Үй мекенжайы: Абай к-сі, 14', kind: 'private', why: 'Мекенжай арқылы сені тауып алуға болады — бұл жеке ақпарат.' },
  { id: 'c2', text: 'Сүйікті түсім — көгілдір', kind: 'public', why: 'Сүйікті түс сенің жеке басыңа қауіп төндірмейді — ортақ ақпарат.' },
  { id: 'c3', text: 'Ойын аккаунтының құпиясөзі', kind: 'private', why: 'Құпиясөз — жеке кілт, оны ешкімге айтпаймыз.' },
  { id: 'c4', text: 'Мектептегі кітап көрмесі туралы хабарландыру', kind: 'public', why: 'Мектептің жалпы хабарландыруы — бәріне арналған ашық ақпарат.' },
]
const D1_SCENARIOS = [
  {
    id: 's1',
    title: '🎁 «ТЕГІН СЫЙЛЫҚ ҰТТЫҢ! ДӘЛ ҚАЗІР БАС!» жарқылдаған батырмасы',
    options: [
      { id: 'click', label: 'Бірден басып көремін', ok: false, fb: 'Тоқта! Жарқылдаған «тегін сыйлық» батырмасы алдау болуы мүмкін. Қайта таңдап көр.' },
      { id: 'safe', label: 'Баспаймын, бетті жауып ересекке көрсетемін', ok: true, fb: 'Дұрыс! Күдікті батырманы баспай, сенімді ересекке көрсету — ең қауіпсіз әрекет.' },
    ],
  },
  {
    id: 's2',
    title: '💬 Бейтаныс ойыншы: «Қай мектепте оқисың? Фотоңды жіберші»',
    options: [
      { id: 'tell', label: 'Мектебімді жазып жіберемін', ok: false, fb: 'Қауіпті! Бейтаныс адамға мектеп пен фото жіберуге болмайды. Тағы байқап көр.' },
      { id: 'safe', label: 'Жауап бермеймін, деректі жасырамын, ата-анама айтамын', ok: true, fb: 'Жарайсың! Үш ереже орындалды: тоқта, жасыр, ересекке айт.' },
    ],
  },
]

export function SafetyShieldWidget({ value = {}, onChange }) {
  const picks = value.picks || {}
  const scens = value.scens || {}
  const [fb, setFb] = useState(null)

  const chooseCard = (card, kind) => {
    uiSound('tap')
    const ok = card.kind === kind
    if (ok) chime('ok')
    setFb({ ok, text: ok ? `Дұрыс! ${card.why}` : `Қайта байқап көр: «${card.text}» — ${card.kind === 'private' ? 'бұл деректі бейтаныс білмеуі керек.' : 'бұл жалпы ақпарат, жеке басыңды ашпайды.'}` })
    onChange?.(prev => {
      const nextPicks = { ...(prev.picks || {}), [card.id]: kind }
      const curScens = prev.scens || {}
      const sortedOk = D1_CARDS.every(c => nextPicks[c.id] === c.kind)
      const scensOk = D1_SCENARIOS.every(s => curScens[s.id] === 'safe')
      return { ...prev, picks: nextPicks, r1: sortedOk, r2: scensOk }
    })
  }

  const chooseScen = (s, opt) => {
    uiSound('tap')
    if (opt.ok) chime('ok')
    setFb({ ok: opt.ok, text: opt.fb })
    onChange?.(prev => {
      const curPicks = prev.picks || {}
      const nextScens = { ...(prev.scens || {}), [s.id]: opt.id }
      const sortedOk = D1_CARDS.every(c => curPicks[c.id] === c.kind)
      const scensOk = D1_SCENARIOS.every(sc => nextScens[sc.id] === 'safe')
      return { ...prev, scens: nextScens, r1: sortedOk, r2: scensOk }
    })
  }

  const sortedCount = D1_CARDS.filter(c => picks[c.id] === c.kind).length
  const scensCount = D1_SCENARIOS.filter(s => scens[s.id] === 'safe').length

  return (
    <div className="pw-box">
      <div className="pw-head">
        <span className="pw-ic"><ShieldCheck size={20} /></span>
        <div><b>Қауіпсіздік қалқаны</b><small>Пернетақта не басу арқылы әр карточканы дұрыс себетке қой ({sortedCount}/{D1_CARDS.length})</small></div>
      </div>

      <div className="pw-list">
        {D1_CARDS.map(c => {
          const cur = picks[c.id]
          const isOk = cur === c.kind
          return (
            <div key={c.id} className={`pw-row ${cur ? (isOk ? 'is-ok' : 'is-bad') : ''}`}>
              <span className="pw-card-txt">{c.text}</span>
              <div className="pw-btns" role="group" aria-label={c.text}>
                <button type="button" className={`pw-btn ${cur === 'private' ? (isOk ? 'on-ok' : 'on-bad') : ''}`}
                  aria-pressed={cur === 'private'} onClick={() => chooseCard(c, 'private')}>🔒 Жеке (жасыру)</button>
                <button type="button" className={`pw-btn ${cur === 'public' ? (isOk ? 'on-ok' : 'on-bad') : ''}`}
                  aria-pressed={cur === 'public'} onClick={() => chooseCard(c, 'public')}>🌐 Ортақ (айтуға болады)</button>
              </div>
            </div>
          )
        })}
      </div>

      <p className="pw-subh">2 жағдайға қауіпсіз жауап таңда ({scensCount}/{D1_SCENARIOS.length})</p>
      <div className="pw-list">
        {D1_SCENARIOS.map(s => (
          <div key={s.id} className="pw-scen">
            <p className="pw-scen-t">{s.title}</p>
            <div className="pw-opts">
              {s.options.map(opt => {
                const picked = scens[s.id] === opt.id
                return (
                  <button key={opt.id} type="button"
                    className={`pw-opt ${picked ? (opt.ok ? 'on-ok' : 'on-bad') : ''}`}
                    onClick={() => chooseScen(s, opt)}>{opt.label}</button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}
    </div>
  )
}

// =========================================================================
// D2 · Хабарлама реңкін өзгерту (Tone Rewrite)
// =========================================================================
const D2_TONE_OPTS = [
  { id: 'blunt', label: 'Дөрекі / бұйрықшыл', ok: true, fb: 'Дұрыс анықтадың! Бұл сөйлем бұйрық пен айыптау реңкінде жазылған.' },
  { id: 'polite', label: 'Сыпайы өтініш', ok: false, fb: 'Қайта оқып көр: «Тез жібер, жалқау!» деген сөйлемде сыпайылық бар ма? Қайта таңда.' },
]
const D2_ALTS = [
  { id: 'polite', title: 'Сыпайы', text: '«Өтінемін, бүгінгі слайдты жібере аласың ба? Алдын ала рақмет!»' },
  { id: 'calm', title: 'Сабырлы', text: '«Маған бүгінгі тапсырманың беті керек еді. Бос болғанда жібересің бе?»' },
  { id: 'empathy', title: 'Жанашыр', text: '«Шаршаған шығарсың, бірақ мүмкін болса тапсырманы бірге қарап шығайық па?»' },
]
const D2_STARTERS = ['Өтінемін, …', 'Рақмет, маған … көмектесе аласың ба?', 'Бос болғанда … жібересің бе?']

export function ToneRewriteWidget({ value = {}, onChange }) {
  const [fb, setFb] = useState(null)
  const tonePick = value.tonePick || ''
  const chosenStyle = value.chosenStyle || ''
  const rewrite = value.rewrite || ''

  const pickTone = (o) => {
    uiSound('tap')
    if (o.ok) chime('ok')
    setFb({ ok: o.ok, text: o.fb })
    onChange?.({ ...value, tonePick: o.id, r1: o.ok })
  }

  const updateRewrite = (txt) => {
    const politeWord = /(өтінемін|рақмет|кешір|мүмкін|бірге|көмектес|сыпайы|аласың ба|бересің бе)/i.test(txt)
    const ok = txt.trim().length >= 12 && politeWord
    onChange?.({ ...value, rewrite: txt, r2: ok })
  }

  return (
    <div className="pw-box">
      <div className="pw-head">
        <span className="pw-ic"><MessageSquareHeart size={20} /></span>
        <div><b>Хабарлама реңкін өзгерту</b><small>Дөрекі сөйлемді талдап, сыпайы қазақша нұсқа жаз</small></div>
      </div>

      <blockquote className="pw-quote">Ойдан шығарылған хабарлама: «Үй жұмысын тез жібер, жалқау! Қазір керек!»</blockquote>

      <p className="pw-subh">1. Бұл хабарламаның реңкі қандай?</p>
      <div className="pw-opts">
        {D2_TONE_OPTS.map(o => (
          <button key={o.id} type="button" className={`pw-opt ${tonePick === o.id ? (o.ok ? 'on-ok' : 'on-bad') : ''}`}
            onClick={() => pickTone(o)}>{o.label}</button>
        ))}
      </div>
      {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}

      <p className="pw-subh">2. Үш балама реңкті салыстыр (біреуін таңдап көр):</p>
      <div className="pw-alts">
        {D2_ALTS.map(a => (
          <button key={a.id} type="button" className={`pw-alt ${chosenStyle === a.id ? 'on-ok' : ''}`}
            onClick={() => { uiSound('tap'); onChange?.({ ...value, chosenStyle: a.id }) }}>
            <b>{a.title}</b><span>{a.text}</span>
          </button>
        ))}
      </div>

      <p className="pw-subh">3. Жұбыңмен өз сыпайы қазақша нұсқаңды жаз:</p>
      <div className="pw-chips">
        {D2_STARTERS.map(st => (
          <button key={st} type="button" className="pw-chip" onClick={() => updateRewrite(st.replace('…', ''))}>{st}</button>
        ))}
      </div>
      <textarea className="pw-ta" rows={2} value={rewrite} maxLength={240}
        placeholder="Мысалы: Өтінемін, үй жұмысының бетін жібере аласың ба? Рақмет!"
        onChange={e => updateRewrite(e.target.value)} />
      {rewrite.trim().length > 0 && (
        <div role="status" className={`pw-fb ${value.r2 ? 'ok' : 'bad'}`}>
          {value.r2 ? '✅ Сыпайы әрі түсінікті қазақша нұсқа сақталды!' : '💡 «Өтінемін», «рақмет» немесе «аласың ба?» сияқты сыпайы сөз қосып толықтыр.'}
        </div>
      )}
    </div>
  )
}

// =========================================================================
// D3 · Дәлелдер тақтасы (Evidence Board)
// =========================================================================
const D3_EVIDENCE = [
  { id: 'e1', text: '«Мәтін тым тегіс әрі “қорытындылай келе” деген сөз бар»', kind: 'clue', why: 'Бұл — тек жанама белгі (clue): адам да солай жаза алады, 100% дәлел емес.' },
  { id: 'e2', text: '«Оқулықтың 12-бетіндегі және ресми мұрағаттағы дата ЖИ жазған датадан басқаша»', kind: 'proof', why: 'Бұл — нақты дәлел (proof): тәуелсіз сенімді дереккөзбен расталған.' },
]
const D3_DECISIONS = [
  { id: 'copy', label: 'ЖИ жазған баяндаманы еш тексермей өз атымнан өткіземін', ok: false, fb: 'Бұл академиялық адалдықты бұзады және қате фактілер кетуі мүмкін. Қайта таңда.' },
  { id: 'honest', label: 'Фактілерді сенімді дереккөзден тексеремін, мәтінді өзім жазып, ЖИ көмегін ашық көрсетемін', ok: true, fb: 'Дұрыс! Келісім, дәлел және авторлық ашықтық толық сақталды.' },
]

export function EvidenceBoardWidget({ value = {}, onChange }) {
  const ev = value.ev || {}
  const checks = value.checks || {}
  const dec = value.dec || ''
  const [fb, setFb] = useState(null)

  const pickEv = (item, kind) => {
    uiSound('tap')
    const ok = item.kind === kind
    if (ok) chime('ok')
    setFb({ ok, text: ok ? `Дұрыс! ${item.why}` : `Қайта салыстыр: ${item.why}` })
    const nextEv = { ...ev, [item.id]: kind }
    const evOk = D3_EVIDENCE.every(x => nextEv[x.id] === x.kind)
    onChange?.({ ...value, ev: nextEv, r2: evOk })
  }

  const toggleCheck = (k) => {
    uiSound('tap')
    const next = { ...checks, [k]: !checks[k] }
    const allChecked = ['consent', 'evidence', 'attribution'].every(x => next[x])
    onChange?.({ ...value, checks: next, r1: allChecked })
  }

  const pickDec = (d) => {
    uiSound('tap')
    if (d.ok) chime('ok')
    setFb({ ok: d.ok, text: d.fb })
    onChange?.({ ...value, dec: d.id, r3: d.ok })
  }

  return (
    <div className="pw-box">
      <div className="pw-head">
        <span className="pw-ic"><SearchCheck size={20} /></span>
        <div><b>Дәлелдер тақтасы</b><small>Жанама белгі мен нақты дәлелді ажырат және этикалық чек-листті тексер</small></div>
      </div>

      <p className="pw-subh">1. Белгі ме (clue), әлде дәлел ме (proof)?</p>
      <div className="pw-list">
        {D3_EVIDENCE.map(item => {
          const cur = ev[item.id]
          const isOk = cur === item.kind
          return (
            <div key={item.id} className={`pw-row ${cur ? (isOk ? 'is-ok' : 'is-bad') : ''}`}>
              <span className="pw-card-txt">{item.text}</span>
              <div className="pw-btns">
                <button type="button" className={`pw-btn ${cur === 'clue' ? (isOk ? 'on-ok' : 'on-bad') : ''}`}
                  onClick={() => pickEv(item, 'clue')}>🔍 Жанама белгі</button>
                <button type="button" className={`pw-btn ${cur === 'proof' ? (isOk ? 'on-ok' : 'on-bad') : ''}`}
                  onClick={() => pickEv(item, 'proof')}>✅ Нақты дәлел</button>
              </div>
            </div>
          )
        })}
      </div>

      <p className="pw-subh">2. Келісім · Дәлел · Авторлық чек-листін белгіле:</p>
      <div className="pw-checks">
        {[
          ['consent', 'Келісім: бөтен адамның фотосы мен жеке дерегі рұқсатсыз жүктелмеген'],
          ['evidence', 'Дәлел: ЖИ тұжырымы кемінде 1 сенімді дереккөзбен салыстырылды'],
          ['attribution', 'Авторлық: ЖИ көмегі қай жерде қолданылғаны ашық көрсетілді'],
        ].map(([k, txt]) => (
          <label key={k} className={`pw-chk ${checks[k] ? 'on' : ''}`}>
            <input type="checkbox" checked={!!checks[k]} onChange={() => toggleCheck(k)} />
            <span>{txt}</span>
          </label>
        ))}
      </div>

      <p className="pw-subh">3. Қауіпсіз әрі адал шешімді таңда:</p>
      <div className="pw-opts">
        {D3_DECISIONS.map(d => (
          <button key={d.id} type="button" className={`pw-opt ${dec === d.id ? (d.ok ? 'on-ok' : 'on-bad') : ''}`}
            onClick={() => pickDec(d)}>{d.label}</button>
        ))}
      </div>

      {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}
    </div>
  )
}

// =========================================================================
// D4 · Цикл конвейері (Loop Conveyor) — детерминистік офлайн трассировка
// =========================================================================
const D4_TRACE = [
  { step: 0, i: '—', s: 0, expr: 'Бастау: s = 0', line: 1 },
  { step: 1, i: 1, s: 1, expr: 'i = 1 → s = 0 + 1 = 1', line: 3 },
  { step: 2, i: 2, s: 3, expr: 'i = 2 → s = 1 + 2 = 3', line: 3 },
  { step: 3, i: 3, s: 6, expr: 'i = 3 → s = 3 + 3 = 6', line: 3 },
  { step: 4, i: 4, s: 10, expr: 'i = 4 → s = 6 + 4 = 10 (5 кірмейді!)', line: 4 },
]

export function LoopConveyorWidget({ value = {}, onChange }) {
  const [idx, setIdx] = useState(value.stepIdx || 0)
  const [pred, setPred] = useState(value.pred || '')
  const [fb, setFb] = useState(null)
  const cur = D4_TRACE[idx]

  const move = (next) => {
    const clamped = Math.max(0, Math.min(D4_TRACE.length - 1, next))
    uiSound('tap')
    setIdx(clamped)
    onChange?.({ ...value, stepIdx: clamped, r2: clamped === D4_TRACE.length - 1 || value.r2 })
  }

  const checkPred = (ans) => {
    uiSound('tap')
    setPred(ans)
    const ok = ans === '10'
    if (ok) chime('ok')
    setFb({ ok, text: ok ? 'Дұрыс! range(1, 5) = [1, 2, 3, 4], ал қосындысы s = 10.' : 'Еске түсір: range(1, 5) ішіне 5 кірмейді! 1 + 2 + 3 + 4 есептеп көр.' })
    onChange?.({ ...value, pred: ans, r1: ok })
  }

  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(idx + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(idx - 1) }
    if (e.key.toLowerCase() === 'r') { e.preventDefault(); move(0) }
  }

  return (
    <div className="pw-box" tabIndex={0} onKeyDown={onKey} aria-label="Цикл конвейері (сол/оң бағыттама, R — қайта бастау)">
      <div className="pw-head">
        <span className="pw-ic"><Repeat size={20} /></span>
        <div><b>Цикл конвейері · офлайн трассировка дайын</b><small>Пернетақта: ← артқа · → келесі қадам · R қайта бастау</small></div>
      </div>

      <pre className="pw-code">{`1: s = 0
2: for i in range(1, 5):
3:     s += i
4: print(s)  # Нәтиже: 10`}</pre>

      <div className="pw-trace-grid">
        <div className="pw-stat"><small>Қадам</small><b>{cur.step} / 4</b></div>
        <div className="pw-stat"><small>Айнымалы i</small><b>{cur.i}</b></div>
        <div className="pw-stat"><small>Жинақтаушы s</small><b>{cur.s}</b></div>
      </div>
      <div className="pw-banner" role="status">{cur.expr}</div>

      <div className="pw-ctrl-row">
        <button type="button" className="pw-btn" disabled={idx <= 0} onClick={() => move(idx - 1)}><StepBack size={16} />Алдыңғы</button>
        <button type="button" className="pw-btn on-pri" disabled={idx >= D4_TRACE.length - 1} onClick={() => move(idx + 1)}><StepForward size={16} />Келесі қадам</button>
        <button type="button" className="pw-btn" onClick={() => move(0)}><RotateCcw size={16} />Қайта бастау</button>
      </div>

      <p className="pw-subh">Болжам тексеруі: `for i in range(1, 5)` аяқталғанда `s` нешеге тең?</p>
      <div className="pw-opts">
        {[['10', '10 (1+2+3+4)'], ['15', '15 (1+2+3+4+5)'], ['4', '4 (тек соңғы i)']].map(([val, lbl]) => (
          <button key={val} type="button" className={`pw-opt ${pred === val ? (val === '10' ? 'on-ok' : 'on-bad') : ''}`}
            onClick={() => checkPred(val)}>{lbl}</button>
        ))}
      </div>
      {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}
    </div>
  )
}

// =========================================================================
// D5 · Сұрыптау жарысы ([5, 1, 4, 2, 8] — Bubble, Selection, Insertion)
// =========================================================================
const D5_ARR = [5, 1, 4, 2, 8]
const ALGOS = [
  ['bubble', 'Көпіршікті (Bubble)'],
  ['selection', 'Таңдау (Selection)'],
  ['insertion', 'Кірістіру (Insertion)'],
]

export function SortingRaceWidget({ value = {}, onChange }) {
  const [algo, setAlgo] = useState(value.algo || 'bubble')
  const steps = useMemo(() => generateSortSteps(algo, D5_ARR), [algo])
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [tried, setTried] = useState(value.tried || { bubble: true })
  const [pred, setPred] = useState(value.pred || '')
  const [fb, setFb] = useState(null)

  useEffect(() => { setIdx(0); setPlaying(false) }, [algo])
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setIdx(i => {
        if (i >= steps.length - 1) { setPlaying(false); return i }
        return i + 1
      })
    }, 850)
    return () => clearInterval(t)
  }, [playing, steps.length])

  const cur = steps[Math.min(idx, steps.length - 1)]

  const pickAlgo = (k) => {
    uiSound('tap')
    setAlgo(k)
    const nextTried = { ...tried, [k]: true }
    setTried(nextTried)
    onChange?.({ ...value, algo: k, tried: nextTried, r2: Object.keys(nextTried).length >= 3 })
  }

  const checkPred = (v) => {
    uiSound('tap')
    setPred(v)
    const ok = v === 'swap'
    if (ok) chime('ok')
    setFb({ ok, text: ok ? 'Дұрыс! [5, 1, 4, 2, 8] тізімінде 5 > 1 болғандықтан, бірінші қадамда 5 пен 1 ауысады.' : 'Қайта қара: сол жақтағы 5 саны оң жақтағы 1-ден үлкен — оларды ауыстыру керек.' })
    onChange?.({ ...value, pred: v, r1: ok })
  }

  const onKey = (e) => {
    if (e.key === ' ') { e.preventDefault(); setPlaying(p => !p) }
    if (e.key === 'ArrowRight') { e.preventDefault(); setPlaying(false); setIdx(i => Math.min(steps.length - 1, i + 1)) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPlaying(false); setIdx(i => Math.max(0, i - 1)) }
    if (e.key.toLowerCase() === 'r') { e.preventDefault(); setPlaying(false); setIdx(0) }
  }

  return (
    <div className="pw-box" tabIndex={0} onKeyDown={onKey} aria-label="Сұрыптау жарысы (Бос орын — ойнату/кідірту, ←/→ — қадам, R — қайта бастау)">
      <div className="pw-head">
        <span className="pw-ic"><BarChart3 size={20} /></span>
        <div><b>Сұрыптау жарысы · тізім [5, 1, 4, 2, 8]</b><small>Үш алгоритмді бірдей тізімде салыстыр ({Object.keys(tried).length}/3 режим қаралды)</small></div>
      </div>

      <div className="pw-tabs">
        {ALGOS.map(([k, lbl]) => (
          <button key={k} type="button" className={`pw-tab ${algo === k ? 'on' : ''}`} onClick={() => pickAlgo(k)}>
            {lbl} {tried[k] ? '✓' : ''}
          </button>
        ))}
      </div>

      <div className="pw-bars" aria-label={`Ағымдағы тізім: ${cur.arr.join(', ')}`}>
        {cur.arr.map((v, i) => {
          const hot = !cur.done && (i === cur.j || i === cur.k)
          return (
            <div key={i} className={`pw-bar-col ${hot ? 'hot' : cur.done ? 'done' : ''}`}>
              <span className="pw-bar-v">{v}</span>
              <div className="pw-bar" style={{ height: `${24 + v * 12}px` }} />
              <small>[{i}]</small>
            </div>
          )
        })}
      </div>

      <div className="pw-banner" role="status">{cur.note}</div>

      <div className="pw-ctrl-row">
        <button type="button" className="pw-btn on-pri" onClick={() => { uiSound('tap'); if (idx >= steps.length - 1) setIdx(0); setPlaying(p => !p) }}>
          {playing ? <><Pause size={16} />Кідірту</> : <><Play size={16} />Ойнату</>}
        </button>
        <button type="button" className="pw-btn" disabled={idx <= 0} onClick={() => { setPlaying(false); setIdx(i => Math.max(0, i - 1)) }}><StepBack size={16} />Артқа</button>
        <button type="button" className="pw-btn" disabled={idx >= steps.length - 1} onClick={() => { setPlaying(false); setIdx(i => Math.min(steps.length - 1, i + 1)) }}><StepForward size={16} />Қадам</button>
        <button type="button" className="pw-btn" onClick={() => { setPlaying(false); setIdx(0) }}><RotateCcw size={16} />Қайта</button>
      </div>

      <div className="pw-trace-grid">
        <div className="pw-stat"><small>Салыстыру (comp)</small><b>{cur.comparisons}</b></div>
        <div className="pw-stat"><small>Ауыстыру (swap)</small><b>{cur.swaps}</b></div>
        <div className="pw-stat"><small>Ығыстыру/жазу (shift)</small><b>{cur.shifts}</b></div>
      </div>
      <p className="pw-note">Метрика: <b>Салыстыру</b> — екі мәнді тексеру; <b>Ауыстыру</b> — Bubble/Selection орын алмастыруы; <b>Ығыстыру/жазу</b> — Insertion-да элементті жылжыту.</p>

      <p className="pw-subh">Болжам: `[5, 1, 4, 2, 8]` тізімінде 1-салыстыруда (5 пен 1) не болады?</p>
      <div className="pw-opts">
        <button type="button" className={`pw-opt ${pred === 'swap' ? 'on-ok' : ''}`} onClick={() => checkPred('swap')}>Орындары ауысады → [1, 5, 4, 2, 8]</button>
        <button type="button" className={`pw-opt ${pred === 'keep' ? 'on-bad' : ''}`} onClick={() => checkPred('keep')}>Өзгермейді</button>
      </div>
      {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}
    </div>
  )
}

// =========================================================================
// D6 · Көршілерді тап (Find the Neighbors — Q=(5,5), k=1→A, k=3→B + Топтау)
// =========================================================================
export function FindNeighborsWidget({ value = {}, onChange }) {
  const [view, setView] = useState('knn') // knn | cluster
  const [k, setK] = useState(value.k || 1)
  const [seenK, setSeenK] = useState(value.seenK || { 1: true })
  const [seenCluster, setSeenCluster] = useState(!!value.seenCluster)
  const [predCheck, setPredCheck] = useState(value.predCheck || '')
  const [fb, setFb] = useState(null)

  const res = useMemo(() => evaluateKnn({ x: 5, y: 5 }, k, D6_KNN_DATASET), [k])
  const neighborIds = new Set(res.neighbors.map(n => n.id))

  const chooseK = (nextK) => {
    uiSound('tap')
    setK(nextK)
    const nextSeen = { ...seenK, [nextK]: true }
    setSeenK(nextSeen)
    onChange?.({ ...value, k: nextK, seenK: nextSeen, r2: !!(nextSeen[1] && nextSeen[3]) })
  }

  const switchView = (nextView) => {
    uiSound('tap')
    setView(nextView)
    const sc = seenCluster || nextView === 'cluster'
    setSeenCluster(sc)
    onChange?.({ ...value, seenCluster: sc, r3: sc })
  }

  const checkAnswer = (ans) => {
    uiSound('tap')
    setPredCheck(ans)
    const ok = ans === 'A_then_B'
    if (ok) chime('ok')
    setFb({
      ok,
      text: ok
        ? 'Дұрыс! d(Q, A1)=1.0 → k=1 болжамы A; ал k=3 көршілері A1(1.0), B1(2.0), B2(3.0) → 2 B vs 1 A → болжамы B!'
        : 'Қашықтық кестесіне қара: ең жақын 1-ші көрші A(5,6), ал ең жақын 3 көршінің екеуі B(7,5) және B(5,2). Қайта таңда!',
    })
    onChange?.({ ...value, predCheck: ans, r1: ok })
  }

  const onKey = (e) => {
    if (e.key === '1') chooseK(1)
    if (e.key === '3') chooseK(3)
    if (e.key.toLowerCase() === 'g') switchView(view === 'knn' ? 'cluster' : 'knn')
  }

  const sx = (x) => 24 + (x / 10) * 252
  const sy = (y) => 196 - (y / 8) * 168

  return (
    <div className="pw-box" tabIndex={0} onKeyDown={onKey} aria-label="Көршілерді тап зертханасы (1 немесе 3 пернесі k-ны ауыстырады)">
      <div className="pw-head">
        <span className="pw-ic"><Crosshair size={20} /></span>
        <div><b>Көршілерді тап · Q=(5, 5)</b><small>Пернетақта: 1 немесе 3 (k мәні) · G (жіктеу / топтау)</small></div>
      </div>

      <div className="pw-tabs">
        <button type="button" className={`pw-tab ${view === 'knn' ? 'on' : ''}`} onClick={() => switchView('knn')}>🏷️ Мұғаліммен жіктеу (kNN)</button>
        <button type="button" className={`pw-tab ${view === 'cluster' ? 'on' : ''}`} onClick={() => switchView('cluster')}>🧩 Мұғалімсіз топтау (кластер)</button>
      </div>

      {view === 'knn' ? (
        <>
          <div className="pw-knn-grid">
            <svg viewBox="0 0 300 220" className="pw-svg" role="img" aria-label={`kNN координат жазықтығы: Q=(5,5), k=${k}, болжам ${res.prediction}`}>
              <rect width="300" height="220" rx="14" fill="#F5FAFF" stroke="#D5E5F2" />
              {[2, 4, 6, 8].map(g => <line key={'gx' + g} x1={sx(g)} y1="16" x2={sx(g)} y2="196" stroke="#E4EFF8" />)}
              {[2, 4, 6].map(g => <line key={'gy' + g} x1="24" y1={sy(g)} x2="284" y2={sy(g)} stroke="#E4EFF8" />)}
              {res.neighbors.map(n => (
                <line key={'ln' + n.id} x1={sx(5)} y1={sy(5)} x2={sx(n.x)} y2={sy(n.y)}
                  stroke={n.label === 'A' ? '#1B6FB8' : '#C2253E'} strokeWidth="2.2" strokeDasharray="5 3" />
              ))}
              {D6_KNN_DATASET.map(pt => {
                const sel = neighborIds.has(pt.id)
                return (
                  <g key={pt.id}>
                    <circle cx={sx(pt.x)} cy={sy(pt.y)} r={sel ? 11 : 8}
                      fill={pt.label === 'A' ? '#1B6FB8' : '#C2253E'} stroke={sel ? '#FFB000' : '#fff'} strokeWidth={sel ? 3 : 2} />
                    <text x={sx(pt.x)} y={sy(pt.y) - 14} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#12242E">
                      {pt.label}({pt.x},{pt.y})
                    </text>
                  </g>
                )
              })}
              <circle cx={sx(5)} cy={sy(5)} r="10" fill="#FFF8E1" stroke="#12242E" strokeWidth="2.5" />
              <text x={sx(5)} y={sy(5) + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#12242E">Q</text>
              <text x="282" y="212" textAnchor="end" fontSize="10" fill="#4A6373">x (1-белгі) →</text>
              <text x="28" y="24" fontSize="10" fill="#4A6373">↑ y (2-белгі)</text>
            </svg>

            <div className="pw-knn-side">
              <div className="pw-ctrl-row">
                <button type="button" className={`pw-btn ${k === 1 ? 'on-pri' : ''}`} onClick={() => chooseK(1)}>k = 1</button>
                <button type="button" className={`pw-btn ${k === 3 ? 'on-pri' : ''}`} onClick={() => chooseK(3)}>k = 3</button>
              </div>
              <div className="pw-banner" role="status">
                <b>k = {k} болжамы: {res.prediction} класы</b>
                <span> ({Object.entries(res.votes).map(([c, n]) => `${c}: ${n}`).join(', ')})</span>
              </div>
              <table className="pw-tbl">
                <thead><tr><th>Нүкте</th><th>Класс</th><th>Қашықтық d</th><th>Таңдалды</th></tr></thead>
                <tbody>
                  {res.ranked.map(pt => (
                    <tr key={pt.id} className={neighborIds.has(pt.id) ? 'on' : ''}>
                      <td>({pt.x}, {pt.y})</td><td><b>{pt.label}</b></td><td>{pt.dist.toFixed(2)}</td>
                      <td>{neighborIds.has(pt.id) ? '✓' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="pw-subh">Тексеру сұрағы: `k=1` және `k=3` кезінде `Q=(5,5)` қандай кластарға жіктеледі?</p>
          <div className="pw-opts">
            <button type="button" className={`pw-opt ${predCheck === 'A_then_B' ? 'on-ok' : ''}`} onClick={() => checkAnswer('A_then_B')}>k=1 → A, ал k=3 → B</button>
            <button type="button" className={`pw-opt ${predCheck === 'both_A' ? 'on-bad' : ''}`} onClick={() => checkAnswer('both_A')}>Екеуінде де A</button>
            <button type="button" className={`pw-opt ${predCheck === 'B_then_A' ? 'on-bad' : ''}`} onClick={() => checkAnswer('B_then_A')}>k=1 → B, ал k=3 → A</button>
          </div>
          {fb && <div role="status" className={`pw-fb ${fb.ok ? 'ok' : 'bad'}`}>{fb.ok ? '✅ ' : '💡 '}{fb.text}</div>}
        </>
      ) : (
        <div className="pw-cluster">
          <svg viewBox="0 0 300 180" className="pw-svg" role="img" aria-label="Белгісіз нүктелерді 2 топқа (кластерге) бөлу">
            <rect width="300" height="180" rx="14" fill="#F5FAFF" stroke="#D5E5F2" />
            <ellipse cx="86" cy="128" rx="46" ry="34" fill="rgba(27,111,184,.12)" stroke="#1B6FB8" strokeDasharray="4 3" />
            <ellipse cx="226" cy="48" rx="46" ry="34" fill="rgba(15,118,74,.12)" stroke="#0F764A" strokeDasharray="4 3" />
            {D6_UNLABELED_DATASET.map(pt => (
              <circle key={pt.id} cx={24 + (pt.x / 10) * 252} cy={164 - (pt.y / 8.5) * 144} r="7" fill="#4A6373" stroke="#fff" strokeWidth="2" />
            ))}
            <text x="86" y="170" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1B6FB8">1-топ (жақын нүктелер)</text>
            <text x="226" y="96" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#0F764A">2-топ (жақын нүктелер)</text>
          </svg>
          <p className="pw-note"><b>Мұғалімсіз оқыту (топтау/кластерлеу):</b> бұл нүктелерде A/B сияқты алдын ала берілген класс белгісі жоқ. Алгоритм тек өзара жақындығына қарап 2 табиғи топқа бөледі.</p>
        </div>
      )}
    </div>
  )
}

export function PracticeWidget({ kind, value, onChange }) {
  if (kind === 'safety-shield') return <SafetyShieldWidget value={value} onChange={onChange} />
  if (kind === 'tone-rewrite') return <ToneRewriteWidget value={value} onChange={onChange} />
  if (kind === 'evidence-board') return <EvidenceBoardWidget value={value} onChange={onChange} />
  if (kind === 'loop-conveyor') return <LoopConveyorWidget value={value} onChange={onChange} />
  if (kind === 'sorting-race') return <SortingRaceWidget value={value} onChange={onChange} />
  if (kind === 'find-neighbors') return <FindNeighborsWidget value={value} onChange={onChange} />
  return null
}

export const PRACTICE_WIDGET_CSS = `
.pw-box { display: grid; gap: 12px; padding: 14px; border-radius: 18px; background: var(--surface-raised, #F7FBFF); border: 1.5px solid var(--border, #D6E4F0); }
.pw-box:focus-visible { outline: 3px solid var(--focus-ring, #FFB000); outline-offset: 2px; }
.pw-head { display: flex; align-items: center; gap: 10px; }
.pw-ic { width: 40px; height: 40px; border-radius: 12px; background: var(--primary-soft, #E6F2FC); color: var(--primary, #1B6FB8); display: grid; place-items: center; flex: none; }
.pw-head b { display: block; font-size: 15.5px; color: var(--ink, #12242E); }
.pw-head small { display: block; font-size: 12.5px; color: var(--muted, #4A6373); font-weight: 600; }
.pw-subh { margin: 4px 0 0; font-size: 13.5px; font-weight: 800; color: var(--ink, #12242E); }
.pw-list { display: grid; gap: 8px; }
.pw-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); }
.pw-row.is-ok { border-color: var(--success-line, #9BD7BD); background: #F3FCF7; }
.pw-row.is-bad { border-color: var(--danger-line, #F2B5BE); background: #FFF5F6; }
.pw-card-txt { font-size: 14px; font-weight: 700; color: var(--ink, #12242E); flex: 1 1 200px; }
.pw-btns, .pw-ctrl-row, .pw-chips, .pw-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.pw-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 12px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); font-size: 13px; font-weight: 800; color: var(--ink, #12242E); cursor: pointer; }
.pw-btn:disabled { opacity: .45; cursor: not-allowed; }
.pw-btn.on-pri { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.pw-btn.on-ok, .pw-opt.on-ok, .pw-alt.on-ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.pw-btn.on-bad, .pw-opt.on-bad { background: #FCECEF; border-color: #C2253E; color: #961C30; }
.pw-scen { padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); display: grid; gap: 8px; }
.pw-scen-t { margin: 0; font-size: 14px; font-weight: 800; }
.pw-opts { display: grid; gap: 8px; }
.pw-opt { min-height: 44px; padding: 10px 14px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); text-align: left; font-size: 14px; font-weight: 700; color: var(--ink, #12242E); cursor: pointer; }
.pw-fb { padding: 10px 12px; border-radius: 12px; font-size: 13.5px; font-weight: 700; line-height: 1.45; }
.pw-fb.ok { background: #E6F7EF; border: 1.5px solid #9BD7BD; color: #0B5937; }
.pw-fb.bad { background: #FFF6E5; border: 1.5px solid #F0CC8C; color: #7A4600; }
.pw-quote { margin: 0; padding: 12px 14px; border-radius: 14px; background: #FFF4F5; border-left: 4px solid #C2253E; font-weight: 700; font-size: 14.5px; }
.pw-alts { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.pw-alt { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); text-align: left; cursor: pointer; min-height: 44px; }
.pw-alt b { font-size: 13px; color: var(--primary, #1B6FB8); }
.pw-alt span { font-size: 13px; color: var(--ink-2, #2B4251); line-height: 1.35; }
.pw-chip { min-height: 36px; padding: 4px 10px; border-radius: 999px; background: #E6F2FC; color: #135085; font-size: 12.5px; font-weight: 800; border: 1px solid #BFDDF7; cursor: pointer; }
.pw-ta { width: 100%; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); padding: 10px 12px; font-size: 14px; background: #fff; color: var(--ink, #12242E); font-family: inherit; }
.pw-checks { display: grid; gap: 6px; }
.pw-chk { display: flex; align-items: flex-start; gap: 8px; padding: 9px 12px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); font-size: 13.5px; font-weight: 700; cursor: pointer; min-height: 44px; }
.pw-chk.on { background: #F3FCF7; border-color: #9BD7BD; }
.pw-chk input { width: 18px; height: 18px; margin-top: 2px; accent-color: #0F764A; flex: none; }
.pw-code { margin: 0; padding: 12px; border-radius: 12px; background: #12242E; color: #E9F6FF; font: 600 13.5px/1.55 var(--ff-mono, monospace); overflow-x: auto; }
.pw-trace-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.pw-stat { padding: 10px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); text-align: center; }
.pw-stat small { display: block; font-size: 11.5px; font-weight: 700; color: var(--muted, #4A6373); }
.pw-stat b { font-size: 19px; font-weight: 900; font-family: var(--ff-mono, monospace); color: var(--ink, #12242E); }
.pw-banner { padding: 10px 12px; border-radius: 12px; background: #E6F2FC; color: #123D66; font-size: 13.5px; font-weight: 800; }
.pw-tab { min-height: 44px; padding: 0 12px; border-radius: 12px; background: #fff; border: 1.5px solid var(--border-strong, #B7CFE2); font-size: 13px; font-weight: 800; color: var(--ink, #12242E); cursor: pointer; }
.pw-tab.on { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.pw-bars { display: flex; align-items: flex-end; justify-content: center; gap: 12px; min-height: 150px; padding: 12px; border-radius: 14px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); }
.pw-bar-col { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.pw-bar-v { font: 800 14px var(--ff-mono, monospace); color: var(--ink, #12242E); }
.pw-bar { width: 38px; border-radius: 10px 10px 4px 4px; background: linear-gradient(180deg, #5BBDF5, #1B6FB8); transition: height .2s, background .2s; }
.pw-bar-col.hot .pw-bar { background: linear-gradient(180deg, #FFB547, #E67E00); }
.pw-bar-col.done .pw-bar { background: linear-gradient(180deg, #34C38F, #0F764A); }
.pw-bar-col small { font-size: 11px; color: var(--muted, #4A6373); font-weight: 700; }
.pw-note { margin: 0; font-size: 12.5px; color: var(--muted, #4A6373); line-height: 1.45; }
.pw-knn-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 12px; align-items: start; }
.pw-svg { width: 100%; height: auto; display: block; }
.pw-knn-side { display: grid; gap: 8px; }
.pw-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; background: #fff; border-radius: 12px; overflow: hidden; border: 1px solid var(--border, #D6E4F0); }
.pw-tbl th, .pw-tbl td { padding: 6px 8px; text-align: left; border-bottom: 1px solid var(--border, #D6E4F0); }
.pw-tbl tr.on { background: #FFF8E1; font-weight: 800; }
.pw-cluster { display: grid; gap: 10px; }
@media (max-width: 680px) { .pw-knn-grid { grid-template-columns: 1fr; } .pw-trace-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
`

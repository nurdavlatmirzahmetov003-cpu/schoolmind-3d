// Python тапсырмасы (v3, 3.3 · 7-кезеңде бөлек файлға шықты): CodeMirror редакторы, терминал, қазақша қате тақтасы.
// Тек Python қадамына жеткенде жүктеледі (blocks.jsx → React.lazy), сондықтан басқа сабақтарға артық жүк түспейді.
import { useEffect, useRef, useState } from 'react'
import { Check, Lightbulb, Play, MessageCircleQuestion } from 'lucide-react'
import { EditorView, basicSetup } from 'codemirror'
import { python } from '@codemirror/lang-python'
import { Button, BottomSheet, Callout } from './ui'
import { setLive, openAsk } from './Ask'
import { useSubNav } from './nav'
import PyTerminal from './PyTerminal'
import Markdown from '../components/Markdown'
import { runPy, usePyStatus } from '../lib/py'
import { uiSound, chime, haptic } from '../lib/fx'
import { XP } from './game'

// ---------- Python тапсырмасы ----------
// Қатенің түрі → бір жолдық қазақша түсіндірме
export const ERR_KK = {
  NameError: 'Бұл атпен айнымалы немесе функция жоқ — атауын тексер.',
  SyntaxError: 'Жазу ережесі бұзылған: жақшаны, қос нүктені (:) немесе тырнақшаны тексер.',
  IndentationError: 'Шегініс дұрыс емес: блоктың ішіндегі жолдар 4 бос орыннан басталады.',
  TabError: 'Tab пен бос орын араласып кетті — бәрін 4 бос орынмен жаз.',
  TypeError: 'Дерек түрлері сәйкес емес (мысалы, санға мәтінді қосуға болмайды).',
  ValueError: 'Мәні дұрыс емес (мысалы, int("сәлем") санға айналмайды).',
  ZeroDivisionError: 'Нөлге бөлуге болмайды.',
  IndexError: 'Тізімде мұндай нөмірлі элемент жоқ — санау 0-ден басталады.',
  KeyError: 'Сөздікте мұндай кілт жоқ.',
  AttributeError: 'Бұл мәнде мұндай әдіс немесе қасиет жоқ.',
  Timeout: 'Код 5 секундтан ұзақ орындалды — шексіз цикл болуы мүмкін.',
  LoadError: 'Python жүктелмеді — интернетті тексер.',
}
const useWide = () => {
  const q = '(min-width: 1024px)'
  const [w, setW] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return w
}
const showToBilgir = (what) => openAsk(`Кодымда ${what}. Қай жерде қате екенін бағыттап көрсетші, бірақ дайын шешімді айтпа.`)

function CodeOutput({ out }) {
  if (!out) return <div className="lc-out empty">«▶ Іске қосу» батырмасын бас — нәтиже осында шығады.</div>
  const err = out.error ? { type: out.etype, line: out.line, kk: ERR_KK[out.etype] || 'Кодта қате бар — хабарламаны оқып көр.' } : null
  return <div className="lc-outw">
    <pre className={'lc-out' + (out.checked ? (out.ok ? ' ok' : ' bad') : '')}>{out.stdout || (err ? '' : '(шығыс жоқ)')}{out.fail && !err ? `\n✗ ${out.fail}` : ''}{out.checked && out.ok ? '\n✓ Тест өтті!' : ''}</pre>
    {err && <div className="lc-err" role="alert"><b>{err.type}{err.line ? ` · ${err.line}-жол` : ''}</b><span>{err.kk}</span><small>{out.error}</small>
      <Button size="sm" variant="secondary" icon={<MessageCircleQuestion size={16} />} onClick={() => showToBilgir(`${err.type} қатесі шықты`)}>Білгірге көрсету</Button></div>}
    {!err && out.checked && !out.ok && <div className="lc-err warn" role="status"><b>Тест әлі өтпеді</b><span>{out.fail || 'Нәтиже күткендей емес.'}</span>
      <Button size="sm" variant="secondary" icon={<MessageCircleQuestion size={16} />} onClick={() => showToBilgir('тест өтпей жатыр')}>Білгірге көрсету</Button></div>}
  </div>
}

// Телефон: [Код] [Терминал] [Нәтиже] қойындылары, редактор экранның ≥ 50 %-ы, жолақтың үстінде іске қосу жолы.
// Компьютер: сол жақта редактор мен нәтиже, оң жақта терминал; ортадағы бөлгішті сүйреп енін өзгертуге болады.
export default function CodeTask({ block, onResult, onDone, helper }) {
  const host = useRef(null), view = useRef(null), box = useRef(null)
  const [out, setOut] = useState(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(0)
  const [hintOpen, setHintOpen] = useState(false)
  const [ok, setOk] = useState(false)
  const [tab, setTab] = useState('code')
  const [fresh, setFresh] = useState(false)
  const [split, setSplit] = useState(0.56)
  const fails = useRef(0)
  const py = usePyStatus()
  const wide = useWide()
  useEffect(() => {
    if (!host.current) return
    view.current = new EditorView({ doc: block.starter || '', parent: host.current, extensions: [basicSetup, python(), EditorView.lineWrapping, EditorView.contentAttributes.of({ 'aria-label': 'Python коды: ' + block.title, 'aria-multiline': 'true' })] })
    host.current.__cm = view.current // тексеру құралдары үшін (tools/walker.js)
    if (block.bonus) onDone() // қосымша тапсырма міндетті емес
    return () => view.current?.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // useSubNav әр рендерде соңғы функцияны шақырады — run төменде анықталса да дұрыс
  useSubNav(!block.bonus && !ok ? { next: () => run(true), label: 'Тексеру', disabled: busy || py === 'fail', hint: py === 'fail' ? 'Python жүктелмеді' : busy ? 'Тексеріп жатырмын…' : null } : null, [ok, busy, py])
  const run = async (check) => {
    if (busy) return
    uiSound('tap'); setBusy(true)
    const code = view.current.state.doc.toString()
    const r = await runPy(code, check ? block.check : '')
    setBusy(false); setOut({ ...r, checked: check })
    // Телефонда нәтиже қойындысы өзі ашылады; терминалда отырса — тек белгі қойылады
    if (!wide) { if (tab === 'term') setFresh(true); else setTab('out') }
    setLive({ kind: 'code', code, error: r.error ? `${r.etype}: ${r.error}${r.line ? ` (${r.line}-жол)` : ''}` : r.fail || '', out: r.stdout })
    if (!check) return
    if (r.ok) {
      if (!ok) { setOk(true); chime('win'); haptic([10, 30, 10]); onResult(true, block.bonus ? XP.bonus : XP.code, { code: !block.bonus, bonus: !!block.bonus }); onDone() }
    } else {
      fails.current++
      // Код көмегі жалпы «қиналып жатырсың» хабарынан бұрын — ол нақтырақ ұсыныс
      if (fails.current === 2) helper({ kind: 'code2', who: 'study', text: 'Кодың әлі тесттен өтпеді. Қатесін бірге табайық — мен кодыңды көріп тұрмын.', act: { label: '🔍 Кодымды көрсету', ask: 'Кодым тесттен өтпей жатыр. Қатені тауып, бағыт берші (дайын шешімді айтпа).' } })
      onResult(false, 0)
    }
  }
  const nextHint = () => { uiSound('tap'); setHint(h => Math.min(h + 1, block.hints.length)) }
  // Бөлгішті сүйреу (компьютер)
  const drag = (e) => {
    const r = box.current.getBoundingClientRect()
    const move = (ev) => setSplit(Math.min(0.72, Math.max(0.34, (ev.clientX - r.left) / r.width)))
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); e.preventDefault()
  }
  const show = (t) => wide || tab === t
  return (
    <div className="lc-code">
      <h2 className="lc-h">{block.title}{block.bonus && <span className="lc-star">★ міндетті емес</span>}</h2>
      <div className="lc-task"><Markdown text={block.task} /></div>
      {/* Python алғаш жүктелгенде 10–40 с кетеді — оқушы күтіп тұрғанын білсін */}
      {(py === 'idle' || py === 'loading') && <div className="lc-pyload" role="status" aria-live="polite"><span className="lc-pyload-bar" aria-hidden="true"><i /></span><span>Python жүктеліп жатыр — алғашқы рет 10–40 секунд. Осы уақытта тапсырманы оқып, код жаза бер.</span></div>}
      {py === 'fail' && <Callout tone="warn">Python жүктелмеді. Интернетті тексеріп, бетті жаңарт — сабақтың басқа бөліктері жұмыс істей береді.</Callout>}
      {!wide && <div className="lc-tabs" role="tablist" aria-label="Python тапсырмасы">
        {[['code', 'Код'], ['term', 'Терминал'], ['out', 'Нәтиже']].map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { uiSound('tap'); setTab(k); if (k === 'out') setFresh(false) }}>{t}{k === 'out' && fresh && <i aria-label="жаңа нәтиже" />}</button>)}
      </div>}
      <div ref={box} className={'lc-ide' + (wide ? ' split' : '')} style={wide ? { gridTemplateColumns: `minmax(0, ${split}fr) 12px minmax(0, ${1 - split}fr)` } : undefined}>
        <div className="lc-ide-l">
          <div className="lc-editor" ref={host} hidden={!show('code')} />
          {(wide || tab === 'out') && <CodeOutput out={out} />}
        </div>
        {wide && <div className="lc-div" role="separator" aria-orientation="vertical" aria-label="Редактор мен терминалдың енін өзгерту" tabIndex={0} onPointerDown={drag}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') setSplit(v => Math.max(0.34, v - 0.04)); if (e.key === 'ArrowRight') setSplit(v => Math.min(0.72, v + 0.04)) }}><i /></div>}
        <div className="lc-ide-r" hidden={!show('term')}><PyTerminal getCode={() => view.current?.state.doc.toString() || ''} /></div>
      </div>
      <div className="lc-run">
        <Button variant="secondary" icon={<Play size={16} />} onClick={() => run(false)} disabled={busy || py === 'fail'} loading={busy}>Іске қосу</Button>
        {block.bonus && <Button variant="secondary" icon={<Check size={16} />} onClick={() => run(true)} disabled={busy || py === 'fail'}>Тексеру</Button>}
        {block.hints?.length > 0 && <Button variant="soft" className="lc-hint-btn" aria-label={`Кеңестер: ${hint}/${block.hints.length}`} icon={<Lightbulb size={18} />} iconRight={hint > 0 ? <b aria-hidden="true">{hint}</b> : null} onClick={() => { uiSound('open'); setHintOpen(true) }}>Кеңес {hint}/{block.hints.length}</Button>}
        {py !== 'ready' && <small className="lc-py">{py === 'fail' ? 'Python жүктелмеді — интернетті тексер' : 'Python жүктеліп жатыр…'}</small>}
      </div>
      {ok && block.after && <p className="lc-why ok">💡 {block.after}</p>}
      {block.hints?.length > 0 && <BottomSheet open={hintOpen} onClose={() => setHintOpen(false)} title="Білгірдің кеңестері" icon={<img className="lc-alt-av" src="/robots/study.webp" alt="" />}>
        {hint === 0 && <p className="lc-alt-t">Кеңестер біртіндеп ашылады: алдымен бағыт, сосын ұғым, ең соңында ұқсас мысал.</p>}
        {block.hints.slice(0, hint).map((h, i) => <div key={i} className="lc-hint"><p><b>{i + 1}. {h.k}:</b> {h.t}</p></div>)}
        {hint < block.hints.length && <Button block className="lc-hint-next" icon={<Lightbulb size={18} />} onClick={nextHint}>{hint === 0 ? 'Бірінші кеңесті ашу' : 'Келесі кеңес'}</Button>}
      </BottomSheet>}
    </div>
  )
}


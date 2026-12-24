// 04-кезең: Сабақ ішіндегі біріктірілген Python терминалы мен редактор (D4, D5, D6 және еркін тәжірибе).
// Орындау, Тоқтату (Stop), Қалпына келтіру (Reset), Көшіру (Copy), Тапсыру (Submit),
// кіріс (stdin), орындалу уақыты (мс), синтаксис қатесінің жол нөмірі, жобаны автоматты сақтау.
import { useState } from 'react'
import { Play, Square, RotateCcw, Copy, Send, TerminalSquare, Check, AlertTriangle } from 'lucide-react'
import { runPy, stopPy, usePyStatus } from '../lib/py'
import PyTerminal from './PyTerminal'
import { uiSound, chime } from '../lib/fx'

export const PYTHON_STARTERS = {
  'g8-for': {
    title: 'D4 · for циклі және range()',
    code: `# 1-ден 100-ге дейінгі сандардың қосындысы\ns = 0\nfor i in range(1, 101):\n    s += i\nprint("Қосынды:", s)\n`,
    sampleIn: '',
    hint: 'range(1, 5) немесе range(2, 101, 2) қолданып байқап көр.',
  },
  'g10-sort-algos': {
    title: 'D5 · Сұрыптау алгоритмі ([5, 1, 4, 2, 8])',
    code: `def bubble_sort(arr):\n    a = arr[:]\n    n = len(a)\n    for i in range(n - 1):\n        for j in range(n - 1 - i):\n            if a[j] > a[j + 1]:\n                a[j], a[j + 1] = a[j + 1], a[j]\n    return a\n\nnums = [5, 1, 4, 2, 8]\nprint("Бастапқы:", nums)\nprint("Сұрыпталған:", bubble_sort(nums))\n`,
    sampleIn: '',
    hint: 'Таңдау (selection) немесе кірістіру (insertion) функциясын қосып салыстыр.',
  },
  'g11-ml': {
    title: 'D6 · Евклид қашықтығы және kNN (Q=(5,5))',
    code: `# Q=(5,5) нүктесінен A және B нүктелеріне дейінгі қашықтық\nqx = 5\nqy = 5\npoints = [(5, 6, "A"), (9, 5, "A"), (7, 5, "B"), (5, 2, "B")]\nfor x, y, cls in points:\n    d = ((x - qx) ** 2 + (y - qy) ** 2) ** 0.5\n    print(cls, x, y, "d =", round(d, 2))\n`,
    sampleIn: '',
    hint: 'k=1 болса ең жақын нүкте A(5,6), ал k=3 болса 2 B vs 1 A → B!',
  },
}

const DEFAULT_STARTER = {
  title: 'Python тәжірибе алаңы',
  code: `for i in range(1, 5):\n    print("Қадам:", i)\n`,
  sampleIn: '',
  hint: 'Кез келген Python кодын жазып «Орындау» батырмасын бас.',
}

export default function LessonPyWorkbench({ lessonId, savedCode, onSaveCode, onSubmitCode }) {
  const starter = PYTHON_STARTERS[lessonId] || DEFAULT_STARTER
  const pyStatus = usePyStatus()
  const [tab, setTab] = useState('editor') // editor | repl
  const [code, setCode] = useState(savedCode || starter.code)
  const [stdinText, setStdinText] = useState(starter.sampleIn || '')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState(null)
  const [copied, setCopied] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const updateCode = (next) => {
    setCode(next)
    setSubmitted(false)
    onSaveCode?.(next)
  }

  const handleRun = async () => {
    if (busy) return
    uiSound('tap')
    onSaveCode?.(code) // Әр орындау алдында жоба міндетті түрде сақталады
    setBusy(true)
    const lines = stdinText ? stdinText.replace(/\r\n/g, '\n').split('\n') : []
    const out = await runPy(code, '', lines)
    setBusy(false)
    setRes(out)
    if (out.ok) chime('ok')
  }

  const handleStop = () => {
    uiSound('tap')
    stopPy()
    setBusy(false)
    setRes({
      ok: false,
      etype: 'Stopped',
      error: 'Орындау тоқтатылды (шексіз цикл немесе ұзақ операция үзілді). Жобаң сақталды.',
      elapsedMs: 0,
      engine: pyStatus === 'ready' ? 'pyodide' : 'offline',
    })
  }

  const handleReset = () => {
    uiSound('tap')
    updateCode(starter.code)
    setRes(null)
  }

  const handleCopy = async () => {
    uiSound('tap')
    try {
      await navigator.clipboard?.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    }
  }

  const handleSubmit = () => {
    uiSound('tap')
    onSaveCode?.(code)
    onSubmitCode?.({
      code,
      stdout: res?.stdout || '',
      ok: !!res?.ok,
      engine: res?.engine || (pyStatus === 'ready' ? 'pyodide' : 'offline'),
      submittedAt: Date.now(),
    })
    setSubmitted(true)
    chime('ok')
  }

  const engineLabel = pyStatus === 'ready'
    ? '● Python (Pyodide · оқшауланған)'
    : pyStatus === 'loading'
      ? '◌ Python жүктелуде (офлайн қор бар)…'
      : '● Python (офлайн қозғалтқыш · сыртқы желісіз)'

  return (
    <div className="pyw">
      <style>{CSS}</style>
      <div className="pyw-top">
        <div className="pyw-title">
          <TerminalSquare size={18} />
          <b>{starter.title}</b>
        </div>
        <span className={`pyw-eng ${pyStatus}`}>{engineLabel}</span>
      </div>

      <div className="pyw-tabs">
        <button type="button" className={tab === 'editor' ? 'on' : ''} onClick={() => setTab('editor')}>Код редакторы</button>
        <button type="button" className={tab === 'repl' ? 'on' : ''} onClick={() => setTab('repl')}>REPL терминал</button>
      </div>

      {tab === 'editor' ? (
        <>
          <textarea className="pyw-ed" rows={9} value={code} onChange={e => updateCode(e.target.value)}
            spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="Python коды" />

          <label className="pyw-in">
            <span>Кіріс деректер — <code>input()</code> (әр мән жаңа жолда, міндетті емес):</span>
            <textarea rows={2} value={stdinText} onChange={e => setStdinText(e.target.value)}
              placeholder="Мысалы: 7" spellCheck={false} />
          </label>

          <div className="pyw-acts">
            <button type="button" className="pyw-btn pri" onClick={handleRun} disabled={busy}>
              <Play size={16} />{busy ? 'Орындалуда…' : 'Орындау'}
            </button>
            <button type="button" className="pyw-btn stop" onClick={handleStop} disabled={!busy}>
              <Square size={15} />Тоқтату
            </button>
            <button type="button" className="pyw-btn" onClick={handleReset} disabled={busy}>
              <RotateCcw size={15} />Қайтару
            </button>
            <button type="button" className="pyw-btn" onClick={handleCopy}>
              {copied ? <><Check size={15} />Көшірілді</> : <><Copy size={15} />Көшіру</>}
            </button>
            <button type="button" className="pyw-btn ok" onClick={handleSubmit} disabled={busy}>
              <Send size={15} />{submitted ? 'Тапсырылды ✓' : 'Тапсыру'}
            </button>
          </div>

          {res && (
            <div role="status" className={`pyw-out ${res.ok ? 'ok' : 'err'}`}>
              <div className="pyw-out-h">
                <b>{res.ok ? '✅ Шығыс (stdout)' : `⚠️ ${res.etype || 'Қате'}${res.line ? ` · ${res.line}-жол` : ''}`}</b>
                <small>
                  {res.elapsedMs ?? 0} мс · {res.engine === 'pyodide' ? 'Pyodide WASM' : 'Офлайн Python қозғалтқышы'}
                </small>
              </div>
              {res.stdout && <pre className="pyw-pre">{res.stdout}</pre>}
              {!res.ok && (
                <p className="pyw-err-msg">
                  <AlertTriangle size={15} />
                  <span>{res.error || res.fail || 'Қате орын алды.'}</span>
                </p>
              )}
              {res.ok && !res.stdout && <p className="pyw-empty">Код сәтті орындалды (экранға ештеңе шығарылмады).</p>}
            </div>
          )}

          <p className="pyw-note">🔒 Қауіпсіз орындалу: код тек сенің браузеріңдегі оқшауланған ағында орындалады (серверге жіберілмейді, 5 с лимит).</p>
        </>
      ) : (
        <PyTerminal getCode={() => code} />
      )}
    </div>
  )
}

const CSS = `
.pyw { display: grid; gap: 10px; }
.pyw-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.pyw-title { display: inline-flex; align-items: center; gap: 6px; font-size: 14.5px; color: var(--ink, #12242E); }
.pyw-eng { font-size: 11.5px; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: #E6F7EF; color: #0F764A; }
.pyw-eng.loading { background: #FFF4DC; color: #8A4F00; }
.pyw-eng.fallback { background: #E6F2FC; color: #135085; }
.pyw-tabs { display: flex; gap: 6px; }
.pyw-tabs button { min-height: 40px; padding: 0 12px; border-radius: 10px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; font-size: 13px; font-weight: 800; color: var(--ink, #12242E); cursor: pointer; }
.pyw-tabs button.on { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.pyw-ed { width: 100%; border-radius: 14px; border: 1.5px solid #26415A; background: #0E1B29; color: #E8F4FF; padding: 12px; font: 600 13.5px/1.55 var(--ff-mono, Consolas, monospace); resize: vertical; }
.pyw-in { display: grid; gap: 4px; font-size: 12.5px; font-weight: 700; color: var(--muted, #4A6373); }
.pyw-in textarea { width: 100%; border-radius: 10px; border: 1.5px solid var(--border-strong, #B7CFE2); padding: 8px 10px; font: 600 13px var(--ff-mono, monospace); background: #fff; color: var(--ink, #12242E); }
.pyw-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.pyw-btn { display: inline-flex; align-items: center; gap: 5px; min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; color: var(--ink, #12242E); font-size: 13px; font-weight: 800; cursor: pointer; }
.pyw-btn:disabled { opacity: .45; cursor: not-allowed; }
.pyw-btn.pri { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.pyw-btn.stop { background: #FCECEF; border-color: #C2253E; color: #961C30; }
.pyw-btn.ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.pyw-out { padding: 12px; border-radius: 14px; display: grid; gap: 6px; }
.pyw-out.ok { background: #0E1B29; color: #A6F0C6; border: 1.5px solid #1E4D3B; }
.pyw-out.err { background: #FFF4F5; color: #961C30; border: 1.5px solid #F2B5BE; }
.pyw-out-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; }
.pyw-pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: 600 13.5px/1.45 var(--ff-mono, monospace); }
.pyw-err-msg { margin: 0; display: flex; align-items: flex-start; gap: 6px; font-size: 13.5px; font-weight: 700; }
.pyw-empty { margin: 0; font-size: 13px; opacity: .85; }
.pyw-note { margin: 0; font-size: 12px; color: var(--muted, #4A6373); font-weight: 600; }
`

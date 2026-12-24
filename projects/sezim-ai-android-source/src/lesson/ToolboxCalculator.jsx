// 04-кезең: Сабақ ішіндегі қолжетімді жергілікті калькулятор (пернетақта + сенсор, kk-KZ формат).
import { useState } from 'react'
import { Delete, RotateCcw, Calculator } from 'lucide-react'
import { evaluateExpression } from './calc'
import { uiSound } from '../lib/fx'

const KEYS = [
  ['(', ')', '√(', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '^', '='],
]

const PRESETS = {
  'g2-internet': [{ label: '3 + 2', expr: '3 + 2' }, { label: '2 × (3 + 4)', expr: '2 × (3 + 4)' }],
  'g3-netiquette': [{ label: '5 ереже', expr: '5 + 5' }, { label: '2 × (3 + 4)', expr: '2 × (3 + 4)' }],
  'g6-ai-ethics': [{ label: '7 ереже', expr: '7 × 2' }, { label: '2 × (3 + 4)', expr: '2 × (3 + 4)' }],
  'g8-for': [{ label: '1+2+3+4', expr: '1 + 2 + 3 + 4' }, { label: '100×101÷2', expr: '100 × 101 ÷ 2' }],
  'g10-sort-algos': [{ label: 'n(n-1)/2 (n=5)', expr: '5 × (5 - 1) ÷ 2' }, { label: '10² = 100', expr: '10 ^ 2' }],
  'g11-ml': [
    { label: 'd(Q,A1)', expr: '√((5 - 5)^2 + (5 - 6)^2)' },
    { label: 'd(Q,B1)', expr: '√((5 - 7)^2 + (5 - 5)^2)' },
    { label: 'd(Q,B2)', expr: '√((5 - 5)^2 + (5 - 2)^2)' },
  ],
}

export default function ToolboxCalculator({ lessonId = '', grade = 8, value = '', onChange }) {
  const [expr, setExpr] = useState(value || '')
  const [res, setRes] = useState(null)
  const [history, setHistory] = useState([])

  const sync = (next) => {
    setExpr(next)
    onChange?.(next)
  }

  const compute = (raw = expr) => {
    uiSound('tap')
    const r = evaluateExpression(raw)
    setRes(r)
    if (r.ok) {
      setHistory(h => [{ expr: raw, out: r.formatted }, ...h].slice(0, 6))
    }
  }

  const press = (k) => {
    uiSound('tap')
    if (k === '=') return compute()
    sync(expr + k)
  }

  const backspace = () => {
    uiSound('tap')
    sync(expr.slice(0, -1))
  }

  const clear = () => {
    uiSound('tap')
    sync('')
    setRes(null)
  }

  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); compute() }
    else if (e.key === 'Escape') { e.preventDefault(); clear() }
  }

  const presets = PRESETS[lessonId] || [{ label: '2 × (3 + 4)', expr: '2 × (3 + 4)' }]

  return (
    <div className="calc">
      <style>{CSS}</style>
      <div className="calc-h">
        <span><Calculator size={17} /> <b>Калькулятор</b></span>
        <small>{grade <= 3 ? 'Қарапайым есептеуіш' : 'Қауіпсіз жергілікті парсер (офлайн)'}</small>
      </div>

      <div className="calc-pre">
        {presets.map(p => (
          <button key={p.label} type="button" className="calc-chip"
            onClick={() => { sync(p.expr); compute(p.expr) }}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="calc-in-row">
        <input className="calc-in" value={expr} onChange={e => sync(e.target.value)} onKeyDown={onKey}
          placeholder="Мысалы: 2 × (3 + 4)" aria-label="Калькулятор өрнегі" spellCheck={false} />
        <button type="button" className="calc-act" onClick={backspace} aria-label="Бір таңбаны өшіру"><Delete size={17} /></button>
        <button type="button" className="calc-act" onClick={clear} aria-label="Тазалау"><RotateCcw size={17} /></button>
      </div>

      {res && (
        <div role="status" className={`calc-res ${res.ok ? 'ok' : 'err'}`}>
          {res.ok ? <><span>Нәтиже:</span><b>{res.formatted}</b></> : <span>⚠️ {res.error}</span>}
        </div>
      )}

      <div className="calc-grid" role="group" aria-label="Калькулятор пернелері">
        {KEYS.flat().map(k => (
          <button key={k} type="button" className={`calc-k ${k === '=' ? 'eq' : /[+−×÷^√()]/.test(k) ? 'op' : ''}`}
            onClick={() => press(k)}>
            {k}
          </button>
        ))}
      </div>

      {history.length > 0 && (
        <div className="calc-hist">
          <small>Соңғы есептеулер:</small>
          <ul>
            {history.map((h, i) => (
              <li key={i}>
                <button type="button" onClick={() => { sync(h.expr); compute(h.expr) }}>
                  <span>{h.expr}</span><b>= {h.out}</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const CSS = `
.calc { display: grid; gap: 10px; }
.calc-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.calc-h span { display: inline-flex; align-items: center; gap: 6px; font-size: 15px; color: var(--ink, #12242E); }
.calc-h small { font-size: 12px; color: var(--muted, #4A6373); font-weight: 700; }
.calc-pre { display: flex; flex-wrap: wrap; gap: 6px; }
.calc-chip { min-height: 36px; padding: 0 10px; border-radius: 999px; background: #E6F2FC; color: #135085; border: 1px solid #BFDDF7; font-size: 12.5px; font-weight: 800; cursor: pointer; }
.calc-in-row { display: flex; gap: 6px; }
.calc-in { flex: 1; min-width: 0; min-height: 46px; padding: 0 12px; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; font: 800 17px var(--ff-mono, monospace); color: var(--ink, #12242E); }
.calc-act { width: 46px; height: 46px; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; color: var(--ink, #12242E); display: grid; place-items: center; cursor: pointer; flex: none; }
.calc-res { padding: 10px 14px; border-radius: 12px; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-weight: 800; }
.calc-res.ok { background: #E6F7EF; border: 1.5px solid #9BD7BD; color: #0B5937; }
.calc-res.ok b { font: 900 22px var(--ff-mono, monospace); }
.calc-res.err { background: #FFF4F5; border: 1.5px solid #F2B5BE; color: #961C30; font-size: 13.5px; }
.calc-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.calc-k { min-height: 46px; border-radius: 12px; border: 1.5px solid var(--border, #D6E4F0); background: #fff; font: 800 17px var(--ff-mono, monospace); color: var(--ink, #12242E); cursor: pointer; }
.calc-k.op { background: #F0F7FE; color: #135085; border-color: #C7DFEE; }
.calc-k.eq { background: var(--primary, #1B6FB8); color: #fff; border-color: var(--primary, #1B6FB8); }
.calc-hist { display: grid; gap: 4px; font-size: 12.5px; color: var(--muted, #4A6373); }
.calc-hist ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.calc-hist li button { width: 100%; display: flex; justify-content: space-between; padding: 6px 10px; border-radius: 10px; background: #F7FBFF; border: 1px solid #D6E4F0; font: 700 12.5px var(--ff-mono, monospace); color: var(--ink, #12242E); cursor: pointer; }
`

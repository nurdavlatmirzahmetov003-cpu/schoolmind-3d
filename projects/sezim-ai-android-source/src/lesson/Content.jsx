// Сабақ мазмұнын құрылымды блоктарға бөліп көрсету (слайд мәтіні шашырамауы үшін):
//  «**Ұғым** — түсіндірме» тізімі → ұғым карточкалары; нөмірлі тізім → қадамдар;
//  кесте → кесте карточкасы; код → код карточкасы; ⚠️/💡 → ескерту/кеңес; қалған мәтін → кіріспе абзац.
import { lazy, Suspense, useState } from 'react'
import { Copy, Check, TerminalSquare } from 'lucide-react'
import { inline, highlight } from '../components/Markdown'
import { BottomSheet } from './ui'
// Терминал (Python) — тек «Терминалда орында» басылғанда жүктеледі
const PyTerminal = lazy(() => import('./PyTerminal'))

const TERM = /^\s*(\*\*[^*]+\*\*|`[^`]+`|[^—:–]{1,40}?)\s*(?:—|–|:)\s+(.+)$/
const isBullet = (l) => /^\s*[-*•]\s+/.test(l)
const isNum = (l) => /^\s*\d+[.)]\s+/.test(l)
const isRow = (l) => /^\s*\|.*\|\s*$/.test(l)

// Мәтінді топтарға бөлу
export function parse(body = '') {
  const out = []
  String(body).split(/```/).forEach((part, pi) => {
    if (pi % 2 === 1) { const m = /^(\w*)\n/.exec(part); out.push({ k: 'code', lang: m?.[1] || '', text: part.replace(/^\w*\n/, '').replace(/\n$/, '') }); return }
    let cur = null
    const push = (g) => { out.push(g); cur = g }
    for (const raw of part.split('\n')) {
      const l = raw.trimEnd()
      if (!l.trim()) { cur = null; continue }
      if (isRow(l)) { if (cur?.k !== 'table') push({ k: 'table', rows: [] }); cur.rows.push(l); continue }
      if (isBullet(l)) { if (cur?.k !== 'list') push({ k: 'list', items: [] }); cur.items.push(l.replace(/^\s*[-*•]\s+/, '')); continue }
      if (isNum(l)) { if (cur?.k !== 'steps') push({ k: 'steps', items: [] }); cur.items.push(l.replace(/^\s*\d+[.)]\s+/, '')); continue }
      const h = /^#{1,4}\s+(.*)/.exec(l)
      if (h) { push({ k: 'head', text: h[1] }); cur = null; continue }
      if (cur?.k === 'para') cur.lines.push(l); else push({ k: 'para', lines: [l] })
    }
  })
  // «...:» деп біткен абзац келесі тізімнің/кестенің тақырыбы болады
  for (let i = 0; i < out.length - 1; i++) {
    const a = out[i], b = out[i + 1]
    if (a.k === 'para' && a.lines.length === 1 && /:\s*$/.test(a.lines[0]) && ['list', 'steps', 'table', 'code'].includes(b.k) && !b.title) { b.title = a.lines[0].replace(/:\s*$/, ''); a.skip = true }
  }
  return out.filter(g => !g.skip)
}

function Terms({ items, title }) {
  const terms = items.map(t => TERM.exec(t))
  const allTerms = terms.every(Boolean) && items.length >= 2
  // Телефонда: қысқа түсіндірмелер — 2 баған, біреуі 60 таңбадан ұзын болса — 1 баған
  const long = allTerms && terms.some(m => m[2].replace(/[*`]/g, '').length > 60)
  if (allTerms) return (
    <section className="lx-card">
      {title && <h4 className="lx-t">{inline(title, 'tt')}</h4>}
      <div className={'lx-terms ' + (long ? 'one' : 'two')}>{terms.map((m, i) => (
        <div key={i} className="lx-term"><b>{inline(m[1].trim(), 'k' + i)}</b><span>{inline(m[2], 'v' + i)}</span></div>
      ))}</div>
    </section>)
  return (
    <section className="lx-card">
      {title && <h4 className="lx-t">{inline(title, 'tt')}</h4>}
      <ul className="lx-list">{items.map((t, i) => <li key={i}>{inline(t, 'l' + i)}</li>)}</ul>
    </section>)
}

function Table({ rows, title }) {
  const cells = rows.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
  const [head, ...body] = cells
  return (
    <section className="lx-card lx-tablec">
      {title && <h4 className="lx-t">{inline(title, 'tt')}</h4>}
      <div className="lx-table"><table><thead><tr>{head.map((c, i) => <th key={i}>{inline(c, 'h' + i)}</th>)}</tr></thead>
        <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, i) => <td key={i} data-h={head[i]?.replace(/[*`]/g, '')}>{inline(c, `d${ri}-${i}`)}</td>)}</tr>)}</tbody></table></div>
    </section>)
}

// Код карточкасы: блоктың ішінде ғана көлденең айналдыру, «Көшіру» және Python үшін «Терминалда орында»
const isPy = (g) => /^py(thon)?$/i.test(g.lang || '') || (!g.lang && /print\(|def |for .* in |import /.test(g.text))
function CodeCard({ g, i }) {
  const [copied, setCopied] = useState(false)
  const [term, setTerm] = useState(false)
  const py = isPy(g)
  const copy = async () => { try { await navigator.clipboard.writeText(g.text); setCopied(true); setTimeout(() => setCopied(false), 1800) } catch { /* рұқсат жоқ */ } }
  return (
    <section className="lx-card lx-codec">
      <div className="lx-codeh"><span>{g.title ? inline(g.title, 'ct' + i) : 'Мысал коды'}</span><i>{g.lang || (py ? 'Python' : 'код')}</i></div>
      <pre><code>{highlight(g.text)}</code></pre>
      <div className="lx-codea">
        <button type="button" onClick={copy} aria-live="polite">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Көшірілді' : 'Көшіру'}</button>
        {py && <button type="button" onClick={() => setTerm(true)}><TerminalSquare size={16} />Терминалда орында</button>}
      </div>
      {py && <BottomSheet open={term} onClose={() => setTerm(false)} title="Python терминалы" className="lx-term-sheet">
        {term && <Suspense fallback={<p className="lx-term-wait" role="status">Терминал ашылып жатыр…</p>}><PyTerminal getCode={() => g.text} initialCode={g.text} /></Suspense>}
      </BottomSheet>}
    </section>)
}

// Бір топты көрсету
export function Group({ g, i = 0, lead = false }) {
  if (g.k === 'head') return <h4 className="lx-sec">{inline(g.text, 's' + i)}</h4>
  if (g.k === 'code') return <CodeCard g={g} i={i} />
  if (g.k === 'table') return <Table rows={g.rows} title={g.title} />
  if (g.k === 'list') return <Terms items={g.items} title={g.title} />
  if (g.k === 'steps') return (
    <section className="lx-card">
      {g.title && <h4 className="lx-t">{inline(g.title, 'st' + i)}</h4>}
      <ol className="lx-steps">{g.items.map((t, j) => <li key={j}><em>{(g.start || 0) + j + 1}</em><span>{inline(t, `p${i}-${j}`)}</span></li>)}</ol>
    </section>)
  const t = g.lines.join(' ')
  const warn = /^⚠️/.test(t), tip = /^(💡|👉)/.test(t)
  return <p className={'lx-p' + (warn ? ' warn' : tip ? ' tip' : '') + (lead ? ' lead' : '')}>{inline(t, 'p' + i)}</p>
}

export default function Content({ text }) {
  const groups = parse(text)
  return <div className="lx">{groups.map((g, i) => <Group key={i} g={g} i={i} lead={i === 0} />)}</div>
}

// Мәтінді «бір экран — бір ой» беттеріне бөлу:
//  ұзын тізім/кесте/қадамдар — 3–4 элементтен; қысқа абзац келесі блоктың кіріспесі болады.
const plain = (g) => g.k === 'para' || g.k === 'head'
const len = (g) => g.k === 'para' ? g.lines.join(' ').length : g.k === 'head' ? g.text.length : 999
export function pagesOf(body) {
  const src = parse(body), groups = []
  for (const g of src) {
    if ((g.k === 'list' || g.k === 'steps') && g.items.length > 4) {
      const n = g.k === 'steps' ? 4 : 3
      for (let k = 0; k < g.items.length; k += n) groups.push({ ...g, items: g.items.slice(k, k + n), start: k, title: g.title ? g.title + (k ? ' (жалғасы)' : '') : g.title })
    } else if (g.k === 'table') {
      const head = g.rows.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r))
      const [h, ...body] = head
      if (body.length > 5) for (let k = 0; k < body.length; k += 4) groups.push({ ...g, rows: [h, ...body.slice(k, k + 4)], title: g.title ? g.title + (k ? ' (жалғасы)' : '') : g.title })
      else groups.push(g)
    } else groups.push(g)
  }
  const pages = []
  let lead = []
  const leadLen = () => lead.reduce((a, g) => a + len(g), 0)
  for (const g of groups) {
    if (plain(g)) {
      if (lead.length && leadLen() + len(g) > 230) { pages.push(lead); lead = [] }
      lead.push(g)
      if (len(g) > 230) { pages.push(lead); lead = [] }
      continue
    }
    if (leadLen() > 120) { pages.push(lead); pages.push([g]) } else pages.push([...lead, g])
    lead = []
  }
  if (lead.length) { if (pages.length && leadLen() < 120) pages[pages.length - 1].push(...lead); else pages.push(lead) }
  return pages.length ? pages : [[]]
}
export const pageText = (page) => page.map(g => g.k === 'para' ? g.lines.join(' ') : g.k === 'head' ? g.text : g.items ? g.items.join('. ') : g.title || '').join('. ').replace(/[*#_`|]/g, '')

export const CONTENT_CSS = `
.lx-codea { display: flex; gap: 6px; flex-wrap: wrap; padding: 8px 10px; background: #13293F; border-top: 1px solid #1E3A56; }
.lx-codea button { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid #2C4A6B; background: #1B3350; color: #CFE6FF; font: 700 13.5px var(--ui-font, sans-serif); cursor: pointer; }
.lx-codea button:hover { background: #22406A; }
.lx-term-sheet .pyt { min-height: 320px; }
@media (max-width: 560px) { .lx-terms.two { grid-template-columns: repeat(2, minmax(0, 1fr)); } .lx-terms.one { grid-template-columns: minmax(0, 1fr); } }
.lx { min-width: 0; display: flex; flex-direction: column; gap: 12px; margin-top: 14px; font-size: 16px; line-height: 1.55; }
.lx code { font-family: ui-monospace, Consolas, monospace; font-size: .92em; }
.lx :not(pre) > code { padding: 1px 6px; border-radius: 6px; background: #EEF4FB; color: #1B4F8A; }
.lx-p { margin: 0; padding: 0 2px; color: #24364A; }
.lx-p.lead { font-size: 1.04em; }
.lx.page { font-size: 17px; }
.lc-sh { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.lc-dots { display: flex; align-items: center; gap: 5px; } .lc-dots i { width: 9px; height: 9px; border-radius: 50%; background: #DDEBF7; transition: all .2s; }
.lc-dots i.done { background: #8FDDB8; } .lc-dots i.on { width: 22px; border-radius: 6px; background: #2F7BEA; } .lc-dots small { margin-left: 4px; font-size: 12.5px; font-weight: 800; color: #4F6B88; }
.lc-pnav { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; } .lc-pnav .ui-btn:only-child { margin-left: auto; } .lc-pnav .ui-btn--secondary:only-child { margin-left: 0; }
.lc-slide .lx.page { min-height: 120px; }
.lc-read { margin-top: 6px; font-size: 13.5px; font-weight: 700; color: #6B4FA0; } .lc-qpage { margin-top: 10px; } .lc-qpage .lc-check { margin-top: 0; border-top: 0; padding-top: 0; } .lc-qdone { font-size: 16px; font-weight: 700; color: #1E7A4C; padding: 14px; border-radius: 16px; background: #EAF7F0; } .lp.kid .lx.page { font-size: 19px; }
.lx-p.warn, .lx-p.tip { padding: 12px 14px; border-radius: 14px; }
.lx-p.warn { background: #FFF6E5; border: 1px solid #FFE0A8; color: #6B4A00; }
.lx-p.tip { background: #EAF7F0; border: 1px solid #BFE8D2; color: #1D5B3C; }
.lx-sec { margin: 6px 2px 0; font-size: 17px; font-weight: 800; color: #17324D; }
.lx-card { border-radius: 18px; background: #F7FAFE; border: 1px solid #E3ECF7; padding: 14px 16px; }
.lx-t { margin: 0 0 10px; font-size: 13px; font-weight: 800; letter-spacing: .02em; text-transform: uppercase; color: #3C6A9E; }
.lx-terms { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
.lx-term { display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border-radius: 14px; background: #fff; border: 1px solid #E6EEF8; }
.lx-term b { color: #1B4F8A; font-size: 15px; } .lx-term span { color: #33475C; font-size: 14.5px; }
.lx-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 7px; }
.lx-list li { position: relative; padding-left: 22px; }
.lx-list li::before { content: ''; position: absolute; left: 4px; top: .6em; width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg, #4FA3FF, #36C6A8); }
.lx-steps { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; counter-reset: s; }
.lx-steps li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border-radius: 12px; background: #fff; border: 1px solid #E6EEF8; }
.lx-steps em { flex: none; width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; font-size: 13px; color: #fff; background: linear-gradient(135deg, #4FA3FF, #2F7BEA); }
.lx-codec { min-width: 0; max-width: 100%; padding: 0; overflow: hidden; background: #0F2233; border-color: #0F2233; }
.lx-codeh { display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; font-size: 12.5px; color: #9FC3E6; background: #16304A; }
.lx-codeh i { font-style: normal; padding: 1px 8px; border-radius: 999px; background: #22476B; color: #CFE6FF; }
.lx-codec pre { margin: 0; padding: 12px 14px; color: #D8ECFF; font-size: 14px; overflow-x: auto; white-space: pre; }
.lx-table { overflow-x: auto; border-radius: 12px; border: 1px solid #E3ECF7; background: #fff; }
.lx-table table { width: 100%; border-collapse: collapse; font-size: 14.5px; }
.lx-table th { background: #EAF3FF; color: #1B4F8A; text-align: left; font-weight: 800; padding: 8px 10px; }
.lx-table td { padding: 8px 10px; border-top: 1px solid #EEF3FA; vertical-align: top; }
.lx-table tr:nth-child(even) td { background: #FAFCFF; }
.lp.kid .lx { font-size: 18px; }
@media (max-width: 560px) {
  .lx { font-size: 15.5px; } .lx-card { padding: 12px; border-radius: 16px; }
  .lx-terms { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); } .lx-term { padding: 9px 10px; } .lx-term b { font-size: 14.5px; } .lx-term span { font-size: 13.5px; }
  /* Тар экранда кесте → жол-карточкалар */
  .lx-table { border: 0; background: transparent; }
  .lx-table thead { display: none; }
  .lx-table table, .lx-table tbody, .lx-table tr, .lx-table td { display: block; width: 100%; }
  .lx-table tr { margin-bottom: 8px; border-radius: 12px; background: #fff; border: 1px solid #E6EEF8; padding: 6px 10px; }
  .lx-table tr:nth-child(even) td { background: transparent; }
  .lx-table td { border: 0; padding: 4px 0; }
  .lx-table td { display: flex; gap: 6px; align-items: baseline; font-size: 14px; }
  .lx-table td::before { content: attr(data-h) ':'; flex: none; max-width: 45%; font-size: 12px; font-weight: 700; color: #4F6B88; }
  .lx-table td:first-child { font-weight: 800; color: #1B4F8A; font-size: 15px; padding-bottom: 2px; } .lx-table td:first-child::before { display: none; }
  .lx-table td:empty { display: none; }
}
`

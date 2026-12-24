// Жеңіл, қауіпсіз markdown (HTML енгізбейді): **қалың**, *курсив*, `код`, ```блок```, тізімдер
export function inline(text, key = 0) {
  const out = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g
  let last = 0, m, i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    if (t.startsWith('**')) out.push(<b key={key + '-' + i++}>{t.slice(2, -2)}</b>)
    else if (t.startsWith('`')) out.push(<code key={key + '-' + i++}>{t.slice(1, -1)}</code>)
    else out.push(<em key={key + '-' + i++}>{t.slice(1, -1)}</em>)
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// Қарапайым синтаксис бояуы (Python/JS): кілт сөздер, функциялар, сандар, жолдар, түсініктемелер
const KW = /^(for|in|if|elif|else|while|def|return|import|from|as|and|or|not|True|False|None|class|break|continue|let|const|var|function)$/
const FN = /^(print|range|len|input|int|str|float|list|sum|max|min)$/
export function highlight(code) {
  const out = []
  const re = /(#[^\n]*|\/\/[^\n]*|"[^"\n]*"|'[^'\n]*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g
  let last = 0, m, i = 0
  while ((m = re.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index))
    const t = m[0]
    const cls = t.startsWith('#') || t.startsWith('//') ? 'tk-c' : /^["']/.test(t) ? 'tk-s' : /^\d/.test(t) ? 'tk-n' : KW.test(t) ? 'tk-k' : FN.test(t) || code[m.index + t.length] === '(' ? 'tk-f' : null
    out.push(cls ? <span key={i++} className={cls}>{t}</span> : t)
    last = m.index + t.length
  }
  if (last < code.length) out.push(code.slice(last))
  return out
}

export default function Markdown({ text = '' }) {
  const blocks = []
  const parts = String(text).split(/```/)
  parts.forEach((part, pi) => {
    if (pi % 2 === 1) {
      blocks.push(<pre key={'c' + pi}><code>{highlight(part.replace(/^\w*\n/, ''))}</code></pre>)
      return
    }
    const lines = part.split('\n')
    let list = null, table = null
    const flush = () => { if (list) { blocks.push(list.ordered ? <ol key={'l' + blocks.length}>{list.items}</ol> : <ul key={'l' + blocks.length}>{list.items}</ul>); list = null } }
    // Кесте: «| a | b |» жолдары қатар тұрса; «|---|» бөлгіш жолы өткізіледі
    const flushT = () => {
      if (!table) return
      const rows = table.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()))
      const [head, ...body] = rows
      blocks.push(<div key={'t' + blocks.length} className="md-table"><table><thead><tr>{head.map((c, i) => <th key={i}>{inline(c, 'th' + i)}</th>)}</tr></thead>
        <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, i) => <td key={i}>{inline(c, `td${ri}-${i}`)}</td>)}</tr>)}</tbody></table></div>)
      table = null
    }
    lines.forEach((ln, li) => {
      if (/^\s*\|.*\|\s*$/.test(ln)) { flush(); (table = table || []).push(ln); return }
      flushT()
      const bullet = /^\s*[-*•]\s+(.*)/.exec(ln)
      const num = /^\s*\d+[.)]\s+(.*)/.exec(ln)
      if (bullet || num) {
        const ordered = !!num
        if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
        list.items.push(<li key={li}>{inline((bullet || num)[1], `${pi}-${li}`)}</li>)
      } else {
        flush()
        const h = /^#{1,4}\s+(.*)/.exec(ln)
        if (h) blocks.push(<p key={`${pi}-${li}`}><b>{inline(h[1], `${pi}-${li}`)}</b></p>)
        else if (ln.trim()) blocks.push(<p key={`${pi}-${li}`}>{inline(ln, `${pi}-${li}`)}</p>)
      }
    })
    flush(); flushT()
  })
  return <div className="prose-chat">{blocks}</div>
}

// Python терминалы (REPL): редактордың жанында командаларды нақты уақытта теріп, бірден орындау.
// Айнымалылар сақталады; «Кодты жүктеу» редактордағы кодты орындап, оның функциялары мен айнымалыларын терминалға қалдырады.
import { useEffect, useRef, useState } from 'react'
import { TerminalSquare, Upload, Eraser, MessageCircleQuestion } from 'lucide-react'
import { openAsk } from './Ask'
import { runRepl, usePyStatus } from '../lib/py'
import { uiSound } from '../lib/fx'
import { Button, IconButton } from './ui'

const HELLO = ['Python 3 · Ayala терминалы', 'Команданы теріп, Enter бас. Мысалы: 2 + 3   немесе   print("Сәлем")', '↑ ↓ — алдыңғы командалар · Tab — 4 бос орын (шегініс) · for/def блогы бос жолмен аяқталады']
// Телефон пернетақтасында табу қиын таңбалар
const KEYS = [['Tab', '    '], [':', ':'], ['(', '('], [')', ')'], ['[', '['], [']', ']'], ['"', '"'], ['=', '=']]

export default function PyTerminal({ getCode, initialCode }) {
  const py = usePyStatus()
  const [lines, setLines] = useState(() => HELLO.map(t => ({ k: 'info', t })))
  const [cmd, setCmd] = useState('')
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const hist = useRef([]), hi = useRef(-1)
  const box = useRef(null), inp = useRef(null)
  useEffect(() => { box.current?.scrollTo({ top: 1e6 }) }, [lines])
  const add = (arr) => setLines(l => [...l, ...arr].slice(-300))

  const exec = async (line) => {
    if (busy) return
    add([{ k: 'in', t: (more ? '... ' : '>>> ') + line }])
    if (line.trim()) { hist.current = [...hist.current.filter(h => h !== line), line].slice(-50); hi.current = -1 }
    setBusy(true)
    const r = await runRepl({ line })
    setBusy(false)
    setMore(!!r.more)
    const out = []
    if (r.out) out.push({ k: 'out', t: r.out.replace(/\n$/, '') })
    if (r.err) out.push({ k: 'err', t: r.err })
    if (r.restarted) setMore(false)
    if (out.length) add(out)
  }
  const load = async () => {
    uiSound('tap'); setBusy(true)
    const r = await runRepl({ load: getCode?.() || '' })
    setBusy(false); setMore(false)
    add([{ k: 'info', t: '▶ Редактордағы код терминалға жүктелді — енді оның айнымалылары мен функцияларын шақыра аласың.' }, ...(r.out ? [{ k: 'out', t: r.out.replace(/\n$/, '') }] : []), ...(r.err ? [{ k: 'err', t: r.err }] : [])])
    inp.current?.focus()
  }
  // «Терминалда орында»: Python дайын болғанда код бір рет жүктеледі
  const loaded = useRef(false)
  useEffect(() => { if (initialCode && py === 'ready' && !loaded.current) { loaded.current = true; load() } }, [py, initialCode]) // eslint-disable-line react-hooks/exhaustive-deps
  // Курсор тұрған жерге таңба қою (телефондағы көмекші жол)
  const put = (t) => {
    const el = inp.current; const a = el?.selectionStart ?? cmd.length, b = el?.selectionEnd ?? cmd.length
    setCmd(c => c.slice(0, a) + t + c.slice(b))
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + t.length, a + t.length) })
  }
  const lastErr = [...lines].reverse().find(l => l.k !== 'info')?.k === 'err' ? [...lines].reverse().find(l => l.k === 'err').t : null
  const reset = async () => { uiSound('tap'); await runRepl({ reset: true }); setMore(false); setLines(HELLO.map(t => ({ k: 'info', t }))) }
  const key = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const v = cmd; setCmd(''); exec(v) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); const H = hist.current; if (!H.length) return; hi.current = hi.current < 0 ? H.length - 1 : Math.max(0, hi.current - 1); setCmd(H[hi.current]) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); const H = hist.current; if (hi.current < 0) return; hi.current++; if (hi.current >= H.length) { hi.current = -1; setCmd('') } else setCmd(H[hi.current]) }
    else if (e.key === 'Tab') { e.preventDefault(); setCmd(c => c + '    ') }
  }
  return (
    <div className="pyt" onClick={() => inp.current?.focus()}>
      <style>{CSS}</style>
      <div className="pyt-h"><span><TerminalSquare size={15} /> Терминал</span>
        <span className="pyt-b">
          {getCode && <Button size="sm" variant="dark" icon={<Upload size={14} />} onClick={(e) => { e.stopPropagation(); load() }} disabled={busy || py !== 'ready'} title="Редактордағы кодты терминалда орындау">Кодты жүкте</Button>}
          <Button size="sm" variant="dark" icon={<Eraser size={14} />} onClick={(e) => { e.stopPropagation(); reset() }} title="Терминалды тазалау">Тазалау</Button>
        </span></div>
      <div className="pyt-o" ref={box} aria-live="polite">
        {lines.map((l, i) => <pre key={i} className={'pyt-' + l.k}>{l.t}</pre>)}
        {lastErr && <button type="button" className="pyt-ask" onClick={(e) => { e.stopPropagation(); openAsk(`Терминалда қате шықты: ${lastErr.slice(0, 200)}. Неге екенін түсіндірші, дайын шешімді айтпа.`) }}><MessageCircleQuestion size={15} />Білгірге көрсету</button>}
        <div className="pyt-row"><span>{busy ? '⏳' : more ? '...' : '>>>'}</span>
          <input ref={inp} value={cmd} onChange={e => setCmd(e.target.value)} onKeyDown={key} disabled={py !== 'ready'} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="Python командасы"
            placeholder={py === 'ready' ? (more ? 'блокты жалғастыр немесе бос Enter' : 'команда жаз…') : py === 'fail' ? 'Python жүктелмеді' : 'Python жүктеліп жатыр…'} />
          <IconButton variant="primary" className="pyt-go" label="Орындау" disabled={py !== 'ready' || busy} onClick={(e) => { e.stopPropagation(); const v = cmd; setCmd(''); exec(v) }}>⏎</IconButton>
        </div>
      </div>
      <div className="pyt-keys" aria-label="Арнайы таңбалар">{KEYS.map(([t, v]) => <button key={t} type="button" onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); put(v) }} disabled={py !== 'ready'}>{t}</button>)}</div>
    </div>
  )
}

const CSS = `
.pyt-ask { margin: 6px 0 4px; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid #5A3B3B; background: #2A1D24; color: #FFC9C9; font: 700 12.5px var(--ff-text, sans-serif); cursor: pointer; }
.pyt-keys { display: none; gap: 6px; padding: 6px 8px; background: #12233A; border-top: 1px solid #1E3550; overflow-x: auto; }
.pyt-keys button { flex: none; min-width: 44px; min-height: 44px; padding: 0 10px; border-radius: 10px; border: 1px solid #2C4A6B; background: #1B3350; color: #E8F3FF; font: 700 16px ui-monospace, Consolas, monospace; cursor: pointer; }
.pyt-keys button:disabled { opacity: .45; }
@media (max-width: 1023px) { .pyt-keys { display: flex; } }
.pyt-go { min-width: 44px; min-height: 44px; }
.pyt { display: flex; flex-direction: column; min-height: 260px; height: 100%; border-radius: 16px; overflow: hidden; background: #0E1B29; border: 1px solid #1E3550; font-family: ui-monospace, Consolas, 'Cascadia Mono', monospace; cursor: text; }
.pyt-h { white-space: nowrap; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; background: #15283D; color: #9FC3E6; font-family: var(--ff-text, sans-serif); font-size: 12.5px; font-weight: 700; }
.pyt-h > span:first-child { display: inline-flex; align-items: center; gap: 6px; }
.pyt-b { display: flex; gap: 6px; flex-wrap: nowrap; } .pyt-b button { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 8px; border: 1px solid #2C4A6B; background: #1B3350; color: #CFE6FF; font-size: 11.5px; font-weight: 700; cursor: pointer; }
.pyt-b button:disabled { opacity: .5; }
.pyt-o { flex: 1; overflow: auto; padding: 10px 12px; font-size: 13.5px; line-height: 1.45; max-height: 420px; }
.pyt-o pre { margin: 0; white-space: pre-wrap; word-break: break-word; font: inherit; }
.pyt-info { color: #6F8FAF; } .pyt-in { color: #E8F3FF; } .pyt-out { color: #A6F0C6; } .pyt-err { color: #FF9C9C; }
.pyt-row { display: flex; align-items: center; gap: 8px; margin-top: 2px; } .pyt-row > span { color: #5FB8FF; flex: none; }
.pyt-row input { flex: 1; min-width: 0; min-height: 44px; border: 0; outline: 0; background: transparent; color: #FFFFFF; font: inherit; caret-color: #5FB8FF; padding: 4px 0; }
.pyt-row input::placeholder { color: #4D6A88; }
.pyt-go { flex: none; border: 0; border-radius: 8px; padding: 3px 9px; background: #2F7BEA; color: #fff; font-weight: 800; cursor: pointer; } .pyt-go:disabled { opacity: .4; }
`

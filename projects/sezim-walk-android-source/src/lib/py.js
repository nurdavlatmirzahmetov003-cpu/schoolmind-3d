// Python (Pyodide) бөлек ағында: CodeCoach пен жаңа сабақтар ортақ қолданады.
// runPy(code, check) → { ok, stdout, error, etype, line, fail }; шексіз цикл 5 секундтан кейін үзіледі.
import { useEffect, useState } from 'react'

// ---------- Python worker (Pyodide) ----------
let worker = null, wState = 'idle', waiters = [], seq = 0
const pending = new Map()
function startWorker() {
  worker = new Worker((import.meta.env.BASE_URL || '/') + 'py-worker.js')
  wState = 'loading'
  worker.onmessage = (e) => {
    const m = e.data
    if (m.type === 'ready') { wState = 'ready'; waiters.forEach(f => f('ready')); waiters = [] ; return }
    if (m.type === 'fail') { wState = 'fail'; waiters.forEach(f => f('fail')); waiters = []; return }
    const p = pending.get(m.id); if (p) { pending.delete(m.id); clearTimeout(p.t); p.resolve(m) }
  }
}
export function whenReady() { if (!worker) startWorker(); return wState === 'ready' || wState === 'fail' ? Promise.resolve(wState) : new Promise(r => waiters.push(r)) }
export async function runPy(code, check) {
  const st = await whenReady()
  if (st !== 'ready') return { ok: false, etype: 'LoadError', error: 'Python жүктелмеді' }
  const id = ++seq
  return new Promise((resolve) => {
    const t = setTimeout(() => { // шексіз цикл: worker-ді тоқтатып, қайта жүктейміз
      pending.delete(id); worker.terminate(); worker = null; wState = 'idle'
      resolve({ ok: false, etype: 'Timeout', error: '5 секунд' })
    }, 5000)
    pending.set(id, { resolve, t })
    worker.postMessage({ id, code, check })
  })
}
// Терминал: { line } — бір жол, { load } — редактордағы кодты орындап, аттарын терминалға қалдыру, { reset } — тазалау
export async function runRepl(msg) {
  const st = await whenReady()
  if (st !== 'ready') return { ok: false, err: 'Python жүктелмеді' }
  const id = ++seq
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      pending.delete(id); worker.terminate(); worker = null; wState = 'idle'
      resolve({ ok: false, err: 'Уақыт бітті (5 с) — шексіз цикл болуы мүмкін. Терминал қайта іске қосылды.', restarted: true })
    }, 5000)
    pending.set(id, { resolve, t })
    worker.postMessage({ id, repl: msg })
  })
}
export function usePyStatus() {
  const [st, setSt] = useState(wState)
  useEffect(() => { let live = true; whenReady().then(x => live && setSt(x)); setSt(wState); return () => { live = false } }, [])
  return st
}


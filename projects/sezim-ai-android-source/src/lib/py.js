// Python (Pyodide) бөлек ағында + сыртқы CDN бұғатталса/офлайн болса оқшауланған резервтік орындаушы.
// runPy(code, check, stdinLines) → { ok, stdout, error, etype, line, fail, elapsedMs, engine }.
// stopPy() — ұзақ орындалған немесе шексіз циклді лезде тоқтатады.
import { useEffect, useState } from 'react'
import { runPythonSubset } from '../lesson/pySubset'

// ---------- Python worker (Pyodide) ----------
let worker = null, wState = 'idle', waiters = [], seq = 0
const pending = new Map()
const listeners = new Set()
const setWState = (s) => { wState = s; listeners.forEach(fn => fn(s)) }

function startWorker() {
  try {
    worker = new Worker((import.meta.env.BASE_URL || '/') + 'py-worker.js')
  } catch {
    setWState('fallback')
    return
  }
  setWState('loading')
  // CDN бұғатталса (офлайн / сыртқы желі жабық), 4.5 секундтан кейін офлайн орындаушыға ауысамыз
  const bootTimer = setTimeout(() => {
    if (wState === 'loading') {
      setWState('fallback')
      waiters.forEach(f => f('fallback'))
      waiters = []
    }
  }, 4500)
  worker.onmessage = (e) => {
    const m = e.data
    if (m.type === 'ready') {
      clearTimeout(bootTimer)
      setWState('ready')
      waiters.forEach(f => f('ready'))
      waiters = []
      return
    }
    if (m.type === 'fail') {
      clearTimeout(bootTimer)
      setWState('fallback')
      waiters.forEach(f => f('fallback'))
      waiters = []
      return
    }
    const p = pending.get(m.id)
    if (p) { pending.delete(m.id); clearTimeout(p.t); p.resolve(m) }
  }
  worker.onerror = () => {
    clearTimeout(bootTimer)
    setWState('fallback')
    waiters.forEach(f => f('fallback'))
    waiters = []
  }
}

export function whenReady() {
  if (!worker && wState === 'idle') startWorker()
  if (wState === 'ready' || wState === 'fallback' || wState === 'fail') return Promise.resolve(wState)
  return new Promise(r => waiters.push(r))
}

export function stopPy() {
  if (worker) {
    try { worker.terminate() } catch { /* */ }
    worker = null
  }
  for (const [id, p] of pending.entries()) {
    clearTimeout(p.t)
    p.resolve({ ok: false, etype: 'Stopped', error: 'Орындау пайдаланушымен тоқтатылды.', elapsedMs: Date.now() - (p.t0 || Date.now()), engine: p.engine || 'pyodide' })
    pending.delete(id)
  }
  setWState('idle')
}

export async function runPy(code, check = '', stdinLines = []) {
  const t0 = Date.now()
  const st = await whenReady()
  if (st !== 'ready') {
    // Оқшауланған офлайн Python ішкі жиыны (сыртқы желі бұғатталса да нақты нәтиже, синтаксис қатесі және цикл шегін береді)
    return runPythonSubset(code, stdinLines)
  }
  const id = ++seq
  return new Promise((resolve) => {
    const t = setTimeout(() => { // шексіз цикл: worker-ді тоқтатып, қайта жүктейміз
      pending.delete(id)
      try { worker?.terminate() } catch { /* */ }
      worker = null
      setWState('idle')
      resolve({ ok: false, etype: 'Timeout', error: '5 секунд лимиті асты — шексіз цикл тоқтатылды.', elapsedMs: Date.now() - t0, engine: 'pyodide' })
    }, 5000)
    pending.set(id, { resolve: (m) => resolve({ ...m, elapsedMs: Date.now() - t0, engine: 'pyodide' }), t, t0, engine: 'pyodide' })
    worker.postMessage({ id, code, check, stdin: stdinLines })
  })
}

// Терминал: { line } — бір жол, { load } — редактордағы кодты орындап, аттарын терминалға қалдыру, { reset } — тазалау
export async function runRepl(msg) {
  const st = await whenReady()
  if (st !== 'ready') {
    if (msg?.line) {
      const r = runPythonSubset(msg.line)
      return { ok: r.ok, out: r.stdout, err: r.error ? `${r.etype}: ${r.error}` : null, engine: 'offline' }
    }
    return { ok: false, err: 'Офлайн режимде жоғарыдағы Python редакторын қолдан.' }
  }
  const id = ++seq
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      pending.delete(id)
      try { worker?.terminate() } catch { /* */ }
      worker = null
      setWState('idle')
      resolve({ ok: false, err: 'Уақыт бітті (5 с) — шексіз цикл болуы мүмкін. Терминал қайта іске қосылды.', restarted: true })
    }, 5000)
    pending.set(id, { resolve, t, t0: Date.now(), engine: 'pyodide' })
    worker.postMessage({ id, repl: msg })
  })
}

export function usePyStatus() {
  const [st, setSt] = useState(wState)
  useEffect(() => {
    listeners.add(setSt)
    whenReady().then(x => setSt(x))
    return () => { listeners.delete(setSt) }
  }, [])
  return st
}



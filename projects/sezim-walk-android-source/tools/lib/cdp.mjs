// Headless Edge/Chrome-ды CDP арқылы басқару (v3, 0-кезең): бір браузер — көп экран өлшемі.
// Қолдану: const b = await openBrowser(); await b.viewport(360, 780); await b.demo(); await b.go('lessons'); await b.eval('1+1'); await b.shot('x.jpg'); await b.close()
import { spawn, execSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => existsSync(p))
export const sleep = (ms) => new Promise(r => setTimeout(r, ms))

const TMP = process.env.TEMP || '/tmp'
const killTree = (pid) => { try { execSync('taskkill /PID ' + pid + ' /T /F', { stdio: 'ignore' }) } catch { /* жабық */ } }
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
// Бұрынғы құрал қатты тоқтатылса (тайм-аут, kill), оның браузері жадта қалады — иесі жоқ браузерлерді жабамыз
function reapOrphans() {
  let names = []
  try { names = readdirSync(TMP).filter(n => n.startsWith('ayala-cdp-')) } catch { return }
  for (const n of names) {
    try {
      const o = JSON.parse(readFileSync(TMP + '\\' + n + '\\owner.json', 'utf8'))
      if (o.node === process.pid || alive(o.node)) continue
      killTree(o.edge)
      rmSync(TMP + '\\' + n, { recursive: true, force: true })
    } catch {
      // Иесі жазылмаған ескі профиль (бұрынғы нұсқадан) — 1 сағаттан ескі болса өшіреміз, жаңасына тиіспейміз
      try { if (Date.now() - statSync(TMP + '\\' + n).mtimeMs > 3600e3) rmSync(TMP + '\\' + n, { recursive: true, force: true }) } catch { /* бос емес / ашық */ }
    }
  }
}

export async function openBrowser({ port: appPort = +(process.env.VPORT || 5174) } = {}) {
  reapOrphans()
  const port = 9400 + Math.floor(Math.random() * 400)
  const dir = TMP + '\\ayala-cdp-' + port
  mkdirSync(dir, { recursive: true })
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1440,900',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' })
  // Иесін белгілейміз (келесі іске қосу иесіз браузерді тауып жабады) және кез келген шығуда жабамыз
  try { writeFileSync(dir + '\\owner.json', JSON.stringify({ node: process.pid, edge: proc.pid })) } catch { /* жоқ */ }
  process.once('exit', () => killTree(proc.pid))
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => { killTree(proc.pid); process.exit(130) })
  let targets
  for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break } catch { /* әлі ашылмады */ } await sleep(250) }
  const page = targets.find(t => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise(r => ws.addEventListener('open', r))
  let id = 0
  const pend = new Map(), errors = []
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text).slice(0, 300))
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300))
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) }
  })
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  await cmd('Runtime.enable'); await cmd('Page.enable')
  const base = 'http://localhost:' + appPort

  const api = {
    errors,
    cmd,
    async eval(expr, timeout = 120000) {
      const r = await Promise.race([cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }), sleep(timeout).then(() => ({ result: { exceptionDetails: { text: 'eval timeout' } } }))])
      if (r.result?.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text))
      return r.result?.result?.value
    },
    async viewport(w, h, dsf = 1) {
      await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile: w < 768 })
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: w < 768, maxTouchPoints: w < 768 ? 5 : 0 })
    },
    // Демо оқушы күйі (кіріспе фильмсіз), сосын бетті қайта жүктеу
    async demo({ age = 'teen', role = 'student' } = {}) {
      // Машина бос емес кезде бет кеш жүктеледі — Vite модульдері жүктелгенше күтеміз; ашылмаса 3 ретке дейін қайталаймыз
      const ready = () => api.eval(`location.origin === ${JSON.stringify(base)} && document.readyState === 'complete' && !!document.querySelector('script[type=module]')`).catch(() => false)
      let ok = false
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        await cmd('Page.navigate', { url: base + '/#/landing' }); await sleep(1500)
        for (let i = 0; i < 40 && !ok; i++) { ok = await ready(); if (!ok) await sleep(500) }
      }
      if (!ok) throw new Error('demo: бет ашылмады — ' + base)
      await api.eval(`(async () => { const s = await import('/src/lib/store.jsx'); const d = await import('/src/lib/demo.js'); const st = s.demoState({ ...d.demoProfile('${age}', '${role}'), gender: 'girl' }); localStorage.setItem('sezim_ai_v1', JSON.stringify(st)); localStorage.setItem('ayala_intro_v1', '1'); sessionStorage.setItem('ayala_intro_s', '1'); return 1 })()`)
      await api.reload(3000)
    },
    async go(hash, wait = 2200) {
      await api.eval(`location.hash = ${JSON.stringify('/' + hash.replace(/^[#/]+/, ''))}; 1`)
      await sleep(wait)
    },
    async reload(wait = 2500) { await cmd('Page.reload', {}); await sleep(wait) },
    async shot(file, { quality = 72 } = {}) {
      const r = await cmd('Page.captureScreenshot', { format: file.endsWith('.png') ? 'png' : 'jpeg', quality })
      writeFileSync(file, Buffer.from(r.result.data, 'base64'))
    },
    async close() {
      try { ws.close() } catch { /* жабық */ }
      try { execSync('taskkill /PID ' + proc.pid + ' /T /F', { stdio: 'ignore' }) } catch { /* жабық */ }
      await sleep(500)
      try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) } catch { /* қалды */ }
    },
  }
  return api
}

export const VIEWPORTS = [
  { id: '360', w: 360, h: 780, name: 'Small Android' },
  { id: '390', w: 390, h: 844, name: 'iPhone' },
  { id: '412', w: 412, h: 915, name: 'Large Android' },
  { id: '768', w: 768, h: 1024, name: 'Tablet' },
  { id: '1366', w: 1366, h: 768, name: 'Laptop' },
  { id: '1440', w: 1440, h: 900, name: 'Desktop' },
]

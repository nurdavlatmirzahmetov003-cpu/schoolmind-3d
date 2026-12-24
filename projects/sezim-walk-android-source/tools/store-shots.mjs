// Google Play скриншоттары: 1080×1920 (540×960 CSS, DPR 2) — dev-сервер іске қосулы болуы керек (npm run dev)
// node tools/store-shots.mjs [шығу-қалта]
import { spawn, execSync } from 'node:child_process'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
const OUT = process.argv[2] || 'store/raw'
mkdirSync(OUT, { recursive: true })
const BASE = process.env.BASE || 'http://localhost:5173'
const SHOTS = [
  ['01-entry', '/landing', 'student', 7000],
  ['02-informatics', '/inf', 'student', 9000],
  ['03-code-coach', '/inf/code/tobin', 'student', 12000],
  ['04-maze', '/inf/lab/maze', 'student', 9000],
  ['05-chat', '/chat/study', 'student', 9000],
  ['06-ai-studio', '/inf/ai/prompt', 'student', 6000],
  ['07-games', '/games', 'student', 10000],
  ['08-pulse', '/inf/pulse', 'teacher', 6000],
]
const port = 9400 + Math.floor(Math.random() * 300)
const dir = join(process.env.TEMP, 'edge-store-' + port); mkdirSync(dir, { recursive: true })
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=540,960', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let targets
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break } catch { /* күтеміз */ } await sleep(250) }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value
await cmd('Emulation.setDeviceMetricsOverride', { width: 540, height: 960, deviceScaleFactor: 2, mobile: true })
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await cmd('Page.navigate', { url: BASE + '/' }); await sleep(4000)
for (const [name, hash, role, wait] of SHOTS) {
  // Демо күйі (бүгінгі көңіл күй белгіленген — басты бет сұрағы шықпасын), кіру беті үшін — таза күй
  const r = await ev(`(async () => {
    sessionStorage.setItem('sezim_splash', '1'); localStorage.setItem('sezim_install_hint', String(Date.now()))
    if (${JSON.stringify(hash)} === '/landing') { localStorage.removeItem('sezim_ai_v1'); return 'clean' }
    const s = await import('/src/lib/store.jsx'); const d = await import('/src/lib/demo.js')
    const st = s.demoState({ ...d.demoProfile('teen', '${role}'), gender: 'girl' })
    localStorage.setItem('sezim_ai_v1', JSON.stringify(st)); return 'demo'
  })()`)
  await cmd('Page.navigate', { url: BASE + '/#' + hash }); await sleep(400); await cmd('Page.reload', {}); await sleep(wait)
  const where = await ev('location.hash + " | " + (document.querySelector("h1")?.innerText || "").slice(0, 40)')
  const shot = await cmd('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(OUT, name + '.png'), Buffer.from(shot.result.data, 'base64'))
  console.log(name, r, where)
}
ws.close()
try { execSync('taskkill /PID ' + edge.pid + ' /T /F', { stdio: 'ignore' }) } catch { /* жабылды */ }
await sleep(600); try { rmSync(dir, { recursive: true, force: true }) } catch { /* бос */ }

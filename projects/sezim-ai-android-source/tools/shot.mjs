// Headless Edge арқылы скриншот: node shot.mjs <hash> <out.png> [width] [height] [waitMs] [clickSelector]
import { spawn } from 'node:child_process'
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { execSync } from 'node:child_process'
const [hash = '/pet/evo', out = 'shot.png', W = '1586', H = '992', wait = '4500', click = ''] = process.argv.slice(2)
const port = 9333 + Math.floor(Math.random() * 300)
const dir = process.env.TEMP + '\\edge-shot-' + port
mkdirSync(dir, { recursive: true })
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${W},${H}`,
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let targets
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break } catch {} await sleep(250) }
const page = targets.find(t => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log('EXC', JSON.stringify(m.params.exceptionDetails).slice(0, 600)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('ERR', JSON.stringify(m.params.args.map(a => a.value || a.description)).slice(0, 600)); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result
await cmd('Runtime.enable')
const mobile = +W < 768
await cmd('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile })
await cmd('Page.navigate', { url: 'http://localhost:' + (process.env.VPORT || 5173) + '/#/landing' }); await sleep(2500)
console.log(JSON.stringify(await ev(`(async () => { const s = await import('/src/lib/store.jsx'); const d = await import('/src/lib/demo.js'); const st = s.demoState({ ...d.demoProfile('${process.env.AGE || 'teen'}', '${process.env.ROLE || 'student'}'), gender: '${process.env.GENDER || 'girl'}' }); localStorage.setItem('sezim_ai_v1', JSON.stringify(st)); localStorage.removeItem('sezim_demo_room_v2'); if (!${process.env.INTRO ? 'true' : 'false'}) { localStorage.setItem('ayala_intro_v1', '1'); sessionStorage.setItem('ayala_intro_s', '1') } return 'ok' })()`)))
await cmd('Page.navigate', { url: 'http://localhost:' + (process.env.VPORT || 5173) + '/#' + hash }); await sleep(300); await cmd('Page.reload', {}); await sleep(2500); await ev('location.hash = ' + JSON.stringify('/' + hash.replace(/^[/]/, ''))); await sleep(+wait)
if (click) { console.log(JSON.stringify(await ev(`(() => { const el = document.querySelector(${JSON.stringify(click)}); if (!el) return 'no el'; el.click(); return 'clicked' })()`))); await sleep(+(process.env.CW || 1400)) }
if (process.env.EVAL) { console.log(JSON.stringify(await ev(process.env.EVAL))); await sleep(+(process.env.EW || 0)) }
if (process.env.KEYHOLD) { await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 400, button: 'left', clickCount: 1 }); await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 900, y: 400, button: 'left', clickCount: 1 }); const [code, ms] = process.env.KEYHOLD.split(':'); await cmd('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.replace('Key','').toLowerCase(), windowsVirtualKeyCode: code.replace('Key','').charCodeAt(0), text: code.replace('Key','').toLowerCase() }); await sleep(+ms); await cmd('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.replace('Key','').toLowerCase(), windowsVirtualKeyCode: code.replace('Key','').charCodeAt(0) }); await sleep(600) }
if (process.env.XY) { for (const pt of process.env.XY.split(';')) { const [x, y] = pt.split(',').map(Number); await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(120); await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(700) } await sleep(+(process.env.CW || 1200)) }
console.log(JSON.stringify(await ev(`[document.documentElement.scrollWidth, innerWidth, location.hash]`)))
const shot = await cmd('Page.captureScreenshot', { format: 'png' })
writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
ws.close()
// Edge-тің барлық еншілес процестерін жауып, уақытша профильді өшіреді (диск толмауы үшін)
try { execSync('taskkill /PID ' + edge.pid + ' /T /F', { stdio: 'ignore' }) } catch {}
await sleep(600)
try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) } catch {}
process.exit(0)

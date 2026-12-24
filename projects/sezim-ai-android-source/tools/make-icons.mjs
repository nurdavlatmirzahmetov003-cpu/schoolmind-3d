// Иконкаларды design-src/icon.svg-тен жасайды: PWA, apple-touch, Android mipmap (legacy + adaptive)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs'
import { execSync } from 'child_process'
import { spawn } from 'child_process'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const src = readFileSync('design-src/icon.svg', 'utf8')
const defs = src.match(/<defs>[\s\S]*<\/defs>/)[0]
const bg = src.match(/<g id="bgshape">[\s\S]*?<\/g>/)[0]
const mark = src.match(/<g id="mark">[\s\S]*<\/g>\s*<\/svg>/)[0].replace(/<\/svg>\s*$/, '')
const square = bg.replace(/ rx="236"/g, '').replace(/<rect x="14"[^>]*\/>/, '').replace('M236 30H788Q994 30 994 236V330Q700 250 512 300Q300 360 30 300V236Q30 30 236 30Z', 'M0 0H1024V330Q700 250 512 300Q300 360 0 300Z')
const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${defs}${inner}</svg>`
const scaled = (k) => `<g transform="translate(512 512) scale(${k}) translate(-512 -512)">${mark}</g>`
const V = {
  full: src,
  squareFull: wrap(square + scaled(0.92)),
  maskable: wrap(square + scaled(0.78)),
  bg: wrap(square),
  fg: wrap(scaled(0.66)),
}
// Барлық өлшемді бір headless Edge ішінде canvas арқылы салады (кіші терезе Edge-ті қатырады)
const port = 9700 + Math.floor(Math.random() * 200)
const dir = join(tmpdir(), 'sezim-icons-' + port); mkdirSync(dir, { recursive: true })
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let targets
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break } catch {} await sleep(250) }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const render = async (name, size, out) => {
  const url = 'data:image/svg+xml;base64,' + Buffer.from(V[name]).toString('base64')
  const expr = `new Promise((res, rej) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${size}; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, ${size}, ${size}); res(c.toDataURL('image/png').split(',')[1]) }; im.onerror = () => rej('img'); im.src = ${JSON.stringify(url)} })`
  const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  mkdirSync(resolve(out, '..'), { recursive: true }); writeFileSync(out, Buffer.from(r.result.result.value, 'base64')); process.stdout.write('.')
}
writeFileSync('public/logo.svg', src)
await render('full', 192, 'public/icons/icon-any-192.png'); await render('full', 512, 'public/icons/icon-any-512.png')
await render('maskable', 192, 'public/icons/icon-maskable-192.png'); await render('maskable', 512, 'public/icons/icon-maskable-512.png')
await render('squareFull', 180, 'public/apple-touch-icon.png'); await render('full', 64, 'public/favicon-64.png')
const RES = 'android/app/src/main/res'
const D = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
for (const [d, k] of Object.entries(D)) {
  await render('full', Math.round(48 * k), `${RES}/mipmap-${d}/ic_launcher.png`)
  await render('full', Math.round(48 * k), `${RES}/mipmap-${d}/ic_launcher_round.png`)
  await render('fg', Math.round(108 * k), `${RES}/mipmap-${d}/ic_launcher_foreground.png`)
  await render('bg', Math.round(108 * k), `${RES}/mipmap-${d}/ic_launcher_background.png`)
}
// Android splash: градиент + ортада иконка
for (const f of (process.env.SPLASH || '').split(';').filter(Boolean)) {
  const [file, w, h] = f.split(','); const W = +w, H = +h, s = Math.round(Math.min(W, H) * 0.32)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B43AF2"/><stop offset=".42" stop-color="#7A4BFF"/><stop offset=".7" stop-color="#5468FF"/><stop offset="1" stop-color="#38E3F2"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#sg)"/><image href="data:image/svg+xml;base64,${Buffer.from(V.full).toString('base64')}" x="${(W - s) / 2}" y="${(H - s) / 2}" width="${s}" height="${s}"/></svg>`
  V.__s = svg
  const url = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
  const r = await cmd('Runtime.evaluate', { expression: `new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; c.getContext('2d').drawImage(im, 0, 0); res(c.toDataURL('image/png').split(',')[1]) }; im.src = ${JSON.stringify(url)} })`, awaitPromise: true, returnByValue: true })
  writeFileSync(file, Buffer.from(r.result.result.value, 'base64')); process.stdout.write('s')
}
ws.close()
try { execSync('taskkill /PID ' + edge.pid + ' /T /F', { stdio: 'ignore' }) } catch {}
await sleep(500); try { rmSync(dir, { recursive: true, force: true }) } catch {}
console.log(' icons ok')

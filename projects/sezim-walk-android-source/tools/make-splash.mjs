// iPhone / iPad іске қосу экрандары (apple-touch-startup-image): public/splash/*.png + index.html-ге <link> тегтері
// Іске қосу: node tools/make-splash.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs'
import { execSync, spawn } from 'child_process'
import { tmpdir } from 'os'
import { join } from 'path'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
// [CSS ені, CSS биіктігі, DPR, атауы] — портрет бағдарында
const DEVICES = [
  [375, 667, 2, 'iPhone SE / 8'], [414, 736, 3, 'iPhone 8 Plus'], [375, 812, 3, 'iPhone X / 11 Pro / 12 mini'],
  [414, 896, 2, 'iPhone XR / 11'], [414, 896, 3, 'iPhone XS Max / 11 Pro Max'], [390, 844, 3, 'iPhone 12–14'],
  [428, 926, 3, 'iPhone 12–13 Pro Max / 14 Plus'], [393, 852, 3, 'iPhone 14 Pro / 15 / 16'], [430, 932, 3, 'iPhone 14 Pro Max / 15 Plus / 16 Plus'],
  [402, 874, 3, 'iPhone 16 Pro'], [440, 956, 3, 'iPhone 16 Pro Max'],
  [744, 1133, 2, 'iPad mini'], [768, 1024, 2, 'iPad 9.7'], [810, 1080, 2, 'iPad 10.2'], [820, 1180, 2, 'iPad Air / iPad 10'],
  [834, 1194, 2, 'iPad Pro 11'], [1024, 1366, 2, 'iPad Pro 12.9'], [1032, 1376, 2, 'iPad Pro 13 (M4)'],
]
const icon = readFileSync('public/icons/icon-any-512.png') // робот иконкасы (tools/make-icons-robot.py)
const out = 'public/splash'
mkdirSync(out, { recursive: true })

const port = 9500 + Math.floor(Math.random() * 200)
const dir = join(tmpdir(), 'ayala-splash-' + port); mkdirSync(dir, { recursive: true })
const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
let targets
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.find(t => t.type === 'page')) break } catch { /* күтеміз */ } await sleep(250) }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })

const logo = 'data:image/png;base64,' + icon.toString('base64')
async function draw(W, H) {
  const expr = `new Promise((res, rej) => { const im = new Image(); im.onload = () => {
    const W = ${W}, H = ${H}, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')
    const bg = g.createLinearGradient(0, 0, W * 0.6, H); bg.addColorStop(0, '#3A99F2'); bg.addColorStop(.42, '#4BBAFF'); bg.addColorStop(.7, '#54CEFF'); bg.addColorStop(1, '#38E3F2')
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
    const gl = g.createRadialGradient(W * .5, H * .45, 0, W * .5, H * .45, Math.max(W, H) * .5); gl.addColorStop(0, 'rgba(255,255,255,.28)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H)
    const m = Math.min(W, H), s = Math.round(m * 0.3), x = (W - s) / 2, y = H * 0.46 - s / 2
    g.shadowColor = 'rgba(11,78,143,.35)'; g.shadowBlur = s * 0.12; g.shadowOffsetY = s * 0.05
    g.drawImage(im, x, y, s, s); g.shadowColor = 'transparent'
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'top'
    g.font = '800 ' + Math.round(m * 0.085) + 'px "Segoe UI", Arial, sans-serif'; g.fillText('Ayala AI', W / 2, y + s + m * 0.06)
    g.globalAlpha = .9; g.font = '600 ' + Math.round(m * 0.036) + 'px "Segoe UI", Arial, sans-serif'; g.fillText('Сезімге қамқор, білімге серік', W / 2, y + s + m * 0.17)
    res(c.toDataURL('image/jpeg', 0.8).split(',')[1]) }; im.onerror = () => rej('img'); im.src = ${JSON.stringify(logo)} })`
  const r = await cmd('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  return Buffer.from(r.result.result.value, 'base64')
}

const links = []
for (const [w, h, dpr, name] of DEVICES) {
  const orient = name.startsWith('iPad') ? ['portrait', 'landscape'] : ['portrait']
  for (const o of orient) {
    const W = (o === 'portrait' ? w : h) * dpr, H = (o === 'portrait' ? h : w) * dpr
    const file = `${W}x${H}.jpg`
    writeFileSync(join(out, file), await draw(W, H)); process.stdout.write('.')
    links.push(`    <link rel="apple-touch-startup-image" href="/splash/${file}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: ${o})" />`)
  }
}
ws.close()
try { execSync('taskkill /PID ' + edge.pid + ' /T /F', { stdio: 'ignore' }) } catch { /* жабылды */ }
await sleep(500); try { rmSync(dir, { recursive: true, force: true }) } catch { /* бос */ }

// index.html-ге белгілер арасына жазамыз
let html = readFileSync('index.html', 'utf8')
const block = `    <!-- ios-splash:start (tools/make-splash.mjs жасайды) -->\n${links.join('\n')}\n    <!-- ios-splash:end -->`
html = /<!-- ios-splash:start/.test(html) ? html.replace(/ {4}<!-- ios-splash:start[\s\S]*?ios-splash:end -->/, block) : html.replace('    <link rel="manifest"', block + '\n    <link rel="manifest"')
writeFileSync('index.html', html)
console.log(` ${links.length} splash ok`)

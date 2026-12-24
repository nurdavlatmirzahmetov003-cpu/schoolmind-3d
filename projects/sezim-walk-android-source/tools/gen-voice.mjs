// Тұрақты фразалардың дауысын алдын ала жасау: public/voice/*.mp3 + index.json
// Қолданба бұл фразаларды серверсіз, бірден (және интернетсіз) ойнатады.
// Іске қосу: dev-сервер жұмыс істеп тұрғанда  →  node tools/gen-voice.mjs   (API=http://localhost:5173 әдепкі)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { Mp3Encoder } from '@breezystack/lamejs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public', 'voice')
const API = process.env.API || 'http://localhost:5173'
fs.mkdirSync(OUT, { recursive: true })

// voice.js-тегі clean() функциясымен бірдей болуы керек
const clean = (t) => String(t).replace(/[*_#`>]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim()

// 1) Кодтағы тұрақты speak('…') шақырулары
const lines = new Map()
const add = (text, voice = 'Kore') => { const t = clean(text).slice(0, 600); if (t.length >= 3) lines.set(voice + '|' + t, { t, voice }) }
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(jsx?|mjs)$/.test(f)) scan(fs.readFileSync(p, 'utf8')) } }
const scan = (src) => { for (const m of src.matchAll(/speak\(\s*'([^'$\\]{3,600})'\s*(?:,\s*\{[^}]*?voice:\s*'(\w+)')?/g)) add(m[1], m[2]) }
walk(path.join(ROOT, 'src'))

// 2) Тұрақтылардан құралатын фразалар (бренд, кіру беті, көңіл күй режимдері)
const brand = fs.readFileSync(path.join(ROOT, 'src/lib/brand.js'), 'utf8')
const name = brand.match(/name:\s*'([^']+)'/)[1], slogan = brand.match(/slogan:\s*'([^']+)'/)[1]
add(`Сәлем! ${name} әлеміне қош келдің! ${slogan}.`)
const land = fs.readFileSync(path.join(ROOT, 'src/pages/Landing.jsx'), 'utf8')
const emoKk = { joy: 'Қуаныш', calm: 'Тыныштық', disappointment: 'Көңілсіздік' }
for (const [k, kk] of Object.entries(emoKk)) { const m = land.match(new RegExp(`${k}: '([^']+)'`)); if (m) add(`${kk}. ${m[1]}`) }
const mood = fs.readFileSync(path.join(ROOT, 'src/data/moodModes.js'), 'utf8')
for (const m of mood.matchAll(/title: '([^']+)', tag: '([^']+)'/g)) add(`${m[1]}. ${m[2]}`)

// ---------- WAV (PCM16) → MP3 ----------
function wavToMp3(wav) {
  let off = 12, rate = 24000, ch = 1, data = null
  while (off + 8 <= wav.length) {
    const id = wav.toString('ascii', off, off + 4), size = wav.readUInt32LE(off + 4)
    if (id === 'fmt ') { ch = wav.readUInt16LE(off + 10); rate = wav.readUInt32LE(off + 12) }
    if (id === 'data') { data = wav.subarray(off + 8, off + 8 + size); break }
    off += 8 + size + (size % 2)
  }
  if (!data) throw new Error('WAV data жоқ')
  const pcm = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length - (data.length % 2)))
  const enc = new Mp3Encoder(ch, rate, 48)
  const out = []
  for (let i = 0; i < pcm.length; i += 1152) { const b = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (b.length) out.push(Buffer.from(b)) }
  const e = enc.flush(); if (e.length) out.push(Buffer.from(e))
  return Buffer.concat(out)
}

const idxFile = path.join(OUT, 'index.json')
const index = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : {}
let made = 0, kept = 0, failed = 0
for (const [key, { t, voice }] of lines) {
  const file = crypto.createHash('sha1').update(key).digest('hex').slice(0, 14) + '.mp3'
  if (fs.existsSync(path.join(OUT, file))) { index[key] = file; kept++; continue }
  try {
    const r = await fetch(API + '/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, voice }) })
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120))
    fs.writeFileSync(path.join(OUT, file), wavToMp3(Buffer.from(await r.arrayBuffer())))
    index[key] = file; made++
    process.stdout.write('.')
  } catch (e) {
    failed++; console.log(`\n✗ ${t.slice(0, 50)} — ${e.message}`)
    if (/503/.test(e.message)) { console.log('TTS лимиті бітті — қалғанын кейін қайта іске қосыңыз.'); break }
  }
}
// Кодтан жойылған фразаларды индекстен алып тастаймыз
for (const k of Object.keys(index)) if (!lines.has(k)) { try { fs.rmSync(path.join(OUT, index[k])) } catch { /* жоқ */ } delete index[k] }
fs.writeFileSync(idxFile, JSON.stringify(index, null, 1))
const size = fs.readdirSync(OUT).filter(f => f.endsWith('.mp3')).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0)
console.log(`\nбарлығы ${lines.size} фраза · жаңа ${made} · бар ${kept} · қате ${failed} · ${(size / 1024).toFixed(0)} КБ`)

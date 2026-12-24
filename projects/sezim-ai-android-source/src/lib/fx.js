// Конфетти кітапханасы (10 KB) — бірінші салютта ғана жүктеледі (бастапқы бөлікке кірмейді)
let C = null, loadingC = null
const confetti = (o) => {
  if (C) return C(o)
  ;(loadingC ||= import('canvas-confetti').then((m) => (C = m.default))).then((c) => c(o)).catch(() => {})
}

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function fireworks() {
  if (reduced()) return
  const colors = ['#6CCCFF', '#22B8F0', '#FF6FA8', '#FFD166', '#5FF0C8']
  const end = Date.now() + 1600
  ;(function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors })
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors })
    if (Date.now() < end) requestAnimationFrame(frame)
  })()
  setTimeout(() => confetti({ particleCount: 140, spread: 110, startVelocity: 45, origin: { y: 0.45 }, colors, shapes: ['star', 'circle'] }), 300)
}

// Конфеттиді бірден тоқтату (сабақтан шыққанда келесі экранға өтпеуі үшін)
export function stopConfetti() { try { C?.reset() } catch { /* жоқ */ } }

export function pop(x = 0.5, y = 0.5) {
  if (reduced()) return
  confetti({ particleCount: 40, spread: 60, startVelocity: 25, origin: { x, y }, scalar: 0.8 })
}

// Қысқа дыбыс эффектілері (WebAudio — файлсыз)
let ctx
function ac() { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); return ctx }
let soundOn = true
export const setSoundEnabled = (v) => { soundOn = v }

export function chime(kind = 'ok') {
  if (!soundOn) return
  try {
    const c = ac()
    const notes = { ok: [660, 880], win: [523, 659, 784, 1047], bad: [300, 220], tap: [900] }[kind] || [660]
    notes.forEach((f, i) => {
      const o = c.createOscillator(); const g = c.createGain()
      o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0.0001, c.currentTime + i * 0.11)
      g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + i * 0.11 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + i * 0.11 + 0.3)
      o.connect(g).connect(c.destination); o.start(c.currentTime + i * 0.11); o.stop(c.currentTime + i * 0.11 + 0.32)
    })
  } catch { /* дыбыс жоқ */ }
}

// Табиғат дыбыстары (Calm Zone) — шу генераторы + сүзгі
export function natureSound(type = 'rain') {
  const c = ac()
  const len = c.sampleRate * 2
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = type === 'ocean' ? (last + 0.02 * w) / 1.02 : w; d[i] = type === 'ocean' ? last * 3.5 : w }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true
  const filter = c.createBiquadFilter()
  filter.type = type === 'rain' ? 'highpass' : 'lowpass'
  filter.frequency.value = type === 'rain' ? 1200 : type === 'forest' ? 900 : 500
  const gain = c.createGain(); gain.gain.value = type === 'ocean' ? 0.5 : 0.12
  let lfo, birds
  if (type === 'ocean') {
    lfo = c.createOscillator(); const lg = c.createGain()
    lfo.frequency.value = 0.12; lg.gain.value = 0.35; lfo.connect(lg).connect(gain.gain); lfo.start()
  }
  if (type === 'forest') {
    birds = setInterval(() => {
      const o = c.createOscillator(); const g = c.createGain(); const f = 2000 + Math.random() * 1800
      o.frequency.setValueAtTime(f, c.currentTime); o.frequency.exponentialRampToValueAtTime(f * 1.3, c.currentTime + 0.12)
      g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.18)
      o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.2)
    }, 1400 + Math.random() * 1500)
  }
  src.connect(filter).connect(gain).connect(c.destination)
  src.start()
  return () => { try { src.stop(); lfo?.stop() } catch { /* */ } clearInterval(birds) }
}

// ---------- Интерфейс дыбыстары мен діріл ----------
// Өте жұмсақ, қысқа дыбыстар: басу, ашылу, сәтті, қате
export function uiSound(kind = 'tap') {
  if (!soundOn) return
  try {
    const c = ac(); const t = c.currentTime
    const o = c.createOscillator(); const g = c.createGain(); const f = c.createBiquadFilter()
    f.type = 'lowpass'; f.frequency.value = 2400
    const cfg = { tap: [520, 380, 0.05, 0.06], pop: [380, 760, 0.08, 0.09], open: [300, 620, 0.12, 0.07], close: [620, 300, 0.1, 0.06], toggle: [700, 900, 0.06, 0.06] }[kind] || [520, 380, 0.05, 0.06]
    o.type = 'sine'; o.frequency.setValueAtTime(cfg[0], t); o.frequency.exponentialRampToValueAtTime(cfg[1], t + cfg[2])
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(cfg[3], t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + cfg[2] + 0.06)
    o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + cfg[2] + 0.08)
  } catch { /* дыбыс жоқ */ }
}
export function haptic(pattern = 8) {
  try { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(pattern) } catch { /* */ }
}

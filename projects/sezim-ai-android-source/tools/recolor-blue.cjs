// Ayala AI ребрендингі: күлгін (violet/indigo) түстерді ашық көк гаммаға ауыстырады.
// Эмоция түстері мен дағды түстері өзгермейді (олардың мағынасы бар).
// Қолдану: node tools/recolor-blue.cjs [--dry]
const fs = require('fs')
const path = require('path')
const ROOT = path.resolve(__dirname, '..')
const DRY = process.argv.includes('--dry')
const SKIP = new Set(['src/lib/emotions.js', 'src/data/eqSkills.js', 'src/data/moodModes.js'].map(p => path.join(ROOT, p)))
const files = []
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (/\.(jsx?|css)$/.test(f) && !SKIP.has(p)) files.push(p) } }
walk(path.join(ROOT, 'src'))
files.push(path.join(ROOT, 'index.html'), path.join(ROOT, 'design-src/icon.svg'))

const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60 } return [h, s, l] }
const toRgb = (h, s, l) => { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)].map(v => Math.round(v * 255)) }
// 228°–300° (индиго → күлгін) → 196°–214° (аспан көк → көк)
const shift = (r, g, b) => {
  const [h, s, l] = toHsl(r, g, b)
  if (s < 0.12 || h < 228 || h > 300) return null
  const nh = 196 + ((h - 228) / 72) * 18
  // қараңғы күлгін мәтін түстері (L<0.32) — қою көк-теңіз түсіне, қанықтығын сәл азайтып
  const ns = l < 0.32 ? Math.min(s, 0.62) : s
  return toRgb(nh, ns, l)
}
const hex2 = (n) => n.toString(16).padStart(2, '0').toUpperCase()
let total = 0, changedFiles = 0
for (const f of files) {
  if (!fs.existsSync(f)) continue
  let s = fs.readFileSync(f, 'utf8'), n = 0
  s = s.replace(/#([0-9a-fA-F]{6})\b/g, (m, h) => { const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); const t = shift(r, g, b); if (!t) return m; n++; return '#' + t.map(hex2).join('') })
  s = s.replace(/#([0-9a-fA-F]{3})\b(?![0-9a-fA-F])/g, (m, h) => { const [r, g, b] = h.split('').map(c => parseInt(c + c, 16)); const t = shift(r, g, b); if (!t) return m; n++; return '#' + t.map(hex2).join('') })
  s = s.replace(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(\s*,\s*[\d.]+)?\s*\)/g, (m, r, g, b, a) => { const t = shift(+r, +g, +b); if (!t) return m; n++; return (a ? 'rgba(' : 'rgb(') + t.join(', ') + (a || '') + ')' })
  // Tailwind түс атаулары
  s = s.replace(/\b(text|bg|from|to|via|border|ring|shadow|fill|stroke|outline|decoration|accent|caret)-(violet|purple|indigo)-(\d{2,3})\b/g, (m, p, c, w) => { n++; return `${p}-sky-${w}` })
  if (n) { changedFiles++; total += n; if (!DRY) fs.writeFileSync(f, s) }
}
console.log((DRY ? '[dry] ' : '') + `${total} түс ${changedFiles} файлда ауыстырылды`)

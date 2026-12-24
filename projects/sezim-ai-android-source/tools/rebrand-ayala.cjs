// SEZIM AI → Ayala AI: көрінетін атаулар, слоган, қосымша баптаулары.
// localStorage/sessionStorage кілттері (sezim_*), оқиға атаулары (sezim:*) және домен ӨЗГЕРМЕЙДІ —
// әйтпесе оқушылардың сақталған деректері жоғалады.
const fs = require('fs')
const path = require('path')
const ROOT = path.resolve(__dirname, '..')
const OLD_SLOGAN = 'Сезіміңді таны — әлеміңді түсін'
const NEW_SLOGAN = 'Сезімге қамқор, білімге серік'
const reps = [
  [/SEZIM-AI-recovery-code/g, 'Ayala-AI-recovery-code'],
  [/SEZIM AI/g, 'Ayala AI'],
  [/>SEZIM<\/span>/g, '>Ayala</span>'],
  [/Мен Сезімботпын\. SEZIM әлеміне/g, 'Мен Аяламын. Ayala әлеміне'],
  [/🏅 Сезімбот/g, '🏅 Ayala'],
  [new RegExp(OLD_SLOGAN, 'g'), NEW_SLOGAN],
  [/SEZIM жүрегі/g, 'Ayala жүрегі'],
]
const files = []
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else if (/\.(jsx?|css|html|json|webmanifest|xml|md)$/.test(f)) files.push(p) } }
walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'server')); walk(path.join(ROOT, 'shared'))
files.push(...['index.html', 'public/manifest.webmanifest', 'capacitor.config.json', 'android/app/src/main/res/values/strings.xml', 'README.md', 'render.yaml'].map(f => path.join(ROOT, f)))
let total = 0
for (const f of files) {
  if (!fs.existsSync(f) || f.includes(path.join('server', 'data'))) continue
  let s = fs.readFileSync(f, 'utf8'); const o = s
  for (const [a, b] of reps) s = s.replace(a, b)
  if (s !== o) { fs.writeFileSync(f, s); total++ }
}
// Басты беттің 3 сөзді тақырыбы: «Сезіміңді таны – әлеміңді түсін» → «Сезімге қамқор – білімге серік»
const land = path.join(ROOT, 'src/pages/Landing.jsx')
let L = fs.readFileSync(land, 'utf8')
L = L.split("['Сезіміңді', 'таны', '–']").join("['Сезімге', 'қамқор', '–']").split("['әлеміңді', 'түсін']").join("['білімге', 'серік']")
fs.writeFileSync(land, L)
// Манифест: түстер мен сипаттама
const mf = path.join(ROOT, 'public/manifest.webmanifest')
const M = JSON.parse(fs.readFileSync(mf, 'utf8'))
Object.assign(M, { name: 'Ayala AI — ' + NEW_SLOGAN, short_name: 'Ayala AI', description: 'Информатиканы оқытуда эмоционалды ЖИ қолданатын қамқор көмекші', background_color: '#E8F6FF', theme_color: '#2F9BEA' })
fs.writeFileSync(mf, JSON.stringify(M, null, 2) + '\n')
// Android / Capacitor идентификаторы (Google Play-ге шыққан соң өзгермейді)
const cap = path.join(ROOT, 'capacitor.config.json')
const Cc = JSON.parse(fs.readFileSync(cap, 'utf8')); Cc.appId = 'kz.ayala.ai'; Cc.appName = 'Ayala AI'
fs.writeFileSync(cap, JSON.stringify(Cc, null, 2) + '\n')
const sx = path.join(ROOT, 'android/app/src/main/res/values/strings.xml')
fs.writeFileSync(sx, fs.readFileSync(sx, 'utf8').replace(/kz\.sezim\.ai/g, 'kz.ayala.ai'))
const bg = path.join(ROOT, 'android/app/build.gradle')
fs.writeFileSync(bg, fs.readFileSync(bg, 'utf8').replace('applicationId "kz.sezim.ai"', 'applicationId "kz.ayala.ai"'))
// brand.js
const br = path.join(ROOT, 'src/lib/brand.js')
fs.writeFileSync(br, fs.readFileSync(br, 'utf8').replace("short: 'Sezim'", "short: 'Ayala'").replace("description: 'Эмоционалды интеллектті дамытатын ЖИ платформа'", "description: 'Информатиканы оқытуда эмоционалды ЖИ қолданатын қамқор көмекші'"))
console.log('files changed:', total)

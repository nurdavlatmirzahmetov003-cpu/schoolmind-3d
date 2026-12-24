// Дизайн және арнайы мүмкіндіктер: тақырып (күн/түн/авто), түс палитрасы, шрифт, контраст, анимация, жеңіл режим.
// Бүкіл бетке түбірдегі (html) бір CSS сүзгі арқылы әсер етеді — 70+ беттің әрқайсысын жеке өзгертудің керегі жоқ.

// Палитралар: негізгі лаванда түсінен hue-rotate бұрышы + таңдау батырмасындағы градиент
export const PALETTES = [
  { id: 'lavender', kk: 'Лаванда', hue: 0, sw: ['#3A99F2', '#4BBAFF', '#38E3F2'] },
  { id: 'ocean', kk: 'Мұхит', hue: -42, sw: ['#5ACFFF', '#3D8BFF', '#2EE6D6'] },
  { id: 'mint', kk: 'Жалбыз', hue: -105, sw: ['#2FBF9A', '#3BCB7A', '#9BE15D'] },
  { id: 'sakura', kk: 'Сакура', hue: 62, sw: ['#F04FB4', '#4BA7FF', '#FF8FB1'] },
  { id: 'sunset', kk: 'Күн батуы', hue: 115, sw: ['#FF6B6B', '#FF9F43', '#F7C548'] },
  { id: 'aurora', kk: 'Солтүстік шұғыла', hue: -150, sw: ['#1FB86A', '#18C3A8', '#6CE2FF'] },
]
export const THEMES = [{ id: 'light', kk: 'Күндізгі' }, { id: 'dark', kk: 'Түнгі' }, { id: 'auto', kk: 'Авто' }]
export const FONTS = [
  { id: 'default', kk: 'Стандарт', hint: 'Onest' },
  { id: 'readable', kk: 'Көзге жеңіл', hint: 'Atkinson Hyperlegible — көру қабілеті әлсіздерге' },
  { id: 'dyslexia', kk: 'Оқуға жеңіл', hint: 'Lexend — дислексия, оқу қиындығы' },
]
// Дайын арнайы режимдер (бір басумен)
export const PRESETS = [
  { id: 'vision', kk: 'Көру қиын', emoji: '👁️', set: { textSize: 'lg', font: 'readable', contrast: true, readAloud: true, bigTargets: true } },
  { id: 'hearing', kk: 'Есту қиын', emoji: '👂', set: { captions: true, sound: false } },
  { id: 'speech', kk: 'Сөйлеу қиын', emoji: '💬', set: { bigTargets: true, captions: true } },
  { id: 'focus', kk: 'Түсіну / зейін', emoji: '🧩', set: { font: 'dyslexia', motion: 'reduce', readAloud: true, textSize: 'lg' } },
  { id: 'lite', kk: 'Әлсіз телефон', emoji: '📱', set: { lite: true, motion: 'reduce' } },
]
export const A11Y_OFF = { textSize: 'md', font: 'default', contrast: false, readAloud: false, bigTargets: false, captions: false, motion: 'full', lite: false }

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null
export const resolveTheme = (t) => (t === 'auto' ? (mq?.matches ? 'dark' : 'light') : t === 'dark' ? 'dark' : 'light')

// Беттің түбіріне қолдану
export function applyPrefs(st = {}) {
  const el = document.documentElement, ds = el.dataset
  const theme = resolveTheme(st.theme)
  const pal = PALETTES.find(p => p.id === st.palette) || PALETTES[0]
  ds.theme = theme; ds.palette = pal.id; ds.font = st.font || 'default'
  ds.contrast = st.contrast ? '1' : '0'; ds.motion = st.motion === 'reduce' ? 'reduce' : 'full'
  ds.big = st.bigTargets ? '1' : '0'; ds.read = st.readAloud ? '1' : '0'
  const lite = st.lite ? '1' : '0'
  const liteChanged = ds.lite !== undefined && ds.lite !== lite
  ds.lite = lite
  const f = []
  if (theme === 'dark') f.push('invert(1) hue-rotate(180deg) brightness(.94)')
  if (pal.hue) f.push(`hue-rotate(${pal.hue}deg)`)
  if (st.contrast) f.push('contrast(1.22) saturate(1.12)')
  el.style.filter = f.length ? f.join(' ') : ''
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = theme === 'dark' ? '#11212A' : '#4BBAFF'
  window.dispatchEvent(new CustomEvent('sezim:prefs', { detail: { motion: ds.motion } }))
  return liteChanged
}
mq?.addEventListener?.('change', () => { try { const s = JSON.parse(localStorage.getItem('sezim_ai_v1'))?.settings; if (s?.theme === 'auto') applyPrefs(s) } catch { /* жоқ */ } })
// Бет ашылғанда бірден (жыпылықтамау үшін) сақталған баптауларды қолдану
try { const s = JSON.parse(localStorage.getItem('sezim_ai_v1'))?.settings; if (s) applyPrefs(s) } catch { /* жоқ */ }

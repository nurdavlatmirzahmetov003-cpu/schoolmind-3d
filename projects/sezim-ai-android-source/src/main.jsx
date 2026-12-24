import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './lib/prefs'
import './index.css'
import App from './App'
import { AppProvider } from './lib/store'
import { savedGrade } from './lib/preloaded'
// Орнату кеңесі бірден керек емес — бөлек жүктеледі
const InstallHint = lazy(() => import('./components/InstallHint'))

if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {})
  })
}
// Жаңа нұсқа жарияланғаннан кейін ескі бет жоқ файлды сұраса — бетті бір рет жаңартамыз (ақ/сұр экранда тұрып қалмау үшін)
const RELOAD_KEY = 'sezim_chunk_reload'
// Тек сервер шынымен жауап берсе ғана жаңартамыз. Интернет жоқ болса (Wi-Fi бар, интернет жоқ кезде де navigator.onLine = true)
// жаңартпаймыз: файл жай сақталмаған, бет «офлайнда әлі сақталмаған» деп түсіндіреді.
// Кэшті өшірмейміз — HTML бет әрқашан алдымен желіден алынады, жаңа нұсқа сонсыз да келеді; ал кэш — офлайн сабақтар.
// /api/ жолын service worker өткізіп жібереді, яғни жауап (кез келген статус) — сервер тірі деген сөз.
const recover = () => {
  if (navigator.onLine === false) return
  try { if (sessionStorage.getItem(RELOAD_KEY)) return } catch { return }
  fetch('/api/ping?t=' + Date.now(), { cache: 'no-store' }).then(() => {
    try { sessionStorage.setItem(RELOAD_KEY, '1') } catch { return }
    location.reload()
  }).catch(() => { /* сервер жауап бермейді — офлайн, бетті сол күйі қалдырамыз */ })
}
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); recover() })
window.addEventListener('unhandledrejection', (e) => { if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(e.reason?.message || e.reason))) recover() })
setTimeout(() => { try { sessionStorage.removeItem(RELOAD_KEY) } catch { /* жоқ */ } }, 15000)

// «Анимациясыз» режимде framer-motion анимациялары да толық өшеді
function Root() {
  const [motion, setMotion] = useState(document.documentElement.dataset.motion || 'full')
  useEffect(() => { const f = (e) => setMotion(e.detail?.motion || 'full'); addEventListener('sezim:prefs', f); return () => removeEventListener('sezim:prefs', f) }, [])
  return (
    <MotionConfig reducedMotion={motion === 'reduce' ? 'always' : 'user'}>
      <AppProvider>
        <App />
        <Suspense fallback={null}><InstallHint /></Suspense>
      </AppProvider>
    </MotionConfig>
  )
}

// Сабақтар бетіне тікелей кірсе: сынып деректерін бірден сұраймыз (күтпейміз — React қабықты қатар салады).
// Сабақтар беті салынғанда деректер дайын тұрады да, бет екінші рет «күтіп» қалмайды.
// (Бірінші салуды деректерге дейін кешіктіру тексерілді — баяу: процессор мен желі қатар жұмыс істемей қалады.)
const R0 = location.hash.replace(/^#\/?/, '').split(/[/?]/)
if (R0[0] === 'lessons') import('./lesson/catalog').then((c) => c.loadGrade(c.gradeOfId(R0[1] || '') || savedGrade())).catch(() => {})

document.getElementById('ayala-boot-css')?.remove()
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

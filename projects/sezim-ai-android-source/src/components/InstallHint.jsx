// «Басты экранға қосу» нұсқаулығы: iPhone/iPad (Safari) үшін қадамдар, Android/компьютер үшін «Орнату» батырмасы.
// Android APK ішінде және қосымша ретінде ашылғанда көрсетілмейді. Баптаулардан қайта ашуға болады (sezim:install).
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Share, PlusSquare, Check, X, Download } from 'lucide-react'
import { LogoMark } from './ui'

const KEY = 'sezim_install_hint'
export const isNative = () => !!window.Capacitor?.isNativePlatform?.()
export const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
// iPadOS 13+ өзін Mac деп көрсетеді — сенсорлы Mac = iPad
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isIPad = () => /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
let deferred = null
if (typeof window !== 'undefined') addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; dispatchEvent(new Event('sezim:installable')) })
export const canPrompt = () => !!deferred

export default function InstallHint() {
  const [open, setOpen] = useState(false)
  const openRef = useRef(false)
  useEffect(() => { openRef.current = open }, [open])
  const [, force] = useState(0)
  useEffect(() => {
    if (isNative() || isStandalone()) return
    const manual = () => setOpen(true)
    addEventListener('sezim:install', manual)
    const re = () => force(x => x + 1)
    addEventListener('sezim:installable', re)
    let last = 0
    try { last = +localStorage.getItem(KEY) || 0 } catch { /* жоқ */ }
    // Автоматты түрде — 14 күнде бір рет, бет ашылғаннан 20 секундтан кейін.
    // Сабақ жүріп жатса — бөгемейміз: оқушы сабақтан шыққанша кейінге қалдырамыз (20 с сайын тексереміз)
    let t = null
    const inLesson = () => document.documentElement.classList.contains('lesson-mode') || /^#\/lessons\/(?:g|rev-)\d+-/.test(location.hash)
    const later = () => { clearTimeout(t); t = setTimeout(() => { if (inLesson()) later(); else setOpen(true) }, 20000) }
    if (Date.now() - last > 14 * 86400000 && (isIOS() || deferred)) later()
    // Кеңес ашық тұрғанда сабаққа өтсе (мысалы, браузердің «Артқа» батырмасымен) — жасырып, сабақтан кейінге қалдырамыз
    const onHash = () => { if (openRef.current && inLesson()) { setOpen(false); later() } }
    addEventListener('hashchange', onHash)
    return () => { removeEventListener('sezim:install', manual); removeEventListener('sezim:installable', re); removeEventListener('hashchange', onHash); clearTimeout(t) }
  }, [])
  const close = () => { setOpen(false); try { localStorage.setItem(KEY, String(Date.now())) } catch { /* жоқ */ } }
  const install = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice } catch { /* жоқ */ } deferred = null; close() }
  const ios = isIOS(), ipad = isIPad()
  return (
    <AnimatePresence>{open && (
      <motion.div className="ih-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
        <style>{CSS}</style>
        <motion.div className="ih" role="dialog" aria-modal="true" aria-labelledby="ih-t" onClick={(e) => e.stopPropagation()}
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', damping: 22, stiffness: 260 }}>
          <button className="ih-x" onClick={close} aria-label="Жабу"><X size={18} /></button>
          <div className="ih-h"><LogoMark size={52} animated={false} /><div><b id="ih-t">Ayala AI-ды қосымша ретінде орнат</b><small>Басты экраннан бір басумен ашылады, толық экранда жұмыс істейді.</small></div></div>
          {ios ? (
            <ol className="ih-steps">
              <li><span>1</span><div>Safari-де {ipad ? 'жоғары оң жақтағы' : 'төмендегі'} <b className="ih-ico"><Share size={16} /> Бөлісу</b> батырмасын бас.</div></li>
              <li><span>2</span><div>Тізімнен <b className="ih-ico"><PlusSquare size={16} /> «Басты экранға қосу»</b> («На экран Домой» / «Add to Home Screen») таңда.</div></li>
              <li><span>3</span><div>Жоғары оң жақтағы <b>«Қосу»</b> батырмасын бас — дайын!</div></li>
            </ol>
          ) : deferred ? (
            <button className="ih-btn" onClick={install}><Download size={18} />Орнату</button>
          ) : (
            <ol className="ih-steps">
              <li><span>1</span><div>Браузер мәзірін (⋮ немесе ⋯) аш.</div></li>
              <li><span>2</span><div><b>«Қосымшаны орнату»</b> не <b>«Басты экранға қосу»</b> таңда.</div></li>
            </ol>
          )}
          {ios && <p className="ih-note">Chrome не басқа браузерде де «Бөлісу» мәзірі арқылы қосуға болады (iOS 16.4+).</p>}
          <button className="ih-later" onClick={close}><Check size={16} />Түсінікті</button>
        </motion.div>
      </motion.div>
    )}</AnimatePresence>
  )
}

const CSS = `
.ih-wrap { position: fixed; inset: 0; z-index: 95; background: rgba(16, 42, 58, .35); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); display: flex; align-items: flex-end; justify-content: center; padding: 12px 12px calc(env(safe-area-inset-bottom) + 12px); }
@media (min-width: 768px) { .ih-wrap { align-items: center; } }
.ih { position: relative; width: 100%; max-width: 460px; border-radius: 26px; background: #fff; padding: 20px; box-shadow: 0 30px 70px -30px rgba(10, 50, 80, .6); font-family: var(--ff-text); }
.ih-x { position: absolute; right: 8px; top: 8px; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: #F0F7FC; color: #5A7486; }
.ih-h { display: flex; gap: 12px; align-items: center; padding-right: 30px; } .ih-h b { display: block; font-size: 18px; font-weight: 900; color: #14252E; line-height: 1.2; } .ih-h small { display: block; font-size: 13.5px; color: #5A7486; margin-top: 3px; }
.ih-steps { list-style: none; padding: 0; margin: 16px 0 0; display: grid; gap: 10px; } .ih-steps li { display: flex; gap: 10px; align-items: flex-start; font-size: 15px; color: #23384A; line-height: 1.45; }
.ih-steps li > span { flex: none; width: 26px; height: 26px; border-radius: 9px; display: grid; place-items: center; background: #E0F4FF; color: #2F8FD0; font-weight: 900; font-size: 14px; }
.ih-ico { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 8px; background: #F0F7FC; color: #1E78B5; white-space: nowrap; }
.ih-note { margin-top: 10px; font-size: 12.5px; color: #7A92A3; }
.ih-btn, .ih-later { width: 100%; height: 50px; border-radius: 16px; display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 800; font-size: 16px; margin-top: 14px; }
.ih-btn { color: #fff; background: linear-gradient(180deg, #1C77C2, #1762A3); box-shadow: 0 14px 28px -14px #1C77C2; } .ih-later { color: #1B67A0; background: #F0F7FC; }
`

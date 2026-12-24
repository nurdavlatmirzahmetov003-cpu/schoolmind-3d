// Сабақтар бөлімінің ортақ бөліктері (v3, 5-кезең): қойындылар қатары және сынып таспасы
import { useEffect, useRef } from 'react'
import { uiSound, haptic } from '../lib/fx'

// Сабақтар бөлімінің қойындылары (карта, өсу, платформалар, жиі сұрақтар) — барлық хаб беттерінде бірдей
export function LessonTabs({ cur }) {
  const T = [['map', '#/lessons', '🗺️', 'Карта', 'Карта'], ['growth', '#/lessons/growth', '📈', 'Өсуім', 'Өсуім'], ['platforms', '#/platforms', '🧪', 'Платформалар', 'Платформа'], ['faq', '#/lessons/faq', '❓', 'Сұрақтар', 'Сұрақ']]
  return <nav className="lt-tabs" aria-label="Сабақтар бөлімі">
    <style>{TABS_CSS}</style>
    {T.map(([id, href, e, t, sh]) => <a key={id} href={href} className={cur === id ? 'on' : ''} aria-current={cur === id ? 'page' : undefined} aria-label={t} onClick={() => uiSound('tap')}><span aria-hidden="true">{e}</span><i className="lt-l">{t}</i><i className="lt-s" aria-hidden="true">{sh}</i></a>)}
  </nav>
}

// Сынып таспасы: 11 батырма бір жолда, тар экранда көлденең айналады
export function GradeStrip({ grade, onPick, busy }) {
  // Таңдалған сыныпты таспаның ортасына — тек таспаның өзін көлденең айналдырамыз, бет сурет салынып болған соң, сынып ауысқанда бір рет.
  // (Бұрын әр рендерде scrollIntoView бүкіл беттің орналасуын қайта есептейтін — әлсіз телефонда ~0,4 с, бетті де жылжытатын)
  const box = useRef(null)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const s = box.current, b = s?.querySelector('[aria-checked="true"]')
      if (s && b && s.scrollWidth > s.clientWidth) s.scrollLeft += b.getBoundingClientRect().left - s.getBoundingClientRect().left - (s.clientWidth - b.offsetWidth) / 2
    })
    return () => cancelAnimationFrame(id)
  }, [grade])
  return <div ref={box} className="lt-grades" role="radiogroup" aria-label="Сынып">
    {Array.from({ length: 11 }, (_, i) => i + 1).map(n => <button key={n} type="button" role="radio" aria-checked={n === grade} className={n === grade ? 'on' : n === busy ? 'busy' : ''} aria-busy={n === busy || undefined}
      onClick={() => { uiSound('tap'); haptic(6); onPick(n) }}>{n}<small>-сынып</small></button>)}
  </div>
}

const TABS_CSS = `
.lt-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 16px; background: rgba(255,255,255,.7); border: 1px solid #E3ECF7; overflow-x: auto; scrollbar-width: none; }
.lt-tabs::-webkit-scrollbar { display: none; }
.lt-tabs a { flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 12px; border-radius: 12px; font-weight: 800; font-size: 14px; color: #3C5670; text-decoration: none; white-space: nowrap; }
.lt-tabs a.on { background: #fff; color: #17324D; box-shadow: 0 2px 8px -4px rgba(30,60,90,.4); }
.lt-tabs a:hover:not(.on) { background: rgba(255,255,255,.7); }
.lt-grades button.busy { animation: lt-busy 0.9s ease-in-out infinite; }
@keyframes lt-busy { 50% { opacity: .55; } }
@media (prefers-reduced-motion: reduce) { .lt-grades button.busy { animation: none; opacity: .7; } }
.lt-grades { display: flex; gap: 6px; overflow-x: auto; scroll-snap-type: x proximity; padding: 2px 2px 6px; scrollbar-width: thin; }
.lt-grades button { flex: none; scroll-snap-align: center; min-width: 52px; height: 44px; padding: 0 10px; border-radius: 14px; background: rgba(255,255,255,.9); border: 1.5px solid #E3ECF7; font-weight: 800; font-size: 16px; color: #3B5566; }
.lt-grades button small { font-size: 11px; font-weight: 700; margin-left: 1px; opacity: .75; }
.lt-grades button.on { background: #1F74C4; border-color: #1F74C4; color: #fff; box-shadow: 0 8px 18px -10px #1F74C4; }
.lt-grades button.on small { opacity: 1; }
.lt-tabs a i { font-style: normal; } .lt-tabs a .lt-s { display: none; }
@media (max-width: 560px) { .lt-tabs a { padding: 0 8px; font-size: 13.5px; } .lt-tabs a span { display: none; } }
@media (max-width: 420px) { .lt-tabs a .lt-l { display: none; } .lt-tabs a .lt-s { display: inline; } }
`

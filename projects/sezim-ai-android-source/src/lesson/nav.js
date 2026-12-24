// Ayala v3 (2-кезең): сабақтың БІР навигация жолағы.
// Қадам ішіндегі беттер (слайд беттері, кіріспе, квиз, рефлексия) өз күйін осы контекст арқылы
// төменгі жолаққа береді: { back, next, label, disabled, hint, total, cur }. Жолақты тек LessonPlayer салады.
import { createContext, useContext, useEffect, useRef } from 'react'

export const NavCtx = createContext(null)

// spec: null — қадамның өз «Әрі қарай» батырмасы; әйтпесе ішкі бет навигациясы.
// deps өзгергенде ғана жаңартылады; функциялар ref арқылы әрдайым соңғы нұсқасын шақырады.
export function useSubNav(spec, deps) {
  const ctx = useContext(NavCtx)
  const ref = useRef(spec)
  ref.current = spec
  useEffect(() => {
    if (!ctx) return
    const s = ref.current
    ctx.setSub(s ? {
      ...s,
      back: s.back ? () => ref.current?.back?.() : null,
      next: s.next ? () => ref.current?.next?.() : null,
    } : null)
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => ctx?.setSub(null), []) // eslint-disable-line react-hooks/exhaustive-deps
}

// Қайта келгенде: қадамның ішкі беті / квиз күйі (бір рет оқылады).
// «end» — артқа қайтқанда алдыңғы қадамның соңғы бетінен бастау.
export function useEntry(key) {
  const ctx = useContext(NavCtx)
  const v = useRef(undefined)
  if (v.current === undefined) v.current = ctx?.takeEntry?.(key) ?? null
  return v.current
}

// Ішкі күйді (бет нөмірі, квиз) сақтау үшін хабарлау
export function useReport() {
  const ctx = useContext(NavCtx)
  return ctx?.report || (() => {})
}

// Сабақ күйін құрылғыда сақтау: сабақтан шығып, қайта кірсе — сол қадам, сол бет
const RKEY = 'ayala_lesson_resume_v3'
export function loadResume(id) {
  try {
    const all = JSON.parse(localStorage.getItem(RKEY) || '{}'), r = all[id]
    if (r && Date.now() - r.t < 14 * 86400000) return r
  } catch { /* жоқ */ }
  return null
}
export function saveResumeState(id, o) {
  try {
    const all = JSON.parse(localStorage.getItem(RKEY) || '{}')
    all[id] = { ...o, t: Date.now() }
    // Ең көбі 20 сабақ сақталады
    const keep = Object.entries(all).sort((a, b) => b[1].t - a[1].t).slice(0, 20)
    localStorage.setItem(RKEY, JSON.stringify(Object.fromEntries(keep)))
  } catch { /* толы */ }
}
export function clearResume(id) {
  try { const all = JSON.parse(localStorage.getItem(RKEY) || '{}'); delete all[id]; localStorage.setItem(RKEY, JSON.stringify(all)) } catch { /* жоқ */ }
}

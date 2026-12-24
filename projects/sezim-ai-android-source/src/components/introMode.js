// 2-кезең · Кіру фильмінің ережелері (3D кітапханасын жүктемей лезде шешім қабылдайды)
export const SEEN = 'ayala_intro_v2'
export const SESSION = 'ayala_intro_s'

export const store = (k, v, s = localStorage) => {
  try {
    if (v === undefined) return s.getItem(k)
    s.setItem(k, v)
  } catch {
    return null
  }
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false
  if (document.documentElement.dataset.motion === 'reduce') return true
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function isSlowOrLite() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.lite === '1') return true
  const c = typeof navigator !== 'undefined' ? navigator.connection : null
  if (c && (c.saveData || /(^|-)2g|slow-2g/.test(c.effectiveType || ''))) return true
  return false
}

// Қай маршруттар ашылу фильмін күтпей бірден ашылуы тиіс (QR, тікелей сабақ, тікелей сессия, әкімші, жергілікті баптау)
const BYPASS_ROUTE = /^(lessons|admin|settings\/data|learn\/class|teacher|parent)/i

/**
 * Қайтаратын мәндер:
 * - 'full'   : алғашқы іске қосу (6.0 с біртұтас 3D қысқа фильм)
 * - 'static' : алғашқы іске қосу, бірақ қозғалысты шектеу / әлсіз желі / жеңіл режим
 * - 'short'  : қайта іске қосу (0.85 с ықшам логотип)
 * - null     : тікелей сілтеме / QR / админ / осы сессияда көрсетілген
 */
export function introMode() {
  if (typeof window === 'undefined') return null
  const h = location.hash || ''
  const s = location.search || ''
  if (/join=|class=|nointro|admin/i.test(h) || /join=|class=|nointro/i.test(s)) return null
  const clean = h.replace(/^#\/?/, '').split('?')[0]
  if (clean && BYPASS_ROUTE.test(clean)) return null
  if (store(SESSION, undefined, sessionStorage)) return null

  const reduce = prefersReducedMotion()
  const lite = isSlowOrLite()
  const seen = !!store(SEEN)

  if (!seen) return (reduce || lite) ? 'static' : 'full'
  if (clean && clean !== 'home' && clean !== 'landing') return null
  return reduce ? null : 'short'
}

// Кіру фильмін көрсету керек пе (IntroFilm-нен бөлек: App бұл шешімді 3D кітапханасын жүктемей қабылдайды)
export const SEEN = 'ayala_intro_v1', SESSION = 'ayala_intro_s'
export const store = (k, v, s = localStorage) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v) } catch { return null } }

// 'full' | 'short' | 'choose' (reduced motion) | null
export function introMode() {
  if (typeof window === 'undefined') return null
  const h = location.hash
  if (/join=|admin|nointro/.test(h) || /nointro/.test(location.search)) return null
  if (store(SESSION, undefined, sessionStorage)) return null
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!store(SEEN)) return reduce ? 'choose' : 'full'
  // Сабаққа/бөлімге тікелей сілтемемен келсе — қысқа логотипсіз бірден сол бетке (күттірмейміз)
  const r = h.replace(/^#\/?/, '').split(/[/?]/)[0]
  if (r && r !== 'home') return null
  return reduce ? null : 'short'
}

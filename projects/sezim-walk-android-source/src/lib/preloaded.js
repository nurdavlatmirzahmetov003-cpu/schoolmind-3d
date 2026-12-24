// Сақталған күйдегі сынып — бірінші кірудегі алдын ала жүктеу үшін (index.html-дегі скрипттегідей ереже:
// inf.grade, әйтпесе жасқа қарай: бала 3, жасөспірім 8, ересек 10)
export function savedGrade() {
  try {
    const s = JSON.parse(localStorage.getItem('sezim_ai_v1') || '{}')
    return s.inf?.grade || { kid: 3, teen: 8, adult: 10 }[s.profile?.age] || 8
  } catch { return 8 }
}

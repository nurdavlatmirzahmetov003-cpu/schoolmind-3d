// Беттің макет аудиті (v3, 0-кезең) — браузердің ішінде: const { auditPage } = await import('/tools/audit-page.js'); auditPage({ budget })
// Тексереді: көлденең жылжу; интерактивті элементтің бетін басқа элемент жауып тұр ма (ортаңғы нүкте тесті);
// 44 px-тен кіші басу аймақтары; екі жолға сынған батырма жазулары; сабақта мазмұнның экран басынан қашықтығы; экрандағы сөз саны.
const INTER = 'button, a[href], input:not([type=hidden]), textarea, select, [role=button], [role=tab], summary'
const desc = (el) => {
  if (!el) return 'null'
  const cls = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
  const t = (el.innerText || el.getAttribute?.('aria-label') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 28)
  return `${el.tagName.toLowerCase()}${cls}${t ? ` «${t}»` : ''}`
}
const visible = (el) => {
  const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false
  const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05
}
// Батырма жазуы бірнеше жолға сынды ма (мәтін түйіндерінің жолдары бойынша)
function wrappedLines(el) {
  // Тек мәтін түйіндерінің жолдары (иконкалар санға кірмейді)
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), tops = []
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.textContent.trim()) continue
    const r = document.createRange(); r.selectNodeContents(n)
    for (const x of r.getClientRects()) if (x.width > 2) tops.push(Math.round(x.top + x.height / 2))
  }
  const uniq = []; for (const t of tops) if (!uniq.some(u => Math.abs(u - t) < 6)) uniq.push(t)
  return uniq.length
}

export function auditPage({ budget = 90 } = {}) {
  const W = innerWidth, H = innerHeight
  const out = { w: W, h: H, overflowX: document.documentElement.scrollWidth - W, overlaps: [], smallTaps: [], wrapped: [], contentTop: null, words: null }
  const y0 = scrollY
  const fixedAncestor = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return e } return null }
  for (const el of document.querySelectorAll(INTER)) {
    if (!visible(el) || el.closest('[aria-hidden=true]')) continue
    // Жабық <details> ішіндегі (summary-ден басқа) элементтер экранда көрінбейді — тексермейміз
    const det = el.closest('details'); if (det && !det.open && !el.closest('summary')) continue
    const key = desc(el)
    // Қабаттасу: элементті экран ортасына айналдырып, ортаңғы нүктеде өзі тұр ма — тексереміз (бекітілген элементтер үшін айналдырмаймыз)
    if (!fixedAncestor(el)) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }) // html-де smooth — бірден айналдырамыз
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    if (cx >= 0 && cy >= 0 && cx <= W && cy <= H) {
      const hit = document.elementFromPoint(cx, cy)
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el) && !(el.htmlFor && hit.id === el.htmlFor)) out.overlaps.push({ el: key, by: desc(hit) })
    }
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline'
    // 0,5 px рұқсат — анимация кезіндегі бөлшек пиксель (43,99) қате болып саналмасын
    if (!inline && (r.width < 43.5 || r.height < 43.5)) out.smallTaps.push({ el: key, w: Math.round(r.width), h: Math.round(r.height) })
    // Сынған жазу: тек әрекет батырмалары (жауап нұсқалары, плиткалар, бағанды батырмалар емес)
    const cs = getComputedStyle(el)
    const action = /(^|\s)(ui-btn|ui-chip|lc-btn|ask-open|lc-chip|btn)(\s|$)/.test(el.className || '') || el.getAttribute('role') === 'tab'
    if (action && cs.flexDirection !== 'column' && (el.innerText || '').trim().length > 0 && el.innerText.trim().length < 40) {
      const n = wrappedLines(el)
      if (n > 1) out.wrapped.push({ el: key, lines: n })
    }
  }
  window.scrollTo({ top: y0, behavior: 'instant' })
  // Сабақ ойнатқышы: мазмұн экранның басынан қанша төмен басталады; экрандағы сөз саны
  window.scrollTo({ top: 0, behavior: 'instant' })
  const card = document.querySelector('.lp-card')
  if (card) {
    out.contentTop = Math.round(card.getBoundingClientRect().top)
    const txt = card.innerText.replace(/[^\p{L}\p{N}\s]/gu, ' ')
    out.words = txt.split(/\s+/).filter(x => x.length > 1).length
    out.overBudget = out.words > budget
  }
  window.scrollTo({ top: y0, behavior: 'instant' })
  return out
}

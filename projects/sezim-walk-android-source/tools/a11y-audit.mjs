// Қолжетімділік тексеруі (v3, 7-кезең) — Lighthouse-сыз, өз ережелерімізбен:
//  1) атаулар: батырма/сілтеме/өрістің экран оқушысына арналған аты бар ма; суреттің alt-ы бар ма
//  2) контраст (WCAG AA): қалыпты мәтін ≥ 4.5:1, үлкен мәтін (≥ 24px немесе ≥ 18.66px қалың) ≥ 3:1
//  3) фокус: Tab басқанда фокус жасырын элементке кетпей ме, фокус белгісі (outline/көлеңке) көріне ме
//   node tools/a11y-audit.mjs                 (dev-сервер 5174; --vp=412 — ені; --pages=lessons,home)
import { writeFileSync } from 'node:fs'
import { openBrowser, sleep } from './lib/cdp.mjs'

const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1] || d
const VP = +arg('vp', 412)
const ALL = {
  lessons: { hash: 'lessons', ready: '.ls-next, .ls-q' },
  lesson: { hash: 'lessons/g8-bases', ready: '.lp-primary' },
  code: { hash: 'lessons/g7-bits', ready: '.lp-primary', code: true },
  growth: { hash: 'lessons/growth', ready: '.lt-tabs' },
  faq: { hash: 'lessons/faq', ready: '.fq-search' },
  platforms: { hash: 'platforms', ready: 'main a, main button' },
  home: { hash: 'home', ready: 'main h1, main h2' },
}
const pages = arg('pages', Object.keys(ALL).join(',')).split(',')

// Беттің ішінде орындалатын тексеру
const AUDIT = `(() => {
  const vis = (el) => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const hiddenUp = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.getAttribute('aria-hidden') === 'true' || e.inert) return true; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return true } return false }
  const path = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 4; e = e.parentElement) p.unshift(e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '')); return p.join(' > ') }
  const nameOf = (el) => {
    const l = el.getAttribute('aria-label'); if (l && l.trim()) return l.trim()
    const lb = el.getAttribute('aria-labelledby'); if (lb) { const t = lb.split(/\\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ').trim(); if (t) return t }
    if (el.labels && el.labels.length) { const t = [...el.labels].map(x => x.textContent).join(' ').trim(); if (t) return t }
    const t = (el.innerText || el.textContent || '').trim(); if (t) return t
    const img = el.querySelector('img[alt]:not([alt=""]), svg[aria-label], [role=img][aria-label]'); if (img) return img.getAttribute('alt') || img.getAttribute('aria-label')
    if (el.title && el.title.trim()) return el.title.trim()
    if (el.placeholder && el.placeholder.trim()) return el.placeholder.trim()
    return ''
  }
  const out = { noName: [], noAlt: [], lowContrast: [], unknownBg: 0, checkedText: 0, lang: document.documentElement.lang }
  // 1) Атаулар
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=link], [contenteditable=true], [role=textbox]')) {
    if (!vis(el) || hiddenUp(el)) continue
    if (!nameOf(el)) out.noName.push(path(el) + ' | ' + el.outerHTML.slice(0, 120))
  }
  for (const im of document.querySelectorAll('img')) { if (vis(im) && !hiddenUp(im) && !im.hasAttribute('alt')) out.noAlt.push(path(im) + ' | ' + (im.getAttribute('src') || '').slice(0, 60)) }
  // 2) Контраст: мәтіні бар әр элемент (тікелей мәтін түйіні) — түсі мен нақты фоны
  const rgba = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 } }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 })
  const bgOf = (el) => {
    const layers = []
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (s.backgroundImage && s.backgroundImage !== 'none') {
        // Градиент: түс тоқтамдарының әрқайсысын фон деп аламыз (ең нашар контраст есептеледі). Сурет — белгісіз
        if (!/gradient/.test(s.backgroundImage)) return null
        const stops = (s.backgroundImage.match(/rgba?\\([^)]+\\)/g) || []).map(rgba).filter(Boolean)
        if (!stops.length) return null
        // Астында — градиент тоқтамы (ақ үстінде), үстінде — элемент пен градиент арасындағы фондар
        return stops.map(c => { let x = mix(c, { r: 255, g: 255, b: 255, a: 1 }); for (let i = layers.length - 1; i >= 0; i--) x = mix(layers[i], x); return x })
      }
      const c = rgba(s.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break }
      if (+s.opacity < 1 && e !== el) {} // мөлдірлікті ескермейміз (сирек)
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 }
    for (let i = layers.length - 1; i >= 0; i--) bg = mix(layers[i], bg)
    return bg
  }
  const seen = new Set()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.nodeValue.trim().length > 1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT })
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el)
    if (!vis(el) || hiddenUp(el) || el.closest('svg, canvas, [role=img]')) continue
    const s = getComputedStyle(el), fg = rgba(s.color); if (!fg) continue
    const bgs = bgOf(el); if (!bgs) { out.unknownBg++; continue }
    // Бірнеше фон (градиент) болса — ең нашар контраст
    const ratio = Math.min(...[].concat(bgs).map(bg => { const f = fg.a < 1 ? mix(fg, bg) : fg; const L1 = lum(f), L2 = lum(bg); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) }))
    const px = parseFloat(s.fontSize), bold = +s.fontWeight >= 700, large = px >= 24 || (px >= 18.66 && bold)
    const need = large ? 3 : 4.5
    out.checkedText++
    if (ratio < need) out.lowContrast.push({ ratio: +ratio.toFixed(2), need, px, text: n.nodeValue.trim().slice(0, 40), fg: s.color, at: path(el) })
  }
  return JSON.stringify(out)
})()`

// Tab тізбегі: 40 қадам, әр қадамда фокус қайда, көрінеді ме, белгісі бар ма
const FOCUS_STEP = `(() => {
  const el = document.activeElement
  if (!el || el === document.body) return JSON.stringify({ none: true })
  const s = getComputedStyle(el), r = el.getBoundingClientRect()
  let hidden = false; for (let e = el; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (e.getAttribute('aria-hidden') === 'true' || c.visibility === 'hidden' || c.display === 'none') hidden = true }
  const has = (e) => { const c = getComputedStyle(e); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || (c.boxShadow && c.boxShadow !== 'none') }
  const ring = has(el) || (el.parentElement && has(el.parentElement)) || (el.parentElement?.parentElement && has(el.parentElement.parentElement))
  return JSON.stringify({ tag: el.tagName.toLowerCase(), name: (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 30), hidden, zero: r.width < 2 || r.height < 2, ring, cls: String(el.className || '').slice(0, 40) })
})()`

const b = await openBrowser()
const report = {}
let a11yCode = null
try {
  await b.viewport(VP, 900); await b.demo()
  for (const key of pages) {
    const p = ALL[key]; if (!p) continue
    // Ескі бетті белгілеп, ол кеткенше күтеміз (бет ауысу анимациясы кезінде ескі бетті тексеріп қоймау үшін)
    await b.eval(`document.querySelectorAll('main > *, main [class]').forEach(e => e.setAttribute('data-a11y-old', '')); location.hash = '/${p.hash}'; 1`)
    for (let k = 0; k < 30; k++) { await sleep(200); if (!(await b.eval(`!!document.querySelector('main [data-a11y-old] h1, main [data-a11y-old] h2')`))) break }
    for (let k = 0; k < 40; k++) { await sleep(300); if (await b.eval(`!!document.querySelector(${JSON.stringify(p.ready)})`)) break }
    await sleep(1200)
    if (p.code) { // Python қадамына тікелей: сабақты «жалғастыру» күйімен (si = қадам нөмірі) қайта ашып, редактор шыққанша іздейміз
      const id = p.hash.split('/').pop()
      for (let si = 1; si < 16 && !(await b.eval(`!!document.querySelector('.cm-editor')`)); si++) {
        await b.eval(`localStorage.setItem('ayala_lesson_resume_v3', JSON.stringify({ '${id}': { si: ${si}, t: Date.now() } })); location.reload(); 1`)
        for (let k = 0; k < 30; k++) { await sleep(300); try { if (await b.eval(`!!document.querySelector('.lp-primary')`)) break } catch { /* жүктелуде */ } }
        for (let k = 0; k < 10 && !(await b.eval(`!!document.querySelector('.cm-editor')`)); k++) await sleep(300)
      }
      a11yCode = await b.eval(`!!document.querySelector('.cm-editor')`)
    }
    const a = JSON.parse(await b.eval(AUDIT, 20000))
    // Фокус: беттің басынан Tab
    // blur() Chrome-да «бастау нүктесін» өшірмейді — беттің ең басына уақытша «старт» элементін қойып, содан бастаймыз
    await b.eval(`(() => { window.scrollTo(0, 0); const s = document.createElement('a'); s.id = '__a11y_start'; s.href = '#'; s.textContent = 'старт'; s.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01'; document.body.prepend(s); s.focus(); return 1 })()`)
    const steps = []
    // Бір айналым: фокус беттен шыққанда (∅) немесе стартқа оралғанда тоқтаймыз
    for (let k = 0; k < 60; k++) {
      await b.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await b.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(60)
      const st = JSON.parse(await b.eval(FOCUS_STEP))
      if (st.none || st.name === 'старт') break
      steps.push(st)
    }
    await b.eval(`document.getElementById('__a11y_start')?.remove(); 1`)
    a.focusHidden = steps.filter(x => x.hidden || x.zero).map(x => `${x.tag}.${x.cls} «${x.name}»`)
    a.focusNoRing = steps.filter(x => !x.none && !x.hidden && !x.ring).map(x => `${x.tag}.${x.cls} «${x.name}»`)
    a.focusOrder = steps.slice(0, 24).map(x => x.none ? '∅' : (x.name || x.tag)).join(' → ')
    if (p.code) a.editorReached = a11yCode
    report[key] = a
    console.log(`${key.padEnd(10)} атаусыз: ${a.noName.length}  alt-сыз: ${a.noAlt.length}  контраст<AA: ${a.lowContrast.length}/${a.checkedText} (фоны белгісіз ${a.unknownBg})  фокус жасырын: ${a.focusHidden.length}${p.code ? '  редактор: ' + (a11yCode ? 'иә' : 'ЖОҚ') : ''}  белгісіз фокус: ${new Set(a.focusNoRing).size}`)
  }
} finally { await b.close() }
writeFileSync('tools/out/a11y-' + VP + '.json', JSON.stringify(report, null, 1))
console.log('Толық есеп: tools/out/a11y-' + VP + '.json')
process.exit(0)

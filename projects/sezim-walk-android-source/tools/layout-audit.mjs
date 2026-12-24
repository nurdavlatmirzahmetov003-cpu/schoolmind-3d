// Макет аудиті (v3, 0-кезең): 6 экран өлшемі × негізгі беттер мен сабақтың әр қадамы.
//   node tools/layout-audit.mjs                 — жылдам: 6 өлшем × беттер + 1 сабақтың әр экран түрі
//   node tools/layout-audit.mjs --full          — толық: 360 px-те 4 сабақтың әр экраны
//   node tools/layout-audit.mjs --vp=360,1440    — тек осы өлшемдер
//   node tools/layout-audit.mjs --pages          — тек беттер (сабақсыз)
//   node tools/layout-audit.mjs --out=tools/out/ui-audit
// Нәтиже: <out>/report.json, <out>/report.md, <out>/<vp>/NN-экран.jpg. Vite dev-сервері керек (VPORT, әдепкі 5174).
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { openBrowser, VIEWPORTS, sleep } from './lib/cdp.mjs'

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true] }))
const OUT = opt.out || 'tools/out/ui-audit'
const VPS = opt.vp ? VIEWPORTS.filter(v => String(opt.vp).split(',').includes(v.id)) : VIEWPORTS
const PAGES = ['home', 'lessons', 'lessons/growth', 'lessons/faq', 'platforms', 'calm/meditate']
// Әр өлшемде — 8-сынып сабағы (слайд, бос орын, Python, платформа, квиз, рефлексия); 360 px-те — кішілер мен басқа блоктар
const LESSONS = (vp) => vp.id === '360' ? ['g8-bases', 'g3-loops', 'g2-files', 'g9-networks'] : ['g8-bases']
const budgetFor = (g) => g <= 4 ? 40 : g <= 9 ? 70 : 90

const t0 = Date.now()
mkdirSync(OUT, { recursive: true })
const rows = [], errors = []
// Әдепкі (жылдам): әр өлшемде 1 сабақ, әр экран түрінен бір скриншот; --full: 360 px-те 4 сабақ және әр экран
// --pages — тек беттер (сабақ экрандарынсыз)
const LESSONS_FOR = (vp) => opt.pages ? [] : opt.full ? LESSONS(vp) : ['g9-networks', 'g8-for']

async function runVp(vp) {
  const b = await openBrowser()
  const auditHere = async (n, name, extra = {}) => {
    const a = await b.eval(`(async () => { const { auditPage } = await import('/tools/audit-page.js'); return auditPage({ budget: ${extra.budget || 90} }) })()`)
    const file = `${String(n).padStart(2, '0')}-${name.replace(/[^\p{L}\p{N}-]+/gu, '_').slice(0, 40)}.jpg`
    await b.eval('window.scrollTo(0, 0); 1'); await sleep(100)
    await b.shot(join(OUT, vp.id, file))
    rows.push({ vp: vp.id, n, screen: name, file: `${vp.id}/${file}`, ...extra, ...a })
  }
  try {
    mkdirSync(join(OUT, vp.id), { recursive: true })
    await b.viewport(vp.w, vp.h)
    await b.demo()
    let n = 0
    for (const p of PAGES) { await b.go(p, 2000); await auditHere(++n, 'page ' + p) }
    for (const id of LESSONS_FOR(vp)) {
      await b.go('lessons/' + id, 2200)
      const grade = await b.eval(`(async () => { const { lessonById, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades(); return lessonById('${id}')?.grade || 8 })()`)
      await b.eval(`(async () => { const { createWalker } = await import('/tools/walker.js'); window.__W = await createWalker({ mode: 'right', pace: 220 }); return 1 })()`)
      let d = await b.eval('window.__W.describe()')
      const seen = new Set()
      for (let i = 0; i < 80; i++) {
        if (opt.full || !seen.has(d.phase)) { seen.add(d.phase); await auditHere(++n, `${id} ${d.screen}`, { lesson: id, grade, budget: budgetFor(grade) }) }
        const r = await b.eval('window.__W.step()', 180000)
        if (r.stuck) { rows.push({ vp: vp.id, screen: `${id} STUCK at ${d.screen}`, stuck: true }); break }
        d = r
        if (r.done) { await auditHere(++n, `${id} ${r.screen}`, { lesson: id, grade, budget: budgetFor(grade) }); break }
      }
    }
  } catch (e) {
    // Бір өлшем құласа — есепке жазамыз, қалғандары жалғаса береді
    rows.push({ vp: vp.id, screen: 'ERROR ' + String(e.message).slice(0, 160), failed: true, stuck: true })
  } finally {
    errors.push(...b.errors.filter(x => !/favicon|ERR_|net::|Failed to load resource/.test(x)))
    await b.close()
    console.log(`${vp.id}: ${rows.filter(r => r.vp === vp.id).length} экран · ${Math.round((Date.now() - t0) / 1000)} с`)
  }
}
// Бір мезгілде 3 браузер
const queue = [...VPS]
await Promise.all(Array.from({ length: Math.min(+(opt.par || 2), queue.length) }, async () => { while (queue.length) await runVp(queue.shift()) }))
// Әр жолда тізімдер болуы керек (құлаған/кептелген жолдарда жоқ)
for (const r of rows) { r.overlaps ||= []; r.smallTaps ||= []; r.wrapped ||= [] }
rows.sort((a, b) => VPS.findIndex(v => v.id === a.vp) - VPS.findIndex(v => v.id === b.vp) || (a.n || 999) - (b.n || 999))

// ---------- Есеп ----------
const sum = (vp) => {
  const R = rows.filter(r => r.vp === vp.id && !r.stuck)
  const lesson = R.filter(r => r.contentTop != null)
  return {
    screens: R.length,
    overflow: R.filter(r => r.overflowX > 0).length,
    overlaps: R.reduce((a, r) => a + r.overlaps.length, 0),
    smallTaps: new Set(R.flatMap(r => r.smallTaps.map(s => s.el))).size,
    wrapped: new Set(R.flatMap(r => r.wrapped.map(s => s.el))).size,
    maxTop: lesson.length ? Math.max(...lesson.map(r => r.contentTop)) : null,
    overBudget: R.filter(r => r.overBudget).length,
    stuck: rows.filter(r => r.vp === vp.id && r.stuck).length,
  }
}
const md = [`# Ayala v3 — макет аудиті`, '', `Уақыты: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ұзақтығы ${Math.round((Date.now() - t0) / 1000)} с · консоль қателері: ${errors.length}`, '',
  '| Өлшем | Экран | Көлденең жылжу | Қабаттасу | < 44 px батырма | Сынған жазу | Мазмұн басталуы (max, px) | Сөз лимитінен асқан | Кептелу |',
  '|---|---|---|---|---|---|---|---|---|',
  ...VPS.map(vp => { const s = sum(vp); return `| ${vp.id} | ${s.screens} | ${s.overflow} | ${s.overlaps} | ${s.smallTaps} | ${s.wrapped} | ${s.maxTop ?? '—'} | ${s.overBudget} | ${s.stuck} |` }), '']
for (const vp of VPS) {
  md.push(`## ${vp.id} × ${vp.h} (${vp.name})`, '')
  for (const r of rows.filter(x => x.vp === vp.id)) {
    if (r.stuck) { md.push(`- ❌ **${r.screen}**`); continue }
    const issues = []
    if (r.overflowX > 0) issues.push(`көлденең жылжу +${r.overflowX}px`)
    if (r.overlaps.length) issues.push('қабаттасу: ' + r.overlaps.slice(0, 4).map(o => `${o.el} ← ${o.by}`).join('; ') + (r.overlaps.length > 4 ? ` (+${r.overlaps.length - 4})` : ''))
    if (r.wrapped.length) issues.push('сынған жазу: ' + r.wrapped.slice(0, 4).map(o => o.el).join('; '))
    if (r.smallTaps.length) issues.push(`< 44 px: ${r.smallTaps.length}`)
    if (r.contentTop != null) issues.push(`мазмұн ${r.contentTop}px`)
    if (r.words != null) issues.push(`${r.words} сөз${r.overBudget ? ` ⚠️ (лимит ${r.budget})` : ''}`)
    md.push(`- [${r.screen}](${r.file})${issues.length ? ' — ' + issues.join(' · ') : ' — ✓'}`)
  }
  md.push('')
}
if (errors.length) md.push('## Консоль қателері', '', ...[...new Set(errors)].slice(0, 30).map(e => '- `' + e.replace(/`/g, "'") + '`'), '')
writeFileSync(join(OUT, 'report.json'), JSON.stringify({ rows, errors }, null, 1))
writeFileSync(join(OUT, 'report.md'), md.join('\n'))
console.log(md.slice(0, 6 + VPS.length + 1).join('\n'))
console.log(`\nЕсеп: ${join(OUT, 'report.md')}`)

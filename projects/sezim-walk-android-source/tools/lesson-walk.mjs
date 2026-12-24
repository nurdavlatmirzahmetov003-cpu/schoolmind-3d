// Сабақтарды басынан соңына дейін автоматты өту (v3, 0-кезең).
//   node tools/lesson-walk.mjs g8-bases g3-loops          — дұрыс жол, 360 px
//   node tools/lesson-walk.mjs --mode=wrong --w=1366 g8-for
//   node tools/lesson-walk.mjs --grade=8                  — 8-сыныптың барлық сабағы (--grade=1-11 — бірнеше сынып)
//   --mode=right|wrong|rush|tired  --audit (әр экранда макет)  --json=файл  --resume (json-да барларын өткізіп жібереді)
// Нәтиже: әр сабақ — өтті/кептелді, қадамдар, консоль қателері. Vite dev-сервері керек (VPORT, әдепкі 5174).
import { openBrowser, sleep } from './lib/cdp.mjs'

const args = process.argv.slice(2)
const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true] }))
let ids = args.filter(a => !a.startsWith('--'))
const W = +(opt.w || 360), H = +(opt.h || (W < 768 ? 780 : 900)), mode = opt.mode || 'right'

const b = await openBrowser()
await b.viewport(W, H)
await b.demo()
if (opt.grade) {
  await b.go('lessons')
  const [g1, g2] = String(opt.grade).split('-').map(Number)
  ids = await b.eval(`(async () => { const { weeksOf, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades(); const out = []; for (let g = ${g1}; g <= ${g2 || g1}; g++) for (const w of weeksOf(g)) if (w.lesson && !out.includes(w.lesson.id)) out.push(w.lesson.id); return out })()`)
}
const { existsSync, readFileSync, writeFileSync } = await import('node:fs')
const results = opt.resume && opt.json && existsSync(opt.json) ? JSON.parse(readFileSync(opt.json, 'utf8')) : []
const doneIds = new Set(results.map(r => r.id))
const save = () => { if (opt.json) writeFileSync(opt.json, JSON.stringify(results, null, 1)) }
for (const id of ids) {
  if (doneIds.has(id)) continue
  const e0 = b.errors.length
  await b.go('lessons/' + id, 2400)
  let r
  try { r = await b.eval(`(async () => { const { walkAll } = await import('/tools/walker.js?v=${Date.now()}'); return walkAll({ mode: '${mode}', audit: ${!!opt.audit} }) })()`, 240000) }
  catch (e) { r = { ok: false, screens: [], log: [String(e.message).slice(0, 200)] } }
  const errs = b.errors.slice(e0).filter(x => !/favicon|ERR_|net::|Failed to load resource/.test(x))
  results.push({ id, ...r, errors: errs }); save()
  const iss = r.issues || []
  console.log(`${r.ok && !errs.length && !iss.length ? '✓' : '✗'} ${id} · ${r.screens.length} экран${r.log.length ? ' · ' + r.log.join(' | ') : ''}${errs.length ? ' · КОНСОЛЬ: ' + errs.join(' | ') : ''}${iss.length ? ' · МАКЕТ: ' + iss.join(' | ') : ''}`)
  await sleep(200)
}
await b.close()
const bad = results.filter(r => !r.ok || r.errors.length || (r.issues || []).length)
console.log(`\nБарлығы: ${results.length}, өтті: ${results.length - bad.length}, мәселе: ${bad.length} (кептелген ${results.filter(r => !r.ok).length}, консоль ${results.filter(r => r.errors.length).length}, макет ${results.filter(r => (r.issues || []).length).length}; режим: ${mode}, ${W}×${H})`)
save()
process.exit(bad.length ? 1 : 0)

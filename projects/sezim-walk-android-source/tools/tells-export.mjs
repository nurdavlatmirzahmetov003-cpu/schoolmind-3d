// «Ұзындығымен сыбырлайтын» сұрақтардың толық тізімі (6-кезең): node tools/tells-export.mjs → tools/out/tells-full.json
import { writeFileSync } from 'node:fs'
import { openBrowser } from './lib/cdp.mjs'
const b = await openBrowser()
try {
  await b.viewport(1366, 900)
  await b.demo()
  const r = await b.eval(`(async () => {
    const { tells } = await import('/tools/content-check.js')
    const { weeksOf, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
    const out = [], seen = new Set()
    for (let g = 1; g <= 11; g++) {
      const ids = new Set()
      for (const w of weeksOf(g)) {
        const l = w.lesson; if (!l || !l.blocks || ids.has(l.id)) continue; ids.add(l.id)
        const qs = [['hook', l.hook], ...l.quiz.map((q, i) => ['quiz', q]), ...l.blocks.filter(b => b.t === 'slide' && b.check).map(b => ['check', b.check])]
        for (const [kind, q] of qs) {
          if (!q || !tells(q)) continue
          const key = q.q + '|' + q.a.join('|'); if (seen.has(key)) continue; seen.add(key)
          out.push({ g, id: l.id, kind, q: q.q, a: q.a, c: q.c, why: q.why || '' })
        }
      }
    }
    return JSON.stringify(out)
  })()`, 600000)
  const list = JSON.parse(r)
  writeFileSync('tools/out/tells-full.json', JSON.stringify(list, null, 1))
  console.log('бірегей сұрақ:', list.length)
} finally { await b.close() }
process.exit(0)

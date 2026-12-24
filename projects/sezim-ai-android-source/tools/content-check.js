// Мазмұн сапасы (v3, 6-кезең): беттің ішінде жұмыс істейді (Vite арқылы /tools/content-check.js).
//   const { contentCheck } = await import('/tools/content-check.js'); await contentCheck({ python: true })
// Тексереді:
//  - validate() — құрылым (жауап индекстері, бос апталар, квиз ≥ 3, оқулық беті);
//  - сөз бюджеті — 1–11-сыныптың әр слайд беті (tools/word-budget.js);
//  - түсіндірме — әр тексеру сұрағында, кіріспе сұрағында және квизде `why` бар ма;
//  - «ұзындығымен сыбырлайтын» жауап — дұрыс нұсқа ең ұзын қате нұсқадан 1,6 есе әрі 15 таңбадан ұзын;
//  - оқулық — кітап пен PDF мекенжайы бар, бет нөмірі табылады және 1–400 аралығында;
//  - Python (python: true) — бастапқы код тексерістен өтпейді, шешім (бастапқы код + 3-кеңес) өтеді.
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const len = (s) => String(s ?? '').trim().length

export function tells(q) {
  if (!q?.a || q.a.length < 2) return false
  const right = len(q.a[q.c]), wrong = Math.max(...q.a.filter((_, i) => i !== q.c).map(len))
  return right > wrong * 1.6 && right - wrong > 15
}

export async function contentCheck({ grades = GRADES, python = false } = {}) {
  const { validate } = await import('/tools/validate-lessons.js')
  const { scanBudget } = await import('/tools/word-budget.js')
  const { weeksOf, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
  const { BOOKS, firstPage } = await import('/src/lesson/books.js')
  const out = { structure: [], budget: null, noWhy: [], tells: [], books: [], python: null }
  const V = await validate(grades)
  for (const g of grades) out.structure.push(...(V[g]?.problems || []).map(p => `${g}: ${p}`))
  out.budget = await scanBudget({ grades })
  const lessons = []
  for (const g of grades) { const seen = new Set(); weeksOf(g).forEach(w => { const l = w.lesson; if (l && l.blocks && !seen.has(l.id)) { seen.add(l.id); lessons.push(l) } }) }

  for (const l of lessons) {
    const qs = [['кіріспе', l.hook], ...l.quiz.map((q, i) => [`квиз ${i + 1}`, q]), ...l.blocks.filter(b => b.t === 'slide' && b.check).map(b => [`тексеру «${b.title}»`, b.check])]
    for (const [where, q] of qs) {
      if (!q) continue
      if (!len(q.why)) out.noWhy.push(`${l.id} · ${where}: ${String(q.q).slice(0, 60)}`)
      if (tells(q)) out.tells.push(`${l.id} · ${where}: «${q.a[q.c]}»`)
    }
    const tb = l.textbook
    if (tb?.bookId && !l.review) {
      const b = BOOKS[tb.bookId], p = firstPage(tb.ref)
      if (!b) out.books.push(`${l.id}: белгісіз кітап ${tb.bookId}`)
      else if (!b.pdf) out.books.push(`${l.id}: ${tb.bookId} — PDF мекенжайы жоқ`)
      if (!p) out.books.push(`${l.id}: бет нөмірі табылмады «${tb.ref}»`)
      else if (p < 1 || p > 400) out.books.push(`${l.id}: бет ${p} — күмәнді`)
      // Бағдарламадағы тақырып реті оқулықтан өзгеше болуы мүмкін — беттің кері кетуі қате емес, сондықтан тексермейміз
    }
  }
  out.lessons = lessons.length
  if (python) out.python = await checkPython(lessons)
  return out
}

// Python: бастапқы код өтпеуі, шешім өтуі керек (шешім — бастапқы код + 3-кеңестегі код, walker сияқты)
export async function checkPython(lessons) {
  const { runPy, whenReady } = await import('/src/lib/py.js')
  if (await whenReady() !== 'ready') return { error: 'Python жүктелмеді' }
  const res = { total: 0, ok: 0, starterPasses: [], solutionFails: [] }
  for (const l of lessons) {
    for (const b of [...l.blocks, ...(l.practice || [])]) {
      if (b.t !== 'code') continue
      res.total++
      const s = await runPy(b.starter || '', b.check)
      if (s.ok) res.starterPasses.push(`${l.id} · ${b.title}`)
      const sol = b.sol || (b.starter || '') + '\n' + (b.hints?.[2]?.t || '') + '\n'
      const r = await runPy(sol, b.check)
      if (r.ok) res.ok++; else res.solutionFails.push(`${l.id} · ${b.title}: ${r.etype || ''} ${r.error || r.fail || ''}`.slice(0, 200))
    }
  }
  return res
}

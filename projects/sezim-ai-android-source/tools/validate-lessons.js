// Сабақ деректерін тексеру (тек dev, Vite арқылы браузерде):
//   const { validate } = await import('/tools/validate-lessons.js'); await validate([5, 6])
// Тексереді: орналасу (әр сабақ өз аптасында), бос апталар, дұрыс жауап индекстері, бос орын нұсқалары,
// ретке қоюдағы қайталанатын қадамдар, оқулық сілтемесінің беті, қазақша оқу мақсаты бар-жоғы.
export async function validate(grades = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
  const { weeksOf, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
  const { BOOKS, firstPage } = await import('/src/lesson/books.js')
  const out = {}
  for (const g of grades) {
    let D = []
    try { D = (await import(`/src/lesson/data/g${g}.js`)).default } catch { /* әлі жоқ */ }
    const w = weeksOf(g), r = { lessons: D.length, weeksWithLesson: w.filter(x => x.lesson).length, problems: [] }
    const P = (m) => r.problems.push(m)
    w.filter(x => x.topics.length && !x.lesson && !x.extra).forEach(x => P(`бос апта ${x.week}: ${x.topics[0].title}`))
    for (const l of D) {
      if (!w.some(x => x.lesson?.id === l.id)) P(`орналаспады: ${l.id} (${l.topic})`)
      const chk = (q, where) => { if (!q) return; if (q.c >= q.a.length || q.c < 0) P(`${l.id} ${where}: c=${q.c}`); if (new Set(q.a).size !== q.a.length) P(`${l.id} ${where}: қайталанатын нұсқа`) }
      chk(l.hook, 'hook'); l.quiz.forEach((q, i) => chk(q, 'quiz' + i))
      if (l.quiz.length < 3) P(`${l.id}: квиз тым қысқа (${l.quiz.length})`)
      for (const b of [...l.blocks, ...(l.practice || [])]) {
        if (b.t === 'slide') chk(b.check, 'slide:' + b.title)
        if (b.t === 'order' && new Set(b.items).size !== b.items.length) P(`${l.id} order: қайталанатын қадам`)
        if (b.t === 'fill') b.items.forEach(it => { if (!it.options.includes(it.a) || !it.text.includes('___')) P(`${l.id} fill: ${it.text}`) })
        if (b.t === 'match' && new Set(b.pairs.map(p => p[0])).size !== b.pairs.length) P(`${l.id} match: қайталанатын сол жақ`)
        if (b.t === 'code' && (!b.check || !b.hints?.length)) P(`${l.id} code: check/hints жоқ`)
      }
      if (l.textbook?.bookId) { if (!BOOKS[l.textbook.bookId]) P(`${l.id}: белгісіз кітап ${l.textbook.bookId}`); if (!firstPage(l.textbook.ref)) P(`${l.id}: бет табылмады «${l.textbook.ref}»`) }
    }
    const lw = w.find(x => x.lesson && !x.lesson.review)
    if (lw && lw.lesson.objectives.some(o => o.lang === 'ru')) r.ruObjectives = true
    out[g] = r
  }
  return out
}

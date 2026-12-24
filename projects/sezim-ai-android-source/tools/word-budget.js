// Сөз бюджеті (v3, 3-кезең): 1–11-сыныптың әр слайд бетіндегі сөз саны сынып шегінен аспауы керек.
// Шек: 1–4-сынып — 40, 5–9 — 70, 10–11 — 90 сөз. Беттің құрылымдық элементі (ұғымдар, кесте, код) де саналады,
// бірақ код жолдары сөз емес — есептелмейді. Беттің ішінде жұмыс істейді (Vite арқылы /tools/word-budget.js):
//   const { scanBudget } = await import('/tools/word-budget.js'); await scanBudget()
export const budgetFor = (g) => g <= 4 ? 40 : g <= 9 ? 70 : 90
const words = (t) => String(t || '').replace(/[*#_`|>]/g, ' ').replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(x => x.length > 1).length

export function pageWords(page) {
  let n = 0
  for (const g of page) {
    if (g.k === 'code') continue
    if (g.k === 'para') n += words(g.lines.join(' '))
    else if (g.k === 'head') n += words(g.text)
    else if (g.k === 'table') n += words(g.rows.join(' ')) + words(g.title)
    else if (g.items) n += words(g.items.join(' ')) + words(g.title)
  }
  return n
}

export async function scanBudget({ grades = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } = {}) {
  const { weeksOf, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
  const lessonsOf = (g) => { const seen = new Set(); return weeksOf(g).map(w => w.lesson).filter(l => l && l.blocks && !seen.has(l.id) && seen.add(l.id)) }
  const { pagesOf } = await import('/src/lesson/Content.jsx')
  const over = []
  let pages = 0
  for (const g of grades) {
    for (const L of lessonsOf(g)) {
      const lim = budgetFor(g)
      L.blocks.forEach((b, bi) => {
        if (b.t !== 'slide') return
        pagesOf(b.body).forEach((p, pi) => { pages++; const n = pageWords(p); if (n > lim) over.push({ id: L.id, grade: g, block: bi, page: pi, title: b.title, words: n, limit: lim }) })
      })
    }
  }
  return { pages, over: over.length, list: over }
}

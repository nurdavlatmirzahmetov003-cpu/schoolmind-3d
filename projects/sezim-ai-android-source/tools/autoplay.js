// Сабақты браузерде басынан аяғына дейін автоматты өтетін тексеру құралы (тек dev).
// Қолдану (Vite dev-сервері арқылы):  const { autoplay } = await import('/tools/autoplay.js'); await autoplay()
// Ағымдағы #/lessons/<id> бетіндегі сабақты деректері бойынша дұрыс шешеді; кептелсе — қай блокта екенін қайтарады.
export async function autoplay() {
  const w = (ms) => new Promise(r => setTimeout(r, ms))
  const id = location.hash.split('/')[2]
  const { lessonById, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
  const L = lessonById(id)
  if (!L) return ['no lesson ' + id]
  const log = []
  const clk = (el) => { if (el) el.click(); return !!el }
  const norm = (e) => e.innerText.replace(/\s+/g, ' ').trim()
  const opt = (e) => norm(e).replace(/^[A-D] /, '')
  const byText = (sel, t) => [...document.querySelectorAll(sel)].find(e => opt(e) === t || norm(e) === t)
  const next = async () => { const b = [...document.querySelectorAll('.lp-nav .lc-btn')].pop(); if (!b || b.disabled) return false; b.click(); await w(650); return true }

  if (L.hook) clk(byText('.lc-opt', L.hook.a[L.hook.c]))
  clk(document.querySelectorAll('.lp-mood')[1]); await w(300)
  if (!(await next())) return ['stuck: intro']

  for (const b of L.blocks) {
    if (b.t === 'slide' && b.check) { clk(byText('.lc-opt', b.check.a[b.check.c])); await w(250) }
    if (b.t === 'order') {
      for (let k = 0; k < b.items.length; k++) for (let g = 0; g < 12; g++) {
        const rows = [...document.querySelectorAll('.lc-ord')]; const i = rows.findIndex(r => r.querySelector('.lc-ord-t').innerText === b.items[k])
        if (i <= k) break; rows[i].querySelector('button[aria-label="Жоғары"]').click(); await w(80)
      }
      clk(byText('.lc-btn', 'Тексеру')); await w(250)
    }
    if (b.t === 'match') {
      const cols = document.querySelectorAll('.lc-match > div')
      for (const [a, c] of b.pairs) {
        clk([...cols[0].children].find(e => e.innerText === a)); await w(60)
        clk([...cols[1].children].find(e => e.innerText === c.trim() && !e.disabled)); await w(140)
      }
    }
    if (b.t === 'fill') { document.querySelectorAll('.lc-fl').forEach((fl, i) => clk([...fl.querySelectorAll('.lc-chip')].find(c => c.innerText === b.items[i].a))); await w(250) }
    if (b.t === 'platform') { clk(byText('.lc-btn', 'Орындадым ✓')); await w(250) }
    if (b.t === 'binary') for (const t of b.targets) {
      const bits = t.toString(2).padStart(8, '0').split(''), btns = [...document.querySelectorAll('.lc-weights.big .lc-w')]
      bits.forEach((x, i) => { if (x === '1') btns[i].click() }); await w(1300)
    }
    if (b.t === 'code' && !b.bonus) return [...log, 'code step — тексеру қолмен']
    const h = document.querySelector('.lc-h')?.innerText
    if (!(await next())) return [...log, `stuck at ${b.t}: ${h}`]
    log.push(b.t)
  }
  for (const q of L.quiz) {
    await w(200); if (!clk(byText('.lc-opt', q.a[q.c]))) return [...log, 'quiz option not found: ' + q.q]
    await w(250); clk(byText('.lc-btn', 'Келесі сұрақ') || byText('.lc-btn', 'Нәтижені көру')); await w(400)
  }
  for (let k = 0; k < 20 && !document.querySelector('.lc-light'); k++) await w(200)
  clk(document.querySelector('.lc-light')); await w(300); clk(byText('.lc-btn', 'Сабақты аяқтау')); await w(1300)
  return [...log, document.querySelector('.lp-fin-s')?.innerText || 'no finish screen']
}

// Сабақ «жүргізушісі» (v3, 0-кезең): беттің ішінде жұмыс істейді (Vite арқылы /tools/walker.js).
// const { createWalker } = await import('/tools/walker.js'); const W = await createWalker({ mode: 'right' }); await W.step() → { screen, done, stuck }
// mode: 'right' — бәрі дұрыс; 'wrong' — таңдаулар қате, тапсырмалар бір рет қате тексеріліп, сосын шешіледі; 'rush' — өте жылдам (асығу детекторын тексеру);
//       'tired' (8-кезең) — шаршаған оқушы: қателеседі, көңіл күйі «шаршадым», детекторлар қосулы (қиналу ұсынысы, шаршау картасы, үзіліс терезесі)
// Тек dev/тексеру үшін: қолданба кодына әсер етпейді (тек CodeTask-тағы host.__cm сынақ ілмегі).
const w = (ms) => new Promise(r => setTimeout(r, ms))
const vis = (el) => !!el && el.getClientRects().length > 0
const q = (s, root = document) => [...root.querySelectorAll(s)].filter(vis)
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const optText = (e) => norm(e.innerText).replace(/^[A-D]\s+/, '')

export async function createWalker(opts = {}) {
  const { mode = 'right', pace } = opts
  const id = location.hash.split('/')[2]
  const { lessonById, loadGrades } = await import('/src/lesson/catalog.js'); await loadGrades()
  const L = lessonById(id)
  if (!L) throw new Error('no lesson ' + id)
  const P = pace ?? (mode === 'rush' ? 120 : 450)
  // Асығу/шаршау детекторлары тек 'rush' режимінде жұмыс істесін (басқаша — аудит модальдармен бөгелмейді)
  // window.__walkMuteOn = false — детекторларды қайта қосу (tools/nudge-test.mjs)
  const wrongish = mode === 'wrong' || mode === 'tired'
  // Детекторлар 'rush' пен 'tired' режимдерінде жұмыс істейді (сол жолдарды тексеру үшін)
  if (mode !== 'rush' && mode !== 'tired' && !window.__walkMute) { window.__walkMute = true; window.__walkMuteOn = true; window.addEventListener('ayala:answer', (e) => { if (window.__walkMuteOn) e.stopImmediatePropagation() }, true) }
  const log = []

  const click = async (el, after = P) => { if (!el || el.disabled) return false; el.scrollIntoView({ block: 'center' }); el.click(); await w(after); return true }
  // v3 2-кезең: сабақтың жалғыз навигациясы — төменгі жолақтың негізгі батырмасы
  const bottomNext = () => q('.lp-bar .lp-primary')[0]
  const curStep = () => {
    const t = q('.lp-prog small')[0]?.innerText || ''; const m = /(\d+)\s*\/\s*(\d+)/.exec(t)
    if (m) return +m[1] - 1
    const li = q('.lp-map li'); const k = li.findIndex(e => e.classList.contains('cur')); return k >= 0 ? k : null
  }
  const block = () => { const s = curStep(); return s && s > 0 ? L.blocks[s - 1] : null }

  // Таңдау сұрағына жауап: right → дұрыс, wrong/rush → қате (rush кезінде кідіріссіз)
  async function answer(qd, root = document) {
    if (!qd || !Array.isArray(qd.a)) return false
    // Фокус режимінде нұсқалар 1,8 с кейін ашылады — күтеміз
    for (let t = 0; t < 30 && q('.lc-opt', root).length && q('.lc-opt', root).every(o => o.disabled) && !q('.lc-opt.ok, .lc-opt.bad', root).length; t++) await w(150)
    const opts = q('.lc-opt', root).filter(o => !o.disabled)
    if (!opts.length || q('.lc-opt.ok, .lc-opt.bad', root).length) return false
    // Детекторлар өшірулі болғандықтан ұзақ «оқу» кідірісі керек емес; realistic: true — адамша 2,6 с күту
    if (mode !== 'rush' && opts?.realistic) await w(Math.max(0, 2600 - P))
    const right = norm(qd.a[qd.c])
    const want = mode === 'right' ? opts.find(o => optText(o) === right) : opts.find(o => optText(o) !== right) || opts[0]
    return click(want || opts[0], 350)
  }

  async function closeModals() {
    for (let k = 0; k < 5; k++) {
      const focusBtn = q('.wb-focus .ui-btn')[0]
      if (focusBtn) { for (let t = 0; t < 24 && focusBtn.disabled; t++) await w(500); log.push('modal:focus'); await click(focusBtn, 600); continue }
      const card = q('.ui-modal.wb-card')[0]
      if (card) { const b = q('.wb-b .ui-btn', card).pop() || q('.ui-modal-x', card)[0]; log.push('modal:' + (card.querySelector('h3')?.innerText || 'card').slice(0, 30)); await click(b, 600); continue }
      break
    }
  }

  const phase = () => {
    if (q('.lp-fin').length) return 'finish'
    if (q('.lp-intro').length) return 'intro'
    if (q('.lc-refl').length) return 'reflect'
    if (q('.lc-qhead').length) return 'quiz'
    if (q('.lc-slide').length) return q('.lc-qpage').length ? 'slide-check' : 'slide'
    if (q('.lc-ide, .lc-editor').length) return 'code'
    if (q('.lc-ord').length) return 'order'
    if (q('.lc-match').length) return 'match'
    if (q('.lc-fl').length) return 'fill'
    if (q('.lc-weights.big').length) return 'binary'
    if (q('.pfc, .lc-plat').length) return 'platform'
    return 'unknown'
  }
  const describe = () => {
    const ph = phase()
    const sub = q('.lc-qn')[0]?.innerText.replace(/[^\d/ ]/g, '').trim().replace('/', ' / ') || q('.ui-dots small')[0]?.innerText || ''
    return { screen: ph + (sub ? ' ' + sub : ''), phase: ph, step: curStep(), title: norm(q('.lc-h')[0]?.innerText || q('.lp-sh')[0]?.innerText || '').slice(0, 60) }
  }

  async function solve(ph) {
    // Баяу жүктелгенде қадам нөмірі экранмен сәйкес келмеуі мүмкін — блок түрі экранға сай болса ғана қолданамыз
    const want = { fill: 'fill', order: 'order', match: 'match', binary: 'binary', code: 'code', 'slide-check': 'slide' }[ph]
    const bb = block(), b = want && bb?.t === want ? bb : null
    if (ph === 'intro') {
      if (q('.lp-intro .lc-opt').length) await answer(L.hook)
      const moods = q('.lp-mood')
      if (moods.length && !q('.lp-mood[aria-pressed=true]').length) await click(moods[mode === 'tired' ? moods.length - 1 : mode === 'rush' ? 2 : 1])
    }
    if (ph === 'slide-check' && b?.check) await answer(b.check)
    if (ph === 'quiz') { const n = +(/(\d+)\s*\//.exec(q('.lc-qn')[0]?.innerText || '1/')?.[1] || 1); await answer(L.quiz[n - 1]) }
    if (ph === 'reflect' && !q('.lc-light[aria-pressed=true]').length && q('.lc-light').length) await click(q('.lc-light')[wrongish ? 2 : 0])
    if (ph === 'fill' && b) {
      const rows = q('.lc-fl')
      for (let i = 0; i < rows.length; i++) { const want = wrongish ? q('.lc-chip', rows[i]).find(c => norm(c.innerText) !== norm(b.items[i].a)) : null; await click(want || q('.lc-chip', rows[i]).find(c => norm(c.innerText) === norm(b.items[i].a)), 200) }
      if (wrongish) { const chk = q('.ui-btn').find(x => /Тексеру/.test(x.innerText)); if (chk) await click(chk, 300); for (let i = 0; i < rows.length; i++) await click(q('.lc-chip', q('.lc-fl')[i]).find(c => norm(c.innerText) === norm(b.items[i].a)), 200) }
      const chk = q('.ui-btn').find(x => /Тексеру/.test(x.innerText)); if (chk) await click(chk, 300)
    }
    if (ph === 'order' && b) {
      if (wrongish) { const chk = q('.ui-btn').find(x => /Тексеру/.test(x.innerText)); if (chk) await click(chk, 300) }
      for (let k = 0; k < b.items.length; k++) for (let g = 0; g < 14; g++) {
        const rows = q('.lc-ord'); const i = rows.findIndex(r => norm(r.querySelector('.lc-ord-t')?.innerText) === norm(b.items[k]))
        if (i <= k) break; rows[i].querySelector('button[aria-label="Жоғары"]')?.click(); await w(70)
      }
      const chk = q('.ui-btn').find(x => /Тексеру/.test(x.innerText)); if (chk) await click(chk, 300)
    }
    if (ph === 'match' && b) {
      const cols = q('.lc-match > div')
      for (const [a, c] of b.pairs) { await click([...cols[0].children].find(e => norm(e.innerText) === norm(a)), 60); await click([...cols[1].children].find(e => norm(e.innerText) === norm(c) && !e.disabled), 140) }
    }
    if (ph === 'binary' && b) for (const t of b.targets) { const bits = t.toString(2).padStart(8, '0').split(''), btns = q('.lc-weights.big .lc-w'); bits.forEach((x, i) => { if (x === '1') btns[i]?.click() }); await w(1300) }
    if (ph === 'platform') { const done = q('.ui-btn').find(x => /Орындадым/.test(x.innerText)); if (done) await click(done) }
    if (ph === 'code' && b) {
      for (let t = 0; t < 60 && q('.lc-run .ui-btn')[0]?.disabled; t++) await w(500) // Python жүктелуі
      const host = q('.lc-editor')[0], view = host?.__cm
      const check = () => q('.lc-run .ui-btn, .lp-bar .lp-primary').find(x => /Тексеру/.test(x.innerText))
      // Python бірінші рет жүктелгенше (CDN, 10–40 с) нәтиже күтеміз
      const run = async () => { const n = q('.lc-out')[0]?.innerText ?? null; await click(check(), 300); for (let t = 0; t < 120; t++) { const o = q('.lc-out')[0]; if (o && o.innerText !== n) break; await w(400) } await w(300) }
      if (wrongish) await run()
      if (view) { const doc = b.sol || (b.starter || '') + '\n' + (b.hints?.[2]?.t || '') + '\n'; view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: doc } }) }
      await run()
      if (!q('.lc-out.ok').length) log.push('code-not-passed: ' + b.title)
    }
  }

  async function advance(ph) {
    const b = bottomNext()
    const wait = ph === 'reflect' && /Аяқтау/.test(b?.innerText || '') ? 1500 : ph === 'quiz' ? 700 : 600
    return click(b, wait)
  }

  return {
    lesson: L, log, describe,
    async step() {
      await closeModals()
      const before = describe()
      if (before.phase === 'finish') return { ...before, done: true }
      await solve(before.phase)
      await closeModals()
      // Баяу машинада React жаңарғанша батырма өшірулі болуы мүмкін — бірнеше рет қайталаймыз
      let moved = await advance(before.phase)
      // Бет ауысу анимациясы кезінде шешім өтпей қалуы мүмкін — қайта шешіп, сосын басамыз
      for (let t = 0; t < 8 && !moved; t++) { await w(400); await closeModals(); await solve(describe().phase); moved = await advance(before.phase) }
      await w(200); await closeModals()
      const after = describe()
      const stuck = !moved && JSON.stringify(after) === JSON.stringify(before)
      if (stuck) log.push('stuck: ' + before.screen + ' · ' + before.title)
      return { ...after, done: after.phase === 'finish', stuck }
    },
  }
}

// Бүкіл сабақты соңына дейін өту: { ok, screens, log }
// opts.audit (8-кезең): әр экранда макет тексеріледі — қабаттасу, көлденең жылжу, 44 px-тен кіші батырма
export async function walkAll(opts = {}) {
  const W = await createWalker(opts)
  const screens = [W.describe().screen]
  const issues = new Map()
  const audit = async () => {
    if (!opts.audit) return
    await w(250)
    const { auditPage } = await import('/tools/audit-page.js')
    const a = auditPage({ budget: 999 }), s = W.describe().screen
    if (a.overflowX > 1) issues.set('көлденең жылжу ' + a.overflowX + 'px', s)
    for (const o of a.overlaps) issues.set('қабаттасу: ' + o.el + ' ← ' + o.by, s)
    for (const t of a.smallTaps) issues.set('кіші батырма: ' + t.el + ' ' + t.w + '×' + t.h, s)
  }
  const out = (ok, extra = []) => ({ ok, screens, log: [...W.log, ...extra], issues: [...issues].map(([k, s]) => k + ' @ ' + s) })
  await audit()
  for (let i = 0; i < 120; i++) {
    const r = await W.step()
    screens.push(r.screen)
    if (r.done) { await audit(); return out(true) }
    if (r.stuck) return out(false)
    await audit()
  }
  return out(false, ['too many steps'])
}

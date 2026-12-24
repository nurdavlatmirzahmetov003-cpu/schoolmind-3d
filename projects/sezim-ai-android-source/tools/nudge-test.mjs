// Көмекшілердің ұсыныстары (v3, 4-кезең): әр ұсынысты іске қосып, жиілік шегін және қайта кіруді тексереді.
//   node tools/nudge-test.mjs            — 360×780
//   node tools/nudge-test.mjs --w=1366   — компьютер
// Тек dev-серверде: LessonPlayer window.__lp және window.__lpLog ілмектерін береді.
import { openBrowser, sleep } from './lib/cdp.mjs'

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true] }))
const W = +(opt.w || 360), H = W < 768 ? 780 : 900
const results = []
const check = (name, ok, info = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`) }

const b = await openBrowser()
await b.viewport(W, H)
await b.demo()
await b.go('lessons/g8-for', 4000)
const ev = (js, t) => b.eval(`(async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)); ${js} })()`, t)
// Ұсыныс негізгі батырманы жаппауы керек: батырманың ортасындағы элемент — батырманың өзі
const primaryFree = `(() => { const p = document.querySelector('.lp-primary'); if (!p) return true; const r = p.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === p || p.contains(h)) })()`
const log = () => b.eval('JSON.stringify(window.__lpLog || [])').then(JSON.parse)

try {
  await b.eval('window.__lpLog = []; 1')
  // 1) Блоктағы бірінші қате → «Неге қате? Білгірден сұра» хабары
  await ev(`const { createWalker } = await import('/tools/walker.js'); const W = await createWalker({ mode: 'right', pace: 250 });
    for (let i = 0; i < 20 && W.describe().phase !== 'slide-check'; i++) await W.step()
    const ok = window.__lpLog.length; const wrong = [...document.querySelectorAll('.lc-opt')].find(o => !o.disabled); wrong?.click(); await w(200)
    // Дұрыс емес нұсқаны таңдау: walker дұрысын біледі — кері нұсқаны аламыз
    const L = W.lesson, s = W.describe().step, q = L.blocks[s - 1].check
    const bad = [...document.querySelectorAll('.lc-opt')].find(o => !o.innerText.includes(q.a[q.c])); bad?.click(); await w(200)
    document.querySelector('.lp-primary')?.click(); await w(700); return 1`, 180000)
  let L1 = await log()
  const toast = await b.eval(`!!document.querySelector('.lp-nudge')`)
  check('Бірінші қате → «Неге қате?» хабары', toast && L1.some(x => x.kind === 'wrong' && x.shown), JSON.stringify(L1.slice(-1)))
  check('Хабар негізгі батырманы жаппайды', await b.eval(primaryFree))
  // 2) 2 минут ішінде екінші хабар — көрсетілмейді
  const second = await b.eval(`window.__lp.notify('test-second', { who: 'psy', text: 'Сынақ' })`)
  check('2 минут ішінде екінші хабар бөгеледі', second === false)
  await b.eval('window.__lpScale = 0.00001; 1'); await sleep(100)
  const third = await b.eval(`window.__lp.notify('test-third', { who: 'psy', text: 'Сынақ' })`)
  check('Шектеу уақыты өткен соң хабар қайта шығады', third === true)
  await b.eval('window.__lpScale = 1; 1')
  // 3) Асығу → Сезімнің фокус терезесі (тек терезелер шегі рұқсат етсе)
  await ev(`window.__walkMuteOn = false; for (let i = 0; i < 3; i++) { window.dispatchEvent(new CustomEvent('ayala:answer', { detail: { ms: 150, ok: false, len: 60 } })); await w(80) } await w(900); return 1`)
  const focusShown = await b.eval(`!!document.querySelector('.wb-focus')`)
  check('Асығу → фокус терезесі', focusShown)
  const btnLocked = await b.eval(`(() => { const x = [...document.querySelectorAll('.wb-focus .ui-btn')].pop(); return !!x && x.disabled })()`)
  check('Фокус терезесі кемінде 8 с ашық тұрады', btnLocked)
  await sleep(9000)
  await b.eval(`[...document.querySelectorAll('.wb-focus .ui-btn')].pop()?.click(); 1`); await sleep(600)
  // 4) 10 минут ішінде екінші терезе (шаршау) — бөгеледі
  const tired = await b.eval(`window.__lp.modal('tired-test', () => {})`)
  check('10 минут ішінде екінші терезе бөгеледі', tired === false)
  // 5) Код екі рет өтпесе → батырма дірілдейді, Білгір қойындысы «Кодыңды бірге қарайық» ұсынысымен ашылады
  await b.eval('window.__lpScale = 0.00001; 1')
  await ev(`const { createWalker } = await import('/tools/walker.js'); const W = await createWalker({ mode: 'right', pace: 250 });
    for (let i = 0; i < 20 && W.describe().phase !== 'code'; i++) await W.step()
    for (let k = 0; k < 80 && document.querySelector('.lc-run .ui-btn')?.disabled; k++) await w(500)
    for (let n = 0; n < 2; n++) { const before = document.querySelector('.lc-out')?.innerText; document.querySelector('.lp-primary').click(); for (let k = 0; k < 60; k++) { await w(400); const o = document.querySelector('.lc-out:not(.empty)'); if (o && o.innerText !== before && !document.querySelector('.lp-primary').disabled) break } await w(300) }
    await w(800); return 1`, 240000)
  const codeHelp = await b.eval(`!!document.querySelector('.lp-helpsheet .lp-codehelp') && document.querySelector('.lp-htabs .on')?.innerText.includes('Білгір')`)
  check('Код 2 рет өтпеді → Білгір «Кодыңды бірге қарайық»', codeHelp, JSON.stringify((await log()).slice(-1)))
  await b.eval(`document.querySelector('.ui-sheet-x')?.click(); window.__lpScale = 1; 1`); await sleep(600)
  // 6) Сілтенген бөлімдерге барып қайтқанда — сол қадамнан жалғасады
  // Ауыр 3D беттерден оралғанда сабақ кешігіп ашылуы мүмкін — көрінгенше күтеміз (15 с дейін)
  const where = () => ev(`for (let k = 0; k < 30 && !document.querySelector('.lp-prog small, .lp-map li.cur'); k++) await w(500); return (document.querySelector('.lp-prog small') || {}).innerText || [...document.querySelectorAll('.lp-map li')].findIndex(e => e.classList.contains('cur'))`)
  const AWAY = await b.eval(`import('/src/lesson/Wellbeing.jsx').then(m => JSON.stringify(m.AWAY.map(a => a.href)))`).then(JSON.parse)
  for (const href of AWAY) {
    const before = await where()
    // Сергек қойындысы арқылы өту (оқушы қалай барса, солай)
    await ev(`(document.querySelector('.lp-fab') || document.querySelector('.lp-dock-r'))?.click(); await w(500);
      [...document.querySelectorAll('.lp-htabs button')].find(x => x.innerText.includes('Сергек'))?.click(); await w(400);
      [...document.querySelectorAll('.lp-hpane .ui-tile')].find(x => x.innerText.includes(${JSON.stringify(href)}) || x.onclick)
      const tiles = [...document.querySelectorAll('.lp-hpane .ui-tile')]; const i = ${JSON.stringify(AWAY)}.indexOf(${JSON.stringify(href)}); tiles[2 + i]?.click(); await w(1500); return 1`)
    const there = await b.eval('location.hash')
    await b.go('lessons/g8-for', 3500)
    const after = await where()
    check(`Қайта кіру: ${href}`, there.includes(href.slice(2)) && String(after) === String(before), `${before} → ${after}`)
  }
} catch (e) { check('сценарий қатесіз аяқталды', false, String(e.message).slice(0, 200)) }

const bad = results.filter(r => !r.ok).length
console.log(`\nБарлығы: ${results.length}, өтті: ${results.length - bad}, мәселе: ${bad} (${W}×${H})`)
await b.close()
process.exit(bad ? 1 : 0)

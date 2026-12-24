// Мазмұн сапасын тексеру (v3, 6-кезең): node tools/content-check.mjs [--python] [--out=tools/out/content.json]
import { writeFileSync } from 'node:fs'
import { openBrowser } from './lib/cdp.mjs'

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true] }))
const b = await openBrowser()
try {
  await b.viewport(1366, 900)
  await b.demo()
  const r = await b.eval(`(async () => { const { contentCheck } = await import('/tools/content-check.js'); return JSON.stringify(await contentCheck({ python: ${!!opt.python} })) })()`, 900000)
  const R = JSON.parse(r)
  writeFileSync(opt.out || 'tools/out/content.json', JSON.stringify(R, null, 1))
  const n = (a) => (a || []).length
  console.log(`Сабақ: ${R.lessons}`)
  console.log(`Құрылым (validate): ${n(R.structure)} мәселе`)
  console.log(`Сөз бюджеті: ${R.budget.pages} бет, шектен асқаны ${R.budget.over}`)
  console.log(`Түсіндірмесі жоқ сұрақ: ${n(R.noWhy)}`)
  console.log(`Ұзындығымен сыбырлайтын жауап: ${n(R.tells)}`)
  console.log(`Оқулық сілтемесі: ${n(R.books)} мәселе`)
  if (R.python) console.log(`Python: ${R.python.ok}/${R.python.total} шешім өтті · бастапқы код өтіп кететін: ${n(R.python.starterPasses)}${R.python.error ? ' · ' + R.python.error : ''}`)
  for (const k of ['structure', 'books', 'tells']) (R[k] || []).slice(0, 12).forEach(x => console.log(`  [${k}] ${x}`))
  if (R.python) [...R.python.solutionFails, ...R.python.starterPasses.map(x => 'starter өтеді: ' + x)].slice(0, 12).forEach(x => console.log('  [python] ' + x))
} finally { await b.close() }
process.exit(0)

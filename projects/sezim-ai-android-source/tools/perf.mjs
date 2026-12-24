// Жылдамдық өлшеуі (v3, 7-кезең): өнім нұсқасын «орташа Android, баяу 4G» жағдайында ашып, бет басуға дайын болғанша уақытты өлшейді.
//   npx vite preview --port 4173   (бөлек терезеде)
//   VPORT=4173 node tools/perf.mjs        (ONLY=g8 — бір бет, RUNS=3 — қайталау саны, медиана)
// Баяу 4G: 1,6 Мбит/с жүктеу, 0,75 Мбит/с жіберу, 150 мс кідіріс; процессор 4 есе баяу (Lighthouse «Moto G Power» сияқты).
// Әр бет кэшсіз (бірінші кіру) және кэшпен (қайта кіру) өлшенеді.
import { openBrowser, sleep } from './lib/cdp.mjs'
import { readdirSync } from 'node:fs'

const PAGES = [
  { name: 'Сабақтар картасы', hash: 'lessons', ready: `!!document.querySelector('.ls-next, .ls-q') && !document.querySelector('.skeleton')` },
  { name: 'Сабақ (слайд)', hash: 'lessons/g8-bases', ready: `!!document.querySelector('.lp-card .lc-opt, .lp-card .ui-card') && !!document.querySelector('.lp-primary')` },
  { name: 'Сабақ (1-сынып)', hash: 'lessons/g1-algo', ready: `!!document.querySelector('.lp-card .lc-opt, .lp-card .ui-card') && !!document.querySelector('.lp-primary')` },
]
// Өнім нұсқасында /src жоқ — демо-оқушы күйін dev-серверде (5174) жасап, осында көшіреміз
const dev = await openBrowser({ port: 5174 })
await dev.demo()
const state = await dev.eval(`JSON.stringify({ s: localStorage.getItem('sezim_ai_v1'), i: localStorage.getItem('ayala_intro_v1') })`)
await dev.close()
// Қыздыру: сервер (tools/serve-dist.mjs) әр файлды бірінші сұралғанда сығады — өнімде Cloudflare сығылған нұсқаны кэштейді,
// сондықтан өлшеуге дейін барлық файлды бір рет сұрап аламыз (әйтпесе бірінші өлшеу әділетсіз баяу шығады)
{
  const base0 = 'http://localhost:' + (process.env.VPORT || 4173)
  const files = ['/', ...readdirSync('dist/assets').filter(f => /\.(js|css)$/.test(f)).map(f => '/assets/' + f)]
  for (let i = 0; i < files.length; i += 8) await Promise.all(files.slice(i, i + 8).map(f => fetch(base0 + f, { headers: { 'Accept-Encoding': 'br, gzip' } }).then(r => r.arrayBuffer()).catch(() => {})))
}
const b = await openBrowser()
const out = []
try {
  await b.viewport(412, 915)
  await b.cmd('Page.navigate', { url: 'http://localhost:' + (process.env.VPORT || 4173) + '/#/landing' }); await sleep(3000)
  await b.eval(`(() => { const x = ${state}; localStorage.setItem('sezim_ai_v1', x.s); localStorage.setItem('ayala_intro_v1', '1'); sessionStorage.setItem('ayala_intro_s', '1'); const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k !== 'sezim_ai_v1') o.call(this, k, v) }; return 1 })()`)
  await b.cmd('Network.enable')
  await b.cmd('Emulation.setCPUThrottlingRate', { rate: 4 })
  await b.cmd('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 })
  const base = 'http://localhost:' + (process.env.VPORT || 4173)
  const N = +(process.env.RUNS || 3)
  const med = (a) => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[(v.length - 1) >> 1] : null }
  for (const p of PAGES.filter(x => !process.env.ONLY || x.hash.includes(process.env.ONLY))) {
    for (const cold of [true, false]) {
     const runs = []
     for (let r = 0; r < N; r++) {
      // Бірінші кіру: браузер кэші мен service worker кэші тазаланады (сақталған оқушы күйі қалады)
      if (cold) { await b.cmd('Network.clearBrowserCache'); await b.cmd('Storage.clearDataForOrigin', { origin: base, storageTypes: 'cache_storage,service_workers' }) }
      const t0 = Date.now()
      await b.cmd('Page.navigate', { url: `${base}/?r=${Date.now()}#/${p.hash}` })
      let ms = null
      // 250 мс сайын: жиі сұрау баяу процессорды өзі тежеп, нәтижені бұрмалайды
      for (let k = 0; k < 160; k++) {
        await sleep(250)
        let ok = false
        try { ok = await b.eval(p.ready, 5000) } catch { /* жүктелуде */ }
        if (ok) { ms = Date.now() - t0; break }
      }
      runs.push(ms)
     }
      // Бұл компьютер жүктелген кезде бір өлшеу 2 есе ауытқиды — медиананы аламыз
      const ms = med(runs)
      out.push({ page: p.name, cold, ms, runs })
      console.log(`${p.name.padEnd(18)} ${cold ? 'бірінші кіру' : 'қайта кіру  '}: ${ms == null ? '> 40 с' : (ms / 1000).toFixed(2) + ' с'}   (${runs.map(x => x == null ? '—' : (x / 1000).toFixed(1)).join(' / ')})`)
    }
  }
} finally { await b.close() }
process.exit(0)

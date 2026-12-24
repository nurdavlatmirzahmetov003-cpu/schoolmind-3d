// v3, 7-кезең: маршрутқа керек бөліктерді index-пен ҚАТАР жүктеу.
// Әдетте сабақ бөлігі (Lessons) мен сынып деректері (g8…) тек index жүктеліп, App іске қосылып, маршрутты білгенде
// ғана сұралады — баяу желіде бұл ~2 с «сатылы» күту. Бұл плагин HTML-ге шағын скрипт қосады: ол адрестен
// (#/lessons/g8-bases) маршрут пен сыныпты анықтап, сол бөліктерге <link rel="modulepreload"> қояды.
// CSS бірден stylesheet ретінде (Vite-тің жалқау жүктеу көмекшісі бар stylesheet-ті күтпейді).
// fetchpriority=high: әйтпесе Chrome HTTP/1.1-де бет басы талданып жатқанда төмен басымдықты сұрауларды кейінге қалдырады.
// Сынып: сабақ id-інен (g8-…, rev-8-…), әйтпесе сақталған күйдегі inf.grade, әйтпесе жасқа қарай (бала 3, жасөспірім 8, ересек 10).

const ROUTES = { lessons: 'src/pages/Lessons.jsx', platforms: 'src/pages/Platforms.jsx' }
const GRADE_RE = /src\/lesson\/data\/(g\d+(?:-bits)?)\.js$/

export default function routePreload() {
  return {
    name: 'ayala-route-preload',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return html
        const chunks = Object.values(bundle).filter(c => c.type === 'chunk')
        const entry = chunks.find(c => c.isEntry)
        const byFile = Object.fromEntries(chunks.map(c => [c.fileName, c]))
        // index-тің өзі алдын ала жүктейтіндерін қайталамаймыз
        const have = new Set([entry.fileName, ...entry.imports, ...(entry.viteMetadata?.importedCss || [])])
        const closure = (c) => {
          const out = [], seen = new Set()
          const walk = (x) => {
            if (!x || seen.has(x.fileName)) return
            seen.add(x.fileName)
            if (!have.has(x.fileName)) out.push('/' + x.fileName)
            for (const css of x.viteMetadata?.importedCss || []) if (!have.has(css)) out.push('/' + css)
            for (const i of x.imports) walk(byFile[i])
          }
          walk(c)
          return [...new Set(out)]
        }
        const facade = (c) => (c.facadeModuleId || '').replace(/\\/g, '/')
        const map = {}
        for (const [r, src] of Object.entries(ROUTES)) {
          const c = chunks.find(x => facade(x).endsWith(src))
          if (c) map[r] = closure(c)
        }
        for (const c of chunks) {
          const m = GRADE_RE.exec(facade(c))
          if (m) map[m[1]] = closure(c)
        }
        if (map['g7-bits']) { map.g7 = [...(map.g7 || []), ...map['g7-bits']]; delete map['g7-bits'] }
        const js = `(function(){try{var M=${JSON.stringify(map)},h=location.hash.replace(/^#\\/?/,''),r=h.split(/[/?]/)[0],L=[];` +
          `function a(x){(x||[]).forEach(function(u){if(L.indexOf(u)<0)L.push(u)})}` +
          `if(!M[r])return;a(M[r]);if(r==='lessons'){var m=/^(?:g|rev-)(\\d+)-/.exec(h.split(/[/?]/)[1]||''),g=m?+m[1]:0;` +
          `if(!g){try{var s=JSON.parse(localStorage.getItem('sezim_ai_v1')||'{}');g=(s.inf&&s.inf.grade)||({kid:3,teen:8,adult:10})[s.profile&&s.profile.age]||8}catch(e){g=8}}a(M['g'+g])}` +
          `L.forEach(function(u){var l=document.createElement('link'),c=/\\.css$/.test(u);l.rel=c?'stylesheet':'modulepreload';l.fetchPriority='high';l.href=u;document.head.appendChild(l)})}catch(e){}})()`
        return { html, tags: [{ tag: 'script', children: js, injectTo: 'head' }] }
      },
    },
  }
}

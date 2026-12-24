// SEZIM AI service worker.
// Бет (HTML) — әрқашан алдымен желіден: жаңа нұсқа жарияланғанда ескі index.html кэштен берілмейді.
// /assets/* (хэшті атаулар, өзгермейді) — кэштен. Басқа статика — желі, офлайнда кэш.
const CACHE_NAME = 'ayala-v6'
// Python (Pyodide) — нұсқасы бекітілген, өзгермейді: бөлек кэште, жаңа нұсқа шыққанда да өшірілмейді
const PY_CACHE = 'ayala-py-0.27.7'
// Алдын ала — тек жеңіл файлдар (бірінші кіруді ауырлатпаймыз; қалғаны қолданылғанда кэштеледі)
const PRECACHE = ['/manifest.webmanifest', '/favicon-64.png', '/logo-96.png', '/icons/icon-any-192.png', '/py-worker.js']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(PRECACHE)).catch(() => {}))
  self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== PY_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

const put = (req, res) => { if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {}) } return res }

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Python: кэш → желі. Бір рет жүктелген соң интернетсіз де, лезде ашылады (importScripts жауабы opaque — оны да сақтаймыз)
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/pyodide/v0.27.7/')) {
    event.respondWith(caches.open(PY_CACHE).then((c) => c.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) c.put(request, res.clone()).catch(() => {})
      return res
    }))))
    return
  }
  // .apk (~25 МБ) — service worker-ден тыс: жүктеу тікелей желіден, кэшке түспейді
  if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/unity/') || url.pathname.startsWith('/games/') || url.pathname.endsWith('.apk')) return
  // HTML бет: желі → кэш (офлайн)
  if (request.mode === 'navigate' || request.destination === 'document') {
    // Тек HTML жауап басты бет ретінде сақталады (басқа файлға өту кэшті бұзбасын)
    event.respondWith(fetch(request, { cache: 'no-store' }).then((res) => (res.headers.get('content-type') || '').includes('text/html') ? put('/index.html', res) : res).catch(() => caches.match('/index.html')))
    return
  }
  // Хэшті ассеттер: кэш → желі (тек нақты JS/CSS болса сақтаймыз)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => (res.headers.get('content-type') || '').includes('text/html') ? res : put(request, res))))
    return
  }
  event.respondWith(fetch(request).then((res) => put(request, res)).catch(() => caches.match(request)))
})

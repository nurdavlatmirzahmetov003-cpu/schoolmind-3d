// Өнім нұсқасына ұқсас статикалық сервер (жылдамдық өлшеу үшін): dist/ бумасын Render + Cloudflare сияқты береді —
// brotli сығымдау (Cloudflare br), /assets/* — бір жылға immutable, HTML мен sw.js — кэшсіз, қалған жол — index.html.
// vite preview gzip береді және кэштемейді, сондықтан өлшеу шынайыдан баяу шығатын.
//   node tools/serve-dist.mjs [порт=4180]
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { brotliCompressSync, constants } from 'node:zlib'
import { join, extname, normalize } from 'node:path'

const PORT = +(process.argv[2] || 4180)
const ROOT = join(process.cwd(), 'dist')
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' }
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt'])
const cache = new Map()

createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0])
  if (url.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{}') }
  let p = normalize(join(ROOT, url))
  if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end() }
  if (!existsSync(p) || statSync(p).isDirectory()) {
    if (extname(url) && !url.endsWith('.html')) { res.writeHead(404); return res.end('Not found') }
    p = join(ROOT, 'index.html')
  }
  const ext = extname(p)
  const rel = p.slice(ROOT.length + 1).replace(/\\/g, '/')
  const cc = ext === '.html' || rel === 'sw.js' ? 'no-cache, no-store, must-revalidate' : rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
  const head = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cc }
  let body = readFileSync(p)
  if (TEXT.has(ext) && /\bbr\b/.test(req.headers['accept-encoding'] || '')) {
    const key = p + ':' + statSync(p).mtimeMs
    if (!cache.has(key)) cache.set(key, brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }))
    body = cache.get(key); head['Content-Encoding'] = 'br'; head.Vary = 'Accept-Encoding'
  }
  head['Content-Length'] = body.length
  res.writeHead(200, head); res.end(body)
}).listen(PORT, () => console.log('dist → http://localhost:' + PORT + ' (brotli, immutable assets)'))

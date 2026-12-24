// Serves the groupmate's CyberQuest website (its built static files, website/CyberQuest-v51/dist/client) on
// http://127.0.0.1:8787/play.html — local viewing only: the site's own server features (sign-in, saving) need its
// hosting environment and are not available here, except AYU's helper (/api/mentor, tools/site-api.mjs). The 3D game is served under /game3d (copied by pack-site).
// usage: node tools/serve-site.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { handleApi, readEnv } from './site-api.mjs';
import { handleAuth } from './site-auth.mjs';
import { handleCf, initSiteCf } from './site-cf.mjs';
import { attachLive, handleLiveApi } from './site-live.mjs'; // v54 phase 8: «Сынып жарысы» (WebSocket /live) // v54: the site's own account / CyberClass / role-cabinet routes on local SQLite

const root = path.resolve(import.meta.dirname, '..', 'website', 'CyberQuest-v51', 'dist', 'client');
const port = Number(process.argv[2] ?? 8787);
const PROD = process.env.CQ_PROD === '1'; // on the host: versioned files cached for a year; locally everything revalidates (edits show at once)
const COMPRESS = /^\.(html|js|mjs|css|json|svg|txt|vtt|wasm|ttf|otf|xml)$/, packed = new Map();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  // v56 security headers on every answer (the cloud server's Caddy adds HSTS on top):
  // no MIME sniffing, no framing by other sites, no foreign plugins/<base>, only our own pages may use the microphone
  // (AYU voice chat); popups stay allowed for Google sign-in
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.setHeader('x-frame-options', 'SAMEORIGIN');
  res.setHeader('content-security-policy', "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
  res.setHeader('permissions-policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');
  res.setHeader('cross-origin-opener-policy', 'same-origin-allow-popups');
  if (req.url.startsWith('/api/auth/') && await handleAuth(req, res)) return; // v53: one-time codes (test mode until sender keys exist)
  if (req.url.startsWith('/api/live') && await handleLiveApi(req, res)) return;
  if (req.url.startsWith('/api/') && await handleCf(req, res)) return; // /api/account, /api/academy, /api/roles
  if (req.url.startsWith('/api/') && await handleApi(req, res)) return; // AYU: ready answers, Gemini, emotional voice
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/play.html';
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('404'); return; }
  const size = fs.statSync(file).size, type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? ''); // video seeking
  if (range) {
    const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res); return;
  }
  // v53 mobile pass: versioned URLs (?v=) are immutable, images/fonts/models a day, the rest revalidates by ETag;
  // text is sent brotli/gzip-compressed (cached in memory per file version)
  const st = fs.statSync(file), etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const versioned = /[?&]v=/.test(req.url), ext = path.extname(file).toLowerCase();
  // 3D models are re-checked by ETag every time (a 304 costs nothing): a model re-exported with a new orientation must
  // never meet newer game code from the browser cache (the judge seen from behind, v55)
  const cache = versioned && PROD ? 'public, max-age=31536000, immutable' : /\.(webp|png|jpe?g|avif|woff2?|ttf|mp3|ogg|wav)$/.test(ext) ? 'public, max-age=86400' : 'no-cache';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { etag, 'cache-control': cache }); res.end(); return; }
  const head = { 'content-type': type, 'accept-ranges': 'bytes', etag, 'cache-control': cache, vary: 'accept-encoding' };
  const enc = COMPRESS.test(ext) && size > 1024 ? (/\bbr\b/.test(req.headers['accept-encoding'] ?? '') ? 'br' : /\bgzip\b/.test(req.headers['accept-encoding'] ?? '') ? 'gzip' : '') : '';
  if (enc) {
    const k = file + '|' + etag + '|' + enc;
    let buf = packed.get(k);
    if (!buf) { const raw = fs.readFileSync(file); buf = enc === 'br' ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }) : zlib.gzipSync(raw, { level: 9 }); packed.set(k, buf); }
    res.writeHead(200, { ...head, 'content-encoding': enc, 'content-length': buf.length }); res.end(req.method === 'HEAD' ? undefined : buf); return;
  }
  res.writeHead(200, { ...head, 'content-length': size });
  if (req.method === 'HEAD') { res.end(); return; }
  fs.createReadStream(file).pipe(res);
});
attachLive(server);
server.listen(port, '127.0.0.1', () => { initSiteCf(); const e = readEnv(); console.log(`CyberQuest site: http://127.0.0.1:${port}/play.html`); console.log(`AYU: ${e.GEMINI_API_KEY ? `Gemini key ··${e.GEMINI_API_KEY.slice(-4)}, model ${e.AYU_MODEL}, voice ${e.AYU_VOICE}` : 'no Gemini key yet (ready answers + lesson guidance + free voice); run AYU-KEY.cmd'}`); });

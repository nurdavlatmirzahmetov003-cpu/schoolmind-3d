// Makes the two-minute video lessons: script (films/*.mjs) → Gemini voices → timeline → pictures (stage.js) → MP4 + Kazakh captions.
//   node tools/lesson-video/build.mjs all --check                  lengths and mistakes of the scripts, nothing is recorded
//   node tools/lesson-video/build.mjs middle/network-1 --voice     records the voices (paid, only new or changed lines)
//   node tools/lesson-video/build.mjs all --hear                   listens to every line and records the unclear ones again (paid)
//   node tools/lesson-video/build.mjs middle/network-1 --still=5,30  pictures at these seconds into .cache/obb/film/still
//   node tools/lesson-video/build.mjs all --posters                the picture shown before a film starts
//   node tools/lesson-video/build.mjs all --sound                  only a new soundtrack for finished films
//   node tools/lesson-video/build.mjs all --render                 films into app/static/assets/lessons/video + index.json
// The Gemini key stays inside tools/site-api.mjs and is never printed.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceTools } from '../site-api.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..'), STATIC = path.join(ROOT, 'obb-project/CyberQuest/app/static'), WORK = path.join(ROOT, '.cache/obb/film'), OUT = path.join(STATIC, 'assets/lessons/video');
const args = process.argv.slice(2), has = n => args.includes('--' + n), opt = n => args.find(a => a.startsWith(`--${n}=`))?.split('=')[1], RATE = 48000, FPS = 30, PORT = 8040 + (Number(opt('lane')) || 0);
for (const d of ['voice', 'data', 'still', 'raw']) fs.mkdirSync(path.join(WORK, d), { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const films = {}; for (const f of fs.readdirSync(path.join(HERE, 'films')).filter(f => f.endsWith('.mjs'))) for (const film of (await import('file://' + path.join(HERE, 'films', f).replaceAll('\\', '/'))).default) films[film.key] = film;
const wanted = args.filter(a => !a.startsWith('--')).flatMap(a => a === 'all' ? Object.keys(films) : a.includes(',') ? a.split(',') : [a]); for (const k of wanted) if (!films[k]) throw new Error('no film ' + k);
const ffmpeg = voiceTools.ffmpegPath(), wait = ms => new Promise(r => setTimeout(r, ms)), name = key => key.replace(/\W/g, '_').replace('_', '-');

const ROOMS = { // places of the devices in the pictures, away from the printed NEXO
  'lab-01': { tint: [.72, .5, 1], spots: [[1446, 425], [1000, 474]] }, 'lab-05': { tint: [1, .72, .45], spots: [[1447, 355], [1000, 520]] }, 'lab-06': { tint: [.4, .78, 1], spots: [[1484, 404], [900, 470]] },
  'lab-03': { tint: [.4, 1, .9], spots: [[1341, 440], [969, 420]] }, 'lab-04': { tint: [1, .45, .9], spots: [[1500, 440], [905, 450]] }, 'lab-07': { tint: [1, .5, .85], spots: [[1462, 404], [890, 380]] },
  'lab-02': { tint: [.4, .72, 1], spots: [[1453, 453], [1107, 340]] }, 'lab-08': { tint: [.45, 1, .7], spots: [[1345, 450], [1067, 362], [700, 440]] }, 'lab-09': { tint: [.62, .56, 1], spots: [[1356, 520], [950, 480], [1300, 260]] } };
const GROUP = { primary: '1–4-сынып', middle: '5–9-сынып', upper: '10–11-сынып' };

// ------------------------------------------------------------------ voices
const CAST = {
  nexo: { voice: 'Laomedeia', lift: 1.2, who: 'NEXO, a small, adorable robot child, like a lively nine-year-old girl: a high, light, clear and sparkling young voice; the hero of an animated film, never an announcer and never an adult' },
  boy: { voice: 'Puck', lift: 1.14, who: 'a twelve-year-old Kazakh schoolboy, natural and lively' }, girl: { voice: 'Leda', lift: 1.12, who: 'an eleven-year-old Kazakh schoolgirl, natural and warm' },
  teen: { voice: 'Puck', lift: 1.02, who: 'a seventeen-year-old Kazakh student, natural, a little tired' }, man: { voice: 'Charon', lift: 1, who: 'a smooth adult stranger who tries to sound friendly and official, slightly too sweet' },
  woman: { voice: 'Kore', lift: 1, who: 'a kind Kazakh mother and teacher in her thirties, calm and caring' },
};
const MOOD = { joy: 'bursting with joy, bouncing with excitement', happy: 'cheerful and warm, telling a story to a friend', proud: 'proud and delighted, as if a best friend has just won', wow: 'wide-eyed surprise, a tiny gasp', calm: 'soft, friendly and clear, explaining something important simply', think: 'curious and mysterious, slower, inviting the listener to think', sad: 'worried and caring, then hopeful' };
const SAY = [['CyberQuest', 'Сайбер Квест'], ['NEXO', 'Нексо'], ['«', ''], ['»', '']];
const spoken = text => SAY.reduce((t, [a, b]) => t.replaceAll(a, b), text), used = { in: 0, out: 0 };
const notes = l => `# AUDIO PROFILE\nThe speaker is ${CAST[l.who].who}.\n\n### DIRECTOR'S NOTES\nLanguage: Kazakh, native pronunciation, living conversational intonation.\nActing: ${l.act ?? MOOD[l.mood] ?? MOOD.happy}. Real feeling on the important words, small natural pauses between sentences.\nPace: calm and clear for a pupil; every word to the very end.\nSpeak ONLY the transcript below, exactly as written. Do not read these notes, headings or any English words.\n\n#### TRANSCRIPT\n${spoken(l.v)}`;
const TAKES = path.join(WORK, 'takes.json'), takes = fs.existsSync(TAKES) ? JSON.parse(fs.readFileSync(TAKES, 'utf8')) : {}, idOf = l => crypto.createHash('sha1').update([CAST[l.who].voice, notes(l)].join('|')).digest('hex').slice(0, 16);
const voiceFile = l => path.join(WORK, 'voice', crypto.createHash('sha1').update([CAST[l.who].voice, CAST[l.who].lift, notes(l), l.take ?? takes[idOf(l)] ?? 0].join('|')).digest('hex').slice(0, 16) + '.pcm');
async function record(l) {
  const env = voiceTools.readEnv(); if (!env.GEMINI_API_KEY) throw new Error('Gemini кілті жоқ');
  const d = await voiceTools.gemini(env.AYU_TTS_MODEL, { contents: [{ role: 'user', parts: [{ text: notes(l) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: CAST[l.who].voice } } } } }, env.GEMINI_API_KEY, 90000);
  const sound = d.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data; if (!sound) throw new Error('no audio'); used.in += d.usageMetadata?.promptTokenCount ?? 0; used.out += d.usageMetadata?.candidatesTokenCount ?? 0;
  const pcm = voiceTools.cleanSpeech(Buffer.from(sound, 'base64')), seconds = pcm.length / 48000, letters = spoken(l.v).length; if (seconds < letters / 28 || seconds > letters / 6.5 + 2) throw new Error(`odd length ${seconds.toFixed(1)} s for ${letters} letters`);
  const lift = CAST[l.who].lift; return voiceTools.run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', `asetrate=${Math.round(24000 * lift)},aresample=48000:resampler=swr,atempo=${(1 / lift * 1.02).toFixed(4)},highpass=f=95,treble=g=2:f=6500,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000`, '-f', 's16le', '-ac', '1', 'pipe:1'], pcm);
}
async function voices(list) {
  const queue = list.flatMap(f => f.lines.map(l => ({ l, f }))).filter(({ l }) => !fs.existsSync(voiceFile(l))); console.log('voices to record:', queue.length); let made = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {for (let next; (next = queue.shift());) for (let n = 0; ; n++) try {fs.writeFileSync(voiceFile(next.l), await record(next.l)); made++; break;} catch (e) {console.log(`  ${next.f.key}: ${e.message.slice(0, 140)}`); if (n === 4) throw e; await wait(4000 * (n + 1));}}));
  if (made) console.log(`recorded ${made}; tokens ${used.in} in, ${used.out} out`);
}

const plain = t => spoken(t).toLowerCase().replace(/wi-fi/g, 'вайфай').replace(/[^\p{L}]/gu, '');
const far = (a, b) => {let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) {const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next;} return row[b.length];};
async function hear(l) {
  const env = voiceTools.readEnv(), mp3 = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', voiceFile(l), '-ar', '24000', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1e8 }).stdout;
  const ask = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mpeg', data: mp3.toString('base64') } }, { text: 'Transcribe this Kazakh speech exactly, word for word, in Kazakh Cyrillic letters only. JSON: {"text": "..."}' }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } };
  for (let n = 0; n < 4; n++) try {const r = JSON.parse((await voiceTools.gemini(env.AYU_MODEL, ask, env.GEMINI_API_KEY, 60000)).candidates[0].content.parts.map(p => p.text ?? '').join('')), text = plain(l.v); return { miss: far(text, plain(r.text ?? '')) / text.length, text: r.text };} catch {await wait(4000 * (n + 1));} return null;
}
async function listen(list) { // what is not clear is recorded again, the clearest take stays
  const queue = list.flatMap(f => f.lines.map((l, n) => ({ l, n, f })));
  await Promise.all(Array.from({ length: 4 }, async () => {for (let x; (x = queue.shift());) {const { l } = x, id = idOf(l); let best = await hear(l), keep = takes[id] ?? 0, text = best?.text; for (let take = keep + 1, n = 0; best && best.miss > .12 && n < 3; n++, take++) {const other = { ...l, take }; try {fs.writeFileSync(voiceFile(other), await record(other));} catch {continue;} const r = await hear(other); if (r && r.miss < best.miss) {best = r; keep = take; text = r.text;}} if (keep) {takes[id] = keep; fs.writeFileSync(TAKES, JSON.stringify(takes));} if (!best || best.miss > .1) console.log(best ? (best.miss * 100).toFixed(0) + '%' : '??', x.f.key, x.n, '·', l.v, '→', text);}}));
  console.log(`listened; tokens for new takes ${used.in} in, ${used.out} out`);
}

// ------------------------------------------------------------------ timeline and sound
const sound = file => {const b = fs.readFileSync(file); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1);};
function timeline(film) {
  let t = 1.1; const lines = film.lines.map(l => {
    const pcm = fs.existsSync(voiceFile(l)) ? sound(voiceFile(l)) : new Int16Array(RATE * l.v.length / 13), step = RATE / FPS, env = []; if (l.wait) t += l.wait;
    for (let i = 0; i < pcm.length; i += step) {let e = 0; const to = Math.min(pcm.length, i + step); for (let k = i | 0; k < to; k++) e += pcm[k] * pcm[k]; env.push(Math.sqrt(e / step) / 32768);}
    const top = Math.max(.02, ...env), start = t, end = t + pcm.length / RATE; t = end + (l.gap ?? .42) + (l.count ?? 0) + (l.count ? .3 : 0); return { ...l, start, end, env: env.map(v => +Math.min(1, (v / top) ** .7).toFixed(2)), pcm };
  });
  return { key: film.key, group: GROUP[film.key.split('/')[0]], room: film.room, ...ROOMS[film.room], length: +(t + 1.9).toFixed(3), lines };
}
const spread = (list, l, from = .1, to = .85) => list.map((i, k) => l.start + (l.end - l.start) * (from + (to - from) * k / list.length)), late = l => l.show ? [Math.max(.5, l.when ?? 0), .95] : [l.when ?? .12, .9];
function mix(tl) {
  const n = Math.round(tl.length * RATE), L = new Float32Array(n), R = new Float32Array(n), duck = new Float32Array(n).fill(1);
  const tone = (t, f, len, vol, { pan = 0, attack = .005, shape = 1.6, harm = [1, .35, .12] } = {}) => {const a = Math.round(t * RATE), m = Math.round(len * RATE); for (let i = 0; i < m && a + i < n; i++) {if (a + i < 0) continue; const u = i / RATE, e = Math.min(1, u / attack) * (1 - i / m) ** shape; let s = 0; harm.forEach((h, k) => {s += h * Math.sin(2 * Math.PI * f * (k + 1) * u);}); s *= e * vol; L[a + i] += s * (1 - pan); R[a + i] += s * (1 + pan);}};
  const noise = (t, len, vol, rise) => {const a = Math.round(t * RATE), m = Math.round(len * RATE); let y = 0, seed = 12345; for (let i = 0; i < m && a + i < n; i++) {seed = (seed * 16807) % 2147483647; const u = i / m, e = rise ? Math.sin(Math.PI * u) ** 2 : (1 - u) ** 2, c = .02 + .16 * (rise ? u : 1 - u); y += c * (seed / 1073741823 - 1 - y); const p = (u - .5) * .8; L[a + i] += y * e * vol * (1 - p); R[a + i] += y * e * vol * (1 + p);}};
  // a quiet musical floor: soft chords and a music-box figure that never repeats bar for bar
  const key = { primary: 1, middle: 0.9439, upper: 0.8409 }[tl.key.split('/')[0]], CH = [[220, 261.63, 329.63, 493.88], [174.61, 261.63, 349.23, 440], [261.63, 329.63, 392, 493.88], [196, 293.66, 392, 440]], bar = tl.key.startsWith('primary') ? 3 : 3.6;
  for (let t = 0, b = 0; t < tl.length - 1; t += bar, b++) {const c = CH[b % 4]; c.forEach((f, i) => tone(t - .3, f * key / 2, bar + 1.2, .011, { pan: i * .3 - .45, attack: 1.1, shape: 1, harm: [1, .4, .22, .08] })); tone(t, c[0] * key / 2, bar, .016, { attack: .06, harm: [1, .2] }); for (let s = 0; s < 6; s++) if ((b * 7 + s * 5) % 8 < 5) tone(t + s * bar / 6, c[(s * 3 + b) % 4] * key * 2, 1.5, .0085, { pan: (s % 2 ? .5 : -.5), shape: 3, harm: [1, .1, .18] });}
  for (const l of tl.lines) {const a = Math.round(l.start * RATE); for (let i = -RATE * .25 | 0; i < l.pcm.length + RATE * .5; i++) {const k = a + i; if (k < 0 || k >= n) continue; const d = i < 0 ? 1 + i / (RATE * .25) : i > l.pcm.length ? 1 - (i - l.pcm.length) / (RATE * .5) : 1; duck[k] = Math.min(duck[k], 1 - .62 * d);}}
  for (let i = 0; i < n; i++) {const edge = Math.min(1, i / RATE / 1.5, (n - i) / RATE / 2); L[i] *= duck[i] * edge * 1.7; R[i] *= duck[i] * edge * 1.7;}
  tl.lines.forEach((l, i) => { // small sounds that belong to what is seen
    if (l.b && i) noise(l.start - .2, .7, .16, true); for (const t of spread(l.show ?? [], l)) tone(t, 880, .16, .035, { harm: [1, .2] }); for (const t of spread(l.mark ?? [], l, ...late(l))) {tone(t, 311, .22, .05, { harm: [1, .5, .3] }); tone(t + .09, 233, .3, .05, { harm: [1, .5, .3] });} for (const t of spread(l.good ?? [], l, ...late(l))) {tone(t, 784, .3, .04); tone(t + .09, 1175, .4, .04);}
    if (l.count) for (let s = 0; s < l.count; s++) tone(l.end + s, s === l.count - 1 ? 1175 : 587, .12, .06, { harm: [1, .1] }); if (l.answer) [523, 659, 784, 1047].forEach((f, k) => tone(l.start + .15 + k * .09, f, .6, .045));
    const a = Math.round(l.start * RATE); for (let k = 0; k < l.pcm.length && a + k < n; k++) {const v = l.pcm[k] / 32768 * .95; L[a + k] += v; R[a + k] += v;}
  });
  const out = Buffer.alloc(n * 4); for (let i = 0; i < n; i++) {out.writeInt16LE(Math.round(Math.tanh(L[i]) * 32000), i * 4); out.writeInt16LE(Math.round(Math.tanh(R[i]) * 32000), i * 4 + 2);} return out;
}
const stamp = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`;
function captions(tl) { // at most two rows of 42 letters, broken where a sentence or a phrase ends
  const fold = words => {const rows = ['']; for (const w of words) {const i = rows.length - 1; if (rows[i] && (rows[i] + ' ' + w).length > 42) rows.push(w); else rows[i] += (rows[i] && ' ') + w;} return rows;};
  const cues = [];
  for (const l of tl.lines) {
    const parts = []; let now = [];
    for (const w of l.v.split(' ')) {
      if (fold([...now, w]).length > 2) {const cut = now.findLastIndex((x, i) => i > now.length / 2 && /[,:;–]$/.test(x)); const rest = cut > 0 ? now.splice(cut + 1) : []; parts.push(now); now = rest;}
      now.push(w); if (/[.!?]$/.test(w) && now.join(' ').length > 24) {parts.push(now); now = [];}
    }
    if (now.length) {const last = parts.at(-1); if (last && fold([...last, ...now]).length <= 2) last.push(...now); else parts.push(now);}
    let t = l.start; for (const p of parts) {const len = (l.end - l.start) * (p.join(' ').length + 1) / (l.v.length + 1); cues.push([t, t + len, fold(p).join('\n')]); t += len;}
  }
  return 'WEBVTT\n\n' + cues.map(([a, b, t]) => `${stamp(a)} --> ${stamp(b)}\n${t}\n`).join('\n');
}

// ------------------------------------------------------------------ a browser that draws
const TYPE = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
async function studio(run) {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'POST') {const file = path.join(WORK, 'raw', path.basename(p) + '.h264'); req.pipe(fs.createWriteStream(file, { flags: 'a' })).on('finish', () => res.end('ok')); return;}
    const file = p === '/film/' ? path.join(HERE, 'film.html') : p.startsWith('/film/data/') ? path.join(WORK, 'data', path.basename(p)) : p.startsWith('/film/') ? path.join(HERE, path.basename(p)) : p.startsWith('/static/') ? path.join(STATIC, p.slice(8)) : '';
    if (!file || !fs.existsSync(file)) {res.writeHead(404); res.end(); return;} res.writeHead(200, { 'Content-Type': TYPE[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(file).pipe(res);
  }).listen(PORT, '127.0.0.1');
  const debug = PORT + 1400, chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [`--remote-debugging-port=${debug}`, `--user-data-dir=${fs.mkdtempSync(path.join(os.tmpdir(), 'cq-film-'))}`, '--headless=new', '--no-first-run', '--no-default-browser-check', '--no-proxy-server', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
  try {
    let ws; for (let i = 0; i < 60 && !ws; i++) {await wait(250); try {const page = (await (await fetch(`http://127.0.0.1:${debug}/json`)).json()).find(t => t.type === 'page'); if (page) ws = new WebSocket(page.webSocketDebuggerUrl);} catch { /* not up yet */ }}
    await new Promise(r => ws.addEventListener('open', r, { once: true })); let id = 0; const waiting = new Map();
    ws.addEventListener('message', e => {const m = JSON.parse(e.data); if (m.id) {waiting.get(m.id)?.(m); waiting.delete(m.id);} else if (m.method === 'Runtime.exceptionThrown') console.log('page:', m.params.exceptionDetails.exception?.description?.slice(0, 600) ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('page:', m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 400));});
    const send = (method, params = {}) => new Promise(r => {waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params }));}), js = async code => {const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.slice(0, 600) ?? 'page error'); return r.result?.result?.value;};
    await send('Page.enable'); await send('Runtime.enable');
    const open = async key => {await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/film/?film=${name(key)}` }); for (let i = 0; i < 120; i++) {await wait(250); if (await js('return document.title === "ready"').catch(() => false)) return;} throw new Error('the film page did not open');};
    await run({ js, open });
  } finally {chrome.kill(); server.close(); server.closeAllConnections?.();}
}

const run = (...a) => {const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) throw new Error(r.stderr); return r;};
const soundtrack = (pcm, m4a) => run('-f', 's16le', '-ar', '48000', '-ac', '2', '-i', pcm, '-af', 'alimiter=limit=0.9:level=disabled', '-c:a', 'aac', '-b:a', '128k', m4a);
const publish = (tl, id, tmp) => {
  const bytes = fs.readFileSync(tmp), revision = crypto.createHash('sha1').update(bytes).digest('hex').slice(0, 10); fs.copyFileSync(tmp, path.join(OUT, id + '.mp4')); poster(id); fs.writeFileSync(path.join(OUT, id + '.vtt'), captions(tl));
  const file = path.join(OUT, 'index.json'), index = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; index[tl.key] = { file: id + '.mp4', captions: id + '.vtt', revision, duration: Math.floor(tl.length), chapters: tl.lines.filter(l => l.c).map(l => ({ glyph: 'play', title: l.c, start: +l.start.toFixed(1) })) }; fs.writeFileSync(file, JSON.stringify(index, null, 1)); return bytes.length;
};
const poster = id => spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', '5', '-i', path.join(OUT, id + '.mp4'), '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '4', path.join(OUT, id + '.jpg')]);
if (has('posters')) for (const k of wanted) if (fs.existsSync(path.join(OUT, name(k) + '.mp4'))) poster(name(k));
const list = wanted.map(k => ({ ...films[k], lines: films[k].lines.map(l => ({ who: 'nexo', mood: 'happy', ...l })) }));
if (has('check')) {for (const f of list) {const letters = f.lines.reduce((s, l) => s + l.v.length, 0); console.log(f.key, f.lines.length, 'lines', letters, 'letters ≈', Math.round(letters / 13.5 + f.lines.length * .42 + 8), 's'); for (const l of f.lines) if (!CAST[l.who]) console.log('  ? voice', l.who);}}
if (has('voice') || has('render')) await voices(list);
if (has('hear')) await listen(list);
if (has('captions')) for (const f of list) fs.writeFileSync(path.join(OUT, name(f.key) + '.vtt'), captions(timeline(f)));
if (has('sound')) for (const f of list) { // a new soundtrack under the finished picture
  const tl = timeline(f), id = name(f.key), pcm = path.join(WORK, 'raw', id + '.s.pcm'), m4a = path.join(WORK, 'raw', id + '.s.m4a'), tmp = path.join(WORK, 'raw', id + '.s.mp4'); fs.writeFileSync(pcm, mix(tl)); soundtrack(pcm, m4a);
  run('-i', path.join(OUT, id + '.mp4'), '-i', m4a, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', tmp); console.log(id, 'sound', (publish(tl, id, tmp) / 1e6).toFixed(1), 'MB'); for (const x of [pcm, m4a, tmp]) fs.rmSync(x);
}
if (has('still') || opt('still') || has('render')) {
  const tls = list.map(f => {const tl = timeline(f); fs.writeFileSync(path.join(WORK, 'data', name(f.key) + '.json'), JSON.stringify({ ...tl, lines: tl.lines.map(({ pcm, ...l }) => l) })); return tl;});
  await studio(async ({ js, open }) => {
    for (const tl of tls) {
      const id = name(tl.key); await open(tl.key);
      if (!has('render')) {const times = opt('still') ? opt('still').split(',').map(Number) : tl.lines.filter(l => l.start < tl.length).map(l => +(l.end + (l.count ? l.count * .5 : .1)).toFixed(1)); for (const t of times) {fs.writeFileSync(path.join(WORK, 'still', `${id}-${String(Math.round(t * 10)).padStart(4, '0')}.jpg`), Buffer.from((await js(`return film.still(${t})`)).split(',')[1], 'base64'));} console.log(id, tl.length.toFixed(1), 's', times.length, 'stills'); continue;}
      const raw = path.join(WORK, 'raw', id + '.h264'); fs.rmSync(raw, { force: true }); const done = await js('return film.render()'), wav = path.join(WORK, 'raw', id + '.pcm'); fs.writeFileSync(wav, mix(tl)); const tmp = path.join(WORK, 'raw', id + '.mp4');
      const go = (...a) => {const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) throw new Error(r.stderr); return r;}, m4a = path.join(WORK, 'raw', id + '.m4a');
soundtrack(wav, m4a);
      go('-r', String(FPS), '-f', 'h264', '-i', raw, '-i', m4a, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-tune', 'animation', '-g', '90', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', tmp); fs.rmSync(m4a);
      const probe = spawnSync(ffmpeg, ['-hide_banner', '-i', tmp, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, level = probe.match(/mean_volume: (\S+)/)?.[1]; if (!level || Number(level) < -35) throw new Error('the film has no sound: ' + level);
      const size = publish(tl, id, tmp); for (const f of [raw, wav, tmp]) fs.rmSync(f);
      console.log(id, `${tl.length.toFixed(1)} s film, ${done.frames} frames in ${done.seconds.toFixed(0)} s, ${(size / 1e6).toFixed(1)} MB, sound ${level} dB`);
    }
  });
}
process.exit(0);

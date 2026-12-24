// Records the 3D game's voice lines with Gemini TTS (owner approved, 2026-12-12; limit $1.5), one WAV per line.
//   node tools/voice/gemini.mjs                 → every line of content/voice/script.json
//   node tools/voice/gemini.mjs --only <id>...  → only these lines
//   node tools/voice/gemini.mjs --dry           → show the prompts, no calls
// The cast (voice + character profile) is content/voice/cast.json → characters[].gemini; the line's mood
// becomes the director's note. The spoken text is the same normalisation generate.py uses (numbers in words,
// Latin names in Kazakh letters), written by tools/voice/norm.py into .cache/voice-norm.json first.
// Every take is heard back (gemini-3.5-flash) and compared letter by letter; a wrong take is recorded again (best of 3).
// Output: assets-src/voice-gemini/<id>.wav (24 kHz mono) + manifest.json; then generate.py builds public/voice/<id>.ogg.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readEnv } from '../site-api.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const OUT = path.join(ROOT, 'assets-src', 'voice-gemini');
const MODEL = 'gemini-3.8-flash-tts', CHECK_MODEL = 'gemini-3.5-flash';
const API = { studio: 'https://generativelanguage.googleapis.com/v1beta', vertex: 'https://aiplatform.googleapis.com/v1/publishers/google' };
const LIMIT_USD = 1.5;

const MOOD = {
  neutral: 'Natural and engaged, like a good animated series.',
  happy: 'Happy and warm, a real smile in the voice.',
  angry: 'Angry and tense, sharp and forceful, but every word clear.',
  sad: 'Sad and quiet, heavy-hearted, with soft pauses.',
  surprised: 'Surprised and amazed, lively and quick.',
  thinking: 'Thoughtful, figuring something out, with small natural pauses.',
  afraid: 'Frightened and urgent, breathless, a little shaky.',
  mocking: 'Mocking and sly, theatrical, enjoying the moment.',
  proud: 'Proud and confident, uplifting.',
};

function prompt(c, L, say) {
  const mood = MOOD[L.mood] || MOOD.neutral;
  return `# AUDIO PROFILE\n${c.gemini.profile}\n\n### DIRECTOR'S NOTES\nLanguage: Kazakh, natural native pronunciation and intonation.\nAudience: children and teenagers playing a story game; real acting, full of emotion.\nEmotion: ${mood}\nSay every word to the very end, the last word as clearly as the first.\nSpeak ONLY the transcript below, exactly as written. Do not read these notes or headings.\n\n#### TRANSCRIPT\n${say}`;
}

async function call(model, body, env, ms) {
  const vertex = env.AYU_ENDPOINT === 'vertex', key = env.GEMINI_API_KEY;
  const url = `${vertex ? API.vertex : API.studio}/models/${model}:generateContent${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data?.error?.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
  return data;
}
async function tts(text, voiceName, env) {
  const data = await call(MODEL, { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } }, env, 90000);
  const b64 = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
  if (!b64) throw new Error('no audio in the answer');
  return { pcm: Buffer.from(b64, 'base64'), usage: data.usageMetadata || {} };
}
async function hear(wavBuf, env) {
  const data = await call(CHECK_MODEL, { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: wavBuf.toString('base64') } }, { text: 'Write down exactly what is said in this Kazakh audio, word for word, in Kazakh Cyrillic. Output only the transcript.' }] }] }, env, 60000);
  return { text: (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim(), usage: data.usageMetadata || {} };
}

// trims silence at both ends and stray blips after the speech (same as tools/film-voices.mjs)
function clean(pcm, rate = 24000) {
  const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2)), win = Math.round(rate * 0.02), n = Math.floor(x.length / win);
  if (n < 10) return pcm;
  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * win; k < (i + 1) * win; k++) e += x[k] * x[k]; rms[i] = Math.sqrt(e / win); }
  const thr = Math.max(200, 0.02 * Math.max(...rms)), segs = [];
  for (let i = 0; i < n;) { if (rms[i] < thr) { i++; continue; } let j = i; while (j < n && rms.subarray(j, Math.min(n, j + 5)).some(v => v >= thr)) j++; segs.push([i, j]); i = j; }
  if (!segs.length) return pcm;
  while (segs.length > 1 && segs.at(-1)[1] - segs.at(-1)[0] < 6 && segs.at(-1)[0] - segs.at(-2)[1] >= 8) segs.pop(); // only clicks: a short last word («Кеттік!») stays
  const start = Math.max(0, segs[0][0] * win - Math.round(rate * 0.05)), end = Math.min(x.length, segs.at(-1)[1] * win + Math.round(rate * 0.35));
  const out = Int16Array.from(x.subarray(start, end)), fade = Math.min(Math.round(rate * 0.02), out.length >> 2);
  for (let k = 0; k < fade; k++) { const g = k / fade; out[k] = Math.round(out[k] * g); out[out.length - 1 - k] = Math.round(out[out.length - 1 - k] * g); }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}
const wav = (pcm, rate = 24000) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const letters = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/^(ха)+|^(хм)+|^ах/u, '');
function lcs(a, b) { let prev = new Uint16Array(b.length + 1), cur = new Uint16Array(b.length + 1); for (let i = 1; i <= a.length; i++) { for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); [prev, cur] = [cur, prev]; cur.fill(0); } return prev[b.length]; }
function score(said, heard, written) {
  const h = letters(heard); let best = null;
  for (const want of [letters(said), letters(written)]) {
    const l = lcs(want, h), recall = l / Math.max(1, want.length), extra = (h.length - l) / Math.max(1, want.length);
    if (!best || recall - extra > best.recall - best.extra) best = { recall: +recall.toFixed(2), extra: +extra.toFixed(2) };
  }
  return { ...best, ok: best.recall >= 0.88 && best.extra <= 0.2, rank: best.recall - best.extra };
}

const args = process.argv.slice(2), dry = args.includes('--dry');
const redo = new Set(args.includes('--redo') ? args.slice(args.indexOf('--redo') + 1).filter(a => !a.startsWith('--')) : []);
const only = args.includes('--only') ? new Set(args.slice(args.indexOf('--only') + 1).filter(a => !a.startsWith('--'))) : null;
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'voice', 'script.json'), 'utf8'));
const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'voice', 'cast.json'), 'utf8'));
execFileSync('python', [path.join(ROOT, 'tools', 'voice', 'norm.py')], { stdio: 'inherit' });
const norm = JSON.parse(fs.readFileSync(path.join(ROOT, '.cache', 'voice-norm.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const manifestFile = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { model: MODEL, lines: {} };
manifest.spentBefore = manifest.spentUsd || 0; // the running total over all runs (the approved limit counts them all)
const env = readEnv();
if (!dry && !env.GEMINI_API_KEY) { console.error('No GEMINI_API_KEY in .env.local'); process.exit(1); }
let made = 0, skipped = 0, inTok = 0, outTok = 0, chkIn = 0, chkOut = 0; const failed = [], doubtful = [];
const usd = () => inTok / 1e6 * 0.5 + outTok / 1e6 * 9 + chkIn / 1e6 * 0.5 + chkOut / 1e6 * 3; // December 2026 paid price, generous

for (const L of script.lines) {
  if (only && !only.has(L.id)) continue;
  const c = cast.characters.find(ch => L.who.startsWith(ch.who));
  if (!c?.gemini) { skipped++; continue; }
  const say = norm[L.id], p = prompt(c, L, say);
  const hash = crypto.createHash('sha1').update([MODEL, c.gemini.voice, p].join('|')).digest('hex').slice(0, 10);
  const file = path.join(OUT, L.id + '.wav');
  if (manifest.lines[L.id]?.hash === hash && fs.existsSync(file) && !redo.has(L.id)) { skipped++; continue; }
  if (dry) { console.log(L.id, L.who, c.gemini.voice, L.mood, '|', say); continue; }
  if (manifest.spentBefore + usd() > LIMIT_USD) { console.log(`stop: the approved limit $${LIMIT_USD} is reached`); break; }
  let best = null;
  if (redo.has(L.id) && manifest.lines[L.id]?.hash === hash && fs.existsSync(file)) best = { buf: fs.readFileSync(file), seconds: manifest.lines[L.id].seconds, check: manifest.lines[L.id].check, old: true };
  for (let take = 1; take <= 3 && !(best?.check.ok && !best.old) && !(best?.check.ok && take > 1); take++) {
    for (let attempt = 1; ; attempt++) {
      try {
        const { pcm, usage } = await tts(p, c.gemini.voice, env), out = clean(pcm), buf = wav(out);
        inTok += usage.promptTokenCount || 0; outTok += usage.candidatesTokenCount || 0;
        const h = await hear(buf, env); chkIn += h.usage.promptTokenCount || 0; chkOut += h.usage.candidatesTokenCount || 0;
        const cand = { buf, seconds: out.length / 48000, check: { heard: h.text, ...score(say, h.text, L.text) } };
        if (!best || cand.check.rank > best.check.rank) best = cand;
        console.log(`${cand.check.ok ? '✓' : '⚠'} ${L.id} ${L.who.slice(0, 12)} take ${take}: ${cand.seconds.toFixed(1)}s recall ${cand.check.recall} extra ${cand.check.extra}`);
        break;
      } catch (e) {
        const wait = e.status === 429 ? 20000 * attempt : 4000 * attempt;
        if (attempt >= 5 || (e.status && e.status < 500 && e.status !== 429)) { console.log(`✗ ${L.id}: ${e.message.slice(0, 160)}`); break; }
        console.log(`… ${L.id}: ${e.status || ''} ${e.message.slice(0, 80)} — retry in ${wait / 1000}s`); await sleep(wait);
      }
    }
  }
  if (!best) { failed.push(L.id); continue; }
  fs.writeFileSync(file, best.buf); made++;
  manifest.lines[L.id] = { who: L.who, voice: c.gemini.voice, mood: L.mood, text: L.text, say, hash, seconds: +best.seconds.toFixed(2), check: best.check };
  if (!best.check.ok) doubtful.push(L.id);
  manifest.spentUsd = +((manifest.spentBefore ?? manifest.spentUsd ?? 0) + usd()).toFixed(4);
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
}
console.log(`\nrecorded ${made}, already had ${skipped}, failed ${failed.length}${failed.length ? ' (' + failed.join(', ') + ')' : ''}, doubtful ${doubtful.length}${doubtful.length ? ' (' + doubtful.join(', ') + ')' : ''}`);
console.log(`tts tokens: in ${inTok}, out ${outTok}; check tokens: in ${chkIn}, out ${chkOut} → ≈ $${usd().toFixed(3)}`);

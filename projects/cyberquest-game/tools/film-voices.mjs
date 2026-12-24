// Records the voices for my 15 lesson films (docs/V54-LESSON-FILMS-KZ.md) with Gemini TTS, one WAV per line.
//   node tools/film-voices.mjs            → every film
//   node tools/film-voices.mjs P1 M2      → only these films
//   node tools/film-voices.mjs --dry      → parse and show what would be recorded, no calls
// The key is read from .env.local (never printed). A line is recorded once: the file name carries a hash of the
// text + voice + directions, so re-running skips everything already done and only pays for changed lines.
// Output: video/films/voice/{FILM}/{nn}-{speaker}.wav (24 kHz mono) + video/films/voice/manifest.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readEnv } from './site-api.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCRIPT = path.join(ROOT, 'docs', 'V54-LESSON-FILMS-KZ.md');
const OUT = path.join(ROOT, 'video', 'films', 'voice');
const MODEL = 'gemini-3.8-flash-tts';
const API = { studio: 'https://generativelanguage.googleapis.com/v1beta', vertex: 'https://aiplatform.googleapis.com/v1/publishers/google' };

// who speaks how (English notes: the model follows them better); the transcript itself is Kazakh
const CAST = {
  AYU: { id: 'ayu', voice: 'Leda', profile: 'AYU, a kind and lively little robot study buddy with a bright, young, friendly voice.' },
  KAI: { id: 'kai', voice: 'Puck', profile: 'KAI, a confident teenage team leader, warm and energetic.' },
  AIKO: { id: 'aiko', voice: 'Kore', profile: 'AIKO, a sharp young detective girl, clear, focused and smart.' },
  REN: { id: 'ren', voice: 'Charon', profile: 'REN, a calm, thoughtful young data analyst who explains things in a measured way.' },
  YUNA: { id: 'yuna', voice: 'Aoede', profile: 'YUNA, an energetic, cheerful young engineer girl who loves building things.' },
  MASK: { id: 'mask', voice: 'Fenrir', profile: 'MASK, a theatrical cyber-villain: cold, sly and mocking, with dramatic pauses.' },
  'ДАМИР': { id: 'damir', voice: 'Orus', profile: 'a smooth, polite, very convincing phone scammer pretending to be a bank security officer.' },
  'КАПИТАН АРМАН': { id: 'arman', voice: 'Iapetus', profile: 'Captain Arman, a calm, trustworthy and authoritative police officer.' },
};
const COHORT = {
  P: 'Audience: young children (ages 7–10). Cartoon energy, warm and very clear, slightly slower than usual.',
  M: 'Audience: teenagers (ages 11–15). Engaging, natural and lively, like a good animated series.',
  U: 'Audience: older teens (ages 16–17). Natural, realistic film acting, respectful and grounded, no cartoon exaggeration.',
};
const VILLAIN = { P: 'Playfully villainous, like a cartoon baddie; never truly frightening for small children.', M: 'Menacing but stylish, like an anime villain.', U: 'Cold and quietly menacing, like a thriller villain.' };

// how the Latin words and numbers are said in Kazakh speech
const SAY = [
  [/AYU/g, 'Аю'], [/SMS-код/g, 'эс-эм-эс код'], [/SMS/g, 'эс-эм-эс'], [/2FA/g, 'ту-эф-эй'], [/Zip немесе exe/g, 'зип немесе экзе'],
  [/SIM-карта/g, 'сим-карта'], [/QR-код/g, 'кью-ар код'], [/Wi-Fi/g, 'вай-фай'], [/deepfake/g, 'дипфейк'],
  [/credential stuffing/g, 'креденшл стаффинг'], [/passkey/g, 'пасски'], [/"l" әрпінің орнына "1" цифры/g, '"эл" әрпінің орнына "бір" цифры'],
  [/102-ге/g, 'жүз екіге'], [/"123456"/g, '"бір, екі, үш, төрт, бес, алты"'],
];
const spoken = t => SAY.reduce((s, [a, b]) => s.replace(a, b), t);

function parse() {
  const md = fs.readFileSync(SCRIPT, 'utf8'), films = [];
  let film = null, n = 0;
  for (const line of md.split(/\r?\n/)) {
    const h = /^## ([PMU]\d) · /.exec(line);
    if (h) { film = { id: h[1], lines: [] }; films.push(film); n = 0; continue; }
    if (!film || !line.startsWith('🎙')) continue;
    const m = /^🎙\s*«?([^:(«»]+?)»?\s*(\(([^)]*)\))?\s*:\s*«(.*)»\s*$/.exec(line);
    if (!m) throw new Error('cannot parse: ' + line);
    const who = m[1].trim(), cast = CAST[who];
    if (!cast) throw new Error('no voice for ' + who);
    film.lines.push({ n: ++n, who, cast, note: m[3] || '', text: m[4], say: spoken(m[4]) });
  }
  return films;
}

function prompt(film, line) {
  const c = film.id[0], villain = line.who === 'MASK' ? ' ' + VILLAIN[c] : '';
  const mood = /жауап/.test(line.note) ? ' This line reveals the right answer: upbeat and praising.' : /[!?]/.test(line.text) ? ' Expressive, with natural emotion.' : '';
  return `# AUDIO PROFILE\n${line.cast.profile}\n\n### DIRECTOR'S NOTES\nLanguage: Kazakh, natural native pronunciation and intonation.\n${COHORT[c]}${villain}${mood}\nSay every word to the very end, the last word as clearly as the first.\nSpeak ONLY the transcript below, exactly as written. Do not read these notes or headings.\n\n#### TRANSCRIPT\n${line.say}`;
}

async function tts(text, voiceName, env) {
  const vertex = env.AYU_ENDPOINT === 'vertex', key = env.GEMINI_API_KEY;
  const url = `${vertex ? API.vertex : API.studio}/models/${MODEL}:generateContent${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const body = { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } };
  const r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data?.error?.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
  const b64 = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
  if (!b64) throw new Error('no audio in the answer');
  return { pcm: Buffer.from(b64, 'base64'), usage: data.usageMetadata || {} };
}

// trims silence at both ends and stray blips after the speech (same approach as AYU's voice on the site)
function clean(pcm, rate = 24000) {
  const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2)), win = Math.round(rate * 0.02), n = Math.floor(x.length / win);
  if (n < 10) return pcm;
  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * win; k < (i + 1) * win; k++) e += x[k] * x[k]; rms[i] = Math.sqrt(e / win); }
  const thr = Math.max(200, 0.02 * Math.max(...rms)), segs = [];
  for (let i = 0; i < n;) { if (rms[i] < thr) { i++; continue; } let j = i; while (j < n && rms.subarray(j, Math.min(n, j + 5)).some(v => v >= thr)) j++; segs.push([i, j]); i = j; }
  if (!segs.length) return pcm;
  while (segs.length > 1 && segs.at(-1)[1] - segs.at(-1)[0] < 10 && segs.at(-1)[0] - segs.at(-2)[1] >= 5) segs.pop();
  const start = Math.max(0, segs[0][0] * win - Math.round(rate * 0.05)), end = Math.min(x.length, segs.at(-1)[1] * win + Math.round(rate * 0.35));
  const out = Int16Array.from(x.subarray(start, end)), fade = Math.min(Math.round(rate * 0.02), out.length >> 2);
  for (let k = 0; k < fade; k++) { const g = k / fade; out[k] = Math.round(out[k] * g); out[out.length - 1 - k] = Math.round(out[out.length - 1 - k] * g); }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}
const wav = (pcm, rate = 24000) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// every take is heard back (gemini-3.5-flash writes down what it hears) and compared with the line: the TTS model
// sometimes reads the director's notes aloud or drops a word, and such a take is recorded again (best of 3 kept)
const CHECK_MODEL = process.env.CHECK_MODEL || 'gemini-3.5-flash';
async function hear(wavBuf, env) {
  const vertex = env.AYU_ENDPOINT === 'vertex', key = env.GEMINI_API_KEY;
  const url = `${vertex ? API.vertex : API.studio}/models/${CHECK_MODEL}:generateContent${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const body = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: wavBuf.toString('base64') } }, { text: 'Write down exactly what is said in this Kazakh audio, word for word, in Kazakh Cyrillic. Output only the transcript.' }] }], generationConfig: { temperature: 0 } };
  const r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data?.error?.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
  return { text: (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim(), usage: data.usageMetadata || {} };
}
// compared letter by letter with spaces and punctuation removed («құпия сөз» = «құпиясөз»); the script's own spelling
// (2FA, credential stuffing) is accepted as well as the spoken one; a repeated line shows as a long extra
const letters = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/^(ха)+|^(хм)+|^ах/u, '');
function lcs(a, b) { let prev = new Uint16Array(b.length + 1), cur = new Uint16Array(b.length + 1); for (let i = 1; i <= a.length; i++) { for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); [prev, cur] = [cur, prev]; } return prev[b.length]; }
function score(said, heard, written = said) {
  const h = letters(heard);
  let best = null;
  for (const want of [letters(said), letters(written)]) {
    const l = lcs(want, h), recall = l / Math.max(1, want.length), extra = (h.length - l) / Math.max(1, want.length);
    if (!best || recall - extra > best.recall - best.extra) best = { recall: +recall.toFixed(2), extra: +extra.toFixed(2) };
  }
  return { ...best, ok: best.recall >= 0.88 && best.extra <= 0.2, rank: best.recall - best.extra };
}


const args = process.argv.slice(2), dry = args.includes('--dry'), recheck = args.includes('--recheck'), only = args.filter(a => /^[PMU]\d$/.test(a));
const films = parse().filter(f => !only.length || only.includes(f.id));
const manifestFile = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { model: MODEL, lines: {} };
if (args.includes('--rescore')) { let bad = []; for (const [k, v] of Object.entries(manifest.lines)) if (v.check) { v.check = { heard: v.check.heard, ...score(v.say, v.check.heard, v.text) }; if (!v.check.ok) bad.push(k); } fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1)); console.log('not ok:', bad.length, bad.join(' ')); process.exit(0); }
const env = readEnv();
if (!dry && !env.GEMINI_API_KEY) { console.error('No GEMINI_API_KEY in .env.local'); process.exit(1); }
let made = 0, skipped = 0, inTok = 0, outTok = 0, chkIn = 0, chkOut = 0, failed = [], doubtful = [];

for (const film of films) {
  const dir = path.join(OUT, film.id); fs.mkdirSync(dir, { recursive: true });
  for (const line of film.lines) {
    const p = prompt(film, line), hash = crypto.createHash('sha1').update([MODEL, line.cast.voice, p].join('|')).digest('hex').slice(0, 10);
    const name = `${String(line.n).padStart(2, '0')}-${line.cast.id}`, file = path.join(dir, name + '.wav'), key = `${film.id}/${name}`;
    const have = manifest.lines[key]?.hash === hash && fs.existsSync(file);
    if (have && (!recheck || manifest.lines[key].check?.ok)) { skipped++; continue; }
    if (dry) { console.log(key, line.cast.voice, '|', line.say); continue; }
    let best = null;
    if (have) { // --recheck: hear the existing take first, record again only if it is wrong
      const h = await hear(fs.readFileSync(file), env); chkIn += h.usage.promptTokenCount || 0; chkOut += h.usage.candidatesTokenCount || 0;
      best = { buf: fs.readFileSync(file), seconds: manifest.lines[key].seconds, check: { heard: h.text, ...score(line.say, h.text, line.text) }, old: true };
      if (best.check.ok) { manifest.lines[key].check = best.check; fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1)); console.log(`✓ ${key} (kept)`); skipped++; continue; }
    }
    for (let take = 1; take <= 3 && !(best?.check.ok); take++) {
      for (let attempt = 1; ; attempt++) {
        try {
          const { pcm, usage } = await tts(p, line.cast.voice, env), out = clean(pcm), buf = wav(out);
          inTok += usage.promptTokenCount || 0; outTok += usage.candidatesTokenCount || 0;
          const h = await hear(buf, env); chkIn += h.usage.promptTokenCount || 0; chkOut += h.usage.candidatesTokenCount || 0;
          const cand = { buf, seconds: out.length / 48000, check: { heard: h.text, ...score(line.say, h.text, line.text) } };
          if (!best || cand.check.rank > best.check.rank) best = cand;
          console.log(`${cand.check.ok ? '✓' : '⚠'} ${key} take ${take}: ${cand.seconds.toFixed(1)}s recall ${cand.check.recall} extra ${cand.check.extra}`);
          break;
        } catch (e) {
          const wait = e.status === 429 ? 20000 * attempt : 4000 * attempt;
          if (attempt >= 5 || (e.status && e.status < 500 && e.status !== 429)) { console.log(`✗ ${key}: ${e.message.slice(0, 160)}`); break; }
          console.log(`… ${key}: ${e.status || ''} ${e.message.slice(0, 80)} — retry in ${wait / 1000}s`); await sleep(wait);
        }
      }
    }
    if (!best) { failed.push(key); continue; }
    fs.writeFileSync(file, best.buf); if (!best.old) made++;
    const nWords = line.text.split(/\s+/).length;
    manifest.lines[key] = { film: film.id, n: line.n, who: line.who, voice: line.cast.voice, text: line.text, say: line.say, hash, seconds: +best.seconds.toFixed(2), perWord: +(best.seconds / nWords).toFixed(2), check: best.check };
    if (!best.check.ok) doubtful.push(key);
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
  }
}
const usd = inTok / 1e6 * 0.5 + outTok / 1e6 * 9 + chkIn / 1e6 * 0.5 + chkOut / 1e6 * 3; // check: flash text price, generous
console.log(`\nrecorded ${made}, already had ${skipped}, failed ${failed.length}${failed.length ? ' (' + failed.join(', ') + ')' : ''}, still doubtful ${doubtful.length}${doubtful.length ? ' (' + doubtful.join(', ') + ')' : ''}`);
console.log(`tts tokens: in ${inTok}, out ${outTok}; check tokens: in ${chkIn}, out ${chkOut} → ≈ $${usd.toFixed(3)} at the December 2026 paid price`);

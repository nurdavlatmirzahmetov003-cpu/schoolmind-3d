// AYU's server side for the CyberQuest website (used by tools/serve-site.mjs locally and later on Google Cloud):
//   POST /api/mentor        {question, cohort, lessonId, grade, history} → {mode, answer, emotion, key, lessonId, cohort}
//   POST /api/mentor/talk   {audio: base64 WAV, gender, history, …}     → {heard, answer, emotion, audio, mime} (voice chat)
//   POST /api/mentor/voice  {text, emotion}                     → {audio: base64 mp3, cues, locale, voice}
// The paid Gemini key stays here, on the server: it is read from D:\CyberQuest-Game\.env.local (git-ignored; write it
// with AYU-KEY.cmd) and never reaches the browser. Written questions get a full answer from Gemini (like an AI chat);
// the quota is guarded by a cache of every first-question answer (.cache/ayu/answers.json), 12 questions a minute per
// visitor and a daily cap for the whole site (AYU_DAILY_LIMIT, AYU_VOICE_DAILY_LIMIT). Without a key, past the cap or
// on an error AYU answers from its ready answers (shell/ayu-faq.js, ~100 questions), then from the current lesson.
// Voice: Gemini text-to-speech told the emotion in words (sad, joyful, surprised…), cached per sentence; if Gemini
// cannot (no key, cap, error) the free Kazakh neural voice (edge-tts: Aigul — woman, Daulet — man) speaks, its pitch,
// pace and volume set by the emotion. The visitor chooses a woman's or a man's voice in AYU's panel ({gender}).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'website', 'CyberQuest-v51', 'dist', 'client');
const CACHE = path.join(ROOT, '.cache', 'ayu'); fs.mkdirSync(path.join(CACHE, 'voice'), { recursive: true });
const ENV_FILE = path.join(ROOT, '.env.local');
// two doors to the same Gemini models: Google AI Studio keys («AIza…») use generativelanguage; Google Cloud keys made
// for Vertex AI («AQ.…», express mode) are blocked there and use aiplatform. AYU_ENDPOINT says which one the key opens.
const API = { studio: 'https://generativelanguage.googleapis.com/v1beta', vertex: 'https://aiplatform.googleapis.com/v1/publishers/google' };
export const EMOTIONS = ['happy', 'celebrate', 'laugh', 'surprise', 'sad', 'hurt', 'angry', 'greet', 'encourage', 'explain'];
// AYU v9: the student's mood and what they want the site to open (the page acts on it with a cancellable countdown)
export const MOODS = ['low', 'neutral', 'high'], INTENTS = ['answer', 'play', 'learn', 'islands', 'achievements', 'daily', 'tour'];
// owner's choice: answers to new / harder questions — gemini-3.5-flash-lite (the cheap one; simple questions never reach
// it), voice — gemini-3.8-flash-tts with emotion; the visitor picks a woman's or a man's voice in AYU's panel
export const DEFAULTS = { AYU_MODEL: 'gemini-3.5-flash-lite', AYU_TTS_MODEL: 'gemini-3.8-flash-tts', AYU_TTS_VOICE_FEMALE: 'Leda', AYU_TTS_VOICE_MALE: 'Puck', AYU_VOICE: 'gemini', AYU_DAILY_LIMIT: '1000', AYU_VOICE_DAILY_LIMIT: '1500' };
const EDGE_VOICE = { female: 'kk-KZ-AigulNeural', male: 'kk-KZ-DauletNeural' };

// ------------------------------------------------------------------ settings (.env.local, re-read when it changes)
let envCache = { mtime: -1, vals: {} };
export function readEnv() {
  let mtime = 0; try { mtime = fs.statSync(ENV_FILE).mtimeMs; } catch { /* no file yet */ }
  if (mtime !== envCache.mtime) {
    const vals = {};
    if (mtime) for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) { const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line); if (m) vals[m[1]] = m[2].replace(/^["']|["']$/g, ''); }
    envCache = { mtime, vals };
  }
  return { ...DEFAULTS, ...process.env.GEMINI_API_KEY ? { GEMINI_API_KEY: process.env.GEMINI_API_KEY } : {}, ...envCache.vals };
}
export function writeEnv(patch) {
  const lines = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/) : ['# CyberQuest local secrets — never commit this file (it is in .gitignore)'];
  for (const [k, v] of Object.entries(patch)) {
    const i = lines.findIndex(l => new RegExp(`^\\s*${k}\\s*=`).test(l));
    if (v === null) { if (i >= 0) lines.splice(i, 1); continue; }
    if (i >= 0) lines[i] = `${k}=${v}`; else lines.push(`${k}=${v}`);
  }
  fs.writeFileSync(ENV_FILE, lines.filter((l, i, a) => l || i < a.length - 1).join('\n') + '\n');
  envCache.mtime = -1;
}

// ------------------------------------------------------------------ usage caps and the answer cache
const today = () => new Date().toISOString().slice(0, 10);
const USAGE = path.join(CACHE, 'usage.json');
function usage() { try { const u = JSON.parse(fs.readFileSync(USAGE, 'utf8')); if (u.date === today()) return u; } catch { /* new day */ } return { date: today(), chat: 0, voice: 0 }; }
function spend(kind) { const u = usage(); u[kind]++; fs.writeFileSync(USAGE, JSON.stringify(u)); return u; }
export function usageToday() { return usage(); }
const minute = new Map();
function tooFast(ip, max = 12) {
  const now = Date.now(), r = minute.get(ip) ?? { n: 0, until: now + 60000 };
  if (r.until < now) { r.n = 0; r.until = now + 60000; } r.n++; minute.set(ip, r);
  if (minute.size > 2000) for (const [k, v] of minute) if (v.until < now) minute.delete(k);
  return r.n > max;
}
const ANSWERS = path.join(CACHE, 'answers.json');
let answers = null;
const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function cached(key) { answers ??= (() => { try { return JSON.parse(fs.readFileSync(ANSWERS, 'utf8')); } catch { return {}; } })(); return answers[key]; }
function remember(key, v) { answers[key] = v; const keys = Object.keys(answers); if (keys.length > 3000) delete answers[keys[0]]; fs.writeFileSync(ANSWERS, JSON.stringify(answers)); }

// ------------------------------------------------------------------ the site's own lesson data (for context and the offline answer)
const mod = p => import(pathToFileURL(path.join(SITE, p)).href);
const lessonsP = Promise.all([mod('academy/curriculum.js'), mod('academy/cohort-model.js'), mod('shell/ayu-faq.js')]);
async function lessonFor(id, cohort, grade) {
  const [cur, coh] = await lessonsP;
  const valid = coh.validCohort(cohort);
  const list = valid ? coh.routeLessons({ route: { id: valid }, grade }) : cur.getLessonsForGrade(grade || 8);
  return list.find(l => l?.id === String(id)) || list.find(Boolean) || null;
}
const AGE = { primary: '6–10 жастағы бастауыш сынып оқушысы', middle: '11–15 жастағы оқушы', upper: '16–17 жастағы жоғары сынып оқушысы' };

// ------------------------------------------------------------------ Gemini
const noThinkingSwitch = new Set();
async function call(endpoint, model, method, body, key, timeout = 20000) {
  // Vertex AI express mode takes the key as ?key= (as in Google's docs); AI Studio takes the x-goog-api-key header
  const vertex = endpoint === 'vertex', url = `${vertex ? API.vertex : API.studio}/models/${encodeURIComponent(model)}:${method}${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data?.error?.message || `Gemini HTTP ${r.status}`); e.status = r.status; e.reason = data?.error?.details?.find?.(d => d.reason)?.reason || data?.error?.status; throw e; }
  return data;
}
// a Vertex AI express key («AQ.…») only opens aiplatform: picked from the key itself when AYU_ENDPOINT is not set
const endpointFor = key => readEnv().AYU_ENDPOINT || (String(key || '').startsWith('AQ.') ? 'vertex' : 'studio');
async function gemini(model, body, key, timeout = 20000) { return call(endpointFor(key), model, 'generateContent', body, key, timeout); }

/** checks a key without spending it (countTokens is free): which door it opens and which of `models` exist there.
 *  → { endpoint, found: {model: true|false|'?'}, error } */
export async function checkKey(key, models) {
  const probe = { contents: [{ role: 'user', parts: [{ text: 'Сәлем' }] }] };
  let lastError = '';
  for (const endpoint of ['studio', 'vertex']) {
    const found = {}; let opened = false;
    for (const m of models) {
      try { await call(endpoint, m, 'countTokens', probe, key, 15000); found[m] = true; opened = true; }
      catch (e) {
        if (e.status === 404) { found[m] = false; opened = true; }                       // the door is open, the model is not there
        else if (e.status === 400 && !/api key|blocked|permission/i.test(e.message)) { found[m] = '?'; opened = true; } // exists, but cannot count tokens (e.g. a voice model)
        else { lastError = e.message; break; }                                            // this door is closed for the key
      }
    }
    if (opened) return { endpoint, found };
  }
  return { endpoint: null, found: {}, error: lastError };
}
export async function listModels(key) {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(15000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error?.message || `HTTP ${r.status}`);
  return (data.models || []).map(m => ({ id: m.name.replace(/^models\//, ''), methods: m.supportedGenerationMethods || [] }));
}

// ------------------------------------------------------------------ AYU's prompt (tools/ayu-prompt.md, re-read when it changes)
const PROMPT_FILE = path.join(ROOT, 'tools', 'ayu-prompt.md');
let promptCache = { mtime: -1, sections: {}, styles: {}, version: '' };
/** the prompt file's sections by their «## » heading; «> » lines are notes for people and are left out */
function prompts() {
  let mtime = 0; try { mtime = fs.statSync(PROMPT_FILE).mtimeMs; } catch { /* missing: the built-in fallbacks below */ }
  if (mtime !== promptCache.mtime) {
    const sections = {}; let name = null;
    if (mtime) for (const line of fs.readFileSync(PROMPT_FILE, 'utf8').split(/\r?\n/)) {
      const h = /^## (.+?)\s*$/.exec(line); if (h) { name = h[1].trim(); sections[name] = []; continue; }
      if (name && !/^>/.test(line)) sections[name].push(line);
    }
    for (const k of Object.keys(sections)) sections[k] = sections[k].join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const styles = {}; for (const m of (sections['Эмоция стильдері'] || '').matchAll(/^-\s*([a-z]+)\s*:\s*(.+)$/gm)) styles[m[1]] = m[2].trim();
    promptCache = { mtime, sections, styles, version: crypto.createHash('sha1').update((sections['Дауыс режиссері'] || '') + JSON.stringify(styles)).digest('hex').slice(0, 8) };
  }
  return promptCache;
}
const fill = (t, vars) => String(t || '').replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '').replace(/\n{3,}/g, '\n\n').trim();

/** the rules every AYU answer follows; `style` — 'chat' (a full written answer, like an AI chat) or 'voice' (spoken) */
function systemPrompt(style, cohort, lesson) {
  const p = prompts().sections, vars = { age: AGE[cohort] || 'мектеп оқушысы', lesson: lesson ? `Бала қазір сайттағы «${lesson.title}» сабағында (мақсаты: ${lesson.objective || ''}). Сұрақ осыған қатысты болса, сабақпен байланыстыр.` : '' };
  const part = style === 'voice' ? p['Дауыспен сөйлесу'] : p['Чат'];
  if (!p['Жалпы'] || !part) throw new Error('tools/ayu-prompt.md: «## Жалпы», «## Чат» не «## Дауыспен сөйлесу» бөлімі жоқ');
  return fill(p['Жалпы'] + '\n\n' + part, vars);
}

/** one Gemini answer; parts — the child's message (text or audio). → {answer, emotion, heard?} */
async function geminiAnswer(env, system, history, parts, maxOutputTokens) {
  const contents = [...history, { role: 'user', parts }];
  const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.7, maxOutputTokens, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } };
  let data;
  if (noThinkingSwitch.has(env.AYU_MODEL)) delete body.generationConfig.thinkingConfig;
  try { data = await gemini(env.AYU_MODEL, body, env.GEMINI_API_KEY, 45000); }
  catch (e) { if (e.status !== 400 || !body.generationConfig.thinkingConfig) throw e; noThinkingSwitch.add(env.AYU_MODEL); delete body.generationConfig.thinkingConfig; data = await gemini(env.AYU_MODEL, body, env.GEMINI_API_KEY, 45000); } // a model without the thinking switch
  spend('chat');
  const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  let out; try { out = JSON.parse(text.replace(/^```(?:json)?|```$/g, '')); } catch { out = { answer: text.replace(/^\{?\s*"answer"\s*:\s*"?|"?\s*,?\s*"emotion"[\s\S]*$/g, ''), emotion: 'explain' }; }
  return { answer: String(out.answer || '').trim().slice(0, 8000), emotion: EMOTIONS.includes(out.emotion) ? out.emotion : 'explain', heard: String(out.heard || '').trim().slice(0, 1000), mood: MOODS.includes(out.mood) ? out.mood : 'neutral', intent: INTENTS.includes(out.intent) ? out.intent : 'answer' };
}
/** the last turns of the conversation, as Gemini wants them (the browser sends them; only text, trimmed) */
function cleanHistory(h) {
  return (Array.isArray(h) ? h : []).slice(-8).map(m => ({ role: m?.role === 'model' ? 'model' : 'user', parts: [{ text: String(m?.text || '').slice(0, 2000) }] })).filter(m => m.parts[0].text.trim());
}

/** AYU's answer to a written question: Gemini (full answer, cached) → ready answers → the lesson's own guidance */
export async function ask({ question, cohort, lessonId, grade, history, game }, ip = 'local') {
  const q = String(question || '').trim().slice(0, 2000); if (!q) return { status: 400, body: { error: 'Сұрағыңды 1–2000 таңбамен жаз.' } };
  const [, , faq] = await lessonsP;
  const env = readEnv(), lesson = await lessonFor(lessonId, cohort, Number(grade) || 8), past = cleanHistory(history);
  const gm = game && Number(game.island) >= 1 && Number(game.island) <= 5 ? { island: Number(game.island), topic: String(game.topic || '').slice(0, 400) } : null;
  const ck = `v2|${cohort || ''}|${lesson?.id || ''}|${gm ? gm.island + ':' + norm(gm.topic) : ''}|${norm(q)}`; // v2: full answers (v1 were 1–4 sentences)
  const meta = { lessonId: lesson?.id ?? null, cohort: cohort ?? null };
  if (!past.length) { const hit = cached(ck); if (hit) return { status: 200, body: { ...hit, mode: 'ai', cached: true, ...meta } }; } // a follow-up depends on the conversation: not cached
  let providerUnavailable = false;
  if (env.GEMINI_API_KEY) {
    if (tooFast(ip)) return { status: 429, body: { error: 'Сұрақ тым жиі жіберілді. Бір минуттан кейін қайта көр.' } };
    if (usage().chat >= Number(env.AYU_DAILY_LIMIT)) providerUnavailable = true;
    else {
      try {
        const { answer, emotion, mood, intent } = await geminiAnswer(env, systemPrompt('chat', cohort, lesson) + (prompts().sections['Арал ойындары'] ? '\n\n' + prompts().sections['Арал ойындары'] : '') + (gm ? `\n\nБала қазір ${gm.island}-арал ойынында. Қазіргі тапсырма: «${gm.topic}». Дұрыс жауапты айтпа, тек бағыт бер.` : ''), past, [{ text: q }], gm ? 700 : 2048);
        if (answer) { const v = { answer, emotion, mood, intent, key: 'ai:' + crypto.createHash('sha1').update(ck).digest('hex').slice(0, 10) }; if (!past.length) remember(ck, v); return { status: 200, body: { ...v, mode: 'ai', ...meta } }; }
      } catch (e) { providerUnavailable = true; console.warn('[AYU] Gemini:', e.message); }
    }
  } else providerUnavailable = true;
  // no key, the day's cap or an error: AYU's ready answers, then the current lesson's guidance (no AI)
  const ready = faq.ayuFaqAnswer(q); if (ready) return { status: 200, body: { ...ready, ...meta } };
  const l = lesson; if (!l) return { status: 200, body: { mode: 'guided', answer: 'Бұл сұраққа менде дайын жауап жоқ. Сабақтарды бірге қарап шығайық: «Оқу» бөлімінен бастаймыз ба?', emotion: 'encourage', providerUnavailable } };
  return { status: 200, body: { mode: 'guided', answer: `Бірге қарайық: ${l.title}. ${l.takeaway || ''}${l.sections?.[0]?.example ? `\nМысал: ${l.sections[0].example}` : ''}\nАлдымен осы мысалдағы белгілерді өзің салыстырып көр.`, emotion: 'explain', ...meta, providerUnavailable } };
}

/** a spoken conversation turn: the child's recorded voice (WAV) → Gemini hears it and answers → AYU's voice.
 *  → {heard, answer, emotion, audio (base64), mime, provider} */
export async function talk({ audio, mime, cohort, lessonId, grade, history, gender, hint }, ip = 'local') {
  const env = readEnv();
  if (!env.GEMINI_API_KEY) return { status: 503, body: { error: 'Дауыспен сөйлесу үшін Gemini кілті керек (AYU-KEY.cmd).' } };
  if (typeof audio !== 'string' || audio.length < 2000) return { status: 400, body: { error: 'Дауыс жазылмады. Қайта байқап көр.' } };
  if (tooFast(ip)) return { status: 429, body: { error: 'Тым жиі сөйледің. Бір минуттан кейін қайта көр.' } };
  if (usage().chat >= Number(env.AYU_DAILY_LIMIT)) return { status: 429, body: { error: 'Бүгінгі AI-жауап шегі бітті. Ертең қайта сөйлесейік!' } };
  const lesson = await lessonFor(lessonId, cohort, Number(grade) || 8), type = /^audio\/(wav|mp3|mpeg|ogg|flac|aac|webm)$/.test(mime) ? mime : 'audio/wav';
  const r = await geminiAnswer(env, systemPrompt('voice', cohort, lesson), cleanHistory(history), [{ inlineData: { mimeType: type, data: audio } }, { text: 'Баланың дауыстық хабары.' + (hint ? `
Браузердің алдын ала тануы (қате болуы мүмкін): «${String(hint).slice(0, 1000)}»` : '') }], 1200);
  const answer = r.answer.replace(/[*#`_>]/g, '').trim() || 'Кешір, сені анық естімедім. Тағы бір рет айтып жіберші!';
  const g = gender === 'male' ? 'male' : 'female', v = await speak(answer, r.emotion, { gender: g });
  return { status: 200, body: { heard: r.heard, answer, emotion: r.emotion, mood: r.mood, intent: r.intent, audio: v.audio.toString('base64'), mime: v.audio.subarray(0, 4).toString() === 'RIFF' ? 'audio/wav' : 'audio/mpeg', provider: v.provider, gender: g, locale: 'kk-KZ' } };
}

// ------------------------------------------------------------------ voice
/** Gemini's speech models read everything they are given unless the text to speak is set apart: the director's notes
 *  (tools/ayu-prompt.md, «## Дауыс режиссері») say how to speak, the TRANSCRIPT is the only thing to say */
function ttsPrompt(text, emotion) {
  const p = prompts(), style = p.styles[emotion] || p.styles.explain || 'clear, kind and calm';
  const t = p.sections['Дауыс режиссері'] || 'Read the transcript in Kazakh, {{style}}. Speak only the transcript.\n\n#### TRANSCRIPT\n{{text}}';
  return fill(t, { style, text });
}
/** cleans the model's audio: trims the silence at both ends, drops short stray sounds after the speech has ended
 *  (the «бдж» tail), and fades the edges so nothing clicks. pcm: 16-bit mono */
function cleanSpeech(pcm, rate = 24000) {
  const x = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2)), win = Math.round(rate * 0.02), n = Math.floor(x.length / win);
  if (n < 10) return pcm;
  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * win; k < (i + 1) * win; k++) e += x[k] * x[k]; rms[i] = Math.sqrt(e / win); }
  const thr = Math.max(250, 0.03 * Math.max(...rms)); // low: a softly spoken last word must stay
  const segs = []; // [start, end) in frames; sounds closer than 0.1 s are one segment
  for (let i = 0; i < n;) {
    if (rms[i] < thr) { i++; continue; }
    let j = i; while (j < n && rms.subarray(j, Math.min(n, j + 5)).some(v => v >= thr)) j++;
    segs.push([i, j]); i = j;
  }
  if (!segs.length) return pcm;
  // the «бдж» tail: blips under 0.2 s after a pause at the very end (a real last word is longer)
  while (segs.length > 1 && segs.at(-1)[1] - segs.at(-1)[0] < 10 && segs.at(-1)[0] - segs.at(-2)[1] >= 5) segs.pop();
  const start = Math.max(0, segs[0][0] * win - Math.round(rate * 0.06)), end = Math.min(x.length, segs.at(-1)[1] * win + Math.round(rate * 0.3));
  const out = Int16Array.from(x.subarray(start, end)), fade = Math.min(Math.round(rate * 0.03), out.length >> 2);
  for (let k = 0; k < fade; k++) { const g = k / fade; out[k] = Math.round(out[k] * g); out[out.length - 1 - k] = Math.round(out[out.length - 1 - k] * g); }
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
}
// edge-tts: emotion as pace / pitch / loudness (the Kazakh neural voices have no speaking styles)
const TONE = { happy: ['+6%', '+10Hz', '+0%'], celebrate: ['+10%', '+14Hz', '+10%'], laugh: ['+10%', '+14Hz', '+5%'], surprise: ['+4%', '+18Hz', '+5%'], sad: ['-14%', '-10Hz', '-15%'], hurt: ['-10%', '-6Hz', '-10%'], angry: ['-2%', '-6Hz', '+5%'], greet: ['+4%', '+6Hz', '+0%'], encourage: ['-2%', '+4Hz', '+0%'], explain: ['-3%', '+2Hz', '+0%'] };

function ffmpegPath() {
  const env = readEnv(); if (env.FFMPEG) return env.FFMPEG;
  const own = path.join(ROOT, 'tools', 'ffmpeg', 'build', 'bin', 'ffmpeg.exe'); if (fs.existsSync(own)) return own; // full build (has the MP3 encoder)
  const base = path.join(process.env.LOCALAPPDATA || '', 'CapCut', 'Apps');
  try { for (const v of fs.readdirSync(base).sort().reverse()) { const f = path.join(base, v, 'ffmpeg.exe'); if (fs.existsSync(f)) return f; } } catch { /* not installed */ }
  return 'ffmpeg';
}
function run(cmd, args, input) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { windowsHide: true }); const out = [], err = [];
    p.stdout.on('data', d => out.push(d)); p.stderr.on('data', d => err.push(d)); p.on('error', rej);
    p.on('close', code => (code === 0 ? res(Buffer.concat(out)) : rej(new Error(Buffer.concat(err).toString().slice(-400) || `exit ${code}`))));
    p.stdin.on('error', () => { /* the child closed early (e.g. a missing encoder): its exit code reports it */ });
    if (input) p.stdin.end(input); else p.stdin.end();
  });
}
const wav = (pcm, rate = 24000) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };

let mp3Encoders = ['libmp3lame']; // Windows' mp3_mf writes only a header through a pipe: not used
async function geminiVoice(text, emotion, env, gender) {
  const voiceName = gender === 'male' ? env.AYU_TTS_VOICE_MALE : env.AYU_TTS_VOICE_FEMALE;
  const said = /[.!?…]$/.test(text.trim()) ? text.trim() : text.trim() + '.'; // a clear end helps the model stop
  const data = await gemini(env.AYU_TTS_MODEL, { contents: [{ role: 'user', parts: [{ text: ttsPrompt(said, emotion) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } } }, env.GEMINI_API_KEY, 30000);
  const b64 = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data; if (!b64) throw new Error('Gemini returned no audio');
  const raw = Buffer.from(b64, 'base64'), pcm = cleanSpeech(raw);
  try { const dir = path.join(CACHE, 'raw'); fs.mkdirSync(dir, { recursive: true }); const old = fs.readdirSync(dir).sort(); for (const f of old.slice(0, Math.max(0, old.length - 4))) fs.rmSync(path.join(dir, f)); fs.writeFileSync(path.join(dir, `${Date.now()}.wav`), wav(raw)); } catch { /* debugging only */ }
  // MP3 for a small download when ffmpeg has libmp3lame (the usual builds, the Linux hosting); otherwise (the CapCut
  // ffmpeg on this PC has no MP3 encoder that works through a pipe) a WAV, which plays just as well
  for (const enc of mp3Encoders) {
    try { const mp3 = await run(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-codec:a', enc, '-b:a', '64k', '-f', 'mp3', 'pipe:1'], pcm); if (mp3.length > 1000) return mp3; throw new Error('empty mp3'); }
    catch { mp3Encoders = mp3Encoders.filter(e => e !== enc); } // do not try a missing encoder again
  }
  return wav(pcm);
}
// the Python that has edge-tts (several Pythons may be installed; the first one on PATH may lack it)
let pyFound = null;
async function pythonWithEdge() {
  if (pyFound) return pyFound;
  const home = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Python') : '';
  const local = home && fs.existsSync(home) ? fs.readdirSync(home).sort().reverse().map(v => path.join(home, v, 'python.exe')) : [];
  for (const py of [readEnv().AYU_PYTHON, process.env.AYU_PYTHON, 'python', 'python3', ...local].filter(Boolean)) {
    try { await run(py, ['-c', 'import edge_tts']); return (pyFound = py); } catch { /* next */ }
  }
  throw new Error('edge-tts орнатылмаған: pip install edge-tts');
}
async function edgeVoice(text, emotion, gender) {
  const [rate, pitch, volume] = TONE[emotion] || TONE.explain, out = path.join(CACHE, 'voice', 'tmp-' + crypto.randomUUID() + '.mp3');
  await run(await pythonWithEdge(), [path.join(ROOT, 'tools', 'ayu_tts.py')], JSON.stringify({ text, voice: EDGE_VOICE[gender] || EDGE_VOICE.female, rate, pitch, volume, out }));
  const buf = fs.readFileSync(out); fs.rmSync(out, { force: true }); return buf;
}
/** speech for a sentence in an emotion: {audio (Buffer), provider} — cached on disk */
export async function speak(text, emotion = 'explain', { force, gender = 'female' } = {}) {
  const env = readEnv(), e = EMOTIONS.includes(emotion) ? emotion : 'explain', t = String(text).replaceAll('AYU', 'Аю').trim().slice(0, 1600), g = gender === 'male' ? 'male' : 'female';
  const wantGemini = (force ?? env.AYU_VOICE) === 'gemini' && env.GEMINI_API_KEY && (force === 'gemini' || usage().voice < Number(env.AYU_VOICE_DAILY_LIMIT));
  const id = crypto.createHash('sha1').update([wantGemini ? `g${prompts().version}:${env.AYU_TTS_MODEL}:${g === 'male' ? env.AYU_TTS_VOICE_MALE : env.AYU_TTS_VOICE_FEMALE}` : 'edge:' + g, e, t].join('|')).digest('hex').slice(0, 16);
  const file = path.join(CACHE, 'voice', id + '.bin');
  if (fs.existsSync(file)) return { audio: fs.readFileSync(file), provider: wantGemini ? 'gemini' : 'edge', cached: true };
  let audio, provider = 'edge';
  if (wantGemini) { try { audio = await geminiVoice(t, e, env, g); provider = 'gemini'; spend('voice'); } catch (err) { console.warn('[AYU] Gemini voice:', err.message); if (force === 'gemini') throw err; } }
  if (!audio) audio = await edgeVoice(t, e, g);
  if (provider === 'gemini' || !wantGemini) fs.writeFileSync(file, audio); // a stand-in for a failed Gemini call is not cached: Gemini is tried again next time
  return { audio, provider };
}

// ------------------------------------------------------------------ HTTP
async function body(req, max = 8000) {
  let size = 0; const parts = [];
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error('too large'), { status: 413 }); parts.push(c); }
  return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
}
const send = (res, status, obj) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };

/** handles /api/mentor and /api/mentor/voice; true when the request was an AYU call */
export async function handleApi(req, res) {
  const url = req.url.split('?')[0], ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();
  if (req.method !== 'POST' || !['/api/mentor', '/api/mentor/voice', '/api/mentor/talk'].includes(url)) return false;
  try {
    const b = await body(req, url === '/api/mentor/talk' ? 3_000_000 : 40000); // a voice message: up to ~45 s of 16 kHz WAV
    if (url === '/api/mentor') { const r = await ask(b, ip); send(res, r.status, r.body); return true; }
    if (url === '/api/mentor/talk') { const r = await talk(b, ip); send(res, r.status, r.body); return true; }
    if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 1600) { send(res, 400, { error: 'Дауыс мәтіні 1–1600 таңба болуы керек.' }); return true; }
    if (tooFast('voice:' + ip, 40)) { send(res, 429, { error: 'Дауысқа бір сәттен кейін қайта орал.' }); return true; }
    const g = b.gender === 'male' ? 'male' : 'female', v = await speak(b.text, b.emotion, { gender: g });
    send(res, 200, { audio: v.audio.toString('base64'), mime: v.audio.subarray(0, 4).toString() === 'RIFF' ? 'audio/wav' : 'audio/mpeg', cues: [], locale: 'kk-KZ', voice: v.provider === 'gemini' ? 'gemini' : EDGE_VOICE[g], provider: v.provider, gender: g });
  } catch (e) { console.warn('[AYU]', e.message); send(res, e.status || 503, { error: url.endsWith('voice') ? 'Қазақша дауыс қазір қолжетімсіз.' : url.endsWith('talk') ? 'AYU сөзіңді өңдей алмады. Қайта байқап көр.' : 'AYU-мен байланыс аяқталмады.' }); }
  return true;
}
export const voiceTools = { gemini, readEnv, cleanSpeech, run, ffmpegPath }; // used by tools/nexo-voice.mjs: NEXO speaks with its own voice and director's notes
export const _promptsForTests = { systemPrompt, ttsPrompt }; // used by tools/ayu-key.mjs and checks

// Checks the recorded film voices: Gemini (the cheap text model) writes down what it hears in each WAV, and the result
// is compared with the script line. Flags lines that are cut short, have extra words, or sound wrong.
//   node tools/film-voice-check.mjs P1 [M2 …]
// Results are kept in video/films/voice/check.json (a line is not checked twice unless its recording changed).
import fs from 'node:fs';
import path from 'node:path';
import { readEnv, DEFAULTS } from './site-api.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'video', 'films', 'voice');
const API = { studio: 'https://generativelanguage.googleapis.com/v1beta', vertex: 'https://aiplatform.googleapis.com/v1/publishers/google' };
const env = readEnv(), MODEL = process.env.CHECK_MODEL || env.AYU_MODEL || DEFAULTS.AYU_MODEL;
const manifest = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
const checkFile = path.join(OUT, 'check.json'), checks = fs.existsSync(checkFile) ? JSON.parse(fs.readFileSync(checkFile, 'utf8')) : {};
const only = process.argv.slice(2).filter(a => /^[PMU]\d$/.test(a));

async function hear(file) {
  const vertex = env.AYU_ENDPOINT === 'vertex', key = env.GEMINI_API_KEY;
  const url = `${vertex ? API.vertex : API.studio}/models/${MODEL}:generateContent${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const body = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: fs.readFileSync(file).toString('base64') } }, { text: 'Write down exactly what is said in this Kazakh audio, word for word, in Kazakh Cyrillic. Output only the transcript.' }] }], generationConfig: { temperature: 0 } };
  const r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error?.message || `HTTP ${r.status}`);
  return { text: (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim(), usage: data.usageMetadata || {} };
}
const words = s => s.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
function score(said, heard) { // share of the script's words that were heard (order-aware LCS) and extra words
  const a = words(said), b = words(heard), dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const lcs = dp[a.length][b.length]; return { recall: lcs / Math.max(1, a.length), extra: b.length - lcs };
}

let inTok = 0, outTok = 0;
for (const [key, line] of Object.entries(manifest.lines)) {
  if (only.length && !only.includes(line.film)) continue;
  if (checks[key]?.hash === line.hash) continue;
  const { text, usage } = await hear(path.join(OUT, key + '.wav'));
  inTok += usage.promptTokenCount || 0; outTok += usage.candidatesTokenCount || 0;
  const s = score(line.say, text);
  checks[key] = { hash: line.hash, heard: text, recall: +s.recall.toFixed(2), extra: s.extra, ok: s.recall >= 0.8 && s.extra <= 3 };
  fs.writeFileSync(checkFile, JSON.stringify(checks, null, 1));
  console.log(`${checks[key].ok ? '✓' : '⚠'} ${key} recall ${s.recall.toFixed(2)} extra ${s.extra}${checks[key].ok ? '' : `\n   script: ${line.say}\n   heard:  ${text}`}`);
}
console.log(`check tokens: in ${inTok}, out ${outTok}`);

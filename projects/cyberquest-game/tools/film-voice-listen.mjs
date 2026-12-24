// «Listens» to the processed film voices (video/films/voice-fx) with gemini-3.5-flash and asks for stray sounds:
// clicks, mouth noises, garbled syllables such as «бдж», cut words, sounds after the last word.
//   node tools/film-voice-listen.mjs P1 [M2 …]   → video/films/voice-fx/listen.json + a short list on screen
import fs from 'node:fs';
import path from 'node:path';
import { readEnv } from './site-api.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), DIR = path.join(ROOT, 'video', 'films', 'voice-fx');
const API = { studio: 'https://generativelanguage.googleapis.com/v1beta', vertex: 'https://aiplatform.googleapis.com/v1/publishers/google' };
const env = readEnv(), MODEL = process.env.CHECK_MODEL || 'gemini-3.5-flash';
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'video', 'films', 'voice', 'manifest.json'), 'utf8'));
const outFile = path.join(DIR, 'listen.json'), results = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
const only = process.argv.slice(2).filter(a => /^[PMU]\d$/.test(a));

const ASK = (line, who) => `You are an audio QA engineer for a children's film. This clip should contain ONLY this Kazakh line, spoken by ${who}${who === 'MASK' ? ' (a villain; a short evil laugh «ха-ха» or a breathy «ах» at the start is intended, and the voice is processed with a pitch shift and a metallic echo on purpose)' : ''}:
«${line}»
Listen carefully from the first to the last millisecond. Report any defect a listener would notice:
- stray sounds that are not part of the words: clicks, pops, mouth noises, a garbled extra syllable (like «бдж», «тс», «мм»), a breath that sounds like noise, a sound after the last word or before the first word;
- words cut off, swallowed, repeated, or clearly mispronounced;
- extra words that are not in the line.
Answer JSON only: {"clean": true|false, "issues": [{"at": seconds, "what": "short description"}]}`;

async function listen(file, line, who) {
  const vertex = env.AYU_ENDPOINT === 'vertex', key = env.GEMINI_API_KEY;
  const url = `${vertex ? API.vertex : API.studio}/models/${MODEL}:generateContent${vertex ? `?key=${encodeURIComponent(key)}` : ''}`;
  const body = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/wav', data: fs.readFileSync(file).toString('base64') } }, { text: ASK(line, who) }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } };
  for (let attempt = 1; ; attempt++) {
    let r; try { r = await fetch(url, { method: 'POST', headers: { ...(vertex ? {} : { 'x-goog-api-key': key }), 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) }); } catch (e) { if (attempt >= 4) throw e; await new Promise(res => setTimeout(res, 5000 * attempt)); continue; }
    const data = await r.json().catch(() => ({}));
    if (r.ok) { const t = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''); try { return JSON.parse(t); } catch { return { clean: false, issues: [{ at: 0, what: 'unreadable answer: ' + t.slice(0, 120) }] }; } }
    if (attempt >= 4 || (r.status < 500 && r.status !== 429)) throw new Error(data?.error?.message || `HTTP ${r.status}`);
    await new Promise(res => setTimeout(res, 5000 * attempt));
  }
}

let flagged = 0, checked = 0;
for (const [key, line] of Object.entries(manifest.lines)) {
  if (only.length && !only.includes(line.film)) continue;
  const file = path.join(DIR, key + '.wav'); if (!fs.existsSync(file)) continue;
  const stamp = fs.statSync(file).mtimeMs; if (results[key]?.stamp === stamp) { if (!results[key].clean) flagged++; continue; }
  const r = await listen(file, line.text, line.who); checked++;
  results[key] = { stamp, clean: !!r.clean && !(r.issues || []).length, issues: r.issues || [] };
  fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
  if (!results[key].clean) { flagged++; console.log(`⚠ ${key}: ${results[key].issues.map(i => `${i.at}s ${i.what}`).join(' · ')}`); }
  else console.log(`✓ ${key}`);
}
console.log(`listened ${checked}, flagged ${flagged}`);

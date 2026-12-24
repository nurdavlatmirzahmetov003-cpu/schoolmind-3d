// Listens to recorded lines with the Gemini chat model and reports where the spoken words differ from the text.
//   node tools/nexo-hear.mjs auth            every line of the page
//   node tools/nexo-hear.mjs auth --fix=4   records unclear or grown-up sounding lines again, up to four takes, and keeps the best
//   node tools/nexo-hear.mjs auth file.mp3…  only these files, named <anything>-<key>.mp3
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { voiceTools } from './site-api.mjs';
const args = process.argv.slice(2), fix = Number(args.find(a => a.startsWith('--fix='))?.slice(6) ?? 0), [page, ...files] = args.filter(a => !a.startsWith('--')), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'obb-project/CyberQuest/app/static');
const { lines } = await import('data:text/javascript;base64,' + fs.readFileSync(path.join(root, `js/${page}/lines.js`)).toString('base64')), env = voiceTools.readEnv();
const plain = t => t.toLowerCase().replaceAll('cyberquest', 'сайбер квест').replaceAll('nexo', 'нексо').replace(/[^\p{L}]/gu, '');
const far = (a, b) => {let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) {const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next;} return row[b.length];};
async function hear(file, key) {
  const ask = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'audio/mpeg', data: fs.readFileSync(file).toString('base64') } }, { text: 'Transcribe this Kazakh speech exactly, word for word, in Kazakh Cyrillic letters only (never Latin). Then describe the speaker. JSON: {"text": "...", "age": "child|teen|adult", "voice": "girl|boy|woman|man", "emotion": "two or three words"}' }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } };
  for (let n = 0; n < 4; n++) try {
    const r = JSON.parse((await voiceTools.gemini(env.AYU_MODEL, ask, env.GEMINI_API_KEY, 45000)).candidates[0].content.parts.map(p => p.text ?? '').join('')), text = plain(lines[key].text), miss = far(text, plain(r.text ?? '')) / text.length;
    return { ...r, miss, score: miss + (r.age === 'adult' ? .1 : 0) };
  } catch {await new Promise(done => setTimeout(done, 4000 * (n + 1)));}
  return null;
}
const show = (key, r, note = '') => console.log(!r ? '??' : r.miss > .12 ? '!!' : 'ok', key, r ? `${(r.miss * 100).toFixed(0)}% ${r.age} ${r.voice} · ${r.emotion} ${r.miss > .05 ? '· ' + r.text : ''}` : '', note);
const only = args.find(a => a.startsWith('--keys='))?.slice(7).split(',');
for (const file of files.length ? files : (only ?? Object.keys(lines)).map(k => path.join(root, `assets/${page}/voice/${k}.mp3`))) {
  const name = path.basename(file, '.mp3'), key = lines[name] ? name : name.split('-').pop(); let best = await hear(file, key), take = 0;
  if (fix && !files.length) for (; take < fix && best && best.score > .1; take++) {
    const kept = fs.readFileSync(file); spawnSync(process.execPath, [fileURLToPath(new URL('./nexo-voice.mjs', import.meta.url)), page, '--keys=' + key, '--again']);
    const next = await hear(file, key); if (next && next.score < best.score) best = next; else fs.writeFileSync(file, kept);
  }
  show(name, best, take ? `(${take} more takes)` : '');
}
if (fix) spawnSync(process.execPath, [fileURLToPath(new URL('./nexo-voice.mjs', import.meta.url)), page]); // versions of the kept takes

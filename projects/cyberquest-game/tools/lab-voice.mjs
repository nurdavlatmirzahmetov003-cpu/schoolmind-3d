// Records everything NEXO says in a 3D laboratory of the second platform (obb-project/CyberQuest).
//   node tools/lab-voice.mjs lab04          free Kazakh neural voice (edge-tts, «Daulet»)
//   node tools/lab-voice.mjs lab04 gemini   Gemini voice; paid, only after the owner's yes
// Reads the lines from js/lab3d/lines04.js and the server's answers from app/services/lab04_*.py: spoken().
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { speak } from './site-api.mjs';

const [lab = 'lab04', force = 'edge'] = process.argv.slice(2), number = lab.slice(-2);
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'obb-project', 'CyberQuest');
const js = fs.readFileSync(path.join(app, 'app/static/js/lab3d', `lines${number}.js`), 'utf8');
const { lines } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const module = fs.readdirSync(path.join(app, 'app/services')).find(f => f.startsWith(lab + '_')).slice(0, -3);
const server = JSON.parse(execFileSync('py', ['-3.10', '-X', 'utf8', '-c', `import json; from app.services.${module} import spoken; print(json.dumps(spoken(), ensure_ascii=False))`], { cwd: app, encoding: 'utf8' }));
const list = [...Object.values(lines).map(l => [l.text, l.emotion]), ...Object.entries(server)];

// The voice reads Latin abbreviations badly, so they are spelled the way people say them.
const SAY = [['mektep-kz.test', 'мектеп, сызықша, кей-зет, нүкте, тест'], ['mektep.test', 'мектеп, нүкте, тест'], ['.exe', 'нүкте экзе'], ['NEXO', 'Нексо'], ['PDF', 'пи-ди-эф'], ['APK', 'эй-пи-кей'], ['SMS', 'эс-эм-эс'], [' – ', ', '], ['«', ''], ['»', '']];
const TONE = { think: 'explain', sad: 'encourage', comfort: 'encourage' };
const out = path.join(app, 'app/static/assets/labs/lab3d/voice', lab); fs.mkdirSync(out, { recursive: true });
const index = {}; let bytes = 0;
for (const [text, emotion] of list) {
  const said = SAY.reduce((t, [a, b]) => t.replaceAll(a, b), text).replace(/  +/g, ' ').trim();
  const { audio } = await speak(said, TONE[emotion] ?? emotion, { force, gender: 'male' });
  const file = crypto.createHash('sha1').update(force + said).digest('hex').slice(0, 12) + '.mp3';
  fs.writeFileSync(path.join(out, file), audio); index[text] = file; bytes += audio.length;
}
for (const f of fs.readdirSync(out)) if (f.endsWith('.mp3') && !Object.values(index).includes(f)) fs.rmSync(path.join(out, f));
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(`${lab}: ${list.length} lines, ${(bytes / 1024 | 0)} KB`);

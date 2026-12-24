// M12 localization helper.
//   node tools/i18n/batches.mjs split   → content/i18n/todo/NN.tsv  (id<TAB>kk) for strings without a translation yet
//   node tools/i18n/batches.mjs merge   → reads content/i18n/done/*.tsv (id<TAB>ru<TAB>en) into content/i18n/{ru,en}.json
//   node tools/i18n/batches.mjs status  → coverage
// id = FNV-1a 32 of the normalised Kazakh text (collapsed whitespace, trimmed) — app/i18n.ts computes the same.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), DIR = path.join(ROOT, 'content/i18n');
export const norm = s => s.replace(/\s+/g, ' ').trim();
export function id(s) { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(norm(s))) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
const read = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
const source = JSON.parse(fs.readFileSync(path.join(DIR, 'source.json'), 'utf8'));
const cmd = process.argv[2] ?? 'status';

if (cmd === 'split') {
  const ru = read(path.join(DIR, 'ru.json')), todo = source.filter(s => !ru[id(s)]);
  const tdir = path.join(DIR, 'todo'); fs.rmSync(tdir, { recursive: true, force: true }); fs.mkdirSync(tdir, { recursive: true });
  let n = 0, buf = [], size = 0; const flush = () => { if (!buf.length) return; fs.writeFileSync(path.join(tdir, String(++n).padStart(2, '0') + '.tsv'), buf.join('\n') + '\n'); buf = []; size = 0; };
  for (const s of todo) { buf.push(`${id(s)}\t${norm(s)}`); size += s.length; if (size > 5500) flush(); }
  flush(); console.log(`${todo.length} strings to translate in ${n} batches`);
} else if (cmd === 'merge') {
  const ru = read(path.join(DIR, 'ru.json')), en = read(path.join(DIR, 'en.json')), ddir = path.join(DIR, 'done'); let k = 0, bad = 0;
  for (const f of fs.existsSync(ddir) ? fs.readdirSync(ddir).sort() : []) for (const line of fs.readFileSync(path.join(ddir, f), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue; const [i, r, e] = line.split('\t'); if (!i || !r || !e) { bad++; console.warn('bad line', f, line.slice(0, 80)); continue; }
    ru[i] = r.trim(); en[i] = e.trim(); k++;
  }
  // keep only ids that still exist in the source
  const live = new Set(source.map(id)); for (const d of [ru, en]) for (const i of Object.keys(d)) if (!live.has(i)) delete d[i];
  fs.writeFileSync(path.join(DIR, 'ru.json'), JSON.stringify(ru)); fs.writeFileSync(path.join(DIR, 'en.json'), JSON.stringify(en));
  console.log(`merged ${k} lines (${bad} bad); ru ${Object.keys(ru).length}, en ${Object.keys(en).length} of ${source.length}`);
} else {
  const ru = read(path.join(DIR, 'ru.json')), en = read(path.join(DIR, 'en.json'));
  const miss = source.filter(s => !ru[id(s)] || !en[id(s)]);
  console.log(`source ${source.length}; translated ru ${source.length - source.filter(s => !ru[id(s)]).length}, en ${source.length - source.filter(s => !en[id(s)]).length}; missing ${miss.length}`);
}

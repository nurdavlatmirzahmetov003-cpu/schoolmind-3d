// M12 localization: collect every Kazakh UI / content string (the source language) → content/i18n/source.json
// Sources: content/**/*.json (not voice/), apps/game/src/**/*.ts(x) string literals, template-literal pieces and JSX text.
// The game translates on screen by exact (trimmed) text, so the extracted pieces are exactly what the DOM shows.
// Usage: node tools/i18n/extract.mjs  → prints counts; then translations go to content/i18n/{ru,en}.json (kk → text).
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const KK = /[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/;
const out = new Map(); // text → first source
const add = (raw, where) => {
  const t = raw.replace(/\s+/g, ' ').trim();
  if (!t || !KK.test(t) || t.length > 1200) return;
  if (!out.has(t)) out.set(t, where);
};
const walk = (dir, ext, fn) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p, ext, fn); else if (ext.some(e => f.name.endsWith(e))) fn(p); } };

// content JSON
walk(path.join(ROOT, 'content'), ['.json'], f => {
  if (/[\\/](voice|i18n)[\\/]/.test(f)) return;
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const visit = v => { if (typeof v === 'string') add(v, rel); else if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === 'object') Object.values(v).forEach(visit); };
  visit(JSON.parse(fs.readFileSync(f, 'utf8')));
});

// source code
walk(path.join(ROOT, 'apps/game/src'), ['.ts', '.tsx'], f => {
  if (f.endsWith('i18n.ts')) return; // its patterns hold Russian / English text
  const rel = path.relative(ROOT, f).replace(/\\/g, '/'); let src = fs.readFileSync(f, 'utf8');
  src = src.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''); // comments are English notes
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) add((m[1] ?? m[2]).replace(/\\n/g, ' ').replace(/\\(.)/g, '$1'), rel);
  for (const m of src.matchAll(/`((?:[^`\\]|\\.)*)`/g)) for (const piece of m[1].split(/\$\{(?:[^{}]|\{[^{}]*\})*\}/)) add(piece, rel);
  // JSX text, also the pieces next to {expressions}: <b>Барлығы {n} жұлдыз</b>
  if (f.endsWith('.tsx')) for (const m of src.matchAll(/[>}]([^<>{}]+)(?=[<{])/g)) if (!/[`$=\[\]]|=>|&&|\);/.test(m[1])) add(m[1], rel); // skip code between braces
});

// words the code joins with other text at run time (the composite translator looks them up on their own)
for (const w of ['эмоция']) add(w, 'extra');
// tab labels written as «emoji + words»: the emoji becomes a 3D picture (ui/fancy.tsx EmojiLabel), the words stay text
walk(path.join(ROOT, 'apps/game/src'), ['.ts', '.tsx'], f => {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/'(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*) ([^'\n]{2,40})'/gu)) add(m[2], 'extra');
});
const list = [...out.entries()].map(([text, from]) => ({ text, from }));
fs.mkdirSync(path.join(ROOT, 'content/i18n'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'content/i18n/source.json'), JSON.stringify(list.map(x => x.text), null, 0));
const chars = list.reduce((a, x) => a + x.text.length, 0);
const byFile = {}; for (const x of list) { const k = x.from.split('/').slice(0, 3).join('/'); byFile[k] = (byFile[k] ?? 0) + x.text.length; }
console.log(`${list.length} strings, ${chars} characters`); console.log(Object.entries(byFile).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}: ${v}`).join('\n'));

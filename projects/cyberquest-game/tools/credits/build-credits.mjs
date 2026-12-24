// Fix G3: the in-game credits screen is generated from docs/ASSET_LICENSES.md (the single source of truth for licences).
// Every «## Section» with a markdown table becomes a group; rows keep their cells (markdown links → text + url).
// Usage: node tools/credits/build-credits.mjs → content/credits.json
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const md = fs.readFileSync(path.join(ROOT, 'docs/ASSET_LICENSES.md'), 'utf8').split(/\r?\n/);
const clean = s => s.replace(/`/g, '').replace(/\*\*/g, '').replace(/~~/g, '').trim();
const groups = []; let g = null, header = null;
for (const line of md) {
  const h = line.match(/^##\s+(.*)$/);
  if (h) { g = { title: clean(h[1]), columns: [], rows: [] }; groups.push(g); header = null; continue; }
  if (!g || !line.trim().startsWith('|')) { header = line.trim().startsWith('|') ? header : null; continue; }
  const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(clean);
  if (cells.every(c => /^:?-{3,}:?$/.test(c))) continue; // separator row
  if (!header) { header = cells; g.columns = cells; continue; }
  const row = cells.map(c => { const m = c.match(/\[([^\]]+)\]\(([^)]+)\)/); return m ? `${m[1]} — ${m[2]}` : c; });
  g.rows.push(row);
}
const out = groups.filter(x => x.rows.length);
fs.writeFileSync(path.join(ROOT, 'content/credits.json'), JSON.stringify({ source: 'docs/ASSET_LICENSES.md', groups: out }, null, 1));
console.log(`${out.length} groups, ${out.reduce((a, x) => a + x.rows.length, 0)} rows`);

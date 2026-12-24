// Packs the 3D game into the friend's CyberQuest website: builds apps/game and copies the build plus the runtime assets
// (optimized models, audio, voice lines, HDR skies, icons, data, photos, 3D emoji, gallery portraits, the meshopt decoder) into <site>/dist/client/game3d/, where
// the site's «3D ойын» section loads it in an iframe. Every file stays under the 25 MB per-asset hosting limit.
// Usage: node tools/pipeline/pack-site.mjs [--no-build]
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SITE = path.join(ROOT, 'website', 'CyberQuest-v51', 'dist', 'client');
const OUT = path.join(SITE, 'game3d');
const RUNTIME = ['models-opt', 'audio', 'voice', 'env', 'icons', 'data', 'vendor', 'photos', 'emoji', 'thumbs', 'favicon.svg', 'embed.js']; // emoji: the 3D emoji (UI + emote effects), thumbs: gallery portraits (S4)

if (!process.argv.includes('--no-build')) execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const copy = (from, to) => fs.cpSync(from, to, { recursive: true });
const dist = path.join(ROOT, 'apps', 'game', 'dist');
for (const f of fs.readdirSync(dist)) if (f !== 'anim-lab.html') copy(path.join(dist, f), path.join(OUT, f));
for (const f of RUNTIME) { const src = path.join(ROOT, 'public', f); if (fs.existsSync(src)) copy(src, path.join(OUT, f)); }
// poster for the section (a frame from the game)
const poster = path.join(ROOT, 'docs', 'm7', 'rifle-in-hands.jpg');
if (fs.existsSync(poster)) copy(poster, path.join(OUT, 'poster.jpg'));

let total = 0, big = [];
const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), s = fs.statSync(p); if (s.isDirectory()) walk(p); else { total += s.size; if (s.size > 25 * 1024 * 1024) big.push(p); } } };
walk(OUT);
console.log(`game3d packed: ${(total / 1048576).toFixed(1)} MB → ${OUT}`);
if (big.length) console.warn('over 25 MB (hosting limit):', big);

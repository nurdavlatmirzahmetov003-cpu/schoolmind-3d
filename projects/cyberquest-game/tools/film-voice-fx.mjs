// Post-processing for the film voices: every line is levelled to the same loudness; MASK gets a lower, metallic voice,
// the phone scammer sounds like a phone call. Source: video/films/voice (untouched), result: video/films/voice-fx.
//   node tools/film-voice-fx.mjs [P1 …]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..'), SRC = path.join(ROOT, 'video', 'films', 'voice'), DST = path.join(ROOT, 'video', 'films', 'voice-fx');
const FF = fs.existsSync(path.join(ROOT, 'tools', 'ffmpeg', 'build', 'bin', 'ffmpeg.exe')) ? path.join(ROOT, 'tools', 'ffmpeg', 'build', 'bin', 'ffmpeg.exe') : 'ffmpeg';
const level = 'loudnorm=I=-18:TP=-2:LRA=9';
const FX = {
  // −3 semitones (24000 · 2^(−3/12) ≈ 20182 Hz played back at 24000, tempo restored), a short metallic double echo
  mask: 'asetrate=20182,aresample=24000,atempo=1.1892,aecho=0.85:0.55:11|23:0.28|0.16,bass=g=3:f=120,',
  // telephone band, a little grit
  damir: 'highpass=f=320,lowpass=f=3300,acompressor=threshold=-20dB:ratio=4:attack=5:release=80,',
};
// «бдж»: Gemini TTS sometimes leaves a short burst (a click, a breathy syllable) after the line has ended, or before it
// starts, separated from the speech by silence. Such bursts at the edges are removed; short isolated bursts in the
// middle (≤ 90 ms with silence on both sides) are reported for review, not removed (a laugh «ха» looks similar).
function declick(pcm, rate = 24000) {
  const x = Int16Array.from(new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1)), win = Math.round(rate * 0.01), n = Math.floor(x.length / win);
  const rms = new Float32Array(n); let peak = 0;
  for (let i = 0; i < n; i++) { let e = 0; for (let k = i * win; k < (i + 1) * win; k++) e += x[k] * x[k]; rms[i] = Math.sqrt(e / win); peak = Math.max(peak, rms[i]); }
  const thr = Math.max(50, 0.008 * peak), segs = [];
  for (let i = 0; i < n;) { if (rms[i] < thr) { i++; continue; } let j = i; while (j < n && rms.subarray(j, Math.min(n, j + 6)).some(v => v >= thr)) j++; segs.push([i, j]); i = j; }
  const found = [];
  if (!segs.length) return { pcm, found };
  const len = s => s[1] - s[0];
  while (segs.length > 1 && len(segs.at(-1)) < 18 && segs.at(-1)[0] - segs.at(-2)[1] >= 20) found.push(['end', segs.pop()]);
  while (segs.length > 1 && len(segs[0]) < 12 && segs[1][0] - segs[0][1] >= 20) found.push(['start', segs.shift()]);
  // short isolated bursts in the middle: noise-like (many zero crossings: a click, a breath, «бдж») → silenced;
  // voiced (a laugh «ха», a short word) → kept and listed for review
  const zcr = sg => { let c = 0; const a = sg[0] * win, b = sg[1] * win; for (let k = a + 1; k < b; k++) if ((x[k] >= 0) !== (x[k - 1] >= 0)) c++; return c / Math.max(1, b - a); };
  const mid = [], noisy = new Set();
  for (let k = 1; k < segs.length - 1; k++) if (len(segs[k]) <= 9 && segs[k][0] - segs[k - 1][1] >= 15 && segs[k + 1][0] - segs[k][1] >= 15) {
    const z = zcr(segs[k]); if (z > 0.15) { noisy.add(k); found.push(['middle', segs[k]]); } else mid.push(segs[k]);
  }
  // gate: everything outside the speech segments (pauses between words and phrases) is brought down to 6 %, with
  // 15 ms ramps, so clicks and breaths in the pauses vanish while the words stay untouched
  const keep = segs.filter((_, k) => !noisy.has(k)), gain = new Float32Array(n).fill(0.06);
  for (const [a, b] of keep) for (let i = Math.max(0, a - 3); i < Math.min(n, b + 4); i++) gain[i] = 1;
  // only real pauses (≥ 80 ms between words) are gated; the soft tail after the last word is never touched
  for (let k = 1; k < keep.length; k++) if (keep[k][0] - keep[k - 1][1] < 8) for (let i = keep[k - 1][1]; i < keep[k][0]; i++) gain[i] = 1;
  for (let i = keep.at(-1)[1]; i < n; i++) gain[i] = 1;
  for (let i = 1; i < n; i++) gain[i] = Math.max(gain[i], gain[i - 1] * 0.5); // release: halve per 10 ms
  for (let i = n - 2; i >= 0; i--) gain[i] = Math.max(gain[i], gain[i + 1] * 0.5); // attack
  for (let i = 0; i < n; i++) { const g0 = gain[i], g1 = i + 1 < n ? gain[i + 1] : g0; for (let k = 0; k < win; k++) { const idx = i * win + k; x[idx] = Math.round(x[idx] * (g0 + (g1 - g0) * k / win)); } }
  segs.splice(0, segs.length, ...keep);
  const start = Math.max(0, segs[0][0] * win - Math.round(rate * 0.06)), end = Math.min(x.length, segs.at(-1)[1] * win + Math.round(rate * 0.3));
  const out = x.subarray(start, end), fade = Math.min(Math.round(rate * 0.02), out.length >> 2);
  for (let k = 0; k < fade; k++) { const g = k / fade; out[k] = Math.round(out[k] * g); out[out.length - 1 - k] = Math.round(out[out.length - 1 - k] * g); }
  return { pcm: Buffer.from(out.buffer, out.byteOffset, out.byteLength), found: found.map(([w, s]) => `${w} ${(s[0] / 100).toFixed(2)}s`), mid: mid.map(s => `${(s[0] / 100).toFixed(2)}–${(s[1] / 100).toFixed(2)}s`) };
}
const wavHead = (len, rate = 24000) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + len, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(len, 40); return h; };
const report = { removed: {}, review: {} };
const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
const only = process.argv.slice(2).filter(a => /^[PMU]\d$/.test(a));
let n = 0;
for (const key of Object.keys(manifest.lines)) {
  const line = manifest.lines[key]; if (only.length && !only.includes(line.film)) continue;
  const who = key.split('-').pop(), src = path.join(SRC, key + '.wav'), dst = path.join(DST, key + '.wav');
  if (!fs.existsSync(src)) continue;
  if (!process.argv.includes('--force') && fs.existsSync(dst) && fs.statSync(dst).mtimeMs > fs.statSync(src).mtimeMs) continue;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const raw = fs.readFileSync(src), d = declick(raw.subarray(44)), tmp = dst + '.tmp.wav';
  fs.writeFileSync(tmp, Buffer.concat([wavHead(d.pcm.length), d.pcm]));
  if (d.found.length) report.removed[key] = d.found;
  if (d.mid?.length) report.review[key] = d.mid;
  // a little room before/after so the echo tail is not cut
  const af = `apad=pad_dur=0.25,${FX[who] || ''}${level},aresample=48000`;
  const r = spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-af', af, '-ac', '1', '-c:a', 'pcm_s16le', dst], { encoding: 'utf8' });
  fs.rmSync(tmp, { force: true });
  if (r.status !== 0) { console.log('✗', key, r.stderr.slice(-300)); continue; }
  n++;
}
fs.writeFileSync(path.join(DST, 'declick.json'), JSON.stringify(report, null, 1));
console.log('removed at the edges:', JSON.stringify(report.removed));
console.log('to review (middle):', JSON.stringify(report.review));
console.log(`processed ${n} lines → ${path.relative(ROOT, DST)}`);

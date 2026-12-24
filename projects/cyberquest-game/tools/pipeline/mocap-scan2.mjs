// Finds upright idle segments and prints lean angles for steady locomotion windows in LAFAN1.
// Usage: node tools/pipeline/mocap-scan2.mjs idle|lean <fileFilter> [from to]
import fs from 'node:fs'; import path from 'node:path';
import { v, parseBVH, bvhPositions, UP } from './lib/mocap.mjs';
const DIR = 'assets-src/mocap/lafan1'; const kind = process.argv[2], filter = process.argv[3] || '';
const runs = (flags, minLen) => { const out = []; let s = -1; for (let i = 0; i <= flags.length; i++) { if (flags[i] && s < 0) s = i; else if (!flags[i] && s >= 0) { if (i - s >= minLen) out.push([s, i - 1]); s = -1; } } return out; };
const leanDeg = p => { const d = v.sub(p.Neck, p.Hips); return Math.atan2(Math.hypot(d[0], d[2]), d[1]) * 180 / Math.PI; };
for (const file of fs.readdirSync(DIR).filter(f => f.endsWith('.bvh') && f.includes(filter))) {
  const bvh = parseBVH(path.join(DIR, file)); const P = bvhPositions(bvh), n = P.length, dt = bvh.dt;
  const sp = P.map((p, i) => { const a = P[Math.max(0, i - 3)].Hips, b = P[Math.min(n - 1, i + 3)].Hips; return Math.hypot(b[0] - a[0], b[2] - a[2]) / (6 * dt); });
  if (kind === 'idle') {
    const headMax = Math.max(...P.map(p => p.Head[1]));
    const ok = P.map((p, i) => {
      const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)];
      const feet = (v.len(v.sub(b.Foot_L, a.Foot_L)) + v.len(v.sub(b.Foot_R, a.Foot_R))) / (6 * dt);
      const hands = (v.len(v.sub(b.Hand_L, a.Hand_L)) + v.len(v.sub(b.Hand_R, a.Hand_R))) / (6 * dt);
      return sp[i] < 0.1 && feet < 0.15 && hands < 0.5 && leanDeg(p) < 7 && p.Head[1] > headMax - 0.06 && p.Hand_L[1] < p.Hips[1] + 0.05 && p.Hand_R[1] < p.Hips[1] + 0.05 && Math.abs(p.Foot_L[1] - p.Foot_R[1]) < 0.05;
    });
    for (const [a, b] of runs(ok, 60)) { const st = v.len(v.sub(P[a].Foot_L, P[a].Foot_R)); console.log(`${((b - a) * dt).toFixed(2)}s ${file} ${a}-${b} stance=${st.toFixed(2)} lean=${leanDeg(P[a]).toFixed(1)} handL=${(P[a].Hand_L[1] - P[a].Hips[1]).toFixed(2)}`); }
  }
  if (kind === 'lean') {
    const [from, to] = [+process.argv[4], +process.argv[5]];
    for (let a = from; a < to; a += 15) { const s = P.slice(a, a + 30); console.log(file, `${a}-${a + 30}`, 'speed', (sp.slice(a, a + 30).reduce((x, y) => x + y, 0) / 30).toFixed(2), 'lean', (s.reduce((x, p) => x + leanDeg(p), 0) / 30).toFixed(1)); }
  }
}

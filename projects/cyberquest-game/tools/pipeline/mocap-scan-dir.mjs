// Finds windows of steady backward / sideways walking in LAFAN1 takes (velocity measured in the body frame).
import fs from 'node:fs'; import path from 'node:path';
import { v, parseBVH, bvhPositions, UP } from './lib/mocap.mjs';
const DIR = 'assets-src/mocap/lafan1'; const filter = process.argv[2] || 'walk';
for (const file of fs.readdirSync(DIR).filter(f => f.endsWith('.bvh') && f.includes(filter))) {
  const bvh = parseBVH(path.join(DIR, file)); const P = bvhPositions(bvh), n = P.length, dt = bvh.dt, W = 50;
  const H0 = P.map(p => p.Hips[1]).sort((a, b) => a - b)[Math.floor(n * 0.8)];
  const vel = P.map((p, i) => { const a = P[Math.max(0, i - 3)].Hips, b = P[Math.min(n - 1, i + 3)].Hips; const d = [(b[0] - a[0]) / (6 * dt), 0, (b[2] - a[2]) / (6 * dt)]; const l = v.norm(v.sub(p.UpperLeg_L, p.UpperLeg_R)), f = v.norm(v.cross(l, UP)); return [v.dot(d, f), v.dot(d, [l[0], 0, l[2]]), p.Hips[1] / H0]; });
  const out = [];
  for (let a = 0; a + W < n; a += 5) {
    const s = vel.slice(a, a + W); const mf = s.reduce((x, y) => x + y[0], 0) / W, ml = s.reduce((x, y) => x + y[1], 0) / W;
    const sd = Math.sqrt(s.reduce((x, y) => x + (y[0] - mf) ** 2 + (y[1] - ml) ** 2, 0) / W); const minH = Math.min(...s.map(y => y[2]));
    if (minH < 0.9) continue;
    if (mf < -0.6 && Math.abs(ml) < 0.25) out.push(['back', a, mf, ml, sd]);
    if (ml > 0.6 && Math.abs(mf) < 0.25) out.push(['left', a, mf, ml, sd]);
    if (ml < -0.6 && Math.abs(mf) < 0.25) out.push(['right', a, mf, ml, sd]);
  }
  for (const k of ['back', 'left', 'right']) for (const o of out.filter(o => o[0] === k).sort((x, y) => x[4] - y[4]).slice(0, 2)) console.log(file, k, `${o[1]}-${o[1] + W}`, `fwd=${o[2].toFixed(2)} left=${o[3].toFixed(2)} sd=${o[4].toFixed(2)}`);
}

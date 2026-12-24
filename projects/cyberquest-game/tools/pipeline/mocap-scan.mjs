// Scans long mocap takes (LAFAN1) and lists candidate segments: idle, jumps, crouch, steady run/sprint, slide-like poses.
// Usage: node tools/pipeline/mocap-scan.mjs <kind> [fileFilter]
//   kind: idle | jump | crouch | steady | low
import fs from 'node:fs';
import path from 'node:path';
import { v, parseBVH, bvhPositions, UP } from './lib/mocap.mjs';

const DIR = 'assets-src/mocap/lafan1';
const kind = process.argv[2] || 'jump';
const filter = process.argv[3] || '';
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.bvh') && f.includes(filter));

const runs = (flags, minLen) => { const out = []; let s = -1; for (let i = 0; i <= flags.length; i++) { if (flags[i] && s < 0) s = i; else if (!flags[i] && s >= 0) { if (i - s >= minLen) out.push([s, i - 1]); s = -1; } } return out; };

for (const file of files) {
  const themes = { idle: /walk|aiming|multiple|push1/, jump: /jumps|obstacles/, crouch: /aiming|ground|obstacles|walk/, steady: /run|sprint|walk/, low: /ground|fallAndGetUp|obstacles/ };
  if (!themes[kind].test(file)) continue;
  const bvh = parseBVH(path.join(DIR, file));
  const P = bvhPositions(bvh), n = P.length, dt = bvh.dt;
  const hipY = P.map(p => p.Hips[1]);
  const H0 = [...hipY].sort((a, b) => a - b)[Math.floor(n * 0.8)]; // standing hips height
  const sp = P.map((p, i) => { const a = P[Math.max(0, i - 3)].Hips, b = P[Math.min(n - 1, i + 3)].Hips; return Math.hypot(b[0] - a[0], b[2] - a[2]) / (6 * dt); });
  const footLow = P.map(p => Math.min(p.Foot_L[1], p.Foot_R[1]));
  const footRest = [...footLow].sort((a, b) => a - b)[Math.floor(n * 0.2)];
  const heading = P.map(p => { const l = v.sub(p.UpperLeg_L, p.UpperLeg_R); const f = v.cross(l, UP); return Math.atan2(f[0], f[2]); });
  const yawRate = heading.map((h, i) => { const a = heading[Math.max(0, i - 5)], b = heading[Math.min(n - 1, i + 5)]; let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) / (10 * dt); });
  const fmt = x => x.toFixed(2);
  if (kind === 'idle') {
    const handsLow = P.map(p => p.Hand_L[1] < p.Hips[1] + 0.05 && p.Hand_R[1] < p.Hips[1] + 0.05);
    const feetMove = P.map((p, i) => { const a = P[Math.max(0, i - 3)], b = P[Math.min(n - 1, i + 3)]; return (v.len(v.sub(b.Foot_L, a.Foot_L)) + v.len(v.sub(b.Foot_R, a.Foot_R))) / (6 * dt); });
    const ok = P.map((p, i) => sp[i] < 0.12 && feetMove[i] < 0.2 && hipY[i] > H0 * 0.93 && handsLow[i] && Math.abs(p.Foot_L[1] - p.Foot_R[1]) < 0.08);
    for (const [a, b] of runs(ok, 75)) {
      const stance = v.len(v.sub(P[a].Foot_L, P[a].Foot_R));
      console.log(`${file} idle ${a}-${b} (${fmt((b - a) * dt)}s) stanceWidth=${fmt(stance)}`);
    }
  }
  if (kind === 'jump') {
    const air = footLow.map(y => y > footRest + 0.12);
    for (const [a, b] of runs(air, +(process.env.MINAIR || 5))) {
      const apex = Math.max(...hipY.slice(a, b + 1));
      console.log(`${file} jump air ${a}-${b} (${fmt((b - a) * dt)}s) apexHips=${fmt(apex)} H0=${fmt(H0)} speedIn=${fmt(sp[Math.max(0, a - 5)])} speedOut=${fmt(sp[Math.min(n - 1, b + 8)])} footMin=${fmt(Math.max(...footLow.slice(a, b + 1)))}`);
    }
  }
  if (kind === 'crouch') {
    const low = hipY.map((y, i) => y < H0 * 0.74 && y > H0 * 0.45 && P[i].Head[1] > y + 0.3);
    for (const [a, b] of runs(low, 45)) {
      const s = sp.slice(a, b + 1), mean = s.reduce((x, y) => x + y, 0) / s.length;
      const yr = yawRate.slice(a, b + 1).reduce((x, y) => x + y, 0) / s.length;
      console.log(`${file} crouch ${a}-${b} (${fmt((b - a) * dt)}s) meanSpeed=${fmt(mean)} hips=${fmt(Math.min(...hipY.slice(a, b + 1)) / H0)}-${fmt(Math.max(...hipY.slice(a, b + 1)) / H0)} yawRate=${fmt(yr)}`);
    }
  }
  if (kind === 'steady') {
    // 2-second windows moving in a straight line at a steady speed
    const W = Math.round(2 / dt); const found = [];
    for (let a = 0; a + W < n; a += 10) {
      const s = sp.slice(a, a + W), mean = s.reduce((x, y) => x + y, 0) / W;
      const sd = Math.sqrt(s.reduce((x, y) => x + (y - mean) ** 2, 0) / W);
      const yr = yawRate.slice(a, a + W).reduce((x, y) => x + y, 0) / W;
      const upright = Math.min(...hipY.slice(a, a + W)) > H0 * 0.85;
      if (mean > 0.8 && sd / mean < 0.12 && yr < +(process.env.MAXYAW || 0.25) && upright) found.push({ a, mean, sd, yr });
    }
    found.sort((x, y) => x.yr + x.sd / x.mean - (y.yr + y.sd / y.mean));
    // print the best windows per speed band
    for (const [lo, hi, label] of [[0.8, 1.9, 'walk'], [1.9, 3.2, 'jog'], [3.2, 4.8, 'run'], [4.8, 99, 'sprint']]) {
      const c = found.filter(f => f.mean >= lo && f.mean < hi).slice(0, 3);
      for (const f of c) console.log(`${file} ${label} ${f.a}-${f.a + W} speed=${fmt(f.mean)} sd=${fmt(f.sd)} yawRate=${fmt(f.yr)}`);
    }
  }
  if (kind === 'low') {
    // slide-like: hips low, torso leaning back, at least one foot well ahead of the hips
    const cand = P.map((p, i) => {
      const l = v.sub(p.UpperLeg_L, p.UpperLeg_R), f = v.norm(v.cross(l, UP));
      const ahead = Math.max(v.dot(v.sub(p.Foot_L, p.Hips), f), v.dot(v.sub(p.Foot_R, p.Hips), f));
      const lean = v.dot(v.sub(p.Chest, p.Hips), f);
      return hipY[i] < H0 * 0.5 && hipY[i] > H0 * 0.22 && ahead > 0.45 && lean < -0.02 && p.Head[1] > hipY[i] + 0.25;
    });
    for (const [a, b] of runs(cand, 8)) console.log(`${file} slide-like ${a}-${b} (${fmt((b - a) * dt)}s) hips=${fmt(hipY[a] / H0)} speed=${fmt(sp[a])}`);
  }
}

// Closes the supplied city so it never ends in empty space (milestone M4).
// 1. Rasterises the city + street approach top-down (1 m cells, highest surface per cell).
// 2. The playable area is a fixed outline (main block, the street to the garage, the garage). Where a walkable street
//    reaches the outline it is an "opening": it gets an energy barrier, and the street continues outside as a corridor.
// 3. Everything else around the city (and the empty lots inside it) is packed with filler towers, laid out along the
//    continued streets and a few extra cross streets, up to ~250 m out. Mountains and fog are added at runtime.
// Output: public/data/city-edges.json  { outline, openings, towers:[[cx,cz,w,d,h,style,inCity]], corridors }
// Usage: node tools/pipeline/city-edges.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'node:fs';

const OUT = 'public/data/city-edges.json';
/** playable outline (world x, z), counter-clockwise looking from above; garage x −10.5…13.5, z 119…137 */
const OUTLINE = [[-89, -44], [89, -44], [89, 46], [26, 46], [26, 115], [13, 115], [13, 119], [13.5, 119], [13.5, 137], [-10.5, 137], [-10.5, 119], [-11, 119], [-11, 115], [-26, 115], [-26, 46], [-89, 46]];
const REGION = { x0: -260, z0: -240, x1: 260, z1: 340 };
/** extra (visual) streets outside the city: [axis, centre, width] */
/** keep these spots free of filler towers: the five signal towers and MASK's spire (apps/game/src/world/towers.ts) */
const RESERVED = [[-128, -70, 14], [118, -96, 14], [150, 70, 14], [-160, 95, 14], [40, 205, 14], [-10, -230, 26]];
const EXTRA = [['z', -95, 10], ['z', -150, 10], ['z', -205, 10], ['z', 165, 10], ['z', 225, 10], ['z', 290, 10], ['x', -135, 10], ['x', -190, 10], ['x', -240, 8], ['x', 135, 10], ['x', 190, 10], ['x', 240, 8]];

// ---------- raster ----------
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const tf = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const W = REGION.x1 - REGION.x0, H = REGION.z1 - REGION.z0, top = new Float32Array(W * H).fill(-99);
const cellOf = (x, z) => [Math.floor(x - REGION.x0), Math.floor(z - REGION.z0)];
for (const id of ['cyberpunk-city', 'city-garage-approach-v1']) {
  const doc = await io.read(`public/models/${id}.glb`);
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), idx = prim.getIndices(), v = [0, 0, 0], P = [];
      for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); P.push(tf(M, v[0], v[1], v[2])); }
      const n = idx ? idx.getCount() : pos.getCount();
      for (let t = 0; t < n; t += 3) {
        const a = P[idx ? idx.getScalar(t) : t], b = P[idx ? idx.getScalar(t + 1) : t + 1], c = P[idx ? idx.getScalar(t + 2) : t + 2];
        const [i0, j0] = cellOf(Math.min(a[0], b[0], c[0]), Math.min(a[2], b[2], c[2])), [i1, j1] = cellOf(Math.max(a[0], b[0], c[0]), Math.max(a[2], b[2], c[2]));
        const y = Math.max(a[1], b[1], c[1]), thin = i1 - i0 <= 1 || j1 - j0 <= 1;
        for (let j = Math.max(0, j0); j <= j1 && j < H; j++) for (let i = Math.max(0, i0); i <= i1 && i < W; i++) {
          if (!thin) { // cell centre inside the triangle (xz)?
            const px = i + REGION.x0 + 0.5, pz = j + REGION.z0 + 0.5;
            const d1 = (px - b[0]) * (a[2] - b[2]) - (a[0] - b[0]) * (pz - b[2]), d2 = (px - c[0]) * (b[2] - c[2]) - (b[0] - c[0]) * (pz - c[2]), d3 = (px - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (pz - a[2]);
            if ((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) continue;
          }
          if (y > top[j * W + i]) top[j * W + i] = y;
        }
      }
    }
  }
}
// the garage is a separate model: mark its footprint as solid
for (let z = 119; z < 137; z++) for (let x = -10.5; x < 13.5; x++) { const [i, j] = cellOf(x, z); top[j * W + i] = 8; }
const at = (x, z) => { const [i, j] = cellOf(x, z); return i < 0 || j < 0 || i >= W || j >= H ? -99 : top[j * W + i]; };

// ---------- inside test ----------
function inside(x, z) { let c = false; for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) { const [xi, zi] = OUTLINE[i], [xj, zj] = OUTLINE[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; }

// ---------- openings: walkable street cells right inside the outline ----------
const openings = [], corridors = [];
for (let k = 0; k < OUTLINE.length; k++) {
  const [ax, az] = OUTLINE[k], [bx, bz] = OUTLINE[(k + 1) % OUTLINE.length], len = Math.hypot(bx - ax, bz - az); if (len < 2) continue;
  const dx = (bx - ax) / len, dz = (bz - az) / len;
  // outward normal: probe both sides
  let nx = dz, nz = -dx; if (inside(ax + dx * len * 0.5 + nx, az + dz * len * 0.5 + nz)) { nx = -nx; nz = -nz; }
  let run = null; const segs = [];
  for (let s = 0.5; s < len; s += 1) {
    const x = ax + dx * s - nx * 0.6, z = az + dz * s - nz * 0.6, y = at(x, z), walk = y > -2 && y < 0.8;
    if (walk) { if (run && s - run.b <= 1.5) run.b = s; else segs.push(run = { a: s, b: s }); }
  }
  for (const r of segs) {
    if (r.b - r.a < 2) continue;
    const a = [ax + dx * (r.a - 0.5), az + dz * (r.a - 0.5)], b = [ax + dx * (r.b + 0.5), az + dz * (r.b + 0.5)], width = r.b - r.a + 1;
    openings.push({ a: a.map(v => +v.toFixed(2)), b: b.map(v => +v.toFixed(2)), n: [nx, nz], width });
    // short openings are streets leaving the city: keep them open outside as corridors; long ones are edge sidewalks
    if (width >= 5 && width <= 16) corridors.push({ a, b, n: [nx, nz] });
  }
}

// ---------- free cells for filler towers ----------
const free = new Uint8Array(W * H);
const solid = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) solid[k] = top[k] > -50 ? 1 : 0;
// distance to solid (chebyshev, up to 3)
const near = (i, j, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < W && jj < H && solid[jj * W + ii]) return true; } return false; };
const inCorridor = (x, z) => corridors.some(c => {
  const ux = c.b[0] - c.a[0], uz = c.b[1] - c.a[1], L = Math.hypot(ux, uz), tx = ux / L, tz = uz / L, px = x - c.a[0], pz = z - c.a[1];
  const along = px * tx + pz * tz, out = px * c.n[0] + pz * c.n[1];
  return along > -1.5 && along < L + 1.5 && out > -2 && out < 600;
});
const onExtra = (x, z) => EXTRA.some(([ax, c, w]) => Math.abs((ax === 'z' ? z : x) - c) < w / 2);
// lots must not overlap the playable outline (2 m margin), and leave a 2 m gap to any city geometry
const nearOutline = (x, z) => inside(x, z) || inside(x + 2, z) || inside(x - 2, z) || inside(x, z + 2) || inside(x, z - 2);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = i + REGION.x0 + 0.5, z = j + REGION.z0 + 0.5, k = j * W + i;
  if (solid[k] || near(i, j, 2) || inCorridor(x, z) || onExtra(x, z) || RESERVED.some(([rx, rz, rr]) => (x - rx) ** 2 + (z - rz) ** 2 < rr * rr)) continue;
  const inCity = inside(x, z);
  if (!inCity && nearOutline(x, z)) continue;
  free[k] = inCity ? 2 : 1; // 2 = empty lot inside the city
}

// ---------- pack towers ----------
let seed = 4040; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const used = new Uint8Array(W * H), towers = [];
const ok = (i, j, kind) => i >= 0 && j >= 0 && i < W && j < H && free[j * W + i] === kind && !used[j * W + i];
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const kind = free[j * W + i]; if (!kind || used[j * W + i]) continue;
  const tw = 12 + Math.floor(rnd() * 16), td = 12 + Math.floor(rnd() * 16);
  let w = 0; while (w < tw && ok(i + w, j, kind)) w++;
  let d = 0; grow: while (d < td) { for (let a = 0; a < w; a++) if (!ok(i + a, j + d, kind)) break grow; d++; }
  for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) used[(j + b) * W + i + a] = 1;
  if (w < 4 || d < 4) continue;
  const cx = i + REGION.x0 + w / 2, cz = j + REGION.z0 + d / 2, dist = Math.hypot(cx, cz - 40);
  let h = 16 + rnd() * 34 + Math.max(0, dist - 90) * 0.35 * rnd();
  if (kind === 2) h = Math.min(h, 45);
  if (rnd() < 0.05 && dist > 110) h = 130 + rnd() * 90; // distant landmark towers
  towers.push([+cx.toFixed(1), +cz.toFixed(1), w - 1, d - 1, +h.toFixed(1), Math.floor(rnd() * 6), kind === 2 ? 1 : 0]);
}

fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ outline: OUTLINE, openings, corridors: corridors.map(c => ({ a: c.a, b: c.b, n: c.n })), extra: EXTRA, region: REGION, towers }));
console.log(`openings ${openings.length} (corridors ${corridors.length}), towers ${towers.length} (${towers.filter(t => t[4] > 120).length} landmarks) → ${OUT}`);
for (const o of openings) console.log('  opening', o.a, '→', o.b, 'w', o.width);

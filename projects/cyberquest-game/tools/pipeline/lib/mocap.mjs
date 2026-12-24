// Shared mocap utilities: tiny vector/quaternion math, BVH parsing, forward kinematics with canonical joint names.
import fs from 'node:fs';

// ---------- math (column vectors, Hamilton quaternions [x,y,z,w]) ----------
export const v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const q = {
  mul: (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  conj: a => [-a[0], -a[1], -a[2], a[3]],
  axis: (ax, ang) => { const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; },
  rot: (qq, p) => { const t = q.mul(q.mul(qq, [p[0], p[1], p[2], 0]), q.conj(qq)); return [t[0], t[1], t[2]]; },
  norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
  slerp: (a, b, t) => {
    let d = q.dot(a, b); if (d < 0) { b = b.map(x => -x); d = -d; }
    if (d > 0.9995) return q.norm(a.map((x, i) => x + (b[i] - x) * t));
    const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return a.map((x, i) => x * wa + b[i] * wb);
  },
  // rotation matrix given as columns c0,c1,c2 → quaternion
  fromCols: (c0, c1, c2) => {
    const m00 = c0[0], m10 = c0[1], m20 = c0[2], m01 = c1[0], m11 = c1[1], m21 = c1[2], m02 = c2[0], m12 = c2[1], m22 = c2[2];
    const tr = m00 + m11 + m22; let x, y, z, w;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s; }
    else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s; }
    else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s; }
    else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4; }
    return q.norm([x, y, z, w]);
  },
};
/** Orthonormal frame from a primary direction d and a secondary hint p, as a quaternion. */
export const frameQ = (d, p) => {
  const a = v.norm(d); let b = v.sub(p, v.scale(a, v.dot(a, p)));
  if (v.len(b) < 1e-6) b = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  b = v.norm(v.sub(b, v.scale(a, v.dot(a, b))));
  return q.fromCols(a, b, v.cross(a, b));
};
export const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
export const UP = [0, 1, 0], FWD = [0, 0, 1], LEFT = [1, 0, 0];

// ---------- BVH ----------
// canonical joint names used by the retargeter ← names found in the datasets
const ALIAS = {
  // LAFAN1 (Ubisoft)
  LeftUpLeg: 'UpperLeg_L', LeftLeg: 'LowerLeg_L', LeftFoot: 'Foot_L', LeftToe: 'Toes_L',
  RightUpLeg: 'UpperLeg_R', RightLeg: 'LowerLeg_R', RightFoot: 'Foot_R', RightToe: 'Toes_R',
  Spine1: 'Spine1', Spine2: 'Chest',
  LeftShoulder: 'Shoulder_L', LeftArm: 'UpperArm_L', LeftForeArm: 'LowerArm_L', LeftHand: 'Hand_L',
  RightShoulder: 'Shoulder_R', RightArm: 'UpperArm_R', RightForeArm: 'LowerArm_R', RightHand: 'Hand_R',
};

const cache = new Map();
export function parseBVH(file) {
  if (cache.has(file)) return cache.get(file);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  const joints = []; const stack = []; let i = 0, cur = null;
  for (; i < lines.length; i++) {
    const t = lines[i].trim().split(/\s+/);
    if (t[0] === 'ROOT' || t[0] === 'JOINT') { cur = { name: ALIAS[t[1]] || t[1], parent: stack.length ? stack[stack.length - 1] : -1, offset: [0, 0, 0], channels: [], end: null }; joints.push(cur); }
    else if (t[0] === 'End') cur = { endOf: joints.length - 1 };
    else if (t[0] === '{') stack.push(cur.endOf !== undefined ? -2 : joints.length - 1);
    else if (t[0] === '}') stack.pop();
    else if (t[0] === 'OFFSET') { const o = t.slice(1, 4).map(Number); if (cur.endOf !== undefined) joints[cur.endOf].end = o; else cur.offset = o; }
    else if (t[0] === 'CHANNELS') cur.channels = t.slice(2);
    else if (t[0] === 'MOTION') break;
  }
  const frames = +lines[i + 1].trim().split(/\s+/).pop(), dt = +lines[i + 2].trim().split(/\s+/).pop();
  const data = [];
  for (let k = 0; k < frames; k++) data.push(Float64Array.from(lines[i + 3 + k].trim().split(/\s+/), Number));
  const bvh = { joints, frames, dt, data };
  cache.set(file, bvh);
  return bvh;
}

const AX = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] }, DEG = Math.PI / 180;
/** Forward kinematics for frames [from, to] → array of { jointName: [x,y,z] in meters }. */
export function bvhPositions(bvh, from = 0, to = bvh.frames - 1) {
  const out = [];
  for (let fi = from; fi <= to; fi++) {
    const row = bvh.data[fi]; let k = 0; const wr = [], wp = [], o = {};
    for (let ji = 0; ji < bvh.joints.length; ji++) {
      const j = bvh.joints[ji];
      const t = j.offset.slice(); let r = [0, 0, 0, 1];
      for (const c of j.channels) {
        const val = row[k++];
        if (c.endsWith('position')) t['XYZ'.indexOf(c[0])] = val;
        else r = q.mul(r, q.axis(AX[c[0]], val * DEG)); // intrinsic, in the listed order
      }
      if (j.parent < 0) { wp[ji] = t; wr[ji] = r; }
      else { wp[ji] = v.add(wp[j.parent], q.rot(wr[j.parent], t)); wr[ji] = q.mul(wr[j.parent], r); }
      o[j.name] = v.scale(wp[ji], 0.01);
    }
    out.push(o);
  }
  return out;
}

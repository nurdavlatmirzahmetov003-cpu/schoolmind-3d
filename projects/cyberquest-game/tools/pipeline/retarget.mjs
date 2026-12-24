// Retargets BVH motion capture onto the CyberQuest hero rigs and stores the result as glTF animation clips.
//
// Method (rig-agnostic, rest-pose independent): every frame, each mapped target bone is rotated so that its
// rest "frame" (bone direction + hinge/side axis) matches the source bone's current frame, computed from the
// mocap joint POSITIONS. Elbows and knees use their bend plane as the hinge, so T-pose, A-pose and odd local
// bone axes all work. Head and feet use a delta from a neutral standing reference pose. Hips get vertical bob
// and sway scaled by leg length; locomotion becomes in-place and always faces forward (turning removed).
// Loops are cut at the best-matching cycle and their seam is blended; ground speed is measured from foot contacts.
//
// Usage: node tools/pipeline/retarget.mjs [heroIds...] [--only clip1,clip2]
// Input:  public/models/<id>.glb, public/data/manifest.json (boneMap), assets-src/mocap/<set>/*.bvh, tools/pipeline/clips.mjs
// Output: public/models-rig/<id>.glb (original model + clips), public/data/clips.json, docs/retarget-report.json
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'node:fs';
import path from 'node:path';
import { v, q, frameQ, smooth, UP, FWD, LEFT, parseBVH, bvhPositions } from './lib/mocap.mjs';
import { CLIPS, SETS } from './clips.mjs';

const args = process.argv.slice(2);
const onlyIdx = args.indexOf('--only');
const ONLY = onlyIdx >= 0 ? new Set(args[onlyIdx + 1].split(',')) : null;
const HEROES = args.filter((a, i) => !a.startsWith('--') && !(onlyIdx >= 0 && i === onlyIdx + 1));
const heroIds = HEROES.length ? HEROES : ['kai', 'aiko', 'ren', 'yuna', 'mask'];
const OUT = path.resolve('public/models-rig');

// ---------- source preparation ----------
const circMean = a => Math.atan2(a.reduce((s, h) => s + Math.sin(h), 0), a.reduce((s, h) => s + Math.cos(h), 0));

/** Loads frames [a,b] (+margin) of a take in an in-place, forward-facing space. */
function loadSource(set, file, a, b) {
  const bvh = parseBVH(path.join('assets-src/mocap', set, file));
  const M = 20; // margin for smoothing windows
  const from = Math.max(0, (a ?? 0) - M), to = Math.min(bvh.frames - 1, (b ?? bvh.frames - 1) + M);
  const P = bvhPositions(bvh, from, to), n = P.length;
  const heading = P.map(p => { const f = v.cross(v.sub(p.UpperLeg_L, p.UpperLeg_R), UP); return Math.atan2(f[0], f[2]); });
  const W = 15;
  const frames = P.map((p, i) => {
    const lo = Math.max(0, i - W), hi = Math.min(n - 1, i + W);
    const yaw = q.axis(UP, -circMean(heading.slice(lo, hi + 1)));
    let x = 0, z = 0; for (let j = lo; j <= hi; j++) { x += P[j].Hips[0]; z += P[j].Hips[2]; }
    const c = [x / (hi - lo + 1), 0, z / (hi - lo + 1)];
    const o = {}; for (const k in p) o[k] = q.rot(yaw, v.sub(p[k], c)); return o;
  });
  const first = (a ?? 0) - from, last = first + ((b ?? bvh.frames - 1) - (a ?? 0));
  return { frames, dt: bvh.dt, first, last, P0: P };
}

/** Best loop inside [a,b]: two frames `cycle` seconds apart with the most similar pose and motion direction. */
function findCycle(F, a, b, dt, [minS, maxS]) {
  const keys = ['Foot_L', 'Foot_R', 'Hand_L', 'Hand_R', 'LowerLeg_L', 'LowerLeg_R'];
  const feat = F.map((f, i) => { const g = F[Math.min(F.length - 1, i + 2)]; return keys.flatMap(k => { const p = v.sub(f[k], f.Hips), d = v.sub(v.sub(g[k], g.Hips), p); return [...p, d[0] * 3, d[1] * 3, d[2] * 3]; }); });
  let best = [a, b], bestErr = Infinity;
  const lo = Math.round(minS / dt), hi = Math.round(maxS / dt);
  for (let i = a; i < b; i++) for (let j = i + lo; j <= Math.min(b, i + hi); j++) {
    let e = 0; for (let k = 0; k < feat[i].length; k++) e += (feat[i][k] - feat[j][k]) ** 2;
    if (e < bestErr) { bestErr = e; best = [i, j]; }
  }
  return best;
}

/** Ground speed from foot contacts: while a foot is planted it moves backwards at the body's speed. */
function contactSpeed(F, a, b, dt) {
  const floor = Math.min(...F.slice(a, b + 1).map(f => Math.min(f.Foot_L[1], f.Foot_R[1])));
  let sum = 0, n = 0;
  for (let i = a; i < b; i++) for (const k of ['Foot_L', 'Foot_R']) {
    if (F[i][k][1] < floor + 0.035 && F[i + 1][k][1] < floor + 0.035) { sum += Math.hypot(F[i + 1][k][0] - F[i][k][0], F[i + 1][k][2] - F[i][k][2]) / dt; n++; }
  }
  return n ? sum / n : 0;
}

/** Source bone frames (world quaternions of abstract direction+hinge frames) for one pose. */
function srcBones(f) {
  const hipL = v.sub(f.UpperLeg_L, f.UpperLeg_R), shL = v.sub(f.UpperArm_L, f.UpperArm_R);
  const chestFwd = v.cross(shL, UP), hipFwd = v.cross(hipL, UP);
  const limb = (a, b, c, fwdRef, sign) => {
    const u = v.sub(f[b], f[a]), w = v.sub(f[c], f[b]);
    const n = v.cross(u, w), bend = v.len(n) / (v.len(u) * v.len(w) || 1);
    const fallback = v.cross(u, v.scale(fwdRef, sign));
    const pole = v.lerp(v.norm(fallback), v.norm(n), smooth(0.08, 0.3, bend));
    return [frameQ(u, pole), frameQ(w, pole)];
  };
  const [lUA, lLA] = limb('UpperArm_L', 'LowerArm_L', 'Hand_L', chestFwd, 1);
  const [rUA, rLA] = limb('UpperArm_R', 'LowerArm_R', 'Hand_R', chestFwd, 1);
  const [lUL, lLL] = limb('UpperLeg_L', 'LowerLeg_L', 'Foot_L', hipFwd, -1);
  const [rUL, rLL] = limb('UpperLeg_R', 'LowerLeg_R', 'Foot_R', hipFwd, -1);
  return {
    hips: frameQ(v.sub(f.Spine, f.Hips), hipL),
    spine: frameQ(v.sub(f.Chest, f.Spine), v.lerp(hipL, shL, 0.5)),
    chest: frameQ(v.sub(f.Neck, f.Chest), shL),
    neck: frameQ(v.sub(f.Head, f.Neck), shL),
    head: frameQ(v.sub(f.Head, f.Neck), shL),
    leftUpperArm: lUA, leftLowerArm: lLA, rightUpperArm: rUA, rightLowerArm: rLA,
    leftUpperLeg: lUL, leftLowerLeg: lLL, rightUpperLeg: rUL, rightLowerLeg: rLL,
    leftFoot: frameQ(v.sub(f.Toes_L, f.Foot_L), hipL), rightFoot: frameQ(v.sub(f.Toes_R, f.Foot_R), hipL),
  };
}
const DELTA_ROLES = new Set(['head', 'leftFoot', 'rightFoot']); // neutral-relative roles

// per-dataset neutral standing reference
const refs = {};
for (const [set, cfg] of Object.entries(SETS)) {
  const s = loadSource(set, cfg.reference[0], cfg.reference[1], cfg.reference[1]);
  const f = s.frames[s.first];
  refs[set] = { bones: srcBones(f), hipsY: f.Hips[1], legLen: v.len(v.sub(f.LowerLeg_L, f.UpperLeg_L)) + v.len(v.sub(f.Foot_L, f.LowerLeg_L)), footY: Math.min(f.Foot_L[1], f.Foot_R[1]) };
}

// resolve every clip to concrete source frames once
const sources = {};
for (const [name, c] of Object.entries(CLIPS)) {
  if (ONLY && !ONLY.has(name)) continue;
  if (c.synth) { sources[name] = { ...c, frames: [c.synth, c.synth], dt: 1 / 30, a: 0, b: 1, speed: 0, armSrc: null }; continue; }
  if (c.synthCycle) { const n = Math.round(c.seconds * 30); const frames = Array.from({ length: n + 1 }, (_, i) => c.synthCycle((i % n) / n)); sources[name] = { ...c, frames, dt: 1 / 30, a: 0, b: n, speed: c.speed, armSrc: null, exact: true }; continue; }
  const src = loadSource(c.set, c.file, c.window?.[0], c.window?.[1]);
  let [a, b] = [src.first, src.last];
  if (c.kind === 'loop') {
    const pad = c.window ? 0 : Math.round((b - a) * 0.12); // skip the start/stop of full takes
    [a, b] = findCycle(src.frames, a + pad, b - pad, src.dt, c.cycle);
  }
  // ground speed: path length of the (lightly smoothed) real hips trajectory over the chosen cycle
  let speed = 0;
  if (c.kind === 'loop') { const H = i => { let x = 0, z = 0, m = 0; for (let j = Math.max(0, i - 2); j <= Math.min(src.P0.length - 1, i + 2); j++) { x += src.P0[j].Hips[0]; z += src.P0[j].Hips[2]; m++; } return [x / m, z / m]; }; let len = 0; for (let i = a; i < b; i++) { const p = H(i), n2 = H(i + 1); len += Math.hypot(n2[0] - p[0], n2[1] - p[1]); } speed = len / ((b - a) * src.dt); }
  let armSrc = null;
  if (c.arms?.synth) armSrc = { frames: [c.arms.synth, c.arms.synth], a: 0, b: 1 }; // a held arm pose (weapon grip)
  else if (c.arms) { const s2 = loadSource(c.arms.set, c.arms.file, c.arms.window[0], c.arms.window[1]); armSrc = { frames: s2.frames, a: s2.first, b: s2.last }; }
  sources[name] = { ...c, frames: src.frames, dt: src.dt, a, b, speed, armSrc };
}

// ---------- target rig ----------
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const manifest = JSON.parse(fs.readFileSync('public/data/manifest.json', 'utf8'));
const normName = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const ORDER = ['hips', 'spine', 'chest', 'neck', 'head', 'leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
const CHILD = { hips: ['spine'], spine: ['chest'], chest: ['neck', 'head'], neck: ['head'], leftUpperArm: ['leftLowerArm'], leftLowerArm: ['leftHand'], rightUpperArm: ['rightLowerArm'], rightLowerArm: ['rightHand'], leftUpperLeg: ['leftLowerLeg'], leftLowerLeg: ['leftFoot'], rightUpperLeg: ['rightLowerLeg'], rightLowerLeg: ['rightFoot'] };

function mat4(t, r, s) { // column-major TRS
  const [x, y, z, w] = r, [sx, sy, sz] = s;
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1];
}
const mmul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const mpoint = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
function minv(m) { // affine inverse
  const a = m, det = a[0] * (a[5] * a[10] - a[9] * a[6]) - a[4] * (a[1] * a[10] - a[9] * a[2]) + a[8] * (a[1] * a[6] - a[5] * a[2]);
  const i = [(a[5] * a[10] - a[6] * a[9]) / det, -(a[1] * a[10] - a[2] * a[9]) / det, (a[1] * a[6] - a[2] * a[5]) / det, 0,
    -(a[4] * a[10] - a[6] * a[8]) / det, (a[0] * a[10] - a[2] * a[8]) / det, -(a[0] * a[6] - a[2] * a[4]) / det, 0,
    (a[4] * a[9] - a[5] * a[8]) / det, -(a[0] * a[9] - a[1] * a[8]) / det, (a[0] * a[5] - a[1] * a[4]) / det, 0, 0, 0, 0, 1];
  const t = mpoint(i, [a[12], a[13], a[14]]); i[12] = -t[0]; i[13] = -t[1]; i[14] = -t[2]; return i;
}
const mrotq = m => q.fromCols(v.norm([m[0], m[1], m[2]]), v.norm([m[4], m[5], m[6]]), v.norm([m[8], m[9], m[10]]));

function loadRig(doc, id) {
  const map = manifest.assets.find(a => a.id === id).boneMap;
  const nodes = doc.getRoot().listNodes();
  const byName = new Map(nodes.map(n => [normName(n.getName()), n]));
  const parent = new Map(); for (const n of nodes) for (const c of n.listChildren()) parent.set(c, n);
  const world = new Map();
  const W = n => { if (world.has(n)) return world.get(n); const l = mat4(n.getTranslation(), n.getRotation(), n.getScale()); const p = parent.get(n); const m = p ? mmul(W(p), l) : l; world.set(n, m); return m; };
  const roles = {};
  for (const [role, name] of Object.entries(map)) { const n = byName.get(normName(name)); if (n) roles[role] = n; else console.warn(`  ${id}: bone ${name} (${role}) not found`); }
  const depth = n => { let d = 0, p = parent.get(n); while (p) { d++; p = parent.get(p); } return d; };
  const joints = [...new Set(doc.getRoot().listSkins().flatMap(s => s.listJoints()))].sort((x, y) => depth(x) - depth(y));
  const pos = r => { const m = W(roles[r]); return [m[12], m[13], m[14]]; };
  // rest frames of the target (world)
  const restFrame = {}, restWorldQ = {};
  for (const role of ORDER) {
    if (!roles[role]) continue;
    restWorldQ[role] = mrotq(W(roles[role]));
    if (DELTA_ROLES.has(role)) continue;
    const child = (CHILD[role] || []).find(c => roles[c]);
    const d0 = child ? v.sub(pos(child), pos(role)) : UP;
    let p0 = LEFT;
    if (/Arm/.test(role)) p0 = v.cross(d0, FWD);
    if (/Leg/.test(role)) p0 = v.cross(d0, v.scale(FWD, -1));
    restFrame[role] = frameQ(d0, p0);
  }
  // relaxed hands: curl the fingers a little in the rest pose (clips do not animate fingers)
  const scene0 = doc.getRoot().listScenes()[0];
  if (!scene0.getExtras().cqFingers) {
    const wpos = n => { const m = W(n); return [m[12], m[13], m[14]]; };
    const edits = [];
    for (const side of ['left', 'right']) {
      const hand = roles[side + 'Hand'], fore = roles[side + 'LowerArm']; if (!hand || !fore) continue;
      const palm = (() => { const u = v.norm(v.sub(wpos(hand), wpos(fore))); const d = [0, -1, 0]; return v.norm(v.sub(d, v.scale(u, v.dot(u, d)))); })();
      const visit = (n, depth) => {
        for (const ch of n.listChildren()) {
          const nm = ch.getName();
          const isFinger = /finger|thumb/i.test(nm) && !/_end/i.test(nm);
          const helper = /scaleCompensation/i.test(nm);
          if (isFinger && !helper && ch.listChildren().length) {
            const kid = ch.listChildren().find(k => !/scaleCompensation/i.test(k.getName())) || ch.listChildren()[0];
            const gk = /scaleCompensation/i.test(kid.getName()) && kid.listChildren()[0] ? kid.listChildren()[0] : kid;
            const d = v.norm(v.sub(wpos(gk), wpos(ch)));
            const thumb = /thumb|finger0/i.test(nm);
            const nrm = v.sub(palm, v.scale(d, v.dot(d, palm)));
            if (v.len(nrm) > 0.2) {
              const axis = v.norm(v.cross(d, nrm)), ang = (thumb ? 10 : [24, 32, 20][Math.min(2, depth)]) * Math.PI / 180;
              const Wq = mrotq(W(ch));
              edits.push([ch, q.norm(q.mul(ch.getRotation(), q.mul(q.mul(q.conj(Wq), q.axis(axis, ang)), Wq)))]);
            }
            visit(ch, depth + 1);
          } else visit(ch, isFinger ? depth : depth);
        }
      };
      visit(hand, 0);
    }
    for (const [n, rot] of edits) n.setRotation(rot);
    scene0.setExtras({ ...scene0.getExtras(), cqFingers: true });
    if (edits.length) console.log('  ' + id + ': relaxed ' + edits.length + ' finger joints');
  }
  const legLen = v.len(v.sub(pos('leftLowerLeg'), pos('leftUpperLeg'))) + v.len(v.sub(pos('leftFoot'), pos('leftLowerLeg')));
  const mapped = new Map(Object.entries(roles).filter(([r]) => ORDER.includes(r)).map(([r, n]) => [n, r]));
  return { roles, parent, W, joints, restFrame, restWorldQ, legLen, hipsRest: pos('hips'), mapped };
}

function retargetClip(rig, src, name, doc) {
  const { parent, W, joints, restFrame, restWorldQ, mapped } = rig;
  const ref = refs[src.set];
  const k = rig.legLen / ref.legLen;
  const times = [], tracks = new Map(); // node → { rot: number[][], tr: number[][] }
  const indices = []; for (let fi = src.a; fi <= src.b; fi++) indices.push(fi);
  if (src.pingpong) for (let fi = src.b - 1; fi >= src.a; fi--) indices.push(fi);
  const hipsParentInv = parent.get(rig.roles.hips) ? minv(W(parent.get(rig.roles.hips))) : null;
  indices.forEach((fi, ti) => {
    const f = src.frames[fi], sb = srcBones(f);
    if (src.armSrc) { // arms from a second take, matched by normalised time
      const u = (fi - src.a) / Math.max(1, src.b - src.a), x = src.armSrc.a + u * (src.armSrc.b - src.armSrc.a), i0 = Math.floor(x), i1 = Math.min(src.armSrc.b, i0 + 1);
      const b0 = srcBones(src.armSrc.frames[i0]), b1 = srcBones(src.armSrc.frames[i1]);
      for (const role of ['leftUpperArm', 'leftLowerArm', 'rightUpperArm', 'rightLowerArm']) sb[role] = q.slerp(b0[role], b1[role], x - i0);
    }
    times.push(ti * src.dt);
    const cur = new Map();
    const worldQ = n => { if (cur.has(n)) return cur.get(n); const p = parent.get(n); const r = p ? q.mul(worldQ(p), n.getRotation()) : mrotq(W(n)); cur.set(n, r); return r; };
    for (const node of joints) {
      const role = mapped.get(node); if (!role) continue;
      const pQ = parent.get(node) ? worldQ(parent.get(node)) : [0, 0, 0, 1];
      const base = DELTA_ROLES.has(role) ? ref.bones[role] : restFrame[role];
      const desired = q.mul(q.mul(sb[role], q.conj(base)), restWorldQ[role]);
      cur.set(node, desired);
      if (!tracks.has(node)) tracks.set(node, { rot: [], tr: [] });
      tracks.get(node).rot.push(q.norm(q.mul(q.conj(pQ), desired)));
      if (role === 'hips') {
        // sway + bob relative to the neutral standing hips, scaled to the target's legs
        const dy = src.kind === 'air' ? Math.min(0, f.Hips[1] - ref.hipsY) * 0.25 : f.Hips[1] - ref.hipsY;
        const w = v.add(rig.hipsRest, [f.Hips[0] * k, dy * k, f.Hips[2] * k]);
        tracks.get(node).tr.push(hipsParentInv ? mpoint(hipsParentInv, w) : w);
      }
    }
  });
  // seamless loop: distribute the end→start difference over the last frames
  if ((src.kind === 'loop' || src.kind === 'idle') && !src.exact) {
    const n = times.length, K = Math.min(n - 1, src.kind === 'idle' ? 24 : 6);
    for (const t of tracks.values()) {
      const d = q.mul(q.conj(t.rot[n - 1]), t.rot[0]);
      for (let i = n - K; i < n; i++) { const w = smooth(0, 1, (i - (n - 1 - K)) / K); t.rot[i] = q.norm(q.mul(t.rot[i], q.slerp([0, 0, 0, 1], d, w))); }
      if (t.tr.length) { const dt3 = v.sub(t.tr[0], t.tr[n - 1]); for (let i = n - K; i < n; i++) { const w = smooth(0, 1, (i - (n - 1 - K)) / K); t.tr[i] = v.add(t.tr[i], v.scale(dt3, w)); } }
    }
  }
  // phase alignment: every locomotion loop starts when the left foot touches down, so loops can be blended in sync
  if (src.kind === 'loop' && !src.exact) {
    const n = times.length - 1, fy = indices.map(fi => src.frames[fi].Foot_L[1]), floor = Math.min(...fy.slice(0, n));
    let s = 0; for (let i = 0; i < n; i++) if (fy[i] <= floor + 0.03 && fy[(i - 1 + n) % n] > floor + 0.03) { s = i; break; }
    if (s > 0) for (const t of tracks.values()) for (const key of ['rot', 'tr']) { const arr = t[key]; if (!arr.length) continue; const body = arr.slice(0, n); const rot = body.slice(s).concat(body.slice(0, s)); rot.push(rot[0]); t[key] = rot; }
  }
  // keep quaternion signs continuous for clean interpolation
  for (const t of tracks.values()) for (let i = 1; i < t.rot.length; i++) if (q.dot(t.rot[i - 1], t.rot[i]) < 0) t.rot[i] = t.rot[i].map(x => -x);

  const anim = doc.createAnimation(name);
  const buf = doc.getRoot().listBuffers()[0];
  const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buf);
  for (const [node, t] of tracks) {
    const s = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType('VEC4').setArray(new Float32Array(t.rot.flat())).setBuffer(buf)).setInterpolation('LINEAR');
    anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(s));
    if (t.tr.length) {
      const s2 = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType('VEC3').setArray(new Float32Array(t.tr.flat())).setBuffer(buf)).setInterpolation('LINEAR');
      anim.addSampler(s2).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('translation').setSampler(s2));
    }
  }
  const info = { seconds: +((times.length - 1) * src.dt).toFixed(3), speed: +(src.speed * k).toFixed(3), loop: src.kind === 'loop' || src.kind === 'idle' || src.kind === 'pose' || !!src.pingpong, kind: src.kind, source: SETS[src.set].license };
  anim.setExtras(info);
  return info;
}

fs.mkdirSync(OUT, { recursive: true });
const report = {};
for (const id of heroIds) {
  // when only some clips are rebuilt, start from the existing rigged file so the other clips are kept
  const existing = path.join(OUT, id + '.glb');
  const doc = await io.read(ONLY && fs.existsSync(existing) ? existing : `public/models/${id}.glb`);
  for (const a of doc.getRoot().listAnimations()) if (a.getName() in sources) a.dispose();
  const rig = loadRig(doc, id);
  report[id] = {};
  for (const [name, src] of Object.entries(sources)) report[id][name] = retargetClip(rig, src, name, doc);
  await io.write(existing, doc);
  console.log(id.padEnd(5), Object.entries(report[id]).map(([n, r]) => `${n}(${r.seconds}s${r.speed ? ' ' + r.speed.toFixed(2) + 'm/s' : ''})`).join(' '));
}
// merge into the runtime clip metadata
const metaFile = 'public/data/clips.json';
const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
for (const [id, clips] of Object.entries(report)) meta[id] = { ...(meta[id] || {}), ...Object.fromEntries(Object.entries(clips).map(([n, r]) => [n, { seconds: r.seconds, speed: r.speed, loop: r.loop, kind: r.kind }])) };
fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
fs.writeFileSync('docs/retarget-report.json', JSON.stringify(report, null, 2));

// Draws one lesson film frame by frame: the living room picture, the 3D NEXO in front of it and the boards of the story.
// Opened by build.mjs (headless Chrome) or by hand: http://127.0.0.1:8040/film/?film=middle_network1&t=12
import * as THREE from '/static/vendor/three-0.180.0/three.module.min.js';
import {Nexo} from '/static/js/nexo3d/actor.js';
import {PhotoRoom} from '/static/js/room/photo-room.js';
import {PATHS} from '/static/js/room/practice.js';

const W = 1920, H = 1080, FPS = 30, q = new URLSearchParams(location.search);
const C = {text: '#f6f3ff', soft: '#cfc8f2', gold: '#ffd27a', cyan: '#5be6ff', ok: '#4ff0c5', bad: '#ff6f8f', card: '#1c1550', line: '#a58bff'};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const out = t => 1 - (1 - clamp(t)) ** 3, back = t => {t = clamp(t); return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;};
const film = await (await fetch(`/film/data/${q.get('film')}.json`)).json();
const canvas = document.querySelector('canvas'), g = canvas.getContext('2d', {alpha: false}); canvas.width = W; canvas.height = H;
await document.fonts.load('700 40px Inter'); await document.fonts.load('500 40px Inter');

// ------------------------------------------------------------------ pictures
const img = src => new Promise(ok => {const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;});
const faces = {}; for (const n of ['coral', 'mint', 'night', 'nova', 'pearl', 'rose', 'sky', 'sun']) faces[n] = await img(`/static/assets/roles/avatar-${n}.webp`);
for (const n of ['teacher', 'parent', 'student', 'admin']) faces[n] = await img(`/static/assets/roles/role-${n}.webp`);
const roomCanvas = document.createElement('canvas'); roomCanvas.width = W; roomCanvas.height = H;
const room = new PhotoRoom(roomCanvas, {tint: film.tint}); await room.load(film.room); room.resize(W, H, 1); room.home = {x: 836, y: 470, zoom: 1.06, dolly: 0}; room.view = {...room.home}; room.look = {x: 0, y: 0};

// ------------------------------------------------------------------ NEXO
const NW = 900, NH = 1080, renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); renderer.setSize(NW, NH, false); renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, NW / NH, .1, 20), sky = new THREE.CanvasTexture((() => {const c = document.createElement('canvas'); c.width = 512; c.height = 256; c.getContext('2d').drawImage(roomCanvas, 0, 0, 512, 256); room.draw(0); c.getContext('2d').drawImage(roomCanvas, 0, 0, 512, 256); return c;})()); sky.mapping = THREE.EquirectangularReflectionMapping; sky.colorSpace = THREE.SRGBColorSpace;
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(sky).texture; scene.environmentIntensity = 1.7;
const lamp = (color, power, x, y, z) => {const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); scene.add(l);}; lamp('#f4edff', 2.5, 1.4, 2.4, 3); lamp('#ff5fe6', 4, 2.4, 1.6, -2.2); lamp('#38d0ff', 3.4, -2.4, 1.2, -1.8); scene.add(new THREE.HemisphereLight('#dfe3ff', '#3a2350', .7));
const nexo = await Nexo.load(); for (const side of ['R', 'L']) for (const part of ['hip_', 'knee_', 'ankle_']) delete nexo.poses.cheer?.[part + side]; // straight legs: no gap at the knee
 scene.add(nexo.group); const box = new THREE.Box3().setFromObject(nexo.group), tall = box.max.y - box.min.y; camera.position.set(0, tall * .56, tall * 3.1); camera.lookAt(0, tall * .5, 0);
nexo.time = 3; nexo.glance.at = 2; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same film every time

// ------------------------------------------------------------------ pen
const font = (size, weight = 600) => {g.font = `${weight} ${size}px Inter`;};
function wrap(text, width, size, weight) {font(size, weight); const rows = []; for (const part of String(text).split('\n')) {let row = ''; for (const word of part.split(' ')) {const next = row ? row + ' ' + word : word; if (row && g.measureText(next).width > width) {rows.push(row); row = word;} else row = next;} rows.push(row);} return rows;}
function write(text, x, y, width, size, {weight = 600, color = C.text, align = 'left', lead = 1.28} = {}) {const rows = Array.isArray(text) ? text : wrap(text, width, size, weight); font(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; rows.forEach((r, i) => g.fillText(r, align === 'center' ? x + width / 2 : x, y + size * .86 + i * size * lead)); return rows.length * size * lead;}
const high = (text, width, size, weight = 600, lead = 1.28) => wrap(text, width, size, weight).length * size * lead;
function plate(x, y, w, h, r, fill, stroke, line = 2) {g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) {g.fillStyle = fill; g.fill();} if (stroke) {g.strokeStyle = stroke; g.lineWidth = line; g.stroke();}}
const shade = (x, y, w, h, a, b) => {const l = g.createLinearGradient(x, y, x + w * .25, y + h); l.addColorStop(0, a); l.addColorStop(1, b); return l;};
function glow(color, size, run) {g.save(); g.shadowColor = color; g.shadowBlur = size; run(); g.restore();}
const paths = {}; function icon(name, x, y, size, color = '#fff', line = 1.8) {const p = paths[name] ??= new Path2D(PATHS[name] ?? PATHS.star); g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.strokeStyle = color; g.lineWidth = line; g.lineCap = g.lineJoin = 'round'; g.stroke(p); g.restore();}
const TILE = [['#9a6bff', '#5b34c9'], ['#ffb14a', '#e2612a'], ['#35d3c0', '#0d7f9c'], ['#ff7fb8', '#c62f7f'], ['#5aa8ff', '#2b5bd8'], ['#8fd45a', '#3b8f3e']];
function tile(name, x, y, size, n = 0) {plate(x, y, size, size, size * .28, shade(x, y, size, size, ...TILE[n % 6])); g.strokeStyle = '#ffffff55'; g.lineWidth = 2; g.stroke(); icon(name, x + size * .22, y + size * .22, size * .56);}
function with_(alpha, dx, dy, scale, cx, cy, run) {if (alpha <= .002) return; g.save(); g.globalAlpha *= clamp(alpha); g.translate(cx + dx, cy + dy); g.scale(scale, scale); g.translate(-cx, -cy); run(); g.restore();}
function face(name, cx, cy, size, ring = C.line) {g.save(); g.beginPath(); g.arc(cx, cy, size / 2, 0, 7); g.fillStyle = shade(cx - size / 2, cy - size / 2, size, size, '#4a35a8', '#1a1250'); g.fill(); g.lineWidth = 4; g.strokeStyle = ring; g.stroke(); g.clip(); const i = faces[name]; if (i) {const s = size * 1.04; g.drawImage(i, 0, 0, i.width, Math.min(i.height, i.width), cx - s / 2, cy - s * .47, s, s);} g.restore();}

// ------------------------------------------------------------------ the story: boards with the moments when their parts appear
const boards = []; let board = null;
film.lines.forEach((line, n) => {
  if (line.b) {if (board) board.to = line.start; board = {...line.b, n: boards.length, from: line.start, to: film.length, at: [], mark: {}, good: {}, notes: [], cues: {}}; boards.push(board);}
  const talk = line.end - line.start, times = (list, put, from = .1, to = .85) => list.forEach((i, k) => put(i, line.start + talk * mix(from, to, k / list.length))), late = line.show ? [Math.max(.5, line.when ?? 0), .95] : [line.when ?? .12, .9]; // marks come after the thing they mark
  if (line.show) times(line.show, (i, t) => {board.at[i] ??= t;}); if (line.mark) times(line.mark, (i, t) => {board.mark[i] ??= Math.max(t, (board.at[i] ?? 0) + .5);}, ...late); if (line.good) times(line.good, (i, t) => {board.good[i] ??= Math.max(t, (board.at[i] ?? 0) + .5);}, ...late);
  if (line.note) board.notes.push({text: line.note, t: line.start + (line.mark || line.good ? talk * late[0] + .2 : .25), ok: !!line.good, n: line.mark?.[0] ?? line.good?.[0]}); if (line.tell) times(line.tell, (i, t) => {(board.tell ??= {})[i] ??= t;});
  if (line.count) board.count = [line.end, line.end + line.count]; if (line.answer) board.answer = line.start + .2; if (line.cue) for (const [k, v] of Object.entries(line.cue)) (board.cues[k] ??= []).push({t: line.start + talk * (line.when ?? .1), v});
});
const X = 620, Y = 96, BW = 1230, BH = 890;
const shown = (b, i, t) => b.at[i] === undefined ? 0 : t - b.at[i];
const cue = (b, k, t) => (b.cues[k] ?? []).filter(c => c.t <= t).at(-1);

/** What is still to come is hinted at: a board never stands empty while NEXO is speaking. */
const ghost = (b, i, t, run) => {if (b.at[i] === undefined) return; const a = (1 - out((t - b.at[i]) / .25)) * out((t - b.from) / .5); if (a > .01) {g.save(); g.globalAlpha *= a * (.5 + .12 * Math.sin(t * 3.2 - i * .9)); run(); g.restore();}};
const bar = (x, y, w, h) => plate(x, y, w, h, h / 2, '#8f7fe0');
function items(b, x, y, w, t) { // the contents of a phone, a letter, a page
  const S = b.size ?? 32; let top = y; const places = [];
  b.items.forEach((it, i) => {
    const age = shown(b, i, t), a = out(age / .4), k = it.k ?? 'row'; let h = 0, draw;
    if (k === 'them' || k === 'me') {const me = k === 'me', rows = wrap(it.t, w * .76, S, 560), tw = Math.max(...rows.map(r => {font(S, 560); return g.measureText(r).width;})); h = rows.length * S * 1.28 + 34; const bw = tw + 48, bx = me ? x + w - bw : x; places.push([bx, top, bw, h]); draw = yy => {plate(bx, yy, bw, h, [26, 26, me ? 8 : 26, me ? 26 : 8], me ? shade(bx, yy, bw, h, '#8a55f2', '#4f6df2') : '#322a7a'); write(rows, bx + 24, yy + 17, bw, S, {weight: 560});};}
    else if (k === 'row') {const tw = w - 130 - (it.tag ? 170 : 0), h1 = high(it.t, tw, S, 700), h2 = it.s ? high(it.s, tw, S * .82, 500) : 0; h = Math.max(92, h1 + h2 + 34); places.push([x, top, w, h]); draw = yy => {plate(x, yy, w, h, 22, shade(x, yy, w, h, '#2c2470', '#221b5c'), '#8f7fe066'); tile(it.i ?? 'star', x + 16, yy + h / 2 - 30, 60, it.c ?? i); const y0 = yy + (h - h1 - h2) / 2; write(it.t, x + 96, y0, tw, S, {weight: 700}); if (it.s) write(it.s, x + 96, y0 + h1, tw, S * .82, {weight: 500, color: C.soft}); if (it.tag) {font(S * .74, 700); const gw = g.measureText(it.tag).width + 34, tone = it.tone === 'bad' ? '#8c2149' : it.tone === 'ok' ? '#0f6b5c' : '#4a3aa6'; plate(x + w - gw - 18, yy + h / 2 - 23, gw, 46, 23, tone); write(it.tag, x + w - gw - 1, yy + h / 2 - S * .74 * .62, gw, S * .74, {weight: 700});}};}
    else if (k === 'url') {h = 66; places.push([x, top, w, h]); draw = yy => {plate(x, yy, w, h, 33, '#0d0930', '#8f7fe088'); icon(it.i ?? 'globe', x + 20, yy + 18, 30, C.cyan); write(it.t, x + 64, yy + 19, w - 80, 27, {weight: 600});};}
    else if (k === 'btn') {font(S, 720); const tw = Math.min(w, g.measureText(it.t).width + 76); h = 74; const bx = x + (b.look === 'page' ? (w - tw) / 2 : 0); places.push([bx, top, tw, h]); draw = yy => {plate(bx, yy, tw, h, 20, shade(bx, yy, tw, h, '#b645ee', '#7a27c8'), '#ffffff66'); write(it.t, bx, yy + (h - S * 1.1) / 2, tw, S, {weight: 720, align: 'center'});};}
    else if (k === 'field') {h = S * 1.2 + 78; places.push([x, top, w, h]); draw = yy => {write(it.t, x + 6, yy, w, S * .86, {weight: 600, color: C.soft}); plate(x, yy + S * 1.3, w, 62, 16, '#0d0930', '#8f7fe088'); if (it.s) write(it.s, x + 22, yy + S * 1.3 + 15, w, S * .9);};}
    else {const size = k === 'head' ? S * 1.25 : S, weight = k === 'head' ? 780 : k === 'alert' ? 720 : 540, inner = w - (k === 'alert' ? 60 : 0); h = high(it.t, inner, size, weight) + 12; places.push([x, top, w, h]); draw = yy => {if (k === 'alert') icon('alert', x, yy + 2, 44, C.gold); write(it.t, x + (k === 'alert' ? 60 : 0), yy + 4, inner, size, {weight, color: k === 'alert' ? C.gold : k === 'head' ? C.text : C.text, align: k === 'head' ? 'center' : 'left'});};}
    const yy = top;
    if (k === 'row') ghost(b, i, t, () => {plate(x, yy, w, h, 22, '#8f7fe018', '#8f7fe066'); plate(x + 16, yy + h / 2 - 30, 60, 60, 18, '#8f7fe066'); bar(x + 96, yy + h / 2 - (it.s ? 20 : 8), w * .42, 16); if (it.s) bar(x + 96, yy + h / 2 + 10, w * .58, 11);});
    else if (k === 'field') ghost(b, i, t, () => {bar(x + 6, yy + 12, w * .34, 13); plate(x, yy + S * 1.3, w, 62, 16, '#0d0930', '#8f7fe066');});
    else if (k === 'them') {if (b.at[i] > t && (i === 0 || b.at[i - 1] <= t)) ghost(b, i, t, () => {plate(x, yy, 118, 62, [26, 26, 26, 8], '#322a7a'); for (let d = 0; d < 3; d++) {g.beginPath(); g.arc(x + 34 + d * 25, yy + 31 - 7 * Math.max(0, Math.sin(t * 6 - d * .8)), 8, 0, 7); g.fillStyle = '#e8e2ff'; g.fill();}});}
    else if (k === 'btn') ghost(b, i, t, () => plate(...places.at(-1), 20, '#b645ee33', '#b645ee99'));
    else if (k === 'url') ghost(b, i, t, () => plate(x, yy, w, h, 33, '#0d0930', '#8f7fe066'));
    else if (k !== 'me') ghost(b, i, t, () => {const n = k === 'head' ? 1 : Math.max(1, Math.round(h / (S * 1.3))); for (let r = 0; r < n; r++) {const rw = w * (k === 'head' ? .5 : r === n - 1 && n > 1 ? .55 : .9); bar(k === 'head' ? x + (w - rw) / 2 : x, yy + 12 + r * S * 1.28, rw, 14);}});
    with_(a, (k === 'me' ? 30 : k === 'them' ? -30 : 0) * (1 - a), 14 * (1 - a), 1, x + w / 2, yy + h / 2, () => draw(yy)); top += h + (k === 'text' ? 6 : 16);
  });
  return {places, height: top - y - 16};
}
const size = (b, w) => {g.save(); g.globalAlpha = 0; const r = items({...b, at: []}, 0, 0, w, 0); g.restore(); return r.height;};
function rings(b, places, t) {
  for (const [set, color, mark] of [[b.mark, C.bad, '!'], [b.good, C.ok, '✓']]) for (const i in set) {const age = t - set[i]; if (age < 0 || !places[i]) continue; const [x, y, w, h] = places[i], k = back(age / .45), pad = 8 + 14 * (1 - out(age / .45)); g.save(); g.globalAlpha *= out(age / .2); glow(color, 26 + 10 * Math.sin(t * 4), () => plate(x - pad, y - pad, w + pad * 2, h + pad * 2, 24, null, color, 5)); g.translate(x + w + 2, y - 2); g.scale(k, k); g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fillStyle = set === b.good ? '#0f9478' : '#e03566'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); if (set === b.good) icon('check', -15, -15, 30, '#fff', 3); else write(mark, -20, -17, 40, 32, {weight: 850, align: 'center'}); g.restore();}
}
function notes(b, x, y, w, t) {
  const list = b.notes.filter(n => n.t <= t + .01); let yy = y;
  for (const n of b.notes) {const k = out((t - n.t) / .45), h = high(n.text, w - 96, 29, 640) + 40; if (list.includes(n)) with_(k, 40 * (1 - k), 0, 1, x, yy, () => {plate(x, yy, w, h, 20, n.ok ? '#0f3a48f2' : '#3a1640f2', n.ok ? '#4ff0c5aa' : '#ff8fa2aa'); icon(n.ok ? 'check' : 'alert', x + 18, yy + h / 2 - 22, 44, n.ok ? C.ok : '#ffb0c0', 2); write(n.text, x + 78, yy + 20, w - 96, 29, {weight: 640});}); yy += h + 16;}
}
const notesHigh = (b, w) => b.notes.reduce((s, n) => s + high(n.text, w - 96, 29, 640) + 56, 0);

const BOARD = {
  win(b, t) {
    const phone = b.look === 'phone', wide = b.notes.length ? 760 : 940, w = phone ? 620 : wide, inner = w - 64, body = size(b, inner), bar = 84, h = phone ? Math.max(600, Math.min(BH, body + bar + 80)) : body + bar + 70, gap = 34, nw = b.notes.length ? BW - w - gap : 0;
    const total = w + (nw ? nw + gap : 0), x = X + (BW - total) / 2, y = Y + (BH - h) / 2;
    g.save(); g.shadowColor = '#03011acc'; g.shadowBlur = 60; g.shadowOffsetY = 26; plate(x, y, w, h, phone ? 54 : 30, '#161045'); g.restore(); plate(x, y, w, h, phone ? 54 : 30, shade(x, y, w, h, '#231a66', '#120d3a'), phone ? '#0a0722' : '#a58bff99', phone ? 14 : 3); if (phone) plate(x - 7, y - 7, w + 14, h + 14, 60, null, '#b9a6ff88', 3);
    g.save(); g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, phone ? 48 : 27); g.clip(); g.fillStyle = shade(x, y, w, bar, '#7d46e8', '#4330a8'); g.fillRect(x, y, w, bar + 4); g.restore();
    let hx = x + 34; if (b.who) {face(b.who, x + 66, y + bar / 2 + 4, 64, '#fff'); hx = x + 114;} else {icon(b.i ?? 'phone', x + 32, y + 24, 42); hx = x + 92;} write(b.head ?? '', hx, y + 26, w - 130, 32, {weight: 740});
    const {places} = items(b, x + 32, y + bar + 34, inner, t); rings(b, places, t); if (nw) notes(b, x + w + gap, Math.max(Y + 10, y + (h - notesHigh(b, nw)) / 2), nw, t);
  },
  people(b, t) {
    const n = b.items.length, cw = Math.min(400, (BW - 30 * (n - 1)) / n), x0 = X + (BW - cw * n - 30 * (n - 1)) / 2;
    if (b.place) {font(30, 700); const w = g.measureText(b.place).width + 108; plate(X + (BW - w) / 2, Y + 4, w, 64, 32, '#2a1f72f0', C.gold, 2); icon(b.i ?? 'pin', X + (BW - w) / 2 + 22, Y + 18, 36, C.gold); write(b.place, X + (BW - w) / 2 + 72, Y + 20, w, 30, {weight: 700});}
    b.items.forEach((p, i) => {
      const a = out(shown(b, i, t) / .5), x = x0 + i * (cw + 30), cy = Y + 560, r = Math.min(cw * .86, 320), talk = cue(b, 'say', t), now = talk && talk.v[0] === i ? talk : null; if (!a) return;
      with_(a, 0, 60 * (1 - a), mix(.8, 1, back(shown(b, i, t) / .5)), x + cw / 2, cy, () => {const bob = Math.sin(t * 2 + i * 2) * 6; glow('#8f6cffaa', 40, () => {g.beginPath(); g.arc(x + cw / 2, cy + bob, r / 2, 0, 7); g.fillStyle = '#2a1f72'; g.fill();}); face(p.a, x + cw / 2, cy + bob, r, now ? C.gold : C.line); font(34, 740); const nw = g.measureText(p.name).width + 60; plate(x + (cw - nw) / 2, cy + r / 2 - 8, nw, 60, 30, '#4330a8', '#ffffff88'); write(p.name, x, cy + r / 2 + 5, cw, 34, {weight: 740, align: 'center'}); if (p.s) write(p.s, x, cy + r / 2 + 66, cw, 27, {weight: 520, color: C.soft, align: 'center'});});
      if (now) {const k = back((t - now.t) / .4), w = Math.min(700, BW), rows = wrap(now.v[1], w - 70, 36, 620); font(36, 620); const bw = Math.max(...rows.map(s => g.measureText(s).width)) + 70, h = rows.length * 46 + 46, cx = x + cw / 2, bx = clamp(cx - bw / 2, X, X + BW - bw), by = cy - r / 2 - h - 44; with_(out((t - now.t) / .25), 0, 0, k, cx, by + h, () => {plate(bx, by, bw, h, 30, '#fbf9ff'); g.beginPath(); g.moveTo(cx - 20, by + h - 2); g.lineTo(cx + 20, by + h - 2); g.lineTo(cx, by + h + 28); g.fillStyle = '#fbf9ff'; g.fill(); write(rows, bx + 35, by + 24, bw, 36, {weight: 620, color: '#241a5c'});});}
    });
  },
  quiz(b, t) {
    const qh = Math.max(112, high(b.q, BW - 190, 46, 780, 1.2)), cards = b.o.map((o, i) => ({o, i, tell: b.tell?.[i] !== undefined ? b.why[i] : null, h: Math.max(104, high(o, BW - 190, 36, 680) + 50)})), open = c => c.tell ? out((t - b.tell[c.i]) / .4) : 0, extra = c => c.tell ? high(c.tell, BW - 190, 30, 520) + 14 : 0;
    const total = qh + 60 + cards.reduce((s, c) => s + c.h + extra(c) + 22, 0); let y = Y + Math.max(0, (BH - total) / 2);
    write(b.q, X + 4, y, BW - 190, 46, {weight: 780, color: C.gold, lead: 1.2});
    if (b.count && t >= b.count[0] - .4 && t < b.count[1] + .3) {const k = clamp((t - b.count[0]) / (b.count[1] - b.count[0])), cx = X + BW - 74, cy = y + 50; g.lineWidth = 13; g.strokeStyle = '#ffffff26'; g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.stroke(); glow(C.cyan, 20, () => {g.strokeStyle = C.cyan; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, 60, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k)); g.stroke();}); const left = Math.max(1, Math.ceil(b.count[1] - t)); write(String(left), cx - 60, cy - 32, 120, 60, {weight: 820, align: 'center'});}
    y += qh + 60;
    for (const c of cards) {
      ghost(b, c.i, t, () => {plate(X, y, BW, c.h, 26, '#8f7fe014', '#8f7fe077', 3); g.beginPath(); g.arc(X + 62, y + c.h / 2, 33, 0, 7); g.fillStyle = '#8f7fe066'; g.fill(); bar(X + 122, y + c.h / 2 - 8, BW * .4, 16);});
      const a = out(shown(b, c.i, t) / .4), done = b.answer && t > b.answer, right = done && c.i === b.right, off = done && !right, e = open(c), h = c.h + extra(c) * e;
      with_(a * (off && !c.tell ? .55 : 1), 60 * (1 - a), 0, right ? 1 + .012 * Math.sin(t * 5) : 1, X + BW / 2, y + h / 2, () => {(right ? run => glow(C.ok, 34, run) : run => run())(() => plate(X, y, BW, h, 26, right ? shade(X, y, BW, h, '#12705e', '#0c3b41') : off && c.tell ? '#33163cf2' : shade(X, y, BW, h, '#2c2470', '#1b1450'), right ? C.ok : off && c.tell ? '#ff8fa2aa' : '#a58bff99', 3)); g.beginPath(); g.arc(X + 62, y + c.h / 2, 33, 0, 7); g.fillStyle = right ? '#0f9478' : off && c.tell ? '#b02a57' : '#5a3fd0'; g.fill(); if (right) icon('check', X + 42, y + c.h / 2 - 20, 40, '#fff', 3); else write('АӘБВ'[c.i], X + 29, y + c.h / 2 - 20, 66, 34, {weight: 800, align: 'center'}); const th = high(c.o, BW - 190, 36, 680); write(c.o, X + 122, y + (c.h - th) / 2, BW - 190, 36, {weight: 680}); if (c.tell) with_(e, 0, 0, 1, 0, 0, () => write(c.tell, X + 122, y + c.h - 14, BW - 190, 30, {weight: 520, color: right ? '#c8ffee' : '#ffd5de'}));});
      y += c.h + extra(c) * e + 22;
    }
  },
  steps(b, t) {
    const n = b.items.length, gap = 26, cw = (BW - gap * (n - 1)) / n, h = 500, y = Y + (BH - h) / 2 + 40; write(b.head, X, y - 108, BW, 50, {weight: 790, color: C.gold, align: 'center'});
    b.items.forEach((s, i) => {const age = shown(b, i, t), a = out(age / .5), x = X + i * (cw + gap), live = b.at[i + 1] === undefined || t < b.at[i + 1]; ghost(b, i, t, () => {plate(x, y, cw, h, 34, '#8f7fe014', '#8f7fe077', 3); plate(x + cw / 2 - 74, y + 50, 148, 148, 40, '#8f7fe044'); bar(x + cw * .2, y + 250, cw * .6, 20); bar(x + cw * .14, y + 306, cw * .72, 12); bar(x + cw * .22, y + 336, cw * .56, 12);}); with_(a, 0, 90 * (1 - a), 1, x + cw / 2, y + h / 2, () => {(live && a > .5 ? run => glow('#b36bff', 40, run) : run => run())(() => plate(x, y, cw, h, 34, shade(x, y, cw, h, '#3a2b92', '#1a1350'), live ? C.gold : '#a58bff88', 3)); const z = 148 * back(age / .5); tile(s.i, x + cw / 2 - z / 2, y + 124 - z / 2, z, [0, 1, 2, 4][i]); write(s.t, x + 22, y + 232, cw - 44, n > 3 ? 32 : 37, {weight: 770, align: 'center', lead: 1.18}); write(s.s, x + 26, y + 244 + high(s.t, cw - 44, n > 3 ? 32 : 37, 770, 1.18), cw - 52, n > 3 ? 25 : 28, {weight: 510, color: C.soft, align: 'center'}); plate(x + 20, y + 20, 52, 52, 26, C.gold); write(String(i + 1), x + 20, y + 29, 52, 30, {weight: 830, color: '#3a2000', align: 'center'});});});
  },
  fact(b, t) {
    const a = out((t - b.from) / .6), rows = wrap(b.big, BW - 80, b.size ?? 92, 830), fs = b.size ?? 92, h = 230 + rows.length * fs * 1.1 + high(b.s ?? '', BW - 160, 36, 540), y = Y + (BH - h) / 2, z = 170 * back((t - b.from) / .6); glow('#b36bff', 60, () => tile(b.i, X + BW / 2 - z / 2, y + 85 - z / 2, z, b.c ?? 0)); with_(a, 0, 30 * (1 - a), 1, 0, 0, () => {glow('#0a0626', 30, () => write(rows, X + 40, y + 210, BW - 80, fs, {weight: 830, align: 'center', lead: 1.1})); if (b.s) write(b.s, X + 80, y + 236 + rows.length * fs * 1.1, BW - 160, 36, {weight: 560, color: '#e2dcff', align: 'center'});});
  },
  flow(b, t) { // data travelling between devices
    const n = b.nodes.length, y = Y + 400, r = 92, px = i => X + 200 + i * (BW - 340) / (n - 1); if (b.head) write(b.head, X, Y + 70, BW, 46, {weight: 780, color: C.gold, align: 'center'});
    const lock = cue(b, 'lock', t), broken = cue(b, 'cut', t), send = cue(b, 'send', t), thief = cue(b, 'thief', t);
    for (let i = 0; i < n - 1; i++) {const cut = broken?.v === i; g.save(); g.lineWidth = lock?.v ? 20 : 10; g.strokeStyle = cut ? '#ff6f8f' : lock?.v ? '#12705e' : '#7a68d8'; if (!lock?.v) g.setLineDash([22, 16]); g.lineDashOffset = -t * 60; g.beginPath(); g.moveTo(px(i) + r, y); g.lineTo(px(i + 1) - r, y); g.stroke(); if (lock?.v) {g.lineWidth = 5; g.strokeStyle = C.ok; g.stroke();} g.restore(); if (cut) icon('ban', (px(i) + px(i + 1)) / 2 - 44, y - 44, 88, C.bad, 2.4);}
    b.nodes.forEach((s, i) => {const a = out((t - b.from - i * .25) / .5), down = cue(b, 'down', t)?.v === i, good = cue(b, 'ok', t)?.v === i; with_(a, 0, 40 * (1 - a), 1, px(i), y, () => {glow(down ? C.bad : good ? C.ok : '#8f6cff', 36, () => {g.beginPath(); g.arc(px(i), y, r, 0, 7); g.fillStyle = shade(px(i) - r, y - r, r * 2, r * 2, down ? '#8c2149' : good ? '#12705e' : '#5a3fd0', '#1a1250'); g.fill();}); g.lineWidth = 5; g.strokeStyle = down ? C.bad : good ? C.ok : '#cbbcff'; g.stroke(); icon(s.i, px(i) - 48, y - 48, 96); write(s.t, px(i) - 170, y + r + 22, 340, 32, {weight: 700, align: 'center'});});});
    if (thief?.v) {const a = out((t - thief.t) / .5), tx = (px(0) + px(1)) / 2 + (thief.v.at ?? 0), ty = y + 330; with_(a, 0, 50 * (1 - a), 1, tx, ty, () => {g.save(); g.setLineDash([12, 12]); g.lineWidth = 5; g.strokeStyle = C.bad; g.beginPath(); g.moveTo(tx, ty - 90); g.lineTo(tx, y + 26); g.stroke(); g.restore(); face('night', tx, ty, 170, C.bad); plate(tx + 106, ty - 62, 420, 116, 24, '#3a1640f2', '#ff8fa2aa'); write(thief.v.say, tx + 130, ty - 44, 380, 30, {weight: 650});});}
    if (send) {const legs = n - 1, age = (t - send.t) % 5.2, p = clamp(age / 4) * legs, i = Math.min(legs - 1, Math.floor(p)), k = p - i, x = mix(px(i) + r * .6, px(i + 1) - r * .6, k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2), a = Math.min(out(age / .3), 1 - out((age - 4.1) / .5)), secret = lock?.v, text = secret ? (b.secret ?? '7f#kQ…9z') : send.v; font(30, 720); const w = g.measureText(text).width + 100; with_(a, 0, 0, 1, x, y, () => {glow(secret ? C.ok : C.gold, 26, () => plate(x - w / 2, y - 158, w, 72, 24, secret ? '#0f4a50' : '#5a3a10', secret ? C.ok : C.gold, 3)); icon(secret ? 'lock' : 'mail', x - w / 2 + 18, y - 143, 42, secret ? C.ok : C.gold); write(text, x - w / 2 + 72, y - 139, w, 30, {weight: 720}); g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = secret ? C.ok : C.gold; g.fill();});}
    if (b.foot) {const c = cue(b, 'foot', t), text = c?.v; if (text) with_(out((t - c.t) / .4), 0, 0, 1, 0, 0, () => write(text, X + 60, Y + BH - 110, BW - 120, 36, {weight: 620, align: 'center'}));}
  },
};
function title(b, t, end) {
  const age = t - b.from, a = out(age / .8), y0 = 690; const veil = g.createLinearGradient(0, 470, 0, H); veil.addColorStop(0, '#0b072600'); veil.addColorStop(.45, '#0b0726d8'); veil.addColorStop(1, '#0b0726f5'); g.fillStyle = veil; g.fillRect(0, 470, W, H - 470);
  with_(a, 0, 26 * (1 - a), 1, W / 2, y0, () => {font(30, 720); const chip = end ? 'CyberQuest' : film.group, w = g.measureText(chip).width + 64; plate((W - w) / 2, y0 + 8, w, 58, 29, '#5a2fb8', C.gold, 2); write(chip, 0, y0 + 21, W, 30, {weight: 720, align: 'center', color: '#fff'});});
  const rows = wrap(b.t, 1500, 76, 820), words = rows.map(r => r.split(' ')); let n = 0; g.textBaseline = 'alphabetic';
  words.forEach((row, r) => {font(76, 820); const full = g.measureText(row.join(' ')).width; let x = (W - full) / 2; for (const word of row) {const k = out((age - .25 - n++ * .09) / .5); with_(k, 0, 46 * (1 - k), 1, x, y0 + 150 + r * 88, () => {font(76, 820); g.textAlign = 'left'; g.fillStyle = '#fff'; g.shadowColor = '#b36bff'; g.shadowBlur = 34; g.fillText(word, x, y0 + 160 + r * 88);}); font(76, 820); x += g.measureText(word + ' ').width;}});
  if (b.s) with_(out((age - .8) / .6), 0, 0, 1, 0, 0, () => write(b.s, 200, y0 + 196 + (rows.length - 1) * 88, W - 400, 36, {weight: 560, color: '#e2dcff', align: 'center'}));
}

// ------------------------------------------------------------------ one frame
const lineAt = t => film.lines.findLast(l => t >= l.start - .05), big = b => b.k === 'title' || b.k === 'end';
let camBoard = -1, came = -9, lastT = -1;
function frame(t) {
  const dt = 1 / FPS, b = boards.findLast(x => t >= x.from) ?? boards[0], line = lineAt(t) ?? film.lines[0], i = clamp(Math.floor((t - line.start) * FPS), 0, line.env.length), level = line.env[i] ?? 0, talking = t >= line.start && t < line.end && line.who === 'nexo', hero = big(b);
  if (b.n !== camBoard) {camBoard = b.n; const s = film.spots[b.n % film.spots.length]; if (hero) room.go(b.k === 'end' ? {x: 836, y: 470, zoom: 1.06, dolly: 0} : room.home, b.n ? 1.6 : 0); else room.go({x: s[0] - 60, y: s[1], zoom: 1.75 + (b.n % 3) * .12, dolly: .12}, 1.5); if (!b.n) {room.view = {x: 836, y: 560, zoom: 1.5, dolly: .16}; room.go(room.home, 4.5);}}
  room.lookTo = {x: Math.sin(t * .21) * .5, y: Math.sin(t * .17) * .35}; room.nexo.talking = hero && talking && level > .06; room.energyTo = hero ? .7 : .25; room.draw(t, dt);
  const focus = out((t - b.from) / .8), was = boards[b.n - 1], blur = hero ? 9 * (1 - focus) * (b.n ? 1 : 0) : big(was ?? {k: 'title'}) ? 9 * focus : 9, dark = hero ? .52 * (1 - focus) * (b.n ? 1 : 0) : big(was ?? {k: 'title'}) ? .52 * focus : .52;
  g.globalAlpha = 1; g.filter = blur > .3 ? `blur(${blur.toFixed(1)}px)` : 'none'; g.drawImage(roomCanvas, -14, -8, W + 28, H + 16); g.filter = 'none'; if (dark > 0) {const s = g.createLinearGradient(0, 0, W, 0); s.addColorStop(0, `rgba(13,8,44,${dark * .62})`); s.addColorStop(.4, `rgba(13,8,44,${dark * 1.25})`); s.addColorStop(1, `rgba(13,8,44,${dark * 1.4})`); g.fillStyle = s; g.fillRect(0, 0, W, H);}
  // NEXO stands at the left while a board is shown
  if (line.n !== frame.line) {frame.line = line.n; nexo.mood(line.mood ?? 'happy').pose(line.pose ?? 'present'); if (line.jump) nexo.jump(1);}
  if (t > line.end + .15 && !(b.count && t < b.count[1])) nexo.pose('stand'); if (b.count && t > b.count[0] && t < b.count[1]) nexo.pose('think').mood('think');
  nexo.talking = talking; nexo.loudness = () => level; nexo.look(line.who === 'nexo' && Math.sin(t * .55) > -.25 ? .05 : .6, .02); nexo.group.rotation.y = .22; nexo.update(dt);
  const here = hero ? 1 - out((t - b.from) / .5) : big(was ?? {k: 'title'}) ? back((t - b.from - .15) / .7) : 1;
  if (here > .01 && !(hero && !b.n)) {renderer.render(scene, camera); const x = 318, y = 1010; g.save(); g.globalAlpha = clamp(here) * .5; const s = g.createRadialGradient(x, y, 10, x, y, 250); s.addColorStop(0, '#000'); s.addColorStop(1, '#0000'); g.setTransform(1, 0, 0, .17, 0, y * .83); g.fillStyle = s; g.fillRect(x - 260, y - 260, 520, 520); g.restore(); const z = .86; with_(hero ? here : clamp(here * 2), hero ? -160 * (1 - here) : -260 * (1 - clamp(here)), 0, 1, x, y, () => g.drawImage(renderer.domElement, x - NW * z / 2, y + 62 - NH * z, NW * z, NH * z));}
  // who speaks besides NEXO
  if (hero) title(b, t, b.k === 'end'); else {const a = out((t - b.from - .1) / .45), gone = b.to < film.length ? 1 - clamp((t - b.to + .22) / .22) : 1; with_(a * gone, 70 * (1 - a), 0, 1, 0, 0, () => BOARD[b.k](b, t));}
  // progress and the beginning / the end
  const p = t / film.length; g.fillStyle = '#ffffff22'; g.fillRect(0, H - 7, W, 7); g.fillStyle = C.cyan; g.fillRect(0, H - 7, W * p, 7);
  const black = Math.max(1 - t / .7, (t - film.length + .8) / .8); if (black > 0) {g.globalAlpha = clamp(black); g.fillStyle = '#0b0726'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;}
  lastT = t;
}
film.lines.forEach((l, i) => {l.n = i;});

// ------------------------------------------------------------------ work
window.film = {length: film.length, frame, boards,
  still(t) {for (let s = Math.max(0, t - 4); s < t; s += 1 / FPS) frame(s); frame(t); return canvas.toDataURL('image/jpeg', .9);}, // what is seen at this second
  async render() {
    let parts = [], size_ = 0, error; const post = async () => {const all = new Blob(parts); parts = []; size_ = 0; await fetch('/film/out/' + q.get('film'), {method: 'POST', body: all});};
    const encoder = new VideoEncoder({output: c => {const d = new Uint8Array(c.byteLength); c.copyTo(d); parts.push(d); size_ += d.length;}, error: e => {error = e;}});
    const config = {codec: 'avc1.640028', width: W, height: H, framerate: FPS, bitrate: 5_200_000, bitrateMode: 'variable', latencyMode: 'quality', avc: {format: 'annexb'}}; for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {if ((await VideoEncoder.isConfigSupported({...config, hardwareAcceleration})).supported) {encoder.configure({...config, hardwareAcceleration}); break;}}
    const count = Math.round(film.length * FPS), t0 = performance.now();
    for (let n = 0; n < count; n++) {frame(n / FPS); const f = new VideoFrame(canvas, {timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS)}); encoder.encode(f, {keyFrame: n % 90 === 0}); f.close(); if (error) throw error; while (encoder.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 1)); if (size_ > 3e6) await post(); if (n % 30 === 0) document.title = `${n}/${count}`;}
    await encoder.flush(); await post(); return {frames: count, seconds: (performance.now() - t0) / 1000};
  }};
if (q.has('t')) film_still(Number(q.get('t'))); function film_still(t) {window.film.still(t);}
document.title = 'ready';

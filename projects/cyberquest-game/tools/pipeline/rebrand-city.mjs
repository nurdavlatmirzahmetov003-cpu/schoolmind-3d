// Replaces the real-world brands in the supplied city (a Times Square model: Toshiba, Disney, CNN, Levi's, McDonald's,
// Toys R Us, …) with original Almaty-2040 signage. Each billboard atlas keeps its UV layout: every advert rectangle is
// found (connected components of non-black pixels) and repainted with a generated neon sign of the same size and shape.
// Facade atlases keep their photos; only the storefront logos in them (FACADE_SIGNS) are covered with shop signs.
// Usage: node tools/pipeline/rebrand-city.mjs   (public/models/<id>.glb → public/models-rig/<id>.glb for the city and the street approach)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import fs from 'node:fs';
import { bakeToRoot } from './lib/bake.mjs';
import path from 'node:path';

const MODELS = ['cyberpunk-city', 'city-garage-approach-v1'];
import crypto from 'node:crypto';
import { flatten, join, prune, dedup, clearNodeTransform } from '@gltf-transform/functions';
const ATLASES = ['Image_0', 'Image_1', 'Image_9', 'Image_11']; // the four advertising atlases (base colour + emissive)
const PREVIEW = 'docs/m4/rebrand';
const FACADES = ['Image_7', 'Image_8'];
const LETTER_NODES = ['Object_177', 'Object_192', 'Object_113'];
/** logo shapes in the advert atlases (texture pixels, 2048 px; glTF v grows downwards) */
const SHAPED = { Image_0: [[80, 1350, 345, 1420]], Image_1: [[240, 340, 640, 455], [600, 1520, 1125, 1760], [120, 1600, 540, 1750], [1290, 1545, 1535, 1610], [1800, 0, 2048, 185]] };
// storefront logos in the facade atlases, in 2048-px texture pixels [x0, y0, x1, y1]
const FACADE_SIGNS = [[270, 145, 462, 182], [270, 200, 462, 236], [985, 112, 1550, 252], [1573, 150, 1685, 298], [1255, 727, 1308, 745],
  [1033, 778, 1362, 808], [1670, 878, 1882, 988], [1272, 1038, 1336, 1083], [1842, 618, 2036, 680], [789, 945, 950, 992],
  [625, 1298, 981, 1332], [1790, 1250, 2042, 1430]];
const SHOP = ['ДҮКЕН', 'КАФЕ «АЛМА»', 'ДӘРІХАНА', 'ПОЛИЦИЯ', 'НАУБАЙХАНА', 'ГАДЖЕТ ШЕБЕРІ', 'ГҮЛДЕР', 'СПОРТ ӘЛЕМІ', 'КІТАП ҮЙІ', 'БАСПАХАНА', 'ТЕАТР «ЖҰЛДЫЗ»', 'ҚОНАҚ ҮЙ'];

// ---- our content: city life, cyber-safety tips, places, and MASK propaganda (glitch style) ----
const WIDE = ['АЛМАТЫ · 2040', 'СІЛТЕМЕНІ БАСПА!', 'ҚҰПИЯСӨЗІҢДІ ЕШКІМГЕ АЙТПА', 'КОДТЫ ЕШКІМГЕ БЕРМЕ', '2FA ҚОС — АККАУНТЫҢДЫ ҚОРҒА', 'ТЕКСЕР · СЕН · ХАБАРЛА',
  'ТЕГІН АЛМАЗ — ТҰЗАҚ!', 'АҚПАРАТ КӨЗІН ТЕКСЕР', 'KIRA MALL · САУДА ОРТАЛЫҒЫ', 'МЕТРО · М1 · АЛАТАУ', 'КӨКТӨБЕ · 2040', 'НЕОН ГАРАЖ', 'ЦИФРЛЫҚ ОРТАЛЫҚ',
  'РОБОТ ШЕБЕРХАНАСЫ', 'ШАЙ · КОФЕ · 24/7', 'БАУЫРСАҚ & АЛМА', 'ҚАЛАНЫ ҚОРҒА', 'CYBERQUEST', 'ЖЕДЕЛ ТОП', 'КІТАПХАНА · АШЫҚ', 'МЕДЕУ · ШЫМБҰЛАҚ', 'АЛМАТЫ АРЕНА',
  'ЖАҢА ТЕХНОЛОГИЯ КӨРМЕСІ', 'QR-ДЫ ТЕКСЕРІП СКАНЕРЛЕ', 'АЛМА ҚАЛАСЫ', 'СЕНІМ ТОРАБЫ'];
const SHORT = ['АЛМА', 'ШАЙ', 'КОФЕ', 'МЕТРО', 'АЛАТАУ', 'PIXEL', '2040', 'НЕОН', 'КИБЕР', 'ДӘМДІ', 'ҚҰТТЫ', 'ӘЛЕМ', 'САЯБАҚ', 'ҚАЛА', 'ЖОЛ', 'БАЗАР', 'ДОС', 'ТАУ'];
const SUB = ['Үйрен. Зертте. Қорға.', 'Әр түні ашық', 'Жаңа маусым', 'Отбасымен бірге', 'Жоғары жылдамдық', 'Қазақша сервис', 'Таза ауа · Жасыл қала', 'PIXEL-мен бірге қауіпсіз'];
const MASK = ['MASK: СЕНБЕ!', 'КӨРГЕНІҢЕ СЕНЕСІҢ БЕ?', 'СЕНІМ — ӘЛСІЗ ҚҰЛЫП', 'MASK КӨРІП ТҰР'];
const PALETTES = [['#0e7490', '#22d3ee'], ['#5b21b6', '#c084fc'], ['#9d174d', '#f472b6'], ['#1e3a8a', '#60a5fa'], ['#92400e', '#fbbf24'], ['#065f46', '#34d399'], ['#7c2d12', '#fb923c']];

let seed = 2040; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = a => a[Math.floor(rnd() * a.length)];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function signSvg(w, h, i) {
  const mask = rnd() < 0.1, [dark, light] = mask ? ['#3b0a14', '#ff2d55'] : pick(PALETTES);
  const ratio = w / h, small = Math.min(w, h) < 26;
  const font = 'Segoe UI, Arial, sans-serif';
  let body = '';
  const bg = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${dark}"/><stop offset="1" stop-color="#05060f"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#g)"/>`;
  const frame = `<rect x="${Math.max(1, w * 0.02)}" y="${Math.max(1, h * 0.03)}" width="${w - 2 * Math.max(1, w * 0.02)}" height="${h - 2 * Math.max(1, h * 0.03)}" fill="none" stroke="${light}" stroke-width="${Math.max(1, Math.min(w, h) * 0.03)}" opacity="0.9"/>`;
  if (small) {
    // tiny patches: light strips and dots keep the facade lively
    for (let k = 0; k < 4; k++) body += `<rect x="0" y="${(k / 4) * h}" width="${w}" height="${Math.max(1, h / 10)}" fill="${pick(PALETTES)[1]}" opacity="${0.4 + rnd() * 0.5}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${bg}${body}</svg>`;
  }
  if (ratio > 2.2) { // wide banner: one slogan (+ subtitle when tall enough)
    const text = mask ? pick(MASK) : pick(WIDE), fs1 = Math.min(h * (h > 90 ? 0.42 : 0.62), (w * 0.92) / (text.length * 0.74));
    body = `<text x="${w / 2}" y="${h * (h > 90 ? 0.5 : 0.68)}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${fs1}" fill="${light}" ${mask ? 'letter-spacing="2"' : ''}>${esc(text)}</text>`;
    if (h > 90) body += `<text x="${w / 2}" y="${h * 0.8}" text-anchor="middle" font-family="${font}" font-size="${Math.min(h * 0.18, (w * 0.9) / 24)}" fill="#e2e8f0" opacity="0.85">${esc(pick(SUB))}</text>`;
  } else if (ratio < 0.6) { // tall: stacked letters
    const word = mask ? 'MASK' : pick(SHORT), n = word.length, fs1 = Math.min(w * 0.7, (h * 0.86) / n);
    body = [...word].map((ch, k) => `<text x="${w / 2}" y="${h * 0.08 + fs1 * (k + 0.9)}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${fs1}" fill="${light}">${esc(ch)}</text>`).join('');
  } else { // poster: icon + word + subtitle
    const word = mask ? pick(MASK) : pick(SHORT), cx = w / 2, r = Math.min(w, h) * 0.2, iconY = h * 0.34;
    const icon = mask
      ? `<path d="M${cx - r},${iconY - r * 0.4} Q${cx},${iconY - r * 1.2} ${cx + r},${iconY - r * 0.4} L${cx + r * 0.7},${iconY + r * 0.8} Q${cx},${iconY + r * 1.2} ${cx - r * 0.7},${iconY + r * 0.8}Z" fill="#111" stroke="${light}" stroke-width="${r * 0.08}"/><circle cx="${cx - r * 0.35}" cy="${iconY}" r="${r * 0.14}" fill="${light}"/><circle cx="${cx + r * 0.35}" cy="${iconY}" r="${r * 0.14}" fill="${light}"/>`
      : pick([
        `<path d="M${cx - r * 1.4},${iconY + r} L${cx - r * 0.4},${iconY - r * 0.9} L${cx},${iconY - r * 0.2} L${cx + r * 0.5},${iconY - r} L${cx + r * 1.4},${iconY + r}Z" fill="${light}" opacity="0.9"/><path d="M${cx - r * 0.55},${iconY - r * 0.6} L${cx - r * 0.4},${iconY - r * 0.9} L${cx - r * 0.25},${iconY - r * 0.6}Z" fill="#fff"/>`, // mountains
        `<circle cx="${cx}" cy="${iconY}" r="${r}" fill="none" stroke="${light}" stroke-width="${r * 0.18}"/><circle cx="${cx}" cy="${iconY}" r="${r * 0.45}" fill="${light}"/>`, // ring
        `<path d="M${cx},${iconY + r} C${cx - r * 1.6},${iconY - r * 0.2} ${cx - r * 0.6},${iconY - r * 1.3} ${cx},${iconY - r * 0.4} C${cx + r * 0.6},${iconY - r * 1.3} ${cx + r * 1.6},${iconY - r * 0.2} ${cx},${iconY + r}Z" fill="${light}"/>`, // heart
        `<rect x="${cx - r * 0.25}" y="${iconY - r * 1.1}" width="${r * 0.5}" height="${r * 2}" fill="${light}"/><circle cx="${cx}" cy="${iconY - r * 0.4}" r="${r * 0.55}" fill="none" stroke="${light}" stroke-width="${r * 0.15}"/>`, // tower
        `<path d="M${cx - r},${iconY - r * 0.6} L${cx - r * 0.55},${iconY - r * 1.2} L${cx - r * 0.25},${iconY - r * 0.7} L${cx + r * 0.25},${iconY - r * 0.7} L${cx + r * 0.55},${iconY - r * 1.2} L${cx + r},${iconY - r * 0.6} Q${cx + r * 1.1},${iconY + r * 0.9} ${cx},${iconY + r} Q${cx - r * 1.1},${iconY + r * 0.9} ${cx - r},${iconY - r * 0.6}Z" fill="#e2e8f0"/><circle cx="${cx - r * 0.38}" cy="${iconY}" r="${r * 0.2}" fill="${light}"/><circle cx="${cx + r * 0.38}" cy="${iconY}" r="${r * 0.2}" fill="${light}"/>`, // PIXEL face
      ]);
    const fs1 = Math.min(h * 0.17, (w * 0.9) / (word.length * 0.74));
    body = icon + `<text x="${cx}" y="${h * 0.76}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${fs1}" fill="${light}">${esc(word)}</text>`;
    if (h > 110) body += `<text x="${cx}" y="${h * 0.9}" text-anchor="middle" font-family="${font}" font-size="${Math.min(h * 0.07, (w * 0.9) / 22)}" fill="#e2e8f0" opacity="0.8">${esc(pick(SUB))}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${bg}${frame}${body}</svg>`;
}

function shopSvg(w, h, k) {
  const [dark, light] = PALETTES[k % PALETTES.length], text = SHOP[k % SHOP.length], vertical = h > w * 1.3;
  const font = 'Segoe UI, Arial, sans-serif';
  if (!vertical && h > 60 && w > h * 2.5) { // storefront: sign band on top, lit shop windows below
    const band = h * 0.34, fs = Math.min(band * 0.7, (w * 0.9) / (text.length * 0.74));
    let shop = `<rect width="${w}" height="${h}" fill="#10141f"/><rect width="${w}" height="${band}" fill="#0b0f1a"/><rect x="1" y="1" width="${w - 2}" height="${band - 2}" fill="none" stroke="${dark}" stroke-width="2"/>`;
    shop += `<text x="${w / 2}" y="${band * 0.72}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${fs}" fill="${light}">${esc(text)}</text>`;
    const n = Math.max(3, Math.round(w / (h * 0.9))), pw = w / n;
    for (let i = 0; i < n; i++) {
      const warm = (i + k) % 3 !== 0;
      shop += `<rect x="${i * pw + 4}" y="${band + 6}" width="${pw - 8}" height="${h - band - 10}" fill="${warm ? '#c9a46a' : '#6fa8c9'}" opacity="0.55"/>`;
      shop += `<rect x="${i * pw + pw / 2 - 1}" y="${band + 6}" width="2" height="${h - band - 10}" fill="#1b2230"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${shop}</svg>`;
  }
  const body = vertical
    ? [...text.replace(/[^А-ЯӘҒҚҢӨҰҮҺІ]/g, '').slice(0, 7)].map((ch, i, a) => { const f = Math.min(w * 0.7, (h * 0.9) / a.length); return `<text x="${w / 2}" y="${h * 0.05 + f * (i + 0.9)}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${f}" fill="${light}">${esc(ch)}</text>`; }).join('')
    : `<text x="${w / 2}" y="${h * 0.7}" text-anchor="middle" font-family="${font}" font-weight="800" font-size="${Math.min(h * 0.62, (w * 0.92) / (text.length * 0.74))}" fill="${light}">${esc(text)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#0b0f1a"/><rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="none" stroke="${dark}" stroke-width="2"/>${body}</svg>`;
}

/** advert rectangles: connected components of pixels that differ from the atlas background (sampled at the corners),
 *  on a 4× downscaled mask; boxes mostly nested in another are merged so one advert gets one sign */
async function findBoxes(buf) {
  const S = 4, { data, info } = await sharp(buf).resize({ width: 512, height: 512, fit: 'fill', kernel: 'nearest' }).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, ch = info.channels, on = new Uint8Array(W * H);
  const px = k => [data[k * ch], data[k * ch + 1], data[k * ch + 2]];
  const corners = [0, W - 1, (H - 1) * W, H * W - 1, 2 * W + 2, 3 * W - 3].map(px);
  const bg = [0, 1, 2].map(c => corners.map(p => p[c]).sort((a, b) => a - b)[3]);
  for (let k = 0; k < W * H; k++) { const [r, g, b] = px(k); on[k] = Math.max(Math.abs(r - bg[0]), Math.abs(g - bg[1]), Math.abs(b - bg[2])) > 34 ? 1 : 0; }
  const seen = new Uint8Array(W * H); let boxes = [];
  for (let k = 0; k < W * H; k++) {
    if (!on[k] || seen[k]) continue;
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0; const stack = [k]; seen[k] = 1;
    while (stack.length) {
      const c = stack.pop(), x = c % W, y = (c / W) | 0; n++;
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const nk = ny * W + nx; if (on[nk] && !seen[nk]) { seen[nk] = 1; stack.push(nk); } }
    }
    if (n < 3) continue;
    boxes.push({ x0, y0, x1, y1 });
  }
  // merge boxes that are mostly inside another one until stable
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1, iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1;
      const area = q => (q.x1 - q.x0 + 1) * (q.y1 - q.y0 + 1);
      if (ix > 0 && iy > 0 && ix * iy > 0.45 * Math.min(area(a), area(b))) { // mostly nested → same advert
        boxes[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
        boxes.splice(j, 1); changed = true; break outer;
      }
    }
  }
  boxes = boxes.map(b => ({ x: b.x0 * S, y: b.y0 * S, w: (b.x1 - b.x0 + 1) * S, h: (b.y1 - b.y0 + 1) * S }));
  return { boxes, size: info.width * S, bg };
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
fs.mkdirSync(PREVIEW, { recursive: true }); fs.mkdirSync('public/models-rig', { recursive: true });
const done = new Map(); // same source image in both models → same new image
async function repaintAds(img, name) {
  const meta = await sharp(img).metadata(), { boxes, bg } = await findBoxes(img), layers = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i], w = Math.min(b.w, meta.width - b.x), h = Math.min(b.h, meta.height - b.y);
    if (w < 4 || h < 4) continue;
    layers.push({ input: await sharp(Buffer.from(signSvg(w, h, i))).png().toBuffer(), left: b.x, top: b.y });
  }
  console.log(`  ${name}: ${boxes.length} adverts repainted`);
  return sharp({ create: { width: meta.width, height: meta.height, channels: 3, background: { r: bg[0], g: bg[1], b: bg[2] } } }).composite(layers).jpeg({ quality: 90 }).toBuffer();
}
async function patchFacade(img, name) {
  const meta = await sharp(img).metadata(), k = meta.width / 2048, layers = [];
  for (let i = 0; i < FACADE_SIGNS.length; i++) {
    const [x0, y0, x1, y1] = FACADE_SIGNS[i].map(v => Math.round(v * k)), w = Math.min(x1, meta.width) - x0, h = Math.min(y1, meta.height) - y0;
    layers.push({ input: await sharp(Buffer.from(shopSvg(w, h, i))).png().toBuffer(), left: x0, top: y0 });
  }
  console.log(`  ${name}: ${layers.length} storefront logos covered`);
  return sharp(img).composite(layers).jpeg({ quality: 90 }).toBuffer();
}
for (const id of MODELS) {
  console.log(id);
  const doc = await io.read(`public/models/${id}.glb`);
  // 3D neon lettering of real brands (Levi's, Bubba Gump, Viacom, …) is one mesh with the "white_neon" material,
  // white and grey letter meshes (Hard Rock, LOFT, …) are Object_177 / Object_192 / Object_113: drop them
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMaterial()?.getName() === 'white_neon' || LETTER_NODES.includes(node.getName())) { console.log(`  removed brand lettering ${node.getName()} (${prim.getAttribute('POSITION').getCount()} vertices)`); prim.dispose(); }
    }
  }
  // letter-shaped geometry textured from the advert atlases (Subway, Paramount, Disney, Forever, Express, the eagle):
  // drop the triangles whose UVs fall inside those logos
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const tex = prim.getMaterial()?.getBaseColorTexture()?.getName(), rects = SHAPED[tex]; if (!rects) continue;
    const uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices(); if (!uv || !idx) continue;
    const keep = [], a = [0, 0], b = [0, 0], c = [0, 0]; let dropped = 0;
    for (let t = 0; t < idx.getCount(); t += 3) {
      const i0 = idx.getScalar(t), i1 = idx.getScalar(t + 1), i2 = idx.getScalar(t + 2);
      uv.getElement(i0, a); uv.getElement(i1, b); uv.getElement(i2, c);
      const u = ((a[0] + b[0] + c[0]) / 3) * 2048, v = ((a[1] + b[1] + c[1]) / 3) * 2048;
      if (rects.some(([x0, y0, x1, y1]) => u >= x0 && u <= x1 && v >= y0 && v <= y1)) { dropped++; continue; }
      keep.push(i0, i1, i2);
    }
    if (dropped) { idx.setArray(new Uint32Array(keep)); console.log(`  ${tex}: removed ${dropped} logo triangles`); }
  }
  for (const tex of doc.getRoot().listTextures()) {
    const name = tex.getName(), ad = ATLASES.includes(name), facade = FACADES.includes(name);
    if (!ad && !facade) continue;
    const img = Buffer.from(tex.getImage()), hash = crypto.createHash('sha1').update(img).digest('hex');
    let out = done.get(hash);
    if (!out) { seed = 2040 + ATLASES.indexOf(name); out = ad ? await repaintAds(img, name) : await patchFacade(img, name); done.set(hash, out); await sharp(out).resize(1024, 1024).jpeg({ quality: 80 }).toFile(`${PREVIEW}/${name}.jpg`); }
    else console.log(`  ${name}: reused`);
    tex.setImage(new Uint8Array(out)).setMimeType('image/jpeg');
  }
  // performance: the city and the street approach are static, so bake every node transform and merge meshes that share a material
  // (~300 meshes → one per material); far fewer objects for the engine to cull every frame
  {
    const before = doc.getRoot().listMeshes().length;
  bakeToRoot(doc, id);
    await doc.transform(prune(), join({ keepNamed: false }), prune());
    console.log(`  merged ${before} meshes → ${doc.getRoot().listMeshes().length}`);
  }
  await io.write(`public/models-rig/${id}.glb`, doc);
}

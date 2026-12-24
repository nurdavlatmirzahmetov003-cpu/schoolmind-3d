// Fix G5: a small QR Code encoder (ISO/IEC 18004) for the certificate's verification link — byte mode, error
// correction level M, versions 1–6 (up to 106 bytes), fixed mask 0. No dependency; returns a square of booleans.
const EC_M: Record<number, { ec: number; blocks: number; data: number; align: number }> = {
  1: { ec: 10, blocks: 1, data: 16, align: 0 }, 2: { ec: 16, blocks: 1, data: 28, align: 18 }, 3: { ec: 26, blocks: 1, data: 44, align: 22 },
  4: { ec: 18, blocks: 2, data: 64, align: 26 }, 5: { ec: 24, blocks: 2, data: 86, align: 30 }, 6: { ec: 16, blocks: 4, data: 108, align: 34 },
};

// GF(256) with the QR polynomial 0x11D
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
{ let v = 1; for (let i = 0; i < 255; i++) { EXP[i] = v; LOG[v] = i; v <<= 1; if (v & 0x100) v ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function rsRemainder(data: number[], n: number) {
  let gen = [1]; // generator polynomial ∏ (x − α^i)
  for (let i = 0; i < n; i++) { const next = new Array(gen.length + 1).fill(0); gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); }); gen = next; }
  const rem = new Array(n).fill(0);
  for (const b of data) { const f = b ^ rem.shift()!; rem.push(0); for (let j = 0; j < n; j++) rem[j] ^= mul(gen[j + 1], f); }
  return rem;
}

export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  const version = [1, 2, 3, 4, 5, 6].find(v => bytes.length + 2 <= EC_M[v].data);
  if (!version) throw new Error('QR: text too long');
  const spec = EC_M[version], size = 17 + version * 4;
  // ---- data codewords: mode 0100, 8-bit length, bytes, terminator, padding ----
  const bits: number[] = []; const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  const cap = spec.data * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  const data: number[] = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let k = 0; data.length < spec.data; k++) data.push(k % 2 ? 0x11 : 0xec);
  // ---- blocks, Reed–Solomon, interleave ----
  const per = spec.data / spec.blocks, blocks = Array.from({ length: spec.blocks }, (_, b) => data.slice(b * per, (b + 1) * per));
  const ecs = blocks.map(b => rsRemainder(b, spec.ec)), stream: number[] = [];
  for (let i = 0; i < per; i++) blocks.forEach(b => stream.push(b[i]));
  for (let i = 0; i < spec.ec; i++) ecs.forEach(e => stream.push(e[i]));
  // ---- function patterns ----
  const m: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x: number, y: number, v: boolean) => { m[y][x] = v; fn[y][x] = true; };
  const finder = (cx: number, cy: number) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= size || y >= size) continue; const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  for (let i = 0; i < size; i++) { if (!fn[6][i]) set(i, 6, i % 2 === 0); if (!fn[i][6]) set(6, i, i % 2 === 0); }
  if (spec.align) { const a = spec.align; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, a + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  // reserve the format areas (written after the data)
  for (let i = 0; i < 9; i++) { if (!fn[8][i]) set(i, 8, false); if (!fn[i][8]) set(8, i, false); }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
  // ---- data placement (zigzag from the bottom right), mask 0: (x + y) % 2 === 0 ----
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
      if (fn[y][x]) continue;
      let bit = false; if (k < stream.length * 8) { bit = ((stream[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k++; }
      m[y][x] = bit !== ((x + y) % 2 === 0);
    }
  }
  // ---- format bits: level M (00), mask 0, BCH(15,5) ----
  const fdata = 0 << 3 | 0; let rem = fdata; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const fbits = ((fdata << 10) | rem) ^ 0x5412, bit = (i: number) => ((fbits >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, true); // the dark module
  return m;
}

/** draw a QR code into a 2D context: white quiet zone, black modules */
export function drawQr(x: CanvasRenderingContext2D, text: string, left: number, top: number, px: number) {
  const m = qrMatrix(text), n = m.length, q = 4;
  x.fillStyle = '#ffffff'; x.fillRect(left, top, (n + 2 * q) * px, (n + 2 * q) * px);
  x.fillStyle = '#000000';
  m.forEach((row, r) => row.forEach((on, c) => { if (on) x.fillRect(left + (c + q) * px, top + (r + q) * px, px, px); }));
  return (n + 2 * q) * px;
}

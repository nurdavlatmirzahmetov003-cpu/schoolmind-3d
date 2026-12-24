// TTS дыбысын тазалау: Gemini кейде сөз біткеннен кейін тыныштық, ал соңында қысқа қатты шу («бжтт») қосады.
// 1) Тыныштықтан кейінгі қысқа, шулы (жиі нөлден өтетін) соңғы бөлікті кесеміз;
// 2) басы мен соңындағы артық тыныштықты қысқартамыз; 3) соңына жұмсақ fade-out (шерту болмауы үшін).
const WIN = 480 // 20 мс @ 24 кГц
export function cleanPcm(buf, rate = 24000) {
  const n = Math.floor(buf.length / 2)
  if (n < WIN * 4) return buf.subarray(0, n * 2)
  const s = new Int16Array(n); for (let i = 0; i < n; i++) s[i] = buf.readInt16LE(i * 2)
  const W = Math.ceil(n / WIN), rms = new Float64Array(W), zcr = new Float64Array(W)
  for (let w = 0; w < W; w++) {
    let e = 0, z = 0; const a = w * WIN, b = Math.min(n, a + WIN)
    for (let i = a; i < b; i++) { e += s[i] * s[i]; if (i > a && (s[i] >= 0) !== (s[i - 1] >= 0)) z++ }
    rms[w] = Math.sqrt(e / (b - a)); zcr[w] = z / (b - a)
  }
  const SIL = 260, quiet = (w) => rms[w] < SIL
  let end = W
  // Соңындағы «шу жарылысын» кесу (екі ретке дейін): ≥80 мс тыныштықтан кейінгі ≤480 мс бөлік, шулы немесе өте қатты
  for (let pass = 0; pass < 2; pass++) {
    let e = end; while (e > 0 && quiet(e - 1)) e--
    let st = e; while (st > 0 && !quiet(st - 1)) st--
    let gap = 0, g = st; while (g > 0 && quiet(g - 1)) { g--; gap++ }
    const len = e - st
    if (len > 0 && len <= 24 && gap >= 4 && g > 0) {
      let zc = 0, pk = 0; for (let w = st; w < e; w++) { zc += zcr[w]; pk = Math.max(pk, rms[w]) }
      if (zc / len > 0.18 || pk > 12000) { end = st; continue }
    }
    break
  }
  // Соңғы сөзден кейін 140 мс тыныштық қалдырамыз, басындағы тыныштықты 60 мс-ке дейін қысқартамыз
  let last = end; while (last > 0 && quiet(last - 1)) last--
  let first = 0; while (first < last && quiet(first)) first++
  const a = Math.max(0, (first - 3) * WIN), b = Math.min(n, (last + 7) * WIN)
  const out = s.slice(a, b)
  const fade = Math.min(out.length, Math.round(rate * 0.045))
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] = Math.round(out[out.length - 1 - i] * (i / fade))
  const fin = Math.min(out.length, Math.round(rate * 0.008))
  for (let i = 0; i < fin; i++) out[i] = Math.round(out[i] * (i / fin))
  return Buffer.from(out.buffer, out.byteOffset, out.byteLength)
}

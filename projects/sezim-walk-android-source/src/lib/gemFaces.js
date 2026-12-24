// 8 эмоция-кристалдың бет-бейнелері (viewBox 0 0 100 100). SVG-де де, 3D текстурада да бірдей қолданылады.
// s — сызық (stroke), f — толтыру (fill)
const INK = '#2A485C'
export const GEM_FACES = {
  joy: [
    { s: 'M31 50 Q37 41 43 50' }, { s: 'M57 50 Q63 41 69 50' },
    { f: 'M37 59 Q50 76 63 59 Z' }, { f: 'M44 66 Q50 72 56 66 Q50 63 44 66 Z', color: '#FF8FB8' },
  ],
  sadness: [
    { s: 'M31 49 Q37 53 43 49' }, { s: 'M57 49 Q63 53 69 49' },
    { s: 'M30 41 L41 38' }, { s: 'M70 41 L59 38' },
    { s: 'M41 68 Q50 61 59 68' },
    { f: 'M67 54 Q70 60 67 62 Q64 60 67 54 Z', color: '#7EC8FF' },
  ],
  fear: [
    { f: 'M37 49 m-6 0 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0' }, { f: 'M63 49 m-6 0 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0' },
    { f: 'M38 47 m-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0', color: '#FFFFFF' }, { f: 'M64 47 m-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0', color: '#FFFFFF' },
    { s: 'M29 38 Q35 33 42 37' }, { s: 'M71 38 Q65 33 58 37' },
    { f: 'M42 66 Q50 58 58 66 Q58 74 50 74 Q42 74 42 66 Z' },
  ],
  anger: [
    { s: 'M29 40 L43 47' }, { s: 'M71 40 L57 47' },
    { f: 'M37 52 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0' }, { f: 'M63 52 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0' },
    { f: 'M40 70 Q50 60 60 70 Z' },
  ],
  surprise: [
    { f: 'M37 48 m-5 0 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0' }, { f: 'M63 48 m-5 0 a5 6 0 1 0 10 0 a5 6 0 1 0 -10 0' },
    { s: 'M30 37 Q37 32 43 36' }, { s: 'M70 37 Q63 32 57 36' },
    { f: 'M50 67 m-6 0 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0' },
  ],
  anxiety: [
    { f: 'M37 51 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0' }, { f: 'M63 51 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0' },
    { s: 'M30 42 L42 39' }, { s: 'M70 42 L58 39' },
    { s: 'M38 66 Q42 62 46 66 Q50 70 54 66 Q58 62 62 66' },
  ],
  calm: [
    { s: 'M31 50 Q37 56 43 50' }, { s: 'M57 50 Q63 56 69 50' },
    { s: 'M43 64 Q50 69 57 64' },
  ],
  disappointment: [
    { s: 'M31 51 L43 51' }, { s: 'M57 51 L69 51' },
    { s: 'M31 44 Q37 41 43 44' }, { s: 'M57 44 Q63 41 69 44' },
    { s: 'M42 67 Q50 62 58 67' },
  ],
}
export const GEM_INK = INK

// Gem пішіні: сыртқы контур және қырлар
export const GEM_OUTLINE = '50,4 81,14 96,44 86,80 50,97 14,80 4,44 19,14'
export const GEM_FACETS = [
  { p: '50,4 81,14 66,28 34,28 19,14', k: 'light' },
  { p: '81,14 96,44 82,46 66,28', k: 'mid' },
  { p: '19,14 34,28 18,46 4,44', k: 'mid' },
  { p: '4,44 18,46 28,74 14,80', k: 'dark' },
  { p: '96,44 86,80 72,74 82,46', k: 'dark' },
  { p: '14,80 28,74 72,74 86,80 50,97', k: 'deep' },
]

// Канвасқа салу (3D текстура үшін)
export function drawGemFace(ctx, emotion, size = 256) {
  const k = size / 100
  ctx.save(); ctx.scale(k, k)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const part of GEM_FACES[emotion] || []) {
    const p = new Path2D(part.s || part.f)
    if (part.s) { ctx.strokeStyle = part.color || INK; ctx.lineWidth = 4.2; ctx.stroke(p) }
    else { ctx.fillStyle = part.color || INK; ctx.fill(p) }
  }
  ctx.restore()
}

import { useId } from 'react'
import { EMOTIONS } from '../lib/emotions'
import { GEM_FACES, GEM_OUTLINE, GEM_FACETS, GEM_INK } from '../lib/gemFaces'

// Макеттегі қырлы эмоция-кристалл (жалпақ, жеңіл нұсқа — тізімдер мен батырмаларға)
export default function EmotionGem({ emotion = 'joy', size = 56, className = '', glow = false }) {
  const id = useId().replace(/:/g, '')
  const e = EMOTIONS[emotion] || EMOTIONS.joy
  const tone = { light: e.light, mid: e.color, dark: e.dark, deep: e.dark }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden style={glow ? { filter: `drop-shadow(0 8px 14px ${e.color}88)` } : { filter: `drop-shadow(0 4px 6px ${e.dark}40)` }}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={e.light} /><stop offset=".55" stopColor={e.color} /><stop offset="1" stopColor={e.dark} /></linearGradient>
        <radialGradient id={`${id}h`} cx=".35" cy=".25" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <polygon points={GEM_OUTLINE} fill={`url(#${id}g)`} />
      {GEM_FACETS.map((f, i) => <polygon key={i} points={f.p} fill={tone[f.k]} opacity={f.k === 'light' ? 0.55 : f.k === 'mid' ? 0.35 : f.k === 'dark' ? 0.35 : 0.45} />)}
      <polygon points={GEM_OUTLINE} fill={`url(#${id}h)`} />
      <polygon points={GEM_OUTLINE} fill="none" stroke="#ffffff" strokeOpacity=".7" strokeWidth="1.6" strokeLinejoin="round" />
      <g strokeLinecap="round" strokeLinejoin="round">
        {(GEM_FACES[emotion] || []).map((p, i) => p.s
          ? <path key={i} d={p.s} fill="none" stroke={p.color || GEM_INK} strokeWidth="4.2" />
          : <path key={i} d={p.f} fill={p.color || GEM_INK} />)}
      </g>
    </svg>
  )
}

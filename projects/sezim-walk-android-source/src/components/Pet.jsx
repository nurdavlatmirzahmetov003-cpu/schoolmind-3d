import { motion } from 'framer-motion'
import { PET_COLORS } from '../data/catalog'

// Питомец-робот: 5 эволюция кезеңі, көңіл күйге сай мимика, киімдер мен аксессуарлар
// mood: happy | normal | sad | sleepy | love | wow
export default function Pet({ stage = 0, color = 'sky', equipped = {}, mood = 'happy', size = 220, talking = false, bounce = true }) {
  const c = PET_COLORS.find(p => p.id === color) || PET_COLORS[0]
  const id = `p${stage}${color}`
  const scale = [0.78, 0.86, 0.93, 1, 1.04][stage] ?? 1
  return (
    <motion.svg
      viewBox="0 0 200 220" width={size} height={size * 1.1} role="img" aria-label="Питомец робот"
      animate={bounce ? { y: [0, -6, 0] } : undefined} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.a} /><stop offset="1" stopColor={c.b} /></linearGradient>
        <radialGradient id={`${id}s`} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#365E72" /><stop offset="1" stopColor="#12242E" /></radialGradient>
        <radialGradient id={`${id}glow`}><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor={c.a} stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="100" cy="208" rx={52 * scale} ry="7" fill="#1A2F3A" opacity=".12" />
      <g transform={`translate(100 210) scale(${scale}) translate(-100 -210)`}>
        {/* Аура (4-кезең) */}
        {stage >= 4 && <circle cx="100" cy="110" r="98" fill={`url(#${id}glow)`} opacity=".55" />}
        {/* Плащ — денеден артта */}
        {equipped.body === 'cape' && <path d="M58 112 L38 198 Q100 214 162 198 L142 112 Z" fill="#ff5f7e" stroke="#e2405f" strokeWidth="3" />}
        {/* Қанаттар (4-кезең) */}
        {stage >= 4 && <g fill="#fff" opacity=".9" stroke={c.b} strokeWidth="2.5">
          <path d="M52 130 Q14 104 22 150 Q36 146 52 150 Z" /><path d="M148 130 Q186 104 178 150 Q164 146 148 150 Z" />
        </g>}
        {/* Аяқтар / дөңгелектер */}
        {stage >= 2
          ? <g fill={c.b}><rect x="68" y="176" width="20" height="22" rx="8" /><rect x="112" y="176" width="20" height="22" rx="8" /><rect x="62" y="192" width="32" height="10" rx="5" fill="#254150" /><rect x="106" y="192" width="32" height="10" rx="5" fill="#254150" /></g>
          : <g><circle cx="80" cy="186" r="11" fill="#254150" /><circle cx="120" cy="186" r="11" fill="#254150" /><circle cx="80" cy="186" r="4" fill={c.a} /><circle cx="120" cy="186" r="4" fill={c.a} /></g>}
        {/* Қолдар */}
        {stage >= 1 && <g fill={`url(#${id}b)`}>
          <motion.rect x="38" y="122" width="20" height="44" rx="10" style={{ originX: '48px', originY: '126px' }} animate={talking ? { rotate: [0, -18, 0] } : { rotate: [0, -6, 0] }} transition={{ duration: talking ? 0.6 : 2.4, repeat: Infinity }} />
          <motion.rect x="142" y="122" width="20" height="44" rx="10" style={{ originX: '152px', originY: '126px' }} animate={{ rotate: [0, 6, 0] }} transition={{ duration: 2.6, repeat: Infinity }} />
        </g>}
        {/* Дене */}
        <rect x="54" y="110" width="92" height="76" rx="30" fill={`url(#${id}b)`} />
        <rect x="64" y="118" width="72" height="20" rx="10" fill="#fff" opacity=".25" />
        {/* Кеуде — жүрек өзегі */}
        {stage >= 3
          ? <motion.path d="M100 172 C84 162 80 152 86 146 C91 141 97 143 100 148 C103 143 109 141 114 146 C120 152 116 162 100 172Z" fill="#ff6fa8" stroke="#fff" strokeWidth="3" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.2, repeat: Infinity }} style={{ originX: '100px', originY: '158px' }} />
          : <circle cx="100" cy="156" r="9" fill="#fff" opacity=".85" />}
        {/* Спорт формасы / шапан / шарф */}
        {equipped.body === 'jersey' && <g><path d="M56 128 Q100 116 144 128 L146 170 Q100 186 54 170Z" fill="#ffcf3f" opacity=".95" /><text x="100" y="164" textAnchor="middle" fontSize="26" fontWeight="900" fill="#ff5f7e" fontFamily="Nunito">10</text></g>}
        {equipped.body === 'chapan' && <g><path d="M54 124 Q100 112 146 124 L148 182 L112 182 L100 140 L88 182 L52 182Z" fill="#2C7DBF" /><path d="M88 182 L100 140 L112 182" fill="none" stroke="#ffd166" strokeWidth="5" /><path d="M54 176 H88 M112 176 H146" stroke="#ffd166" strokeWidth="5" /></g>}
        {equipped.body === 'scarf' && <g><rect x="60" y="106" width="80" height="16" rx="8" fill="#ff5f7e" /><rect x="112" y="114" width="16" height="36" rx="6" fill="#ff5f7e" /><path d="M64 110 h72" stroke="#fff" strokeWidth="3" strokeDasharray="6 6" opacity=".7" /></g>}
        {/* Мойын */}
        <rect x="88" y="100" width="24" height="14" rx="6" fill={c.b} />
        {/* Антенна */}
        <line x1="100" y1="34" x2="100" y2={stage >= 2 ? 10 : 18} stroke={c.b} strokeWidth="5" strokeLinecap="round" />
        <motion.circle cx="100" cy={stage >= 2 ? 8 : 15} r={stage >= 2 ? 8 : 6} fill={stage >= 3 ? '#ffd166' : '#ff6fa8'} animate={{ opacity: [1, 0.5, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
        {/* Бас */}
        <rect x="36" y="28" width="128" height="80" rx="34" fill={`url(#${id}b)`} />
        {stage >= 1 && <><rect x="26" y="52" width="14" height="30" rx="7" fill={c.b} /><rect x="160" y="52" width="14" height="30" rx="7" fill={c.b} /></>}
        <rect x="48" y="40" width="104" height="58" rx="26" fill={`url(#${id}s)`} />
        <Face mood={mood} talking={talking} />
        <ellipse cx="62" cy="80" rx="8" ry="5" fill="#ff8fb8" opacity=".55" /><ellipse cx="138" cy="80" rx="8" ry="5" fill="#ff8fb8" opacity=".55" />
        {/* Бет аксессуарлары */}
        {equipped.face === 'glasses' && <g fill="none" stroke="#254150" strokeWidth="4"><circle cx="78" cy="64" r="15" /><circle cx="122" cy="64" r="15" /><path d="M93 64 h14" /></g>}
        {equipped.face === 'shades' && <g><rect x="58" y="52" width="38" height="22" rx="10" fill="#111" /><rect x="104" y="52" width="38" height="22" rx="10" fill="#111" /><path d="M96 60 h8" stroke="#111" strokeWidth="4" /><path d="M64 56 l10 0" stroke="#fff" strokeWidth="3" opacity=".6" /></g>}
        {equipped.face === 'stars' && <g fill="#ffd166" stroke="#ff9f43" strokeWidth="2">{[78, 122].map(x => <path key={x} transform={`translate(${x} 64)`} d="M0 -17 L5 -5 L17 -5 L7 3 L11 16 L0 8 L-11 16 L-7 3 L-17 -5 L-5 -5Z" />)}</g>}
        {/* Бас киімдер */}
        <Hat hat={equipped.hat} />
      </g>
    </motion.svg>
  )
}

function Face({ mood, talking }) {
  const eye = '#7df9ff'
  const eyes = {
    happy: <g stroke={eye} strokeWidth="6" fill="none" strokeLinecap="round"><path d="M68 66 Q78 54 88 66" /><path d="M112 66 Q122 54 132 66" /></g>,
    love: <g fill="#ff6fa8">{[78, 122].map(x => <path key={x} transform={`translate(${x} 62)`} d="M0 9 C-11 2 -11 -8 -4 -8 C-1 -8 0 -5 0 -4 C0 -5 1 -8 4 -8 C11 -8 11 2 0 9Z" />)}</g>,
    sad: <g fill={eye}><ellipse cx="78" cy="66" rx="7" ry="9" /><ellipse cx="122" cy="66" rx="7" ry="9" /><path d="M66 54 L86 58 M134 54 L114 58" stroke={eye} strokeWidth="4" strokeLinecap="round" /></g>,
    sleepy: <g stroke={eye} strokeWidth="5" strokeLinecap="round"><path d="M68 66 h20" /><path d="M112 66 h20" /></g>,
    wow: <g fill={eye}><circle cx="78" cy="64" r="10" /><circle cx="122" cy="64" r="10" /><circle cx="81" cy="61" r="3" fill="#fff" /><circle cx="125" cy="61" r="3" fill="#fff" /></g>,
    normal: <g fill={eye}><motion.ellipse cx="78" cy="64" rx="8" ry="10" animate={{ ry: [10, 10, 1, 10] }} transition={{ duration: 4, repeat: Infinity, times: [0, .9, .95, 1] }} /><motion.ellipse cx="122" cy="64" rx="8" ry="10" animate={{ ry: [10, 10, 1, 10] }} transition={{ duration: 4, repeat: Infinity, times: [0, .9, .95, 1] }} /></g>,
  }
  const mouth = talking
    ? <motion.ellipse cx="100" cy="84" rx="9" fill="#ff8fb8" animate={{ ry: [2, 6, 3, 7, 2] }} transition={{ duration: 0.5, repeat: Infinity }} />
    : mood === 'sad' ? <path d="M88 88 Q100 80 112 88" stroke={eye} strokeWidth="4" fill="none" strokeLinecap="round" />
      : mood === 'wow' ? <circle cx="100" cy="85" r="5" fill={eye} />
        : mood === 'sleepy' ? <path d="M92 85 h16" stroke={eye} strokeWidth="4" strokeLinecap="round" />
          : <path d="M86 80 Q100 94 114 80" stroke={eye} strokeWidth="4.5" fill="none" strokeLinecap="round" />
  return <g>{eyes[mood] || eyes.normal}{mouth}</g>
}

function Hat({ hat }) {
  switch (hat) {
    case 'cap': return <g><path d="M48 40 Q100 -2 152 40 Z" fill="#ff5f7e" /><path d="M120 38 Q160 34 176 44 Q150 48 120 44Z" fill="#e2405f" /><circle cx="100" cy="14" r="5" fill="#fff" /></g>
    case 'bow': return <g transform="translate(140 30)"><path d="M0 0 L-24 -14 L-24 14Z" fill="#ff6fa8" /><path d="M0 0 L24 -14 L24 14Z" fill="#ff6fa8" /><circle r="7" fill="#ff3d8b" /></g>
    case 'headphones': return <g><path d="M30 66 Q30 4 100 4 Q170 4 170 66" fill="none" stroke="#254150" strokeWidth="9" /><rect x="18" y="50" width="22" height="36" rx="10" fill="#6CCCFF" /><rect x="160" y="50" width="22" height="36" rx="10" fill="#6CCCFF" /></g>
    case 'wizard': return <g><path d="M60 36 L104 -46 L140 36Z" fill="#48B6F0" /><ellipse cx="100" cy="36" rx="58" ry="10" fill="#3395C8" /><text x="96" y="10" fontSize="18">⭐</text><text x="112" y="-14" fontSize="12">✨</text></g>
    case 'crown': return <g><path d="M60 34 L64 0 L82 20 L100 -6 L118 20 L136 0 L140 34Z" fill="#ffd166" stroke="#f4a62a" strokeWidth="3" /><circle cx="100" cy="20" r="5" fill="#ff5f7e" /><circle cx="76" cy="26" r="4" fill="#22b8f0" /><circle cx="124" cy="26" r="4" fill="#22b8f0" /></g>
    case 'takiya': return <g><path d="M58 38 Q100 -16 142 38Z" fill="#c8102e" /><path d="M64 34 Q100 22 136 34" stroke="#ffd166" strokeWidth="4" fill="none" /><path d="M86 18 q14 -10 28 0 q-14 8 -28 0Z" fill="#ffd166" /><circle cx="100" cy="6" r="4" fill="#ffd166" /></g>
    default: return null
  }
}

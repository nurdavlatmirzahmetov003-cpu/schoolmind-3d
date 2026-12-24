// Чаттағы кішкентай бот аватары (SVG) — 3D боттардың бет-әлпетімен бірдей стиль, әр боттың өз белгісімен
export default function BotFace({ bot = 'study', size = 56 }) {
  const id = 'bf' + bot
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden className="shrink-0 drop-shadow-[0_8px_14px_rgba(63, 168, 227,.25)]">
      <defs>
        <radialGradient id={id + 'bg'} cx="50%" cy="40%" r="65%"><stop offset="0" stopColor="#F0F9FF" /><stop offset="1" stopColor={bot === 'sport' ? '#D4F4EA' : bot === 'psy' ? '#F6DDF3' : '#D6F1FF'} /></radialGradient>
        <linearGradient id={id + 'h'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCF2FF" /></linearGradient>
        <linearGradient id={id + 'v'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2B7FB8" /><stop offset=".55" stopColor="#16415E" /><stop offset="1" stopColor="#0F2C3F" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="50" fill={`url(#${id}bg)`} />
      {/* дене */}
      <path d="M30 100 C 30 82, 40 76, 50 76 C 60 76, 70 82, 70 100 Z" fill={`url(#${id}h)`} />
      {bot === 'sport' && <path d="M32 100 C 33 86, 40 80, 46 79 L 46 100 Z M68 100 C 67 86, 60 80, 54 79 L 54 100 Z" fill="#7FE8C8" />}
      {bot === 'psy' && <path d="M34 80 C 42 86, 58 86, 66 80 C 64 77, 36 77, 34 80 Z" fill="#B8D2F0" />}
      <path d="M45 90 C 45 86, 50 85, 50 88 C 50 85, 55 86, 55 90 C 55 93, 50 96, 50 96 C 50 96, 45 93, 45 90 Z" fill="#62F0C8" />
      {/* құлақтар */}
      {[20, 80].map(x => <g key={x}><ellipse cx={x} cy="50" rx="7" ry="10" fill="#E8F6FF" /><ellipse cx={x} cy="50" rx="4" ry="6.5" fill="#9BD8FF" /></g>)}
      {/* бас + визор */}
      <rect x="21" y="24" width="58" height="50" rx="24" fill={`url(#${id}h)`} />
      <rect x="27" y="34" width="46" height="28" rx="14" fill={`url(#${id}v)`} />
      <path d="M32 39 Q 38 35 46 36" stroke="#fff" strokeOpacity=".35" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {/* көздер ^^ және күлкі */}
      {[40, 60].map(x => <path key={x} d={`M${x - 5} 50 Q ${x} 43 ${x + 5} 50`} stroke="#6AF6FF" strokeWidth="3.2" fill="none" strokeLinecap="round" />)}
      <path d="M45 54 Q 50 58 55 54" stroke="#6AF6FF" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {bot === 'study' && <g>
        <circle cx="40" cy="48" r="7.5" fill="none" stroke="#254C60" strokeWidth="2" /><circle cx="60" cy="48" r="7.5" fill="none" stroke="#254C60" strokeWidth="2" />
        <path d="M30 22 L 50 13 L 70 22 L 50 30 Z" fill="#2A576E" /><rect x="40" y="22" width="20" height="7" rx="2" fill="#2A576E" />
        <path d="M66 21 L 68 32" stroke="#F5B83A" strokeWidth="1.8" /><circle cx="68" cy="34" r="2.4" fill="#F5B83A" />
      </g>}
      {bot === 'sport' && <rect x="22" y="27" width="56" height="7" rx="3.5" fill="#FF8F8F" />}
      {bot !== 'study' && <g>
        <path d="M50 24 C 50 18, 52 14, 58 12" stroke="#68BDF2" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        {bot === 'psy'
          ? <path d="M58 13 C 58 9, 63 8, 63 12 C 63 8, 68 9, 68 13 C 68 17, 63 20, 63 20 C 63 20, 58 17, 58 13 Z" fill="#FF7FC8" />
          : <circle cx="61" cy="11" r="4.5" fill="#FF8FD2" />}
      </g>}
    </svg>
  )
}

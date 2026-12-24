import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight, BookOpen, Code2, Heart, Sparkles, Star } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

const duration = 4800
const encouragements = [
  'Өзіңізге сеніңіз. Әр кішкентай қадамыңыз үлкен жетістікке бастайды.',
  'Бәрін бірден білу міндетті емес. Бүгін бір жаңалық ашсаңыз — сол да жетістік.',
  'Қателесуден қорықпаңыз. Әр талпыныс сізді мықтырақ етеді.',
  'Сіздің қолыңыздан келеді. Алғашқы қадамды бірге жасайық!',
  'Бүгінгі еңбегіңіз — ертеңгі мүмкіндігіңіз. Арманыңызға жақындай беріңіз.',
]

export default function WelcomeScreen({ onContinue }: { onContinue: () => void }) {
  const name = useAppStore(s => s.student.fullName.trim().split(/\s+/)[0] || 'досым')
  const reduceMotion = useReducedMotion()
  const message = encouragements[new Date().getDate() % encouragements.length]
  useEffect(() => {
    const timer = window.setTimeout(onContinue, duration)
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onContinue() }
    window.addEventListener('keydown', escape)
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', escape) }
  }, [onContinue])
  const appear = (delay: number) => ({
    initial: { opacity: 0, y: reduceMotion ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduceMotion ? 0 : .7, delay: reduceMotion ? 0 : delay },
  })
  return <motion.div className="welcome-screen" role="main" aria-labelledby="welcome-title" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: reduceMotion ? 1 : 1.025 }} transition={{ duration: reduceMotion ? 0 : .45 }}>
    <div className="welcome-scenery" aria-hidden="true"><div className="welcome-aura aura-left"/><div className="welcome-aura aura-right"/>
      <div className="welcome-grid"/>
      <div className="welcome-stars">{[0,1,2,3,4,5].map(i => <span key={i} className={`welcome-star star-${i}`}><Star/></span>)}</div>
    </div>
    <div className="welcome-content">
      <motion.div className="welcome-brand" {...appear(0)}><img src="quest-logo.svg" alt=""/><b>informatika<span>.</span></b><span className="welcome-brand-tag">QUEST</span></motion.div>
      <motion.div className="welcome-art" {...appear(.08)} aria-hidden="true">
        <div className="welcome-orbit orbit-a"/><div className="welcome-orbit orbit-b"/>
        <motion.div className="welcome-orb" animate={reduceMotion ? {} : { y: [0,-7,0], rotate: [-3,3,-3] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}><BookOpen strokeWidth={1.4}/><Sparkles className="orb-spark"/></motion.div>
        <span className="welcome-art-chip chip-code"><Code2 size={21}/></span><span className="welcome-art-chip chip-heart"><Heart size={18}/></span>
      </motion.div>
      <motion.div className="welcome-kicker" {...appear(.18)}><span/>Сізді көргенімізге қуаныштымыз!</motion.div>
      <motion.h1 id="welcome-title" {...appear(.28)}>Қош келдіңіз,<br/><span>{name}!</span></motion.h1>
      <motion.p className="welcome-subtitle" {...appear(.42)}>Жаңа күн. Жаңа мүмкіндік.<br className="welcome-mobile-break"/> Жаңа жетістікке бірге қадам басайық.</motion.p>
      <motion.div className="welcome-encouragement" {...appear(.56)}><span className="welcome-quote-mark" aria-hidden="true">“</span><p>{message}</p><Heart size={16} aria-hidden="true"/></motion.div>
      <motion.div className="welcome-start" {...appear(.65)}><button className="primary" autoFocus onClick={onContinue}>Оқуға кірісу <ArrowUpRight size={19}/></button><span>Өз қарқыныңызбен. Өз мақсатыңызға.</span></motion.div>
      <div className="welcome-progress" aria-hidden="true"><span style={{ animationDuration: `${duration}ms` }}/></div>
    </div>
    <div className="welcome-bottom-note"><Sparkles size={13}/> Білімге құштарлығыңыз — ең әдемі бастама.</div>
  </motion.div>
}

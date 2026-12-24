// Платформа карточкасы (9-кезең): логотип, сипаттама, сыныптар, тіркелу шарты, «Ашу» және «Қалай істейді?» (3 қадам).
// Сабақтағы «Қайда орындаймыз?» блогында да, «Платформалар» бетінде де қолданылады.
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, PlayCircle, ShieldAlert } from 'lucide-react'
import { PLATFORM_INFO, SIGNUP } from '../data/platforms'
import { uiSound } from '../lib/fx'
import { Button, BottomSheet } from '../lesson/ui'

// slim (Платформалар беті): логотип, атау, сынып чипі, «Ашу», «Қалай?», видео нұсқаулық (бар болса)
export default function PlatformCard({ id, href, compact = false, slim = false, fallbackName }) {
  const p = PLATFORM_INFO[id] || { name: fallbackName || id, url: href || '#', about: '', steps: [] }
  const url = href || p.url
  const ext = /^https?:/.test(url)
  const [how, setHow] = useState(false)
  const [bad, setBad] = useState(false)
  return (
    <div className={'pfc' + (compact ? ' compact' : '') + (slim ? ' slim' : '')}>
      <style>{CSS}</style>
      <div className="pfc-top">
        <span className={'pfc-logo' + (p.icon ? ' own' : '')}>{p.icon ? <span aria-hidden="true">{p.icon}</span> : <img src={bad || !p.logo ? '/logo-mark.png' : p.logo} alt={p.name + ' логотипі'} loading="lazy" onError={() => setBad(true)} />}</span>
        <div className="pfc-tt"><b>{p.name}</b>
          <span className="pfc-tags">{p.grades && <i>{p.grades[0]}–{p.grades[1]}-сынып</i>}{!slim && <i className={p.signup === 'no' ? 'ok' : ''}>{p.own ? 'Ayala ішінде · тіркелусіз' : SIGNUP[p.signup] || 'Сыртқы сайт'}</i>}{slim && !p.own && p.signup !== 'no' && <i className="warn">тіркелу керек</i>}</span>
        </div>
      </div>
      {p.about && !slim && <p className="pfc-about">{p.about}</p>}
      {p.age13 && !p.own && p.signup !== 'no' && !slim && <p className="pfc-warn"><ShieldAlert size={15} />13 жасқа толмасаң, ата-анаңмен немесе мұғаліммен бірге тіркел.</p>}
      <div className="pfc-act">
        <Button size="sm" className="pfc-open" href={url} external={ext} iconRight={ext ? <ExternalLink size={14} /> : null} onClick={() => uiSound('open')}>Ашу</Button>
        {p.steps?.length > 0 && <Button size="sm" variant={how ? 'soft' : 'secondary'} className="pfc-how" icon={<PlayCircle size={16} />} onClick={() => { uiSound('tap'); setHow(v => !v) }} aria-expanded={how}>{slim ? 'Қалай?' : 'Қалай істейді?'}</Button>}
        {p.video && <Button size="sm" variant="ghost" href={p.video} icon={<PlayCircle size={16} />}>Видео</Button>}
      </div>
      {(compact || slim) && p.steps?.length > 0 && <BottomSheet open={how} onClose={() => setHow(false)} title={`${p.name}: қалай істейді?`}>
        <ol className="pfc-steps">{p.steps.map((s, i) => <li key={i}><em>{i + 1}</em><span>{s}</span></li>)}</ol>
        <div className="pfc-act pfc-sheet-a"><Button href={url} external={ext} iconRight={ext ? <ExternalLink size={14} /> : null} onClick={() => uiSound('open')}>Платформаны ашу</Button></div>
      </BottomSheet>}
      <AnimatePresence>{!compact && !slim && how && (
        <motion.ol className="pfc-steps" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
          {p.steps.map((s, i) => <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.25 }}><em>{i + 1}</em><span>{s}</span></motion.li>)}
        </motion.ol>)}
      </AnimatePresence>
    </div>
  )
}

const CSS = `
.pfc { display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 20px; background: #fff; border: 1px solid #E3ECF7; box-shadow: 0 12px 30px -24px rgba(30,70,120,.5); }
.pfc-top { display: flex; align-items: center; gap: 12px; }
.pfc-logo { flex: none; width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; background: #F3F7FC; border: 1px solid #E6EEF8; }
.pfc-logo.own { background: linear-gradient(135deg, #E6F1FF, #E5FAF3); font-size: 28px; }
.pfc-logo img { width: 34px; height: 34px; object-fit: contain; }
.pfc-tt { display: flex; flex-direction: column; gap: 4px; min-width: 0; } .pfc-tt b { font-size: 16.5px; color: #17324D; }
.pfc-tags { display: flex; flex-wrap: wrap; gap: 5px; } .pfc-tags i { font-style: normal; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: #EEF4FB; color: #3C6A9E; }
.pfc-tags i.ok { background: #E7F7EF; color: #1E7A4C; } .pfc-tags i.warn { background: #FFF4E0; color: #8A5300; }
.pfc.slim { padding: 12px; gap: 10px; } .pfc.slim .pfc-logo { width: 44px; height: 44px; } .pfc.slim .pfc-tt b { font-size: 15.5px; }
.pfc-about { margin: 0; font-size: 14.5px; color: #33475C; line-height: 1.45; }
.pfc-warn { margin: 0; display: flex; gap: 6px; align-items: flex-start; font-size: 13px; color: #7A5200; background: #FFF6E5; border-radius: 12px; padding: 8px 10px; }
.pfc-warn svg { flex: none; margin-top: 1px; }
.pfc-act { display: flex; flex-wrap: wrap; gap: 8px; }
.pfc-steps { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; overflow: hidden; }
.pfc-steps li { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border-radius: 12px; background: #F7FAFE; font-size: 14px; color: #24364A; }
.pfc-steps em { flex: none; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-weight: 800; font-size: 12.5px; color: #fff; background: #36C6A8; }
.pfc.compact { box-shadow: none; background: #F7FAFE; }
.pfc-act .ui-btn { min-height: 44px; } .pfc-sheet-a { margin-top: 14px; }
`

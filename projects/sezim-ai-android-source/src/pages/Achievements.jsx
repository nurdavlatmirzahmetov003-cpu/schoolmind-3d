// 42–45-блоктар: Жетістіктер (08-achievements-01), Мақтау қағазы (02), Бонус картасы (03), Демо түбіртек (04)
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, ChevronLeft, Download, Printer, Gamepad2, GraduationCap, Sparkles, Heart, ArrowLeft, Check, Lock, CheckCircle2 } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { ACHIEVEMENTS } from '../data/catalog'
import { levelFromXp, xpForLevel } from '../lib/emotions'
import { canvasToPdf, downloadBlob } from '../lib/pdf'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop, fireworks } from '../lib/fx'
import { LogoMark } from '../components/ui'
import { when } from './TogetherPet'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Flame, Coin, Gift } from '../three/library/Props'
import { Medal, LevelGem, CertIcon, GoldCard, CoinStack, Crown } from '../three/library/Ach3D'
import { starGeom, toy as toyM, glowTex as glowT } from '../three/library/materials'
import * as THREE from 'three'

const FIRST = ['first_step', 'calm_1', 'empathy_3', 'streak_3']
const LABEL = { first_step: 'Алғашқы қадам', calm_1: 'Зейін', empathy_3: 'Эмпатия', streak_3: 'Тұрақтылық' }
const LOOK = { first_step: ['scallop', 'gold', '👣'], calm_1: ['hex', 'teal', '🪷'], empathy_3: ['round', 'pink', '🫶'], streak_3: ['hex', 'gold', '⛰️'] }
const SHAPES = [['scallop', 'gold'], ['hex', 'teal'], ['round', 'pink'], ['hex', 'violet']]
const StarIcon = ({ className }) => <svg viewBox="0 0 24 24" className={className}><path d="m12 2.6 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8Z" fill="#FFD45E" stroke="#F0A928" strokeWidth="1" /></svg>

export default function Achievements({ sub }) {
  if (sub === 'cert') return <CertPage />
  if (sub === 'bonus') return <BonusPage />
  if (sub === 'receipt') return <ReceiptPage />
  return <Badges />
}
const coinsOf = (s) => (s.profile.demo ? s.tx.filter(t => t.amount > 0).slice(0, 12).reduce((a, t) => a + t.amount, 0) || 320 : s.coins)

// ================= 42: Медальдар =================
function Badges() {
  const { s } = useApp()
  const lvl = levelFromXp(s.xp), lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1)
  const order = useMemo(() => [...FIRST.map(id => ACHIEVEMENTS.find(a => a.id === id)), ...ACHIEVEMENTS.filter(a => !FIRST.includes(a.id))].filter(Boolean), [])
  const [all, setAll] = useState(false)
  const got = Object.keys(s.achievements).length
  return (
    <div className="ac">
      <style>{CSS}</style>
      <motion.h1 className="ac-h1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>Жетістіктер</motion.h1>
      <motion.section className="ac-hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <span className="ac-cloud" style={{ left: '-4%', bottom: '-20%', width: '30%', height: '60%' }} />
        <div className="ac-lv">
          <Slot className="ac-gem" camera={{ position: [0, 0, 3.0], fov: 30 }} target={[0, 0, 0]} label={`${lvl}-деңгей`}><LevelGem scale={1.05} /></Slot>
          <div><b>{lvl}-деңгей</b><div className="ac-xp"><div><motion.i initial={{ width: 0 }} animate={{ width: `${Math.round((s.xp - lo) / (hi - lo) * 100)}%` }} transition={{ duration: 0.9 }} /></div><span>{s.xp - lo} / {hi - lo} XP</span></div></div>
        </div>
        <i className="ac-hr" />
        <div className="ac-stats">
          <span><Slot className="ac-fl" camera={{ position: [0, 0.3, 3.0], fov: 30 }} target={[0, 0.3, 0]} label="Қатарынан күндер"><Flame scale={0.85} /></Slot><b>{s.streak || 0} күн</b></span>
          <i />
          <span><Slot className="ac-fl" camera={{ position: [0, 0, 2.6], fov: 30 }} target={[0, 0, 0]} label="Тиын"><Coin scale={0.95} /></Slot><b>{coinsOf(s)}</b></span>
        </div>
      </motion.section>
      <Slot className="ac-bot" camera={{ position: [0, 1.45, 4.6], fov: 30 }} target={[0, 1.45, 0]} label="Робот жұлдыз көтеріп тұр">
        <group rotation-y={0.25}><Robot pose="wave" face="joy" shadow={false} hold={{ R: <group position={[0, 0.12, 0.15]}><StarHold /></group> }} onPoke={() => speak(`Сенде ${got} марапат бар. Жарайсың!`)} /></group>
      </Slot>
      <div className="ac-links">
        <a href="#/achievements/cert" onClick={() => uiSound('tap')}><Slot className="ac-li" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, 0, 0]} label="Мақтау қағазы"><CertIcon scale={1.05} /></Slot><b>Мақтау қағазы</b><ChevronRight strokeWidth={2.4} /></a>
        <a href="#/achievements/bonus" onClick={() => uiSound('tap')}><Slot className="ac-li" camera={{ position: [0, 0.2, 3.2], fov: 30 }} target={[0, 0.05, 0]} label="Бонус картасы"><Gift scale={0.85} /></Slot><b>Бонус картасы</b><ChevronRight strokeWidth={2.4} /></a>
      </div>
      <section className="ac-medals">
        <div className="ac-mh"><h2>Медальдар жиынағы</h2><span>{got} / {ACHIEVEMENTS.length}</span>{order.length > 4 && <button onClick={() => setAll(a => !a)}>{all ? 'Жасыру' : 'Барлығы'}<ChevronRight strokeWidth={2.4} className={all ? 'up' : ''} /></button>}</div>
        <div className="ac-grid">
          {(all ? order : order.slice(0, 4)).map((a, i) => {
            const own = !!s.achievements[a.id], [shape, tone, emo] = LOOK[a.id] || [...SHAPES[i % 4], a.icon]
            return (
              <motion.div key={a.id} className={`ac-m ${own ? '' : 'lock'}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * (i % 8) }} title={a.desc}>
                <span className={`ac-badge ${own ? 'ok' : ''}`}>{own ? <Check strokeWidth={3} /> : <Lock strokeWidth={2.4} />}</span>
                <Slot className="ac-mg" camera={{ position: [0, -0.1, 3.3], fov: 30 }} target={[0, -0.12, 0]} label={a.title}><Medal shape={shape} tone={tone} emoji={emo} locked={!own} /></Slot>
                <b>{LABEL[a.id] || a.title}</b>
              </motion.div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
// Қолдағы жұлдыз
function StarHold() {
  return (
    <group rotation-z={0.25}>
      <mesh geometry={starGeom(0.2, 0.1)} scale={0.42} material={toyM('#FFD45E', { emissive: '#FFB020', emissiveIntensity: 0.45, roughness: 0.2 })} />
      <sprite scale={0.55}><spriteMaterial map={glowT()} color="#FFE08A" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

// ================= 43: Мақтау қағазы =================
export function drawCertificate(name, text, title = 'Мақтау қағазы') {
  const c = document.createElement('canvas'); c.width = 1754; c.height = 1240; const g = c.getContext('2d'), W = c.width, H = c.height
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#F1FAFF'); bg.addColorStop(1, '#E9F0FF'); g.fillStyle = bg; g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(130, 193, 230,.35)'; g.lineWidth = 2
  for (let i = 0; i < 60; i++) { g.beginPath(); for (let x = 0; x <= W; x += 20) { const y = H * 0.72 + Math.sin(x / 140 + i * 0.3) * 40 + i * 6; x ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke() }
  g.strokeStyle = '#A6D7F5'; g.lineWidth = 18; g.strokeRect(50, 50, W - 100, H - 100); g.strokeStyle = '#CCECFF'; g.lineWidth = 6; g.strokeRect(90, 90, W - 180, H - 180)
  g.fillStyle = '#2F95CF'; g.textAlign = 'center'
  g.font = '800 60px "Noto Sans", system-ui, sans-serif'; g.fillText('Ayala AI', W / 2, 220)
  g.fillStyle = '#1F6F9E'; g.font = 'bold 130px Georgia, serif'; g.fillText(title, W / 2, 400)
  g.fillStyle = '#B6E3FF'; g.beginPath(); g.roundRect(W / 2 - 300, 450, 600, 70, 30); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, 485, 46, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#66BBF0'; g.font = '60px serif'; g.fillText('★', W / 2, 507)
  g.fillStyle = '#1D5A7B'; g.font = 'bold 150px Georgia, serif'; g.fillText(name, W / 2, 700)
  g.strokeStyle = '#7CBCE0'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 380, 750); g.lineTo(W / 2 + 380, 750); g.stroke()
  g.fillStyle = '#12242E'; g.font = '56px "Noto Sans", system-ui, sans-serif'; g.fillText(text, W / 2, 840)
  const mg = g.createRadialGradient(W / 2 - 30, 980, 10, W / 2, 1000, 120); mg.addColorStop(0, '#FFFFFF'); mg.addColorStop(1, '#B8BCCB'); g.fillStyle = mg; g.beginPath(); g.arc(W / 2, 1000, 110, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#7CBCE0'; g.font = '110px serif'; g.fillText('♥', W / 2, 1040)
  g.fillStyle = '#53656F'; g.font = '34px "Noto Sans", system-ui, sans-serif'; g.fillText(new Date().toLocaleDateString('kk-KZ'), W - 300, H - 140)
  return c
}
function CertPage() {
  const { s } = useApp()
  const certs = s.certificates || []
  const [i, setI] = useState(0)
  const c = certs[i], a = ACHIEVEMENTS.find(x => x.id === c?.ach)
  const CERT_TEXT = { empathy_3: 'Эмпатия квестін аяқтады', escape: 'EQ құпия бөлмесін аяқтады', detective: 'Эмоция детективін аяқтады', learn_1: 'Информатика тақырыбын меңгерді', botbuilder: 'Өз эмоция ботын құрастырды', level_10: '10-деңгейге жетті', team: 'Командалық миссияны аяқтады', roleplay: 'Рөлдік ойынды аяқтады' }
  const text = c?.ach === 'inf_grade' && c.grade ? `«Информатика және ЖИ» ${c.grade}-сынып модулін аяқтады` : ((a && CERT_TEXT[a.id]) || a?.desc || 'Эмпатия квестін аяқтады')
  const name = s.profile.name || 'Оқушы'
  useEffect(() => { chime('win') }, [])
  const pdf = () => { uiSound('tap'); downloadBlob(canvasToPdf(drawCertificate(name, text)), `sezim-maktau-${name}.pdf`); speak('Мақтау қағазы жүктелді!') }
  const print = () => { uiSound('tap'); const url = drawCertificate(name, text).toDataURL('image/png'); const w = window.open('', '_blank'); if (!w) return; w.document.write(`<title>Мақтау қағазы</title><style>@page{size:A4 landscape;margin:0}body{margin:0}img{width:100%}</style><img src="${url}" onload="setTimeout(()=>{print()},200)">`); w.document.close() }
  return (
    <div className="ac">
      <style>{CSS}</style>
      <div className="ct-head"><a href="#/achievements" className="ct-back" aria-label="Жетістіктерге қайту" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} /></a><h1>Мақтау қағазы</h1></div>
      <div className="ct-grid">
        <motion.section className="ct-wrap" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
          <div className="ct-paper">
            <svg className="ct-guil" viewBox="0 0 880 620" preserveAspectRatio="none" aria-hidden>{Array.from({ length: 34 }, (_, k) => <path key={k} d={`M0 ${430 + k * 6} C 200 ${370 + k * 6}, 420 ${520 + k * 4}, 880 ${400 + k * 7}`} fill="none" stroke="#A6D7F5" strokeOpacity=".28" />)}{Array.from({ length: 20 }, (_, k) => <path key={'t' + k} d={`M0 ${40 + k * 5} C 220 ${100 + k * 3}, 560 ${-10 + k * 5}, 880 ${60 + k * 4}`} fill="none" stroke="#B9C9F5" strokeOpacity=".22" />)}</svg>
            {['tl', 'tr', 'bl', 'br'].map(p => <span key={p} className={`ct-star ${p}`}>✦</span>)}
            <div className="ct-logo"><LogoMark size={46} animated={false} /><b>Ayala AI</b></div>
            <div className="ct-title"><Laurel /><h2>Мақтау қағазы</h2><Laurel flip /></div>
            <div className="ct-ribbon"><span>★</span></div>
            <h3>{name}</h3>
            <div className="ct-line"><i />✦<i /></div>
            <p>{text}</p>
            {certs.length > 1 && <div className="ct-nav"><button onClick={() => setI(x => (x - 1 + certs.length) % certs.length)} aria-label="Алдыңғы"><ChevronLeft strokeWidth={2.4} /></button><span>{i + 1} / {certs.length}</span><button onClick={() => setI(x => (x + 1) % certs.length)} aria-label="Келесі"><ChevronRight strokeWidth={2.4} /></button></div>}
          </div>
          <Slot className="ct-medal" camera={{ position: [0, -0.1, 3.0], fov: 30 }} target={[0, -0.12, 0]} label="Күміс медаль"><Medal shape="scallop" tone="silver" emoji="💜" /></Slot>
          <Slot className="ct-bot" camera={{ position: [0, 1.35, 5.0], fov: 30 }} target={[0, 1.3, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.35}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
        </motion.section>
        <aside className="ct-side">
          <motion.button className="pri" onClick={pdf} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Download strokeWidth={2.2} />PDF жүктеу</motion.button>
          <motion.button className="sec" onClick={print} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}><Printer strokeWidth={2} />Басып шығару</motion.button>
          <i />
          {s.profile.demo && <span className="ct-demo">ДЕМО</span>}
          <Slot className="ct-bot2" camera={{ position: [0, 1.1, 4.6], fov: 30 }} target={[0, 0.95, 0]} label="Робот жұлдыз құшақтап отыр"><group rotation-y={-0.25}><Robot pose="heartHands" face="joy" shadow={false} hold={{ R: <StarHold />, L: null }} /></group></Slot>
        </aside>
      </div>
    </div>
  )
}
function Laurel({ flip }) {
  return <svg viewBox="0 0 60 110" className="ct-laurel" style={flip ? { transform: 'scaleX(-1)' } : null} aria-hidden><path d="M44 104 C 18 84, 12 50, 30 8" fill="none" stroke="#7CBCE0" strokeWidth="3" />{[16, 30, 44, 58, 72, 86].map((y, i) => <ellipse key={i} cx={i % 2 ? 22 + i : 34 + i * 0.6} cy={y} rx="9" ry="5" transform={`rotate(${i % 2 ? -40 : 30} ${i % 2 ? 22 + i : 34 + i * 0.6} ${y})`} fill="#98CFEE" />)}</svg>
}

// ================= 44: Бонус картасы =================
function BonusPage() {
  const { s, set } = useApp()
  const [busy, setBusy] = useState(false)
  const hist = s.tx.filter(t => t.amount > 0).slice(0, 4)
  const iconOf = (r = '') => /ойын|game|quest|escape|детектив/i.test(r) ? Gamepad2 : /сабақ|learn|python|тест|оқу/i.test(r) ? GraduationCap : Sparkles
  const request = () => {
    setBusy(true); uiSound('tap'); haptic(10)
    const req = { id: uid(), student: s.profile.name || 'Оқушы', coins: 100, tenge: 50, dest: 'Демо түбіртек', status: 'pending', date: new Date().toISOString() }
    set(x => ({ ...x, withdrawRequests: [req, ...(x.withdrawRequests || [])].slice(0, 20) }))
    speak('Өтінім ата-анаға жіберілді.')
    setTimeout(() => { set(x => ({ ...x, withdrawRequests: (x.withdrawRequests || []).map(r => r.id === req.id ? { ...r, status: s.profile.demo ? 'approved' : 'pending' } : r) })); location.hash = '/achievements/receipt' }, 900)
  }
  return (
    <div className="ac">
      <style>{CSS}</style>
      <div className="bn-head"><h1>Бонус картасы</h1><span className="bn-tag">ДЕМО · НАҚТЫ ТӨЛЕМ ЕМЕС</span></div>
      <div className="bn-grid">
        <motion.section className="bn-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
          <span className="ac-cloud" style={{ left: '0%', top: '8%', width: '30%', height: '18%' }} /><span className="ac-cloud" style={{ right: '0%', top: '30%', width: '24%', height: '16%' }} />
          <Slot className="bn-3d" camera={{ position: [0, 0.3, 7.6], fov: 32 }} target={[0, 0.1, 0]} label="Ayala AI Gold бонус картасы мен робот">
            <GoldCard position={[-0.55, 0.45, -0.4]} scale={1.05} />
            <group position={[1.35, -1.75, 0.8]} rotation-y={-0.35} scale={0.95}><Robot pose="sitWave" face="joy" shadow={false} /></group>
          </Slot>
        </motion.section>
        <aside className="bn-side">
          <div className="bn-bal"><Slot className="bn-coins" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, -0.05, 0]} label="Монеталар"><CoinStack /></Slot><i /><b>{coinsOf(s)} <small>тиын</small></b></div>
          <div className="bn-hist">
            <h3>Тарих</h3>
            {hist.map(t => { const I = iconOf(t.reason); return (
              <div key={t.id} className="bn-row"><span className="bn-ic"><I strokeWidth={1.9} /></span><div><b>{t.reason?.split(':')[0] || 'Бонус'}</b><small>+{t.amount} тиын</small></div><time>{when(t.date)}</time></div>
            ) })}
            {!hist.length && <p className="bn-empty">Әзірге тиын жоқ — ойын ойнап, сабақ оқып жина!</p>}
          </div>
        </aside>
      </div>
      <motion.button className="bn-go" onClick={request} disabled={busy} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>{busy ? 'Ата-анаға жіберілуде…' : 'Демо өтінім'}<ChevronRight strokeWidth={2.4} /></motion.button>
    </div>
  )
}

// ================= 45: Демо түбіртек =================
function ReceiptPage() {
  const { s } = useApp()
  const r = (s.withdrawRequests || [])[0] || { coins: 100, status: 'approved', date: new Date().toISOString(), id: 'demo' }
  const ok = r.status === 'approved'
  useEffect(() => { if (ok) { fireworks(); chime('win') } }, [ok])
  const hist = s.tx.filter(t => t.amount > 0).slice(0, 2)
  const dl = () => {
    const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const g = c.getContext('2d')
    g.fillStyle = '#F3FAFF'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(120, 160, 1000, 1300, 50); g.fill()
    g.fillStyle = '#55B6F0'; g.beginPath(); g.roundRect(260, 230, 720, 100, 50); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 44px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('ДЕМО · НАҚТЫ ТӨЛЕМ ЕМЕС', 620, 296)
    g.fillStyle = '#12242E'; g.font = 'bold 90px "Noto Sans", system-ui, sans-serif'; g.fillText('Демо түбіртек', 620, 470)
    g.fillStyle = '#F3B83A'; g.beginPath(); g.arc(620, 680, 140, 0, Math.PI * 2); g.fill(); g.fillStyle = '#FFE8A0'; g.font = '160px serif'; g.fillText('★', 620, 735)
    g.fillStyle = '#12242E'; g.font = 'bold 120px "Noto Sans", system-ui, sans-serif'; g.fillText(`${r.coins} тиын`, 620, 1000)
    g.fillStyle = ok ? '#1E9B6B' : '#B7791F'; g.font = 'bold 60px "Noto Sans", system-ui, sans-serif'; g.fillText(ok ? '✓ Ата-ана мақұлдады' : 'Ата-ана мақұлдауын күтуде', 620, 1150)
    g.fillStyle = '#53656F'; g.font = '40px "Noto Sans", system-ui, sans-serif'; g.fillText(`${s.profile.name || 'Оқушы'} · ${new Date(r.date).toLocaleString('kk-KZ')}`, 620, 1300); g.fillText(`№ ${String(r.id).slice(0, 8).toUpperCase()}`, 620, 1360)
    downloadBlob(canvasToPdf(c, { landscape: false }), 'sezim-demo-tubirtek.pdf'); uiSound('tap')
  }
  return (
    <div className="ac">
      <style>{CSS}</style>
      <section className="rc-ban">
        <span className="rc-wal"><svg viewBox="0 0 48 48" aria-hidden><rect x="7" y="13" width="34" height="26" rx="7" fill="none" stroke="currentColor" strokeWidth="3.2" /><path d="M9 15 33 8a3 3 0 0 1 3.8 2.9V13" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" /><rect x="29" y="22" width="12" height="8" rx="4" fill="none" stroke="currentColor" strokeWidth="3" /></svg></span>
        <div><h1>Бонус әмияны</h1><p>Бонустарыңды жина, мақұлданған сатып алуларға қолдан.</p></div>
      </section>
      <Slot className="rc-bot" camera={{ position: [0, 1.6, 4.6], fov: 30 }} target={[0, 1.55, 0]} label="Робот қол бұлғап тұр"><group rotation-y={-0.25}><Robot pose="wave" face="joy" shadow={false} /></group></Slot>
      <div className="rc-grid">
        <section className="rc-main">
          <Slot className="rc-hug" camera={{ position: [0, 1.15, 5.2], fov: 30 }} target={[0, 1.0, 0]} label="Робот жүрек жасап отыр"><group rotation-y={0.35}><Robot pose="heartHands" face="joy" shadow={false} /></group></Slot>
          <motion.div className="rc-ticket" initial={{ opacity: 0, y: 20, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
            <span className="rc-tag">ДЕМО · НАҚТЫ ТӨЛЕМ ЕМЕС</span>
            <h2>Демо түбіртек</h2>
            <Slot className="rc-coin" camera={{ position: [0, 0, 3.4], fov: 30 }} target={[0, -0.05, 0]} label="Монета"><CoinStack /></Slot>
            <b className="rc-amt">{r.coins} тиын</b>
            <span className={`rc-ok ${ok ? '' : 'wait'}`}>{ok ? <CheckCircle2 fill="#22C55E" color="#fff" strokeWidth={2.4} /> : '⏳'}{ok ? 'Ата-ана мақұлдады' : 'Ата-ана мақұлдауын күтуде'}</span>
          </motion.div>
          <div className="rc-btns">
            <motion.button className="pri" onClick={dl} whileTap={{ scale: 0.98 }}><Download strokeWidth={2.2} />Түбіртекті жүктеу</motion.button>
            <a href="#/achievements/bonus" className="sec" onClick={() => uiSound('tap')}><ArrowLeft strokeWidth={2.2} />Бонус картасына қайту</a>
          </div>
        </section>
        <aside className="rc-side">
          <div className="rc-moves">
            <h3>Соңғы қозғалыстар</h3>
            <div className="rc-mv hl"><span className="rc-c" /><div><b>Демо түбіртек</b><small>{ok ? <><CheckCircle2 fill="#22C55E" color="#fff" strokeWidth={2.4} />Ата-ана мақұлдады</> : 'Күтуде'}</small></div><em>{r.coins} тиын</em></div>
            {hist.map(t => <div key={t.id} className="rc-mv"><span className="rc-c" /><div><b>{t.reason?.split(':')[0]}</b></div><em>{t.amount} тиын</em></div>)}
          </div>
          <a href="#/achievements/bonus" className="rc-gold" onClick={() => uiSound('tap')}>
            <span className="rc-gi">👑</span><b>Бонус картасы</b><span className="rc-gm">Gold мүшелік</span>
            <Slot className="rc-crown" camera={{ position: [0, 0, 3.2], fov: 30 }} target={[0, 0, 0]} label="Тәж"><group rotation={[0.1, -0.4, 0.1]}><Crown /></group></Slot>
          </a>
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.ac { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); position: relative; }
.ac-h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(56 * var(--u)); letter-spacing: -0.03em; color: #12242E; margin: calc(-22 * var(--u)) 0 0 calc(14 * var(--u)); }
.ac-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); pointer-events: none; }
.ac-hero { position: relative; display: flex; align-items: center; height: calc(236 * var(--u)); margin-top: calc(24 * var(--u)); padding-left: calc(626 * var(--u)); border-radius: calc(40 * var(--u)); overflow: hidden; background: linear-gradient(100deg, rgba(205,226,255,.85), rgba(232, 249, 255,.78) 45%, rgba(255,255,255,.8)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.38), inset 0 1px 0 #fff; flex-direction: column; justify-content: center; align-items: flex-start; }
.ac-hero::before { content: ''; position: absolute; left: calc(626 * var(--u)); top: calc(56 * var(--u)); bottom: calc(46 * var(--u)); width: 2px; background: #CCE0EC; }
.ac-lv { display: flex; align-items: center; gap: calc(20 * var(--u)); padding-left: calc(46 * var(--u)); } .ac-gem { width: calc(110 * var(--u)); height: calc(100 * var(--u)); }
.ac-lv b { font-family: var(--ff-display); font-size: calc(36 * var(--u)); font-weight: 800; color: #12242E; } .ac-xp { display: flex; align-items: center; gap: calc(24 * var(--u)); margin-top: calc(10 * var(--u)); }
.ac-xp > div { width: calc(244 * var(--u)); height: calc(20 * var(--u)); border-radius: 999px; background: #E0F1FB; overflow: hidden; } .ac-xp i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #5CBFFF, #3BA8EB); } .ac-xp span { font-size: calc(19 * var(--u)); color: #2E6D8E; }
.ac-hr { display: block; width: calc(520 * var(--u)); height: 1.5px; background: #D6E6F0; margin: calc(16 * var(--u)) 0 calc(12 * var(--u)) calc(46 * var(--u)); }
.ac-stats { display: flex; align-items: center; gap: calc(40 * var(--u)); padding-left: calc(46 * var(--u)); } .ac-stats > span { display: flex; align-items: center; gap: calc(10 * var(--u)); } .ac-stats > i { width: 2px; height: calc(44 * var(--u)); background: #CCE0EC; margin: 0 calc(30 * var(--u)); }
.ac-stats b { font-family: var(--ff-display); font-size: calc(32 * var(--u)); font-weight: 700; color: #12242E; } .ac-fl { width: calc(60 * var(--u)); height: calc(60 * var(--u)); }
.ac-bot { position: absolute; left: calc(160 * var(--u)); top: calc(26 * var(--u)); width: calc(420 * var(--u)); height: calc(306 * var(--u)); }
.ac-links { display: grid; grid-template-columns: 596fr 628fr; gap: calc(32 * var(--u)); margin-top: calc(30 * var(--u)); }
.ac-links a { position: relative; display: flex; align-items: center; height: calc(96 * var(--u)); padding: 0 calc(42 * var(--u)) 0 calc(170 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.85), rgba(243, 250, 255,.72)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(16 * var(--u)) calc(36 * var(--u)) calc(-24 * var(--u)) rgba(60, 146, 190,.38); }
.ac-links b { flex: 1; font-size: calc(30 * var(--u)); font-weight: 600; color: #12242E; } .ac-links a > svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #3FA8E3; }
.ac-li { position: absolute; left: calc(30 * var(--u)); top: calc(-14 * var(--u)); width: calc(130 * var(--u)); height: calc(120 * var(--u)); }
.ac-medals { margin-top: calc(30 * var(--u)); padding: calc(18 * var(--u)) calc(26 * var(--u)) calc(26 * var(--u)); border-radius: calc(40 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(22 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.3); }
.ac-mh { display: flex; align-items: center; gap: calc(16 * var(--u)); padding-left: calc(8 * var(--u)); } .ac-mh h2 { font-family: var(--ff-display); font-size: calc(34 * var(--u)); font-weight: 800; color: #12242E; margin: 0; } .ac-mh span { font-size: calc(20 * var(--u)); color: #687D88; }
.ac-mh button { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; font-size: calc(19 * var(--u)); font-weight: 600; color: #2F95CF; } .ac-mh button svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); transition: transform .2s; } .ac-mh button svg.up { transform: rotate(-90deg); }
.ac-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(18 * var(--u)); margin-top: calc(18 * var(--u)); }
.ac-m { position: relative; height: calc(286 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.88), rgba(243, 250, 255,.7)); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: calc(22 * var(--u)); }
.ac-m b { position: relative; font-family: var(--ff-display); font-size: calc(26 * var(--u)); font-weight: 700; color: #12242E; text-align: center; padding: 0 8px; } .ac-m.lock b { color: #8A879E; }
.ac-mg { position: absolute; left: 0; right: 0; top: calc(6 * var(--u)); height: calc(220 * var(--u)); }
.ac-badge { position: absolute; right: calc(20 * var(--u)); top: calc(14 * var(--u)); z-index: 32; width: calc(38 * var(--u)); height: calc(38 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #A3B0B8; color: #fff; box-shadow: 0 0 0 3px #fff; } .ac-badge.ok { background: linear-gradient(180deg, #64C7FF, #3FA8E3); } .ac-badge svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
/* мақтау қағазы */
.ct-head { display: flex; align-items: center; gap: calc(28 * var(--u)); margin: calc(-22 * var(--u)) 0 0 calc(8 * var(--u)); } .ct-head h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(54 * var(--u)); color: #12242E; margin: 0; letter-spacing: -0.02em; }
.ct-back { width: calc(58 * var(--u)); height: calc(58 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; background: rgba(220, 242, 255,.92); color: #2F95CF; } .ct-back svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.ct-grid { display: grid; grid-template-columns: calc(942 * var(--u)) 1fr; gap: calc(16 * var(--u)); margin-top: calc(30 * var(--u)); }
.ct-wrap { position: relative; height: calc(722 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(36 * var(--u)) calc(24 * var(--u)) 0; background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); }
.ct-paper { position: relative; height: calc(636 * var(--u)); border-radius: calc(24 * var(--u)); overflow: hidden; background: linear-gradient(135deg, #F4FBFF, #EAF0FF); border: 3px solid #fff; box-shadow: 0 0 0 1.5px #BEE1F5, inset 0 0 0 calc(18 * var(--u)) rgba(255,255,255,.55), inset 0 0 0 calc(20 * var(--u)) #C4E4F7, 0 20px 50px -30px rgba(60, 146, 190,.5); text-align: center; }
.ct-guil { position: absolute; inset: 0; width: 100%; height: 100%; }
.ct-star { position: absolute; font-size: calc(36 * var(--u)); color: #7CBCE0; } .ct-star.tl { left: calc(40 * var(--u)); top: calc(34 * var(--u)); } .ct-star.tr { right: calc(40 * var(--u)); top: calc(34 * var(--u)); } .ct-star.bl { left: calc(40 * var(--u)); bottom: calc(34 * var(--u)); } .ct-star.br { right: calc(40 * var(--u)); bottom: calc(34 * var(--u)); }
.ct-logo { position: relative; display: inline-flex; align-items: center; gap: calc(12 * var(--u)); margin-top: calc(48 * var(--u)); } .ct-logo b { font-family: var(--ff-display); font-size: calc(26 * var(--u)); font-weight: 800; color: #12242E; }
.ct-title { position: relative; display: flex; align-items: center; justify-content: center; gap: calc(12 * var(--u)); margin-top: calc(6 * var(--u)); } .ct-title h2 { font-family: Georgia, 'Times New Roman', serif; font-size: calc(68 * var(--u)); font-weight: 700; color: #1F6F9E; margin: 0; }
.ct-laurel { width: calc(60 * var(--u)); height: calc(110 * var(--u)); }
.ct-ribbon { position: relative; width: calc(340 * var(--u)); height: calc(46 * var(--u)); margin: calc(4 * var(--u)) auto 0; border-radius: 12px; background: linear-gradient(180deg, #D0EDFF, #A6D7F5); } .ct-ribbon span { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: calc(74 * var(--u)); height: calc(74 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #E9F7FF; border: 3px solid #B6E3FF; font-size: calc(34 * var(--u)); color: #66BBF0; }
.ct-paper h3 { position: relative; font-family: Georgia, serif; font-size: calc(72 * var(--u)); font-weight: 700; color: #1D5A7B; margin: calc(22 * var(--u)) 0 0; }
.ct-line { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; color: #7CBCE0; } .ct-line i { width: calc(180 * var(--u)); height: 1.5px; background: #7CBCE0; }
.ct-paper p { position: relative; z-index: 2; font-size: calc(27 * var(--u)); color: #12242E; margin: calc(8 * var(--u)) 0 0; }
.ct-nav { position: absolute; left: calc(30 * var(--u)); bottom: calc(26 * var(--u)); display: flex; align-items: center; gap: 8px; font-size: 13px; color: #475B66; } .ct-nav button { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.8); } .ct-nav svg { width: 16px; height: 16px; }
.ct-medal { position: absolute; left: calc(360 * var(--u)); bottom: calc(-6 * var(--u)); width: calc(200 * var(--u)); height: calc(200 * var(--u)); }
.ct-bot { position: absolute; right: calc(36 * var(--u)); bottom: calc(40 * var(--u)); width: calc(250 * var(--u)); height: calc(300 * var(--u)); }
.ct-side { height: calc(722 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(50 * var(--u)) calc(26 * var(--u)) 0; background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; align-items: stretch; position: relative; }
.ct-side .pri, .ct-side .sec { height: calc(82 * var(--u)); border-radius: calc(24 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(18 * var(--u)); font-size: calc(26 * var(--u)); font-weight: 600; }
.ct-side .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 14px 28px -12px rgba(47, 157, 224,.7); } .ct-side .sec { margin-top: calc(28 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; color: #12242E; } .ct-side svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); } .ct-side .sec svg { color: #355566; }
.ct-side > i { height: 1.5px; background: #D6E6F0; margin: calc(42 * var(--u)) 0 calc(30 * var(--u)); }
.ct-demo { align-self: center; height: calc(34 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-weight: 600; font-size: calc(20 * var(--u)); }
.ct-bot2 { position: absolute; left: 0; right: 0; bottom: calc(20 * var(--u)); height: calc(320 * var(--u)); }
/* бонус */
.bn-head { display: flex; align-items: center; gap: calc(26 * var(--u)); margin: calc(-16 * var(--u)) 0 0 calc(24 * var(--u)); } .bn-head h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(54 * var(--u)); color: #12242E; margin: 0; letter-spacing: -0.02em; }
.bn-tag { height: calc(38 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(22 * var(--u)); font-weight: 500; }
.bn-grid { display: grid; grid-template-columns: calc(758 * var(--u)) 1fr; gap: calc(20 * var(--u)); margin-top: calc(36 * var(--u)); }
.bn-card { position: relative; height: calc(622 * var(--u)); border-radius: calc(36 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #D8E3FF, #DEF3FF 70%, #E6F5FF); border: 1.5px solid rgba(255,255,255,.95); }
.bn-3d { position: absolute; inset: 0; }
.bn-side { display: flex; flex-direction: column; gap: calc(26 * var(--u)); }
.bn-bal { display: flex; align-items: center; height: calc(204 * var(--u)); padding: 0 calc(30 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); }
.bn-coins { width: calc(150 * var(--u)); height: calc(150 * var(--u)); flex: none; } .bn-bal > i { width: 2px; height: calc(90 * var(--u)); background: #D6E6F0; margin: 0 calc(30 * var(--u)); }
.bn-bal b { font-family: var(--ff-display); font-size: calc(64 * var(--u)); font-weight: 800; color: #12242E; white-space: nowrap; } .bn-bal small { font-size: calc(44 * var(--u)); }
.bn-hist { flex: 1; border-radius: calc(36 * var(--u)); padding: calc(26 * var(--u)) calc(26 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); } .bn-hist h3 { font-family: var(--ff-display); font-size: calc(32 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 calc(14 * var(--u)); }
.bn-row { display: flex; align-items: center; gap: calc(22 * var(--u)); padding: calc(14 * var(--u)) 0; } .bn-row + .bn-row { border-top: 1.5px solid #DDEAF2; }
.bn-ic { width: calc(68 * var(--u)); height: calc(68 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; background: rgba(222, 243, 255,.9); color: #2F95CF; flex: none; } .bn-ic svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); }
.bn-row b { display: block; font-size: calc(23 * var(--u)); font-weight: 700; color: #12242E; max-width: calc(220 * var(--u)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .bn-row small { font-size: calc(20 * var(--u)); color: #355566; } .bn-row time { margin-left: auto; font-size: calc(18 * var(--u)); color: #53656F; white-space: nowrap; }
.bn-empty { font-size: 14px; color: #687D88; }
.bn-go { display: flex; align-items: center; justify-content: center; gap: calc(28 * var(--u)); width: calc(748 * var(--u)); height: calc(82 * var(--u)); margin: calc(36 * var(--u)) auto 0; border-radius: 999px; color: #fff; font-size: calc(38 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 16px 30px -12px rgba(47, 157, 224,.7); } .bn-go svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
/* түбіртек */
.rc-ban { position: relative; display: flex; align-items: center; gap: calc(24 * var(--u)); height: calc(160 * var(--u)); margin-top: calc(-8 * var(--u)); padding-left: calc(24 * var(--u)); border-radius: calc(36 * var(--u)); background: linear-gradient(100deg, rgba(255,255,255,.82), rgba(220,232,255,.75)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-32 * var(--u)) rgba(60, 146, 190,.35); }
.rc-wal { width: calc(92 * var(--u)); height: calc(92 * var(--u)); border-radius: calc(26 * var(--u)); display: grid; place-items: center; background: rgba(236, 248, 255,.9); color: #46B1F0; } .rc-wal svg { width: calc(58 * var(--u)); height: calc(58 * var(--u)); }
.rc-ban h1 { font-family: var(--ff-display); font-weight: 800; font-size: calc(44 * var(--u)); color: #12242E; margin: 0; } .rc-ban p { font-size: calc(19 * var(--u)); color: #273B46; margin: calc(6 * var(--u)) 0 0; }
.rc-bot { position: absolute; left: calc(700 * var(--u)); top: calc(-60 * var(--u)); width: calc(280 * var(--u)); height: calc(212 * var(--u)); }
.rc-grid { display: grid; grid-template-columns: calc(796 * var(--u)) 1fr; gap: calc(20 * var(--u)); margin-top: calc(22 * var(--u)); }
.rc-main { position: relative; height: calc(668 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); }
.rc-hug { position: absolute; left: calc(-30 * var(--u)); top: calc(160 * var(--u)); width: calc(330 * var(--u)); height: calc(420 * var(--u)); }
.rc-ticket { position: absolute; left: calc(226 * var(--u)); top: calc(20 * var(--u)); width: calc(538 * var(--u)); height: calc(524 * var(--u)); padding-top: calc(22 * var(--u)); text-align: center;
  background: radial-gradient(circle at 0 54%, transparent 14px, rgba(248, 252, 255,.96) 15px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 54%, transparent 14px, rgba(248, 252, 255,.96) 15px) right / 51% 100% no-repeat; border-radius: calc(26 * var(--u)); filter: drop-shadow(0 18px 30px rgba(60, 146, 190,.22)); }
.rc-ticket::after { content: ''; position: absolute; left: 0; right: 0; bottom: -12px; height: 24px; background: radial-gradient(circle at 12px 0, transparent 11px, rgba(248, 252, 255,.96) 12px) 0 0 / 24px 24px repeat-x; }
.rc-tag { display: inline-flex; align-items: center; height: calc(46 * var(--u)); padding: 0 calc(46 * var(--u)); border-radius: calc(14 * var(--u)); color: #fff; font-size: calc(22 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #62C3FF, #35A4E8); }
.rc-ticket h2 { font-family: var(--ff-display); font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; margin: calc(16 * var(--u)) 0 0; }
.rc-coin { width: 100%; height: calc(170 * var(--u)); }
.rc-amt { display: inline-block; width: calc(400 * var(--u)); padding: calc(10 * var(--u)) 0; border-radius: 999px; background: rgba(218, 241, 255,.85); font-family: var(--ff-display); font-size: calc(56 * var(--u)); font-weight: 800; color: #12242E; }
.rc-ok { display: inline-flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); width: calc(384 * var(--u)); height: calc(66 * var(--u)); margin-top: calc(22 * var(--u)); border-radius: 999px; background: #DDF7EA; color: #1E6B44; font-size: calc(26 * var(--u)); font-weight: 500; } .rc-ok.wait { background: #FFF3D6; color: #8A5A00; } .rc-ok svg { width: calc(40 * var(--u)); height: calc(40 * var(--u)); }
.rc-btns { position: absolute; left: calc(56 * var(--u)); right: calc(32 * var(--u)); bottom: calc(22 * var(--u)); display: flex; gap: calc(24 * var(--u)); }
.rc-btns .pri, .rc-btns .sec { flex: 1; height: calc(58 * var(--u)); border-radius: calc(18 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); font-size: calc(22 * var(--u)); font-weight: 500; } .rc-btns svg { width: calc(26 * var(--u)); height: calc(26 * var(--u)); }
.rc-btns .pri { color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .rc-btns .sec { border: 2px solid #6CC2F5; color: #1F81B8; background: rgba(255,255,255,.7); }
.rc-side { display: flex; flex-direction: column; gap: calc(20 * var(--u)); }
.rc-moves { border-radius: calc(36 * var(--u)); padding: calc(24 * var(--u)) calc(18 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); } .rc-moves h3 { font-family: var(--ff-display); font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 calc(12 * var(--u)) calc(12 * var(--u)); }
.rc-mv { display: flex; align-items: center; gap: calc(16 * var(--u)); padding: calc(14 * var(--u)) calc(14 * var(--u)); } .rc-mv + .rc-mv { border-top: 1.5px solid #DDEAF2; } .rc-mv.hl { border-radius: calc(18 * var(--u)); background: rgba(218, 241, 255,.7); }
.rc-c { width: calc(40 * var(--u)); height: calc(40 * var(--u)); border-radius: 50%; flex: none; background: radial-gradient(circle at 35% 30%, #FFE58A, #F5B82A 60%, #DE9413); box-shadow: inset 0 -2px 0 rgba(160,90,0,.35); }
.rc-mv b { display: block; font-size: calc(21 * var(--u)); color: #12242E; } .rc-mv small { display: inline-flex; align-items: center; gap: 6px; font-size: calc(16 * var(--u)); color: #273B46; } .rc-mv small svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); } .rc-mv em { margin-left: auto; font-style: normal; font-weight: 600; font-size: calc(19 * var(--u)); color: #12242E; white-space: nowrap; }
.rc-gold { position: relative; height: calc(272 * var(--u)); border-radius: calc(36 * var(--u)); padding: calc(28 * var(--u)) calc(24 * var(--u)); overflow: hidden; background: linear-gradient(120deg, #F5E6C8, #D7EFFF 45%, #CDE6FF); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; justify-content: flex-end; gap: calc(14 * var(--u)); }
.rc-gi { position: absolute; left: calc(28 * var(--u)); top: calc(26 * var(--u)); width: calc(74 * var(--u)); height: calc(74 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: linear-gradient(180deg, #C9EAFF, #A6D7F5); font-size: calc(40 * var(--u)); }
.rc-gold b { font-family: var(--ff-display); font-size: calc(30 * var(--u)); font-weight: 800; color: #12242E; } .rc-gm { align-self: flex-start; height: calc(44 * var(--u)); padding: 0 calc(20 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #FFE9B0; font-size: calc(22 * var(--u)); color: #3A2A00; }
.rc-crown { position: absolute; right: calc(10 * var(--u)); top: calc(50 * var(--u)); width: calc(170 * var(--u)); height: calc(170 * var(--u)); }
@media (max-width: 1023px) {
  .ac { --u: 1px; }
  .ac-h1 { font-size: 28px; margin: 4px 0 0; }
  .ac-hero { height: auto; padding: 150px 14px 14px; border-radius: 24px; } .ac-hero::before { display: none; } .ac-lv, .ac-stats { padding-left: 0; } .ac-hr { margin: 10px 0; width: 100%; }
  .ac-gem { width: 70px; height: 64px; } .ac-lv b { font-size: 20px; } .ac-xp > div { width: 120px; height: 10px; } .ac-xp span { font-size: 12px; } .ac-stats b { font-size: 18px; } .ac-fl { width: 40px; height: 40px; } .ac-stats > i { margin: 0 8px; height: 28px; }
  .ac-bot { left: 50%; transform: translateX(-50%); top: 40px; width: 200px; height: 170px; }
  .ac-links { grid-template-columns: 1fr; gap: 10px; margin-top: 12px; } .ac-links a { height: 68px; padding: 0 16px 0 104px; border-radius: 20px; } .ac-links b { font-size: 17px; } .ac-li { left: 12px; top: -6px; width: 84px; height: 80px; } .ac-links a > svg { width: 20px; height: 20px; }
  .ac-medals { padding: 14px; border-radius: 24px; margin-top: 12px; } .ac-mh h2 { font-size: 19px; } .ac-mh span, .ac-mh button { font-size: 13px; } .ac-grid { grid-template-columns: 1fr 1fr; gap: 10px; } .ac-m { height: 190px; border-radius: 20px; padding-bottom: 12px; } .ac-mg { height: 140px; } .ac-m b { font-size: 15px; } .ac-badge { width: 26px; height: 26px; right: 10px; top: 10px; } .ac-badge svg { width: 14px; height: 14px; }
  .ct-head h1, .bn-head h1 { font-size: 26px; } .ct-head, .bn-head { margin: 4px 0 0; gap: 10px; flex-wrap: wrap; } .ct-back { width: 40px; height: 40px; } .bn-tag { height: 28px; font-size: 12px; }
  .ct-grid, .bn-grid, .rc-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; }
  .ct-wrap { height: auto; padding: 10px 10px 120px; border-radius: 24px; } .ct-paper { height: 400px; } .ct-title h2 { font-size: 30px; } .ct-laurel { width: 28px; height: 52px; } .ct-paper h3 { font-size: 36px; margin-top: 12px; } .ct-paper p { font-size: 15px; } .ct-ribbon { width: 180px; height: 28px; } .ct-ribbon span { width: 42px; height: 42px; font-size: 20px; } .ct-logo { margin-top: 30px; } .ct-logo b { font-size: 16px; } .ct-line i { width: 80px; }
  .ct-medal { left: 50%; transform: translateX(-50%); bottom: 0; width: 140px; height: 150px; } .ct-bot { right: 0; bottom: 10px; width: 120px; height: 160px; }
  .ct-side { height: auto; padding: 14px 14px 200px; border-radius: 24px; } .ct-side .pri, .ct-side .sec { height: 52px; font-size: 16px; } .ct-side svg { width: 22px; height: 22px; } .ct-side .sec { margin-top: 10px; } .ct-side > i { margin: 14px 0; } .ct-bot2 { height: 190px; }
  .bn-card { height: 380px; border-radius: 24px; } .bn-bal { height: 110px; padding: 0 14px; border-radius: 24px; } .bn-coins { width: 90px; height: 90px; } .bn-bal > i { margin: 0 12px; height: 60px; } .bn-bal b { font-size: 34px; } .bn-bal small { font-size: 22px; }
  .bn-hist { padding: 14px; border-radius: 24px; } .bn-hist h3 { font-size: 19px; } .bn-ic { width: 44px; height: 44px; border-radius: 12px; } .bn-ic svg { width: 22px; height: 22px; } .bn-row { gap: 10px; } .bn-row b { font-size: 14px; max-width: 150px; } .bn-row small, .bn-row time { font-size: 12px; }
  .bn-go { width: 100%; height: 54px; font-size: 18px; margin-top: 14px; } .bn-go svg { width: 20px; height: 20px; }
  .rc-ban { height: auto; padding: 14px; border-radius: 22px; margin-top: 4px; } .rc-wal { width: 54px; height: 54px; border-radius: 16px; } .rc-wal svg { width: 32px; height: 32px; } .rc-ban h1 { font-size: 22px; } .rc-ban p { font-size: 12px; } .rc-bot { display: none; }
  .rc-main { height: auto; padding: 12px 12px 130px; border-radius: 24px; } .rc-hug { display: none; } .rc-ticket { position: relative; left: auto; top: auto; width: 100%; height: auto; padding: 14px 0 26px; }
  .rc-tag { height: 32px; font-size: 12px; padding: 0 16px; } .rc-ticket h2 { font-size: 22px; } .rc-coin { height: 120px; } .rc-amt { width: 80%; font-size: 30px; } .rc-ok { width: 86%; height: 46px; font-size: 15px; } .rc-ok svg { width: 22px; height: 22px; }
  .rc-btns { left: 12px; right: 12px; bottom: 12px; flex-direction: column; gap: 8px; } .rc-btns .pri, .rc-btns .sec { height: 46px; font-size: 15px; } .rc-btns svg { width: 18px; height: 18px; }
  .rc-moves { padding: 14px; border-radius: 24px; } .rc-moves h3 { font-size: 18px; } .rc-mv b { font-size: 14px; } .rc-mv em { font-size: 13px; } .rc-c { width: 28px; height: 28px; }
  .rc-gold { height: 170px; border-radius: 24px; padding: 14px; } .rc-gi { width: 48px; height: 48px; font-size: 24px; left: 14px; top: 14px; } .rc-gold b { font-size: 18px; } .rc-gm { height: 30px; font-size: 13px; } .rc-crown { width: 110px; height: 110px; top: 30px; }
}
`

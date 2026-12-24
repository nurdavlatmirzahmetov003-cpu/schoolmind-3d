// 57-блок: Эмоция детективі (12-eq-games-04) — 3D детектив бөлмесі: шляпа мен плащ киген робот,
// үстелде лупа мен «Іздер» парағы, тақтада фото мен жіптер, шам, сөре. 3 түрлі із (дауыс, қимыл, оқиға) арқылы сезімді анықтау.
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Search, Check, Gamepad2, RotateCcw } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop, fireworks } from '../lib/fx'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Microphone } from '../three/library/Props'
import { memo, toy, slab, glowTex, tube } from '../three/library/materials'
import { Notebook, Pen } from '../three/library/Diary3D'
import { CalendarHeart } from '../three/library/Together3D'
import { HangingPlant } from '../three/library/PetRoom3D'

const CASES = [
  { who: 'Ерлан', voice: 'Сөзі баяу, үні төмен.', move: 'Иығы еңкіш, көзқарасы төмен.', event: 'Құрбысының кешіне бармады.', o: ['sadness', 'anxiety', 'calm'], valid: ['sadness'], insight: 'Баяу сөз, төмен көзқарас пен оқшаулану — мұңның белгілері.' },
  { who: 'Айару', voice: 'Дауысы дірілдеп, жылдам сөйлейді.', move: 'Қолын уқалап, орнында отыра алмайды.', event: 'Ертең сахнада ән айтуы керек.', o: ['joy', 'anxiety', 'anger'], valid: ['anxiety'], insight: 'Діріл, тынышсыздық және алдағы маңызды оқиға — мазасыздық.' },
  { who: 'Мирас', voice: 'Қатты, кесіп-кесіп сөйлейді.', move: 'Жұдырығын түйіп, есікті сарт жапты.', event: 'Інісі оның жобасын сындырып алды.', o: ['anger', 'fear', 'surprise'], valid: ['anger'], insight: 'Қатты дауыс, түйілген жұдырық және әділетсіздік — ашу. Оны атау — басқарудың бірінші қадамы.' },
  { who: 'Томирис', voice: '«Маған бәрібір» дейді, бірақ үні сынық.', move: 'Телефонын қайта-қайта тексереді.', event: 'Досының туған күніне шақырылмады.', o: ['calm', 'disappointment', 'sadness'], valid: ['disappointment', 'sadness'], insight: '«Бәрібір» деген сөз ауыр сезімді жасырады. Әрекеттер сөзден көп айтады.' },
  { who: 'Бекзат', voice: 'Алдымен үндемеді, кейін күлді.', move: 'Көзі жарқырап, сөмкесін жинады.', event: 'Отбасы жаңа қалаға көшетінін айтты.', o: ['surprise', 'anxiety', 'joy'], valid: ['surprise', 'anxiety', 'joy'], insight: 'Өзгеріс алдында таңғалу, қобалжу мен үміт қатар жүреді — бұл қалыпты.' },
]

// ---------- 3D ----------
const plaid = () => memo('plaidTex', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#B88E68'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(90,55,35,.55)'; g.lineWidth = 6; for (let i = 0; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke() } g.strokeStyle = 'rgba(255,230,200,.35)'; g.lineWidth = 2; for (let i = 16; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke() } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t })
const plaidM = () => memo('plaidMat', () => new THREE.MeshStandardMaterial({ map: plaid(), roughness: 0.8 }))
function DeerHat() {
  return (
    <group position-y={0.32} rotation-x={-0.12}>
      <mesh scale={[1, 0.62, 0.95]} material={plaidM()}><sphereGeometry args={[0.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {[1, -1].map(sz => <mesh key={sz} position={[0, 0.02, sz * 0.62]} rotation-x={sz * 0.35} scale={[0.7, 0.08, 0.5]} material={plaidM()}><sphereGeometry args={[0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>)}
      <mesh position-y={0.43} material={plaidM()}><sphereGeometry args={[0.06, 10, 8]} /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.6, -0.05, 0]} rotation-z={sx * 0.3} scale={[0.3, 0.5, 0.4]} material={plaidM()}><sphereGeometry args={[0.4, 16, 10]} /></mesh>)}
    </group>
  )
}
function Cape() {
  const geo = memo('detCape', () => { const g = new THREE.CylinderGeometry(0.42, 0.62, 0.55, 32, 1, true, Math.PI * 0.18, Math.PI * 1.64); g.translate(0, 0.18, -0.02); return g })
  return <mesh geometry={geo} material={plaidM()} />
}
function Magnifier(p) {
  return (
    <group {...p}>
      <mesh material={toy('#C9A04A', { roughness: 0.25, metalness: 0.7 })}><torusGeometry args={[0.55, 0.07, 14, 48]} /></mesh>
      <mesh><circleGeometry args={[0.5, 40]} /><meshPhysicalMaterial color="#DDF1FF" transparent opacity={0.45} roughness={0.02} clearcoat={1} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0.82, -0.82, 0]} rotation-z={Math.PI / 4} material={toy('#7A4B2E', { roughness: 0.5 })}><cylinderGeometry args={[0.08, 0.1, 0.8, 16]} /></mesh>
    </group>
  )
}
function cluesTex(c, shown) {
  return memo('clues|' + c.who + shown.join(''), () => {
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 560; const g = cv.getContext('2d')
    g.fillStyle = '#FBF6EA'; g.fillRect(0, 0, 768, 560)
    g.strokeStyle = 'rgba(130, 173, 200,.25)'; g.lineWidth = 2; for (let y = 120; y < 560; y += 56) { g.beginPath(); g.moveTo(40, y); g.lineTo(728, y); g.stroke() }
    g.fillStyle = '#2C6B8E'; g.font = 'italic 700 54px Georgia, serif'; g.textAlign = 'center'; g.fillText('Іздер', 384, 82)
    g.strokeStyle = '#5CBAF0'; g.lineWidth = 3; g.beginPath(); g.ellipse(384, 66, 110, 34, 0, 0, Math.PI * 2); g.stroke()
    g.textAlign = 'left'; g.font = 'italic 38px Georgia, serif'
    ;[['voice', c.voice], ['move', c.move], ['event', c.event]].forEach(([k, t], i) => {
      const y = 170 + i * 132
      if (shown.includes(k)) { g.strokeStyle = '#3BA8EB'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, y - 8); g.lineTo(76, y + 8); g.lineTo(104, y - 22); g.stroke(); g.fillStyle = '#203E50' } else { g.fillStyle = '#B2C2CC'; t = '? ? ?' }
      const words = t.split(' '); let line = '', yy = y
      words.forEach(w => { if (g.measureText(line + w).width > 590) { g.fillText(line, 128, yy); line = ''; yy += 46 } line += w + ' ' }); g.fillText(line, 128, yy)
    })
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx
  })
}
const photoTex = () => memo('detPhoto', () => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 260; const g = c.getContext('2d')
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 320, 260)
  const sky = g.createLinearGradient(0, 20, 0, 230); sky.addColorStop(0, '#6EBBD8'); sky.addColorStop(0.6, '#E8A0C0'); sky.addColorStop(1, '#F7C3A0'); g.fillStyle = sky; g.fillRect(16, 16, 288, 210)
  g.fillStyle = '#3A6D86'; for (let i = 0; i < 9; i++) g.fillRect(170 + i * 15, 230 - (40 + (i * 23) % 70), 12, 40 + (i * 23) % 70)
  g.fillStyle = '#203E50'; g.beginPath(); g.arc(110, 120, 34, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(110, 210, 70, 50, 0, Math.PI, 0); g.fill(); g.fillRect(40, 205, 140, 21)
  g.fillStyle = '#4A86A8'; g.beginPath(); g.ellipse(110, 215, 64, 42, 0, Math.PI, 0); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
})
function Board(p) {
  const pins = [[-1.1, 0.8], [0.9, 0.95], [-0.9, -0.7], [1.1, -0.55]]
  return (
    <group {...p}>
      <mesh geometry={slab(3.4, 2.6, 0.12, 0.08, 0.03)} material={toy('#8A5A3C', { roughness: 0.6 })} />
      <mesh position-z={0.07}><planeGeometry args={[3.2, 2.4]} /><meshStandardMaterial color="#C99B6E" roughness={1} /></mesh>
      <mesh position={[0.05, 0.05, 0.1]} rotation-z={-0.04}><planeGeometry args={[1.6, 1.3]} /><meshStandardMaterial map={photoTex()} roughness={0.7} /></mesh>
      <mesh position={[1.25, 0.85, 0.1]} rotation-z={0.1}><planeGeometry args={[0.6, 0.6]} /><meshStandardMaterial color="#FFF3C9" /></mesh>
      <mesh position={[-1.0, -0.65, 0.1]} rotation-z={-0.1}><planeGeometry args={[0.7, 0.6]} /><meshStandardMaterial color="#FFFDF5" /></mesh>
      {pins.map(([x, y], i) => <mesh key={i} position={[x, y, 0.14]} material={toy('#E5484D')}><sphereGeometry args={[0.05, 10, 8]} /></mesh>)}
      {[[0, 1], [1, 3], [3, 2], [2, 0]].map(([a, b], i) => <mesh key={'s' + i} geometry={tube([[pins[a][0], pins[a][1], 0.13], [pins[b][0], pins[b][1], 0.13]], 0.012, 'str' + i)} material={toy('#E5484D')} />)}
    </group>
  )
}
function Lamp(p) {
  return (
    <group {...p}>
      <mesh position-y={0.04} material={toy('#C9A04A', { roughness: 0.3, metalness: 0.6 })}><cylinderGeometry args={[0.3, 0.34, 0.08, 24]} /></mesh>
      <mesh geometry={tube([[0, 0, 0], [0.05, 0.8, 0], [-0.3, 1.3, 0.1]], 0.04, 'lampArm')} material={toy('#C9A04A', { roughness: 0.3, metalness: 0.6 })} />
      <group position={[-0.45, 1.25, 0.15]} rotation-z={0.9}><mesh material={toy('#C9A04A', { roughness: 0.3, metalness: 0.6 })}><coneGeometry args={[0.35, 0.45, 24, 1, true]} /></mesh><mesh position-y={-0.15} material={toy('#FFF2CC', { emissive: '#FFD27A', emissiveIntensity: 1.4 })}><sphereGeometry args={[0.12, 16, 12]} /></mesh></group>
      <pointLight position={[-0.6, 1.0, 0.4]} intensity={4} distance={5} color="#FFD49A" />
      <sprite position={[-0.6, 1.0, 0.3]} scale={1.8}><spriteMaterial map={glowTex()} color="#FFD49A" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Study({ c, shown, onPoke, solved }) {
  const paper = useRef()
  return (
    <>
      <directionalLight position={[-4, 6, 6]} intensity={0.8} color="#FFF2E0" />
      <mesh position={[0, 3, -3.2]}><planeGeometry args={[18, 9]} /><meshStandardMaterial color="#A6CEE8" roughness={0.95} /></mesh>
      <group position={[-4.2, 3.3, -3.1]}>{[-1, 0, 1].map(i => <mesh key={i} position-x={i * 1.05}><planeGeometry args={[0.95, 2.4]} /><meshBasicMaterial color="#C9E3FF" /></mesh>)}<mesh position-y={1.3}><boxGeometry args={[3.4, 0.12, 0.2]} /><meshStandardMaterial color="#6CAED8" /></mesh></group>
      {[0, 1].map(r => <group key={r} position={[0.4, 1.4 + r * 1.1, -3.0]}><mesh geometry={slab(2.6, 0.1, 0.5, 0.02, 0.01)} material={toy('#589CC8', { roughness: 0.6 })} />{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-1.1 + i * 0.26, 0.38, 0]} material={toy(['#66BBF0', '#9CD5F8', '#56A9D8', '#C3E8FF'][i % 4], { roughness: 0.6 })}><boxGeometry args={[0.2, 0.62 - (i % 3) * 0.08, 0.36]} /></mesh>)}</group>)}
      <Board position={[2.9, 3.0, -2.9]} />
      <HangingPlant position={[1.4, 5.6, -2.6]} scale={2.4} />
      {/* Үстел */}
      <mesh position={[0.6, 0.9, 0.4]} geometry={slab(9, 0.24, 3.6, 0.08, 0.04)} material={toy('#6CA2C8', { roughness: 0.4, clearcoat: 0.4 })} />
      <group position={[-2.1, 1.0, 0.2]} rotation-y={0.3}><Robot pose="clipboard" face="joy" shadow={false} onPoke={onPoke} headwear={<DeerHat />} front={<Cape />} scale={1.25} hold={{ R: <Notebook position={[0, -0.25, 0.08]} rotation={[0.2, -0.5, 0]} scale={0.9} />, L: <Pen position={[0, -0.12, 0.05]} rotation={[0.6, 0, 0.5]} /> }} /></group>
      <mesh ref={paper} position={[1.3, 1.3, 1.5]} rotation={[-Math.PI / 2 + 0.75, 0, 0.1]}><planeGeometry args={[2.7, 1.97]} /><meshStandardMaterial map={cluesTex(c, shown)} roughness={0.8} /></mesh>
      <Magnifier position={[-0.6, 1.12, 1.9]} rotation={[-Math.PI / 2 + 0.15, 0, 0.6]} scale={0.95} />
      <group position={[3.4, 1.05, 1.0]} rotation={[0, 0, 0.3]}><mesh rotation-z={Math.PI / 2 + 0.4} material={toy('#203E50', { roughness: 0.3 })}><cylinderGeometry args={[0.05, 0.05, 1.0, 12]} /></mesh></group>
      <Lamp position={[4.0, 1.02, -0.2]} />
      <group position={[-4.6, 1.02, 1.1]}>{[0, 1].map(i => <mesh key={i} position-y={0.12 + i * 0.22} rotation-y={i * 0.3} geometry={slab(1.2, 0.2, 0.8, 0.03, 0.02)} material={toy(['#66BBF0', '#9CD5F8'][i], { roughness: 0.5 })} />)}</group>
      {solved && <sprite position={[1.4, 1.6, 1]} scale={4}><spriteMaterial map={glowTex()} color="#9CF0C8" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
    </>
  )
}
const ClueIcon = { voice: () => <Microphone scale={0.55} position-y={-0.15} />, move: () => <group position-y={-0.4}><mesh position-y={0.55}><sphereGeometry args={[0.32, 24, 18]} /><meshStandardMaterial color="#7BC6F5" /></mesh><mesh position-y={0.05} scale={[1, 0.7, 0.8]}><sphereGeometry args={[0.5, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#66BBF0" /></mesh><mesh position={[0, 0.15, 0.35]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.1, 0.55, 6, 10]} /><meshStandardMaterial color="#9CD5F8" /></mesh></group>, event: () => <CalendarHeart scale={0.6} rotation={[0.1, 0.3, 0]} /> }

export default function Detective3D() {
  const { s, set, reward, unlock } = useApp()
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(['voice', 'move', 'event'])
  const [sel, setSel] = useState([])
  const [res, setRes] = useState(null)
  const [stars, setStars] = useState(0)
  const done = i >= CASES.length
  const c = CASES[Math.min(i, CASES.length - 1)]
  const reveal = (k) => { uiSound('pop'); setShown(x => x.includes(k) ? x : [...x, k]); speak({ voice: c.voice, move: c.move, event: c.event }[k]) }
  const toggle = (e) => { if (res) return; uiSound('tap'); setSel(x => x.includes(e) ? x.filter(y => y !== e) : [...x, e]) }
  const check = () => {
    if (res) { setRes(null); setSel([]); setI(i + 1); setShown(['voice', 'move', 'event']); if (i + 1 >= CASES.length) { fireworks(); unlock('detective'); set(x => ({ ...x, games: { ...x.games, detective: { done: true } } })) } return }
    if (!sel.length) { speak('Кемінде бір сезімді белгіле'); return }
    const good = sel.filter(e => c.valid.includes(e)).length, bad = sel.length - good
    const ok = good > 0 && bad === 0
    const pts = ok ? 20 * good : 0
    setRes({ ok, pts }); setStars(x => x + pts); haptic(ok ? 10 : 30)
    if (ok) { chime('win'); pop(0.5, 0.4); reward({ xp: 15, coins: 5, reason: 'Эмоция детективі: іс ашылды' }) } else chime('bad')
    speak((ok ? 'Дұрыс! ' : 'Толық емес. ') + c.insight)
  }
  return (
    <div className="dt">
      <style>{CSS}</style>
      <a href="#/games" className="dt-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="dt-top">
        <span className="dt-ic"><Gamepad2 strokeWidth={2} /></span><h1>Эмоция детективі</h1><span className="dt-tag">EQ ойындар</span>
        <div className="dt-prog"><div><small>Деңгей {i < 3 ? 1 : 2} • Іс {Math.min(i + 1, CASES.length)}/{CASES.length}</small><div className="dt-segs">{CASES.map((_, k) => <i key={k} className={k < i ? 'on' : k === i ? 'cur' : ''} />)}</div></div><b><span>★</span>{stars}</b></div>
      </div>
      <div className="dt-grid">
        <motion.section className="dt-main" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="dt-scene">
            <CardScene camera={{ position: [0.4, 3.1, 6.4], fov: 40 }} target={[0.4, 1.9, 0]} lights={{ intensity: 0.8, env: 0.5 }} label="Детектив бөлмесі: робот іздерді жазып отыр">
              <Study c={c} shown={shown} solved={res?.ok} onPoke={() => speak('Кел, іздерді зерттеп, оның не сезінуі мүмкін екенін анықтайық!')} />
            </CardScene>
            <div className="dt-say">{done ? 'Барлық іс ашылды! Сен нағыз эмоция детективісің!' : res ? c.insight : `Кел, іздерді зерттеп, ${c.who} не сезінуі мүмкін екенін анықтайық!`}</div>
          </div>
          <div className="dt-clues">
            <h3>Іздер</h3>
            <div>{[['voice', 'Дауыс'], ['move', 'Қимыл'], ['event', 'Оқиға']].map(([k, t]) => { const I = ClueIcon[k]; return (
              <button key={k} className={shown.includes(k) ? 'on' : ''} onClick={() => reveal(k)}><Slot className="dt-ci" camera={{ position: [0, 0, 3.2], fov: 30 }} target={[0, 0, 0]} label={t}><I /></Slot><b>{t}</b><ChevronRight strokeWidth={2.4} /></button>
            ) })}</div>
          </div>
        </motion.section>
        <aside className="dt-side">
          <span className="dt-mag"><Search strokeWidth={2.4} /></span>
          {done ? <>
            <h2>Барлық іс ашылды!</h2><p className="dt-ins">Жинаған жұлдыз: ★ {stars}</p>
            <a href="#/games/victory?g=detective" className="dt-go">Жеңіс<ChevronRight strokeWidth={2.4} /></a>
            <button className="dt-again" onClick={() => { setI(0); setStars(0) }}><RotateCcw strokeWidth={2} />Қайта ойнау</button>
          </> : <>
            <h2>{c.who} не сезінуі мүмкін?</h2>
            <div className="dt-opts">{c.o.map(e => { const on = sel.includes(e), st = res ? (c.valid.includes(e) ? 'good' : on ? 'bad' : '') : ''; return <button key={e} role="checkbox" aria-checked={on} className={`${on ? 'on' : ''} ${st}`} onClick={() => toggle(e)}><i>{on && <Check strokeWidth={3.4} />}</i>{EMOTIONS[e].kk}</button> })}</div>
            <AnimatePresence>{res && <motion.p className={`dt-res ${res.ok ? 'ok' : ''}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{res.ok ? `Дұрыс! +${res.pts} ★` : 'Толық емес — жасыл белгілерді қара.'}</motion.p>}</AnimatePresence>
            <motion.button className="dt-go" onClick={check} whileTap={{ scale: 0.98 }}>{res ? 'Келесі іс' : 'Тексеру'}<ChevronRight strokeWidth={2.4} /></motion.button>
          </>}
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.dt { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.dt-back { display: flex; width: fit-content; align-items: center; gap: calc(14 * var(--u)); height: calc(48 * var(--u)); padding: 0 calc(24 * var(--u)); margin: calc(-62 * var(--u)) 0 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); border: 1.5px solid #D0E8F7; font-size: calc(21 * var(--u)); color: #2F95CF; } .dt-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.dt-top { display: flex; align-items: center; gap: calc(22 * var(--u)); margin: calc(24 * var(--u)) 0 0 calc(18 * var(--u)); }
.dt-ic { width: calc(66 * var(--u)); height: calc(66 * var(--u)); border-radius: calc(18 * var(--u)); display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); } .dt-ic svg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); }
.dt-top h1 { font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; margin: 0; } .dt-tag { height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; display: inline-flex; align-items: center; background: #D3EFFF; color: #2F95CF; font-size: calc(22 * var(--u)); font-weight: 500; }
.dt-prog { margin-left: auto; display: flex; align-items: center; gap: calc(20 * var(--u)); height: calc(74 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(32 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid #fff; }
.dt-prog small { font-size: calc(19 * var(--u)); color: #12242E; } .dt-segs { display: flex; gap: 3px; margin-top: calc(8 * var(--u)); } .dt-segs i { width: calc(62 * var(--u)); height: calc(14 * var(--u)); border-radius: 999px; background: #DCEEF8; } .dt-segs i.on { background: linear-gradient(90deg, #5CBFFF, #3BA8EB); } .dt-segs i.cur { background: #9CD5F8; }
.dt-prog b { display: inline-flex; align-items: center; gap: 8px; height: calc(46 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: #fff; font-size: calc(24 * var(--u)); color: #12242E; border-left: 2px solid #DCECF6; } .dt-prog b span { color: #F5B82A; font-size: calc(28 * var(--u)); }
.dt-grid { display: grid; grid-template-columns: calc(870 * var(--u)) 1fr; gap: calc(16 * var(--u)); margin-top: calc(24 * var(--u)); }
.dt-main { border-radius: calc(34 * var(--u)); overflow: hidden; background: rgba(255,255,255,.55); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(56 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.4); }
.dt-scene { position: relative; height: calc(520 * var(--u)); background: linear-gradient(180deg, #C0E0F5, #D9EDFA); }
.dt-say { position: absolute; z-index: 2; left: calc(300 * var(--u)); top: calc(50 * var(--u)); max-width: calc(270 * var(--u)); padding: calc(18 * var(--u)) calc(24 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.94); font-size: calc(19 * var(--u)); color: #12242E; line-height: 1.35; box-shadow: 0 10px 26px -14px rgba(40, 117, 160,.5); }
.dt-say::after { content: ''; position: absolute; left: calc(-14 * var(--u)); bottom: calc(26 * var(--u)); border: calc(12 * var(--u)) solid transparent; border-right-color: rgba(255,255,255,.94); }
.dt-clues { padding: calc(18 * var(--u)) calc(20 * var(--u)) calc(20 * var(--u)); } .dt-clues h3 { font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); font-weight: 800; color: #12242E; margin: 0 0 calc(12 * var(--u)) calc(12 * var(--u)); }
.dt-clues > div { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(12 * var(--u)); }
.dt-clues button { display: flex; align-items: center; gap: calc(10 * var(--u)); height: calc(118 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(6 * var(--u)); border-radius: calc(22 * var(--u)); background: rgba(255,255,255,.85); border: 2px solid transparent; box-shadow: 0 8px 20px -14px rgba(60, 146, 190,.5); } .dt-clues button.on { border-color: #B6E3FF; }
.dt-ci { width: calc(120 * var(--u)); height: calc(110 * var(--u)); flex: none; } .dt-clues b { flex: 1; text-align: left; font-family: 'Onest', sans-serif; font-size: calc(26 * var(--u)); color: #12242E; } .dt-clues button > svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #3FA8E3; }
.dt-side { border-radius: calc(34 * var(--u)); padding: calc(36 * var(--u)) calc(22 * var(--u)) calc(26 * var(--u)) calc(30 * var(--u)); background: rgba(255,255,255,.62); border: 1.5px solid rgba(255,255,255,.95); display: flex; flex-direction: column; }
.dt-mag { width: calc(66 * var(--u)); height: calc(66 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 10px 22px -10px rgba(47, 157, 224,.7); } .dt-mag svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); }
.dt-side h2 { font-family: 'Onest', sans-serif; font-size: calc(40 * var(--u)); font-weight: 800; color: #12242E; margin: calc(22 * var(--u)) 0 calc(26 * var(--u)); line-height: 1.2; }
.dt-opts { display: grid; gap: calc(14 * var(--u)); } .dt-opts button { display: flex; align-items: center; gap: calc(24 * var(--u)); height: calc(70 * var(--u)); padding: 0 calc(22 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.85); border: 1.5px solid #DCECF6; font-size: calc(26 * var(--u)); color: #12242E; }
.dt-opts button.on { background: #E0F3FF; border-color: #B6E3FF; } .dt-opts button.good { background: #DDF7EA; border-color: #8BE0B4; } .dt-opts button.bad { background: #FFE4EA; border-color: #FFC2D0; }
.dt-opts i { width: calc(38 * var(--u)); height: calc(38 * var(--u)); flex: none; border-radius: calc(8 * var(--u)); display: grid; place-items: center; border: 2.5px solid #C3D7E3; background: #fff; color: #fff; } .dt-opts button.on i { background: #3BA8EB; border-color: #3BA8EB; } .dt-opts i svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.dt-res { font-size: calc(19 * var(--u)); color: #C2264D; margin: calc(14 * var(--u)) 0 0; font-weight: 600; } .dt-res.ok { color: #1E9B6B; } .dt-ins { font-size: calc(22 * var(--u)); color: #475B66; }
.dt-go { display: flex; align-items: center; justify-content: center; gap: calc(16 * var(--u)); height: calc(62 * var(--u)); margin-top: auto; border-radius: calc(20 * var(--u)); color: #fff; font-size: calc(28 * var(--u)); font-weight: 500; background: linear-gradient(180deg, #5CC0FF, #2F9DE0); box-shadow: 0 12px 24px -12px rgba(47, 157, 224,.7); } .dt-go svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.dt-again { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 14px; font-weight: 600; color: #2F95CF; } .dt-again svg { width: 16px; height: 16px; }
@media (max-width: 1023px) {
  .dt { --u: 1px; } .dt-back { margin: 4px 0 0; height: 34px; font-size: 13px; } .dt-top { flex-wrap: wrap; gap: 8px; margin: 10px 0 0; } .dt-ic { width: 40px; height: 40px; } .dt-ic svg { width: 22px; height: 22px; } .dt-top h1 { font-size: 22px; } .dt-tag { height: 26px; font-size: 12px; }
  .dt-prog { margin: 0; width: 100%; height: 56px; padding: 0 10px 0 14px; } .dt-prog small { font-size: 12px; } .dt-segs i { width: 34px; height: 8px; } .dt-prog b { height: 36px; font-size: 16px; }
  .dt-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 12px; } .dt-main { border-radius: 24px; } .dt-scene { height: 300px; } .dt-say { left: auto; right: 10px; top: 10px; max-width: 200px; padding: 10px 12px; font-size: 12px; border-radius: 16px; } .dt-say::after { display: none; }
  .dt-clues { padding: 12px; } .dt-clues h3 { font-size: 17px; } .dt-clues > div { gap: 6px; } .dt-clues button { height: 92px; flex-direction: column; justify-content: center; gap: 0; padding: 4px; } .dt-ci { width: 60px; height: 56px; } .dt-clues b { flex: none; font-size: 14px; } .dt-clues button > svg { display: none; }
  .dt-side { padding: 16px; border-radius: 24px; } .dt-mag { width: 44px; height: 44px; } .dt-mag svg { width: 22px; height: 22px; } .dt-side h2 { font-size: 22px; margin: 10px 0 14px; } .dt-opts button { height: 52px; font-size: 16px; gap: 12px; } .dt-opts i { width: 26px; height: 26px; } .dt-go { height: 50px; font-size: 17px; margin-top: 16px; } .dt-res { font-size: 13px; }
}
`

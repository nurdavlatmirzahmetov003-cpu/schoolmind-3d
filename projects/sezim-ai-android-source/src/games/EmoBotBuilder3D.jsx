// 59-блок: Build Your EmoBot (12-eq-games-06) — пазл-блоктар (IF / THEN / LOOP), 3D код-зертхана:
// доғал терезе мен ұшқан аралдар, неон { } белгісі, жарқыраған тұғыр, планшет ұстаған робот, шыны </> кубы.
// Ереже → Python коды → алдын ала қарау: EmoBot эмоцияны анықтап, өз әрекетін 3D-да көрсетеді.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronDown, Flag, Settings, RefreshCw, Gamepad2, Copy, Maximize2, X, Play, Check, Plus } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { localAnalyze } from '../lib/emotions'
import { detectRisk } from '../../shared/safety.js'
import { uiSound, chime, fireworks } from '../lib/fx'
import { highlight } from '../components/Markdown'
import Overlay from '../components/Overlay'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Island, Float, Sparkle } from '../three/library/Props'
import { ArchWindow, BookStack } from '../three/library/PlayRoom3D'
import { HangingPlant, canvasTex } from '../three/library/PetRoom3D'
import { Crystals } from '../three/library/Diary3D'
import { toy, neon, veil, crystal, glowTex, slab } from '../three/library/materials'

// Эмоция / әрекет / цикл — қазақша атау + Python атауы + 3D поза
const EMO = { anxiety: ['Мазасыздық', 'anxious'], sadness: ['Мұң', 'sad'], anger: ['Ашу', 'angry'], joy: ['Қуаныш', 'happy'], fear: ['Қорқыныш', 'scared'], disappointment: ['Көңіл түсу', 'disappointed'] }
const ACT = {
  breath: ['Тыныс алу', 'breathe', 'meditate', 'calm', 'Кел, бірге 4-7-8 тынысын жасайық: 4 секунд дем ал, 7 ұста, 8 секунд шығар.'],
  listen: ['Тыңдау', 'listen', 'cheeks', 'happy', 'Мен сені тыңдап тұрмын. Не болғанын айтып бересің бе?'],
  music: ['Музыка', 'play_music', 'sitCheer', 'joy', 'Саған жұмсақ әуен қосайын ба? Музыка көңілді жеңілдетеді.'],
  praise: ['Мақтау', 'praise', 'sitThumbs', 'joy', 'Керемет! Сен мықтысың, қуанышыңды бөліскенің үшін рақмет!'],
  adult: ['Ересекке айту', 'tell_adult', 'sitWave', 'happy', 'Бұл туралы сенімді ересек адамға айтып көрсең қалай? Сен жалғыз емессің.'],
  move: ['Қозғалу', 'move', 'sitCheer', 'joy', 'Кел, 20 рет секіріп немесе 5 минут серуендеп келейік!'],
}
const LOOP = { once: ['1 рет', ''], twice: ['2 рет', 'for _ in range(2):'], until: ['Тынышталғанша', 'while not calm():'] }
const LOOP_KEYS = Object.keys(LOOP), ACT_KEYS = Object.keys(ACT), EMO_KEYS = Object.keys(EMO)
const SAMPLE = {
  anxiety: 'Ертең емтихан, қатты қобалжып жүрмін', sadness: 'Бүгін досым менімен сөйлеспеді, мұңайып отырмын',
  anger: 'Інім ойыншығымды сындырып тастады, ашуланып тұрмын!', joy: 'Олимпиададан бірінші орын алдым, қуаныштымын!',
  fear: 'Қараңғыда жалғыз қалуға қорқамын', disappointment: 'Команда жеңіліп қалды, көңілім түсіп кетті',
}
const MAX = 4

export const botCode = (rules) => rules.length ? rules.map((r, i) => {
  const loop = LOOP[r.loop]?.[1], call = `${ACT[r.action][1]}()`
  return `${i ? 'elif' : 'if'} emotion == '${EMO[r.cond][1]}':\n    ${loop ? `${loop}\n        ${call}` : call}`
}).join('\n') : '# Блок қос: IF → THEN'

// ---------------- 3D ----------------
const glyphTex = (txt, key, color) => canvasTex('ebg-' + key, 512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.font = '700 170px "Noto Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = color; g.shadowBlur = 34; g.lineWidth = 16; g.strokeStyle = color; g.strokeText(txt, w / 2, h / 2 + 8)
  g.shadowBlur = 10; g.lineWidth = 6; g.strokeStyle = '#FFFFFF'; g.strokeText(txt, w / 2, h / 2 + 8)
})
const noteTex = () => canvasTex('eb-note', 128, 128, (g, w, h) => { g.fillStyle = '#FFF1B8'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,120,40,.35)'; [34, 58, 82].forEach(y => g.fillRect(18, y, 80 - (y % 3) * 6, 6)) })

function NeonSign(p) {
  const f = useRef()
  useFrame(({ clock }) => { if (f.current) f.current.emissiveIntensity = 1.9 + Math.sin(clock.elapsedTime * 2.2) * 0.35 })
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#B6E3FF', emissive: '#8BD3FF', emissiveIntensity: 2, toneMapped: false }), [])
  useEffect(() => { f.current = frame }, [frame])
  return (
    <group {...p}>
      <mesh position-z={-0.03} geometry={slab(2.3, 1.55, 0.06, 0.28, 0.02)}><meshStandardMaterial color="#CCE7F8" roughness={0.4} /></mesh>
      {[[0, 0.72, 2.1, 0.06], [0, -0.72, 2.1, 0.06], [-1.1, 0, 0.06, 1.4], [1.1, 0, 0.06, 1.4]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0.03]} material={frame}><boxGeometry args={[w, h, 0.06]} /></mesh>)}
      <mesh position-z={0.05}><planeGeometry args={[2.1, 1.05]} /><meshBasicMaterial map={glyphTex('{ }', 'brace', '#7BCDFF')} transparent toneMapped={false} depthWrite={false} /></mesh>
      <sprite scale={[4.2, 3.2, 1]} position-z={0.1}><spriteMaterial map={glowTex()} color="#9CD9FF" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Tablet(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(1.0, 0.72, 0.07, 0.1, 0.02)} material={toy('#A2D6F6', { roughness: 0.3 })} />
      <mesh position-z={0.064}><planeGeometry args={[0.86, 0.58]} /><meshStandardMaterial color="#8FA8FF" emissive="#6E8CFF" emissiveIntensity={0.55} roughness={0.2} /></mesh>
      <mesh position-z={0.07}><planeGeometry args={[0.8, 0.4]} /><meshBasicMaterial map={glyphTex('</>', 'tab', '#DDF4FF')} transparent toneMapped={false} depthWrite={false} /></mesh>
    </group>
  )
}
function CodeCube(p) {
  return (
    <Float amp={0.08} speed={1.2} rot={0.08} {...p}>
      <mesh geometry={slab(1.3, 1.3, 1.3, 0.2, 0.06)} material={crystal("#7FC2FF", "#E6F6FF", { transparent: true, opacity: 0.78, emissive: "#3FA0FF", emissiveIntensity: 0.6 })} />
      <mesh position-z={0.75}><planeGeometry args={[1.05, 0.55]} /><meshBasicMaterial map={glyphTex('</>', 'cube', '#5FD8FF')} transparent toneMapped={false} depthWrite={false} /></mesh>
      <sprite scale={2.6}><spriteMaterial map={glowTex()} color="#7CC8FF" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </Float>
  )
}
function Platform({ active = false, small = false, ...p }) {
  const ring = useRef(), beam = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ring.current) ring.current.material.emissiveIntensity = (active ? 2.8 : 1.5) + Math.sin(t * (active ? 5 : 2)) * 0.45
    if (beam.current) beam.current.material.opacity = (active ? 0.065 : 0.04) + Math.sin(t * 2) * 0.012
  })
  return (
    <group {...p}>
      <mesh position-y={0.14} material={toy('#ECF6FC', { roughness: 0.22 })}><cylinderGeometry args={[3.0, 3.15, 0.28, 72]} /></mesh>
      <mesh position-y={0.34} material={toy('#DAEDF9', { roughness: 0.18 })}><cylinderGeometry args={[2.45, 2.55, 0.14, 72]} /></mesh>
      <mesh ref={ring} position-y={0.29} rotation-x={-Math.PI / 2}><torusGeometry args={[2.62, 0.04, 8, 120]} /><meshStandardMaterial color="#C6E9FF" emissive="#8BD3FF" emissiveIntensity={1.6} toneMapped={false} /></mesh>
      <mesh position-y={0.42} rotation-x={-Math.PI / 2}><circleGeometry args={[2.4, 64]} /><meshBasicMaterial map={glowTex()} color="#C9EAFF" transparent opacity={0.6} depthWrite={false} /></mesh>
      {!small && <mesh ref={beam} position-y={1.5} material={veil('#CBEBFF', 0.1, true)}><cylinderGeometry args={[2.3, 2.4, 2.2, 48, 1, true]} /></mesh>}
    </group>
  )
}
function Counter(p) {
  const body = toy('#F0F7FC', { roughness: 0.35 }), line = toy('#D2E5F2', { roughness: 0.5 })
  return (
    <group {...p}>
      <mesh position-y={1.45} geometry={slab(13, 2.9, 1.3, 0.12, 0.04)} material={body} />
      <mesh position={[0, 2.95, 0.05]} geometry={slab(13.3, 0.14, 1.5, 0.06, 0.03)} material={toy('#FFFFFF', { roughness: 0.25 })} />
      {[-5, -2.5, 2.5, 5].map(x => <group key={x}><mesh position={[x, 1.45, 0.66]}><boxGeometry args={[2.3, 2.5, 0.03]} /><meshStandardMaterial color="#E8F3FA" roughness={0.4} /></mesh><mesh position={[x + (x < 0 ? 0.9 : -0.9), 1.7, 0.7]} material={line}><boxGeometry args={[0.06, 0.6, 0.06]} /></mesh></group>)}
    </group>
  )
}
function Lab({ active }) {
  return (
    <>
      <directionalLight position={[-5, 8, 6]} intensity={0.9} color="#FFF6EA" />
      <pointLight position={[0.6, 2.6, 1.2]} intensity={active ? 14 : 7} distance={9} color="#B3E2FF" />
      <mesh position={[0, 5, -4.2]}><planeGeometry args={[30, 14]} /><meshStandardMaterial color="#CBE2F1" roughness={0.9} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 8.6, 5, 0]} rotation-y={-s * 1.15}><planeGeometry args={[10, 14]} /><meshStandardMaterial color="#C1DBEC" roughness={0.9} /></mesh>)}
      <mesh rotation-x={-Math.PI / 2} position-z={2}><planeGeometry args={[30, 16]} /><meshPhysicalMaterial color="#BDD7E8" roughness={0.18} clearcoat={0.6} clearcoatRoughness={0.2} /></mesh>
      {/* Доғал терезе: аспан мен ұшқан аралдар */}
      <group position={[0.5, 3.05, -4.05]} scale={[1.45, 1.22, 1]}><ArchWindow /></group>
      <Float amp={0.1} speed={0.8} rot={0.05} position={[-0.9, 6.0, -3.85]}><Island scale={0.3} top="#CFE9C2" /></Float>
      <Float amp={0.08} speed={0.7} rot={0.05} phase={1.5} position={[1.9, 5.4, -3.85]}><Island scale={0.36} top="#CFE9C2" /></Float>
      <Float amp={0.06} speed={0.9} phase={3} position={[0.6, 7.2, -3.95]}><Island scale={0.14} sprouts={false} top="#DCEFD2" /></Float>
      <Counter position={[0, 0, -3.35]} />
      <HangingPlant position={[-4.4, 8.6, -3.0]} scale={2.6} />
      <Crystals position={[-3.7, 3.85, -3.1]} scale={0.75} />
      <sprite position={[-3.7, 3.9, -2.9]} scale={2.6}><spriteMaterial map={glowTex()} color="#B8E1FF" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <BookStack position={[-5.0, 3.05, -3.1]} rotation-y={0.3} scale={0.9} colors={['#7BC2EF', '#7FB8E8', '#AEE0FF']} />
      <NeonSign position={[4.5, 6.3, -4.1]} />
      {[[3.9, 4.1, -0.12, '#FFF1B8'], [5.0, 4.0, 0.1, '#DAF0FF']].map(([x, y, r, c], i) => <mesh key={i} position={[x, y, -4.13]} rotation-z={r}><planeGeometry args={[0.7, 0.7]} /><meshStandardMaterial map={i ? null : noteTex()} color={c} roughness={0.9} /></mesh>)}
      <group position={[5.4, 3.05, -3.1]}><mesh position-y={0.3} material={toy('#FFFFFF')}><cylinderGeometry args={[0.28, 0.22, 0.6, 24]} /></mesh>{[-0.5, 0, 0.5, 1].map((a, i) => <mesh key={i} position={[Math.sin(a) * 0.2, 0.8 + i * 0.06, Math.cos(a) * 0.1]} rotation-z={a * 0.8} scale={[0.14, 0.34, 0.08]} material={toy('#4FA85C', { roughness: 0.5 })}><sphereGeometry args={[1, 16, 12]} /></mesh>)}</group>
      <Platform active={active} position={[0.5, 0, 0.6]} />
      {/* Алдыңғы жоспар: планшет ұстаған робот, кітаптар мен шыны код-кубы */}
      <group position={[-1.75, 0.85, 5.8]} rotation-y={0.45}><Robot pose="heartHands" face="joy" shadow={false} look={false} scale={0.95} /><Tablet position={[0.55, 1.15, 0.75]} rotation={[-0.25, -0.55, 0.12]} scale={0.95} /></group>
      <BookStack position={[1.3, 0.75, 5.9]} rotation-y={-0.35} scale={0.8} colors={['#7BC2EF', '#E8D6B0', '#9CD4F8']} />
      <CodeCube position={[2.4, 1.55, 5.6]} rotation-y={-0.4} scale={0.7} />
      <Sparkle position={[-2.2, 6.6, -3.2]} scale={0.12} /><Sparkle position={[3.0, 2.2, 1.0]} scale={0.09} phase={2} color="#FFE08A" />
    </>
  )
}
function Waves({ on }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    const t = clock.elapsedTime
    g.current.children.forEach((c, i) => { const k = (t * (on ? 1.4 : 0.7) + (i % 2) * 0.5) % 1; c.scale.setScalar(0.8 + k * 0.5); c.material.opacity = (on ? 0.9 : 0.55) * (1 - k) })
  })
  return (
    <group ref={g} position-y={1.25}>
      {[-1, -1, 1, 1].map((s, i) => <mesh key={i} position-x={s * 0.15} rotation-z={s < 0 ? Math.PI * 0.75 : -Math.PI * 0.25}><torusGeometry args={[0.95 + (i % 2) * 0.3, 0.035, 8, 40, Math.PI / 2]} /><meshBasicMaterial color="#8DF0E0" transparent toneMapped={false} depthWrite={false} /></mesh>)}
    </group>
  )
}

// ---------------- UI ----------------
function Pick({ value, options, onChange, label }) {
  const [open, setOpen] = useState(false)
  const ref = useRef()
  useEffect(() => { if (!open) return; const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f) }, [open])
  return (
    <div className="eb-pick" ref={ref}>
      <button type="button" onClick={() => { setOpen(o => !o); uiSound('tap') }} aria-label={label} aria-expanded={open}>{options[value]}<ChevronDown strokeWidth={2.6} /></button>
      <AnimatePresence>{open && (
        <motion.div className="eb-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>
          {Object.entries(options).map(([k, v]) => <button type="button" key={k} onClick={() => { onChange(k); setOpen(false); uiSound('tap') }}>{v}{k === value && <Check strokeWidth={3} />}</button>)}
        </motion.div>
      )}</AnimatePresence>
    </div>
  )
}
const PIECES = [
  { id: 'if', cls: 'if', icon: Flag, label: 'IF', hint: 'Жаңа ереже' },
  { id: 'then', cls: 'then', icon: Settings, label: 'THEN', hint: 'Әрекетті ауыстыру' },
  { id: 'loop', cls: 'loop', icon: RefreshCw, label: 'LOOP', hint: 'Қайталау' },
]

export default function EmoBotBuilder3D() {
  const { s, set, reward, unlock } = useApp()
  const [rules, setRules] = useState(() => {
    const saved = s.bots?.[0]?.rules?.filter(r => EMO[r.cond] && ACT[r.action])
    return saved?.length ? saved.slice(0, MAX).map(r => ({ ...r, loop: LOOP[r.loop] ? r.loop : 'once' })) : [{ id: uid(), cond: 'anxiety', action: 'breath', loop: 'once' }]
  })
  const [sel, setSel] = useState(null)
  const [hit, setHit] = useState(null)
  const [res, setRes] = useState(null)
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [big, setBig] = useState(false)
  const [drop, setDrop] = useState(false)
  const turn = useRef(0), rewarded = useRef(false)
  const code = botCode(rules)
  const lines = code.split('\n')
  const selId = rules.find(r => r.id === sel)?.id || rules.at(-1)?.id

  useEffect(() => { set(x => ({ ...x, bots: [{ name: x.bots?.[0]?.name || 'EmoBot', rules, date: new Date().toISOString() }] })) }, [rules]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hit) return; const t = setTimeout(() => setHit(null), 2600); return () => clearTimeout(t) }, [hit])

  const upd = (id, k, v) => setRules(r => r.map(x => x.id === id ? { ...x, [k]: v } : x))
  const addRule = () => {
    if (rules.length >= MAX) { chime('tap'); return }
    const used = new Set(rules.map(r => r.cond)), cond = EMO_KEYS.find(k => !used.has(k)) || 'joy'
    const id = uid(); setRules(r => [...r, { id, cond, action: ACT_KEYS[r.length % ACT_KEYS.length], loop: 'once' }]); setSel(id); chime('ok')
  }
  const usePiece = (pid, target = selId) => {
    if (pid === 'if' || !target) return addRule()
    const r = rules.find(x => x.id === target); if (!r) return
    if (pid === 'then') upd(r.id, 'action', ACT_KEYS[(ACT_KEYS.indexOf(r.action) + 1) % ACT_KEYS.length])
    else upd(r.id, 'loop', LOOP_KEYS[(LOOP_KEYS.indexOf(r.loop) + 1) % LOOP_KEYS.length])
    setSel(r.id); uiSound('tap')
  }
  const onDrop = (e, target) => { e.preventDefault(); e.stopPropagation(); setDrop(false); const pid = e.dataTransfer.getData('text/emobot'); if (pid) usePiece(pid, target) }

  const run = () => {
    let msg = text.trim()
    if (!msg) { const order = rules.map(r => r.cond).concat(EMO_KEYS.filter(k => !rules.some(r => r.cond === k))); msg = SAMPLE[order[turn.current++ % order.length]] }
    const risk = detectRisk(msg)
    const emo = localAnalyze(msg).emotion
    const i = rules.findIndex(r => r.cond === emo), rule = rules[i]
    let reply
    if (risk.level === 'high') reply = 'Қауіпсіздік ережесі іске қосылды: дәл қазір сенімді ересек адамға айт. 150 — балаларға сенім телефоны.'
    else if (rule) reply = ACT[rule.action][4] + (rule.loop === 'twice' ? ' Тағы бір рет қайталайық.' : rule.loop === 'until' ? ' Тынышталғанша бірге жалғастырамыз.' : '')
    else reply = `«${EMO[emo]?.[0] || 'Бұл сезім'}» үшін ереже жоқ. IF блогын қосып, оған әрекет таңда!`
    setRes({ msg, emo, rule, reply, risk: risk.level === 'high' }); setText('')
    if (rule) { setHit(rule.id); chime('ok') } else chime('tap')
    if (rule && !rewarded.current) { rewarded.current = true; reward({ xp: 20, coins: 5, reason: 'EmoBot сынағы' }) }
    if (rule && rules.length >= 3) { unlock('botbuilder'); fireworks() }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* рұқсат жоқ */ } }
  const pose = res?.rule && !res.risk ? ACT[res.rule.action] : null
  const top = Math.max(60, 236 - (rules.length - 1) * 58)

  return (
    <div className="eb">
      <style>{CSS}</style>
      <a href="#/games" className="eb-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="eb-head">
        <span className="eb-ico"><Gamepad2 strokeWidth={2} /></span>
        <h1>Build Your EmoBot</h1>
        <Slot className="eb-hero" camera={{ position: [0, 1.5, 6.4], fov: 30 }} target={[0, 1.35, 0]} label="EmoBot бас бармағын көтеріп тұр"><group rotation-y={-0.35}><Robot pose="thumbs" face="joy" shadow={false} /></group></Slot>
        <i className="eb-dash" aria-hidden><b /><b /><b /></i>
      </div>

      <div className="eb-grid">
        <aside className="eb-blocks">
          <h3>Блоктар</h3>
          <div className="eb-pal">
            {PIECES.map(p => (
              <motion.button key={p.id} type="button" className={`eb-piece ${p.cls}`} draggable onDragStart={(e) => { e.dataTransfer.setData('text/emobot', p.id); e.dataTransfer.effectAllowed = 'copy' }}
                onClick={() => usePiece(p.id)} whileHover={{ y: -3, rotate: -1.5 }} whileTap={{ scale: 0.95 }} title={p.hint} aria-label={`${p.label}: ${p.hint}`}>
                <p.icon strokeWidth={2.4} /><b>{p.label}</b>
              </motion.button>
            ))}
          </div>
          <p className="eb-hint">Басып немесе сахнаға сүйреп қос</p>
        </aside>

        <section className={`eb-stage ${drop ? 'drop' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrop(true) }} onDragLeave={() => setDrop(false)} onDrop={(e) => onDrop(e)}>
          <CardScene camera={{ position: [0, 4.6, 13.2], fov: 40 }} target={[0.3, 3.3, 0]} lights={{ intensity: 0.9, env: 0.6 }} label="Код зертханасы: терезе, ұшқан аралдар, жарқыраған тұғыр және планшет ұстаған робот">
            <Lab active={!!hit} />
          </CardScene>
          <div className="eb-prog" style={{ top: `calc(${top} * var(--u))` }}>
            <i className="eb-dot l" /><i className="eb-dot r" />
            <AnimatePresence initial={false}>
              {rules.map((r, i) => (
                <motion.div key={r.id} layout className={`eb-row ${r.id === selId ? 'sel' : ''} ${hit === r.id ? 'hit' : ''}`} initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, x: -40 }}
                  onPointerDown={() => setSel(r.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, r.id)}>
                  <span className="eb-tag if"><Flag strokeWidth={2.4} /><b>{i ? 'ELIF' : 'IF'}</b></span>
                  <span className="eb-body if"><Pick label="Эмоция" value={r.cond} options={Object.fromEntries(EMO_KEYS.map(k => [k, EMO[k][0]]))} onChange={(v) => upd(r.id, 'cond', v)} /></span>
                  <span className="eb-tag then"><Settings strokeWidth={2.4} /><b>THEN</b></span>
                  <span className="eb-body then"><Pick label="Әрекет" value={r.action} options={Object.fromEntries(ACT_KEYS.map(k => [k, ACT[k][0]]))} onChange={(v) => upd(r.id, 'action', v)} /></span>
                  {r.loop !== 'once' && <button type="button" className="eb-loop" onClick={() => usePiece('loop', r.id)} title="Циклды ауыстыру"><RefreshCw strokeWidth={2.6} />{LOOP[r.loop][0]}</button>}
                  {rules.length > 1 && <button type="button" className="eb-del" onClick={() => { setRules(x => x.filter(y => y.id !== r.id)); uiSound('tap') }} aria-label="Ережені өшіру"><X strokeWidth={3} /></button>}
                </motion.div>
              ))}
            </AnimatePresence>
            <button type="button" className="eb-plus" onClick={addRule} disabled={rules.length >= MAX} aria-label="Ереже қосу"><Plus strokeWidth={3} /></button>
            <svg className="eb-arrow" viewBox="0 0 40 20" aria-hidden><path d="M38 10H6M14 3 6 10l8 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <AnimatePresence mode="wait">{res && (
            <motion.div key={res.msg + res.reply} className={`eb-res ${res.rule ? 'ok' : ''} ${res.risk ? 'risk' : ''}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <small>«{res.msg}» → <b>{EMO[res.emo]?.[0] || res.emo}</b></small>
              <p>{res.reply}</p>
            </motion.div>
          )}</AnimatePresence>
        </section>

        <div className="eb-side">
          <section className="eb-py">
            <h3>Python</h3>
            <div className="eb-code">
              <div className="eb-tools"><button type="button" onClick={copy} aria-label="Кодты көшіру">{copied ? <Check strokeWidth={2.6} /> : <Copy strokeWidth={2} />}</button><button type="button" onClick={() => setBig(true)} aria-label="Кодты толық ашу"><Maximize2 strokeWidth={2} /></button></div>
              <pre>{lines.map((l, i) => <div key={i}><em>{i + 1}</em><code>{highlight(l)}</code></div>)}</pre>
            </div>
          </section>
          <section className="eb-prev">
            <h4><b>EmoBot</b> (алдын ала қарау)</h4>
            <Slot className="eb-prev3d" camera={{ position: [0, 1.7, 6.6], fov: 30 }} target={[0, 0.95, 0]} label="EmoBot тұғырда отыр">
              <Platform small active={!!pose} scale={0.5} position-y={-0.35} />
              <group position-y={-0.05}><Robot key={pose?.[2] || 'idle'} pose={pose?.[2] || 'sit'} face={pose?.[3] || 'calm'} shadow={false} scale={0.92} /></group>
              <Waves on={!!pose} />
            </Slot>
            <form className="eb-test" onSubmit={(e) => { e.preventDefault(); run() }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ботқа жаз немесе бос қалдыр" aria-label="Тексеретін сөз" maxLength={200} />
              <button><Play strokeWidth={2.2} />Сынап көру</button>
            </form>
          </section>
        </div>
      </div>

      <AnimatePresence>{big && (
        <Overlay className="eb-modal-wrap">
          <motion.div className="eb-modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setBig(false)}>
            <motion.div className="eb-code big" initial={{ scale: 0.94 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Python коды">
              <div className="eb-tools"><button type="button" onClick={copy} aria-label="Кодты көшіру">{copied ? <Check strokeWidth={2.6} /> : <Copy strokeWidth={2} />}</button><button type="button" onClick={() => setBig(false)} aria-label="Жабу"><X strokeWidth={2.4} /></button></div>
              <pre>{['def emobot(emotion):', ...lines.map(l => '    ' + l), '    else:', "        say('Мен тыңдап тұрмын')"].map((l, i) => <div key={i}><em>{i + 1}</em><code>{highlight(l)}</code></div>)}</pre>
            </motion.div>
          </motion.div>
        </Overlay>
      )}</AnimatePresence>
    </div>
  )
}

const CSS = `
.eb { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); position: relative; font-family: var(--ff-text); }
.eb-back { display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); height: calc(44 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(16 * var(--u)); margin: calc(-34 * var(--u)) 0 0 calc(10 * var(--u)); border-radius: 999px; border: 1.5px solid #D3E9F6; background: rgba(255,255,255,.55); font-size: calc(20 * var(--u)); color: #2282B8; font-weight: 500; } .eb-back svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.eb-head { position: relative; display: flex; align-items: center; gap: calc(24 * var(--u)); margin: calc(30 * var(--u)) 0 0 calc(10 * var(--u)); height: calc(80 * var(--u)); }
.eb-ico { width: calc(76 * var(--u)); height: calc(76 * var(--u)); border-radius: calc(22 * var(--u)); display: grid; place-items: center; background: linear-gradient(180deg, #EEF8FF, #D0EDFF); box-shadow: 0 calc(10 * var(--u)) calc(24 * var(--u)) calc(-10 * var(--u)) rgba(60, 162, 220,.5), inset 0 2px 0 #fff; color: #45A6E0; } .eb-ico svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
.eb-head h1 { margin: 0; font-family: var(--ff-display); font-weight: 800; font-size: calc(56 * var(--u)); color: #12242E; letter-spacing: -.01em; }
.eb-hero { position: absolute; left: calc(560 * var(--u)); top: calc(-138 * var(--u)); width: calc(270 * var(--u)); height: calc(270 * var(--u)); z-index: 2; }
.eb-dash { position: absolute; left: calc(800 * var(--u)); top: calc(-90 * var(--u)); width: calc(48 * var(--u)); height: calc(48 * var(--u)); } .eb-dash b { position: absolute; left: 0; bottom: 0; width: calc(5 * var(--u)); height: calc(26 * var(--u)); border-radius: 9px; background: #8EE0FF; transform-origin: bottom center; animation: ebDash 1.6s ease-in-out infinite; } .eb-dash b:nth-child(1) { transform: rotate(20deg); } .eb-dash b:nth-child(2) { transform: rotate(55deg); left: calc(12 * var(--u)); } .eb-dash b:nth-child(3) { transform: rotate(90deg); left: calc(22 * var(--u)); bottom: calc(-6 * var(--u)); }
@keyframes ebDash { 50% { opacity: .35 } }
.eb-grid { display: grid; grid-template-columns: calc(200 * var(--u)) minmax(0, 1fr) calc(346 * var(--u)); gap: calc(12 * var(--u)); margin-top: calc(34 * var(--u)); height: calc(656 * var(--u)); }
.eb-blocks, .eb-py, .eb-prev { border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.6); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(20 * var(--u)) calc(50 * var(--u)) calc(-36 * var(--u)) rgba(60, 144, 190,.35); }
.eb-blocks { padding: calc(26 * var(--u)) calc(22 * var(--u)); display: flex; flex-direction: column; min-width: 0; }
.eb-blocks h3, .eb-py h3 { margin: 0; font-family: var(--ff-display); font-size: calc(26 * var(--u)); font-weight: 800; color: #12242E; }
.eb-pal { display: flex; flex-direction: column; gap: calc(40 * var(--u)); margin-top: calc(50 * var(--u)); }
.eb-piece { --c1: #5BE3B4; --c2: #22BC88; position: relative; width: calc(136 * var(--u)); height: calc(102 * var(--u)); border-radius: calc(16 * var(--u)); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(2 * var(--u)); color: #fff; cursor: grab; background: linear-gradient(180deg, var(--c1), var(--c2)); box-shadow: inset 0 calc(4 * var(--u)) 0 rgba(255,255,255,.45), inset 0 calc(-7 * var(--u)) 0 rgba(0,0,0,.12), 0 calc(14 * var(--u)) calc(22 * var(--u)) calc(-10 * var(--u)) var(--c2); }
.eb-piece::after { content: ''; position: absolute; right: calc(-20 * var(--u)); top: 50%; width: calc(34 * var(--u)); height: calc(38 * var(--u)); transform: translateY(-50%); border-radius: 50%; background: linear-gradient(180deg, var(--c1), var(--c2)); box-shadow: inset calc(-4 * var(--u)) 0 0 rgba(0,0,0,.08); }
.eb-piece::before { content: ''; position: absolute; left: 50%; bottom: calc(-16 * var(--u)); width: calc(34 * var(--u)); height: calc(26 * var(--u)); transform: translateX(-50%); border-radius: 0 0 50% 50%; background: var(--c2); }
.eb-piece.loop::before { display: none; }
.eb-piece.then { --c1: #9BD8FF; --c2: #59B6F0; } .eb-piece.loop { --c1: #7CBEFF; --c2: #3E86EE; }
.eb-piece svg { width: calc(34 * var(--u)); height: calc(34 * var(--u)); filter: drop-shadow(0 2px 2px rgba(0,0,0,.15)); } .eb-piece b { position: relative; z-index: 1; font-family: var(--ff-display); font-size: calc(30 * var(--u)); font-weight: 900; text-shadow: 0 2px 3px rgba(0,0,0,.15); }
.eb-hint { margin: auto 0 0; font-size: calc(15 * var(--u)); color: #859AA6; line-height: 1.3; }
.eb-stage { position: relative; border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #DEEDF7, #CBE0EE); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); transition: box-shadow .2s; }
.eb-stage.drop { box-shadow: 0 0 0 4px #8BD3FF, 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); }
.eb-prog { position: absolute; z-index: 2; left: calc(28 * var(--u)); right: calc(28 * var(--u)); padding: calc(14 * var(--u)) calc(14 * var(--u)) calc(44 * var(--u)); border: calc(3 * var(--u)) solid rgba(255,255,255,.9); border-top-color: transparent; border-radius: 0 0 calc(30 * var(--u)) calc(30 * var(--u)); display: flex; flex-direction: column; gap: calc(14 * var(--u)); transition: top .35s; }
.eb-dot { position: absolute; top: calc(52 * var(--u)); width: calc(24 * var(--u)); height: calc(24 * var(--u)); border-radius: 50%; background: #E8F6FF; border: calc(4 * var(--u)) solid #fff; box-shadow: 0 0 0 calc(3 * var(--u)) #B3E2FF, 0 0 12px #A0DBFF; } .eb-dot.l { left: calc(-14 * var(--u)); } .eb-dot.r { right: calc(-14 * var(--u)); }
.eb-row { position: relative; display: flex; align-items: center; height: calc(92 * var(--u)); filter: drop-shadow(0 calc(10 * var(--u)) calc(12 * var(--u)) rgba(50, 127, 170,.25)); }
.eb-row.sel .eb-tag.if { outline: calc(3 * var(--u)) solid rgba(255,255,255,.95); outline-offset: calc(-6 * var(--u)); }
.eb-row.hit { animation: ebHit .5s ease-in-out 3; } @keyframes ebHit { 50% { transform: scale(1.03); filter: drop-shadow(0 0 18px #7BCCFF) } }
.eb-tag { position: relative; z-index: 2; flex: none; width: calc(96 * var(--u)); height: 100%; border-radius: calc(16 * var(--u)); display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; box-shadow: inset 0 calc(4 * var(--u)) 0 rgba(255,255,255,.45), inset 0 calc(-6 * var(--u)) 0 rgba(0,0,0,.12); }
.eb-tag svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .eb-tag b { font-family: var(--ff-display); font-size: calc(28 * var(--u)); font-weight: 900; text-shadow: 0 2px 3px rgba(0,0,0,.15); }
.eb-tag::after { content: ''; position: absolute; right: calc(-16 * var(--u)); top: 50%; width: calc(30 * var(--u)); height: calc(34 * var(--u)); transform: translateY(-50%); border-radius: 50%; background: inherit; }
.eb-tag.if { background: linear-gradient(180deg, #5BE3B4, #22BC88); } .eb-tag.then { margin-left: calc(-12 * var(--u)); background: linear-gradient(180deg, #9BD8FF, #59B6F0); }
.eb-body { position: relative; z-index: 1; flex: 1 1 0; min-width: 0; height: calc(78 * var(--u)); margin-left: calc(-10 * var(--u)); padding: 0 calc(12 * var(--u)) 0 calc(24 * var(--u)); display: flex; align-items: center; border-radius: 0 calc(16 * var(--u)) calc(16 * var(--u)) 0; box-shadow: inset 0 calc(4 * var(--u)) 0 rgba(255,255,255,.4), inset 0 calc(-6 * var(--u)) 0 rgba(0,0,0,.1); }
.eb-body.if { background: linear-gradient(180deg, #7EEBC4, #3DCB98); } .eb-body.then { background: linear-gradient(180deg, #7DBBFF, #4A8EF2); }
.eb-pick { position: relative; min-width: 0; } .eb-pick > button { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); max-width: 100%; height: calc(50 * var(--u)); padding: 0 calc(12 * var(--u)) 0 calc(16 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.95); color: #12242E; font-size: calc(19 * var(--u)); font-weight: 500; white-space: nowrap; overflow: hidden; box-shadow: 0 2px 6px rgba(30, 82, 110,.15); } .eb-pick > button svg { flex: none; width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.eb-menu { position: absolute; left: 0; top: calc(100% + 6px); z-index: 20; min-width: 190px; padding: 6px; border-radius: 14px; background: #fff; box-shadow: 0 18px 40px -14px rgba(40, 117, 160,.5); }
.eb-menu button { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 8px 10px; border-radius: 9px; font-size: 14px; color: #273B46; text-align: left; } .eb-menu button:hover { background: #EDF8FF; } .eb-menu svg { width: 15px; height: 15px; color: #22A060; }
.eb-loop { position: absolute; z-index: 3; right: calc(8 * var(--u)); top: calc(-16 * var(--u)); display: inline-flex; align-items: center; gap: 5px; height: calc(30 * var(--u)); padding: 0 calc(12 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(14 * var(--u)); font-weight: 700; background: linear-gradient(180deg, #7CBEFF, #3E86EE); box-shadow: 0 4px 10px -4px #3E86EE; } .eb-loop svg { width: calc(15 * var(--u)); height: calc(15 * var(--u)); }
.eb-del { position: absolute; z-index: 3; left: calc(-12 * var(--u)); top: calc(-12 * var(--u)); width: calc(28 * var(--u)); height: calc(28 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: #fff; color: #E5486F; box-shadow: 0 3px 8px rgba(40, 90, 120,.25); opacity: 0; transition: opacity .15s; } .eb-row:hover .eb-del, .eb-row.sel .eb-del { opacity: 1; } .eb-del svg { width: 60%; height: 60%; }
.eb-plus { position: absolute; left: 50%; bottom: calc(-24 * var(--u)); transform: translateX(-50%); width: calc(46 * var(--u)); height: calc(46 * var(--u)); border-radius: calc(12 * var(--u)); display: grid; place-items: center; background: #fff; color: #57B7F0; border: calc(3 * var(--u)) solid #BBE5FF; box-shadow: 0 0 14px rgba(140, 211, 255,.8); } .eb-plus:disabled { opacity: .5; } .eb-plus svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.eb-arrow { position: absolute; left: calc(50% + 28 * var(--u)); bottom: calc(-12 * var(--u)); width: calc(40 * var(--u)); color: #fff; }
.eb-side { display: flex; flex-direction: column; gap: calc(10 * var(--u)); min-width: 0; }
.eb-py { padding: calc(24 * var(--u)) calc(10 * var(--u)) calc(10 * var(--u)); } .eb-py h3 { padding-left: calc(14 * var(--u)); }
.eb-code { position: relative; margin-top: calc(14 * var(--u)); height: calc(158 * var(--u)); border-radius: calc(20 * var(--u)); background: linear-gradient(180deg, #23424E, #1B3742); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); overflow: auto; }
.eb-tools { position: absolute; right: calc(12 * var(--u)); top: calc(10 * var(--u)); display: flex; gap: calc(6 * var(--u)); } .eb-tools button { width: calc(34 * var(--u)); height: calc(34 * var(--u)); display: grid; place-items: center; color: #E4F1F6; border-radius: 8px; } .eb-tools button:hover { background: rgba(255,255,255,.1); } .eb-tools svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.eb-code pre { margin: 0; padding: calc(48 * var(--u)) calc(12 * var(--u)) calc(12 * var(--u)) 0; font-family: 'JetBrains Mono', ui-monospace, Consolas, monospace; font-size: calc(19 * var(--u)); line-height: 1.62; color: #F1FBFF; }
.eb-code pre div { display: flex; white-space: pre; } .eb-code em { flex: none; width: calc(44 * var(--u)); padding-right: calc(10 * var(--u)); margin-right: calc(10 * var(--u)); text-align: right; font-style: normal; color: #7CA2B0; border-right: 1px solid rgba(255,255,255,.08); }
.eb-code .tk-k { color: #7FA6FF; } .eb-code .tk-s { color: #FFD66B; } .eb-code .tk-f { color: #F1FBFF; } .eb-code .tk-n { color: #FF9FD8; } .eb-code .tk-c { color: #8DACB8; font-style: italic; }
.eb-prev { position: relative; flex: 1; min-height: 0; padding: calc(22 * var(--u)) calc(18 * var(--u)) calc(16 * var(--u)); display: flex; flex-direction: column; }
.eb-prev h4 { margin: 0 0 0 calc(6 * var(--u)); font-size: calc(20 * var(--u)); font-weight: 400; color: #12242E; } .eb-prev h4 b { font-weight: 800; }
.eb-prev3d { flex: 1; min-height: 0; }
.eb-res { position: absolute; z-index: 3; left: calc(250 * var(--u)); right: calc(22 * var(--u)); bottom: calc(22 * var(--u)); padding: calc(10 * var(--u)) calc(14 * var(--u)); border-radius: calc(16 * var(--u)); background: rgba(255,255,255,.94); box-shadow: 0 10px 26px -14px rgba(50, 127, 170,.55); border-left: 4px solid #B6E3FF; backdrop-filter: blur(8px); }
.eb-res.ok { border-left-color: #2FC795; } .eb-res.risk { border-left-color: #F0476E; }
.eb-res small { display: block; font-size: calc(14 * var(--u)); color: #758A96; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .eb-res small b { color: #2F95CF; } .eb-res p { margin: 3px 0 0; font-size: calc(16 * var(--u)); line-height: 1.35; color: #12242E; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.eb-test { display: flex; flex-direction: column; gap: calc(10 * var(--u)); }
.eb-test input { height: calc(44 * var(--u)); padding: 0 calc(16 * var(--u)); border-radius: calc(14 * var(--u)); border: 1.5px solid #D6E6F0; background: rgba(255,255,255,.9); font-size: calc(17 * var(--u)); outline: none; } .eb-test input:focus { border-color: #7BCCFF; }
.eb-test button { height: calc(62 * var(--u)); border-radius: calc(18 * var(--u)); display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); color: #fff; font-size: calc(24 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(14 * var(--u)) calc(26 * var(--u)) calc(-12 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); } .eb-test button svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); }
.eb-modal { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; padding: 16px; background: rgba(14, 37, 50,.45); backdrop-filter: blur(6px); }
.eb-code.big { --u: 1px; width: min(760px, 100%); height: auto; max-height: 80vh; margin: 0; } .eb-code.big pre { font-size: 18px; padding-bottom: 18px; }
@media (max-width: 1023px) {
  .eb { --u: 1px; } .eb-back { margin: 4px 0 0; height: 36px; font-size: 14px; } .eb-head { margin: 12px 0 0; height: 56px; gap: 12px; } .eb-ico { width: 48px; height: 48px; border-radius: 14px; } .eb-ico svg { width: 28px; height: 28px; } .eb-head h1 { font-size: 24px; }
  .eb-hero { left: auto; right: -14px; top: -62px; width: 92px; height: 92px; } .eb-head h1 { font-size: 22px; } .eb-dash { display: none; }
  .eb-grid { grid-template-columns: minmax(0, 1fr); height: auto; gap: 12px; margin-top: 12px; }
  .eb-blocks { padding: 14px; } .eb-blocks h3, .eb-py h3 { font-size: 18px; } .eb-pal { flex-direction: row; gap: 26px; margin-top: 12px; } .eb-piece { width: 78px; height: 64px; border-radius: 12px; } .eb-piece svg { width: 20px; height: 20px; } .eb-piece b { font-size: 17px; } .eb-piece::after { right: -12px; width: 20px; height: 24px; } .eb-piece::before { bottom: -10px; width: 22px; height: 16px; } .eb-hint { margin-top: 14px; font-size: 12px; }
  .eb-stage { height: 420px; border-radius: 24px; } .eb-prog { left: 8px !important; right: 8px !important; } .eb-prog { left: 10px; right: 10px; padding: 8px 6px 30px; gap: 10px; } .eb-row { height: 56px; } .eb-tag { width: 48px; border-radius: 10px; } .eb-tag svg { width: 16px; height: 16px; } .eb-tag b { font-size: 12px; } .eb-tag::after { right: -9px; width: 16px; height: 20px; } .eb-tag.then { margin-left: -6px; }
  .eb-body { height: 48px; padding: 0 4px 0 12px; margin-left: -6px; } .eb-pick > button { height: 30px; padding: 0 6px 0 8px; font-size: 11.5px; gap: 2px; } .eb-pick > button svg { width: 14px; height: 14px; } .eb-dot { top: 30px; width: 16px; height: 16px; } .eb-dot.l { left: -9px; } .eb-dot.r { right: -9px; }
  .eb-loop { height: 22px; font-size: 11px; top: -11px; } .eb-loop svg { width: 12px; height: 12px; } .eb-del { width: 22px; height: 22px; left: -8px; top: -8px; opacity: 1; } .eb-plus { width: 36px; height: 36px; bottom: -18px; } .eb-plus svg { width: 18px; height: 18px; }
  .eb-py { padding: 14px 8px 8px; } .eb-code { height: 150px; } .eb-code pre { font-size: 13px; padding-top: 40px; } .eb-code em { width: 32px; } .eb-tools button { width: 30px; height: 30px; } .eb-tools svg { width: 18px; height: 18px; }
  .eb-prev { min-height: 420px; padding: 14px; } .eb-prev h4 { font-size: 15px; } .eb-res { left: 70px; right: 10px; bottom: 10px; }  .eb-res small { font-size: 12px; } .eb-res p { font-size: 13px; }
  .eb-test input { height: 42px; font-size: 14px; } .eb-test button { height: 48px; font-size: 17px; } .eb-test button svg { width: 20px; height: 20px; }
}
`

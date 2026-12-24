// F3 · 3D алгоритм және деректер зертханасы: робот-лабиринт, екілік код, сұрыптау, логика, желі, ML (kNN)
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { ArrowUp, RotateCcw, RotateCw, Play, Pause, Trash2, ChevronRight, Repeat, Shuffle, StepForward, StepBack } from 'lucide-react'
import { generateSortSteps, D6_KNN_DATASET, D6_UNLABELED_DATASET, evaluateKnn } from '../../lesson/classPlans'
import { Slot } from '../../three/library/Stage'
import Robot from '../../three/library/Robot'
import { EmotionGem } from '../../three/library/Props'
import { EMOTIONS } from '../../lib/emotions'
import { useInf } from '../../lib/inf'
import { speak, stopSpeaking } from '../../lib/voice'
import { uiSound, haptic, chime, fireworks } from '../../lib/fx'
import { Back } from '../Informatics'

const LABS = [
  { id: 'maze', e: '🤖', t: 'Робот-лабиринт', d: 'Командалар мен циклдер: роботты кристалға жеткіз.', g: '1–6', obj: '2.5.2.1' },
  { id: 'binary', e: '0️⃣', t: 'Екілік код', d: 'Биттерді қосып-өшіріп, санды, он алтылық кодты, ASCII әрпін құрастыр.', g: '5–8' },
  { id: 'sort', e: '📊', t: 'Сұрыптау', d: 'Көпіршікті, таңдау және кірістіру сұрыптауы: [5, 1, 4, 2, 8] жарысы.', g: '10' },
  { id: 'logic', e: '💡', t: 'Логика', d: 'AND, OR, NOT, XOR және ақиқат кестесі.', g: '8' },
  { id: 'net', e: '🌍', t: 'Желі', d: 'Пакет саяхаты, DNS, IP-мекенжай және маска.', g: '9' },
  { id: 'ml', e: '🧠', t: 'ML: kNN және топтау', d: 'D6 Көршілерді тап (Q=(5,5)), мұғалімсіз топтау және эмоция моделі.', g: '10–11' },
]

export default function Labs({ lab }) {
  const { inf, patch, unlock, reward } = useInf()
  const done = (id) => {
    if (inf.labs[id]) return
    const next = { ...inf.labs, [id]: true }
    patch({ labs: next })
    reward({ xp: 20, coins: 8, reason: `Зертхана: ${LABS.find(l => l.id === id).t}` })
    if (Object.keys(next).length >= 3) unlock('lab_3')
  }
  useEffect(() => () => stopSpeaking(), [])
  const resolvedLab = lab === 'knn' ? 'ml' : lab
  const cur = LABS.find(l => l.id === resolvedLab)
  if (!cur) return (
    <>
      <Back />
      <section className="lb-head"><span className="inf-eyebrow">F3 · көрнекі алгоритмдер</span><h1>3D алгоритм зертханасы</h1><p className="inf-muted">Абстракт ұғымдарды көзбен көріп, қолмен «ұстап» үйрен. Робот әр қадамды түсіндіреді.</p></section>
      <div className="lb-cards">{LABS.map((l, i) => (
        <motion.a key={l.id} href={`#/inf/lab/${l.id}`} className="lb-card" onClick={() => uiSound('open')} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -4 }}>
          <span className="lb-e">{l.e}</span><b>{l.t} {inf.labs[l.id] && '✅'}</b><small>{l.d}</small><em>{l.g}-сынып{l.obj ? ` · ${l.obj}` : ''}</em>
        </motion.a>
      ))}</div>
    </>
  )
  const P = { onDone: () => done(cur.id), grade: inf.grade }
  return (
    <>
      <Back to="#/inf/lab" label="Зертханалар" />
      <section className="lb-head"><span className="inf-eyebrow">F3 · {cur.g}-сынып{cur.obj ? ` · ${cur.obj}` : ''}</span><h1>{cur.e} {cur.t}</h1></section>
      {cur.id === 'maze' && <Maze {...P} />}
      {cur.id === 'binary' && <Binary {...P} />}
      {cur.id === 'sort' && <Sorting {...P} />}
      {cur.id === 'logic' && <Logic {...P} />}
      {cur.id === 'net' && <Net {...P} />}
      {cur.id === 'ml' && <ML {...P} />}
    </>
  )
}

// =====================================================================
// 1) Робот-лабиринт
// =====================================================================
const LEVELS = [
  { rows: ['S...G'], dir: 1, tip: 'Робот оңға қарап тұр. Неше қадам керек?' },
  { rows: ['S.#', '#.#', '#.G'], dir: 1, tip: 'Бұрылу командаларын қолдан.' },
  { rows: ['S...', '###.', 'G...'], dir: 1, tip: '×3 батырмасы соңғы команданы қайталайды.' },
  { rows: ['S..#', '#.##', '#...', '###G'], dir: 1, tip: 'Жолды алдымен көзбен жүріп шық.' },
  { rows: ['S.###', '#..##', '##..#', '###.G'], dir: 1, tip: 'Баспалдақ! Цикл қолдан: 🔁 [оңға, алға, солға, алға] × 3.' },
]
const D = [[-1, 0], [0, 1], [1, 0], [0, -1]] // 0 жоғары, 1 оң, 2 төмен, 3 сол (жол, баған)
const parse = (rows) => { let s, g; rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') s = [y, x]; if (c === 'G') g = [y, x] })); return { s, g } }
const OPS = { F: { t: 'Алға', icon: ArrowUp }, L: { t: 'Солға', icon: RotateCcw }, R: { t: 'Оңға', icon: RotateCw } }
const flatten = (prog) => prog.flatMap(c => c.op === 'loop' ? Array.from({ length: c.n }, () => flatten(c.body)).flat() : Array(c.n || 1).fill(c.op))

function Maze({ onDone, grade }) {
  const [lv, setLv] = useState(0)
  const L = LEVELS[lv]
  const { s: start, g: goal } = useMemo(() => parse(L.rows), [L])
  const [prog, setProg] = useState([])
  const [open, setOpen] = useState(null) // ашық цикл: { body: [] }
  const [st, setSt] = useState({ p: start, dir: L.dir, face: 'happy', bump: 0 })
  const [running, setRunning] = useState(false)
  const [msg, setMsg] = useState(L.tip)
  const [won, setWon] = useState(false)
  useEffect(() => { setProg([]); setOpen(null); setSt({ p: start, dir: L.dir, face: 'happy', bump: 0 }); setMsg(L.tip); setWon(false) }, [lv]) // eslint-disable-line react-hooks/exhaustive-deps
  const loops = grade >= 3

  const add = (op) => { uiSound('tap'); haptic(6); if (open) setOpen(o => ({ ...o, body: [...o.body, { op }] })); else setProg(p => [...p, { op }]) }
  const times = (n) => { uiSound('pop'); const f = (arr) => arr.length ? [...arr.slice(0, -1), { ...arr[arr.length - 1], n }] : arr; if (open) setOpen(o => ({ ...o, body: f(o.body) })); else setProg(f) }
  const closeLoop = (n) => { if (!open?.body.length) { setOpen(null); return } uiSound('pop'); setProg(p => [...p, { op: 'loop', n, body: open.body }]); setOpen(null) }

  const run = async () => {
    const steps = flatten(prog)
    if (!steps.length || running) return
    if (steps.length > 40) { setMsg('Тым көп қадам (40-тан көп). Циклді тексер.'); return }
    setRunning(true); setWon(false)
    let p = start, dir = L.dir
    setSt({ p, dir, face: 'happy', bump: 0 })
    await wait(350)
    for (const op of steps) {
      if (op === 'L') dir = (dir + 3) % 4
      else if (op === 'R') dir = (dir + 1) % 4
      else {
        const n = [p[0] + D[dir][0], p[1] + D[dir][1]]
        const cell = L.rows[n[0]]?.[n[1]]
        if (!cell || cell === '#') { setSt(x => ({ ...x, face: 'sad', bump: x.bump + 1 })); setMsg('Бам! Алда қабырға. Алгоритмді түзетейік — қай қадамда қателестік?'); haptic([30, 50, 30]); setRunning(false); return }
        p = n
      }
      setSt(x => ({ ...x, p, dir }))
      uiSound('tap')
      await wait(430)
    }
    setRunning(false)
    if (p[0] === goal[0] && p[1] === goal[1]) {
      setWon(true); setSt(x => ({ ...x, face: 'joy' })); chime('win'); fireworks()
      const best = flatten(prog).length, cmds = countCmds(prog)
      setMsg(`Жеттік! ${best} қадам, ${cmds} команда.${cmds < best ? ' Цикл бағдарламаны қысқартты!' : ''}`)
      speak('Жарайсың! Кристалға жеттік!')
      if (lv === LEVELS.length - 1 || lv >= 2) onDone()
    } else { setSt(x => ({ ...x, face: 'wow' })); setMsg('Робот тоқтады, бірақ кристалға жетпеді. Тағы қадам қос.') }
  }
  const cols = Math.max(...L.rows.map(r => r.length)), rws = L.rows.length

  return (
    <div className="lb-grid">
      <section className="inf-card lb-stage">
        <div className="lb-lv">{LEVELS.map((_, i) => <button key={i} className={i === lv ? 'on' : ''} onClick={() => setLv(i)} disabled={running}>{i + 1}</button>)}</div>
        <Slot className="lb-3d" camera={{ position: [0, (1.6 + Math.max(cols, rws) * 0.95) * 0.82, (1.6 + Math.max(cols, rws) * 0.95) * 0.72], fov: 36 }} target={[0, 0, 0.2]} label="Робот-лабиринт">
          <MazeScene rows={L.rows} st={st} goal={goal} />
        </Slot>
        <p className="lb-msg">{msg}</p>
      </section>
      <section className="inf-card lb-prog">
        <b>Бағдарлама</b>
        <div className="lb-code" aria-live="polite">
          {!prog.length && !open && <span className="inf-muted">Төмендегі командаларды бас…</span>}
          {prog.map((c, i) => <Chip key={i} c={c} />)}
          {open && <span className="lb-loop open">🔁 [{open.body.map((c, i) => <Chip key={i} c={c} />)}<i>…</i>]</span>}
        </div>
        <div className="lb-ops">
          {Object.entries(OPS).map(([k, o]) => <button key={k} onClick={() => add(k)} disabled={running}><o.icon size={22} />{o.t}</button>)}
          <button onClick={() => times(2)} disabled={running}>×2</button>
          <button onClick={() => times(3)} disabled={running}>×3</button>
          {loops && (!open ? <button onClick={() => { uiSound('open'); setOpen({ body: [] }) }} disabled={running}><Repeat size={20} />Цикл</button>
            : <><button className="lb-close" onClick={() => closeLoop(2)}>] ×2</button><button className="lb-close" onClick={() => closeLoop(3)}>] ×3</button></>)}
        </div>
        <div className="inf-row lb-run">
          <button className="inf-btn" onClick={run} disabled={running || !prog.length}><Play size={18} />{running ? 'Жүріп жатыр…' : 'Іске қосу'}</button>
          <button className="inf-btn ghost" onClick={() => { setProg([]); setOpen(null); setSt({ p: start, dir: L.dir, face: 'happy', bump: 0 }); setMsg(L.tip) }} disabled={running}><Trash2 size={18} />Тазалау</button>
        </div>
        {won && lv < LEVELS.length - 1 && <button className="inf-btn lb-next" onClick={() => setLv(lv + 1)}>Келесі деңгей <ChevronRight size={18} /></button>}
        <p className="inf-muted inf-small">Алгоритм — қадамдар реті. Цикл — қайталау. Қате — алгоритмді жақсартуға мүмкіндік.</p>
      </section>
    </div>
  )
}
const wait = (ms) => new Promise(r => setTimeout(r, ms))
const countCmds = (prog) => prog.reduce((a, c) => a + (c.op === 'loop' ? 1 + countCmds(c.body) : 1), 0)
function Chip({ c }) {
  if (c.op === 'loop') return <span className="lb-loop">🔁 [{c.body.map((x, i) => <Chip key={i} c={x} />)}] ×{c.n}</span>
  const O = OPS[c.op]
  return <span className="lb-chip"><O.icon size={15} />{O.t}{c.n > 1 ? ` ×${c.n}` : ''}</span>
}

function MazeScene({ rows, st, goal }) {
  const cols = Math.max(...rows.map(r => r.length)), rws = rows.length
  const at = (y, x) => [(x - (cols - 1) / 2) * 1.1, 0, (y - (rws - 1) / 2) * 1.1]
  const bot = useRef(), shake = useRef(0), lastBump = useRef(st.bump)
  useFrame((_, dt) => {
    const g = bot.current; if (!g) return
    const [tx, , tz] = at(st.p[0], st.p[1])
    g.position.x = THREE.MathUtils.lerp(g.position.x, tx, Math.min(1, dt * 9))
    g.position.z = THREE.MathUtils.lerp(g.position.z, tz, Math.min(1, dt * 9))
    // 0 жоғары (−z), 1 оң (+x), 2 төмен (+z), 3 сол (−x). Робот әдепкіде +z-ке қарайды.
    const target = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][st.dir]
    let d = target - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d))
    g.rotation.y += d * Math.min(1, dt * 10)
    if (st.bump !== lastBump.current) { lastBump.current = st.bump; shake.current = 0.5 }
    if (shake.current > 0) { shake.current -= dt; g.position.x += Math.sin(shake.current * 60) * 0.03 }
  })
  return (
    <group>
      <FitCam cols={cols} rows={rws} />
      {rows.flatMap((r, y) => [...r].map((c, x) => {
        const p = at(y, x)
        return c === '#'
          ? <RoundedBox key={`${y}-${x}`} args={[1, 0.75, 1]} radius={0.14} position={[p[0], 0.28, p[2]]}><meshStandardMaterial color="#4FAEEA" roughness={0.4} /></RoundedBox>
          : <RoundedBox key={`${y}-${x}`} args={[1.02, 0.16, 1.02]} radius={0.06} position={[p[0], -0.08, p[2]]}><meshStandardMaterial color={(x + y) % 2 ? '#FFFFFF' : '#EEF8FF'} roughness={0.6} /></RoundedBox>
      }))}
      <group position={[at(goal[0], goal[1])[0], 0.55, at(goal[0], goal[1])[2]]}><EmotionGem emotion="joy" scale={0.45} /></group>
      <group ref={bot} position={at(st.p[0], st.p[1])}><Robot face={st.face} look={false} shadow={false} scale={0.42} /></group>
    </group>
  )
}

// Камераны панельдің пішініне қарай лабиринтке сыйғызу
function FitCam({ cols, rows }) {
  const { camera, size } = useThree()
  useFrame(() => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), aspect = size.width / Math.max(1, size.height)
    const w = cols * 0.55 + 0.7, h = rows * 0.55 + 1.1
    const d = Math.max(w / (t * aspect), h / t) * 1.05
    camera.position.set(0, d * 0.78, d * 0.63); camera.lookAt(0, 0, 0.15)
  })
  return null
}

// =====================================================================
// 2) Екілік код
// =====================================================================
function Binary({ onDone, grade }) {
  const [bits, setBits] = useState([0, 0, 0, 0, 0, 0, 0, 0])
  const [target, setTarget] = useState(() => 1 + Math.floor(Math.random() * (grade <= 6 ? 31 : 255)))
  const [wins, setWins] = useState(0)
  const n = bits.reduce((a, b, i) => a + b * 2 ** (7 - i), 0)
  const hit = n === target
  useEffect(() => {
    if (!hit) return
    chime('ok'); haptic([10, 20, 10])
    setWins(w => { const k = w + 1; if (k === 3) { onDone(); fireworks() } return k })
  }, [hit]) // eslint-disable-line react-hooks/exhaustive-deps
  const flip = (i) => { uiSound('pop'); haptic(6); setBits(b => b.map((x, j) => j === i ? 1 - x : x)) }
  const next = () => { setTarget(1 + Math.floor(Math.random() * (grade <= 6 ? 31 : 255))); setBits([0, 0, 0, 0, 0, 0, 0, 0]) }
  return (
    <div className="lb-grid">
      <section className="inf-card lb-stage">
        <Slot className="lb-3d lb-bin3d" camera={{ position: [0, 1.6, 7.4], fov: 34 }} target={[0, 0, 0]} label="8 бит">
          <BitsScene bits={bits} onFlip={flip} />
        </Slot>
        <div className="lb-bits">{bits.map((b, i) => <button key={i} className={b ? 'on' : ''} onClick={() => flip(i)} aria-label={`${2 ** (7 - i)} биті ${b ? 'қосулы' : 'өшірулі'}`}><b>{b}</b><small>{2 ** (7 - i)}</small></button>)}</div>
      </section>
      <section className="inf-card lb-prog">
        <div className={`lb-target ${hit ? 'ok' : ''}`}><small>Мақсат</small><b>{target}</b>{hit && <span>✅ Табылды!</span>}</div>
        <div className="lb-vals">
          <div><small>Ондық</small><b>{n}</b></div>
          <div><small>Екілік</small><b>{bits.join('')}</b></div>
          {grade >= 7 && <div><small>Он алтылық</small><b>{n.toString(16).toUpperCase()}</b></div>}
          {grade >= 8 && <div><small>Сегіздік</small><b>{n.toString(8)}</b></div>}
          {grade >= 7 && <div><small>ASCII</small><b>{n >= 32 && n < 127 ? `«${String.fromCharCode(n)}»` : '—'}</b></div>}
        </div>
        <p className="inf-muted inf-small">Әр бит — 2-нің дәрежесі. Қосулы биттердің салмақтарын қос: {bits.map((b, i) => b ? 2 ** (7 - i) : null).filter(Boolean).join(' + ') || '0'} = {n}</p>
        <div className="inf-row lb-run"><button className="inf-btn" onClick={next}><Shuffle size={18} />Жаңа сан</button><span className="inf-pill">{wins} / 3 табылды</span></div>
      </section>
    </div>
  )
}
function BitsScene({ bits, onFlip }) {
  return <group>{bits.map((b, i) => <Bit key={i} on={!!b} x={(i - 3.5) * 0.95} onClick={(e) => { e.stopPropagation(); onFlip(i) }} />)}</group>
}
function Bit({ on, x, onClick }) {
  const ref = useRef()
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return
    g.position.y = THREE.MathUtils.lerp(g.position.y, on ? 0.35 : 0, Math.min(1, dt * 8))
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, on ? Math.PI * 2 : 0, Math.min(1, dt * 6))
  })
  return (
    <group ref={ref} position={[x, 0, 0]}>
      <RoundedBox args={[0.8, 0.8, 0.8]} radius={0.16} onClick={onClick} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        <meshStandardMaterial color={on ? '#3FA8E3' : '#FFFFFF'} emissive={on ? '#5FD0FF' : '#000000'} emissiveIntensity={on ? 0.55 : 0} roughness={0.35} />
      </RoundedBox>
    </group>
  )
}

// =====================================================================
// 3) Сұрыптау жарысы (D5) — Bubble, Selection, Insertion + [5, 1, 4, 2, 8]
// =====================================================================
const D5_PRESET = [5, 1, 4, 2, 8]
const rnd = () => Array.from({ length: 7 }, () => 1 + Math.floor(Math.random() * 9))
function Sorting({ onDone }) {
  const [algo, setAlgo] = useState('bubble')
  const [data, setData] = useState(D5_PRESET)
  const steps = useMemo(() => generateSortSteps(algo, data), [algo, data])
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [guess, setGuess] = useState(null)
  const [score, setScore] = useState({ ok: 0, all: 0 })
  useEffect(() => { setI(0); setGuess(null); setPlaying(false) }, [steps])
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setI(x => {
        if (x >= steps.length - 1) { setPlaying(false); return x }
        setGuess(null)
        return x + 1
      })
    }, 800)
    return () => clearInterval(t)
  }, [playing, steps.length])
  const s = steps[Math.min(i, steps.length - 1)]
  const predict = (v) => {
    if (guess !== null || s.done) return
    const ok = v === s.swap; setGuess(v); setScore(x => ({ ok: x.ok + ok, all: x.all + 1 })); ok ? chime('ok') : uiSound('tap'); haptic(ok ? 8 : [20, 30, 20])
  }
  const stepFwd = () => { setPlaying(false); setGuess(null); setI(x => Math.min(steps.length - 1, x + 1)); uiSound('tap') }
  const stepBack = () => { setPlaying(false); setGuess(null); setI(x => Math.max(0, x - 1)); uiSound('tap') }
  const reset = () => { setPlaying(false); setGuess(null); setI(0); uiSound('tap') }
  const onKey = (e) => {
    if (e.key === ' ') { e.preventDefault(); setPlaying(p => !p) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepFwd() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack() }
    else if (e.key.toLowerCase() === 'r') { e.preventDefault(); reset() }
  }
  useEffect(() => { if (s.done && (score.all >= 3 || algo === 'insertion')) { onDone(); fireworks() } }, [s.done]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lb-grid" tabIndex={0} onKeyDown={onKey} aria-label="Сұрыптау зертханасы: Бос орын — ойнату/кідірту, сол/оң — қадам, R — басынан">
      <section className="inf-card lb-stage">
        <div className="lb-lv">
          {[['bubble', 'Көпіршікті'], ['selection', 'Таңдау'], ['insertion', 'Кірістіру']].map(([k, t]) => (
            <button key={k} className={algo === k ? 'on lb-wide' : 'lb-wide'} onClick={() => setAlgo(k)}>{t}</button>
          ))}
        </div>
        <Slot className="lb-3d" camera={{ position: [0, 2.4, 8.2], fov: 34 }} target={[0, 1.2, 0]} label="Сұрыптау бағаналары">
          <BarsScene step={s} />
        </Slot>
        <p className="lb-msg" role="status">{s.done ? `🎉 Тізім сұрыпталды: [${s.arr.join(', ')}]` : s.note}</p>
      </section>
      <section className="inf-card lb-prog">
        <b>Болжа: {algo === 'insertion' ? 'элемент ығыса ма?' : 'ауыстырамыз ба?'}</b>
        <div className="lb-yn">
          <button onClick={() => predict(true)} disabled={guess !== null || s.done} className={guess !== null && s.swap ? 'ok' : guess === true ? 'bad' : ''}>🔄 Иә</button>
          <button onClick={() => predict(false)} disabled={guess !== null || s.done} className={guess !== null && !s.swap ? 'ok' : guess === false ? 'bad' : ''}>✋ Жоқ</button>
        </div>
        {guess !== null && <p className={guess === s.swap ? 'lb-ok' : 'lb-bad'}>{guess === s.swap ? 'Дұрыс болжадың!' : `Жоқ: ${s.swap ? (algo === 'insertion' ? 'ығыстыру керек' : 'ауыстыру керек') : 'ретімен тұр'}.`}</p>}
        <div className="inf-row lb-run">
          <button className="inf-btn" onClick={() => { if (s.done) setI(0); setPlaying(p => !p) }} aria-label={playing ? 'Кідірту' : 'Ойнату'}>
            {playing ? <><Pause size={18} />Кідірту</> : <><Play size={18} />Ойнату</>}
          </button>
          <button className="inf-btn ghost" onClick={stepBack} disabled={i <= 0} aria-label="Алдыңғы қадам"><StepBack size={18} /></button>
          <button className="inf-btn ghost" onClick={stepFwd} disabled={s.done} aria-label="Келесі қадам"><StepForward size={18} />Қадам</button>
          <button className="inf-btn ghost" onClick={reset} aria-label="Қайта бастау"><RotateCcw size={18} /></button>
        </div>
        <div className="inf-row lb-run">
          <button className="inf-btn ghost" onClick={() => setData(D5_PRESET)}>D5: [5, 1, 4, 2, 8]</button>
          <button className="inf-btn ghost" onClick={() => setData(rnd())}><Shuffle size={18} />Кездейсоқ</button>
        </div>
        <div className="lb-vals">
          <div><small>Салыстыру</small><b>{s.comparisons}</b></div>
          <div><small>Ауыстыру (swap)</small><b>{s.swaps}</b></div>
          <div><small>Ығыстыру (shift)</small><b>{s.shifts}</b></div>
          <div><small>Болжам</small><b>{score.ok}/{score.all}</b></div>
        </div>
        <p className="inf-muted inf-small"><b>Метрикалар:</b> Салыстыру — екі элементті тексеру; Ауыстыру (swap) — Bubble/Selection орын алмастыруы; Ығыстыру (shift/write) — Insertion-да элементті жылжытып кірістіру. Пернетақта: Бос орын (Ойнату/Кідірту), ←/→ (қадам), R (қайта бастау).</p>
      </section>
    </div>
  )
}
function BarsScene({ step }) {
  // Бағаналар мәні бойынша кілттеледі: ауыстырылғанда орнына жылжып барады
  const half = (step.arr.length - 1) / 2
  const items = useMemo(() => { const seen = {}; return step.arr.map((v, idx) => { seen[v] = (seen[v] || 0) + 1; return { key: `${v}-${seen[v]}`, v, idx } }) }, [step])
  return <group>{items.map(it => <BarItem key={it.key} v={it.v} x={(it.idx - half) * 0.95} hot={!step.done && (it.idx === step.j || it.idx === step.k)} />)}</group>
}
function BarItem({ v, x, hot }) {
  const ref = useRef()
  useFrame((_, dt) => { if (ref.current) ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, x, Math.min(1, dt * 7)) })
  const h = 0.3 + v * 0.32
  return (
    <group ref={ref} position={[x, 0, 0]}>
      <RoundedBox args={[0.7, h, 0.7]} radius={0.12} position={[0, h / 2, 0]}><meshStandardMaterial color={hot ? '#FFB547' : '#5BBDF5'} emissive={hot ? '#FF9F1A' : '#000'} emissiveIntensity={hot ? 0.25 : 0} roughness={0.4} /></RoundedBox>
    </group>
  )
}

// =====================================================================
// 4) Логика
// =====================================================================
const GATES = { AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b, NOT: (a) => 1 - a }
const GATE_KK = { AND: 'ЖӘНЕ', OR: 'НЕМЕСЕ', XOR: 'XOR (тек біреуі)', NOT: 'ЕМЕС' }
function Logic({ onDone }) {
  const [g, setG] = useState('AND')
  const [a, setA] = useState(1), [b, setB] = useState(0)
  const [fill, setFill] = useState({})
  const [checked, setChecked] = useState(null)
  const out = GATES[g](a, b)
  const rows = g === 'NOT' ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]]
  useEffect(() => { setFill({}); setChecked(null) }, [g])
  const check = () => {
    const ok = rows.every((r, i) => fill[i] === GATES[g](r[0], r[1] ?? 0))
    setChecked(ok); ok ? (chime('win'), onDone()) : uiSound('tap')
  }
  return (
    <div className="lb-grid">
      <section className="inf-card lb-stage lb-logic">
        <div className="lb-lv">{Object.keys(GATES).map(k => <button key={k} className={g === k ? 'on lb-wide' : 'lb-wide'} onClick={() => setG(k)}>{k}</button>)}</div>
        <div className="lb-circuit">
          <div className="lb-sw">
            <button className={a ? 'on' : ''} onClick={() => { uiSound('toggle'); setA(1 - a) }}>A = {a}</button>
            {g !== 'NOT' && <button className={b ? 'on' : ''} onClick={() => { uiSound('toggle'); setB(1 - b) }}>B = {b}</button>}
          </div>
          <div className="lb-gate">{GATE_KK[g]}</div>
          <motion.div className={`lb-lamp ${out ? 'on' : ''}`} animate={{ scale: out ? [1, 1.12, 1] : 1 }} transition={{ duration: 0.4 }}>💡<small>{out}</small></motion.div>
        </div>
        <p className="lb-msg">{g === 'AND' ? 'Шам екі қосқыш та қосулы болса ғана жанады.' : g === 'OR' ? 'Кемінде біреуі қосулы болса, шам жанады.' : g === 'XOR' ? 'Қосқыштар әртүрлі болғанда ғана жанады.' : 'ЕМЕС кірісті керісінше айналдырады.'}</p>
      </section>
      <section className="inf-card lb-prog">
        <b>Ақиқат кестесін толтыр</b>
        <table className="lb-tt"><thead><tr><th>A</th>{g !== 'NOT' && <th>B</th>}<th>{g}</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className={r[0] === a && (g === 'NOT' || r[1] === b) ? 'cur' : ''}><td>{r[0]}</td>{g !== 'NOT' && <td>{r[1]}</td>}<td><button onClick={() => { setChecked(null); setFill(f => ({ ...f, [i]: f[i] === 1 ? 0 : 1 })) }}>{fill[i] ?? '?'}</button></td></tr>)}</tbody></table>
        <button className="inf-btn" onClick={check}>Тексеру</button>
        {checked !== null && <p className={checked ? 'lb-ok' : 'lb-bad'}>{checked ? 'Кесте дұрыс! 🎉' : 'Бір жолда қате бар — қосқыштармен тексеріп көр.'}</p>}
      </section>
    </div>
  )
}

// =====================================================================
// 5) Желі
// =====================================================================
const HOPS = [['💻', 'Сенің құрылғың', 'Браузерге ayala.kz жаздың'], ['📡', 'Роутер', 'Пакетті интернетке жібереді'], ['📖', 'DNS сервері', 'ayala.kz → 203.0.113.25 (IP)'], ['🖥️', 'Сайт сервері', 'Бетті пакеттермен қайтарады']]
const MASKS = [[24, '255.255.255.0'], [25, '255.255.255.128'], [16, '255.255.0.0']]
function Net({ onDone }) {
  const [hop, setHop] = useState(0)
  const [ip, setIp] = useState('192.168.1.37')
  const [cidr, setCidr] = useState(24)
  const [ans, setAns] = useState('')
  const [res, setRes] = useState(null)
  useEffect(() => { const t = setInterval(() => setHop(h => (h + 1) % HOPS.length), 1600); return () => clearInterval(t) }, [])
  const parts = ip.split('.').map(Number)
  const valid = parts.length === 4 && parts.every(p => Number.isInteger(p) && p >= 0 && p <= 255)
  const num = valid ? parts.reduce((a, p) => a * 256 + p, 0) : 0
  const mask = cidr === 0 ? 0 : (0xFFFFFFFF << (32 - cidr)) >>> 0
  const net = (num & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0
  const str = (n) => [24, 16, 8, 0].map(s => (n >>> s) & 255).join('.')
  const check = () => { const ok = ans.trim() === str(net); setRes(ok); if (ok) { chime('win'); onDone() } else uiSound('tap') }
  return (
    <div className="lb-grid">
      <section className="inf-card lb-stage">
        <b>Пакет саяхаты</b>
        <div className="lb-hops">{HOPS.map((h, i) => <div key={i} className={i === hop ? 'on' : ''}><span>{h[0]}</span><b>{h[1]}</b><small>{h[2]}</small>{i < HOPS.length - 1 && <i>{i === hop ? <motion.em layoutId="pkt">✉️</motion.em> : '→'}</i>}</div>)}</div>
        <p className="lb-msg">DNS — интернеттің «телефон кітапшасы»: атауды IP-мекенжайға айналдырады.</p>
      </section>
      <section className="inf-card lb-prog">
        <b>IP және маска есептеуіші</b>
        <label className="lb-in">IP-мекенжай<input value={ip} onChange={(e) => { setIp(e.target.value); setRes(null) }} /></label>
        <div className="lb-lv">{MASKS.map(([c, m]) => <button key={c} className={cidr === c ? 'on lb-wide' : 'lb-wide'} onClick={() => { setCidr(c); setRes(null) }}>/{c}</button>)}</div>
        <p className="inf-muted inf-small">Маска: {MASKS.find(m => m[0] === cidr)[1]}</p>
        <label className="lb-in">Желі мекенжайы қандай? (өзің есепте)<input value={ans} placeholder="мысалы 192.168.1.0" onChange={(e) => { setAns(e.target.value); setRes(null) }} /></label>
        <button className="inf-btn" onClick={check} disabled={!valid}>Тексеру</button>
        {res !== null && <p className={res ? 'lb-ok' : 'lb-bad'}>{res ? 'Дұрыс!' : 'Әзірге жоқ. Маскада 255 тұрған октеттер сақталады, 0 тұрғандары нөлге айналады.'}</p>}
        {res && valid && <div className="lb-vals"><div><small>Желі</small><b>{str(net)}</b></div><div><small>Таратылым</small><b>{str(bc)}</b></div><div><small>Құрылғылар</small><b>{Math.max(0, 2 ** (32 - cidr) - 2)}</b></div></div>}
      </section>
    </div>
  )
}

// =====================================================================
// 6) ML: k жақын көрші
// =====================================================================
const CLS = ['joy', 'calm', 'anger', 'sadness']
const CENTER = { joy: [0.75, 0.78], calm: [0.25, 0.75], anger: [0.78, 0.22], sadness: [0.22, 0.25] }
function seeded(n) { let x = 7; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280; return Array.from({ length: n }, (_, i) => { const c = CLS[i % 4], [cx, cy] = CENTER[c]; return { x: Math.min(0.97, Math.max(0.03, cx + (r() - 0.5) * 0.42)), y: Math.min(0.97, Math.max(0.03, cy + (r() - 0.5) * 0.42)), c } }) }
function knn(data, p, k, skip = -1) {
  const nb = data.map((d, i) => ({ ...d, i, dist: Math.hypot(d.x - p.x, d.y - p.y) })).filter(d => d.i !== skip).sort((a, b) => a.dist - b.dist).slice(0, k)
  const votes = {}; nb.forEach(d => { votes[d.c] = (votes[d.c] || 0) + 1 })
  return { nb, label: Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0] }
}
function ML({ onDone }) {
  const [mode, setMode] = useState('d6') // d6 | cluster | emotion
  const [d6k, setD6k] = useState(1)
  const [d6q, setD6q] = useState({ x: 5, y: 5 })
  const d6 = useMemo(() => evaluateKnn(d6q, d6k, D6_KNN_DATASET), [d6q, d6k])
  const d6NbIds = new Set(d6.neighbors.map(n => n.id))

  const [data] = useState(() => seeded(36))
  const [k, setK] = useState(3)
  const [q, setQ] = useState({ x: 0.6, y: 0.55 })
  const [acc, setAcc] = useState(null)
  const svg = useRef()
  const r = knn(data, q, k)
  const place = (e) => {
    const b = svg.current.getBoundingClientRect()
    setQ({ x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, 1 - (e.clientY - b.top) / b.height)) })
    uiSound('pop'); setAcc(null)
  }
  const test = () => { const ok = data.filter((d, i) => knn(data, d, k, i).label === d.c).length; setAcc(Math.round(ok / data.length * 100)); onDone(); chime('ok') }
  const X = (v) => v * 300, Y = (v) => (1 - v) * 300
  const SX = (x) => 26 + (x / 10) * 248, SY = (y) => 270 - (y / 8) * 240

  const onD6Key = (e) => {
    if (e.key === '1') { setD6k(1); onDone() }
    else if (e.key === '3') { setD6k(3); onDone() }
    else if (e.key.toLowerCase() === 'r') setD6q({ x: 5, y: 5 })
    else if (e.key === 'ArrowRight') { e.preventDefault(); setD6q(p => ({ ...p, x: Math.min(9.5, +(p.x + 0.5).toFixed(1)) })) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setD6q(p => ({ ...p, x: Math.max(0.5, +(p.x - 0.5).toFixed(1)) })) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setD6q(p => ({ ...p, y: Math.min(7.5, +(p.y + 0.5).toFixed(1)) })) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setD6q(p => ({ ...p, y: Math.max(0.5, +(p.y - 0.5).toFixed(1)) })) }
  }

  return (
    <>
      <div className="lb-lv" style={{ marginBottom: 12 }}>
        <button className={mode === 'd6' ? 'on lb-wide' : 'lb-wide'} onClick={() => { uiSound('tap'); setMode('d6') }}>🎯 D6: Көршілерді тап (Q=(5,5))</button>
        <button className={mode === 'cluster' ? 'on lb-wide' : 'lb-wide'} onClick={() => { uiSound('tap'); setMode('cluster'); onDone() }}>🧩 Мұғалімсіз топтау</button>
        <button className={mode === 'emotion' ? 'on lb-wide' : 'lb-wide'} onClick={() => { uiSound('tap'); setMode('emotion') }}>😊 Эмоция kNN</button>
      </div>

      {mode === 'd6' && (
        <div className="lb-grid" tabIndex={0} onKeyDown={onD6Key} aria-label="D6 Көршілерді тап: 1 немесе 3 — k таңдау, бағыттамалар — Q жылжыту, R — (5,5) қайтару">
          <section className="inf-card lb-stage">
            <svg viewBox="0 0 300 300" className="lb-ml" role="img" aria-label={`D6 kNN: Q=(${d6q.x},${d6q.y}), k=${d6k}, болжам ${d6.prediction}`}>
              <rect width="300" height="300" rx="14" fill="#F6FBFF" />
              {[2, 4, 6, 8].map(g => <line key={'x' + g} x1={SX(g)} y1="20" x2={SX(g)} y2="270" stroke="#DCEFFC" />)}
              {[2, 4, 6].map(g => <line key={'y' + g} x1="26" y1={SY(g)} x2="280" y2={SY(g)} stroke="#DCEFFC" />)}
              {d6.neighbors.map(n => (
                <line key={'d6l' + n.id} x1={SX(d6q.x)} y1={SY(d6q.y)} x2={SX(n.x)} y2={SY(n.y)}
                  stroke={n.label === 'A' ? '#1B6FB8' : '#C2253E'} strokeWidth="2.4" strokeDasharray="5 3" />
              ))}
              {D6_KNN_DATASET.map(pt => {
                const sel = d6NbIds.has(pt.id)
                return (
                  <g key={pt.id}>
                    <circle cx={SX(pt.x)} cy={SY(pt.y)} r={sel ? 11 : 8}
                      fill={pt.label === 'A' ? '#1B6FB8' : '#C2253E'} stroke={sel ? '#FFB000' : '#fff'} strokeWidth={sel ? 3 : 2} />
                    <text x={SX(pt.x)} y={SY(pt.y) - 14} textAnchor="middle" fontSize="11" fontWeight="800" fill="#12242E">{pt.label}({pt.x},{pt.y})</text>
                  </g>
                )
              })}
              <circle cx={SX(d6q.x)} cy={SY(d6q.y)} r="11" fill="#FFF8E1" stroke="#12242E" strokeWidth="2.5" />
              <text x={SX(d6q.x)} y={SY(d6q.y) + 4} textAnchor="middle" fontSize="11" fontWeight="900" fill="#12242E">Q</text>
              <text x="284" y="290" textAnchor="end" fontSize="10" fill="#4A6373">x (1-белгі) →</text>
              <text x="12" y="18" fontSize="10" fill="#4A6373">↑ y (2-белгі)</text>
            </svg>
          </section>
          <section className="inf-card lb-prog">
            <div className="lb-target ok"><small>k={d6k} болжамы</small><b>{d6.prediction} класы</b><span>Q=({d6q.x}, {d6q.y})</span></div>
            <div className="lb-lv">
              <button className={d6k === 1 ? 'on lb-wide' : 'lb-wide'} onClick={() => { uiSound('tap'); setD6k(1); onDone() }}>k = 1</button>
              <button className={d6k === 3 ? 'on lb-wide' : 'lb-wide'} onClick={() => { uiSound('tap'); setD6k(3); onDone() }}>k = 3</button>
              <button className="lb-wide" onClick={() => setD6q({ x: 5, y: 5 })}><RotateCcw size={15} /> Q=(5,5)</button>
            </div>
            <table className="lb-tt">
              <thead><tr><th>Нүкте</th><th>Класс</th><th>Евклид d</th><th>Көрші</th></tr></thead>
              <tbody>
                {d6.ranked.map(pt => (
                  <tr key={pt.id} className={d6NbIds.has(pt.id) ? 'cur' : ''}>
                    <td>({pt.x}, {pt.y})</td><td><b>{pt.label}</b></td><td>{pt.dist.toFixed(2)}</td><td>{d6NbIds.has(pt.id) ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="inf-muted inf-small">Синтетикалық мысал: Q=(5,5) нүктесі үшін Евклид қашықтығымен <b>k=1 → A</b>, ал <b>k=3 → B</b> болжанады. Пернетақта: 1/3 (k), ←↑→↓ (Q жылжыту), R (қалпына келтіру).</p>
          </section>
        </div>
      )}

      {mode === 'cluster' && (
        <section className="inf-card">
          <h2 style={{ fontWeight: 900, marginBottom: 8 }}>Мұғалімсіз оқыту: белгісіз нүктелерді топтау (кластерлеу)</h2>
          <svg viewBox="0 0 300 180" className="lb-ml" style={{ maxWidth: 520 }} role="img" aria-label="Белгісіз нүктелерді 2 кластерге топтау">
            <rect width="300" height="180" rx="14" fill="#F6FBFF" />
            <ellipse cx="86" cy="128" rx="48" ry="34" fill="rgba(27,111,184,.12)" stroke="#1B6FB8" strokeDasharray="4 3" />
            <ellipse cx="226" cy="48" rx="48" ry="34" fill="rgba(15,118,74,.12)" stroke="#0F764A" strokeDasharray="4 3" />
            {D6_UNLABELED_DATASET.map(pt => (
              <circle key={pt.id} cx={24 + (pt.x / 10) * 252} cy={164 - (pt.y / 8.5) * 144} r="7" fill="#4A6373" stroke="#fff" strokeWidth="2" />
            ))}
            <text x="86" y="170" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1B6FB8">1-кластер</text>
            <text x="226" y="96" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0F764A">2-кластер</text>
          </svg>
          <p className="inf-muted inf-small">Бұл көріністе нүктелерде A немесе B класс белгісі жоқ. Модель тек координаттардың жақындығына қарап ортақ топтарды (кластерлерді) табады.</p>
        </section>
      )}

      {mode === 'emotion' && (
        <div className="lb-grid">
          <section className="inf-card lb-stage">
            <svg ref={svg} viewBox="0 0 300 300" className="lb-ml" onClick={place} role="img" aria-label="kNN диаграммасы: басып, жаңа нүкте қой">
              <rect width="300" height="300" rx="14" fill="#F6FBFF" />
              <line x1="150" y1="0" x2="150" y2="300" stroke="#DCEFFC" /><line x1="0" y1="150" x2="300" y2="150" stroke="#DCEFFC" />
              {r.nb.map(d => <line key={'l' + d.i} x1={X(q.x)} y1={Y(q.y)} x2={X(d.x)} y2={Y(d.y)} stroke={EMOTIONS[d.c].color} strokeWidth="1.6" strokeDasharray="4 3" />)}
              {data.map((d, i) => <circle key={i} cx={X(d.x)} cy={Y(d.y)} r="6" fill={EMOTIONS[d.c].color} stroke="#fff" strokeWidth="1.5" />)}
              <motion.circle cx={X(q.x)} cy={Y(q.y)} r="11" fill={EMOTIONS[r.label].light} stroke={EMOTIONS[r.label].dark} strokeWidth="3" animate={{ cx: X(q.x), cy: Y(q.y) }} />
              <text x="296" y="292" textAnchor="end" fontSize="10" fill="#6C8FA6">энергия →</text><text x="6" y="12" fontSize="10" fill="#6C8FA6">↑ жағымдылық</text>
            </svg>
            <div className="lb-legend">{CLS.map(c => <span key={c}><i style={{ background: EMOTIONS[c].color }} />{EMOTIONS[c].kk}</span>)}</div>
          </section>
          <section className="inf-card lb-prog">
            <div className={'lb-target ok'}><small>Модель болжамы</small><b>{EMOTIONS[r.label].emoji} {EMOTIONS[r.label].kk}</b></div>
            <label className="lb-in">k (көршілер саны): {k}<input type="range" min="1" max="9" step="2" value={k} onChange={(e) => { setK(+e.target.value); setAcc(null) }} /></label>
            <button className="inf-btn" onClick={test}>Модель дәлдігін тексеру</button>
            {acc !== null && <p className="lb-ok">Дәлдік (бір-бірлеп тексеру): {acc}%. k-ны өзгертіп, қалай өзгеретінін қара.</p>}
            <p className="inf-muted inf-small">Диаграмманы бас — жаңа синтетикалық мысал пайда болады. Модель оған ең жақын {k} мысалдың көпшілік дауысымен белгі береді.</p>
          </section>
        </div>
      )}
    </>
  )
}

const CSS_LB = `
.lb-head h1 { font-family: var(--ff-display); font-size: clamp(28px, 4vw, 40px); font-weight: 900; color: var(--ink); margin: 4px 0; } .lb-head { margin-bottom: 14px; }
.lb-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.lb-card { display: flex; flex-direction: column; gap: 4px; padding: 18px; border-radius: 24px; background: linear-gradient(180deg, rgba(255,255,255,.9), rgba(255,255,255,.62)); border: 1.5px solid #fff; box-shadow: 0 16px 36px -24px rgba(40,120,180,.5); }
.lb-e { font-size: 38px; } .lb-card b { font-size: 18px; font-weight: 900; color: var(--ink); } .lb-card small { color: var(--muted); font-size: 14px; } .lb-card em { font-style: normal; font-weight: 800; color: #2F8FD0; font-size: 12.5px; margin-top: auto; }
.lb-grid { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.lb-3d { height: 360px; } .lb-bin3d { height: 200px; }
.lb-lv { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; } .lb-lv button { min-width: 40px; height: 38px; padding: 0 10px; border-radius: 12px; background: #F2FAFF; font-weight: 900; color: #2F8FD0; } .lb-lv button.on { background: #2F9BEA; color: #fff; } .lb-wide { padding: 0 14px !important; }
.lb-msg { text-align: center; font-weight: 700; color: var(--ink-2); margin-top: 6px; min-height: 24px; }
.lb-prog { display: flex; flex-direction: column; gap: 12px; }
.lb-code { min-height: 64px; padding: 10px; border-radius: 16px; background: #F6FBFF; box-shadow: inset 0 0 0 1.5px #DDF0FF; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.lb-chip { display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border-radius: 10px; background: #fff; font-weight: 800; font-size: 13.5px; color: #1E78B5; box-shadow: 0 4px 10px -6px rgba(40,120,180,.5); }
.lb-loop { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; padding: 4px 8px; border-radius: 12px; background: #FFF6E0; font-weight: 800; color: #B07A00; } .lb-loop.open { box-shadow: inset 0 0 0 2px #F5B53F; } .lb-loop i { opacity: .5; }
.lb-ops { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; } .lb-ops button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-height: 58px; border-radius: 16px; background: #fff; font-weight: 800; color: var(--ink); box-shadow: inset 0 0 0 2px #DDF0FF; font-size: 15px; } .lb-ops button:active { transform: scale(.96); } .lb-close { background: #FFF6E0 !important; }
.lb-run { justify-content: flex-start; flex-wrap: wrap; } .lb-next { align-self: flex-start; }
.lb-bits { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; } .lb-bits button { display: flex; flex-direction: column; align-items: center; padding: 8px 0; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px #DDF0FF; } .lb-bits button.on { background: #E0F4FF; box-shadow: inset 0 0 0 2px #3FA8E3; } .lb-bits b { font: 900 20px 'JetBrains Mono', Consolas, monospace; } .lb-bits small { font-size: 11px; color: var(--muted); font-weight: 700; }
.lb-target { display: flex; align-items: baseline; gap: 10px; padding: 14px; border-radius: 18px; background: #F2FAFF; } .lb-target small { font-weight: 800; color: var(--muted); } .lb-target b { font-size: 30px; font-weight: 900; color: var(--ink); } .lb-target.ok { background: #EFFFF7; } .lb-target span { font-weight: 800; color: #168A5C; }
.lb-vals { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; } .lb-vals div { padding: 10px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px #E1F1FC; } .lb-vals small { display: block; font-size: 12px; color: var(--muted); font-weight: 700; } .lb-vals b { font: 800 17px 'JetBrains Mono', Consolas, monospace; color: var(--ink); word-break: break-all; }
.lb-yn { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .lb-yn button { height: 56px; border-radius: 16px; background: #fff; font-weight: 800; font-size: 17px; box-shadow: inset 0 0 0 2px #DDF0FF; } .lb-yn button.ok { box-shadow: inset 0 0 0 2.5px #34C38F; background: #EFFFF7; } .lb-yn button.bad { box-shadow: inset 0 0 0 2.5px #FF8A8A; background: #FFF4F4; }
.lb-ok { font-weight: 800; color: #168A5C; } .lb-bad { font-weight: 800; color: #C2702A; }
.lb-logic { min-height: 300px; } .lb-circuit { display: flex; align-items: center; justify-content: space-around; gap: 10px; padding: 30px 0; }
.lb-sw { display: flex; flex-direction: column; gap: 10px; } .lb-sw button { height: 52px; min-width: 96px; border-radius: 16px; font: 900 18px 'JetBrains Mono', Consolas, monospace; background: #fff; box-shadow: inset 0 0 0 2px #DDF0FF; } .lb-sw button.on { background: #2F9BEA; color: #fff; box-shadow: 0 10px 20px -10px #2F9BEA; }
.lb-gate { padding: 18px 16px; border-radius: 18px 50px 50px 18px; background: linear-gradient(180deg, #E8F6FF, #CDEBFF); font-weight: 900; color: #1E78B5; text-align: center; min-width: 110px; }
.lb-lamp { font-size: 56px; display: flex; flex-direction: column; align-items: center; filter: grayscale(1) opacity(.45); transition: filter .3s; } .lb-lamp.on { filter: drop-shadow(0 0 18px #FFD54A); } .lb-lamp small { font: 900 18px 'JetBrains Mono', monospace; }
.lb-tt { width: 100%; border-collapse: separate; border-spacing: 0 6px; text-align: center; font: 800 17px 'JetBrains Mono', Consolas, monospace; } .lb-tt th { color: var(--muted); font-size: 14px; } .lb-tt td { background: #fff; padding: 8px; } .lb-tt td:first-child { border-radius: 12px 0 0 12px; } .lb-tt td:last-child { border-radius: 0 12px 12px 0; } .lb-tt tr.cur td { background: #E0F4FF; }
.lb-tt button { width: 44px; height: 34px; border-radius: 10px; background: #F6FBFF; box-shadow: inset 0 0 0 1.5px #CDEBFF; font: inherit; }
.lb-hops { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 18px 0; } .lb-hops > div { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2px; padding: 14px 6px; border-radius: 18px; background: #F6FBFF; transition: .3s; } .lb-hops > div.on { background: #E0F4FF; box-shadow: inset 0 0 0 2px #7FCBFF; transform: translateY(-3px); }
.lb-hops span { font-size: 34px; } .lb-hops b { font-size: 14px; } .lb-hops small { font-size: 12px; color: var(--muted); } .lb-hops i { position: absolute; right: -12px; top: 30%; z-index: 2; font-style: normal; color: #7FCBFF; font-weight: 900; } .lb-hops em { font-style: normal; font-size: 20px; }
.lb-in { display: flex; flex-direction: column; gap: 6px; font-weight: 800; font-size: 14px; color: var(--ink-2); } .lb-in input[type=text], .lb-in input:not([type]) { height: 46px; border-radius: 14px; border: 1.5px solid #CDEBFF; padding: 0 12px; font: 700 16px 'JetBrains Mono', Consolas, monospace; background: #fff; }
.lb-ml { width: 100%; max-width: 420px; display: block; margin: 0 auto; cursor: crosshair; touch-action: manipulation; }
.lb-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 10px; font-weight: 700; font-size: 14px; } .lb-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
@media (max-width: 900px) { .lb-grid { grid-template-columns: 1fr; } .lb-cards { grid-template-columns: repeat(2, 1fr); } .lb-3d { height: 300px; } }
@media (max-width: 520px) { .lb-cards { grid-template-columns: 1fr; } .lb-hops { grid-template-columns: repeat(2, 1fr); } .lb-hops i { display: none; } .lb-bits b { font-size: 16px; } }
`
if (typeof document !== 'undefined' && !document.getElementById('lb-css')) { const st = document.createElement('style'); st.id = 'lb-css'; st.textContent = CSS_LB; document.head.appendChild(st) }

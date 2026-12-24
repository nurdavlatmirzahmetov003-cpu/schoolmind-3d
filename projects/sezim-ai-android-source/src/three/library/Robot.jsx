// «Orbit» — Ayala AI-дың басты роботы. Макеттегідей: үлкен шлем-бас, күлгін визор, көгілдір жарқыраған көздер,
// құлаққап-құлақ, иілген антенна + қызғылт шар, ақ дене + лаванда жаға, жалбыз жүрек, күлгін қолғап пен аяқ киім.
// Буындары бар толық риг: позалар (сәлем, бас бармақ, планшет, отыру, медитация, кітап оқу, жүгіру…) жұмсақ ауысады.
import { forwardRef, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useRobotTheme, GENDER_LOOK, AGE_LOOK } from './robotTheme'
import { PAL, toy, rubber, neon, veil, visorMat, glowTex, shadowTex, superEllipsoid, heartGeom, tube, gold } from './materials'
import { useSlotEl } from './Stage'
import { pointer } from '../kit'
import { getVoiceLevel } from '../../lib/voice'

const { lerp, clamp } = THREE.MathUtils

// ---------------- Өлшемдер (бірлік: аяқ табаны y=0, бойы ≈ 2.3) ----------------
const HEAD = { w: 0.78, h: 0.56, d: 0.6 }          // шлемнің жарты осьтері
const VISOR = { w: 0.62, h: 0.37, d: 0.34, z: 0.3, y: -0.035, p: 2.8 }
const BODY_Y = 0.7
const NECK_Y = 1.15                                  // бастың айналу нүктесі
const HEAD_Y = 0.5                                  // нүктеден бас ортасына дейін
const SH = { x: 0.43, y: 0.16 }                    // иық (денеге қатысты)
const LU = 0.17, LF = 0.13                           // иық→шынтақ, шынтақ→қол
const HIP = { x: 0.2, y: 0.37 }
const LT = 0.15, LS = 0.13                          // сан, сирақ

// Визор бетіндегі нүктенің z мәні мен көлбеуі — көздер мен ауыз бетке «жабысып» тұруы үшін
function onVisor(x, y) {
  const f = (xx, yy) => {
    const k = 1 - Math.pow(Math.abs(xx / VISOR.w), VISOR.p) - Math.pow(Math.abs((yy) / VISOR.h), VISOR.p)
    return VISOR.z + VISOR.d * Math.pow(Math.max(k, 0), 1 / VISOR.p)
  }
  const e = 0.01, z = f(x, y)
  return { z: z + 0.004, ry: Math.atan2(-(f(x + e, y) - f(x - e, y)) / (2 * e), 1), rx: Math.atan2((f(x, y + e) - f(x, y - e)) / (2 * e), 1) }
}

// ---------------- Позалар ----------------
// R — көрерменнің оң жағындағы қол/аяқ (әлемдік +x), L — сол жақ. Мәндер әр жақтың «өз» координатасында (айна).
const Z3 = [0, 0, 0]
const BASE = {
  body: [0, 0, 0],            // [y ығысу, алға еңкею, бүйірге қисаю]
  head: [0, 0, 0],            // [иілу x, бұрылу y, қисаю z]
  R: { sh: [0, 0, 0.22], el: [0, 0, 0.08], hand: 'fist', hr: Z3 },
  L: { sh: [0, 0, 0.22], el: [0, 0, 0.08], hand: 'fist', hr: Z3 },
  lR: { hip: [0, 0, 0], kn: Z3 },
  lL: { hip: [0, 0, 0], kn: Z3 },
}
const P = (o) => ({ ...BASE, ...o, R: { ...BASE.R, ...o.R }, L: { ...BASE.L, ...o.L }, lR: { ...BASE.lR, ...o.lR }, lL: { ...BASE.lL, ...o.lL } })
export const POSES = {
  stand: P({}),
  wave: P({ R: { sh: [0, 0, 1.78], el: [0, 0, 1.05], hand: 'open' }, head: [0, 0, -0.06], marks: 'R',
    anim: (t, j) => { j.R.el[2] += Math.sin(t * 9) * 0.32; j.R.sh[2] += Math.sin(t * 9 + 0.6) * 0.06 } }),
  thumbs: P({ R: { sh: [-0.85, 0, 0.42], el: [-1.25, 0, -0.1], hand: 'thumb' }, head: [0, 0, -0.07], marks: 'R',
    anim: (t, j) => { j.R.sh[0] += Math.sin(t * 3) * 0.05 } }),
  clipboard: P({ R: { sh: [-0.55, 0, 0.75], el: [-0.85, 0, 0.35], hand: 'fist', hr: [0, -0.4, 0] }, L: { sh: [-0.75, 0, 0.1], el: [-0.9, 0, -0.5], hand: 'point' }, head: [0.05, -0.12, -0.05] }),
  present: P({ R: { sh: [-1.15, 0, 0.42], el: [-0.25, 0, -0.35], hand: 'open', hr: [1.25, 0, 0] }, L: { sh: [-1.15, 0, 0.42], el: [-0.25, 0, -0.35], hand: 'open', hr: [1.25, 0, 0] }, head: [0.12, 0, 0],
    anim: (t, j) => { const k = Math.sin(t * 2) * 0.05; j.R.sh[0] += k; j.L.sh[0] += k } }),
  sit: P({ body: [-0.27, 0, 0], lR: { hip: [-1.42, 0.22, 0] }, lL: { hip: [-1.42, 0.22, 0] }, R: { sh: [0, 0, 0.42] }, L: { sh: [0, 0, 0.42] } }),
  board: P({ R: { sh: [-0.25, 0, 1.45], el: [-0.35, 0, 0.75], hand: 'fist' }, L: { sh: [-1.05, 0, -0.32], el: [-0.75, 0, -0.75], hand: 'point' }, head: [0.02, -0.18, -0.06],
    anim: (t, j) => { j.L.el[0] += Math.sin(t * 3) * 0.08; j.R.sh[2] += Math.sin(t * 1.6) * 0.04 } }),
  invite: P({ body: [0, 0, 0.12], L: { sh: [-0.45, 0, 1.25], el: [-0.2, 0, 0.35], hand: 'open', hr: [0.4, 0, 0] }, R: { sh: [-1.0, 0, -0.55], el: [-0.5, 0, -0.75], hand: 'open', hr: [0.6, 0, 0] }, head: [0.04, -0.25, 0.12], marks: 'L',
    anim: (t, j) => { j.L.sh[2] += Math.sin(t * 2) * 0.06; j.R.el[2] += Math.sin(t * 2 + 1) * 0.08 } }),
  flex: P({ R: { sh: [-0.15, 0, 2.15], el: [-0.2, 0, 1.25], hand: 'fist' }, L: { sh: [0, 0, 0.3] }, head: [0, 0.12, -0.06], marks: 'R',
    anim: (t, j) => { j.R.el[2] += Math.sin(t * 3) * 0.12; j.body[0] += Math.abs(Math.sin(t * 3)) * 0.03 } }),
  heartHands: P({ R: { sh: [-1.05, 0, -0.3], el: [-0.85, 0, -0.85], hand: 'fist', hr: [0, 0, 0.6] }, L: { sh: [-1.05, 0, -0.3], el: [-0.85, 0, -0.85], hand: 'fist', hr: [0, 0, 0.6] }, head: [0.05, 0, 0.08],
    anim: (t, j) => { const k = Math.sin(t * 1.6) * 0.04; j.R.sh[0] += k; j.L.sh[0] += k; j.head[2] += Math.sin(t * 1.2) * 0.05 } }),
  leap: P({ body: [0.42, 0.12, -0.22], R: { sh: [-0.3, 0, 2.35], el: [0, 0, 0.35], hand: 'open' }, L: { sh: [-0.75, 0, 1.05], el: [-0.3, 0, 0.55], hand: 'open' },
    lR: { hip: [-1.0, 0, 0.12], kn: [1.35, 0, 0] }, lL: { hip: [0.45, 0, 0.05], kn: [1.0, 0, 0] }, head: [-0.12, 0.25, 0.05],
    anim: (t, j) => { j.body[0] += Math.sin(t * 2.4) * 0.08; j.R.sh[2] += Math.sin(t * 2.4) * 0.06; j.lR.hip[0] += Math.sin(t * 2.4) * 0.08 } }),
  tuck: P({ body: [-0.27, -0.28, 0], lR: { hip: [-1.42, 0.12, 0] }, lL: { hip: [-1.42, 0.12, 0] },
    R: { sh: [-0.95, 0, 0.3], el: [-0.35, 0, -0.25], hand: 'open', hr: [1.3, 0, 0] }, L: { sh: [-0.95, 0, 0.3], el: [-0.35, 0, -0.25], hand: 'open', hr: [1.3, 0, 0] }, head: [0.1, 0, 0.1],
    anim: (t, j) => { const b = Math.sin(t * 1.1); j.body[1] += b * 0.015; j.head[2] += Math.sin(t * 0.5) * 0.03 } }),
  reach: P({ body: [-0.27, 0, 0], lR: { hip: [-1.42, 0.22, 0] }, lL: { hip: [-1.42, 0.22, 0] }, L: { sh: [0, 0, 0.45] }, R: { sh: [-0.75, 0, 0.95], el: [-0.35, 0, 0.35], hand: 'open', hr: [0.5, 0, 0] }, head: [0.02, 0.18, -0.05],
    anim: (t, j) => { j.R.sh[0] += Math.sin(t * 1.6) * 0.06; j.R.el[2] += Math.sin(t * 1.6 + 0.5) * 0.05 } }),
  cheeks: P({ body: [-0.27, 0.04, 0], lR: { hip: [-1.42, 0.24, 0] }, lL: { hip: [-1.42, 0.24, 0] }, R: { sh: [-0.45, 0, 1.25], el: [-1.6, 0, 0.55], hand: 'open', hr: [0.4, 0, -0.4] }, L: { sh: [-0.45, 0, 1.25], el: [-1.6, 0, 0.55], hand: 'open', hr: [0.4, 0, -0.4] }, head: [0.06, 0, 0],
    anim: (t, j) => { const k = Math.sin(t * 1.2); j.head[2] += k * 0.07; j.R.sh[2] += k * 0.03; j.L.sh[2] -= k * 0.03 } }),
  sitCheer: P({ body: [-0.27, 0, 0], lR: { hip: [-1.42, 0.26, 0] }, lL: { hip: [-1.42, 0.26, 0] }, R: { sh: [-0.25, 0, 2.05], el: [0, 0, 0.55], hand: 'open' }, L: { sh: [-0.25, 0, 2.05], el: [0, 0, 0.55], hand: 'open' }, head: [-0.06, 0, 0],
    anim: (t, j) => { const k = Math.sin(t * 5); j.R.el[2] += k * 0.25; j.L.el[2] -= k * 0.25; j.body[0] += Math.abs(Math.sin(t * 2.5)) * 0.03 } }),
  teach: P({ R: { sh: [-0.2, 0, 2.15], el: [0, 0, 1.15], hand: 'point' }, L: { sh: [-0.95, 0, 0.32], el: [-0.85, 0, -0.55], hand: 'fist', hr: [0, -0.3, 0] }, head: [0, -0.08, -0.05], marks: 'R',
    anim: (t, j) => { j.R.el[2] += Math.sin(t * 2.2) * 0.08; j.R.sh[2] += Math.sin(t * 2.2 + 0.5) * 0.03 } }),
  sitThumbs: P({ body: [-0.27, 0, 0], lR: { hip: [-1.42, 0.24, 0] }, lL: { hip: [-1.42, 0.24, 0] }, R: { sh: [-0.85, 0, 0.42], el: [-1.25, 0, -0.1], hand: 'thumb' }, L: { sh: [-0.9, 0, 0.42], el: [-0.95, 0, -0.45], hand: 'fist', hr: [0, -0.4, 0] }, head: [0, 0.1, -0.06], marks: 'R',
    anim: (t, j) => { j.R.sh[0] += Math.sin(t * 3) * 0.05 } }),
  power: P({ R: { sh: [0.1, 0, 0.72], el: [0, 0, -1.35], hand: 'fist' }, L: { sh: [0.1, 0, 0.72], el: [0, 0, -1.35], hand: 'fist' }, lR: { hip: [0, 0, 0.16] }, lL: { hip: [0, 0, 0.16] }, head: [-0.04, 0, 0],
    anim: (t, j) => { j.body[0] += Math.sin(t * 1.6) * 0.012 } }),
  open: P({ R: { sh: [-0.2, 0, 1.05], el: [-0.1, 0, 0.45], hand: 'open', hr: [0.3, 0, 0] }, L: { sh: [-0.2, 0, 1.05], el: [-0.1, 0, 0.45], hand: 'open', hr: [0.3, 0, 0] }, lR: { hip: [0, 0, 0.06] }, lL: { hip: [0, 0, 0.06] }, head: [-0.05, 0, 0],
    anim: (t, j) => { const k = Math.sin(t * 1.4) * 0.08; j.R.sh[2] += k; j.L.sh[2] += k } }),
  mini: P({ R: { sh: [-0.2, 0, 1.15], el: [0, 0, 0.5], hand: 'fist' }, L: { sh: [-0.2, 0, 1.15], el: [0, 0, 0.5], hand: 'fist' },
    anim: (t, j) => { const k = Math.sin(t * 5) * 0.18; j.R.sh[2] += k; j.L.sh[2] -= k } }),
  sitWave: P({ body: [-0.27, 0, 0], lR: { hip: [-1.42, 0.28, 0] }, lL: { hip: [-1.42, 0.28, 0] }, L: { sh: [0, 0, 0.45] }, R: { sh: [0, 0, 1.75], el: [0, 0, 1.0], hand: 'open' }, head: [0, 0, -0.06], marks: 'R',
    anim: (t, j) => { j.R.el[2] += Math.sin(t * 8) * 0.3 } }),
  meditate: P({ body: [-0.3, 0, 0], lR: { hip: [-1.5, 0.62, 0], kn: [0, 0, -2.25] }, lL: { hip: [-1.48, 0.62, 0], kn: [0, 0, -2.25] },
    R: { sh: [-0.35, 0, 0.62], el: [-0.55, 0, 0.25], hand: 'open', hr: [1.6, 0, 0] }, L: { sh: [-0.35, 0, 0.62], el: [-0.55, 0, 0.25], hand: 'open', hr: [1.6, 0, 0] }, head: [0.06, 0, 0],
    anim: (t, j) => { const b = Math.sin(t * 1.1); j.body[0] += 0.05 + b * 0.04 } }),
  read: P({ body: [-0.27, 0.05, 0], lR: { hip: [-1.42, 0.24, 0] }, lL: { hip: [-1.42, 0.24, 0] },
    R: { sh: [-1.0, 0, 0.3], el: [-0.75, 0, -0.55], hand: 'fist' }, L: { sh: [-1.0, 0, 0.3], el: [-0.75, 0, -0.55], hand: 'fist' }, head: [0.2, 0, 0], book: true,
    anim: (t, j) => { j.head[1] += Math.sin(t * 0.8) * 0.12 } }),
  run: P({ body: [0, 0.14, 0], R: { hand: 'fist' }, L: { hand: 'fist' }, head: [-0.06, 0, 0],
    anim: (t, j) => {
      const w = t * 7.5, s = Math.sin(w)
      j.body[0] += Math.abs(Math.cos(w)) * 0.07
      j.R.sh[0] = -s * 0.85; j.L.sh[0] = s * 0.85; j.R.el[0] = -1.25; j.L.el[0] = -1.25; j.R.sh[2] = 0.18; j.L.sh[2] = 0.18
      j.lR.hip[0] = s * 0.75; j.lL.hip[0] = -s * 0.75
      j.lR.kn[0] = Math.max(0, s) * 1.25; j.lL.kn[0] = Math.max(0, -s) * 1.25
    } }),
  cheer: P({ R: { sh: [0, 0, 2.7], el: [0, 0, 0.3], hand: 'open' }, L: { sh: [0, 0, 2.7], el: [0, 0, 0.3], hand: 'open' }, head: [-0.12, 0, 0],
    anim: (t, j) => { const k = Math.sin(t * 8) * 0.18; j.R.sh[2] += k; j.L.sh[2] -= k; j.body[0] += Math.abs(Math.sin(t * 4)) * 0.08 } }),
  no: P({ R: { sh: [0, 0, 0.3] }, L: { sh: [0, 0, 0.3] }, anim: (t, j) => { j.head[1] += Math.sin(t * 13) * 0.32; j.head[0] += 0.06 } }),
  peek: P({ head: [-0.08, 0, 0.14], R: { sh: [0, 0, 0.35] }, L: { sh: [0, 0, 0.35] }, anim: (t, j) => { j.head[2] += Math.sin(t * 2) * 0.05 } }),
  think: P({ L: { sh: [-1.1, 0, 0.1], el: [-1.9, 0, -0.55], hand: 'point' }, head: [-0.05, 0.15, 0.14] }),
}
export const POSE_KEYS = Object.keys(POSES)

// Көз/ауыз жиыны (макеттегі мимикалар)
export const FACES = {
  pill: { eyes: 'pill', mouth: 'smile' },    // кіру беті: тік сопақ көздер
  happy: { eyes: 'arc', mouth: 'smile' },    // ^^ (басты бет, көмекшілер)
  joy: { eyes: 'arc', mouth: 'grin' },
  calm: { eyes: 'closed', mouth: 'smile' },  // медитация
  love: { eyes: 'heart', mouth: 'smile' },
  wow: { eyes: 'round', mouth: 'o' },
  sad: { eyes: 'sad', mouth: 'sad' },
  sleepy: { eyes: 'line', mouth: 'flat' },
  wink: { eyes: 'wink', mouth: 'smile' },
  angry: { eyes: 'angry', mouth: 'flat' },
}

const cloneJ = (p) => ({ body: [...p.body], head: [...p.head], R: { sh: [...p.R.sh], el: [...p.R.el] }, L: { sh: [...p.L.sh], el: [...p.L.el] }, lR: { hip: [...p.lR.hip], kn: [...p.lR.kn] }, lL: { hip: [...p.lL.hip], kn: [...p.lL.kn] } })
const lerpArr = (a, b, k) => { for (let i = 0; i < a.length; i++) a[i] = lerp(a[i], b[i], k) }

/**
 * <Robot pose="wave" face="pill" talking look hold={{ R: <Clipboard/> }} />
 * pose: POSES кілті · face: FACES кілті · hold: { R, L } қолдағы зат · head: басқа киілетін зат · accent: қолғап/аяқ киім түсі
 */
const sleeveMat = (c) => toy(c, { roughness: 0.7, sheen: 0.4, sheenRoughness: 0.45, sheenColor: new THREE.Color('#C2E8FF') })
export default function Robot({ pose = 'stand', face = 'happy', talking = false, look = true, idle = true, hold = {}, headwear = null, front = null, accent: accentProp, shell: shellProp, eye = PAL.cyan, onPoke, jumpKey = 0, shadow = true, headOnly = false, headScale: headProp, antenna = true, antennaTip = 'ball', cuffs = null, shoe = null, sleeves = null, legs = true, arms = true, tip: tipProp, chest: chestProp, ...props }) {
  const slot = useSlotEl()
  // Жыныс/жас тақырыбы: props берілмесе — профильге сай (ұл: ашық көк, жүрексіз; кіші жас: үлкен басты)
  const th = useRobotTheme(), gl = GENDER_LOOK[th.gender], al = AGE_LOOK[th.age]
  const accent = accentProp ?? gl.accent, shell = shellProp ?? gl.shell, tip = tipProp ?? gl.tip, headScale = headProp ?? al.headScale
  const chest = chestProp ?? (accentProp ? 'heart' : gl.chest), collar = accentProp ? PAL.lav : gl.collar
  const root = useRef(), bodyG = useRef(), headG = useRef(), eyesG = useRef(), mouthG = useRef(), ant = useRef(), antBall = useRef(), marks = useRef(), heart = useRef()
  const arm = { R: { sh: useRef(), el: useRef(), hand: useRef() }, L: { sh: useRef(), el: useRef(), hand: useRef() } }
  const leg = { R: { hip: useRef(), hipX: useRef(), kn: useRef() }, L: { hip: useRef(), hipX: useRef(), kn: useRef() } }
  const target = POSES[pose] || POSES.stand
  const J = useRef(cloneJ(target))
  const st = useRef({ blink: 0, next: 1.5, lx: 0, ly: 0, jump: 0, poke: 0, antV: 0, antA: 0, faceT: 0 })
  const [poked, setPoked] = useState(false)
  useEffect(() => { if (jumpKey) st.current.jump = 1 }, [jumpKey])
  useEffect(() => { st.current.faceT = 1 }, [face])
  const shownFace = FACES[poked ? 'love' : face] || FACES.happy

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const t = state.clock.elapsedTime, s = st.current
    // 1) Позаға жұмсақ ауысу + позаның өз қимылы
    const goal = cloneJ(target)
    target.anim?.(t, goal)
    const k = 1 - Math.pow(0.0008, dt)   // кадр жиілігіне тәуелсіз тегістеу
    const j = J.current
    lerpArr(j.body, goal.body, k); lerpArr(j.head, goal.head, k)
    for (const side of ['R', 'L']) { lerpArr(j[side].sh, goal[side].sh, k); lerpArr(j[side].el, goal[side].el, k) }
    for (const side of ['lR', 'lL']) { lerpArr(j[side].hip, goal[side].hip, k); lerpArr(j[side].kn, goal[side].kn, k) }

    // 2) Тыныс, қалқу, секіру
    s.jump = Math.max(0, s.jump - dt * 2.2)
    const hop = Math.sin(s.jump * Math.PI) * 0.4
    const breathe = idle ? Math.sin(t * 2.1) : 0
    if (root.current) root.current.position.y = j.body[0] + hop
    if (bodyG.current) {
      bodyG.current.rotation.x = j.body[1]; bodyG.current.rotation.z = j.body[2]
      bodyG.current.scale.set(1 + breathe * 0.008, 1 + breathe * 0.012, 1 + breathe * 0.008)
    }
    if (heart.current) heart.current.scale.setScalar(1 + Math.max(0, Math.sin(t * 2.6)) ** 6 * 0.08)

    // 3) Қол-аяқ буындары
    for (const side of ['R', 'L']) {
      const a = arm[side], v = j[side]
      a.sh.current?.rotation.set(v.sh[0], v.sh[1], v.sh[2])
      a.el.current?.rotation.set(v.el[0], v.el[1], v.el[2])
    }
    for (const side of ['R', 'L']) {
      const l = leg[side], v = j['l' + side]
      if (l.hip.current) l.hip.current.rotation.y = v.hip[1]
      l.hipX.current?.rotation.set(v.hip[0], 0, v.hip[2])
      l.kn.current?.rotation.set(v.kn[0], v.kn[1], v.kn[2])
    }

    // 4) Курсорға қарау (экрандағы слоттың орнына қатысты)
    let tx = Math.sin(t * 0.45) * 0.25, ty = Math.sin(t * 0.33) * 0.1
    const el = slot?.current
    if (look && el && performance.now() - pointer.t < 6000) {
      const r = el.getBoundingClientRect()
      tx = clamp((pointer.x - (r.left + r.width / 2)) / Math.max(innerWidth * 0.45, 1), -1, 1)
      ty = clamp((pointer.y - (r.top + r.height * 0.35)) / Math.max(innerHeight * 0.5, 1), -1, 1)
    }
    s.lx = lerp(s.lx, tx, 1 - Math.pow(0.02, dt)); s.ly = lerp(s.ly, ty, 1 - Math.pow(0.02, dt))
    if (headG.current) {
      headG.current.rotation.x = j.head[0] + s.ly * 0.22 + (talking ? Math.sin(t * 6) * 0.02 : 0)
      headG.current.rotation.y = j.head[1] + s.lx * 0.5
      headG.current.rotation.z = j.head[2] - s.lx * 0.05
    }
    if (eyesG.current) { eyesG.current.position.x = s.lx * 0.035; eyesG.current.position.y = -s.ly * 0.02 }

    // 5) Жыпылықтау + мимика ауысқандағы «секіріс»
    s.next -= dt
    if (s.next <= 0) { s.blink = 0.16; s.next = 2.2 + Math.random() * 3.2 }
    s.blink = Math.max(0, s.blink - dt)
    s.faceT = Math.max(0, s.faceT - dt * 3.5)
    if (eyesG.current) {
      const blink = s.blink > 0 ? Math.max(0.1, Math.abs(Math.cos((s.blink / 0.16) * Math.PI))) : 1
      const pop = 1 + Math.sin(s.faceT * Math.PI) * 0.22
      eyesG.current.scale.set(pop, pop * blink, 1)
    }
    // 6) Сөйлегенде ауыз
    if (mouthG.current) {
      const lvl = talking ? (getVoiceLevel() || 0.25 + Math.abs(Math.sin(t * 12)) * 0.45) : 0
      mouthG.current.scale.set(1 + lvl * 0.15, talking ? 0.35 + lvl * 1.4 : 1, 1)
    }
    // 7) Антенна — серіппе
    if (ant.current) {
      const force = -(s.antA) * 40 - s.antV * 4 + (headG.current ? -headG.current.rotation.y * 0.4 : 0) - hop * 0.6
      s.antV += force * dt; s.antA += s.antV * dt
      ant.current.rotation.z = s.antA * 0.5 + Math.sin(t * 1.7) * 0.04
      ant.current.rotation.x = Math.sin(t * 1.3) * 0.03
    }
    if (antBall.current) antBall.current.material.emissiveIntensity = 0.25 + Math.sin(t * 3) * 0.12
    // 8) Сәлем белгілері ///
    if (marks.current) marks.current.children.forEach((m, i) => { const p = (Math.sin(t * 6 - i * 0.7) + 1) / 2; m.scale.setScalar(0.6 + p * 0.5); m.material.opacity = 0.35 + p * 0.6 })
  })

  const poke = (e) => {
    e.stopPropagation()
    st.current.jump = 1; st.current.antV += 6
    setPoked(true); clearTimeout(st.current.pokeT)
    st.current.pokeT = setTimeout(() => setPoked(false), 1400)
    onPoke?.()
  }
  useEffect(() => () => clearTimeout(st.current.pokeT), [])

  const shellMat = toy(shell, shell === PAL.shell ? { roughness: 0.24 } : { roughness: 0.28, sheen: 0.08, envMapIntensity: 0.55 })
  const lavMat = toy(collar, { roughness: 0.3 })
  const accentMat = rubber(accent)

  return (
    <group {...props}>
      <group position-y={headOnly ? -(NECK_Y + HEAD_Y + (headScale - 1) * 0.42) : 0}>
      {shadow && !headOnly && <mesh rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={-1}><planeGeometry args={[1.9, 1.5]} /><meshBasicMaterial map={shadowTex()} transparent depthWrite={false} /></mesh>}
      <group ref={root} onClick={poke} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
        {/* Аяқтар */}
        {!headOnly && legs && ['R', 'L'].map(side => (
          <group key={side} scale-x={side === 'R' ? 1 : -1} position={[0, HIP.y, 0]}>
            <group ref={leg[side].hip} position-x={HIP.x}>
              <group ref={leg[side].hipX}>
                <mesh position-y={-LT / 2} material={shellMat}><capsuleGeometry args={[0.165, LT * 0.7, 10, 24]} /></mesh>
                <group ref={leg[side].kn} position-y={-LT}>
                  <mesh position-y={-LS / 2 + 0.02} material={shellMat}><capsuleGeometry args={[0.16, LS * 0.4, 10, 24]} /></mesh>
                  <Shoe y={-LS - 0.07} mat={shoe ? rubber(shoe.main) : accentMat} sole={shoe ? toy(shoe.sole) : null} />
                </group>
              </group>
            </group>
          </group>
        ))}

        {/* Дене */}
        <group ref={bodyG} position-y={BODY_Y}>
          {!headOnly && <>
          <mesh material={shellMat} scale={[al.bodyScale[0], al.bodyScale[1], 0.84 * al.bodyScale[2]]}><primitive object={bodyGeo()} attach="geometry" /></mesh>
          {/* Лаванда жаға */}
          <mesh position-y={0.37} rotation-x={Math.PI / 2} scale={[1, 0.86, 1]} material={lavMat}><torusGeometry args={[0.25, 0.06, 16, 48]} /></mesh>
          {/* Иық ойықтарының лаванда тігісі */}
          {[-1, 1].map(sx => <mesh key={sx} position={[sx * (SH.x - 0.035), SH.y - 0.01, 0]} rotation={[0, sx * Math.PI / 2, 0]} scale={[0.84, 1, 1]} material={lavMat}><torusGeometry args={[0.155, 0.022, 10, 40]} /></mesh>)}
          {/* Кеуде: қыз — жалбыз жүрек; ұл — ашық көк энергия ядросы (жүрексіз) */}
          {chest === 'core' ? <group ref={heart} position={[0, 0.02, 0.4]} rotation-x={-0.08}>
            <mesh rotation-x={Math.PI / 2} material={toy('#3E9BEA', { roughness: 0.25 })}><cylinderGeometry args={[0.15, 0.15, 0.05, 6]} /></mesh>
            <mesh position-z={0.03} rotation-x={Math.PI / 2} material={coreMat()}><cylinderGeometry args={[0.11, 0.11, 0.04, 6]} /></mesh>
            <mesh position-z={0.056} geometry={boltGeo()} scale={0.85} material={toy('#FFFFFF', { roughness: 0.2, emissive: '#DFF6FF', emissiveIntensity: 0.4 })} />
            <sprite position-z={0.07} scale={0.6}><spriteMaterial map={glowTex()} color="#7FD6FF" transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
          </group> : <group ref={heart} position={[0, 0.0, 0.405]} rotation-x={-0.08}>
            <mesh geometry={heartGeom(0.05, 0.05)} scale={[0.47, 0.44, 0.5]} material={toy('#24C796', { roughness: 0.2, emissive: '#18B888', emissiveIntensity: 0.25 })} />
            <mesh geometry={heartGeom(0.05, 0.06)} position-z={0.03} scale={[0.4, 0.375, 0.6]} material={heartMat()} />
            <sprite position-z={0.06} scale={0.62}><spriteMaterial map={glowTex()} color={PAL.mint} transparent opacity={0.14} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
          </group>}
          {front}
          {target.book && <Book />}

          {/* Қолдар */}
          {arms && ['R', 'L'].map(side => (
            <group key={side} scale-x={side === 'R' ? 1 : -1}>
              <group ref={arm[side].sh} position={[SH.x, SH.y, 0]}>
                <mesh material={shellMat}><sphereGeometry args={[0.14, 28, 20]} /></mesh>
                <mesh position-y={-LU / 2} material={shellMat}><capsuleGeometry args={[0.13, LU * 0.6, 10, 24]} /></mesh>
                {sleeves && <><mesh material={sleeveMat(sleeves.color)}><sphereGeometry args={[0.175, 28, 20]} /></mesh>
                  <mesh position-y={-LU / 2} material={sleeveMat(sleeves.color)}><capsuleGeometry args={[0.165, LU * 0.62, 10, 24]} /></mesh></>}
                <group ref={arm[side].el} position-y={-LU}>
                  {sleeves && <><mesh position-y={-LF * 0.36} material={sleeveMat(sleeves.color)}><capsuleGeometry args={[0.165, LF * 0.42, 10, 24]} /></mesh>
                    <mesh position-y={-LF * 0.66} rotation-x={Math.PI / 2} material={gold(sleeves.trim || '#F2C14E')}><torusGeometry args={[0.165, 0.03, 10, 32]} /></mesh></>}
                  <mesh position-y={-LF / 2} material={shellMat}><capsuleGeometry args={[0.125, LF * 0.6, 10, 24]} /></mesh>
                  {cuffs && <mesh position-y={-LF + 0.01} rotation-x={Math.PI / 2} material={toy(cuffs, { roughness: 0.6, clearcoat: 0.1 })}><torusGeometry args={[0.125, 0.045, 12, 28]} /></mesh>}
                  <group ref={arm[side].hand} position-y={-LF - 0.09} scale={1.12} rotation={(target[side].hr || Z3)}>
                    <Hand shape={target[side].hand} mat={accentMat} />
                    {hold[side] && <group position-y={-0.06}>{hold[side]}</group>}
                  </group>
                  {target.marks === side && <WaveMarks ref={marks} />}
                </group>
              </group>
            </group>
          ))}
          </>}

          {/* Бас */}
          <group ref={headG} position-y={NECK_Y - BODY_Y}>
            <group position-y={HEAD_Y + (headScale - 1) * 0.42} scale={headScale}>
              <mesh geometry={superEllipsoid(2.5, 2.3)} scale={[HEAD.w, HEAD.h, HEAD.d]} material={shellMat} />
              {/* Визор */}
              <mesh geometry={superEllipsoid(VISOR.p, VISOR.p)} position={[0, VISOR.y, VISOR.z]} scale={[VISOR.w, VISOR.h, VISOR.d]} material={visorMat()} />
              {/* Визордағы жылтыр */}
              <mesh position={[0.02, VISOR.y - 0.16, 0.607]} rotation-z={Math.PI * 0.56} material={veil('#ffffff', 0.22)}><torusGeometry args={[0.47, 0.011, 6, 48, 0.85]} /></mesh>
              <mesh position={[-0.3, VISOR.y + 0.2, onVisor(-0.3, 0.2).z + 0.002]} rotation={[-0.35, -0.42, 0.42]} material={veil('#ffffff', 0.32)}><capsuleGeometry args={[0.022, 0.2, 4, 12]} /></mesh>
              <mesh position={[-0.42, VISOR.y + 0.07, onVisor(-0.42, 0.07).z]} rotation={[-0.1, -0.75, 0.1]} material={veil('#ffffff', 0.18)}><capsuleGeometry args={[0.014, 0.1, 4, 8]} /></mesh>
              <group position-y={VISOR.y}>
                <group ref={eyesG}><Eyes kind={shownFace.eyes} color={eye} /></group>
                <group ref={mouthG} position={[0, -0.075, 0]}><Mouth kind={talking ? 'talk' : shownFace.mouth} /></group>
              </group>
              {/* Құлаққап-құлақтар */}
              {[-1, 1].map(sx => <Ear key={sx} sx={sx} shell={shellMat} />)}
              {/* Антенна */}
              {antenna && <group position={[-0.02, HEAD.h - 0.02, 0]}>
                <mesh scale={[1, 0.45, 1]} material={lavMat}><sphereGeometry args={[0.07, 20, 12]} /></mesh>
                <group ref={ant}>
                  <mesh geometry={tube([[0, 0, 0], [0, 0.12, 0], [0.05, 0.25, 0], [0.17, 0.33, 0]], 0.034, 'antenna')} material={toy(accent, { roughness: 0.28 })} />
                  {antennaTip === 'heart' ? <mesh ref={antBall} position={[0.27, 0.4, 0]} geometry={heartGeom(0.08, 0.06)} scale={0.36} rotation-z={-0.15} material={antMat(tip)} /> : <mesh ref={antBall} position={[0.27, 0.355, 0]} material={antMat(tip)}><sphereGeometry args={[0.135, 36, 28]} /></mesh>}
                </group>
              </group>}
              {headwear}
            </group>
          </group>
        </group>
      </group>
      </group>
    </group>
  )
}

// ---------------- Бөлшектер ----------------
let _body
function bodyGeo() {
  if (_body) return _body
  const pts = [[0, -0.4], [0.2, -0.398], [0.36, -0.36], [0.455, -0.24], [0.49, -0.07], [0.47, 0.1], [0.41, 0.24], [0.32, 0.34], [0.2, 0.4], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y))
  const curve = new THREE.SplineCurve(pts)
  _body = new THREE.LatheGeometry(curve.getPoints(40), 72)
  _body.computeVertexNormals()
  return _body
}
let _core, _bolt
const coreMat = () => (_core ||= new THREE.MeshPhysicalMaterial({ color: '#7FD6FF', emissive: '#3FB8F5', emissiveIntensity: 0.55, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }))
function boltGeo() {
  if (_bolt) return _bolt
  const sh = new THREE.Shape(); sh.moveTo(0.02, 0.085); sh.lineTo(-0.045, -0.005); sh.lineTo(0.0, -0.005); sh.lineTo(-0.02, -0.085); sh.lineTo(0.05, 0.012); sh.lineTo(0.004, 0.012); sh.closePath()
  _bolt = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }); return _bolt
}
let _heart
const heartMat = () => (_heart ||= new THREE.MeshPhysicalMaterial({ color: '#3FE4B4', emissive: '#14C995', emissiveIntensity: 0.38, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.1, envMapIntensity: 0.3 }))
let _ant
const _tips = new Map()
const antMat = (c) => c
  ? (_tips.get(c) || _tips.set(c, new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.6, sheenColor: new THREE.Color('#FFFFFF') })).get(c))
  : (_ant ||= new THREE.MeshPhysicalMaterial({ color: PAL.pink, emissive: '#FF5FB8', emissiveIntensity: 0.25, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.6, sheenColor: new THREE.Color('#FFE3F4') }))

function Ear({ sx, shell }) {
  return (
    <group position={[sx * (HEAD.w - 0.02), -0.04, -0.03]} rotation-z={-sx * Math.PI / 2}>
      <mesh material={shell}><cylinderGeometry args={[0.2, 0.21, 0.13, 40]} /></mesh>
      <mesh position-y={0.068} scale={[1, 0.35, 1]} material={shell}><sphereGeometry args={[0.2, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={0.112} rotation-x={-Math.PI / 2} material={toy('#9BD8FF', { emissive: '#7BCDFF', emissiveIntensity: 0.5, roughness: 0.2 })}><torusGeometry args={[0.118, 0.04, 16, 40]} /></mesh>
      <mesh position-y={0.118} rotation-x={-Math.PI / 2} material={toy('#EDF8FF', { roughness: 0.2 })}><circleGeometry args={[0.085, 32]} /></mesh>
      <sprite position-y={0.14} scale={0.42}><spriteMaterial map={glowTex()} color="#9BD8FF" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}

function Shoe({ y, mat, sole }) {
  return (
    <group position={[0, y, 0.05]}>
      <mesh scale={[0.19, 0.095, 0.25]} material={mat}><sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={-0.012} scale={[1, 1, 1.3]} material={sole || mat}><cylinderGeometry args={[0.188, 0.19, 0.035, 32]} /></mesh>
      {sole && <mesh position={[0, 0.05, 0.12]} scale={[0.6, 0.35, 0.6]} material={sole}><sphereGeometry args={[0.16, 20, 12]} /></mesh>}
    </group>
  )
}

// Қолғап: open — алақан + 4 саусақ + бас бармақ; fist — жұдырық; thumb — бас бармақ жоғары; point — сұқ саусақ
function Hand({ shape, mat }) {
  return (
    <group>
      <mesh scale={[0.118, 0.12, 0.09]} material={mat}><sphereGeometry args={[1, 28, 20]} /></mesh>
      {shape === 'open' && <>
        {[-0.072, -0.024, 0.024, 0.072].map((x, i) => <mesh key={i} position={[x, -0.125 + Math.abs(x) * 0.25, 0]} rotation-z={x * 1.6} material={mat}><capsuleGeometry args={[0.033, 0.07, 6, 12]} /></mesh>)}
        <mesh position={[0.115, -0.02, 0.01]} rotation-z={0.85} material={mat}><capsuleGeometry args={[0.035, 0.06, 6, 12]} /></mesh>
      </>}
      {shape === 'fist' && <>
        <mesh position={[0, -0.075, 0.03]} scale={[1.05, 0.7, 0.95]} material={mat}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
        <mesh position={[0.09, -0.02, 0.05]} rotation={[0.3, 0, 0.5]} material={mat}><capsuleGeometry args={[0.034, 0.04, 6, 12]} /></mesh>
      </>}
      {shape === 'thumb' && <>
        <mesh position={[0, -0.07, 0.02]} scale={[1.05, 0.75, 0.95]} material={mat}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
        <mesh position={[0.02, 0.0, 0.13]} rotation-x={Math.PI / 2} material={mat}><capsuleGeometry args={[0.04, 0.09, 6, 12]} /></mesh>
      </>}
      {shape === 'point' && <>
        <mesh position={[0, -0.06, 0.03]} scale={[1.05, 0.7, 0.95]} material={mat}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
        <mesh position={[-0.03, -0.17, 0.02]} material={mat}><capsuleGeometry args={[0.032, 0.09, 6, 12]} /></mesh>
      </>}
    </group>
  )
}

// Көздер (визор бетіне жабысқан)
function Eyes({ kind, color }) {
  const g = neon(color, 2.1)
  const EX = 0.265, EY = 0.035
  const at = (x, y) => { const v = onVisor(x, y); return { position: [x, y, v.z], rotation: [v.rx, v.ry, 0] } }
  const halo = (x, y, s = 0.42) => <sprite key={'h' + x} position={[x, y, onVisor(x, y).z - 0.01]} scale={s}><spriteMaterial map={glowTex()} color={color} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
  const both = (fn) => [-1, 1].map(sx => fn(sx))
  switch (kind) {
    case 'arc': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY - 0.02)}>
      <mesh rotation-z={0.08 * sx} material={g}><torusGeometry args={[0.078, 0.026, 12, 36, Math.PI]} /></mesh>
    </group>)}{both(sx => halo(sx * EX, EY, 0.36))}</group>
    case 'closed': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY)}>
      <mesh rotation-z={Math.PI} material={g}><torusGeometry args={[0.075, 0.022, 12, 36, Math.PI]} /></mesh>
    </group>)}{both(sx => halo(sx * EX, EY - 0.02, 0.3))}</group>
    case 'heart': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY)}>
      <mesh geometry={heartGeom(0.03, 0.02)} scale={0.24} material={neon('#FF6FB6', 2)} />
    </group>)}{both(sx => <sprite key={'h' + sx} position={[sx * EX, EY, onVisor(sx * EX, EY).z - 0.01]} scale={0.4}><spriteMaterial map={glowTex()} color="#FF6FB6" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>)}</group>
    case 'round': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY)}>
      <mesh material={g}><circleGeometry args={[0.085, 32]} /></mesh>
      <mesh position={[0.025, 0.03, 0.004]} material={veil('#ffffff', 0.9)}><circleGeometry args={[0.024, 16]} /></mesh>
    </group>)}{both(sx => halo(sx * EX, EY))}</group>
    case 'sad': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY - 0.02)}>
      <mesh scale={[0.05, 0.075, 0.02]} material={g}><sphereGeometry args={[1, 24, 16]} /></mesh>
      <mesh position={[-sx * 0.01, 0.11, 0]} rotation-z={sx * 0.35} material={g}><capsuleGeometry args={[0.016, 0.08, 4, 8]} /></mesh>
    </group>)}{both(sx => halo(sx * EX, EY - 0.02, 0.34))}</group>
    case 'angry': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY - 0.02)}>
      <mesh scale={[0.06, 0.05, 0.02]} material={neon('#FF8A7A', 2)}><sphereGeometry args={[1, 24, 16]} /></mesh>
      <mesh position={[sx * 0.0, 0.09, 0]} rotation-z={-sx * 0.4} material={neon('#FF8A7A', 2)}><capsuleGeometry args={[0.016, 0.1, 4, 8]} /></mesh>
    </group>)}</group>
    case 'line': return <group>{both(sx => <group key={sx} {...at(sx * EX, EY - 0.02)}>
      <mesh rotation-z={Math.PI / 2} material={neon(color, 1.4)}><capsuleGeometry args={[0.02, 0.1, 4, 8]} /></mesh>
    </group>)}</group>
    case 'wink': return <group>
      <group {...at(-EX, EY)}><mesh scale={[0.052, 0.092, 0.02]} material={g}><sphereGeometry args={[1, 24, 16]} /></mesh></group>
      <group {...at(EX, EY - 0.02)}><mesh material={g}><torusGeometry args={[0.072, 0.024, 12, 36, Math.PI]} /></mesh></group>
      {both(sx => halo(sx * EX, EY, 0.36))}
    </group>
    default: return <group>{both(sx => <group key={sx} {...at(sx * EX, EY)}>
      <mesh scale={[0.06, 0.104, 0.02]} material={g}><sphereGeometry args={[1, 28, 20]} /></mesh>
    </group>)}{both(sx => halo(sx * EX, EY, 0.44))}</group>
  }
}

function Mouth({ kind }) {
  const g = neon(PAL.cyan, 2)
  const v = onVisor(0, -0.075)
  const props = { position: [0, 0, v.z], rotation: [v.rx, 0, 0] }
  switch (kind) {
    case 'talk': return <group {...props}><mesh scale={[0.06, 0.045, 0.02]} material={neon('#9FF8FF', 1.8)}><sphereGeometry args={[1, 24, 16]} /></mesh></group>
    case 'grin': return <group {...props}><mesh position-y={0.02} rotation-z={Math.PI} material={g}><circleGeometry args={[0.085, 32, 0, Math.PI]} /></mesh></group>
    case 'o': return <group {...props}><mesh material={g}><torusGeometry args={[0.04, 0.018, 10, 28]} /></mesh></group>
    case 'sad': return <group {...props}><mesh position-y={-0.06} rotation-z={Math.PI * 0.2} material={g}><torusGeometry args={[0.09, 0.02, 10, 28, Math.PI * 0.6]} /></mesh></group>
    case 'flat': return <group {...props}><mesh rotation-z={Math.PI / 2} material={g}><capsuleGeometry args={[0.018, 0.07, 4, 8]} /></mesh></group>
    default: return <group {...props}><mesh position-y={0.1} rotation-z={Math.PI * 1.22} material={g}><torusGeometry args={[0.12, 0.021, 10, 32, Math.PI * 0.56]} /></mesh></group>
  }
}

// Қол бұлғағандағы /// белгілері
const markMats = ['#B6E4FF', '#FFD45E', '#B6E4FF'].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }))
const WaveMarks = forwardRef(function WaveMarks(_, ref) {
  return (
    <group ref={ref} position={[0.2, -0.05, 0.05]}>
      {[0, 1, 2].map(i => {
        const a = -0.55 + i * 0.5
        return <mesh key={i} position={[Math.cos(a) * 0.4, Math.sin(a) * 0.4 + 0.12, 0]} rotation-z={a - Math.PI / 2} material={markMats[i]}><capsuleGeometry args={[0.018, 0.1, 4, 8]} /></mesh>
      })}
    </group>
  )
})

function Book() {
  return (
    <group position={[0, -0.02, 0.62]} rotation={[-0.75, 0, 0]}>
      {[-1, 1].map(sx => (
        <group key={sx} rotation-y={sx * 0.28}>
          <mesh position={[sx * 0.17, 0, 0]} material={toy('#5AA8FF', { roughness: 0.35 })}><boxGeometry args={[0.34, 0.44, 0.03]} /></mesh>
          <mesh position={[sx * 0.165, 0, 0.022]} material={toy('#F8FBFF', { roughness: 0.6, clearcoat: 0 })}><boxGeometry args={[0.31, 0.41, 0.02]} /></mesh>
          {[0, 1, 2, 3].map(i => <mesh key={i} position={[sx * 0.165, 0.12 - i * 0.075, 0.034]} material={veil('#9CC6FF', 0.9)}><planeGeometry args={[0.22, 0.018]} /></mesh>)}
        </group>
      ))}
    </group>
  )
}

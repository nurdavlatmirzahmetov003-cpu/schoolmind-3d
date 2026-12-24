// Ayala AI — 3D кейіпкер (питомец-робот, көмекшілер, 3 бот)
// Барлығы кодпен құрылған: мимика, эволюция, киімдер толық басқарылады.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { plastic, matte, metal, glow, glass, soft, heartGeo, starGeo, wingGeo, tubeGeo, glowTexture, shadowTexture, numberTexture, pointer } from './kit'
import { features } from './presets'
import { getVoiceLevel } from '../lib/voice'

const lerp = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp
const NAVY = '#1A3A4A', WHITE = '#ffffff', PINK = '#ff7eb6', GOLD = '#ffc94d'

export default function Character({ preset, stage = 3, equipped = {}, mood = 'happy', talking = false, wave = false, onPoke, lookAt = true, idle = true, jumpKey = 0 }) {
  const f = useMemo(() => features(stage, preset.kit, preset.pet), [stage, preset.kit, preset.pet])
  const kit = preset.kit
  const hs = f.headScale, bs = f.bodyScale
  const hw = 0.98 * hs, hh = 0.8 * hs, hd = 0.84 * hs
  const bw = 1.02 * bs, bh = 0.92 * bs, bd = 0.84 * bs
  const bodyY = f.legs ? 0.95 : 0.8
  const headY = bodyY + bh / 2 + hh * 0.78
  const top = headY + hh
  const A = preset.a, B = preset.b, C = preset.c || preset.b, EYE = preset.eye || '#62F0FF'
  const faceZ = hd * 1.06 + 0.01 // визордың алдыңғы беті

  const root = useRef(), body = useRef(), head = useRef(), armL = useRef(), armR = useRef(), eyes = useRef(), mouth = useRef(), cape = useRef(), wingL = useRef(), wingR = useRef(), halo = useRef(), flash = useRef(), tassel = useRef(), tail = useRef(), antBall = useRef(), think = useRef()
  const st = useRef({ jump: 0, poke: 0, blink: 0, nextBlink: 2, wave: wave ? 2.2 : 0, evolve: 0, moodPop: 0, lookX: 0, lookY: 0 })
  const { gl } = useThree()
  const pokedMood = useRef(null)
  const [poked, setPoked] = useState(false)

  useEffect(() => { st.current.evolve = 1 }, [stage])
  useEffect(() => { st.current.moodPop = 1 }, [mood])
  useEffect(() => { if (wave) st.current.wave = 2.4 }, [wave])
  useEffect(() => { if (jumpKey) st.current.jump = 1 }, [jumpKey])

  const shownMood = () => (st.current.poke > 0 ? 'love' : mood)

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const s = st.current
    dt = Math.min(dt, 0.05)
    // Қалқу және тыныс
    const float = idle ? Math.sin(t * 1.6) * 0.05 : 0
    s.jump = Math.max(0, s.jump - dt * 2.4)
    const jumpY = Math.sin(s.jump * Math.PI) * 0.45
    if (root.current) {
      root.current.position.y = float + jumpY
      const e = s.evolve
      const pop = e > 0 ? 1 + Math.sin(e * Math.PI * 3) * 0.12 * e : 1
      root.current.scale.setScalar(f.scale * pop)
      s.evolve = Math.max(0, e - dt * 0.9)
    }
    if (flash.current) {
      const e = s.evolve
      flash.current.visible = e > 0.02
      flash.current.scale.setScalar(0.5 + (1 - e) * 3.2)
      flash.current.material.opacity = e * 0.75
    }
    if (body.current) body.current.scale.set(1 + Math.sin(t * 2.2) * 0.012, 1 - Math.sin(t * 2.2) * 0.015, 1)

    // Курсорға қарау
    if (head.current) {
      let tx = 0, ty = 0
      if (lookAt && performance.now() - pointer.t < 5000) {
        const r = gl.domElement.getBoundingClientRect()
        tx = clamp((pointer.x - (r.left + r.width / 2)) / (innerWidth * 0.5), -1, 1)
        ty = clamp((pointer.y - (r.top + r.height * 0.3)) / (innerHeight * 0.5), -1, 1)
      } else { tx = Math.sin(t * 0.5) * 0.35; ty = Math.sin(t * 0.37) * 0.15 }
      s.lookX = lerp(s.lookX, tx, 0.08); s.lookY = lerp(s.lookY, ty, 0.08)
      const sleepy = shownMood() === 'sleepy'
      head.current.rotation.y = s.lookX * 0.55
      head.current.rotation.x = s.lookY * 0.28 + (sleepy ? 0.15 + Math.sin(t * 0.8) * 0.05 : 0)
      head.current.rotation.z = (sleepy ? Math.sin(t * 0.6) * 0.12 : 0) + (shownMood() === 'thinking' ? 0.12 : 0) + (talking ? Math.sin(t * 7) * 0.03 : 0)
      if (eyes.current) { eyes.current.position.x = s.lookX * 0.05; eyes.current.position.y = -s.lookY * 0.03 }
    }

    // Көз жыпылықтау
    s.nextBlink -= dt
    if (s.nextBlink <= 0) { s.blink = 0.14; s.nextBlink = 2 + Math.random() * 3.5 }
    s.blink = Math.max(0, s.blink - dt)
    if (eyes.current) {
      const pop = s.moodPop > 0 ? 1 + Math.sin(s.moodPop * Math.PI) * 0.25 : 1
      s.moodPop = Math.max(0, s.moodPop - dt * 3)
      const blinkK = s.blink > 0 ? Math.max(0.08, Math.abs(Math.cos((s.blink / 0.14) * Math.PI))) : 1
      eyes.current.scale.set(pop, pop * blinkK, 1)
    }

    // Ауыз — дауысқа қарай
    if (mouth.current) {
      const lvl = talking ? getVoiceLevel() || (0.3 + Math.abs(Math.sin(t * 11)) * 0.4) : 0
      mouth.current.scale.y = talking ? 0.25 + lvl * 1.6 : 1
      mouth.current.scale.x = talking ? 1 + lvl * 0.25 : 1
    }

    // Қолдар
    if (armR.current && armL.current) {
      s.wave = Math.max(0, s.wave - dt)
      const w = s.wave > 0 ? Math.min(1, s.wave * 2) : 0
      const sway = Math.sin(t * 1.8) * 0.06
      armR.current.rotation.z = lerp(0.2 + sway, -2.5 + Math.sin(t * 10) * 0.35, w) + (talking ? Math.sin(t * 5) * 0.12 : 0)
      armL.current.rotation.z = -0.2 - sway + (talking ? -Math.sin(t * 4 + 1) * 0.1 : 0) + (shownMood() === 'love' ? -0.5 : 0)
      armR.current.rotation.x = talking ? Math.sin(t * 3) * 0.15 : 0
    }
    // Плащ толқыны
    if (cape.current) {
      const pos = cape.current.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), x = pos.getX(i)
        const k = (0.7 - y) / 1.4
        pos.setZ(i, Math.sin(t * 3 + y * 3 + x * 2) * 0.08 * k - k * 0.15)
      }
      pos.needsUpdate = true
    }
    if (wingL.current) { const a = 0.35 + Math.sin(t * 3) * 0.25; wingL.current.rotation.y = a; wingR.current.rotation.y = -a }
    if (halo.current) { halo.current.rotation.z = t * 0.6; halo.current.position.y = top + 0.42 + Math.sin(t * 2) * 0.04 }
    if (tassel.current) tassel.current.rotation.z = Math.sin(t * 2.4) * 0.25
    if (tail.current) tail.current.rotation.y = Math.sin(t * 2) * 0.35
    if (antBall.current) antBall.current.material.emissiveIntensity = 1.6 + Math.sin(t * 4) * 0.8
    if (think.current) think.current.children.forEach((c, i) => { c.position.y = 0.12 * i + Math.sin(t * 2 + i) * 0.04 })
  })

  const poke = (e) => {
    e.stopPropagation()
    st.current.jump = 1; st.current.poke = 1.2
    setPoked(true); clearTimeout(pokedMood.current)
    pokedMood.current = setTimeout(() => { st.current.poke = 0; setPoked(false) }, 1300)
    onPoke?.()
  }
  useEffect(() => () => clearTimeout(pokedMood.current), [])
  const m = poked ? 'love' : mood

  const bodyMat = plastic(B, { roughness: 0.26 }), headMat = plastic(A, { roughness: 0.22 }), accentMat = plastic(C, { roughness: 0.3 })
  const darkMat = plastic(NAVY, { roughness: 0.4 })
  const isBot = ['study', 'sport', 'psy'].includes(kit)
  const hideEars = ['cat', 'owl', 'fox'].includes(kit) || equipped.hat === 'headphones'
  const antenna = kit === 'robot' || kit === 'sport' || kit === 'psy'

  return (
    <group onClick={poke} onPointerOver={() => { document.body.style.cursor = 'pointer' }} onPointerOut={() => { document.body.style.cursor = '' }}>
      {/* Жұмсақ көлеңке */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.005} scale={1.9 * f.scale}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={shadowTexture()} transparent depthWrite={false} /></mesh>

      <group ref={root}>
        {/* Эволюция жарқылы */}
        <mesh ref={flash} position-y={headY - 0.4} visible={false}><sphereGeometry args={[1, 32, 32]} /><meshBasicMaterial color="#fff" transparent opacity={0} depthWrite={false} toneMapped={false} /></mesh>
        {(f.aura || equipped.effect === 'fx-aura') && <Sparkles count={40} scale={[3, 3.6, 2]} position-y={1.7} size={4} speed={0.5} color={equipped.effect === 'fx-aura' ? '#ffffff' : B} />}
        {equipped.effect === 'fx-sparkle' && <Sparkles count={30} scale={[2.6, 3.2, 2]} position-y={1.7} size={5} speed={0.6} color={GOLD} />}
        {equipped.effect === 'fx-hearts' && <FloatingHearts y={headY} />}
        {equipped.effect === 'fx-aura' && <RainbowRing y={0.06} />}

        {/* Ұшатын табан немесе аяқтар */}
        {!f.legs ? <HoverBase color={B} /> : <Legs color={B} foot={C} sport={kit === 'sport'} bodyY={bodyY} />}

        {/* Қанаттар — 4-кезең */}
        {f.wings && <group position={[0, bodyY + 0.2, -bd / 2 + 0.02]}>
          <group ref={wingL} position-x={0.1}><mesh geometry={wingGeo()} scale={[1.05, 1.05, 1]} position={[0, -0.2, 0]} material={wingMaterial(B)} /></group>
          <group ref={wingR} position-x={-0.1} scale-x={-1}><mesh geometry={wingGeo()} scale={[1.05, 1.05, 1]} position={[0, -0.2, 0]} material={wingMaterial(B)} /></group>
        </group>}

        {/* Плащ — денеден артта */}
        {equipped.body === 'cape' && <mesh ref={cape} position={[0, bodyY - 0.08, -bd / 2 - 0.06]}><planeGeometry args={[1.35, 1.4, 12, 14]} /><meshPhysicalMaterial color="#ff4f7a" side={THREE.DoubleSide} roughness={0.5} sheen={1} sheenColor="#ffb3c7" /></mesh>}

        {/* Дене */}
        <group ref={body} position-y={bodyY}>
          <mesh scale={[bw / 2, bh / 2, bd / 2]} material={bodyMat} castShadow><sphereGeometry args={[1, 48, 36]} /></mesh>
          {/* Кеудедегі жалбыз-жасыл жүрек */}
          <HeartCore z={bd / 2 - 0.02} y={0.04 * bs} strong={f.core} />
          {/* Иық жастықтары — 3-кезең */}
          {f.pads && [-1, 1].map(sx => <mesh key={sx} position={[sx * (bw / 2 - 0.02), bh / 2 - 0.12, 0]} scale={[1, 0.6, 1]} material={metal(GOLD)}><sphereGeometry args={[0.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>)}
          {/* Бот киімдері */}
          {kit === 'sport' && [-1, 1].map(sx => <mesh key={sx} position={[sx * 0.4 * bs, 0, bd / 2 - 0.02]} material={plastic(WHITE)}><boxGeometry args={[0.07, bh * 0.82, 0.05]} /></mesh>)}
          {kit === 'study' && <group position={[0, bh / 2 - 0.12, bd / 2 + 0.01]}><mesh rotation-z={Math.PI} material={plastic('#ff5f7e')}><coneGeometry args={[0.08, 0.3, 4]} /></mesh><mesh position-y={0.17} material={plastic('#ff5f7e')}><boxGeometry args={[0.13, 0.08, 0.06]} /></mesh></group>}
          {equipped.body === 'jersey' && <Jersey bw={bw} bh={bh} bd={bd} />}
          {equipped.body === 'chapan' && <Chapan bw={bw} bh={bh} bd={bd} />}
        </group>

        {/* Қолдар */}
        {f.arms && <>
          <group ref={armR} position={[bw / 2 + 0.06, bodyY + 0.24, 0]}><Arm mat={bodyMat} hand={accentMat} sport={kit === 'sport'} /></group>
          <group ref={armL} position={[-bw / 2 - 0.06, bodyY + 0.24, 0]}><Arm mat={bodyMat} hand={accentMat} sport={kit === 'sport'} />{kit === 'study' && <Book />}</group>
        </>}

        {/* Мойын */}
        {(equipped.body === 'scarf' || kit === 'psy') && <Scarf y={bodyY + bh / 2 + 0.06} color={kit === 'psy' && equipped.body !== 'scarf' ? '#ffb3d9' : '#ff4f7a'} />}
        {kit === 'sport' && <Whistle y={bodyY + bh / 2 + 0.02} z={bd / 2} />}

        {/* Құйрық */}
        {(kit === 'cat' || kit === 'fox') && <group ref={tail} position={[0, bodyY - 0.25, -bd / 2]}><Tail kind={kit} color={kit === 'cat' ? B : A} /></group>}

        {/* Бас */}
        <group ref={head} position-y={headY}>
          <mesh scale={[hw, hh, hd]} material={headMat} castShadow><sphereGeometry args={[1, 64, 48]} /></mesh>
          {/* Үлкен жылтыр визор */}
          <mesh position={[0, -0.04 * hs, hd * 0.5]} scale={[hw * 0.84, hh * 0.66, hd * 0.56]} material={visorMat()}><sphereGeometry args={[1, 64, 48]} /></mesh>
          <mesh position={[-0.34 * hs, 0.2 * hs, faceZ - 0.035]} rotation={[0.18, -0.32, 0.55]} material={soft('#ffffff', 0.22)}><capsuleGeometry args={[0.035, 0.26 * hs, 4, 12]} /></mesh>
          <group position-z={faceZ}>
            <group ref={eyes}><Eyes mood={m} hs={hs} color={EYE} kit={kit} /></group>
            <group ref={mouth} position-y={-0.22 * hs}><Mouth mood={m} talking={talking} hs={hs} /></group>
            {/* Ұяң бет */}
            {m === 'love' && [-1, 1].map(sx => <mesh key={sx} position={[sx * 0.5 * hs, -0.14 * hs, -0.01]} material={soft(PINK, 0.7)}><circleGeometry args={[0.07 * hs, 24]} /></mesh>)}
          </group>
          {m === 'thinking' && <group ref={think} position={[0.75 * hs, hh + 0.05, 0.2]}>{[0.05, 0.08, 0.12].map((r, i) => <mesh key={i} position={[i * 0.12, i * 0.12, 0]} material={plastic(WHITE)}><sphereGeometry args={[r, 16, 16]} /></mesh>)}</group>}

          {/* Құлақтар (робот) */}
          {!hideEars && [-1, 1].map(sx => <group key={sx} position={[sx * hw * 0.97, -0.02 * hs, 0]} rotation-z={-sx * Math.PI / 2}>
            <mesh scale={[0.27 * hs, 0.11, 0.27 * hs]} material={accentMat}><sphereGeometry args={[1, 40, 24]} /></mesh>
            <mesh position-y={0.085} rotation-x={-Math.PI / 2} material={glow(EYE, 1.6)}><torusGeometry args={[0.16 * hs, 0.022, 10, 40]} /></mesh>
            <mesh position-y={0.09} rotation-x={-Math.PI / 2} material={plastic('#E7F6FF')}><circleGeometry args={[0.15 * hs, 32]} /></mesh>
          </group>)}

          {/* Антенна */}
          {antenna && equipped.hat !== 'wizard' && equipped.hat !== 'crown' && <group position={[0.08 * hs, hh * 0.95, -0.05]}>
            <mesh geometry={tubeGeo([[0, 0, 0], [0.02, 0.16, 0], [0.12, (f.longAntenna ? 0.36 : 0.27), -0.02], [0.24, (f.longAntenna ? 0.44 : 0.33), -0.03]], 0.026, 'ant' + (f.longAntenna ? 'L' : 'S'))} material={accentMat} />
            {kit === 'psy'
              ? <mesh ref={antBall} position={[0.27, f.longAntenna ? 0.54 : 0.43, -0.03]} geometry={heartGeo(0.26, 0.07)} material={antMat('#FF7FBF')} />
              : <mesh ref={antBall} position={[0.27, f.longAntenna ? 0.52 : 0.41, -0.03]} material={antMat(stage >= 4 && preset.pet ? GOLD : '#FF7FBF')}><sphereGeometry args={[0.12, 32, 32]} /></mesh>}
          </group>}

          <KitHead kit={kit} hw={hw} hh={hh} hd={hd} hs={hs} A={A} B={B} tassel={tassel} />
          <Hat id={equipped.hat} hh={hh} hw={hw} hd={hd} hs={hs} />
          <FaceAcc id={kit === 'study' ? (equipped.face || 'glasses') : equipped.face} hd={faceZ - 0.06} hs={hs} />
        </group>

        {/* Гало — 4-кезең */}
        {f.halo && <mesh ref={halo} position-y={top + 0.42} rotation-x={Math.PI / 2.3} material={glow(GOLD, 2.4)}><torusGeometry args={[0.42, 0.035, 12, 48]} /></mesh>}
      </group>
    </group>
  )
}

const glowMat = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2, toneMapped: false, roughness: 0.3 })
const antMats = {}
const antMat = (c) => (antMats[c] ||= new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }))
let visor
const visorMat = () => (visor ||= new THREE.MeshPhysicalMaterial({ color: '#081720', roughness: 0.16, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 0.3, emissive: '#0F2E41', emissiveIntensity: 0.4 }))
const wingMats = {}
const wingMaterial = (c) => (wingMats[c] ||= new THREE.MeshPhysicalMaterial({ color: '#ffffff', emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.88, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }))

// ---------------- Көздер ----------------
function Eyes({ mood, hs, color, kit }) {
  const ex = 0.3 * hs, ey = 0.07 * hs
  const g = glow(color, 2.2)
  const brows = (dir) => [-1, 1].map(sx => <mesh key={'b' + sx} position={[sx * ex, ey + 0.2 * hs, 0.01]} rotation-z={dir * sx * 0.38} material={g}><capsuleGeometry args={[0.022, 0.13, 4, 8]} /></mesh>)
  const ring = kit === 'owl' && [-1, 1].map(sx => <mesh key={'r' + sx} position={[sx * ex, ey, -0.005]} material={glow('#ffb84d', 0.9)}><torusGeometry args={[0.16 * hs, 0.028, 10, 36]} /></mesh>)
  switch (mood) {
    case 'happy': return <group>{ring}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey - 0.03, 0]} material={g}><torusGeometry args={[0.095 * hs, 0.032, 12, 32, Math.PI]} /></mesh>)}</group>
    case 'love': return <group>{ring}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey, 0]} geometry={heartGeo(0.26 * hs, 0.03)} material={glow('#ff5fa8', 2.2)} />)}</group>
    case 'sad': return <group>{ring}{brows(1)}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey - 0.04, 0]} material={g}><capsuleGeometry args={[0.075 * hs, 0.08 * hs, 6, 16]} /></mesh>)}<mesh position={[ex + 0.06, ey - 0.2, 0.01]} material={glow('#7fc8ff', 1.6)}><sphereGeometry args={[0.035, 12, 12]} /></mesh></group>
    case 'angry': return <group>{ring}{brows(-1)}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey - 0.04, 0]} material={glow('#ff8a5c', 2.2)}><capsuleGeometry args={[0.07 * hs, 0.05 * hs, 6, 16]} /></mesh>)}</group>
    case 'wow': return <group>{ring}{[-1, 1].map(sx => <group key={sx} position={[sx * ex, ey, 0]}><mesh material={g}><circleGeometry args={[0.13 * hs, 32]} /></mesh><mesh position={[0.04, 0.045, 0.01]} material={soft('#ffffff', 0.95)}><circleGeometry args={[0.035 * hs, 16]} /></mesh></group>)}</group>
    case 'sleepy': return <group>{ring}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey - 0.03, 0]} rotation-z={Math.PI / 2} material={glow(color, 1.2)}><capsuleGeometry args={[0.022, 0.14 * hs, 4, 8]} /></mesh>)}</group>
    case 'thinking': return <group>{ring}<mesh position={[-ex, ey + 0.21 * hs, 0.01]} rotation-z={-0.15} material={g}><capsuleGeometry args={[0.022, 0.13, 4, 8]} /></mesh>{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex + 0.05, ey + 0.04, 0]} material={g}><capsuleGeometry args={[0.07 * hs, 0.1 * hs, 6, 16]} /></mesh>)}</group>
    default: return <group>{ring}{[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey, 0]} material={g}><capsuleGeometry args={[0.08 * hs, 0.11 * hs, 6, 16]} /></mesh>)}</group>
  }
}

// ---------------- Ауыз ----------------
function Mouth({ mood, talking, hs }) {
  const g = glow('#7df9ff', 2)
  if (talking) return <group><mesh material={glow('#ff8fc4', 1.6)} scale={[1, 0.6, 1]}><circleGeometry args={[0.09 * hs, 32]} /></mesh></group>
  switch (mood) {
    case 'happy': case 'love': return <mesh position-y={0.03} rotation-z={Math.PI} material={g}><torusGeometry args={[0.1 * hs, 0.026, 10, 32, Math.PI]} /></mesh>
    case 'sad': case 'angry': return <mesh position-y={-0.05} material={g}><torusGeometry args={[0.09 * hs, 0.024, 10, 32, Math.PI]} /></mesh>
    case 'wow': return <mesh material={g}><torusGeometry args={[0.06 * hs, 0.022, 10, 32]} /></mesh>
    case 'sleepy': return <mesh rotation-z={Math.PI / 2} material={glow('#7df9ff', 1.1)}><capsuleGeometry args={[0.02, 0.1 * hs, 4, 8]} /></mesh>
    case 'thinking': return <mesh position-x={0.06} rotation-z={Math.PI / 2 + 0.2} material={g}><capsuleGeometry args={[0.02, 0.09 * hs, 4, 8]} /></mesh>
    default: return <mesh rotation-z={Math.PI} material={g}><torusGeometry args={[0.1 * hs, 0.024, 10, 32, Math.PI]} /></mesh>
  }
}

// ---------------- Дене бөліктері ----------------
function Arm({ mat, hand, sport }) {
  return (
    <group>
      <mesh material={mat}><sphereGeometry args={[0.16, 24, 24]} /></mesh>
      <mesh position-y={-0.27} material={mat}><capsuleGeometry args={[0.15, 0.26, 10, 20]} /></mesh>
      <mesh position-y={-0.56} scale={[1, 0.92, 0.9]} material={hand}><sphereGeometry args={[0.18, 28, 24]} /></mesh>
      <mesh position={[0.11, -0.5, 0.05]} material={hand}><sphereGeometry args={[0.07, 16, 16]} /></mesh>
      {sport && <mesh position-y={-0.42} rotation-x={Math.PI / 2} material={plastic('#FF8A8A')}><torusGeometry args={[0.15, 0.045, 12, 24]} /></mesh>}
    </group>
  )
}

function Legs({ color, foot, sport, bodyY }) {
  const m = plastic(color, { roughness: 0.26 })
  return [-1, 1].map(sx => (
    <group key={sx} position-x={sx * 0.26}>
      <mesh position-y={bodyY - 0.6} material={m}><capsuleGeometry args={[0.16, 0.16, 10, 20]} /></mesh>
      <mesh position={[0, 0.11, 0.06]} scale={[1, 0.62, 1.25]} material={plastic(sport ? '#FFFFFF' : foot, { roughness: 0.3 })}><sphereGeometry args={[0.2, 28, 20]} /></mesh>
      {sport && <mesh position={[0, 0.1, 0.07]} scale={[1.02, 0.25, 1.27]} material={plastic('#5FE3C0')}><sphereGeometry args={[0.2, 28, 12]} /></mesh>}
    </group>
  ))
}

function HoverBase({ color }) {
  const ring = useRef(), flame = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(t * 3) * 0.05)
    if (flame.current) { flame.current.scale.y = 0.8 + Math.random() * 0.4; flame.current.material.opacity = 0.6 + Math.random() * 0.3 }
  })
  return (
    <group>
      <mesh ref={ring} position-y={0.2} rotation-x={Math.PI / 2} material={glow(color, 1.8)}><torusGeometry args={[0.36, 0.035, 12, 48]} /></mesh>
      <sprite position-y={0.2} scale={1.3}><spriteMaterial map={glowTexture()} color={color} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      <mesh position-y={0.36} material={plastic('#254C60')}><cylinderGeometry args={[0.22, 0.16, 0.14, 24]} /></mesh>
      <mesh ref={flame} position-y={0.2} rotation-x={Math.PI}><coneGeometry args={[0.1, 0.22, 16]} /><meshBasicMaterial color="#9ff6ff" transparent opacity={0.8} toneMapped={false} /></mesh>
    </group>
  )
}
function HeartCore({ z, y = 0, strong }) {
  const r = useRef()
  useFrame(({ clock }) => { if (r.current) { const k = 1 + Math.max(0, Math.sin(clock.elapsedTime * (strong ? 5 : 2.4))) * (strong ? 0.12 : 0.05); r.current.scale.setScalar(k) } })
  return (
    <group position={[0, y, z]}>
      <mesh ref={r} geometry={heartGeo(0.34, 0.08)} material={heartMat()} />
      <sprite scale={strong ? 0.9 : 0.6}><spriteMaterial map={glowTexture()} color="#5FF0C8" transparent opacity={strong ? 0.6 : 0.35} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
let heartM
const heartMat = () => (heartM ||= new THREE.MeshPhysicalMaterial({ color: '#6FF0CF', emissive: '#2FD9AE', emissiveIntensity: 0.45, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }))

function Scarf({ y, color }) {
  return (
    <group position-y={y}>
      <mesh rotation-x={Math.PI / 2} material={plastic(color, { roughness: 0.6, clearcoat: 0.2 })}><torusGeometry args={[0.3, 0.1, 16, 40]} /></mesh>
      <RoundedBox args={[0.17, 0.42, 0.08]} radius={0.04} smoothness={3} position={[0.18, -0.22, 0.33]} rotation-z={0.15} material={plastic(color, { roughness: 0.6, clearcoat: 0.2 })} />
      {[0, 1, 2].map(i => <mesh key={i} position={[0.18 + i * 0.05 - 0.05, -0.45, 0.34]} material={plastic('#ffffff')}><sphereGeometry args={[0.025, 8, 8]} /></mesh>)}
    </group>
  )
}
function Whistle({ y, z }) {
  return (
    <group position={[0, y - 0.32, z + 0.02]}>
      <mesh position-y={0.18} rotation-x={0.25} material={plastic('#ffd166')}><torusGeometry args={[0.32, 0.012, 6, 40, Math.PI]} /></mesh>
      <mesh rotation-z={Math.PI / 2} material={metal('#dfe6f5')}><cylinderGeometry args={[0.05, 0.05, 0.16, 16]} /></mesh>
    </group>
  )
}
function Jersey({ bw, bh, bd }) {
  return (
    <group>
      <RoundedBox args={[bw + 0.04, bh * 0.82, bd + 0.04]} radius={0.3} smoothness={4} position-y={-0.04} material={plastic('#ffd23f')} />
      <mesh position={[0, -0.02, bd / 2 + 0.035]}><planeGeometry args={[0.5, 0.5]} /><meshBasicMaterial map={numberTexture('10')} transparent toneMapped={false} /></mesh>
    </group>
  )
}
function Chapan({ bw, bh, bd }) {
  return (
    <group>
      <mesh position-y={-0.06} material={plastic('#2890D9', { side: THREE.DoubleSide })}><cylinderGeometry args={[bw / 2 + 0.07, bw / 2 + 0.14, bh * 0.95, 32, 1, true, 0.35, Math.PI * 2 - 0.7]} /></mesh>
      <mesh position-y={-bh * 0.52} rotation-x={Math.PI / 2} material={metal('#ffc94d')}><torusGeometry args={[bw / 2 + 0.14, 0.03, 8, 40, Math.PI * 2 - 0.7]} /></mesh>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.19, -0.06, bd / 2 + 0.06]} rotation-z={sx * -0.05} material={metal('#ffc94d')}><boxGeometry args={[0.05, bh * 0.92, 0.03]} /></mesh>)}
    </group>
  )
}
function Book() {
  return (
    <group position={[-0.05, -0.72, 0.18]} rotation={[0.3, 0.4, 0.2]}>
      <RoundedBox args={[0.42, 0.52, 0.11]} radius={0.03} smoothness={3} material={plastic('#4FBDE8')} />
      <mesh position={[0.02, 0, 0]} material={matte('#fffaf0')}><boxGeometry args={[0.38, 0.48, 0.09]} /></mesh>
      <mesh position={[0, 0.06, 0.06]} geometry={starGeo(0.08, 0.02)} material={metal('#ffc94d')} />
    </group>
  )
}
function Tail({ kind, color }) {
  const pts = kind === 'cat' ? [[0, 0, 0], [0.15, 0.1, -0.35], [0.35, 0.45, -0.5], [0.3, 0.85, -0.45]] : [[0, 0, 0], [0.2, -0.05, -0.4], [0.45, 0.25, -0.6], [0.5, 0.6, -0.55]]
  const r = kind === 'cat' ? 0.07 : 0.14
  return (
    <group>
      <mesh geometry={tubeGeo(pts, r, kind)} material={plastic(color)} />
      <mesh position={pts[3]} material={plastic(kind === 'cat' ? PINK : WHITE)}><sphereGeometry args={[kind === 'cat' ? 0.09 : 0.18, 20, 20]} /></mesh>
    </group>
  )
}
function FloatingHearts({ y }) {
  const g = useRef()
  useFrame(({ clock }) => {
    if (!g.current) return
    g.current.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 6) % 1
      c.position.set(Math.sin(i * 2.1 + t * 4) * (0.9 + i * 0.05), y - 1.4 + t * 2.4, Math.cos(i * 1.7) * 0.4)
      c.scale.setScalar(Math.sin(t * Math.PI) * 0.9)
    })
  })
  return <group ref={g}>{Array.from({ length: 6 }, (_, i) => <mesh key={i} geometry={heartGeo(0.2, 0.05)} material={glow(['#ff6fa8', '#ff9ac9', '#ffb3d9'][i % 3], 1.6)} />)}</group>
}
function RainbowRing({ y }) {
  const r = useRef()
  useFrame(({ clock }) => { if (r.current) r.current.rotation.z = clock.elapsedTime * 0.8 })
  return (
    <group ref={r} position-y={y} rotation-x={-Math.PI / 2}>
      {['#ff6fa8', '#ffd166', '#5ff0c8', '#22b8f0', '#7BD1FF'].map((c, i) => <mesh key={c} material={glow(c, 1.4)}><torusGeometry args={[0.72 + i * 0.06, 0.012, 6, 64, Math.PI * 1.4]} /></mesh>)}
    </group>
  )
}

// ---------------- Көмекші/бот бас бөліктері ----------------
function KitHead({ kit, hw, hh, hd, hs, A, B, tassel }) {
  if (kit === 'cat') return (
    <group>
      {[-1, 1].map(sx => <group key={sx} position={[sx * 0.5 * hs, hh - 0.02, 0]} rotation-z={-sx * 0.28}>
        <mesh position-y={0.2} material={plastic(B)}><coneGeometry args={[0.26 * hs, 0.46, 32]} /></mesh>
        <mesh position={[0, 0.17, 0.08]} material={plastic('#ffd1e6')}><coneGeometry args={[0.15 * hs, 0.3, 24]} /></mesh>
      </group>)}
      {[-1, 1].map(sx => [0.05, -0.03, -0.11].map((dy, i) => <mesh key={sx + '' + i} position={[sx * (hw - 0.02), -0.14 * hs + dy, hd + 0.02]} rotation-z={sx * (0.12 - i * 0.12)} material={plastic('#ffffff')}><cylinderGeometry args={[0.008, 0.008, 0.38, 6]} /></mesh>))}
    </group>
  )
  if (kit === 'owl') return (
    <group>
      {[-1, 1].map(sx => <mesh key={sx} position={[sx * 0.62 * hs, hh + 0.12, -0.05]} rotation-z={-sx * 0.55} material={plastic(B)}><coneGeometry args={[0.14 * hs, 0.42, 24]} /></mesh>)}
      <mesh position={[0, -0.05 * hs, hd + 0.09]} rotation-x={-Math.PI / 2 - 0.4} material={plastic('#ffae42')}><coneGeometry args={[0.06, 0.16, 16]} /></mesh>
    </group>
  )
  if (kit === 'fox') return (
    <group>
      {[-1, 1].map(sx => <group key={sx} position={[sx * 0.48 * hs, hh - 0.02, 0]} rotation-z={-sx * 0.2}>
        <mesh position-y={0.27} material={plastic(B)}><coneGeometry args={[0.23 * hs, 0.6, 4]} /></mesh>
        <mesh position-y={0.47} material={plastic('#fff4ea')}><coneGeometry args={[0.09 * hs, 0.2, 4]} /></mesh>
      </group>)}
    </group>
  )
  if (kit === 'unicorn') return (
    <group>
      <group position={[0, hh + 0.2, 0.18]} rotation-x={0.3}>
        <mesh material={metal(GOLD)}><coneGeometry args={[0.1, 0.55, 32]} /></mesh>
        {[0, 1, 2, 3].map(i => <mesh key={i} position-y={-0.18 + i * 0.12} rotation-x={Math.PI / 2 + 0.25} material={metal('#fff1b8')}><torusGeometry args={[0.085 - i * 0.017, 0.014, 6, 20]} /></mesh>)}
      </group>
      {['#ff9ac9', '#ffd166', '#8ff5d2', '#8fd8ff', '#9CD9FF', '#ff9ac9'].map((c, i) => <mesh key={i} position={[0, hh - 0.02 - i * 0.16, -hd + 0.08 - (i > 2 ? 0.05 : 0)]} material={plastic(c)}><sphereGeometry args={[0.16 - i * 0.008, 20, 20]} /></mesh>)}
    </group>
  )
  if (kit === 'study') return (
    <group position-y={hh}>
      <mesh position-y={0.06} material={plastic('#2B586B')}><cylinderGeometry args={[0.5 * hs, 0.55 * hs, 0.16, 32]} /></mesh>
      <RoundedBox args={[1.2 * hs, 0.06, 1.2 * hs]} radius={0.02} smoothness={2} position-y={0.17} rotation-y={Math.PI / 4} material={plastic('#2B586B')} />
      <mesh position-y={0.21} material={metal(GOLD)}><sphereGeometry args={[0.05, 12, 12]} /></mesh>
      <group ref={tassel} position-y={0.21}>
        <mesh position={[0.3, -0.01, 0.3]} rotation={[0, -Math.PI / 4, Math.PI / 2]} material={plastic(GOLD)}><cylinderGeometry args={[0.012, 0.012, 0.85, 6]} /></mesh>
        <mesh position={[0.6, -0.2, 0.6]} material={plastic(GOLD)}><cylinderGeometry args={[0.012, 0.012, 0.4, 6]} /></mesh>
        <mesh position={[0.6, -0.42, 0.6]} material={plastic(GOLD)}><coneGeometry args={[0.05, 0.14, 12]} /></mesh>
      </group>
    </group>
  )
  if (kit === 'sport') return (
    <mesh position-y={hh * 0.45} rotation-x={Math.PI / 2} scale={[1.02, 0.76, 1]} material={plastic('#FF8F8F', { roughness: 0.55 })}><torusGeometry args={[hw * 0.98, 0.085, 12, 48]} /></mesh>
  )
  return null
}

// ---------------- Бас киімдер ----------------
function Hat({ id, hh, hw, hd, hs }) {
  if (!id) return null
  const y = hh
  switch (id) {
    case 'cap': return <group position-y={y - 0.08}>
      <mesh scale={[1, 0.62, 1]} material={plastic('#ff4f7a')}><sphereGeometry args={[0.78 * hs, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 0.02, hd + 0.12]} scale={[1, 0.12, 1]} material={plastic('#e23a63')}><cylinderGeometry args={[0.5 * hs, 0.5 * hs, 0.2, 32, 1, false, -Math.PI / 2, Math.PI]} /></mesh>
      <mesh position-y={0.5 * hs} material={plastic('#ffffff')}><sphereGeometry args={[0.07, 16, 16]} /></mesh>
    </group>
    case 'bow': return <group position={[hw * 0.62, y + 0.06, 0.15]} rotation-z={-0.3}>
      {[-1, 1].map(sx => <mesh key={sx} position-x={sx * 0.2} rotation-z={sx * -Math.PI / 2} scale={[1, 1, 0.5]} material={plastic('#ff6fb0')}><coneGeometry args={[0.18, 0.36, 24]} /></mesh>)}
      <mesh material={plastic('#ff3d8b')}><sphereGeometry args={[0.11, 20, 20]} /></mesh>
    </group>
    case 'headphones': return <group>
      <mesh position-y={0.05} material={plastic('#254C60')}><torusGeometry args={[hw + 0.05, 0.06, 12, 48, Math.PI]} /></mesh>
      {[-1, 1].map(sx => <group key={sx} position={[sx * (hw + 0.06), -0.02, 0]} rotation-z={Math.PI / 2}>
        <mesh material={plastic('#6CCCFF')}><cylinderGeometry args={[0.27 * hs, 0.27 * hs, 0.2, 32]} /></mesh>
        <mesh position-y={sx * -0.105} rotation-x={Math.PI / 2} material={glow('#5ff0c8', 1.5)}><torusGeometry args={[0.17 * hs, 0.025, 8, 32]} /></mesh>
      </group>)}
    </group>
    case 'wizard': return <group position-y={y - 0.04}>
      <mesh position-y={0.02} material={plastic('#39A1D8')}><cylinderGeometry args={[0.95 * hs, 0.95 * hs, 0.06, 40]} /></mesh>
      <mesh position={[0.05, 0.55, -0.05]} rotation-z={-0.12} material={plastic('#48B6F0')}><coneGeometry args={[0.55 * hs, 1.1, 40]} /></mesh>
      <mesh position={[0.06, 0.45, 0.42 * hs]} geometry={starGeo(0.1, 0.03)} material={glow(GOLD, 1.6)} />
      <mesh position={[-0.18, 0.2, 0.5 * hs]} geometry={starGeo(0.06, 0.02)} material={glow('#ffffff', 1.4)} />
    </group>
    case 'crown': return <group position-y={y - 0.02}>
      <mesh position-y={0.1} material={metal(GOLD)}><cylinderGeometry args={[0.52 * hs, 0.56 * hs, 0.22, 40, 1, true]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.52 * hs, 0.3, Math.cos(a) * 0.52 * hs]} material={metal(GOLD)}><coneGeometry args={[0.08, 0.22, 16]} /></mesh> })}
      {[0, 2, 4, 6].map(i => { const a = (i / 8) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.56 * hs, 0.1, Math.cos(a) * 0.56 * hs]} material={glow(['#ff4f7a', '#22b8f0', '#5ff0c8', '#ff4f7a'][i / 2], 1.2)}><sphereGeometry args={[0.055, 16, 16]} /></mesh> })}
    </group>
    case 'takiya': return <group position-y={y - 0.12}>
      <mesh scale={[1, 0.55, 1]} material={plastic('#c8102e', { roughness: 0.6, sheen: 1, sheenColor: '#ff8a9a' })}><sphereGeometry args={[0.72 * hs, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position-y={0.03} rotation-x={Math.PI / 2} material={metal(GOLD)}><torusGeometry args={[0.71 * hs, 0.035, 8, 48]} /></mesh>
      {Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * 0.48 * hs, 0.26, Math.cos(a) * 0.48 * hs]} rotation-y={a} material={metal(GOLD)}><torusGeometry args={[0.06, 0.014, 6, 16, Math.PI * 1.5]} /></mesh> })}
      <mesh position-y={0.4} material={metal(GOLD)}><sphereGeometry args={[0.05, 12, 12]} /></mesh>
    </group>
    default: return null
  }
}

// ---------------- Көзілдіріктер ----------------
function FaceAcc({ id, hd, hs }) {
  const z = hd + 0.1, ex = 0.3 * hs, ey = 0.05 * hs
  if (id === 'glasses') return <group position-z={z}>
    {[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey, 0]} material={metal('#254C60')}><torusGeometry args={[0.17 * hs, 0.025, 10, 40]} /></mesh>)}
    <mesh position-y={ey + 0.03} material={metal('#254C60')}><torusGeometry args={[0.07, 0.018, 8, 16, Math.PI]} /></mesh>
    {[-1, 1].map(sx => <mesh key={'l' + sx} position={[sx * ex, ey, -0.01]} material={soft('#bfe8ff', 0.18)}><circleGeometry args={[0.16 * hs, 32]} /></mesh>)}
  </group>
  if (id === 'shades') return <group position-z={z}>
    {[-1, 1].map(sx => <RoundedBox key={sx} args={[0.38 * hs, 0.24 * hs, 0.04]} radius={0.08} smoothness={3} position={[sx * ex, ey, 0]} material={plastic('#0B181F', { roughness: 0.05, metalness: 0.3 })} />)}
    <mesh position-y={ey + 0.04} material={plastic('#0B181F')}><boxGeometry args={[0.16, 0.035, 0.03]} /></mesh>
    {[-1, 1].map(sx => <mesh key={'h' + sx} position={[sx * ex - 0.07, ey + 0.05, 0.025]} rotation-z={0.6} material={soft('#ffffff', 0.5)}><capsuleGeometry args={[0.012, 0.08, 3, 6]} /></mesh>)}
  </group>
  if (id === 'stars') return <group position-z={z}>
    {[-1, 1].map(sx => <mesh key={sx} position={[sx * ex, ey, 0]} geometry={starGeo(0.2 * hs, 0.03)} material={plastic('#ffd166', { emissive: '#ff9f43', emissiveIntensity: 0.25 })} />)}
    <mesh position-y={ey} material={plastic('#ffd166')}><boxGeometry args={[0.14, 0.03, 0.03]} /></mesh>
  </group>
  return null
}

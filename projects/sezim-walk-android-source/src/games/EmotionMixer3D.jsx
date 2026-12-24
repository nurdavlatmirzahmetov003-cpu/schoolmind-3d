// 60-блок: Эмоция араластырғышы (12-eq-games-07) — 3D зертхана: көзілдірік киген робот тамызғышпен
// колбаға эмоция тамызады; колбадағы сұйықтық үш сезімнің түсімен ширатылып араласады (шейдер),
// пробиркалар, петри табақшасындағы кристалдар, стақан, сөрелер, доғал терезе, неон пульс белгісі.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Gamepad2, FlaskConical, Check, Sparkles } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { api } from '../lib/api'
import { uiSound, chime, fireworks } from '../lib/fx'
import Markdown from '../components/Markdown'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Island, Float, Sparkle } from '../three/library/Props'
import { ArchWindow } from '../three/library/PlayRoom3D'
import { HangingPlant, canvasTex } from '../three/library/PetRoom3D'
import { toy, crystal, glowTex, heartGeom, slab } from '../three/library/materials'

// Макеттегі түстер: қуаныш — сары, мазасыздық — күлгін, тыныштық — көгілдір
const MIXC = { joy: ['#FFD84A', '#FFF3B8'], anxiety: ['#9AD2F6', '#DEF2FF'], calm: ['#62D6F2', '#D3F6FF'], sadness: ['#F48CC8', '#FFD8EE'], anger: ['#F7647A', '#FFD0D6'], fear: ['#F7A93A', '#FFE3B8'], surprise: ['#FFB86B', '#FFE9CC'], disappointment: ['#7CC7F0', '#D6F0FF'] }
const MIX_NAMES = {
  'anxiety+joy': ['Толқу', 'Жаңа нәрсе алдындағы қуанышты қобалжу — мысалы, сахнаға шығар алдында.'],
  'joy+sadness': ['Сағыныш', 'Жақсы естеліктерді еске алғанда қуаныш пен мұң бірге келеді.'],
  'anger+sadness': ['Ренжу', 'Жақын адам ренжіткенде ашу мен мұң қатар жүреді.'],
  'fear+surprise': ['Шошу', 'Күтпеген қауіпті жағдайда таңғалу мен қорқыныш араласады.'],
  'calm+joy': ['Бақыт', 'Тыныш қуаныш — ең жайлы күй.'],
  'anger+disappointment': ['Наразылық', 'Үміт ақталмағанда ашу пайда болады.'],
  'anxiety+sadness': ['Жабырқау', 'Уайым мен мұң бірге — сенімді адаммен сөйлесу көмектеседі.'],
  'joy+surprise': ['Сүйсіну', 'Күтпеген жақсы жаңалық!'],
  'anxiety+calm': ['Ұстамдылық', 'Ішің толқып тұрса да, өзіңді сабырмен ұстай аласың — бұл үлкен күш.'],
  'calm+sadness': ['Мұңды тыныштық', 'Жайбарақат ойлану, өткенді салмақпен еске алу.'],
  'anger+calm': ['Сабыр', 'Ашуды байқап, оны тыныштықпен басқару.'],
  'fear+joy': ['Батылдық', 'Қорқып тұрсаң да, қуанышты іске бел буу.'],
}
const comboOf = (mix) => {
  const top = [...mix].sort((a, b) => b.v - a.v).slice(0, 2).map(x => x.k).sort().join('+')
  return MIX_NAMES[top] || ['Аралас сезім', 'Бір мезгілде бірнеше сезім болуы — мүлдем қалыпты!']
}

// ---------------- 3D: колба мен сұйықтық ----------------
const coneR = (y) => 1.42 - (y - 0.2) * (1.06 / 2.3)
const flaskGeo = () => {
  const pts = [[0, 0], [1.22, 0], [1.36, 0.05], [1.43, 0.18]]
  for (let y = 0.4; y <= 2.5; y += 0.3) pts.push([coneR(y), y])
  pts.push([0.36, 2.62], [0.36, 3.45], [0.46, 3.5], [0.47, 3.6], [0.36, 3.62])
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64)
}
const LIQ_TOP = 1.75
const liquidGeo = () => {
  const pts = [[0, 0.07], [1.18, 0.07], [1.32, 0.12], [1.36, 0.22]]
  for (let y = 0.45; y < LIQ_TOP; y += 0.25) pts.push([coneR(y) - 0.07, y])
  pts.push([coneR(LIQ_TOP) - 0.07, LIQ_TOP], [0, LIQ_TOP])
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64)
}
const LIQ_VS = `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const LIQ_FS = `
uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 w; uniform float t; uniform float stir;
varying vec3 vP; varying vec3 vN;
void main(){
  float a = atan(vP.z, vP.x);
  float h = vP.y;
  float sp = 1.0 + stir * 5.0;
  float s1 = sin(a * 2.0 + h * 5.5 - t * sp) * 0.5 + 0.5;
  float s2 = sin(a * 3.0 - h * 8.0 + t * (0.7 + stir * 3.5) + 1.7) * 0.5 + 0.5;
  vec3 ww = w / max(w.x + w.y + w.z, 0.001);
  float k = fract(a / 6.2832 * 2.0 + h * 0.9 - t * 0.08 * sp + 0.12 * sin(h * 7.0 + a * 3.0 + t * 1.3));
  float e1 = ww.x, e2 = ww.x + ww.y;
  float m1 = 1.0 - smoothstep(e1 - 0.1, e1 + 0.1, k);
  float m3 = smoothstep(e2 - 0.1, e2 + 0.1, k);
  float m2 = clamp(1.0 - m1 - m3, 0.0, 1.0);
  vec3 col = c1 * m1 + c2 * m2 + c3 * m3;
  float glint = pow(s1 * s2, 6.0) * 0.9;
  float fres = pow(1.0 - abs(vN.z), 2.0);
  col = col * 1.08 + vec3(1.0, 0.95, 0.8) * glint + fres * 0.25;
  gl_FragColor = vec4(col, 0.86);
}`
function Flask({ mix, stir }) {
  const liq = useRef(), drop = useRef(), bubbles = useRef(), light = useRef()
  const geo = useMemo(flaskGeo, []), lgeo = useMemo(liquidGeo, [])
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.22, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6, iridescence: 0.4 }), [])
  const uni = useMemo(() => ({ c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, w: { value: new THREE.Vector3(1, 1, 1) }, t: { value: 0 }, stir: { value: 0 } }), [])
  const target = useRef({ c: [new THREE.Color(), new THREE.Color(), new THREE.Color()], w: new THREE.Vector3() })
  useEffect(() => {
    const m = [...mix, ...mix, ...mix].slice(0, 3)
    m.forEach((x, i) => target.current.c[i].set(MIXC[x.k]?.[0] || '#ffffff'))
    target.current.w.set(m[0].v, m[1].v, m[2].v)
  }, [mix])
  const bub = useMemo(() => Array.from({ length: 16 }, (_, i) => ({ a: (i * 2.4) % 6.28, r: 0.25 + (i % 5) * 0.17, ph: i / 16, sp: 0.18 + (i % 4) * 0.06, s: 0.03 + (i % 3) * 0.018 })), [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    uni.t.value = t; uni.stir.value = THREE.MathUtils.damp(uni.stir.value, stir ? 1 : 0, 3, dt)
    ;['c1', 'c2', 'c3'].forEach((k, i) => uni[k].value.lerp(target.current.c[i], 0.05))
    uni.w.value.lerp(target.current.w, 0.08)
    if (liq.current) liq.current.rotation.y = t * (0.2 + uni.stir.value * 1.5)
    if (bubbles.current) bubbles.current.children.forEach((b, i) => {
      const o = bub[i], k = (t * (o.sp + uni.stir.value * 0.5) + o.ph) % 1, y = 0.15 + k * (LIQ_TOP - 0.25)
      const rr = Math.min(o.r, coneR(y) - 0.18)
      b.position.set(Math.cos(o.a + t * 0.6) * rr, y, Math.sin(o.a + t * 0.6) * rr); b.scale.setScalar(o.s * (1 - k * 0.3))
    })
    if (drop.current) { const k = (t * 1.3) % 1; drop.current.visible = uni.stir.value > 0.2; drop.current.position.y = 4.4 - k * (4.4 - LIQ_TOP); drop.current.scale.set(0.09, 0.12, 0.09) }
    if (light.current) { light.current.color.copy(uni.c1.value).lerp(uni.c3.value, 0.5); light.current.intensity = 5 + uni.stir.value * 8 + Math.sin(t * 3) }
  })
  return (
    <group>
      <mesh ref={liq} geometry={lgeo} renderOrder={1}><shaderMaterial vertexShader={LIQ_VS} fragmentShader={LIQ_FS} uniforms={uni} transparent /></mesh>
      <group ref={bubbles}>{bub.map((_, i) => <mesh key={i} renderOrder={2}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.7} toneMapped={false} depthWrite={false} /></mesh>)}</group>
      <mesh ref={drop}><sphereGeometry args={[1, 16, 12]} /><meshPhysicalMaterial color="#9EE6FF" emissive="#5FC8FF" emissiveIntensity={0.8} transparent opacity={0.9} /></mesh>
      <mesh geometry={geo} material={glass} renderOrder={3} />
      {[0.7, 1.0, 1.3, 1.6, 1.9].map((y, i) => <mesh key={y} position={[coneR(y) * 0.72 + 0.02, y, coneR(y) * 0.7]} rotation-y={0.8}><boxGeometry args={[i % 2 ? 0.12 : 0.2, 0.018, 0.01]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={0.75} /></mesh>)}
      <pointLight ref={light} position={[0, 1.0, 0]} distance={6} intensity={5} />
      <sprite position={[0, 1.0, 0]} scale={4.2}><spriteMaterial map={glowTex()} color="#E8F4FF" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </group>
  )
}
function Stand(p) {
  const metal = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#CBD8E0', metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 }), [])
  const ring = useRef()
  useFrame(({ clock }) => { if (ring.current) ring.current.emissiveIntensity = 2.2 + Math.sin(clock.elapsedTime * 2.5) * 0.5 })
  const glowMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#C3E7FF', emissive: '#7BCBFF', emissiveIntensity: 2.2, toneMapped: false }), [])
  useEffect(() => { ring.current = glowMat }, [glowMat])
  const cyan = useMemo(() => new THREE.MeshStandardMaterial({ color: '#BFFFF4', emissive: '#4FE8D0', emissiveIntensity: 2.2, toneMapped: false }), [])
  return (
    <group {...p}>
      <mesh position-y={0.06} material={glowMat}><cylinderGeometry args={[2.12, 2.12, 0.06, 72]} /></mesh>
      <mesh position-y={0.34} material={metal}><cylinderGeometry args={[2.0, 2.1, 0.5, 72]} /></mesh>
      <mesh position-y={0.62} material={metal}><cylinderGeometry args={[1.75, 1.95, 0.1, 72]} /></mesh>
      <mesh position-y={0.68} rotation-x={-Math.PI / 2} material={glowMat}><torusGeometry args={[1.62, 0.035, 8, 96]} /></mesh>
      <group position={[0, 0.36, 2.06]} rotation-x={-0.05}>
        <mesh material={cyan}><torusGeometry args={[0.24, 0.018, 8, 48]} /></mesh>
        <mesh geometry={heartGeom(0.05, 0.02)} material={cyan} scale={0.24} position-y={-0.01} />
      </group>
    </group>
  )
}
function Tube({ color, ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.45}><cylinderGeometry args={[0.13, 0.13, 0.9, 24, 1, true]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.25} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position-y={0.28}><cylinderGeometry args={[0.11, 0.11, 0.5, 24]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} transparent opacity={0.9} /></mesh>
      <mesh position-y={0.03}><sphereGeometry args={[0.11, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} /></mesh>
      <mesh position-y={0.9} rotation-x={Math.PI / 2}><torusGeometry args={[0.135, 0.015, 8, 24]} /><meshStandardMaterial color="#FFFFFF" /></mesh>
    </group>
  )
}
function Rack(p) {
  const m = toy('#F1F7FB', { roughness: 0.3 })
  return (
    <group {...p}>
      <mesh position-y={0.06} geometry={slab(1.5, 0.12, 0.6, 0.06, 0.02)} material={m} />
      <mesh position-y={0.55} geometry={slab(1.5, 0.08, 0.6, 0.04, 0.02)} material={m} />
      {[-0.7, 0.7].map(x => <mesh key={x} position={[x, 0.3, 0]} material={m}><boxGeometry args={[0.06, 0.5, 0.5]} /></mesh>)}
      {['#FFD84A', '#9AD2F6', '#62D6F2'].map((c, i) => <Tube key={c} color={c} position={[-0.42 + i * 0.42, 0.12, 0]} />)}
    </group>
  )
}
function Petri(p) {
  const gem = (c) => crystal(c, '#ffffff', { emissiveIntensity: 0.35, flatShading: true })
  return (
    <group {...p}>
      <mesh position-y={0.06}><cylinderGeometry args={[0.95, 0.95, 0.12, 48, 1, true]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.3} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position-y={0.01}><cylinderGeometry args={[0.95, 0.95, 0.02, 48]} /><meshPhysicalMaterial color="#F0F9FF" transparent opacity={0.6} roughness={0.1} /></mesh>
      {[['#FFD84A', -0.45, 0.1], ['#9AD2F6', 0, -0.1], ['#62D6F2', 0.45, 0.12]].map(([c, x, z], i) => <Float key={c} amp={0.03} speed={1 + i * 0.3} rot={0.2} phase={i} position={[x, 0.32, z]}><mesh material={gem(c)} scale={[0.26, 0.34, 0.26]}><octahedronGeometry args={[1, 0]} /></mesh></Float>)}
    </group>
  )
}
function Beaker({ color = '#A5D3F5', ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.55}><cylinderGeometry args={[0.55, 0.55, 1.1, 40, 1, true]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.22} roughness={0.04} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position-y={0.3}><cylinderGeometry args={[0.5, 0.5, 0.55, 40]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} transparent opacity={0.85} /></mesh>
      {[0.5, 0.7, 0.9].map(y => <mesh key={y} position={[0.36, y, 0.4]} rotation-y={0.7}><boxGeometry args={[0.18, 0.015, 0.01]} /><meshBasicMaterial color="#FFFFFF" /></mesh>)}
    </group>
  )
}
function RoundFlask({ color = '#7FD0FF', ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.5}><sphereGeometry args={[0.5, 32, 24]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.22} roughness={0.04} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position-y={0.38}><sphereGeometry args={[0.44, 32, 16, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} transparent opacity={0.85} /></mesh>
      <mesh position-y={1.15}><cylinderGeometry args={[0.12, 0.12, 0.5, 20, 1, true]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position-y={1.5}><sphereGeometry args={[0.16, 20, 16]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.4} roughness={0.05} clearcoat={1} /></mesh>
    </group>
  )
}
function Dropper() {
  return (
    <group rotation-x={Math.PI}>
      <mesh position-y={0.42}><cylinderGeometry args={[0.05, 0.02, 0.7, 16]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.45} roughness={0.05} clearcoat={1} /></mesh>
      <mesh position-y={0.36}><cylinderGeometry args={[0.035, 0.015, 0.5, 12]} /><meshStandardMaterial color="#8FE6FF" emissive="#5FC8FF" emissiveIntensity={0.7} /></mesh>
      <mesh position-y={0.02} scale={[1, 1.3, 1]} material={toy('#7BC2F0')}><sphereGeometry args={[0.1, 20, 16]} /></mesh>
    </group>
  )
}
function Goggles() {
  const lens = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#E8F4FF', transparent: true, opacity: 0.32, roughness: 0.03, clearcoat: 1, iridescence: 0.8, envMapIntensity: 1.5 }), [])
  return (
    <group position={[0, 0.55, 0.4]} rotation-x={-0.66} scale={0.78}>
      <mesh geometry={slab(1.05, 0.42, 0.16, 0.18, 0.04)} material={lens} />
      <mesh geometry={slab(1.12, 0.48, 0.08, 0.2, 0.03)} position-z={-0.08} material={toy('#A2D5F5', { roughness: 0.35 })} />
      <mesh position={[0, 0, -0.42]} rotation-x={Math.PI / 2} scale={[1, 1, 0.55]} material={toy('#68BDF2', { roughness: 0.5 })}><torusGeometry args={[0.64, 0.05, 10, 48]} /></mesh>
    </group>
  )
}
const pulseTex = () => canvasTex('mx-pulse', 512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.lineJoin = 'round'; g.lineCap = 'round'
  const path = () => { g.beginPath(); g.moveTo(40, 130); g.lineTo(180, 130); g.lineTo(215, 70); g.lineTo(255, 200); g.lineTo(290, 100); g.lineTo(320, 130); g.lineTo(470, 130); g.stroke() }
  g.shadowColor = '#8CD1FF'; g.shadowBlur = 30; g.strokeStyle = '#8CD1FF'; g.lineWidth = 16; path()
  g.shadowBlur = 8; g.strokeStyle = '#FFFFFF'; g.lineWidth = 6; path()
})
function PulseSign(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(2.0, 1.1, 0.06, 0.22, 0.02)}><meshStandardMaterial color="#D9EDFB" roughness={0.4} /></mesh>
      <mesh position-z={0.065}><planeGeometry args={[1.9, 0.95]} /><meshBasicMaterial map={pulseTex()} transparent toneMapped={false} depthWrite={false} /></mesh>
      {[[0, 0.53, 1.86, 0.04], [0, -0.53, 1.86, 0.04], [-0.96, 0, 0.04, 1.0], [0.96, 0, 0.04, 1.0]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0.04]}><boxGeometry args={[w, h, 0.04]} /><meshStandardMaterial color="#C6E8FF" emissive="#7BCAFF" emissiveIntensity={1.8} toneMapped={false} /></mesh>)}
    </group>
  )
}
function Jar({ color, ...p }) {
  return (
    <group {...p}>
      <mesh position-y={0.4}><cylinderGeometry args={[0.32, 0.32, 0.8, 28]} /><meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.25} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position-y={0.25}><cylinderGeometry args={[0.28, 0.28, 0.42, 28]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} transparent opacity={0.8} /></mesh>
      <mesh position-y={0.84} material={toy('#CCE5F6')}><cylinderGeometry args={[0.3, 0.3, 0.1, 28]} /></mesh>
    </group>
  )
}
function Lab({ mix, stir }) {
  const arc = useMemo(() => new THREE.MeshStandardMaterial({ color: '#FFE8C8', emissive: '#FFD6A0', emissiveIntensity: 1.6, toneMapped: false }), [])
  return (
    <>
      <directionalLight position={[-4, 8, 6]} intensity={1.0} color="#FFF6EA" />
      <mesh position={[0, 5, -4.2]}><planeGeometry args={[30, 14]} /><meshStandardMaterial color="#CDE3F2" roughness={0.9} /></mesh>
      {[4.0, 4.6].map((r, i) => <mesh key={r} position={[-0.6, 1.6, -4.0]} rotation-z={0.55} material={arc}><torusGeometry args={[r, 0.05, 8, 80, Math.PI * (0.42 - i * 0.05)]} /></mesh>)}
      <group position={[3.4, 1.3, -4.1]} scale={[1.35, 1.15, 1]}><ArchWindow /></group>
      <Float amp={0.08} speed={0.8} position={[2.6, 5.0, -3.9]}><Island scale={0.34} top="#CFE9C2" /></Float>
      <Float amp={0.08} speed={0.7} phase={2} position={[4.7, 4.4, -3.9]}><Island scale={0.42} top="#CFE9C2" /></Float>
      {/* Сол жақ сөрелер: банкалар мен өсімдіктер */}
      <group position={[-4.6, 0, -3.7]}>
        {[2.6, 4.4].map(y => <mesh key={y} position-y={y} geometry={slab(3.6, 0.12, 0.8, 0.04, 0.02)} material={toy('#EFF6FB', { roughness: 0.3 })} />)}
        <Jar color="#9FE3FF" position={[-0.8, 2.66, 0]} /><Jar color="#F3B6E2" position={[0.1, 2.66, 0]} scale={0.8} /><Jar color="#B4E2FF" position={[0.7, 4.46, 0]} />
        <mesh position={[1.1, 2.95, 0]} material={toy('#FFFFFF')}><cylinderGeometry args={[0.24, 0.18, 0.55, 20]} /></mesh>
      </group>
      <HangingPlant position={[-5.6, 8.3, -3.2]} scale={2.4} />
      <HangingPlant position={[-3.4, 7.4, -3.4]} scale={1.7} />
      <PulseSign position={[3.9, 2.6, -2.2]} rotation-y={-0.25} />
      {/* Үстел */}
      <mesh position={[0, -0.15, 1.2]} geometry={slab(18, 0.3, 7, 0.12, 0.04)}><meshPhysicalMaterial color="#EEF4F8" roughness={0.15} clearcoat={0.8} clearcoatRoughness={0.1} /></mesh>
      <Stand position={[1.3, 0, 0.6]} />
      <group position={[1.3, 0.72, 0.6]} scale={1.2}><Flask mix={mix} stir={stir} /></group>
      <group position={[-2.1, -0.25, 1.4]} rotation-y={0.9} scale={[-1, 1, 1]}><Robot pose="clipboard" face="joy" shadow={false} look={false} scale={1.3} headwear={<Goggles />} hold={{ R: <Dropper /> }} /></group>
      <Rack position={[-2.7, 0, 2.5]} rotation-y={0.15} />
      <Petri position={[-1.0, 0, 3.1]} />
      <Beaker position={[4.0, 0, 1.6]} />
      <RoundFlask position={[4.9, 0, 0.3]} />
      <Sparkle position={[-1.0, 4.3, 0.5]} scale={0.12} /><Sparkle position={[3.2, 4.0, 0.6]} scale={0.09} phase={2} color="#FFE08A" />
    </>
  )
}

// ---------------- UI ----------------
const DEFAULT = [{ k: 'joy', v: 70 }, { k: 'anxiety', v: 35 }, { k: 'calm', v: 85 }]
export default function EmotionMixer3D() {
  const { reward, unlock } = useApp()
  const [mix, setMix] = useState(DEFAULT)
  const [stir, setStir] = useState(false)
  const [res, setRes] = useState(null)
  const [ai, setAi] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(null)
  const done = useRef(false)
  const used = new Set(mix.map(m => m.k))

  const swap = (i, k) => { setMix(m => m.map((x, j) => j === i ? { ...x, k } : x)); setPick(null); setRes(null); setAi(null); uiSound('tap') }
  const go = () => {
    if (stir) return
    setStir(true); setAi(null); chime('tap')
    setTimeout(() => {
      setStir(false); setRes(comboOf(mix)); chime('ok')
      if (!done.current) { done.current = true; reward({ xp: 20, coins: 6, reason: 'Эмоция араластырғышы' }); unlock('mixer'); fireworks() }
    }, 2600)
  }
  const explain = async () => {
    setBusy(true)
    const desc = mix.map(m => `${m.v}% ${EMOTIONS[m.k].kk}`).join(', ')
    try { const r = await api('/api/generate', { prompt: `Оқушы қазір мынадай аралас сезімде: ${desc}. Аралас сезімдердің қалыпты екенін жылы түсіндір, 1 мысал және 1 пайдалы кеңес бер. 3-4 сөйлем.` }); setAi(r.text) }
    catch { setAi(`**${desc}** — ${res?.[0] || 'аралас күй'}. ${res?.[1] || ''} Әр сезімді атап, қабылдау — эмоционалды интеллекттің маңызды дағдысы.`) }
    setBusy(false)
  }

  return (
    <div className="mx">
      <style>{CSS}</style>
      <a href="#/games" className="mx-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="mx-head"><span className="mx-ico"><Gamepad2 strokeWidth={2} /></span><h1>Эмоция араластырғышы</h1></div>
      <div className="mx-panel">
        <section className="mx-stage">
          <CardScene camera={{ position: [0.4, 4.4, 11.0], fov: 38 }} target={[0.6, 2.0, 0]} lights={{ intensity: 0.85, env: 0.55 }} label="Зертхана: робот колбаға эмоция тамызып, араластырып жатыр">
            <Lab mix={mix} stir={stir} />
          </CardScene>
          <AnimatePresence>{stir && <motion.div className="mx-stir" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Sparkles strokeWidth={2} />Араластырып жатырмыз…</motion.div>}</AnimatePresence>
        </section>
        <div className="mx-side">
          <section className="mx-card">
            {mix.map((m, i) => (
              <div key={i} className="mx-row">
                <button type="button" className="mx-gem" onClick={() => setPick(p => p === i ? null : i)} aria-label={`${EMOTIONS[m.k].kk} — эмоцияны ауыстыру`} aria-expanded={pick === i}>
                  <Slot className="mx-gem3d" camera={{ position: [0, 0, 1.75], fov: 30 }} target={[0, 0, 0]}><EmotionGem emotion={m.k} tint={MIXC[m.k]} glow={false} /></Slot>
                </button>
                <div className="mx-info">
                  <div className="mx-name"><b>{EMOTIONS[m.k].kk}</b><span>{m.v}%</span></div>
                  <input type="range" min="0" max="100" value={m.v} style={{ '--p': `${m.v}%` }} aria-label={`${EMOTIONS[m.k].kk} қарқындылығы`}
                    onChange={(e) => { const v = +e.target.value; setMix(x => x.map((y, j) => j === i ? { ...y, v } : y)); setRes(null) }} />
                </div>
                <AnimatePresence>{pick === i && (
                  <motion.div className="mx-menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    {EMO_KEYS.filter(k => k === m.k || !used.has(k)).map(k => <button type="button" key={k} onClick={() => swap(i, k)} className={k === m.k ? 'on' : ''}><i style={{ background: MIXC[k][0] }} />{EMOTIONS[k].kk}</button>)}
                  </motion.div>
                )}</AnimatePresence>
              </div>
            ))}
            <motion.button type="button" className="mx-go" onClick={go} disabled={stir} whileTap={{ scale: 0.97 }}><FlaskConical strokeWidth={2} /><span>{stir ? 'Араласуда…' : 'Араластыру'}</span><ChevronRight strokeWidth={2.4} /></motion.button>
          </section>
          <motion.section className="mx-res" layout>
            <span className="mx-ok"><Check strokeWidth={3} /></span>
            <div className="mx-rt">
              {res ? <><b>{res[0]}</b><p>{res[1]}</p></> : <b>Бірнеше сезімді қатар сезіну қалыпты.</b>}
              {res && !ai && <button type="button" className="mx-ai" onClick={explain} disabled={busy}><Sparkles strokeWidth={2} />{busy ? 'ЖИ ойланып жатыр…' : 'ЖИ түсіндірмесі'}</button>}
              {ai && <div className="mx-aitext"><Markdown text={ai} /></div>}
            </div>
          </motion.section>
        </div>
      </div>
    </div>
  )
}

const CSS = `
.mx { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.mx-back { display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(14 * var(--u)); margin: calc(-74 * var(--u)) 0 0 calc(10 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.6); font-size: calc(19 * var(--u)); color: #2282B8; font-weight: 500; position: relative; z-index: 2; } .mx-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.mx-head { display: flex; align-items: center; gap: calc(18 * var(--u)); margin: calc(40 * var(--u)) 0 0 calc(14 * var(--u)); }
.mx-ico { width: calc(66 * var(--u)); height: calc(66 * var(--u)); border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle, #fff 30%, rgba(255,255,255,0) 72%); color: #45A6E0; } .mx-ico svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
.mx-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; }
.mx-panel { display: grid; grid-template-columns: calc(830 * var(--u)) minmax(0, 1fr); gap: calc(20 * var(--u)); margin-top: calc(34 * var(--u)); padding: 0 calc(14 * var(--u)) 0 0; height: calc(732 * var(--u)); border-radius: calc(36 * var(--u)); background: rgba(255,255,255,.4); border: 1.5px solid rgba(255,255,255,.9); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 144, 190,.4); }
.mx-stage { position: relative; border-radius: calc(34 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #D8EAF6, #C6DEEE); }
.mx-stir { position: absolute; z-index: 2; left: 50%; bottom: calc(24 * var(--u)); transform: translateX(-50%); display: inline-flex; align-items: center; gap: 8px; padding: calc(10 * var(--u)) calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); color: #2F95CF; font-weight: 600; font-size: calc(18 * var(--u)); backdrop-filter: blur(8px); } .mx-stir svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.mx-side { display: flex; flex-direction: column; gap: calc(20 * var(--u)); padding: calc(32 * var(--u)) 0 calc(54 * var(--u)); min-width: 0; }
.mx-card { padding: calc(14 * var(--u)) calc(20 * var(--u)) calc(30 * var(--u)); border-radius: calc(30 * var(--u)); background: rgba(255,255,255,.72); border: 1.5px solid rgba(255,255,255,.95); }
.mx-row { position: relative; display: flex; align-items: center; gap: calc(20 * var(--u)); padding: calc(18 * var(--u)) 0 calc(20 * var(--u)); border-bottom: 1.5px solid #E0EDF5; }
.mx-gem { flex: none; width: calc(76 * var(--u)); height: calc(76 * var(--u)); border-radius: 50%; } .mx-gem3d { width: 100%; height: 100%; }
.mx-info { flex: 1; min-width: 0; } .mx-name { display: flex; justify-content: space-between; align-items: baseline; } .mx-name b { font-size: calc(22 * var(--u)); font-weight: 700; color: #12242E; } .mx-name span { font-size: calc(21 * var(--u)); font-weight: 600; color: #12242E; }
.mx-info input { -webkit-appearance: none; appearance: none; width: 100%; height: calc(20 * var(--u)); margin-top: calc(14 * var(--u)); border-radius: 999px; background: linear-gradient(90deg, #3EADF0, #64C4FF var(--p), #DCEDF8 var(--p)); outline: none; cursor: pointer; }
.mx-info input::-webkit-slider-thumb { -webkit-appearance: none; width: calc(32 * var(--u)); height: calc(32 * var(--u)); border-radius: 50%; background: #fff; border: calc(3 * var(--u)) solid #B6E3FF; box-shadow: 0 3px 10px rgba(50, 156, 220,.35); }
.mx-info input::-moz-range-thumb { width: 26px; height: 26px; border-radius: 50%; background: #fff; border: 3px solid #B6E3FF; }
.mx-menu { position: absolute; left: 0; top: calc(100% - 8px); z-index: 10; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; width: 280px; padding: 8px; border-radius: 16px; background: #fff; box-shadow: 0 18px 40px -14px rgba(40, 117, 160,.5); }
.mx-menu button { display: flex; align-items: center; gap: 8px; padding: 7px 9px; border-radius: 9px; font-size: 13px; color: #273B46; text-align: left; } .mx-menu button:hover, .mx-menu button.on { background: #EDF8FF; } .mx-menu i { width: 12px; height: 12px; border-radius: 50%; flex: none; }
.mx-go { display: flex; align-items: center; justify-content: center; gap: calc(20 * var(--u)); width: 100%; height: calc(72 * var(--u)); margin-top: calc(34 * var(--u)); border-radius: calc(22 * var(--u)); color: #fff; font-size: calc(28 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #56BEFF, #2F9DE0); box-shadow: 0 calc(16 * var(--u)) calc(30 * var(--u)) calc(-14 * var(--u)) #2F9DE0, inset 0 2px 0 rgba(255,255,255,.3); } .mx-go:disabled { opacity: .75; }
.mx-go svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); } .mx-go span { flex: 1; max-width: calc(200 * var(--u)); text-align: left; }
.mx-res { display: flex; align-items: flex-start; gap: calc(20 * var(--u)); padding: calc(26 * var(--u)) calc(24 * var(--u)); border-radius: calc(30 * var(--u)); background: linear-gradient(135deg, rgba(240,255,250,.85), rgba(235,244,255,.85)); border: 1.5px solid rgba(255,255,255,.95); max-height: calc(300 * var(--u)); overflow-y: auto; }
.mx-ok { flex: none; width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #7FF0C8, #2FCB98); box-shadow: 0 6px 14px -6px #2FCB98; } .mx-ok svg { width: 55%; height: 55%; }
.mx-rt { min-width: 0; } .mx-rt b { display: block; font-size: calc(24 * var(--u)); font-weight: 700; color: #12242E; line-height: 1.3; } .mx-rt p { margin: 6px 0 0; font-size: calc(17 * var(--u)); color: #475B66; line-height: 1.4; }
.mx-ai { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; height: calc(36 * var(--u)); padding: 0 calc(14 * var(--u)); border-radius: 999px; background: #E6F5FF; color: #2F95CF; font-size: calc(15 * var(--u)); font-weight: 600; } .mx-ai svg { width: calc(16 * var(--u)); height: calc(16 * var(--u)); }
.mx-aitext { margin-top: 10px; font-size: calc(16 * var(--u)); color: #273B46; line-height: 1.45; }
@media (max-width: 1023px) {
  .mx { --u: 1px; } .mx-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .mx-head { margin: 10px 0 0; } .mx-ico { width: 40px; height: 40px; } .mx-ico svg { width: 28px; height: 28px; } .mx-head h1 { font-size: 22px; }
  .mx-panel { grid-template-columns: minmax(0, 1fr); height: auto; padding: 0; gap: 12px; margin-top: 12px; background: none; border: 0; box-shadow: none; }
  .mx-stage { height: 380px; border-radius: 24px; } .mx-side { padding: 0; gap: 12px; } .mx-card { padding: 6px 14px 16px; border-radius: 24px; }
  .mx-row { gap: 12px; padding: 12px 0; } .mx-gem { width: 54px; height: 54px; } .mx-name b { font-size: 16px; } .mx-name span { font-size: 15px; } .mx-info input { height: 14px; margin-top: 8px; } .mx-info input::-webkit-slider-thumb { width: 26px; height: 26px; }
  .mx-go { height: 54px; font-size: 19px; margin-top: 16px; border-radius: 16px; } .mx-go svg { width: 22px; height: 22px; } .mx-go span { max-width: 140px; }
  .mx-res { padding: 16px; border-radius: 22px; max-height: none; } .mx-ok { width: 40px; height: 40px; } .mx-rt b { font-size: 17px; } .mx-rt p { font-size: 14px; } .mx-ai { height: 32px; font-size: 13px; } .mx-aitext { font-size: 14px; }
}
`

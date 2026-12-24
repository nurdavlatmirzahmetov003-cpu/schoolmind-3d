// 61-блок: Көзқарасты ауыстыру (12-eq-games-08) — 3D сурет сыныбы: Аяру мен Әли бір затқа қол созып тұр.
// «Көзқарасты ауыстыр» камераны екінші кейіпкердің иығының артына бұрады, ой бұлты соның ойын көрсетеді.
// Сезімін болжа → көзқарасты ауыстыр → ортақ шешім ұсын. 6 жағдай, 4 жүрек, Airi кеңес береді.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { ChevronLeft, ChevronRight, Gamepad2, Pause, Play, Volume2, VolumeX, Maximize, Minimize, Cloud, HelpCircle, RefreshCcw, Lightbulb, Heart, RotateCcw, Check } from 'lucide-react'
import { useApp } from '../lib/store'
import { EMOTIONS } from '../lib/emotions'
import { speak } from '../lib/voice'
import { uiSound, chime, fireworks } from '../lib/fx'
import { Avatar } from '../components/ui'
import { CardScene, Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { Kid } from '../three/library/Coop3D'
import { Headphones, Gamepad, Sparkle } from '../three/library/Props'
import { Ball, BookStack } from '../three/library/PlayRoom3D'
import { Laptop } from '../three/library/Settings3D'
import { HangingPlant, canvasTex } from '../three/library/PetRoom3D'
import { toy, heartGeom, slab, glowTex } from '../three/library/materials'

const WHO = ['Аяру', 'Әли']
export const CASES = [
  { obj: 'sketch', text: 'Аяру мен Әли бір сурет альбомын алмақ болды. Аяру оны ертерек сұрап қойған еді, ал Әли ертеңгі өнер байқауына дайындалуы керек.',
    sides: [{ thought: 'Ол мені тыңдамады деп ойладым.', feel: ['disappointment', 'anger'] }, { thought: 'Байқау ертең, альбомсыз үлгермеймін деп қорықтым.', feel: ['anxiety', 'fear'] }],
    sol: [{ t: 'Кезекпен қолданамыз: бүгін Әли, ертең Аяру. Келесіде алдын ала келісеміз.', good: true }, { t: 'Альбомды күшпен тартып аламын.', good: false }, { t: 'Ренжіп, онымен сөйлеспей кетемін.', good: false }] },
  { obj: 'pad', text: 'Үзілісте екеуі бір геймпадты қалады. Әли енді ғана ойнай бастап еді, Аяру келіп: «Менің кезегім!» деді.',
    sides: [{ thought: 'Ұзақ күттім, мені елемей отыр деп ойладым.', feel: ['anger', 'disappointment'] }, { thought: 'Енді ғана бастап едім, мені қуып жібергісі келеді деп ойладым.', feel: ['surprise', 'anger'] }],
    sol: [{ t: 'Таймер қойып, 10 минуттан кезекпен ойнаймыз.', good: true }, { t: 'Геймпадты жасырып қоямын.', good: false }, { t: 'Бірден мұғалімге шағымданамын.', good: false }] },
  { obj: 'headphones', text: 'Аяру Әлидің құлаққабын сұрамай алып кетті. Әли оны іздеп жүріп, сабаққа кешікті.',
    sides: [{ thought: 'Бір минутқа ғана алып, қайтарамын деп ойладым.', feel: ['surprise', 'anxiety'] }, { thought: 'Затымды сұрамай алды, мені сыйламады деп ойладым.', feel: ['anger', 'disappointment'] }],
    sol: [{ t: 'Аяру кешірім сұрап, енді сұрап алатынын айтады. Әли ренжігенін сабырмен жеткізеді.', good: true }, { t: 'Әли де Аярудың затын сұрамай алады.', good: false }, { t: 'Екеуі бір-бірін кінәлап айқайлайды.', good: false }] },
  { obj: 'book', text: 'Топтық жобада Әли барлық слайдты өзі жасап қойды. Аяру өз идеясын айтып үлгермеді.',
    sides: [{ thought: 'Менің пікірім маңызды емес деп ойладым.', feel: ['sadness', 'disappointment'] }, { thought: 'Уақыт аз, тезірек бітірсем көмектесемін деп ойладым.', feel: ['anxiety', 'joy'] }],
    sol: [{ t: 'Жұмысты бөліп, Аярудың идеясын да жобаға қосамыз.', good: true }, { t: 'Аяру жобадан мүлде бас тартады.', good: false }, { t: 'Әли «менікі дұрыс» деп ештеңе өзгертпейді.', good: false }] },
  { obj: 'ball', text: 'Ойын кезінде Аяру допты абайсызда сыртқа лақтырып жіберді. Әлидің командасы ұпай жоғалтты.',
    sides: [{ thought: 'Абайсызда болды, бәрі маған ашуланады деп қорықтым.', feel: ['fear', 'sadness'] }, { thought: 'Жеңіске жақын едік, сондықтан қатты ренжідім.', feel: ['disappointment', 'anger'] }],
    sol: [{ t: 'Әли: «Ештеңе етпейді, келесі жолы жеңеміз», — дейді. Аяру бірге жаттығуды ұсынады.', good: true }, { t: 'Әли Аяруды командадан шығарады.', good: false }, { t: 'Аяру ойыннан мүлде кетіп қалады.', good: false }] },
  { obj: 'laptop', text: 'Аяру Әлидің ноутбугіне су төгіп алды. Ноутбук жұмыс істеп тұр, бірақ Әли қатты шошып кетті.',
    sides: [{ thought: 'Әдейі істемедім, енді ол менімен дос болмайды деп қорықтым.', feel: ['fear', 'anxiety'] }, { thought: 'Ішінде бүкіл жобам бар, жоғалып кете ме деп шошыдым.', feel: ['fear', 'anger'] }],
    sol: [{ t: 'Аяру кешірім сұрап, бірге сүртеді және файлдарды сақтауға көмектеседі.', good: true }, { t: 'Аяру: «Бұл сенің кінәң», — дейді.', good: false }, { t: 'Әли де Аярудың сөмкесіне су төгеді.', good: false }] },
]
const GUESS = ['joy', 'sadness', 'anger', 'fear', 'anxiety', 'disappointment', 'surprise', 'calm']
const HEARTS = 4

// ---------------- 3D ----------------
const sketchTex = () => canvasTex('ps-sketch', 512, 384, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#F6C9E8'); gr.addColorStop(0.55, '#B6DCF5'); gr.addColorStop(1, '#8FC2E0'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.fillStyle = '#FFF2C8'; g.beginPath(); g.arc(w * 0.7, h * 0.35, 34, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#7BB5D6'; g.beginPath(); g.moveTo(0, h * 0.75); g.lineTo(w * 0.25, h * 0.45); g.lineTo(w * 0.45, h * 0.7); g.lineTo(w * 0.65, h * 0.5); g.lineTo(w, h * 0.8); g.lineTo(w, h); g.lineTo(0, h); g.fill()
  g.fillStyle = '#619DBE'; g.beginPath(); g.moveTo(0, h * 0.9); g.lineTo(w * 0.4, h * 0.72); g.lineTo(w, h * 0.95); g.lineTo(w, h); g.lineTo(0, h); g.fill()
})
const paintTex = (k, a, b) => canvasTex('ps-paint-' + k, 256, 320, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,240,210,.85)'; g.beginPath(); g.arc(w * 0.5, h * 0.55, 30, 0, Math.PI * 2); g.fill()
  g.fillStyle = 'rgba(90, 147, 180,.75)'; g.beginPath(); g.moveTo(0, h * 0.8); g.lineTo(w * 0.35, h * 0.55); g.lineTo(w * 0.6, h * 0.75); g.lineTo(w, h * 0.6); g.lineTo(w, h); g.lineTo(0, h); g.fill()
})
const blossomTex = () => canvasTex('ps-blossom', 512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#DCEBFF'); gr.addColorStop(1, '#E6F3FF'); g.fillStyle = gr; g.fillRect(0, 0, w, h)
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 220; i++) { g.fillStyle = ['#F7B6D8', '#EFA0CB', '#FBD0E6', '#E79AD0'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.arc(rnd() * w, h * 0.15 + rnd() * h * 0.6, 8 + rnd() * 26, 0, Math.PI * 2); g.fill() }
  g.globalAlpha = 1; g.fillStyle = '#B7D9A8'; g.fillRect(0, h * 0.82, w, h * 0.18)
})
function Sketchbook(p) {
  return (
    <group {...p}>
      <mesh geometry={slab(1.5, 1.1, 0.06, 0.04, 0.015)} rotation-x={-Math.PI / 2} material={toy('#F4FBFF', { roughness: 0.8 })} />
      <mesh position-y={0.075} rotation-x={-Math.PI / 2}><planeGeometry args={[1.38, 1.0]} /><meshStandardMaterial map={sketchTex()} roughness={0.8} /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-0.7 + i * 0.175, 0.05, -0.56]} rotation-y={Math.PI / 2}><torusGeometry args={[0.045, 0.012, 8, 16]} /><meshStandardMaterial color="#9AB0B8" metalness={0.7} roughness={0.3} /></mesh>)}
    </group>
  )
}
function PencilCup(p) {
  const cols = ['#C9A57A', '#6BB3E0', '#E9C46A', '#5FA8E8', '#D9787A']
  return (
    <group {...p}>
      <mesh position-y={0.42}><cylinderGeometry args={[0.32, 0.27, 0.84, 32]} /><meshPhysicalMaterial color="#EEF2FA" roughness={0.3} clearcoat={0.8} /></mesh>
      {[[0.1, 0.05], [-0.1, 0.0], [0.15, -0.12]].map(([x, z], i) => <mesh key={i} position={[x, 0.55, z + 0.25]}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color="#7C9CE0" transparent opacity={0.6} /></mesh>)}
      {cols.map((c, i) => <group key={i} position={[(i - 2) * 0.09, 0.95, (i % 2) * 0.08 - 0.04]} rotation={[0.1 * (i % 2 ? 1 : -1), 0, (i - 2) * 0.14]}><mesh position-y={0.25}><cylinderGeometry args={[0.025, 0.025, 1.0, 10]} /><meshStandardMaterial color={c} roughness={0.5} /></mesh><mesh position-y={0.82}><coneGeometry args={[0.04, 0.16, 10]} /><meshStandardMaterial color="#2E4A5C" /></mesh></group>)}
    </group>
  )
}
function PaintBox(p) {
  const c = ['#F25A6E', '#F5A524', '#FFD84A', '#5FD38D', '#4FA8F0', '#6BB3E0', '#F27FC0', '#8FE6FF']
  return (
    <group {...p}>
      <mesh geometry={slab(1.3, 0.12, 0.7, 0.06, 0.02)} material={toy('#FFFFFF', { roughness: 0.3 })} />
      {c.map((col, i) => <mesh key={i} position={[-0.45 + (i % 4) * 0.3, 0.07, -0.15 + Math.floor(i / 4) * 0.3]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.11, 20]} /><meshStandardMaterial color={col} roughness={0.3} /></mesh>)}
    </group>
  )
}
function Bottle(p) {
  return (
    <group {...p}>
      <mesh position-y={0.55}><cylinderGeometry args={[0.3, 0.3, 1.1, 32]} /><meshPhysicalMaterial color="#B2E1FF" transparent opacity={0.6} roughness={0.08} clearcoat={1} /></mesh>
      <mesh position-y={1.18} material={toy('#7BC2EF')}><cylinderGeometry args={[0.24, 0.26, 0.18, 24]} /></mesh>
      <mesh position={[0, 1.34, 0]} rotation-y={Math.PI / 2} material={toy('#7BC2EF')}><torusGeometry args={[0.12, 0.035, 8, 20, Math.PI]} /></mesh>
      <mesh position={[0, 0.5, 0.29]} geometry={heartGeom(0.02, 0.01)} scale={0.28}><meshStandardMaterial color="#E9F6FF" emissive="#D6EFFF" emissiveIntensity={0.6} /></mesh>
    </group>
  )
}
function Easel(p) {
  const wood = toy('#C9A57A', { roughness: 0.6 })
  return (
    <group {...p}>
      {[-0.55, 0.55].map(x => <mesh key={x} position={[x, 1.6, 0]} rotation-z={x * -0.12} material={wood}><boxGeometry args={[0.1, 3.4, 0.1]} /></mesh>)}
      <mesh position={[0, 1.5, -0.5]} rotation-x={0.3} material={wood}><boxGeometry args={[0.1, 3.2, 0.1]} /></mesh>
      <mesh position={[0, 1.6, 0.06]} material={wood}><boxGeometry args={[1.4, 0.08, 0.2]} /></mesh>
      <mesh position={[0, 2.35, 0.1]} geometry={slab(1.5, 1.2, 0.06, 0.02, 0.01)} material={toy('#FFFFFF')} />
      <mesh position={[0, 2.35, 0.145]}><planeGeometry args={[1.36, 1.06]} /><meshStandardMaterial map={paintTex('easel', '#C7D8FF', '#D5EDFF')} /></mesh>
    </group>
  )
}
function Bust(p) {
  const m = toy('#EFF4F8', { roughness: 0.55 })
  return (
    <group {...p}>
      <mesh position-y={0.12} material={m}><cylinderGeometry args={[0.3, 0.36, 0.24, 24]} /></mesh>
      <mesh position-y={0.5} scale={[1, 0.7, 0.75]} material={m}><sphereGeometry args={[0.42, 24, 18]} /></mesh>
      <mesh position-y={0.82} material={m}><cylinderGeometry args={[0.12, 0.14, 0.2, 16]} /></mesh>
      <mesh position-y={1.12} scale={[0.85, 1, 0.95]} material={m}><sphereGeometry args={[0.3, 28, 22]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * 0.8) * 0.22, 1.3 + (i % 2) * 0.04, Math.sin(i * 0.8) * 0.2 - 0.03]} material={m}><sphereGeometry args={[0.09, 12, 10]} /></mesh>)}
    </group>
  )
}
function Palette(p) {
  const c = ['#F25A6E', '#FFD84A', '#5FA8E8', '#5FD38D', '#9AD2F6']
  return (
    <group {...p}>
      <mesh scale={[1, 0.8, 1]} material={toy('#E7C9A0', { roughness: 0.6 })}><cylinderGeometry args={[0.45, 0.45, 0.05, 32]} /></mesh>
      {c.map((col, i) => <mesh key={i} position={[Math.cos(i * 1.1 + 0.4) * 0.28, 0.04, Math.sin(i * 1.1 + 0.4) * 0.22]}><sphereGeometry args={[0.06, 12, 8]} /><meshStandardMaterial color={col} /></mesh>)}
    </group>
  )
}
function ArtRoom() {
  const wall = '#D0E3F0', shelf = toy('#FFFFFF', { roughness: 0.4 })
  return (
    <>
      <directionalLight position={[5, 7, 4]} intensity={1.15} color="#FFF0DC" />
      <mesh position={[0, 4, -5]}><planeGeometry args={[30, 12]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
      <mesh position={[7.5, 4, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[16, 12]} /><meshStandardMaterial color="#C6DEEE" roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}><planeGeometry args={[30, 20]} /><meshStandardMaterial color="#BBD0DF" roughness={0.8} /></mesh>
      {/* Терезе: сакура бағы */}
      <group position={[7.45, 3.6, -1.2]} rotation-y={-Math.PI / 2}>
        <mesh><planeGeometry args={[6, 4.6]} /><meshBasicMaterial map={blossomTex()} toneMapped={false} /></mesh>
        {[-3, -1, 1, 3].map(x => <mesh key={x} position={[x, 0, 0.05]}><boxGeometry args={[0.12, 4.7, 0.12]} /><meshStandardMaterial color="#F4FBFF" /></mesh>)}
        {[-2.3, 0, 2.3].map(y => <mesh key={y} position={[0, y, 0.05]}><boxGeometry args={[6.1, 0.12, 0.12]} /><meshStandardMaterial color="#F4FBFF" /></mesh>)}
      </group>
      <sprite position={[5.8, 3.6, -1.2]} scale={[5, 6, 1]}><spriteMaterial map={glowTex()} color="#FFF2E0" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
      {/* Сөрелер */}
      <group position={[-0.6, 0, -4.7]}>
        {[2.4, 3.5, 4.6].map(y => <mesh key={y} position-y={y} geometry={slab(4.2, 0.1, 0.7, 0.03, 0.02)} material={shelf} />)}
        {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-1.8 + i * 0.22, 3.88, 0]} rotation-z={i === 6 ? 0.25 : 0} material={toy(['#6BB3E0', '#9AD2F6', '#5FA8E8', '#F27FC0', '#B6E3FF', '#7FD0E8', '#7BC2EF'][i])}><boxGeometry args={[0.18, 0.66, 0.5]} /></mesh>)}
        <Bust position={[0.8, 3.55, 0]} />
        <group position={[-1.4, 2.45, 0]}>{['#F27FC0', '#8FE6FF', '#FFD84A'].map((c, i) => <mesh key={c} position={[i * 0.35, 0.22, 0]}><cylinderGeometry args={[0.13, 0.13, 0.44, 16]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>)}</group>
        <PencilCup position={[0.6, 2.45, 0]} scale={0.7} /><PencilCup position={[1.3, 2.45, 0]} scale={0.6} />
      </group>
      <HangingPlant position={[-1.3, 6.9, -4.3]} scale={2.2} />
      <Palette position={[1.6, 5.0, -4.85]} rotation-x={Math.PI / 2} />
      <group position={[3.3, 4.1, -4.9]}><mesh geometry={slab(1.7, 2.1, 0.08, 0.04, 0.02)} material={toy('#FFFFFF')} /><mesh position-z={0.06}><planeGeometry args={[1.5, 1.9]} /><meshStandardMaterial map={paintTex('sunset', '#8BC6E8', '#F7B6C8')} /></mesh></group>
      <Easel position={[-4.8, 0, -2.4]} rotation-y={0.45} />
      <group position={[-4.2, 0.02, -2.0]} rotation-y={0.5}><mesh position={[0, 0.9, 0]} geometry={slab(1.5, 1.2, 0.05, 0.02, 0.01)} material={toy('#FFFFFF')} rotation-x={-0.25} /></group>
    </>
  )
}
function CenterObj({ kind }) {
  if (kind === 'pad') return <group position={[0, 1.22, 0.1]} rotation-x={-1.2}><Gamepad scale={0.5} color="#DCF1FF" /></group>
  if (kind === 'headphones') return <group position={[0, 1.24, 0.1]} rotation-x={-1.2}><Headphones scale={0.6} /></group>
  if (kind === 'book') return <BookStack position={[0, 1.08, 0.1]} scale={0.8} colors={['#7BC2EF', '#7FB8E8']} />
  if (kind === 'ball') return <Ball position={[0, 1.5, 0.1]} scale={0.8} />
  if (kind === 'laptop') return <group position={[0, 1.08, 0.0]} scale={0.9}><Laptop /></group>
  return <Sketchbook position={[0, 1.1, 0.25]} rotation-y={0.12} />
}
const CAMS = [
  { pos: [0, 3.5, 7.4], tgt: [0, 2.0, 0] },             // жалпы көрініс
  { pos: [-4.1, 3.3, 3.6], tgt: [1.6, 1.8, -0.5] },        // Аярудың көзімен
  { pos: [4.1, 3.3, 3.6], tgt: [-1.6, 1.8, -0.5] },        // Әлидің көзімен
]
function CamRig({ view }) {
  const { camera } = useThree()
  const tgt = useRef(new THREE.Vector3(...CAMS[0].tgt)), P = useMemo(() => new THREE.Vector3(), []), T = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const c = CAMS[view]; P.set(...c.pos); T.set(...c.tgt)
    camera.position.lerp(P, 1 - Math.exp(-dt * 2.6)); tgt.current.lerp(T, 1 - Math.exp(-dt * 2.6)); camera.lookAt(tgt.current)
  })
  return null
}
function Scene({ kind, view, moods, solved }) {
  const desk = toy('#D9B48C', { roughness: 0.55 })
  return (
    <>
      <CamRig view={view} />
      <ArtRoom />
      <mesh position={[0, 0.97, 0.3]} geometry={slab(7.5, 0.16, 3.4, 0.08, 0.03)} material={desk} />
      {[[-3.4, -1.2], [3.4, -1.2], [-3.4, 1.8], [3.4, 1.8]].map(([x, z], i) => <mesh key={i} position={[x, 0.45, z]} material={toy('#B89068')}><boxGeometry args={[0.16, 0.9, 0.16]} /></mesh>)}
      <group position={[-1.8, 1.7, -0.5]} rotation={[0.2, 0.62, 0]} scale={1.32}>
        <Kid girl pad={false} reach={!solved} mood={moods[0]} top="#A0D4F5" />
        <group position={[0, 0.45, 0.05]} rotation-x={0.25}><Headphones scale={0.62} color="#DCF1FF" /></group>
      </group>
      <group position={[1.8, 1.7, -0.5]} rotation={[0.2, -0.62, 0]} scale={1.34}>
        <Kid girl={false} pad={false} reach={!solved} mood={moods[1]} top="#E6D8C2" />
        <mesh position={[0, 0.0, 0]} scale={[1.06, 1.02, 1.06]}><sphereGeometry args={[0.55, 24, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.35]} /><meshStandardMaterial color="#2F667A" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      </group>
      <CenterObj kind={kind} />
      <PencilCup position={[-2.7, 1.05, 1.3]} />
      <PaintBox position={[-1.6, 1.1, 1.6]} rotation-y={0.2} />
      <Bottle position={[2.7, 1.05, 1.7]} scale={0.85} />
      <BookStack position={[2.9, 1.05, 0.7]} rotation-y={-0.4} scale={0.9} colors={['#7E9BE6', '#B6E3FF']} />
      {solved && <><Sparkle position={[0, 2.8, 0.2]} scale={0.18} /><Sparkle position={[-0.8, 2.5, 0.4]} scale={0.1} phase={2} color="#FFE08A" /><Sparkle position={[0.9, 2.6, 0.3]} scale={0.12} phase={1} /></>}
      {!solved && view === 0 && [[-0.25, 0.3], [0, 0.42], [0.25, 0.3]].map(([x, h], i) => <mesh key={i} position={[x * 1.6, 1.55 + h, 0.4]} rotation-z={-x * 1.6}><capsuleGeometry args={[0.035, 0.22, 4, 8]} /><meshStandardMaterial color="#FFE14D" emissive="#FFD21F" emissiveIntensity={0.8} /></mesh>)}
    </>
  )
}

// ---------------- UI ----------------
export default function PerspectiveSwitch3D() {
  const { reward, unlock } = useApp()
  const [ci, setCi] = useState(0)
  const [p, setP] = useState(0)               // кімнің орнындасың
  const [view, setView] = useState(0)          // 0 — жалпы, 1/2 — иық артынан
  const [hearts, setHearts] = useState(HEARTS)
  const [open, setOpen] = useState(null)       // 'feel' | 'sol'
  const [guessed, setGuessed] = useState([null, null])
  const [airi, setAiri] = useState(null)
  const [solved, setSolved] = useState(false)
  const [paused, setPaused] = useState(false)
  const [voice, setVoice] = useState(true)
  const [full, setFull] = useState(false)
  const [over, setOver] = useState(false)
  const stage = useRef(null)
  const c = CASES[ci], other = 1 - p
  const moods = solved ? ['happy', 'happy'] : c.sides.map(s => s.feel.some(f => ['joy', 'calm', 'surprise'].includes(f)) && !s.feel.some(f => ['anger', 'sadness', 'fear'].includes(f)) ? 'happy' : 'sad')
  const say = (t) => { setAiri(t); if (voice) speak(t) }

  useEffect(() => { setAiri(null); if (voice) speak(c.text) }, [ci]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])

  const switchP = (to = other) => { setP(to); setView(to + 1); setOpen(null); uiSound('tap'); say(`Енді сен — ${WHO[to]}. ${WHO[1 - to]} не сезінуі мүмкін?`) }
  const guess = (k) => {
    const ok = c.sides[other].feel.includes(k)
    const g = [...guessed]; g[p] = k; setGuessed(g)
    if (ok) { chime('ok'); say(`Дұрыс! ${WHO[other]}: «${c.sides[other].thought}»`) }
    else { chime('bad'); setHearts(h => { const n = h - 1; if (n <= 0) setOver(true); return n }); say(`Ойланып көр: ${WHO[other]} «${c.sides[other].thought}» Сондықтан ол ${c.sides[other].feel.map(f => EMOTIONS[f].kk.toLowerCase()).join(' не ')} сезінуі мүмкін.`) }
    setOpen(null)
  }
  const choose = (s) => {
    if (s.good) {
      setSolved(true); setOpen(null); chime('win'); fireworks(); setView(0)
      say('Керемет! Екеуінің де сезімін ескердің — бұл нағыз эмпатия.')
      reward({ xp: 30, coins: 10, reason: 'Ортақ шешім' })
      if (ci === CASES.length - 1) unlock('perspective')
    } else { chime('bad'); setHearts(h => { const n = h - 1; if (n <= 0) setOver(true); return n }); say('Бұл шешім біреудің ғана сезімін ескереді. Екеуіне де әділ жолды таңдап көр.') }
  }
  const next = () => {
    if (ci === CASES.length - 1) { location.hash = `#/games/victory?g=perspective`; return }
    setCi(ci + 1); setP(0); setView(0); setGuessed([null, null]); setSolved(false); setOpen(null); uiSound('tap')
  }
  const restart = () => { setCi(0); setP(0); setView(0); setHearts(HEARTS); setGuessed([null, null]); setSolved(false); setOver(false); setOpen(null); setAiri(null) }
  const toggleFull = async () => { try { if (!document.fullscreenElement) await stage.current.requestFullscreen(); else await document.exitFullscreen() } catch { /* қолдамайды */ } }
  const order = useMemo(() => { const want = c.sides[1 - p].feel; const rest = GUESS.filter(k => !want.includes(k)); return [...want, ...rest.slice(0, 4 - want.length + (ci % 2))].sort((a, b) => GUESS.indexOf(a) - GUESS.indexOf(b)).slice(0, 4) }, [ci, p, c])

  return (
    <div className="ps">
      <style>{CSS}</style>
      <a href="#/games" className="ps-back" onClick={() => uiSound('tap')}><ChevronLeft strokeWidth={2.4} />Картаға қайту</a>
      <div className="ps-head">
        <Gamepad2 className="ps-gp" strokeWidth={2} />
        <h1>Көзқарасты ауыстыру</h1>
        <div className="ps-who" role="tablist" aria-label="Кімнің көзқарасы">
          {WHO.map((w, i) => <button key={w} role="tab" aria-selected={p === i} className={p === i ? 'on' : ''} onClick={() => p !== i && switchP(i)}><Avatar name={w} boy={i === 1} size={46} variant={i ? 1 : 2} /><span>{w}</span></button>)}
        </div>
      </div>
      <div className="ps-grid">
        <section className="ps-stage" ref={stage}>
          <CardScene camera={{ position: CAMS[0].pos, fov: 40 }} target={CAMS[0].tgt} lights={{ intensity: 0.9, env: 0.6 }} label={c.text}>
            <Scene kind={c.obj} view={view} moods={moods} solved={solved} />
          </CardScene>
          <div className="ps-hud">
            <div className="ps-hearts" aria-label={`${hearts} жүрек қалды`}>{Array.from({ length: HEARTS }, (_, i) => <Heart key={i} className={i < hearts ? 'on' : ''} strokeWidth={0} />)}</div>
            <div className="ps-prog"><span>EQ ойындар • {ci + 1}/{CASES.length}</span><i><b style={{ width: `${((ci + (solved ? 1 : 0.5)) / CASES.length) * 100}%` }} /></i></div>
            <div className="ps-btns">
              <button onClick={() => setPaused(x => !x)} aria-label={paused ? 'Жалғастыру' : 'Кідірту'}>{paused ? <Play strokeWidth={2.4} /> : <Pause strokeWidth={2.4} />}</button>
              <button onClick={() => { setVoice(v => !v); speechSynthesis?.cancel?.() }} aria-label={voice ? 'Дыбысты өшіру' : 'Дыбысты қосу'}>{voice ? <Volume2 strokeWidth={2.2} /> : <VolumeX strokeWidth={2.2} />}</button>
              <button onClick={toggleFull} aria-label="Толық экран">{full ? <Minimize strokeWidth={2.2} /> : <Maximize strokeWidth={2.2} />}</button>
            </div>
          </div>
          <motion.p key={ci} className="ps-sit" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{c.text}</motion.p>
          <AnimatePresence>{(paused || over) && (
            <motion.div className="ps-pause" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {over ? <><h3>Жүректер таусылды</h3><p>Ештеңе етпейді — эмпатия жаттығумен келеді.</p><button onClick={restart}><RotateCcw strokeWidth={2.4} />Қайта бастау</button></>
                : <><h3>Кідіріс</h3><button onClick={() => setPaused(false)}><Play strokeWidth={2.4} />Жалғастыру</button></>}
            </motion.div>
          )}</AnimatePresence>
        </section>

        <aside className="ps-side">
          <div className="ps-scroll">
            <motion.div key={`${ci}-${p}`} className="ps-thought" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Cloud strokeWidth={2} /><p><small>{WHO[p]} ойы</small>{c.sides[p].thought}</p>
            </motion.div>
            <button className={`ps-q ${open === 'feel' ? 'open' : ''}`} onClick={() => setOpen(o => o === 'feel' ? null : 'feel')} disabled={solved} aria-expanded={open === 'feel'}>
              <span className="ps-qi"><HelpCircle strokeWidth={2.6} /></span><b>{WHO[other]} не сезінуі мүмкін?</b>
              {guessed[p] && <em className={c.sides[other].feel.includes(guessed[p]) ? 'ok' : ''}>{EMOTIONS[guessed[p]].emoji}</em>}
            </button>
            <AnimatePresence>{open === 'feel' && (
              <motion.div className="ps-chips" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                {order.map(k => <button key={k} onClick={() => guess(k)}><span>{EMOTIONS[k].emoji}</span>{EMOTIONS[k].kk}</button>)}
              </motion.div>
            )}</AnimatePresence>
            <button className="ps-act" onClick={() => switchP()} disabled={solved}><span className="ps-ai"><RefreshCcw strokeWidth={2.4} /></span><b>Көзқарасты ауыстыр</b><ChevronRight strokeWidth={2.6} /></button>
            <button className={`ps-act ${open === 'sol' ? 'open' : ''}`} onClick={() => solved ? next() : setOpen(o => o === 'sol' ? null : 'sol')} aria-expanded={open === 'sol'}>
              <span className="ps-ai bulb"><Lightbulb strokeWidth={2.4} /></span><b>{solved ? (ci === CASES.length - 1 ? 'Нәтижені көру' : 'Келесі жағдай') : 'Шешім ұсын'}</b><ChevronRight strokeWidth={2.6} />
            </button>
            <AnimatePresence>{open === 'sol' && !solved && (
              <motion.div className="ps-sols" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                {c.sol.map((s, i) => <button key={i} onClick={() => choose(s)}>{s.t}</button>)}
              </motion.div>
            )}</AnimatePresence>
            {solved && <motion.div className="ps-win" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Check strokeWidth={3} />+30 XP · +10 тиын</motion.div>}
          </div>
          <div className="ps-airi">
            <Slot className="ps-bot" camera={{ position: [0, 1.5, 5.4], fov: 30 }} target={[0, 1.2, 0]} label="Airi роботы"><group rotation-y={0.3}><Robot pose="sitWave" face="happy" shadow={false} /></group></Slot>
            <motion.div key={airi || 'hint'} className="ps-say" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <span>Airi</span>
              <p>{airi || `${WHO[other]}дің көзқарасымен қарап көрейікші?`.replace('Әлидің', 'Әлидің').replace('Аярудің', 'Аярудың')}</p>
            </motion.div>
          </div>
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.ps { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ps-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(10 * var(--u)); height: calc(40 * var(--u)); padding: 0 calc(18 * var(--u)) 0 calc(14 * var(--u)); margin: calc(-86 * var(--u)) 0 0 calc(12 * var(--u)); border-radius: 999px; background: rgba(202, 235, 255,.55); font-size: calc(18 * var(--u)); color: #2282B8; font-weight: 500; } .ps-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ps-head { display: flex; align-items: center; gap: calc(20 * var(--u)); margin: calc(34 * var(--u)) 0 0 calc(10 * var(--u)); }
.ps-gp { width: calc(52 * var(--u)); height: calc(52 * var(--u)); color: #254454; }
.ps-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(42 * var(--u)); color: #12242E; white-space: nowrap; }
.ps-who { display: flex; gap: calc(6 * var(--u)); margin-left: calc(36 * var(--u)); padding: calc(6 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.7); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 10px 30px -18px rgba(50, 141, 190,.5); }
.ps-who button { display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(26 * var(--u)) 0 calc(5 * var(--u)); border-radius: 999px; font-size: calc(21 * var(--u)); font-weight: 600; color: #273B46; transition: background .25s, color .25s; }
.ps-who button > span:first-child { width: calc(46 * var(--u)) !important; height: calc(46 * var(--u)) !important; }
.ps-who button.on { color: #fff; background: linear-gradient(180deg, #62C3FF, #35A3E6); box-shadow: 0 8px 18px -8px #35A3E6; }
.ps-grid { display: grid; grid-template-columns: calc(876 * var(--u)) minmax(0, 1fr); gap: calc(14 * var(--u)); margin-top: calc(26 * var(--u)); height: calc(748 * var(--u)); }
.ps-stage { position: relative; border-radius: calc(32 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #D8EAF6, #BFD8E8); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(26 * var(--u)) calc(60 * var(--u)) calc(-34 * var(--u)) rgba(60, 146, 190,.45); }
.ps-stage:fullscreen { border-radius: 0; }
.ps-hud { position: absolute; z-index: 2; left: calc(22 * var(--u)); right: calc(22 * var(--u)); top: calc(20 * var(--u)); display: flex; align-items: center; gap: calc(70 * var(--u)); }
.ps-hearts { display: flex; gap: calc(8 * var(--u)); height: calc(48 * var(--u)); align-items: center; padding: 0 calc(16 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.4); border: 1.5px solid rgba(255,255,255,.8); backdrop-filter: blur(8px); }
.ps-hearts svg { width: calc(28 * var(--u)); height: calc(28 * var(--u)); fill: #D2E0E8; } .ps-hearts svg.on { fill: #FF5FAE; filter: drop-shadow(0 2px 4px rgba(255,80,160,.45)); }
.ps-prog { flex: 1; max-width: calc(390 * var(--u)); display: flex; align-items: center; gap: calc(14 * var(--u)); height: calc(46 * var(--u)); padding: 0 calc(16 * var(--u)) 0 calc(22 * var(--u)); border-radius: 999px; background: rgba(50, 89, 110,.32); backdrop-filter: blur(8px); color: #fff; font-size: calc(16 * var(--u)); font-weight: 500; white-space: nowrap; }
.ps-prog i { flex: 1; height: calc(14 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); overflow: hidden; } .ps-prog b { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #4DBBFF, #7BCCFF); transition: width .6s; }
.ps-btns { margin-left: auto; display: flex; gap: calc(12 * var(--u)); } .ps-btns button { width: calc(50 * var(--u)); height: calc(50 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(50, 89, 110,.35); border: 1.5px solid rgba(255,255,255,.6); backdrop-filter: blur(8px); } .ps-btns svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); }
.ps-sit { position: absolute; z-index: 2; left: calc(22 * var(--u)); right: calc(22 * var(--u)); bottom: calc(18 * var(--u)); margin: 0; padding: calc(12 * var(--u)) calc(18 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.82); backdrop-filter: blur(10px); font-size: calc(17 * var(--u)); line-height: 1.4; color: #273B46; }
.ps-pause { position: absolute; z-index: 5; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; background: rgba(20, 52, 70,.45); backdrop-filter: blur(6px); color: #fff; }
.ps-pause h3 { margin: 0; font-family: 'Onest', sans-serif; font-size: calc(36 * var(--u)); font-weight: 800; } .ps-pause p { margin: 0; font-size: calc(18 * var(--u)); opacity: .9; }
.ps-pause button { display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 22px; border-radius: 16px; background: #fff; color: #2F95CF; font-weight: 700; } .ps-pause button svg { width: 20px; height: 20px; }
.ps-side { position: relative; display: flex; flex-direction: column; min-width: 0; border-radius: calc(32 * var(--u)); background: rgba(255,255,255,.45); border: 1.5px solid rgba(255,255,255,.95); padding: calc(26 * var(--u)) calc(16 * var(--u)) 0; }
.ps-scroll { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: calc(16 * var(--u)); padding: 0 2px 8px; }
.ps-thought { display: flex; gap: calc(16 * var(--u)); padding: calc(18 * var(--u)) calc(20 * var(--u)); border-radius: calc(26 * var(--u)); background: rgba(255,255,255,.88); box-shadow: 0 10px 26px -18px rgba(50, 127, 170,.6); } .ps-thought > svg { flex: none; width: calc(48 * var(--u)); height: calc(48 * var(--u)); color: #57B7F0; }
.ps-thought p { margin: 0; font-size: calc(23 * var(--u)); font-weight: 700; line-height: 1.3; color: #12242E; } .ps-thought small { display: block; font-size: calc(14 * var(--u)); font-weight: 600; color: #859AA6; margin-bottom: 2px; }
.ps-q { display: flex; align-items: center; gap: calc(14 * var(--u)); width: 100%; padding: calc(14 * var(--u)) calc(16 * var(--u)); border-bottom: 1.5px solid rgba(212, 233, 245,.9); text-align: left; } .ps-q:disabled { opacity: .6; }
.ps-qi { flex: none; width: calc(40 * var(--u)); height: calc(40 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #8BD3FF, #57B7F0); } .ps-qi svg { width: 70%; height: 70%; }
.ps-q b { flex: 1; font-size: calc(21 * var(--u)); font-weight: 700; color: #12242E; } .ps-q em { font-style: normal; font-size: calc(24 * var(--u)); padding: 2px 6px; border-radius: 10px; background: #FFE4EC; } .ps-q em.ok { background: #DFF7EC; }
.ps-chips { display: grid; grid-template-columns: 1fr 1fr; gap: calc(8 * var(--u)); overflow: hidden; } .ps-chips button { display: flex; align-items: center; gap: 8px; padding: calc(10 * var(--u)) calc(12 * var(--u)); border-radius: calc(16 * var(--u)); background: #fff; font-size: calc(17 * var(--u)); font-weight: 600; color: #273B46; border: 1.5px solid #DEEFFA; } .ps-chips button:hover { border-color: #8BD3FF; } .ps-chips span { font-size: calc(22 * var(--u)); }
.ps-act { display: flex; align-items: center; gap: calc(16 * var(--u)); width: 100%; height: calc(62 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: calc(20 * var(--u)); background: rgba(255,255,255,.9); box-shadow: 0 8px 20px -16px rgba(50, 127, 170,.7); text-align: left; transition: transform .15s; } .ps-act:hover { transform: translateX(3px); } .ps-act:disabled { opacity: .55; transform: none; }
.ps-act b { flex: 1; font-size: calc(20 * var(--u)); white-space: nowrap; font-weight: 600; color: #12242E; } .ps-act > svg { width: calc(24 * var(--u)); height: calc(24 * var(--u)); color: #3FA8E3; }
.ps-ai { flex: none; width: calc(38 * var(--u)); height: calc(38 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #57B7F0; background: #E9F7FF; } .ps-ai svg { width: 62%; height: 62%; } .ps-ai.bulb { color: #F5A524; background: #FFF4D6; }
.ps-sols { display: flex; flex-direction: column; gap: calc(8 * var(--u)); overflow: hidden; } .ps-sols button { padding: calc(12 * var(--u)) calc(16 * var(--u)); border-radius: calc(16 * var(--u)); background: #fff; border: 1.5px solid #DEEFFA; text-align: left; font-size: calc(16 * var(--u)); line-height: 1.35; color: #273B46; } .ps-sols button:hover { border-color: #8BD3FF; background: #F9FDFF; }
.ps-win { display: flex; align-items: center; justify-content: center; gap: 8px; padding: calc(12 * var(--u)); border-radius: calc(16 * var(--u)); background: #DFF7EC; color: #13865E; font-weight: 700; font-size: calc(17 * var(--u)); } .ps-win svg { width: 18px; height: 18px; }
.ps-airi { position: relative; flex: none; height: calc(250 * var(--u)); }
.ps-bot { position: absolute; left: calc(-10 * var(--u)); bottom: 0; width: calc(185 * var(--u)); height: calc(250 * var(--u)); }
.ps-say { position: absolute; right: 0; top: calc(6 * var(--u)); width: calc(172 * var(--u)); padding: calc(10 * var(--u)) calc(14 * var(--u)) calc(14 * var(--u)); border-radius: calc(22 * var(--u)) calc(22 * var(--u)) calc(22 * var(--u)) calc(6 * var(--u)); background: rgba(255,255,255,.92); box-shadow: 0 10px 26px -16px rgba(50, 127, 170,.6); max-height: calc(220 * var(--u)); overflow-y: auto; }
.ps-say span { display: inline-block; margin-bottom: calc(6 * var(--u)); padding: 1px calc(12 * var(--u)); border-radius: 999px; color: #fff; font-size: calc(18 * var(--u)); font-weight: 600; background: linear-gradient(180deg, #8BD3FF, #57B7F0); }
.ps-say p { margin: 0; font-size: calc(16 * var(--u)); line-height: 1.35; color: #12242E; }
@media (max-width: 1023px) {
  .ps { --u: 1px; } .ps-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .ps-head { flex-wrap: wrap; gap: 10px; margin: 10px 0 0; } .ps-gp { width: 30px; height: 30px; } .ps-head h1 { font-size: 22px; }
  .ps-who { margin-left: 0; width: 100%; } .ps-who button { flex: 1; height: 44px; font-size: 15px; gap: 8px; padding-right: 12px; } .ps-who button > span:first-child { width: 34px !important; height: 34px !important; }
  .ps-grid { grid-template-columns: minmax(0, 1fr); height: auto; gap: 12px; margin-top: 12px; }
  .ps-stage { height: 440px; border-radius: 24px; } .ps-hud { left: 10px; right: 10px; top: 10px; gap: 8px; flex-wrap: wrap; } .ps-hearts { height: 34px; padding: 0 10px; } .ps-hearts svg { width: 18px; height: 18px; }
  .ps-prog { order: 3; flex-basis: 100%; max-width: none; height: 30px; font-size: 12px; } .ps-prog i { height: 9px; } .ps-btns { gap: 6px; } .ps-btns button { width: 34px; height: 34px; } .ps-btns svg { width: 16px; height: 16px; }
  .ps-sit { left: 10px; right: 10px; bottom: 10px; font-size: 13px; padding: 8px 12px; }
  .ps-side { padding: 14px 12px 0; border-radius: 24px; } .ps-scroll { gap: 10px; overflow: visible; } .ps-thought > svg { width: 32px; height: 32px; } .ps-thought p { font-size: 17px; } .ps-thought small { font-size: 12px; }
  .ps-q b { font-size: 17px; } .ps-qi { width: 32px; height: 32px; } .ps-chips button { font-size: 14px; padding: 8px 10px; } .ps-act { height: 50px; } .ps-act b { font-size: 16px; } .ps-ai { width: 32px; height: 32px; } .ps-sols button { font-size: 14px; }
  .ps-airi { height: 200px; } .ps-bot { width: 160px; height: 200px; } .ps-say { width: 56%; top: 10px; padding: 10px 12px 12px; } .ps-say span { font-size: 14px; } .ps-say p { font-size: 13px; }
}
`

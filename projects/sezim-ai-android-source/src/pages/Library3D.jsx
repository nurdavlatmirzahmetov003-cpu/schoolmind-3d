// 0-блок: 3D кітапхана көрмесі — макеттердегі әр нысанның тірі 3D моделі
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Slot } from '../three/library/Stage'
import Robot, { POSE_KEYS, FACES } from '../three/library/Robot'
import { EmotionGem, StarBadge, Coin, Flame, Gift, Gamepad, Lotus, Headphones, BreathOrb, QuoteBubble, Cloud, Island, OrbitRing, Clipboard, HoloPedestal, Sparkle, Heart, Float } from '../three/library/Props'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { PageHeader } from '../components/ui'
import { uiSound, haptic } from '../lib/fx'

const POSE_KK = { stand: 'Тұру', wave: 'Сәлем', thumbs: 'Бас бармақ', clipboard: 'Планшет', present: 'Кристалл ұстау', sit: 'Отыру', meditate: 'Медитация', read: 'Кітап оқу', run: 'Жүгіру', cheer: 'Қуану', think: 'Ойлану' }
const FACE_KK = { pill: 'Сопақ көз', happy: '^^ күлкі', joy: 'Қуаныш', calm: 'Тыныш', love: 'Махаббат', wow: 'Таңғалу', sad: 'Мұң', sleepy: 'Ұйқылы', wink: 'Көз қысу', angry: 'Ашу' }

const PROPS = [
  { name: 'Деңгей белгісі', el: <StarBadge />, cam: 3.4 },
  { name: 'Тиын', el: <Coin scale={0.9} />, cam: 3.4 },
  { name: 'Жалын', el: <Flame scale={0.95} />, cam: 3.4 },
  { name: 'Сыйлық', el: <Gift position-y={-0.15} scale={0.85} />, cam: 3.6, y: 0.4 },
  { name: 'Геймпад', el: <Float rot={0.2}><Gamepad /></Float>, cam: 3.8 },
  { name: 'Лотос', el: <Lotus position-y={-0.32} scale={1.45} />, cam: 3.6, y: 0.45 },
  { name: 'Құлаққап', el: <Float rot={0.3}><Headphones /></Float>, cam: 3.6 },
  { name: 'Тыныс шары', el: <BreathOrb scale={0.52} />, cam: 3.6 },
  { name: 'Дәйексөз', el: <QuoteBubble scale={0.95} />, cam: 3.6 },
  { name: 'Бұлт', el: <Cloud scale={0.85} drift={0.06} />, cam: 3.8 },
  { name: 'Планшет (тізім)', el: <Float rot={0.25}><Clipboard scale={0.95} /></Float>, cam: 3.6 },
  { name: 'Планшет (ЭКГ)', el: <Float rot={0.25}><Clipboard variant="ekg" scale={0.95} /></Float>, cam: 3.6 },
  { name: 'Жүрек', el: <Float><Heart scale={0.95} /></Float>, cam: 3.4 },
  { name: 'Жарқыл', el: <><Sparkle scale={0.6} color="#FFD45E" /><Sparkle position={[0.5, 0.45, 0]} scale={0.3} phase={2} /></>, cam: 3.4 },
]

export default function Library3D() {
  const [pose, setPose] = useState('wave')
  const [face, setFace] = useState('pill')
  const [talk, setTalk] = useState(false)
  const [gem, setGem] = useState('joy')
  const chip = (on) => `px-3.5 py-2 rounded-full text-[13.5px] font-bold transition border ${on ? 'bg-[linear-gradient(180deg,#6CC9FF,#3FA8E3)] text-white border-transparent shadow-[0_8px_18px_-8px_rgba(63, 168, 227,.8)]' : 'bg-white/80 text-[var(--ink)] border-white hover:border-[#C2E8FF]'}`
  const tap = () => { uiSound('tap'); haptic(6) }

  return (
    <div className="pb-10">
      <PageHeader title="3D кітапхана" subtitle="Макеттердегі әр нысан — кодпен құрылған тірі 3D модель" />

      {/* ===== Басты робот ===== */}
      <section className="card card-strong !rounded-[34px] p-4 sm:p-6 grid lg:grid-cols-[1.15fr_1fr] gap-6 items-center">
        <div className="relative rounded-[28px] overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 50% 20%, #F1FAFF 0%, #E3EEFF 55%, #D3EFFF 100%)' }}>
          <Slot className="w-full h-[420px] sm:h-[520px]" camera={{ position: [0, 1.45, 7.6], fov: 24 }} target={[0, 1.25, 0]} label="Orbit роботы">
            <Robot pose={pose} face={face} talking={talk} />
          </Slot>
          <div className="absolute left-4 top-4 px-3 py-1.5 rounded-full bg-white/80 text-[13px] font-extrabold text-[var(--primary)]">Orbit · басу → секіру</div>
        </div>
        <div>
          <h2 className="font-display font-black text-[28px] text-[var(--ink)] mb-1">Orbit</h2>
          <p className="text-[var(--muted)] mb-5">Шлем-бас, күлгін визор, жарқыраған көздер, құлаққап-құлақтар, иілген антенна, жалбыз жүрек. Курсорға қарайды, жыпылықтайды, тыныс алады.</p>
          <div className="eyebrow mb-2">Поза</div>
          <div className="flex flex-wrap gap-2 mb-5">{POSE_KEYS.map(k => <button key={k} className={chip(pose === k)} onClick={() => { tap(); setPose(k) }}>{POSE_KK[k] || k}</button>)}</div>
          <div className="eyebrow mb-2">Мимика</div>
          <div className="flex flex-wrap gap-2 mb-5">{Object.keys(FACES).map(k => <button key={k} className={chip(face === k)} onClick={() => { tap(); setFace(k) }}>{FACE_KK[k] || k}</button>)}</div>
          <button className={chip(talk)} onClick={() => { tap(); setTalk(v => !v) }}>{talk ? 'Сөйлеп тұр…' : 'Сөйлету'}</button>
        </div>
      </section>

      {/* ===== Позалар галереясы ===== */}
      <h3 className="font-display font-black text-[22px] mt-9 mb-3 text-[var(--ink)]">Макеттердегі позалар</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {[['wave', 'pill', 'Кіру беті'], ['wave', 'happy', 'Басты бет'], ['clipboard', 'happy', 'Тапсырмалар'], ['thumbs', 'happy', 'Көмекшілер'], ['present', 'happy', 'Сканер'], ['sit', 'happy', 'Питомецім'], ['meditate', 'calm', 'Тыныштық'], ['read', 'happy', 'Білгір'], ['run', 'joy', 'Сергек']].map(([p, f, n], i) => (
          <motion.div key={n} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="card !rounded-[28px] p-3">
            <Slot className="w-full h-[230px]" camera={{ position: [0, 1.3, 7.8], fov: 24 }} target={[0, 1.15, 0]} label={n}>
              <Robot pose={p} face={f} hold={p === 'clipboard' ? { R: <Clipboard scale={0.55} position={[0.28, -0.05, 0.1]} rotation={[0, -0.3, 0.15]} /> } : {}} />
              {p === 'present' && <HoloPedestal position={[0, 0, 0.62]} scale={0.6} />}
            </Slot>
            <div className="text-center font-bold text-[14px] text-[var(--ink)] -mt-1">{n}</div>
          </motion.div>
        ))}
      </div>

      {/* ===== Эмоция кристалдары ===== */}
      <h3 className="font-display font-black text-[22px] mt-9 mb-3 text-[var(--ink)]">8 эмоция кристалы</h3>
      <div className="card !rounded-[30px] p-4">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {EMO_KEYS.map(k => (
            <button key={k} onClick={() => { tap(); setGem(k) }} className="flex flex-col items-center">
              <Slot className="w-full aspect-square" camera={{ position: [0, 0, 3], fov: 26 }} target={[0, 0, 0]} label={EMOTIONS[k].kk}>
                <EmotionGem emotion={k} selected={gem === k} onPick={setGem} />
              </Slot>
              <span className="text-[12.5px] font-semibold" style={{ color: gem === k ? EMOTIONS[k].dark : 'var(--ink)' }}>{EMOTIONS[k].kk}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ===== Заттар ===== */}
      <h3 className="font-display font-black text-[22px] mt-9 mb-3 text-[var(--ink)]">Заттар</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {PROPS.map((p, i) => (
          <motion.div key={p.name} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 7) * 0.04 }} className="card !rounded-[24px] p-2">
            <Slot className="w-full aspect-square" camera={{ position: [0, p.y || 0.2, p.cam], fov: 26 }} target={[0, p.y ? p.y - 0.2 : 0, 0]} label={p.name}>{p.el}</Slot>
            <div className="text-center text-[13px] font-bold text-[var(--ink)] pb-1">{p.name}</div>
          </motion.div>
        ))}
      </div>

      {/* ===== Сахналар ===== */}
      <h3 className="font-display font-black text-[22px] mt-9 mb-3 text-[var(--ink)]">Сахналар</h3>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card !rounded-[30px] p-3 overflow-hidden" style={{ background: 'linear-gradient(180deg,#DCEBFF,#E8F6FF)' }}>
          <Slot className="w-full h-[420px]" camera={{ position: [0, 1.6, 9.5], fov: 30 }} target={[0, 1.0, 0]} label="Ұшатын арал">
            <Float amp={0.08} speed={0.9} rot={0.05}>
              <Island scale={1.15} />
              <Robot pose="wave" face="pill" position={[0, 0.02, 0.1]} shadow={false} />
              <OrbitRing position={[0, 1.55, 0]} radius={2.3} />
            </Float>
            <Cloud position={[-3.3, 2.6, -2]} scale={0.8} />
            <Cloud position={[3.4, 0.4, -1.5]} scale={0.6} />
          </Slot>
          <div className="text-center font-bold text-[14px] text-[var(--ink)]">Кіру беті: арал + робот + орбитадағы кристалдар</div>
        </div>
        <div className="card !rounded-[30px] p-3 overflow-hidden" style={{ background: 'linear-gradient(180deg,#E6F2FF,#E9F7FF)' }}>
          <Slot className="w-full h-[420px]" camera={{ position: [0, 1.5, 8.6], fov: 28 }} target={[0, 1.1, 0]} label="Голограмма тұғыры">
            <Robot pose="present" face="happy" position={[0, 0, -0.3]} />
            <HoloPedestal position={[0, 0, 0.42]} scale={0.7} />
          </Slot>
          <div className="text-center font-bold text-[14px] text-[var(--ink)]">Эмоция сканері: кристалл үстіндегі робот</div>
        </div>
      </div>
    </div>
  )
}

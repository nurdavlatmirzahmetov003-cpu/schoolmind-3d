// Көңіл күй жолы: сайтқа кіргенде көңіл күйді сұрау + блок-схема.
// Төмен көңіл күй → бірден Сезімнің қолдау чаты; жақсы → питомец және ойын; тыныш → даму.
// #/mood — тексеру және блок-схема; #/mood/<эмоция> — сол көңіл күйдің режимі (тапсырмалар мен ойындар).
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, ArrowLeft, Check, Cat, Heart, Users, Activity, BookOpen, Box, Route, Brain, GraduationCap, MessageCircleHeart, Wind, Mail, RefreshCcw, Gamepad2, Phone, LogIn, Sparkles, Trophy, PenLine } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { EMOTIONS, EMO_KEYS } from '../lib/emotions'
import { MODES, GROUPS, groupOf, isLow, startSupport } from '../data/moodModes'
import { speak } from '../lib/voice'
import { uiSound, chime, haptic, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import Robot from '../three/library/Robot'
import { EmotionGem, Float, Heart as Heart3D, Gamepad, Lotus } from '../three/library/Props'
import EmotionGem2D from '../components/EmotionGem'

const IC = { cat: Cat, heart: Heart, users: Users, activity: Activity, book: BookOpen, box: Box, route: Route, brain: Brain, cap: GraduationCap, chat: MessageCircleHeart, wind: Wind, mail: Mail, refresh: RefreshCcw }
const FACE = { joy: 'joy', sadness: 'sad', fear: 'wow', anger: 'angry', surprise: 'wow', anxiety: 'sad', calm: 'calm', disappointment: 'sad' }
const today = () => new Date().toISOString().slice(0, 10)
const G3D = { good: (p) => <Float amp={0.06} rot={0.25}><Gamepad color="#9FD8FF" scale={0.95} {...p} /></Float>, calm: (p) => <Float amp={0.05} rot={0.2}><Lotus scale={0.9} {...p} /></Float>, low: (p) => <Float amp={0.05} rot={0.3}><Heart3D scale={0.72} {...p} /></Float> }

export default function MoodHub({ sub }) {
  if (sub && MODES[sub]) return <ModePage emo={sub} />
  return <CheckIn />
}

// ================= Кіргендегі тексеру + блок-схема =================
function CheckIn() {
  const { s, set, reward } = useApp()
  const name = s.profile.name || 'досым'
  const [picked, setPicked] = useState(null)
  const [face, setFace] = useState('happy')
  const [jump, setJump] = useState(0)
  const active = picked ? groupOf(picked) : null
  useEffect(() => { const t = setTimeout(() => speak(`Сәлем, ${name}! Бүгін көңіл күйің қалай?`), 700); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (k) => {
    if (picked) return
    setPicked(k); setFace(FACE[k] || 'happy'); setJump(j => j + 1)
    pop(0.5, 0.45); chime(isLow(k) ? 'ok' : 'win'); haptic(12)
    const first = !s.diary.some(d => d.date.slice(0, 10) === today())
    set(x => ({ ...x, diary: [...x.diary, { id: uid(), date: new Date().toISOString(), emotion: k, intensity: 60, note: '', reasons: [], source: 'gate' }] }))
    if (first) reward({ xp: 10, coins: 5, reason: 'Көңіл күй белгіленді' })
    // Блок-схемадағы тармақ жанған соң — сәйкес режимге өту
    setTimeout(() => (isLow(k) ? startSupport(k) : (location.hash = '/mood/' + k)), 1500)
  }

  return (
    <div className="mh">
      <style>{CSS}</style>
      <motion.section className="mh-hero" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
        <div className="mh-hero-copy">
          <small className="mh-eyebrow"><Sparkles size={15} />КӨҢІЛ КҮЙ ЖОЛЫ</small>
          <h1>Сәлем, {name}!<br />Бүгін көңіл күйің қалай?</h1>
          <p>Таңдауыңа қарай Ayala AI саған лайық режимді ашады. Көңіл күйің төмен болса, Сезім <b>бірден</b> чатта қолдау көрсетеді.</p>
          <a href="#/home" className="mh-later" onClick={() => uiSound('tap')}>Кейін белгілеймін <ChevronRight size={17} /></a>
        </div>
        <Slot className="mh-robot" camera={{ position: [0, 1.95, 4.7], fov: 30 }} target={[0, 1.9, 0]} label="Сәлем беріп тұрған робот">
          <Robot pose="wave" face={face} jumpKey={jump} shadow={false} />
        </Slot>
      </motion.section>

      <motion.section className="mh-pick" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6 }} aria-label="Көңіл күйді таңдау">
        {EMO_KEYS.map((k, i) => {
          const g = groupOf(k), on = picked === k
          return (
            <motion.button key={k} type="button" className={`mh-gem g-${g} ${on ? 'on' : ''} ${picked && !on ? 'off' : ''}`} onClick={() => pick(k)} aria-pressed={on}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.05 }} whileHover={{ y: -4 }} whileTap={{ scale: 0.95 }}>
              <span className="mh-gem-2d"><EmotionGem2D emotion={k} size={62} glow={on} /></span>
              <b style={on ? { color: EMOTIONS[k].dark } : undefined}>{EMOTIONS[k].kk}</b>
              <i>{GROUPS[g].short}</i>
            </motion.button>
          )
        })}
      </motion.section>
      {picked && <motion.p className={`mh-going g-${active}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} role="status">
        {isLow(picked) ? <>💜 Түсіндім. Сезімге жалғап жатырмын — ол саған бірінші жазады…</> : <>✨ Керемет! «{MODES[picked].title}» ашылып жатыр…</>}
      </motion.p>}

      <Flow active={active} />

      <section className="mh-modes">
        <h2>Барлық режимдер</h2>
        <div className="mh-mlist">{EMO_KEYS.map(k => <a key={k} href={'#/mood/' + k} className={`mh-mi g-${groupOf(k)}`} onClick={() => uiSound('tap')}><span>{EMOTIONS[k].emoji}</span><div><b>{MODES[k].title}</b><small>{EMOTIONS[k].kk}</small></div><ChevronRight size={18} /></a>)}</div>
      </section>
    </div>
  )
}

// ================= Блок-схема =================
function Arrow({ on }) { return <div className={`fl-arrow ${on ? 'on' : ''}`} aria-hidden><i /></div> }
function Flow({ active }) {
  const cols = ['good', 'calm', 'low']
  return (
    <motion.section className={`fl ${active ? 'is-picked' : ''}`} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.7 }} aria-label="Көңіл күй блок-схемасы">
      <h2>Блок-схема: көңіл күйің қайда апарады?</h2>
      <div className="fl-node start"><LogIn size={18} />Сайтқа кіру</div>
      <Arrow on={!!active} />
      <div className="fl-dia"><span><em>Көңіл күйің<br />қандай?</em></span></div>
      <svg className="fl-split" viewBox="0 0 900 80" preserveAspectRatio="none" aria-hidden>
        {[150, 450, 750].map((x, i) => <path key={x} className={`g-${cols[i]} ${active === cols[i] ? 'on' : ''} ${active && active !== cols[i] ? 'dim' : ''}`} d={`M450 0 C 450 40, ${x} 40, ${x} 80`} />)}
      </svg>
      <div className="fl-cols">
        {cols.map((g, i) => {
          const G = GROUPS[g], on = active === g
          return (
            <motion.div key={g} className={`fl-col g-${g} ${on ? 'on' : ''} ${active && !on ? 'dim' : ''}`} style={{ background: G.bg }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.12 }}>
              <div className="fl-cond"><b>{G.kk}</b><small>{G.emos.map(k => EMOTIONS[k].emoji + ' ' + EMOTIONS[k].kk).join(' · ')}</small></div>
              <Arrow on={on} />
              <div className="fl-mode">
                <Slot className="fl-3d" camera={{ position: [0, 0, 2.6], fov: 30 }} target={[0, 0, 0]} label={G.mode}>{G3D[g]()}</Slot>
                <div><b>{G.mode}</b><small>{G.first}</small></div>
              </div>
              <Arrow on={on} />
              <div className="fl-task">{g === 'low' ? <><MessageCircleHeart size={16} />Чат → тыныс алу → сенімді ересек → жеңіл ойын</> : g === 'good' ? <><Gamepad2 size={16} />Питомец → ойындар → досқа жылы сөз</> : <><Route size={16} />EQ жолы → жаттығу → сабақ → ойын</>}</div>
            </motion.div>
          )
        })}
      </div>
      <svg className="fl-split merge" viewBox="0 0 900 80" preserveAspectRatio="none" aria-hidden>
        {[150, 450, 750].map((x, i) => <path key={x} className={`g-${cols[i]} ${active === cols[i] ? 'on' : ''} ${active && active !== cols[i] ? 'dim' : ''}`} d={`M${x} 0 C ${x} 40, 450 40, 450 80`} />)}
      </svg>
      <div className="fl-node"><PenLine size={18} />Рефлексия · «Бүгін қолданып көр»</div>
      <Arrow on={!!active} />
      <a className="fl-node end" href="#/awards" onClick={() => uiSound('tap')}><Trophy size={18} />Курсты аяқта → Сертификат</a>
    </motion.section>
  )
}

// ================= Көңіл күй режимі =================
function ModePage({ emo }) {
  const { s, set, reward } = useApp()
  const M = MODES[emo], E = EMOTIONS[emo], g = groupOf(emo)
  const done = s.moodModes?.[today()]?.[emo] || []
  const pct = Math.round((done.length / M.tasks.length) * 100)
  useEffect(() => { speak(`${M.title}. ${M.tag}`) }, [emo]) // eslint-disable-line react-hooks/exhaustive-deps
  const mark = (t) => {
    uiSound('tap')
    if (done.includes(t.id)) return
    set(x => { const d = x.moodModes?.[today()] || {}; return { ...x, moodModes: { [today()]: { ...d, [emo]: [...(d[emo] || []), t.id] } } } })
    reward({ xp: 10, coins: 3, reason: `${M.title}: ${t.t}` })
  }
  return (
    <div className="mh">
      <style>{CSS}</style>
      <a href="#/mood" className="mh-back" onClick={() => uiSound('tap')}><ArrowLeft size={18} />Көңіл күй жолы</a>
      <motion.section className="md-hero" style={{ background: `linear-gradient(120deg, ${E.light}, #FFFFFF 70%)` }} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <Slot className="md-gem" camera={{ position: [0, 0, 2.3], fov: 26 }} target={[0, 0, 0]} label={E.kk}><Float amp={0.05} rot={0.3}><EmotionGem emotion={emo} glow selected scale={1.05} /></Float></Slot>
        <div className="md-copy">
          <span className={`md-pill g-${g}`}>{E.emoji} {E.kk} · {GROUPS[g].short}</span>
          <h1>{M.title}</h1>
          <p>{M.tag}</p>
          {M.support && <div className="md-sup">
            <button type="button" className="md-go" onClick={() => { uiSound('tap'); startSupport(emo) }}><MessageCircleHeart size={19} />Сезім: қолдау чаты</button>
            <a className="md-tel" href="tel:150"><Phone size={16} />150 — сенім телефоны</a>
            <a className="md-tel red" href="tel:112"><Phone size={16} />112</a>
          </div>}
        </div>
        <div className="md-ring" style={{ '--p': pct, '--c': E.dark }}><b>{done.length}/{M.tasks.length}</b><small>бүгін</small></div>
      </motion.section>

      <h2 className="md-h">Бүгінгі тапсырмалар</h2>
      <div className="md-tasks">
        {M.tasks.map((t, i) => {
          const I = IC[t.ic] || Sparkles, ok = done.includes(t.id)
          return (
            <motion.a key={t.id} href={t.href} onClick={() => mark(t)} className={`md-task ${ok ? 'ok' : ''}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} whileHover={{ y: -4 }}>
              <span className="md-ti" style={{ background: E.light, color: E.dark }}><I size={22} /></span>
              <div><b>{t.t}</b><small>{t.d}</small></div>
              <i className="md-ck">{ok ? <Check size={16} strokeWidth={3} /> : <ChevronRight size={18} />}</i>
            </motion.a>
          )
        })}
      </div>

      <div className="md-games">
        <Slot className="md-pad" camera={{ position: [0, 0, 2.7], fov: 30 }} target={[0, 0, 0]} label="Ойындар"><Float amp={0.06} rot={0.3}><Gamepad color={E.light} /></Float></Slot>
        <div className="md-gl">
          <h2 className="md-h">Осы көңіл күйге лайық ойындар</h2>
          <div>{M.games.map(gm => <a key={gm.href} href={gm.href} onClick={() => uiSound('tap')} className="md-game"><Gamepad2 size={18} />{gm.t}<ChevronRight size={16} /></a>)}</div>
        </div>
      </div>

      <h2 className="md-h">Басқа көңіл күй режимдері</h2>
      <div className="md-others">{EMO_KEYS.filter(k => k !== emo).map(k => <a key={k} href={'#/mood/' + k} className={`g-${groupOf(k)}`} onClick={() => uiSound('tap')}>{EMOTIONS[k].emoji} {MODES[k].title}</a>)}</div>
    </div>
  )
}

const CSS = `
.mh { --good: #2FA8E8; --calm: #62B9E6; --low: #E0559B; padding-bottom: 20px; }
.mh h2 { font-family: var(--ff-display); font-weight: 800; color: var(--ink); }
.mh-hero { position: relative; display: grid; grid-template-columns: 1fr 340px; align-items: center; min-height: 290px; padding: 30px 36px; border-radius: 34px; overflow: hidden; background: linear-gradient(120deg, #E8F6FF, #E3F1FF 60%, #FFE9F4); border: 2px solid rgba(255,255,255,.95); box-shadow: 0 30px 60px -40px rgba(50, 141, 190,.6); }
.mh-eyebrow { display: inline-flex; align-items: center; gap: 6px; font-weight: 800; font-size: 13px; letter-spacing: .06em; color: #45A6E0; }
.mh-hero h1 { margin: 8px 0 10px; font-family: var(--ff-display); font-weight: 800; font-size: clamp(28px, 3.4vw, 44px); line-height: 1.12; color: #12242E; }
.mh-hero p { max-width: 560px; margin: 0; font-size: 16.5px; line-height: 1.5; color: #4A5C66; } .mh-hero p b { color: #C2185B; }
.mh-later { display: inline-flex; align-items: center; gap: 4px; margin-top: 16px; min-height: 44px; padding: 10px 16px; border-radius: 999px; background: rgba(255,255,255,.8); font-weight: 700; font-size: 14.5px; color: #2F95CF; }
.mh-robot { height: 280px; }
.mh-pick { display: grid; grid-template-columns: repeat(8, 1fr); gap: 12px; margin-top: 18px; }
.mh-gem { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 112px; padding: 10px 6px 12px; border-radius: 22px; background: var(--surface); border: 1.5px solid var(--border); box-shadow: var(--shadow-1); transition: opacity .25s, border-color .25s; }
.mh-gem-2d { width: 64px; height: 64px; display: grid; place-items: center; } .mh-gem b { font-size: 13.5px; color: var(--ink); font-weight: 800; } .mh-gem i { font-style: normal; font-size: 11.5px; font-weight: 800; padding: 2px 8px; border-radius: 999px; margin-top: 2px; }
.mh-gem.g-good i { background: #E1F2FF; color: #135085; } .mh-gem.g-calm i { background: #F1ECFC; color: #5B3FA6; } .mh-gem.g-low i { background: #FDECEF; color: #A61D3A; }
.mh-gem.on { border-color: var(--primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 20%, transparent), var(--shadow-1); } .mh-gem.off { opacity: .45; }
.mh-going { margin: 14px 0 0; padding: 14px 18px; border-radius: 18px; font-weight: 700; font-size: 15.5px; background: #fff; } .mh-going.g-low { color: #B4307A; background: #FFF0F7; } .mh-going.g-good { color: #1D7FB8; background: #EEF9FF; } .mh-going.g-calm { color: #469DC9; background: #F0FAFF; }

.fl { margin-top: 26px; padding: 26px 24px 28px; border-radius: 32px; background: rgba(255,255,255,.72); border: 2px solid rgba(255,255,255,.95); display: flex; flex-direction: column; align-items: center; }
.fl > h2 { margin: 0 0 18px; font-size: 24px; text-align: center; }
.fl-node { display: inline-flex; align-items: center; gap: 8px; padding: 13px 22px; border-radius: 18px; background: #fff; border: 2px solid #DAF1FF; font-weight: 800; color: #1F4D66; box-shadow: 0 12px 26px -20px rgba(40, 117, 160,.7); }
.fl-node.start { background: linear-gradient(120deg, #56BEFF, #3E9BEA); color: #fff; border-color: transparent; }
.fl-node.end { background: linear-gradient(120deg, #FFD45E, #FF9D5C); color: #3A2200; border-color: transparent; }
.fl-arrow { position: relative; width: 3px; height: 34px; background: #CEEAFA; border-radius: 3px; overflow: hidden; } .fl-arrow i { position: absolute; left: 0; top: -12px; width: 3px; height: 12px; border-radius: 3px; background: #6CC2F5; animation: flDrop 1.4s linear infinite; }
.fl-arrow::after { content: ''; position: absolute; } .fl-arrow.on { background: #A6DEFF; } .fl-arrow.on i { background: #FF5FA8; animation-duration: .7s; }
@keyframes flDrop { to { top: 100%; } }
.fl-dia { width: 150px; height: 150px; display: grid; place-items: center; margin: 4px 0; }
.fl-dia span { width: 106px; height: 106px; display: grid; place-items: center; text-align: center; transform: rotate(45deg); border-radius: 22px; background: linear-gradient(135deg, #FFF, #E8F6FF); border: 2.5px solid #8BD3FF; box-shadow: 0 16px 30px -18px rgba(60, 148, 200,.7); font-weight: 800; font-size: 14.5px; line-height: 1.25; color: #266990; }
.fl-dia em { display: block; font-style: normal; transform: rotate(-45deg); }
.fl-split { width: 100%; max-width: 980px; height: 70px; overflow: visible; }
.fl-split path { fill: none; stroke: #C3E4F7; stroke-width: 3; stroke-dasharray: 10 8; animation: flDash 1.2s linear infinite; vector-effect: non-scaling-stroke; }
.fl-split path.g-good.on { stroke: var(--good); stroke-width: 5; } .fl-split path.g-calm.on { stroke: var(--calm); stroke-width: 5; } .fl-split path.g-low.on { stroke: var(--low); stroke-width: 5; } .fl-split path.dim { opacity: .25; }
@keyframes flDash { to { stroke-dashoffset: -36; } }
.fl-cols { width: 100%; max-width: 1080px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.fl-col { display: flex; flex-direction: column; align-items: center; padding: 16px 14px; border-radius: 26px; border: 2px solid rgba(255,255,255,.95); transition: opacity .35s, transform .35s, box-shadow .35s; }
.fl-col.on { transform: translateY(-4px) scale(1.02); box-shadow: 0 22px 40px -24px rgba(40, 117, 160,.8); } .fl-col.dim { opacity: .4; }
.fl-cond { text-align: center; } .fl-cond b { display: block; font-size: 16px; color: var(--ink); } .fl-cond small { display: block; margin-top: 4px; font-size: 12.5px; color: var(--muted); line-height: 1.45; }
.fl-mode { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border-radius: 20px; background: rgba(255,255,255,.9); }
.fl-3d { flex: none; width: 74px; height: 74px; } .fl-mode b { display: block; font-size: 15.5px; } .fl-mode small { display: block; font-size: 12.5px; color: var(--muted); }
.fl-col.g-good .fl-mode b { color: #1D7FB8; } .fl-col.g-calm .fl-mode b { color: #469DC9; } .fl-col.g-low .fl-mode b { color: #B4307A; }
.fl-task { display: flex; align-items: center; gap: 8px; width: 100%; padding: 11px 12px; border-radius: 16px; background: rgba(255,255,255,.75); font-size: 13px; font-weight: 700; color: #354A56; line-height: 1.35; }
.mh-modes { margin-top: 26px; } .mh-modes h2 { margin: 0 0 12px; font-size: 22px; }
.mh-mlist { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.mh-mi { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 18px; background: rgba(255,255,255,.85); border: 1.5px solid rgba(255,255,255,.95); color: var(--ink); transition: transform .2s; } .mh-mi:hover { transform: translateY(-3px); }
.mh-mi > span { font-size: 26px; } .mh-mi div { flex: 1; min-width: 0; } .mh-mi b { display: block; font-size: 14.5px; } .mh-mi small { font-size: 12.5px; color: var(--muted); }
.mh-mi.g-low { border-left: 4px solid var(--low); } .mh-mi.g-good { border-left: 4px solid var(--good); } .mh-mi.g-calm { border-left: 4px solid var(--calm); }

.mh-back { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 12px; font-weight: 700; color: #2F95CF; }
.md-hero { display: grid; grid-template-columns: 210px 1fr auto; align-items: center; gap: 22px; padding: 22px 28px; border-radius: 32px; border: 2px solid rgba(255,255,255,.95); box-shadow: 0 30px 60px -40px rgba(50, 141, 190,.6); }
.md-gem { height: 190px; }
.md-pill { display: inline-block; padding: 5px 12px; border-radius: 999px; font-weight: 800; font-size: 13px; background: #fff; }
.md-pill.g-low { color: #B4307A; } .md-pill.g-good { color: #1D7FB8; } .md-pill.g-calm { color: #469DC9; }
.md-copy h1 { margin: 10px 0 6px; font-family: var(--ff-display); font-weight: 800; font-size: clamp(28px, 3.2vw, 42px); color: #12242E; } .md-copy p { margin: 0; font-size: 16.5px; color: #4A5C66; }
.md-sup { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.md-go { display: inline-flex; align-items: center; gap: 8px; height: 48px; padding: 0 20px; border-radius: 16px; color: #fff; font-weight: 800; background: linear-gradient(120deg, #FF5FA8, #56BEFF); box-shadow: 0 14px 28px -16px rgba(200,60,140,.9); }
.md-tel { display: inline-flex; align-items: center; gap: 6px; height: 48px; padding: 0 14px; border-radius: 16px; background: #fff; font-weight: 800; color: #2F95CF; } .md-tel.red { color: #D3344B; }
.md-ring { width: 120px; height: 120px; border-radius: 50%; display: grid; place-items: center; align-content: center; background: radial-gradient(closest-side, #fff 78%, transparent 79%), conic-gradient(var(--c) calc(var(--p) * 1%), #E6F2FA 0); }
.md-ring b { font-size: 26px; font-weight: 800; color: #12242E; line-height: 1; } .md-ring small { font-size: 12.5px; color: var(--muted); }
.md-h { margin: 24px 0 12px; font-size: 22px; }
.md-tasks { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; }
.md-task { display: flex; align-items: center; gap: 12px; padding: 16px; border-radius: 22px; background: rgba(255,255,255,.88); border: 2px solid rgba(255,255,255,.95); color: var(--ink); box-shadow: 0 14px 30px -26px rgba(40, 117, 160,.7); }
.md-ti { flex: none; width: 48px; height: 48px; border-radius: 16px; display: grid; place-items: center; } .md-task div { flex: 1; min-width: 0; } .md-task b { display: block; font-size: 15.5px; } .md-task small { display: block; margin-top: 2px; font-size: 13px; color: var(--muted); line-height: 1.35; }
.md-ck { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-style: normal; background: #ECF8FF; color: #3EADF0; } .md-task.ok { border-color: #9BE3C8; } .md-task.ok .md-ck { background: #2FBF9A; color: #fff; }
.md-games { display: grid; grid-template-columns: 170px 1fr; align-items: center; gap: 18px; margin-top: 24px; padding: 18px 22px; border-radius: 28px; background: linear-gradient(120deg, #EEF8FF, #E9F4FF); border: 2px solid rgba(255,255,255,.95); }
.md-pad { height: 150px; } .md-gl .md-h { margin-top: 0; } .md-gl > div { display: flex; flex-wrap: wrap; gap: 10px; }
.md-game { display: inline-flex; align-items: center; gap: 8px; padding: 12px 16px; border-radius: 999px; background: #fff; font-weight: 700; color: #266990; box-shadow: 0 10px 22px -18px rgba(40, 117, 160,.8); }
.md-others { display: flex; flex-wrap: wrap; gap: 8px; } .md-others a { padding: 10px 14px; border-radius: 999px; background: rgba(255,255,255,.85); font-weight: 700; font-size: 14px; color: var(--ink); border: 1.5px solid #fff; }
.md-others a.g-low { border-color: #FFC8E1; } .md-others a.g-good { border-color: #BDE6FF; } .md-others a.g-calm { border-color: #D0EEFF; }

@media (max-width: 1100px) { .mh-pick { grid-template-columns: repeat(4, 1fr); } .mh-mlist { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 760px) {
  .mh-hero { grid-template-columns: 1fr; padding: 22px 18px 0; } .mh-robot { height: 200px; margin-top: -6px; }
  .mh-pick { grid-template-columns: repeat(4, 1fr); gap: 8px; } .mh-gem { min-height: 92px; padding: 8px 4px; border-radius: 18px; } .mh-gem-2d { width: 48px; height: 48px; } .mh-gem-2d svg { width: 48px; height: 48px; } .mh-gem b { font-size: 12px; } .mh-gem i { display: none; }
  .fl { padding: 20px 12px; } .fl > h2 { font-size: 20px; } .fl-split { display: none; } .fl-cols { grid-template-columns: 1fr; gap: 12px; margin: 6px 0; }
  .mh-mlist { grid-template-columns: 1fr; }
  .md-hero { grid-template-columns: 1fr; text-align: center; padding: 16px; } .md-gem { height: 150px; } .md-sup { justify-content: center; } .md-ring { margin: 0 auto; width: 100px; height: 100px; }
  .md-games { grid-template-columns: 1fr; text-align: center; } .md-pad { height: 120px; } .md-gl > div { justify-content: center; }
}
`

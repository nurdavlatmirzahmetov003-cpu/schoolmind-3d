// 71-блок: Unity game (сол жақ мәзірдегі жеке бөлім, #/unity) — «Эмоция аралдары» Unity WebGL ойыны (public/games/emotion-islands). Сайтта да, Android APK-да да
// бір origin-де iframe арқылы ойналады. Аралдар прогресі ойынның localStorage сақтамасынан (bitmask) оқылады,
// финалда iframe жіберген `sezim:emotion-islands-completed` хабары тексеріліп, сыйлық бір рет беріледі.
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Box, Maximize, Minimize, ArrowLeftRight, Heart, ScanSearch, Wind, Mountain, Sparkles, Check, Keyboard, Hand, Trophy } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound, chime } from '../lib/fx'

const ROOT = new URL(import.meta.env.BASE_URL + 'games/emotion-islands/', window.location.origin)
const SAVE_KEY = 'sezim-emotion-islands-v2'
const ISLANDS = [
  { kk: 'Татуласу көпірі', d: 'Екі роботты тыңда, ортақ шешім тап', icon: ArrowLeftRight, c: '#5B7CF0', bg: '#EAF0FF' },
  { kk: 'Жылы сөз бағы', d: 'Жалғыз Lumi-мен сөйлесіп, қолдау көрсет', icon: Heart, c: '#D0457E', bg: '#FFEAF3' },
  { kk: 'Сезім детективі', d: 'Үш белгі ізде, Echo-дан сезімін сұра', icon: ScanSearch, c: '#4DA6E0', bg: '#EAF7FF' },
  { kk: 'Тыныштық айлағы', d: 'Жарық шарының ырғағына ілес', icon: Wind, c: '#1E9C78', bg: '#E5F8F0' },
  { kk: 'Достық шыңы', d: 'Кристалл жина, топтық жоспар құр', icon: Mountain, c: '#C08410', bg: '#FFF4DA' },
]
const readSave = () => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s?.v === 2 ? s : null } catch { return null } }

export default function EmotionIslandsGame() {
  const { s, set, reward, unlock } = useApp()
  const [save, setSave] = useState(readSave)
  const [ok, setOk] = useState(null)
  const [full, setFull] = useState(false)
  const frame = useRef(null), stage = useRef(null), claimed = useRef(false)
  const done = Boolean(s.games?.islands?.done)
  const mask = save?.mask || 0
  const badges = ISLANDS.filter((_, i) => mask & (1 << i)).length

  // Build бар-жоғын тексеру (APK ішінде де, сайтта да)
  useEffect(() => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000)
    fetch(new URL('build.json', ROOT), { signal: c.signal, cache: 'no-cache' }).then(r => r.ok ? r.json() : null)
      .then(b => setOk(b?.game === 'sezim-emotion-islands')).catch(() => setOk(false)).finally(() => clearTimeout(t))
    return () => { clearTimeout(t); c.abort() }
  }, [])
  // Ойын сақтамасы өзгерсе (iframe сол origin-де жазады) — прогресті жаңарту
  useEffect(() => {
    const onStore = (e) => { if (!e.key || e.key === SAVE_KEY) setSave(readSave()) }
    addEventListener('storage', onStore); const iv = setInterval(() => setSave(readSave()), 2500)
    return () => { removeEventListener('storage', onStore); clearInterval(iv) }
  }, [])
  // Финал: хабар көзі мен origin-ді тексеріп, сыйлықты бір рет береміз
  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== ROOT.origin || e.source !== frame.current?.contentWindow || e.data?.type !== 'sezim:emotion-islands-completed' || e.data.badges !== 5) return
      if (claimed.current || done) return
      claimed.current = true
      set(x => ({ ...x, games: { ...x.games, islands: { done: true, at: new Date().toISOString() } } }))
      reward({ xp: 150, coins: 40, reason: 'Эмоция аралдары' }); unlock('world3d'); chime('win')
      setTimeout(() => { location.hash = '#/games/victory?g=islands' }, 2200)
    }
    addEventListener('message', onMsg)
    return () => removeEventListener('message', onMsg)
  }, [done, set, reward, unlock])
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  const toggleFull = async () => { uiSound('tap'); try { if (!document.fullscreenElement) await stage.current.requestFullscreen(); else await document.exitFullscreen() } catch { /* қолдамайды */ } }

  return (
    <div className="ei">
      <style>{CSS}</style>
      <div className="ei-head">
        <h1>Эмоция аралдары</h1>
        <span className="ei-tag"><Box strokeWidth={2} />Unity WebGL</span>
        <span className="ei-badges"><Sparkles strokeWidth={2.2} />{badges} / 5 белгі</span>
      </div>

      <section className="ei-stage" ref={stage}>
        {ok === false ? <div className="ei-miss"><b>Ойын файлдары табылмады</b><p>`public/games/emotion-islands` бумасын тексеріңіз.</p></div>
          : ok === null ? <div className="ei-miss"><i className="ei-spin" /><p>Ойын жүктелуде…</p></div>
          : <iframe ref={frame} src={new URL('index.html', ROOT).href} title="Ayala AI · Эмоция аралдары" allow="fullscreen; autoplay" allowFullScreen />}
        <button className="ei-full" onClick={toggleFull} aria-label="Толық экран">{full ? <Minimize strokeWidth={2.4} /> : <Maximize strokeWidth={2.4} />}</button>
      </section>

      <div className="ei-row">
        {ISLANDS.map((x, i) => {
          const got = Boolean(mask & (1 << i))
          return (
            <motion.div key={x.kk} className={`ei-isl ${got ? 'got' : ''}`} style={{ '--c': x.c, '--bg': x.bg }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <span className="ei-ic"><x.icon strokeWidth={2.2} /></span>
              <div><b>{x.kk}</b><small>{x.d}</small></div>
              {got && <i className="ei-ok"><Check strokeWidth={3.4} /></i>}
            </motion.div>
          )
        })}
        <div className={`ei-isl fin ${done || save?.finished ? 'got' : ''}`} style={{ '--c': '#45A6E0', '--bg': '#E9F7FF' }}>
          <span className="ei-ic"><Trophy strokeWidth={2.2} /></span>
          <div><b>Жұлдыз обсерваториясы</b><small>{badges < 5 ? `Тағы ${5 - badges} белгі жина` : 'Финал порталы ашық!'}</small></div>
          {(done || save?.finished) && <i className="ei-ok"><Check strokeWidth={3.4} /></i>}
        </div>
      </div>
      <p className="ei-help"><Keyboard strokeWidth={2} /><span><b>WASD</b> — жүру, <b>Shift</b> — жүгіру, <b>Space</b> — секіру, <b>E</b> — әрекет, <b>M</b> — карта, тінтуірмен сүйреп камераны бұр.</span><Hand strokeWidth={2} /><span>Телефонда: джойстик пен экрандағы батырмалар.</span></p>
    </div>
  )
}

const CSS = `
.ei { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.ei-back { position: relative; z-index: 2; display: flex; width: fit-content; align-items: center; gap: calc(12 * var(--u)); height: calc(44 * var(--u)); padding: 0 calc(20 * var(--u)) 0 calc(16 * var(--u)); margin: calc(-82 * var(--u)) 0 0 calc(10 * var(--u)); border-radius: 999px; border: 1.5px solid #D3E9F6; background: rgba(255,255,255,.7); font-size: calc(19 * var(--u)); color: #2282B8; font-weight: 500; } .ei-back svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ei-head { display: flex; align-items: center; flex-wrap: wrap; gap: calc(18 * var(--u)); margin: calc(-6 * var(--u)) 0 0 calc(10 * var(--u)); }
.ei-head h1 { margin: 0; font-family: 'Onest', sans-serif; font-weight: 800; font-size: calc(48 * var(--u)); color: #12242E; }
.ei-tag, .ei-badges { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); height: calc(42 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; font-size: calc(19 * var(--u)); font-weight: 600; } .ei-tag { background: #D9F0FF; color: #2282B8; } .ei-tag svg, .ei-badges svg { width: calc(22 * var(--u)); height: calc(22 * var(--u)); }
.ei-badges { margin-left: auto; background: rgba(255,255,255,.8); color: #2F95CF; border: 1.5px solid #D9EDFA; }
.ei-stage { position: relative; margin-top: calc(22 * var(--u)); height: min(74dvh, calc(700 * var(--u))); min-height: 420px; border-radius: calc(32 * var(--u)); overflow: hidden; background: linear-gradient(180deg, #2A576E, #4B92B8); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 calc(30 * var(--u)) calc(70 * var(--u)) calc(-40 * var(--u)) rgba(60, 146, 190,.5); }
.ei-stage:fullscreen { border-radius: 0; border: 0; height: 100%; }
.ei-stage iframe { display: block; width: 100%; height: 100%; border: 0; }
.ei-full { position: absolute; right: 14px; top: 14px; width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; color: #fff; background: rgba(20, 59, 80,.45); border: 1.5px solid rgba(255,255,255,.6); backdrop-filter: blur(8px); } .ei-full svg { width: 22px; height: 22px; }
.ei-miss { height: 100%; display: grid; place-content: center; justify-items: center; gap: 10px; color: #fff; text-align: center; } .ei-miss b { font-size: 20px; } .ei-miss p { margin: 0; opacity: .85; }
.ei-spin { width: 46px; height: 46px; border-radius: 50%; border: 4px solid rgba(255,255,255,.3); border-top-color: #fff; animation: eiSpin 1s linear infinite; } @keyframes eiSpin { to { transform: rotate(360deg) } }
.ei-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: calc(14 * var(--u)); margin-top: calc(18 * var(--u)); }
.ei-isl { position: relative; display: flex; align-items: center; gap: calc(14 * var(--u)); padding: calc(14 * var(--u)) calc(16 * var(--u)); border-radius: calc(22 * var(--u)); background: linear-gradient(135deg, rgba(255,255,255,.9), var(--bg)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 10px 26px -20px rgba(50, 127, 170,.6); }
.ei-isl.got { box-shadow: 0 0 0 2px var(--c), 0 12px 26px -16px var(--c); }
.ei-ic { flex: none; width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: calc(16 * var(--u)); display: grid; place-items: center; color: var(--c); background: #fff; box-shadow: 0 6px 14px -8px var(--c); } .ei-ic svg { width: 55%; height: 55%; }
.ei-isl b { display: block; font-size: calc(18 * var(--u)); font-weight: 700; color: #12242E; } .ei-isl small { display: block; margin-top: 2px; font-size: calc(14 * var(--u)); color: #566C77; line-height: 1.3; }
.ei-ok { position: absolute; right: 10px; top: 10px; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: var(--c); } .ei-ok svg { width: 14px; height: 14px; }
.ei-help { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px; margin: calc(16 * var(--u)) 0 0; font-size: calc(15 * var(--u)); color: #475B66; } .ei-help svg { width: 18px; height: 18px; color: #45A6E0; } .ei-help b { color: #1E6286; }
@media (max-width: 1023px) {
  .ei { --u: 1px; } .ei-back { margin: 4px 0 0; height: 34px; font-size: 14px; } .ei-head { margin: 6px 0 0; gap: 8px; } .ei-head h1 { font-size: 24px; width: 100%; } .ei-tag, .ei-badges { height: 30px; font-size: 13px; } .ei-badges { margin-left: 0; }
  .ei-stage { height: 72dvh; min-height: 460px; border-radius: 22px; margin-top: 12px; }
  .ei-row { grid-template-columns: minmax(0, 1fr); gap: 8px; } .ei-isl { padding: 10px 12px; } .ei-ic { width: 40px; height: 40px; } .ei-isl b { font-size: 15px; } .ei-isl small { font-size: 12px; } .ei-help { font-size: 13px; }
}
`

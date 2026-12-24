// 18-блок: My Pet — Дүкен (макет 03-my-pet-02-shop)
import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ShoppingBag, ShoppingCart, Camera, Shirt, Sparkles, Check, ChevronLeft } from 'lucide-react'
import { useApp, uid } from '../lib/store'
import { SHOP } from '../data/catalog'
import { speak } from '../lib/voice'
import { uiSound, haptic, chime, pop } from '../lib/fx'
import { Slot } from '../three/library/Stage'
import { DressedRobot, WearItem, WEAR } from '../three/library/Wardrobe'
import { Coin } from '../three/library/Props'

const CapIcon = (p) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M3 15c0-4.4 3.6-8 8-8s8 3.6 8 8" /><path d="M2 15h17c1.7 0 3 1 3 2.2 0 .5-.5.8-1 .8H4" /><path d="M11 7V5" /></svg>
const TABS = [
  { id: 'head', t: 'Бас киім', icon: CapIcon, slots: ['hat', 'face'], order: ['takiya', 'headphones', 'glasses', 'crown', 'chapan', 'cape', 'wizard', 'cap', 'bow', 'shades', 'stars'] },
  { id: 'body', t: 'Киім', icon: Shirt, slots: ['body'], order: ['chapan', 'cape', 'scarf', 'jersey'] },
  { id: 'fx', t: 'Әсерлер', icon: Sparkles, slots: ['effect', 'bg'], order: ['fx-sparkle', 'fx-hearts', 'fx-aura', 'bg-space', 'bg-garden', 'bg-steppe', 'bg-candy'] },
]
const BG = { 'bg-space': 'linear-gradient(180deg,#224E66,#3A81A8 60%,#5FB0E0)', 'bg-garden': 'linear-gradient(180deg,#FFE3F1,#E7F7DF)', 'bg-steppe': 'linear-gradient(180deg,#BFE3FF,#F6E6B8)', 'bg-candy': 'linear-gradient(180deg,#FFD6EC,#CCECFF)' }
const DEFAULT_BG = 'linear-gradient(180deg,#CFE3FF 0%,#D5F0FF 55%,#E1F4FF 100%)'

export default function PetShop() {
  const { s, set, toast, unlock } = useApp()
  const pet = s.pet
  const demo = s.profile.demo
  const [tab, setTab] = useState('head')
  const [tried, setTried] = useState(() => Object.fromEntries([['hat', 'takiya'], ['body', 'chapan']].filter(([, id]) => !pet.owned.includes(id))))          // slot → id (сатып алынбағандарды киіп көру)
  const [sel, setSel] = useState('takiya')
  const [jump, setJump] = useState(0)
  const T = TABS.find(t => t.id === tab)
  const items = T.order.map(id => SHOP.find(x => x.id === id)).filter(Boolean)
  const owned = (id) => pet.owned.includes(id)
  const outfit = { ...pet.equipped, ...Object.fromEntries(Object.entries(tried).filter(([, v]) => v)) }
  const triedUnowned = Object.values(tried).filter(id => id && !owned(id)).map(id => SHOP.find(x => x.id === id))
  const total = triedUnowned.reduce((a, x) => a + x.price, 0)

  const tryOn = (it) => {
    uiSound('pop'); haptic(8); setSel(it.id); setJump(j => j + 1)
    if (owned(it.id)) { equipToggle(it); return }
    setTried(t => ({ ...t, [it.slot]: t[it.slot] === it.id ? undefined : it.id }))
  }
  const equipToggle = (it) => {
    const on = pet.equipped[it.slot] === it.id
    set(x => ({ ...x, pet: { ...x.pet, equipped: { ...x.pet.equipped, [it.slot]: on ? undefined : it.id } } }))
    setTried(t => ({ ...t, [it.slot]: undefined }))
    if (!on) speak(`${it.name} маған жарасады ма?`)
  }
  const buyList = (list) => {
    const cost = list.reduce((a, x) => a + x.price, 0)
    if (!list.length) { toast('Алдымен бір затты киіп көр', '👕'); return }
    if (!demo && s.coins < cost) { toast(`Тағы ${cost - s.coins} тиын керек — ойын ойнап жина!`, '🪙', 'error'); chime('bad'); return }
    set(x => ({
      ...x, coins: x.profile.demo ? x.coins : x.coins - cost,
      tx: [...list.map(it => ({ id: uid(), date: new Date().toISOString(), amount: -it.price, reason: `${it.name} сатып алынды` })), ...x.tx],
      pet: { ...x.pet, owned: [...new Set([...x.pet.owned, ...list.map(i => i.id)])], equipped: { ...x.pet.equipped, ...Object.fromEntries(list.map(i => [i.slot, i.id])) } },
    }))
    setTried(t => { const n = { ...t }; list.forEach(i => { n[i.slot] = undefined }); return n })
    chime('win'); pop(0.3, 0.45); setJump(j => j + 1); unlock('shopper')
    speak(`Уау! ${list.map(i => i.name).join(' мен ')} — керемет! Рақмет!`)
    toast(`${list.map(i => i.name).join(' + ')} сатып алынды`, '🛍️', 'success')
  }
  const selItem = SHOP.find(x => x.id === sel)

  return (
    <div className="sh">
      <style>{CSS}</style>
      <motion.div className="sh-top" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <a href="#/pet" className="sh-ic" onClick={() => uiSound('tap')} aria-label="Питомец бөлмесіне қайту"><ShoppingBag strokeWidth={1.8} /></a>
        <h1 className="sh-title">Питомецім — Дүкен</h1>
        <span className="sh-bal"><span className="sh-coin" />{demo ? '∞' : s.coins}</span>
      </motion.div>

      <div className="sh-grid">
        {/* ===== Алдын ала көру ===== */}
        <motion.section className="sh-prev" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} style={{ background: BG[outfit.bg] || DEFAULT_BG }}>
          <span className="sh-cloud" style={{ left: '-8%', top: '28%', width: 260, height: 90 }} /><span className="sh-cloud" style={{ right: '-10%', top: '52%', width: 240, height: 80 }} />
          <Slot className="sh-stage" camera={{ position: [0, 1.55, 6.8], fov: 30 }} target={[0, 1.3, 0]} label={`${pet.name} жаңа киіммен`}>
            <group position-y={0.2}>
              <mesh position-y={-0.08}><cylinderGeometry args={[1.45, 1.55, 0.2, 64]} /><meshPhysicalMaterial color="#DCF2FF" roughness={0.2} clearcoat={1} /></mesh>
              <mesh position-y={0.03} rotation-x={-Math.PI / 2}><torusGeometry args={[1.38, 0.025, 8, 96]} /><meshBasicMaterial color="#B7E9FF" toneMapped={false} /></mesh>
              <DressedRobot outfit={outfit} pose="sitWave" face="happy" jumpKey={jump} shadow={false} onPoke={() => speak('Маған қай киім жарасады?')} />
            </group>
          </Slot>
          <div className="sh-prev-btns">
            <motion.button whileTap={{ scale: 0.97 }} className="sh-try" onClick={() => selItem && tryOn(selItem)}><Camera strokeWidth={1.8} />Киіп көру</motion.button>
            <motion.button whileTap={{ scale: 0.97 }} className="sh-buy" onClick={() => buyList(triedUnowned)} disabled={!triedUnowned.length}><ShoppingCart strokeWidth={1.9} />Сатып алу</motion.button>
          </div>
          <div className="sh-sum">
            <span>{triedUnowned.length ? triedUnowned.map(i => i.name).join(' + ') : 'Киіп көр — бағасы осында'}</span>
            <i />
            <b><span className="sh-coin lg" />{total}</b>
          </div>
        </motion.section>

        {/* ===== Каталог ===== */}
        <motion.section className="sh-cat" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <div className="sh-tabs" role="tablist">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => { uiSound('tap'); setTab(t.id) }}>
                {tab === t.id && <motion.span layoutId="sh-tab" className="sh-tab-bg" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                <t.icon strokeWidth={1.8} /><span>{t.t}</span>
              </button>
            ))}
          </div>
          <div className="sh-items">
            <AnimatePresence mode="popLayout">
              {items.map((it, i) => {
                const own = owned(it.id), worn = outfit[it.slot] === it.id, isSel = sel === it.id
                return (
                  <motion.article key={it.id} layout className={`sh-card ${isSel ? 'is-sel' : ''}`} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: i * 0.03 }}
                    onClick={() => { setSel(it.id); uiSound('tap') }}>
                    {worn && <span className="sh-check"><Check strokeWidth={3} /></span>}
                    {WEAR[it.id]
                      ? <Slot className="sh-item3d" camera={{ position: [0, 0.1, 3.3], fov: 30 }} target={[0, 0, 0]} label={it.name}><WearItem id={it.id} /></Slot>
                      : <span className="sh-bgsw" style={{ background: BG[it.id] }} />}
                    <h3>{it.name}</h3>
                    <span className="sh-price">{own ? <span className="sh-own">Сенікі</span> : <><span className="sh-coin" />{it.price}</>}</span>
                    <div className="sh-btns" onClick={(e) => e.stopPropagation()}>
                      {own
                        ? <button className="sh-b2 wide" onClick={() => tryOn(it)}>{pet.equipped[it.slot] === it.id ? 'Шешу' : 'Кию'}</button>
                        : <>
                          <button className={`sh-b1 ${tried[it.slot] === it.id ? 'on' : ''}`} onClick={() => tryOn(it)}>{tried[it.slot] === it.id ? 'Шешу' : 'Киіп көру'}</button>
                          <button className="sh-b2" onClick={() => buyList([it])}>Сатып алу</button>
                        </>}
                    </div>
                  </motion.article>
                )
              })}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>
    </div>
  )
}

const CSS = `
.sh { --u: min(1px, calc((100vw - 265px - 54px) / 1267)); font-family: var(--ff-text); }
.sh-top { display: flex; align-items: center; gap: calc(18 * var(--u)); margin: calc(-10 * var(--u)) 0 0 calc(10 * var(--u)); }
.sh-ic { width: calc(68 * var(--u)); height: calc(68 * var(--u)); border-radius: calc(20 * var(--u)); display: grid; place-items: center; background: linear-gradient(180deg, #E6F6FF, #D8F1FF); color: #2F95CF; } .sh-ic svg { width: calc(36 * var(--u)); height: calc(36 * var(--u)); }
.sh-title { font-family: var(--ff-display); font-weight: 800; font-size: calc(52 * var(--u)); letter-spacing: -0.035em; color: #12242E; margin: 0; }
.sh-bal { margin-left: auto; margin-right: calc(320 * var(--u)); display: inline-flex; align-items: center; gap: 8px; height: calc(46 * var(--u)); padding: 0 calc(18 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.8); border: 1.5px solid #fff; font-weight: 800; font-size: calc(20 * var(--u)); color: #12242E; }
.sh-coin { display: inline-block; width: calc(26 * var(--u)); height: calc(26 * var(--u)); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #FFE58A, #F5B82A 60%, #DE9413); box-shadow: inset 0 -2px 0 rgba(160,90,0,.35), 0 2px 6px rgba(240,170,40,.45); position: relative; }
.sh-coin::after { content: '★'; position: absolute; inset: 0; display: grid; place-items: center; font-size: calc(14 * var(--u)); color: #FFF6C8; }
.sh-coin.lg { width: calc(38 * var(--u)); height: calc(38 * var(--u)); } .sh-coin.lg::after { font-size: calc(20 * var(--u)); }
.sh-grid { display: grid; grid-template-columns: calc(462 * var(--u)) 1fr; gap: calc(20 * var(--u)); margin-top: calc(22 * var(--u)); }
.sh-prev { position: relative; height: calc(780 * var(--u)); border-radius: calc(36 * var(--u)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.4), inset 0 1px 0 #fff; overflow: hidden; display: flex; flex-direction: column; }
.sh-cloud { position: absolute; border-radius: 999px; background: radial-gradient(closest-side, rgba(255,255,255,.8), rgba(255,255,255,0)); }
.sh-stage { position: relative; flex: 1; }
.sh-prev-btns { display: flex; gap: calc(14 * var(--u)); padding: 0 calc(18 * var(--u)); }
.sh-try, .sh-buy { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); height: calc(57 * var(--u)); border-radius: 999px; font-size: calc(23 * var(--u)); font-weight: 500; }
.sh-try { background: rgba(255,255,255,.85); color: #12242E; border: 1.5px solid #CFEDFF; } .sh-buy { color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-12 * var(--u)) rgba(63, 168, 227,.75); }
.sh-try svg, .sh-buy svg { width: calc(30 * var(--u)); height: calc(30 * var(--u)); } .sh-buy:disabled { opacity: .55; }
.sh-sum { display: flex; align-items: center; margin: calc(14 * var(--u)) calc(18 * var(--u)) calc(18 * var(--u)); height: calc(56 * var(--u)); padding: 0 calc(24 * var(--u)) 0 calc(28 * var(--u)); border-radius: 999px; background: rgba(255,255,255,.85); border: 1.5px solid #fff; }
.sh-sum > span { flex: 1; font-size: calc(21 * var(--u)); color: #12242E; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sh-sum i { width: 1.5px; height: calc(30 * var(--u)); background: #D6E8F2; margin: 0 calc(24 * var(--u)); }
.sh-sum b { display: inline-flex; align-items: center; gap: calc(12 * var(--u)); font-size: calc(28 * var(--u)); font-weight: 800; color: #12242E; min-width: calc(90 * var(--u)); }
.sh-cat { border-radius: calc(36 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.7), rgba(246, 252, 255,.5)); border: 1.5px solid rgba(255,255,255,.95); box-shadow: 0 calc(24 * var(--u)) calc(60 * var(--u)) calc(-30 * var(--u)) rgba(60, 146, 190,.3), inset 0 1px 0 #fff; padding: calc(16 * var(--u)); display: flex; flex-direction: column; min-height: 0; height: calc(780 * var(--u)); }
.sh-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(14 * var(--u)); }
.sh-tabs button { position: relative; display: flex; align-items: center; justify-content: center; gap: calc(14 * var(--u)); height: calc(54 * var(--u)); border-radius: calc(18 * var(--u)); background: rgba(255,255,255,.75); border: 1.5px solid #fff; font-size: calc(24 * var(--u)); font-weight: 500; color: #1B2F3A; }
.sh-tabs button.is-on { color: #fff; } .sh-tabs button > svg, .sh-tabs button > span:not(.sh-tab-bg) { position: relative; z-index: 1; }
.sh-tabs button svg { width: calc(32 * var(--u)); height: calc(32 * var(--u)); color: #3FA8E3; } .sh-tabs button.is-on svg { color: #fff; }
.sh-tab-bg { position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(180deg, #5CC3FF, #36A5E6); box-shadow: 0 calc(12 * var(--u)) calc(24 * var(--u)) calc(-12 * var(--u)) rgba(63, 168, 227,.75); }
.sh-items { flex: 1; overflow-y: auto; overscroll-behavior: contain; display: grid; grid-template-columns: repeat(3, 1fr); gap: calc(14 * var(--u)) calc(14 * var(--u)); margin-top: calc(26 * var(--u)); padding: 2px; align-content: start; }
.sh-card { position: relative; height: calc(318 * var(--u)); border-radius: calc(26 * var(--u)); background: linear-gradient(180deg, rgba(255,255,255,.92), rgba(246, 252, 255,.82)); border: 2px solid #fff; box-shadow: 0 calc(14 * var(--u)) calc(30 * var(--u)) calc(-22 * var(--u)) rgba(60, 146, 190,.45); display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: border-color .2s, transform .2s; }
.sh-card:hover { transform: translateY(-3px); } .sh-card.is-sel { border-color: #6CC9FF; background: linear-gradient(180deg, #F0F9FF, #E6F6FF); }
.sh-check { position: absolute; right: calc(14 * var(--u)); top: calc(14 * var(--u)); z-index: 2; width: calc(36 * var(--u)); height: calc(36 * var(--u)); border-radius: 50%; display: grid; place-items: center; color: #fff; background: linear-gradient(180deg, #64C7FF, #3FA8E3); box-shadow: 0 0 0 3px #fff; } .sh-check svg { width: calc(20 * var(--u)); height: calc(20 * var(--u)); }
.sh-item3d { width: 100%; height: calc(176 * var(--u)); }
.sh-bgsw { width: 76%; height: calc(150 * var(--u)); margin: calc(14 * var(--u)) 0 calc(12 * var(--u)); border-radius: calc(20 * var(--u)); box-shadow: inset 0 0 0 2px rgba(255,255,255,.7); }
.sh-card h3 { font-size: calc(23 * var(--u)); font-weight: 700; color: #12242E; margin: 0; text-align: center; letter-spacing: -0.01em; }
.sh-price { display: inline-flex; align-items: center; gap: calc(10 * var(--u)); font-size: calc(24 * var(--u)); font-weight: 600; color: #12242E; margin-top: calc(6 * var(--u)); }
.sh-own { font-size: calc(17 * var(--u)); font-weight: 700; color: #1E9B6B; background: #DDF7EC; padding: 2px 12px; border-radius: 999px; }
.sh-btns { display: flex; gap: calc(10 * var(--u)); margin-top: auto; margin-bottom: calc(14 * var(--u)); width: calc(100% - 28 * var(--u)); }
.sh-b1, .sh-b2 { flex: 1; height: calc(40 * var(--u)); border-radius: 999px; font-size: calc(15.5 * var(--u)); font-weight: 600; white-space: nowrap; }
.sh-b1 { background: #fff; border: 1.5px solid #D2EEFF; color: #273B46; } .sh-b1.on { background: #E9F7FF; color: #2F95CF; }
.sh-b2 { color: #fff; background: linear-gradient(180deg, #5CC3FF, #36A5E6); } .sh-b2.wide { flex: 1; }
@media (max-width: 1023px) {
  .sh { --u: 1px; }
  .sh-top { margin: 4px 0 0; gap: 10px; } .sh-ic { width: 44px; height: 44px; border-radius: 14px; } .sh-ic svg { width: 22px; height: 22px; } .sh-title { font-size: 26px; }
  .sh-bal { margin-right: 0; height: 36px; font-size: 15px; padding: 0 12px; } .sh-coin { width: 20px; height: 20px; } .sh-coin::after { font-size: 11px; }
  .sh-grid { grid-template-columns: 1fr; gap: 12px; margin-top: 14px; }
  .sh-prev { height: 420px; border-radius: 26px; } .sh-try, .sh-buy { height: 48px; font-size: 15.5px; gap: 8px; } .sh-try svg, .sh-buy svg { width: 20px; height: 20px; }
  .sh-sum { height: 48px; margin: 10px 14px 14px; padding: 0 16px; } .sh-sum > span { font-size: 14px; } .sh-sum i { margin: 0 12px; height: 24px; } .sh-sum b { font-size: 19px; min-width: 60px; gap: 6px; } .sh-coin.lg { width: 26px; height: 26px; }
  .sh-cat { height: auto; padding: 10px; border-radius: 26px; } .sh-tabs { gap: 6px; } .sh-tabs button { height: 44px; font-size: 14px; gap: 6px; border-radius: 14px; } .sh-tabs button svg { width: 18px; height: 18px; }
  .sh-items { grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; overflow: visible; }
  .sh-card { height: 236px; border-radius: 20px; } .sh-item3d { height: 120px; } .sh-bgsw { height: 100px; } .sh-card h3 { font-size: 14.5px; padding: 0 6px; } .sh-price { font-size: 16px; } .sh-own { font-size: 12px; }
  .sh-btns { gap: 6px; margin-bottom: 10px; width: calc(100% - 16px); } .sh-b1, .sh-b2 { height: 34px; font-size: 12px; } .sh-check { width: 26px; height: 26px; } .sh-check svg { width: 15px; height: 15px; }
}
`

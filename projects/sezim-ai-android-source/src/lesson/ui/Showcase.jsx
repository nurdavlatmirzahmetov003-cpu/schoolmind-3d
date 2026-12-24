// Дизайн жүйесінің парағы (1-кезең): #/lessons/ui — барлық компонент бір жерде (тексеру және скриншот үшін).
import { useState } from 'react'
import { ChevronRight, Play, Check, Lightbulb, X, Send } from 'lucide-react'
import { Button, IconButton, Chip, Card, Callout, ProgressDots, Tile, Tiles, Stat, EmptyState, Modal, BottomSheet, Toast, Actions } from './index'

export default function Showcase() {
  const [m, setM] = useState(false)
  const [sh, setSh] = useState(false)
  const [t, setT] = useState(false)
  const [mood, setMood] = useState('ok')
  const [chip, setChip] = useState('stars')
  return (
    <div className="uix">
      <style>{CSS}</style>
      <h1>Сабақтың дизайн жүйесі</h1>
      <p className="uix-sub">v3 · 1-кезең. Сабақ ішінде тек осы компоненттер қолданылады.</p>

      <Card title="Батырмалар" num={1}>
        <Actions><Button>Негізгі</Button><Button variant="secondary">Қосымша</Button><Button variant="soft">Жұмсақ</Button><Button variant="ghost">Мәтін</Button><Button variant="ok">Дұрыс</Button><Button variant="danger">Жою</Button></Actions>
        <Actions className="uix-row"><Button size="sm">Кіші (44)</Button><Button>Орта (48)</Button><Button size="lg">Үлкен (54)</Button></Actions>
        <Actions className="uix-row"><Button icon={<Check size={18} />}>Тексеру</Button><Button iconRight={<ChevronRight size={18} />}>Әрі қарай</Button><Button variant="secondary" icon={<Play size={16} />}>Іске қосу</Button><Button loading>Жүктелуде</Button><Button disabled>Өшірулі</Button></Actions>
        <div className="uix-row"><Button block>Толық ен</Button></div>
        <div className="uix-dark"><Button size="sm" variant="dark">Кодты жүкте</Button><IconButton variant="primary" label="Жіберу"><Send size={18} /></IconButton></div>
        <Actions className="uix-row"><IconButton label="Жабу"><X size={20} /></IconButton><IconButton variant="filled" label="Жабу"><X size={20} /></IconButton><IconButton variant="primary" label="Кеңес"><Lightbulb size={18} /></IconButton></Actions>
      </Card>

      <Card title="Белгілер мен таңдау чиптері" num={2}>
        <Actions><Chip>Квиз-арена</Chip><Chip tone="neutral">7–11-сынып</Chip><Chip tone="ok">Тіркелусіз</Chip><Chip tone="warn">13+</Chip><Chip tone="bad">Қате</Chip><Chip tone="info">Жаңа</Chip></Actions>
        <Actions className="uix-row">{[['stars', 'Екі жұлдыз'], ['321', '3-2-1'], ['thumb', 'Басбармақ']].map(([k, l]) => <Chip key={k} on={chip === k} onClick={() => setChip(k)}>{l}</Chip>)}</Actions>
      </Card>

      <Card title="Ескертпелер мен прогресс" num={3}>
        <div className="uix-col"><Callout tone="tip">Кеңес: кодты іске қоспас бұрын шегіністерді тексер.</Callout><Callout tone="warn">Жеке деректеріңді ешкімге берме.</Callout><Callout tone="info">Бұл тапсырма міндетті емес.</Callout><Callout tone="ok">Дұрыс! Жарайсың.</Callout><Callout tone="bad">Python жүктелмеді — интернетті тексер.</Callout></div>
        <Actions className="uix-row"><ProgressDots total={4} current={1} /><ProgressDots total={6} current={4} /></Actions>
      </Card>

      <Card title="Плиткалар мен көрсеткіштер" num={4}>
        <Tiles min={110}>{[['great', '🤩', 'Керемет'], ['ok', '🙂', 'Жақсы'], ['tired', '😴', 'Шаршадым'], ['worried', '😟', 'Уайымдап тұрмын']].map(([k, e, l]) => <Tile key={k} icon={e} title={l} on={mood === k} onClick={() => setMood(k)} />)}</Tiles>
        <div className="uix-col uix-row"><Tile row icon="🟢" title="Түсіндім, өзім түсіндіре аламын" on /><Tile row icon="🟡" title="Түсіндім, бірақ сұрағым бар" on={false} /></div>
        <div className="uix-stats"><Stat icon="🔥" value={7} label="ең ұзын комбо" /><Stat icon="❤️" value="3/3" label="сақталған жүрек" /><Stat icon="⚡" value={4} label="жылдам жауап" /></div>
      </Card>

      <Card tone="tint" title="Ішкі бөлім (tint карточка)" num="?">
        <EmptyState icon="🌱" title="Әзірге бос" text="Сабақты аяқтап, рефлексия жасасаң — осында сақталады." action={<Button size="sm" variant="soft">Сабақтарға</Button>} />
      </Card>

      <Card title="Терезелер" num={5}>
        <Actions><Button variant="secondary" onClick={() => setM(true)}>Модаль</Button><Button variant="secondary" onClick={() => setSh(true)}>Төменгі парақ</Button><Button variant="secondary" onClick={() => { setT(true); setTimeout(() => setT(false), 1800) }}>Хабар (toast)</Button></Actions>
        <Toast inline show tone="ok">⚡ Жылдам жауап! +2 XP</Toast>
      </Card>

      <Modal open={m} onClose={() => setM(false)} label="Мысал модаль">
        <h3 className="ui-card-h">Үзіліс уақыты!</h3>
        <p>Миың жақсы жұмыс істеуі үшін қысқа үзіліс жасайық.</p>
        <Actions align="center" className="uix-row"><Button variant="secondary" onClick={() => setM(false)}>Кейінірек</Button><Button onClick={() => setM(false)}>Бастау</Button></Actions>
      </Modal>
      <BottomSheet open={sh} onClose={() => setSh(false)} title="Білгір">
        <p>Телефонда төменнен шығады, компьютерде оң жақ панель болады.</p>
      </BottomSheet>
      <Toast show={t} tone="info">🛡️ Қалқан жүректі сақтап қалды!</Toast>
    </div>
  )
}

const CSS = `
.uix { max-width: 900px; margin: 0 auto; padding: 8px 0 96px; display: grid; gap: 16px; color: var(--ui-ink); font-family: var(--ui-font); }
.uix h1 { font: 800 var(--ui-fs-2xl)/1.2 var(--ui-font-head); } .uix-sub { color: var(--ui-muted); font-size: var(--ui-fs-sm); }
.uix-row { margin-top: 12px; } .uix-col { display: grid; gap: 8px; }
.uix-dark { margin-top: 12px; display: flex; gap: 8px; align-items: center; padding: 10px; border-radius: var(--ui-r-md); background: #0E1B29; }
.uix-stats { margin-top: 12px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
`

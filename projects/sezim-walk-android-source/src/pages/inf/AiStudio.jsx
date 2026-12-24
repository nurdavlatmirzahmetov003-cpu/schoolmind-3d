// F4 · Жауапты ЖИ студиясы: промпт зертханасы, «ЖИ ме, адам ба?», факт тексеру, адалдық, онлайн қауіпсіздік
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Send, ShieldAlert, Check, X, HeartHandshake, KeyRound, Briefcase } from 'lucide-react'
import { api } from '../../lib/api'
import { reportAi } from '../../lib/report'
import { useInf } from '../../lib/inf'
import { uiSound, haptic, chime } from '../../lib/fx'
import { speak, stopSpeaking } from '../../lib/voice'
import { Back } from '../Informatics'

const TABS = [
  { id: 'prompt', t: 'Промпт зертханасы', e: '✍️', obj: '5.3.4.1 · 7.3.4.1' },
  { id: 'real', t: 'ЖИ ме, адам ба?', e: '🕵️', obj: '5.3.4.2' },
  { id: 'fact', t: 'Фактіні тексер', e: '🔎', obj: '8.3.4.2' },
  { id: 'honest', t: 'Адалдық', e: '©️', obj: '5.4.1.2 · 8.4.1.1' },
  { id: 'safe', t: 'Онлайн қауіпсіздік', e: '🛡️', obj: '6.3.4.2 · 6.4.1.1 · 7.4.1.1' },
]

export default function AiStudio({ tab = 'prompt' }) {
  const { inf, patch, unlock, reward } = useInf()
  const cur = TABS.find(t => t.id === tab) || TABS[0]
  const finish = (id) => {
    if (inf.ai[id]) return
    const next = { ...inf.ai, [id]: true }
    patch({ ai: next })
    reward({ xp: 20, coins: 8, reason: `Жауапты ЖИ: ${TABS.find(t => t.id === id).t}` })
    if (TABS.every(t => next[t.id])) unlock('ai_ethic')
  }
  useEffect(() => () => stopSpeaking(), [])
  return (
    <>
      <Back />
      <section className="as-head"><span className="inf-eyebrow">F4 · {cur.obj}</span><h1>Жауапты ЖИ студиясы</h1></section>
      <nav className="as-tabs" aria-label="Бөлімдер">{TABS.map(t => <a key={t.id} href={`#/inf/ai/${t.id}`} className={t.id === cur.id ? 'on' : ''} onClick={() => uiSound('tap')}><span>{t.e}</span>{t.t}{inf.ai[t.id] && <Check size={15} />}</a>)}</nav>
      <AnimatePresence mode="wait">
        <motion.div key={cur.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {cur.id === 'prompt' && <PromptLab grade={inf.grade} onDone={() => finish('prompt')} />}
          {cur.id === 'real' && <Quiz items={REAL} opts={[['ai', '🤖 ЖИ'], ['human', '🧑 Адам']]} intro="Мәтінді оқып, оны ЖИ жазды ма, адам жазды ма — болжа. Сосын белгілерін қара." onDone={() => finish('real')} />}
          {cur.id === 'fact' && <><Steps /><Quiz items={FACTS} opts={[['true', '✅ Шын'], ['false', '❌ Жалған'], ['check', '🔎 Тексеру керек']]} intro="ЖИ көмекшісі мына жауаптарды берді. Әрқайсысына баға бер." onDone={() => finish('fact')} /></>}
          {cur.id === 'honest' && <Quiz items={HONEST} opts={[['ok', '👍 Адал'], ['no', '👎 Адал емес']]} intro="Жағдаятты оқып, әрекет адал ма — шеш." onDone={() => finish('honest')} />}
          {cur.id === 'safe' && <Safe onDone={() => finish('safe')} />}
        </motion.div>
      </AnimatePresence>
    </>
  )
}

// ---------- Жеке деректерді табу (ЖСН, телефон, пошта, мекенжай) ----------
const PII = [
  [/\b\d{12}\b/, 'ЖСН (12 сан)'],
  [/(\+?7|8)[\s-]?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/, 'телефон нөмірі'],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, 'электрондық пошта'],
  [/(мекенжай|көшесі|үйім|пәтер|адресім|құпиясөз|пароль)/i, 'мекенжай не құпиясөз'],
]
export const findPII = (t) => PII.filter(([re]) => re.test(t)).map(([, n]) => n)

const CRIT = [
  ['role', 'Рөл немесе контекст', /(ретінде|сен\s+\S+\s*(сің|сыз)|мен\s+\d+-сынып|сыныбы|оқушысымын|үшін)/i],
  ['task', 'Нақты тапсырма (етістік)', /(жаз|түсіндір|жаса|құр|сал|аудар|тексер|ойлап\s*тап|келтір|сипатта|салыстыр|тізімде)/i],
  ['limit', 'Шарт немесе шектеу', /(\d+|сөйлем|сөз|жол|қысқа|қарапайым|мысал|қадам|минут)/i],
  ['format', 'Жауап пішімі', /(тізім|кесте|код|python|қадам|абзац|диаграмма|өлең|стиль|фон|түс)/i],
  ['len', 'Жеткілікті толық (8+ сөз)', null],
]
const MODES = {
  text: { t: 'Мәтін', ex: 'Сен информатика мұғалімі ретінде 5-сынып оқушысына бит пен байттың айырмасын 3 қысқа сөйлеммен, бір мысалмен түсіндір.' },
  image: { t: 'Сурет', ex: 'Ноутбукпен отырған күлімдеген робот, мультфильм стилі, ашық көк фон, жұмсақ жарық.' },
  code: { t: 'Код', ex: 'Сен Python тәлімгерісің. 8-сынып оқушысы үшін 1-ден 10-ға дейінгі жұп сандарды шығаратын for циклін жаз және әр жолын қысқа түсіндір.' },
}
const KID = {
  who: ['мысық', 'робот', 'қоян', 'айдаһар'], act: ['кітап оқып отыр', 'футбол ойнап жүр', 'ғарышта ұшып жүр', 'бағдарлама жазып отыр'],
  style: ['мультфильм стилі', 'акварель', '3D ойыншық'], bg: ['көк аспан', 'орман', 'сынып бөлмесі'],
}

function PromptLab({ grade, onDone }) {
  const kids = grade <= 4
  const [mode, setMode] = useState('text')
  const [txt, setTxt] = useState('')
  const [kid, setKid] = useState({})
  const [res, setRes] = useState(null)
  const words = txt.trim().split(/\s+/).filter(Boolean).length
  const checks = CRIT.map(([id, t, re]) => [id, t, id === 'len' ? words >= 8 : re.test(txt)])
  const score = checks.filter(c => c[2]).length
  const pii = useMemo(() => findPII(txt), [txt])

  if (kids) {
    const parts = ['who', 'act', 'style', 'bg'].filter(k => kid[k])
    const text = [kid.who, kid.act, kid.style, kid.bg].filter(Boolean).join(', ')
    return (
      <section className="inf-card as-kid">
        <p className="as-lead">Ойыншықтан промпт құрастыр! Әр бөлігін таңда — ЖИ-ге не салу керегін нақты айтамыз.</p>
        {[['who', 'Кім?'], ['act', 'Не істеп жатыр?'], ['style', 'Қандай стильде?'], ['bg', 'Артында не бар?']].map(([k, l]) => (
          <div key={k} className="as-krow"><b>{l}</b><div>{KID[k].map(v => <button key={v} className={kid[k] === v ? 'on' : ''} onClick={() => { uiSound('pop'); setKid(x => ({ ...x, [k]: v })) }}>{v}</button>)}</div></div>
        ))}
        <div className="as-out"><b>Сенің промптың:</b> {text || '…'}<div className="as-stars">{[0, 1, 2, 3].map(i => <span key={i} className={i < parts.length ? 'on' : ''}>★</span>)}</div></div>
        {parts.length === 4 && <p className="as-ok">Керемет! Нақты промпт = жақсы сурет. Есіңде болсын: промптқа атыңды, мекенжайыңды жазба.</p>}
        <button className="inf-btn" disabled={parts.length < 4} onClick={() => { speak('Жарайсың! ' + text); chime('win'); onDone() }}>Дайын!</button>
      </section>
    )
  }
  const send = async () => {
    if (pii.length || score < 3) return
    uiSound('open'); setRes({ loading: true })
    const ask = mode === 'image' ? `Мен ${grade}-сынып оқушысымын. Мына сурет промптын бағала (1–5) және оны жақсартылған бір нұсқамен қайтар, неге жақсырақ екенін 2 сөйлеммен айт: «${txt}»` : `Мен ${grade}-сынып оқушысымын. ${txt}`
    try { const r = await api('/api/generate', { prompt: ask }); setRes({ text: r.text }); onDone() } catch { setRes({ text: 'ЖИ қазір қолжетімсіз. Бірақ промптың бағаланды — ол ең маңыздысы!', off: true }); onDone() }
  }
  return (
    <div className="as-grid">
      <section className="inf-card">
        <div className="as-modes">{Object.entries(MODES).map(([k, m]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => { uiSound('tap'); setMode(k) }}>{m.t}</button>)}</div>
        <textarea className="as-ta" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={`Мысалы: ${MODES[mode].ex}`} maxLength={600} rows={5} />
        <button className="as-ex" onClick={() => setTxt(MODES[mode].ex)}>Үлгіні қою</button>
        {pii.length > 0 && <p className="as-warn"><ShieldAlert size={18} />Промптта жеке дерек бар: {pii.join(', ')}. Оны өшір — ЖИ-ге жеке деректі бермейміз (6.3.4.2).</p>}
        <button className="inf-btn" onClick={send} disabled={pii.length > 0 || score < 3 || res?.loading}><Send size={18} />{res?.loading ? 'Жіберілуде…' : score < 3 ? 'Алдымен промптты жақсарт (3/5)' : 'ЖИ-ге жіберу'}</button>
        {res?.text && <div className="as-reply">{res.text}{!res.off && <button className="ai-flag" disabled={res.flagged} onClick={async () => { if (await reportAi(res.text, 'ai-studio')) setRes(x => ({ ...x, flagged: true })) }}>{res.flagged ? 'Шағым жіберілді' : '⚑ Шағым'}</button>}</div>}
      </section>
      <aside className="inf-card as-check">
        <div className="inf-row"><b>Промпт сапасы</b><span className="inf-pill">{score} / 5</span></div>
        <div className="as-meter"><i style={{ width: `${score * 20}%` }} /></div>
        {checks.map(([id, t, ok]) => <p key={id} className={ok ? 'ok' : ''}>{ok ? <Check size={16} /> : <X size={16} />}{t}</p>)}
        <p className="inf-muted inf-small">Тексеру құрылғыңда жасалады. ЖИ-ге тек «ЖИ-ге жіберу» батырмасын басқанда кетеді.</p>
      </aside>
    </div>
  )
}

// ---------- Жалпы тест: бір-бірден карточка ----------
function Quiz({ items, opts, intro, onDone }) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState(null)
  const [score, setScore] = useState(0)
  const it = items[i]
  const end = i >= items.length
  useEffect(() => { if (end) { chime('win'); onDone() } }, [end]) // eslint-disable-line react-hooks/exhaustive-deps
  if (end) return <section className="inf-card as-end"><span className="inf-big">🏅</span><h2>{score} / {items.length}</h2><p className="inf-muted">Сыни ойлау — ЖИ дәуірінің ең маңызды дағдысы.</p><button className="inf-btn" onClick={() => { setI(0); setScore(0); setPick(null) }}>Қайта өту</button></section>
  const choose = (v) => { if (pick) return; setPick(v); const ok = v === it.ans; if (ok) { setScore(x => x + 1); chime('ok') } haptic(ok ? 10 : [20, 40, 20]) }
  return (
    <section className="inf-card as-q">
      <p className="inf-muted">{intro}</p>
      <div className="inf-row"><span className="inf-pill">{i + 1} / {items.length}</span><span className="inf-muted">{score} ұпай</span></div>
      <blockquote>{it.text}</blockquote>
      <div className="as-opts">{opts.map(([v, l]) => <button key={v} onClick={() => choose(v)} disabled={!!pick} className={pick ? (v === it.ans ? 'ok' : v === pick ? 'bad' : '') : ''}>{l}</button>)}</div>
      {pick && <motion.div className={`inf-why ${pick === it.ans ? 'ok' : 'bad'}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}><b>{pick === it.ans ? 'Дұрыс!' : 'Жауабы: ' + opts.find(o => o[0] === it.ans)[1]}</b> {it.why}<button className="inf-btn" onClick={() => { setPick(null); setI(x => x + 1) }}>Келесі</button></motion.div>}
    </section>
  )
}
function Steps() {
  return <div className="as-steps">{[['1', 'Кім айтты?', 'Дереккөз бар ма, ол сенімді ме?'], ['2', 'Басқалар не дейді?', 'Кемінде бір басқа сенімді дереккөзден тексер.'], ['3', 'Қашан?', 'Ақпарат ескірмеген бе?'], ['4', 'Сезімге әсер ете ме?', 'Қатты ашу не қорқыныш тудыратын хабар — жиі жалған.']].map(([n, t, d]) => <div key={n}><b>{n}</b><span><strong>{t}</strong>{d}</span></div>)}</div>
}

// ---------- Онлайн қауіпсіздік ----------
function strength(p) {
  let s = 0
  if (p.length >= 8) s++; if (p.length >= 12) s++
  if (/[a-zа-яәғқңөұүһі]/.test(p) && /[A-ZА-ЯӘҒҚҢӨҰҮҺІ]/.test(p)) s++
  if (/\d/.test(p)) s++; if (/[^\wа-яәғқңөұүһі]/i.test(p)) s++
  if (/^(123|qwerty|password|йцукен|111)/i.test(p) || /(19|20)\d{2}$/.test(p)) s = Math.min(s, 1)
  return Math.min(4, s)
}
const SCEN = [
  { e: '🎁', t: '«Сіз iPhone ұттыңыз! Сілтемеге өтіп, ата-анаңыздың картасын енгізіңіз.»', a: 'Бұл — алаяқтық (фишинг). Сілтемені ашпа, ештеңе енгізбе, ересекке көрсет.', code: '6.4.1.1' },
  { e: '💬', t: 'Сынып чатында біреудің суретін мазақтап, стикер жасап жатыр.', a: 'Бұл — кибербуллинг. Қосылма, жәбірленушіге қолдау жаз, скриншот жасап, мұғалімге айт.', code: '6.4.1.1', help: true },
  { e: '🎮', t: 'Түнгі 2-ге дейін ойнайсың, сабаққа ұйқысыз барасың, ойнамасаң ашуланасың.', a: 'Бұл — тәуелділік белгілері. Уақыт шегін қой, ата-анаңмен келіс, ойынды ұйқыдан бұрын тоқтат.', code: '6.4.1.1', help: true },
  { e: '🤖', t: 'Чат-бот: «Танысайық! Мектебің мен үйіңнің мекенжайын жаз.»', a: 'ЖИ-ге не бейтаныс ботқа жеке дерек бермейміз. Жауап берме, ересекке айт.', code: '6.3.4.2' },
]
function Safe({ onDone }) {
  const [p, setP] = useState('')
  const [open, setOpen] = useState({})
  const [fear, setFear] = useState(false)
  const st = strength(p)
  const L = ['Өте әлсіз', 'Әлсіз', 'Орташа', 'Жақсы', 'Берік'][st]
  useEffect(() => { if (Object.keys(open).length >= SCEN.length) onDone() }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="as-safe">
      <section className="inf-card">
        <b className="as-t"><KeyRound size={18} />Құпиясөз беріктігі · 7.4.1.1</b>
        <input className="as-pw" type="text" autoComplete="off" value={p} onChange={(e) => setP(e.target.value)} placeholder="Ойдан құпиясөз жазып көр (нағызын емес!)" aria-label="Тексерілетін құпиясөз" />
        <div className="as-pwbar" data-s={st}><i style={{ width: `${(st + (p ? 1 : 0)) * 20}%` }} /></div>
        <p className="inf-muted inf-small">{p ? L : 'Ешқайда жіберілмейді, сақталмайды.'} Кеңес: 3–4 кездейсоқ сөзден тұратын ұзын құпиясөз + 2FA (құпиясөз + телефондағы код).</p>
      </section>
      <section className="as-scen">
        {SCEN.map((s, i) => (
          <div key={i} className="inf-card">
            <p><span className="as-e">{s.e}</span>{s.t}</p>
            {open[i] ? <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="as-ans"><b>{s.code}</b> {s.a}{s.help && <a href="#/chat/psy" className="as-help"><HeartHandshake size={16} />Маған қолдау керек</a>}</motion.div>
              : <button className="inf-btn ghost" onClick={() => { uiSound('pop'); setOpen(x => ({ ...x, [i]: true })) }}>Не істеймін?</button>}
          </div>
        ))}
      </section>
      <section className="inf-card as-fear">
        <b className="as-t"><Briefcase size={18} />«ЖИ менің орнымды ала ма?»</b>
        {!fear ? <button className="inf-btn ghost" onClick={() => setFear(true)}>Мені осы уайымдатады</button> : (
          <p>Уайымдау — қалыпты. ЖИ кейбір жұмысты өзгертеді, бірақ жаңа мамандықтар ашады: ЖИ жаттықтырушысы, деректер талдаушысы, цифрлық этика маманы, робототехник. Оларға адамның эмпатиясы, шығармашылығы және сыни ойлауы керек — дәл осыны Ayala-да дамытып жүрсің. 💙</p>
        )}
      </section>
    </div>
  )
}

// ---------- Мазмұн (Ayala AI-дың өз мәтіндері) ----------
const REAL = [
  { text: 'Бүгін әжемнің бауырсағының иісі бүкіл подъезге тарады. Көршінің баласы есікті қағып, «бір бауырсақ беріңізші» деді, әжем бес берді.', ans: 'human', why: 'Нақты, жеке тәжірибе, күтпеген күлкілі детальдар — адамға тән.' },
  { text: 'Алгоритм — бұл белгілі бір мақсатқа жету үшін орындалатын нақты қадамдар тізбегі. Алгоритмдер күнделікті өмірде маңызды рөл атқарады және әртүрлі салаларда кеңінен қолданылады.', ans: 'ai', why: 'Тым тегіс, жалпылама, «маңызды рөл атқарады», «кеңінен қолданылады» сияқты штамптар — ЖИ мәтінінің жиі белгісі.' },
  { text: 'Python-да қатені үш сағат іздедім. Сөйтсем, қос нүктені ұмытыппын. Ертең мұғалімге айтсам, күледі-ау.', ans: 'human', why: 'Эмоция, жеке оқиға, сөйлеу тілі.' },
  { text: 'Қорытындылай келе, жасанды интеллект қоғамның барлық салаларына оң әсерін тигізіп, болашақта одан да зор мүмкіндіктер ашатыны сөзсіз.', ans: 'ai', why: '«Қорытындылай келе», «сөзсіз» — нақты деректерсіз жалпы тұжырым.' },
  { text: 'Ауылда интернет тек қырдың басында ұстайды. Үй тапсырмасын жіберу үшін інімді ертіп, қыратқа шығамыз.', ans: 'human', why: 'Нақты орын, нақты жағдай — тек өз көзімен көрген адам жазады.' },
  { text: 'Суреттегі қыздың қолында алты саусақ бар, ал артындағы жазу әріпке ұқсайды, бірақ оқылмайды.', ans: 'ai', why: 'Бұл — ЖИ суретінің сипаттамасы: саусақ саны мен оқылмайтын жазу — жиі кездесетін ақаулар (5.3.4.2).' },
]
const FACTS = [
  { text: '1 байт 8 биттен тұрады.', ans: 'true', why: 'Дұрыс — бұл анықтама.' },
  { text: 'Python тілін 2021 жылы Илон Маск ойлап тапқан.', ans: 'false', why: 'Python-ды Гвидо ван Россум жасаған, алғашқы нұсқасы 1991 жылы шыққан.' },
  { text: 'Біздің мектепте ертеңнен бастап информатика сабағы болмайды.', ans: 'check', why: 'Бұл — жергілікті жаңалық. Ресми дереккөзден (мектеп, мұғалім) тексеру керек.' },
  { text: 'HTTPS сайттары деректерді шифрлап жібереді.', ans: 'true', why: 'Дұрыс: S — secure, TLS шифрлауы.' },
  { text: 'ЖИ әрқашан шындықты айтады, өйткені ол компьютер.', ans: 'false', why: 'ЖИ сенімді үнмен қате айтуы мүмкін (галлюцинация).' },
  { text: 'Атақты әншінің видеосы: ол «ертең бәріне тегін телефон таратамын» дейді.', ans: 'check', why: 'Дипфейк болуы мүмкін — әншінің ресми парақшасынан тексер (8.3.4.2).' },
]
const HONEST = [
  { text: 'Баяндамаға интернеттен сурет алып, астына авторы мен сайтын жаздым.', ans: 'ok', why: 'Дереккөзді көрсету — адалдық (5.4.1.2).' },
  { text: 'ЖИ жазған эссені өз атымнан тапсырдым, ЖИ қолданғанымды айтпадым.', ans: 'no', why: 'Бұл — плагиат. ЖИ-ді ашық және ереже бойынша қолдан.' },
  { text: 'ЖИ-ден жоспар ұсынуды сұрадым, сосын эссені өзім жазып, мұғалімге қай бөлімде ЖИ көмектескенін айттым.', ans: 'ok', why: 'ЖИ — көмекші, автор — сен. Ашықтық сақталды.' },
  { text: 'Ортақ құжатта досымның бөлімін сұрамай өшіріп, өз мәтінімді жаздым.', ans: 'no', why: 'Цифрлық этика: алдымен пікір қалдырып, келісу керек (8.4.1.1).' },
  { text: 'Досымның кодын көшіріп, айнымалылардың атын ауыстырып тапсырдым.', ans: 'no', why: 'Атын өзгерту — бәрібір көшіру. Түсініп, өзің жаз.' },
]

const CSS_AS = `
.as-head h1 { font-family: 'Onest', sans-serif; font-size: clamp(28px, 4vw, 40px); font-weight: 900; color: var(--ink); margin: 4px 0 12px; }
.as-tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 12px; scrollbar-width: none; }
.as-tabs a { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; height: 42px; padding: 0 14px; border-radius: 999px; background: rgba(255,255,255,.8); font-weight: 700; font-size: 14px; color: var(--ink-2); box-shadow: inset 0 0 0 1.5px #DDF0FF; } .as-tabs a.on { background: linear-gradient(180deg, #64C7FF, #3FA8E3); color: #fff; box-shadow: none; } .as-tabs a svg { color: #34C38F; } .as-tabs a.on svg { color: #fff; }
.as-grid { display: grid; grid-template-columns: 1fr 300px; gap: 14px; align-items: start; }
.as-modes { display: flex; gap: 6px; margin-bottom: 10px; } .as-modes button { height: 36px; padding: 0 14px; border-radius: 12px; background: #F2FAFF; font-weight: 700; color: #2F8FD0; } .as-modes button.on { background: #2F9BEA; color: #fff; }
.as-ta { width: 100%; border-radius: 16px; border: 1.5px solid #CDEBFF; padding: 12px; font-size: 16px; background: #fff; resize: vertical; }
.as-ex { font-size: 13px; font-weight: 700; color: #2F8FD0; margin: 6px 0 10px; text-decoration: underline; }
.as-warn { display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: 14px; background: #FFF1F1; color: #B23A3A; font-weight: 700; font-size: 14px; margin-bottom: 10px; } .as-warn svg { flex-shrink: 0; }
.as-reply { margin-top: 12px; padding: 12px; border-radius: 14px; background: #F2FAFF; white-space: pre-line; font-size: 15px; }
.as-check p { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 14px; color: #A0AEB8; font-weight: 600; } .as-check p.ok { color: #168A5C; }
.as-meter { height: 10px; border-radius: 99px; background: #EAF5FD; margin-top: 10px; overflow: hidden; } .as-meter i { display: block; height: 100%; background: linear-gradient(90deg, #64C7FF, #34C38F); transition: width .4s; }
.as-kid .as-lead { font-size: 17px; font-weight: 600; margin-bottom: 10px; }
.as-krow { margin-bottom: 12px; } .as-krow b { display: block; font-size: 17px; margin-bottom: 6px; } .as-krow div { display: flex; flex-wrap: wrap; gap: 8px; }
.as-krow button { padding: 12px 16px; border-radius: 16px; background: #fff; font-weight: 800; font-size: 17px; box-shadow: inset 0 0 0 2px #DDF0FF; } .as-krow button.on { background: #E0F4FF; box-shadow: inset 0 0 0 2.5px #3FA8E3; }
.as-out { padding: 14px; border-radius: 16px; background: #F2FAFF; font-size: 17px; margin: 6px 0 10px; } .as-stars { font-size: 30px; color: #D6E6F0; } .as-stars .on { color: #F5B53F; }
.as-ok { font-weight: 700; color: #168A5C; margin-bottom: 10px; }
.as-q blockquote { margin: 12px 0; padding: 16px; border-radius: 18px; background: #F6FBFF; border-left: 5px solid #7FCBFF; font-size: 17px; line-height: 1.5; }
.as-opts { display: flex; flex-wrap: wrap; gap: 8px; } .as-opts button { flex: 1; min-width: 120px; height: 52px; border-radius: 16px; background: #fff; font-weight: 800; font-size: 16px; box-shadow: inset 0 0 0 2px #DDF0FF; } .as-opts button.ok { box-shadow: inset 0 0 0 2.5px #34C38F; background: #EFFFF7; } .as-opts button.bad { box-shadow: inset 0 0 0 2.5px #FF8A8A; background: #FFF4F4; }
.as-end { text-align: center; } .as-end h2 { font-size: 28px; font-weight: 900; }
.as-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; } .as-steps div { display: flex; gap: 10px; padding: 12px; border-radius: 18px; background: rgba(255,255,255,.8); } .as-steps b { width: 30px; height: 30px; flex-shrink: 0; display: grid; place-items: center; border-radius: 10px; background: #2F9BEA; color: #fff; } .as-steps span { display: flex; flex-direction: column; font-size: 13px; color: var(--muted); } .as-steps strong { color: var(--ink); font-size: 14px; }
.as-safe { display: grid; gap: 0; } .as-t { display: flex; align-items: center; gap: 8px; font-size: 17px; margin-bottom: 10px; }
.as-pw { width: 100%; height: 50px; border-radius: 14px; border: 1.5px solid #CDEBFF; padding: 0 14px; font-size: 17px; background: #fff; }
.as-pwbar { height: 10px; border-radius: 99px; background: #EAF5FD; margin-top: 10px; overflow: hidden; } .as-pwbar i { display: block; height: 100%; transition: width .3s; background: #FF7A7A; } .as-pwbar[data-s="2"] i { background: #F5B53F; } .as-pwbar[data-s="3"] i, .as-pwbar[data-s="4"] i { background: #34C38F; }
.as-scen { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0 14px; } .as-scen p { font-size: 15.5px; margin-bottom: 10px; } .as-e { font-size: 24px; margin-right: 8px; }
.as-ans { padding: 10px 12px; border-radius: 14px; background: #F2FAFF; font-size: 14.5px; } .as-ans b { color: #1E78B5; }
.as-help { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; font-weight: 800; color: #E2557A; }
.as-fear p { font-size: 15.5px; line-height: 1.55; }
@media (max-width: 900px) { .as-grid { grid-template-columns: 1fr; } .as-steps { grid-template-columns: repeat(2, 1fr); } .as-scen { grid-template-columns: 1fr; } }
`
if (typeof document !== 'undefined' && !document.getElementById('as-css')) { const st = document.createElement('style'); st.id = 'as-css'; st.textContent = CSS_AS; document.head.appendChild(st) }

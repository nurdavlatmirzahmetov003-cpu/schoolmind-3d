// 1-кезең · Ерте визуалды құрылымдар (Stage 01 visual definitions)
// Оң жақ оқушы көмекшісі, мұғалім рубрика торы, 4 рөлдің баға журналы,
// белсенділік хронологиясы, хабарлама қоңырауы, сертификат және Android APK жүктеу карточкасы.
// Нақты сервер деректері 7–9, 14–15 кезеңдерде қосылады; оған дейін демо/күту күйлері айқын белгіленеді.
import { useState } from 'react'
import {
  Sparkles, Heart, Zap, Users, CheckCircle2, Clock, Award,
  Smartphone, Download, ShieldCheck, Bell, BookOpen, Lock, ChevronRight, Activity,
} from 'lucide-react'
import { ROLE_KK } from '../lib/kazakh'

// 1) Оқушы сабақ экранының оң жақ көмекшісі + питомец (көрініс үлгісі)
export function StudentCompanionPreview({ compact = false, petName = 'Айла' }) {
  const [tab, setTab] = useState('bilgir')
  const tabs = [
    { id: 'bilgir', label: 'Білгір', icon: Sparkles, tip: 'Тапсырманы қадамдап шешейік: алдымен цикл шартын тексер.', act: 'Бағыт беру' },
    { id: 'sergek', label: 'Сергек', icon: Zap, tip: 'Көзің шаршаса — 2 минуттық жеңіл сергіту жасап алайық.', act: '2 мин сергіту' },
    { id: 'sezim', label: 'Сезім', icon: Heart, tip: 'Қиындық болса уайымдама, көршіңмен 1 минут ой бөлісіп көр.', act: 'Жұптық жаттығу' },
  ]
  const cur = tabs.find(t => t.id === tab) || tabs[0]
  return (
    <section className="sp-card" aria-label="Оң жақ оқушы көмекшісі үлгісі">
      <div className="sp-head">
        <div>
          <span className="sp-eyebrow">Сабақ серігі · Демо үлгі</span>
          <h3 className="sp-title">Ayala көмекшісі және {petName}</h3>
        </div>
        <span className="sp-pill sp-pill--info">Оң жақ панель</span>
      </div>
      <div className="sp-tabs" role="tablist" aria-label="Көмекші таңдау">
        {tabs.map(t => {
          const Icon = t.icon
          const on = t.id === tab
          return (
            <button key={t.id} type="button" role="tab" aria-selected={on} className={`sp-tab ${on ? 'is-on' : ''}`} onClick={() => setTab(t.id)}>
              <Icon size={15} /><span>{t.label}</span>
            </button>
          )
        })}
      </div>
      <div className="sp-companion-body">
        <div className="sp-pet-chip" aria-label="Питомец күйі">
          <span className="sp-pet-ava" aria-hidden="true">🤖</span>
          <div>
            <b>{petName} · жаныңда</b>
            <small>Қуаты 92% · сабаққа дайын</small>
          </div>
        </div>
        <p className="sp-quote">«{cur.tip}»</p>
        {!compact && (
          <div className="sp-quick-row">
            <span className="sp-chip-btn"><Sparkles size={14} />Бағыт беру</span>
            <span className="sp-chip-btn"><Zap size={14} />2 мин сергіту</span>
            <span className="sp-chip-btn"><Users size={14} />Жұптық жаттығу</span>
          </div>
        )}
      </div>
    </section>
  )
}

// 2) Мұғалімнің критерий мен дескриптор рубрика торы
const SAMPLE_RUBRIC = [
  { crit: 'Алгоритм логикасы', desc: 'for циклінің диапазонын дұрыс құрады', max: 4, score: 4 },
  { crit: 'Кодты іске қосу', desc: 'Python терминалында қатесіз нәтиже алады', max: 3, score: 3 },
  { crit: 'Рефлексия және қорытынды', desc: 'Өз шешімін қысқаша түсіндіреді', max: 3, score: 2 },
]
export function TeacherRubricGridPreview({ demo = true }) {
  const total = SAMPLE_RUBRIC.reduce((a, r) => a + r.score, 0)
  const max = SAMPLE_RUBRIC.reduce((a, r) => a + r.max, 0)
  return (
    <section className="sp-card" aria-label="Критерий мен дескриптор рубрика торы">
      <div className="sp-head">
        <div>
          <span className="sp-eyebrow">Қалыптастырушы бағалау {demo ? '· Демо үлгі' : ''}</span>
          <h3 className="sp-title">Критерий және дескриптор торы</h3>
        </div>
        <span className="sp-pill sp-pill--ok">{total} / {max} балл</span>
      </div>
      <div className="sp-table-wrap">
        <table className="sp-table">
          <thead>
            <tr>
              <th>Бағалау критерийі</th>
              <th>Дескриптор</th>
              <th className="num">Балл</th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_RUBRIC.map(r => (
              <tr key={r.crit}>
                <td><b>{r.crit}</b></td>
                <td>{r.desc}</td>
                <td className="num"><span className="sp-score">{r.score} / {r.max}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sp-foot-note">Жарияланған баға оқушы, ата-ана және әкімші журналына рұқсат деңгейіне сай түседі.</p>
    </section>
  )
}

// 3) Төрт рөлдің баға журналы (Оқушы / Мұғалім / Ата-ана / Әкімші)
const JOURNAL_SCOPES = {
  student: {
    scope: 'Тек өз бағаларың мен мұғалім пікірі',
    empty: 'Мұғалім жариялаған бағалар осы жерде көрінеді.',
    rows: [
      { who: '8-сынып · for циклі', meta: 'ОМ 8.3.3.2 · 25 мин Ayala', score: '9/10', status: 'Жарияланды' },
      { who: '8-сынып · Логикалық өрнектер', meta: 'ОМ 8.3.3.1 · Қалыптастырушы', score: '8/10', status: 'Пікір бар' },
    ],
  },
  teacher: {
    scope: 'Сынып журналы · жариялау және дескриптор түзету',
    empty: 'Тікелей сабақ аяқталғанда бағалар журналға түседі.',
    rows: [
      { who: 'Айару С. · 8А', meta: 'for циклі · 3/3 дескриптор', score: '9/10', status: 'Жарияланды' },
      { who: 'Әлихан М. · 8А', meta: 'for циклі · тексеруді күтуде', score: '—', status: 'Күтуде' },
    ],
  },
  parent: {
    scope: 'Тек өз балаңыздың жарияланған бағасы мен үй тапсырмасы',
    empty: 'Жарияланған жаңа бағалар мен мұғалім пікірі осында көрсетіледі.',
    rows: [
      { who: 'Информатика · Python циклдары', meta: 'Мұғалім пікірі: «Логикасы өте жақсы»', score: '9/10', status: 'Жарияланды' },
      { who: 'Үй тапсырмасы · Оқулық §4.2', meta: 'Мерзімі: келесі сабаққа дейін', score: 'Күтуде', status: 'Орындау керек' },
    ],
  },
  admin: {
    scope: 'Мектеп бойынша жиынтық аудит · жеке хаттар жабық',
    empty: 'Сыныптар бойынша бағалау аудиті осында жинақталады.',
    rows: [
      { who: '8А · Информатика (24 оқушы)', meta: 'Орташа меңгеру · 92% қатысу', score: '8.6/10', status: 'Тексерілді' },
      { who: '10Б · Сұрыптау алгоритмдері', meta: 'Орташа меңгеру · 88% қатысу', score: '8.3/10', status: 'Тексерілді' },
    ],
  },
}
export function GradeJournalPreview({ role = 'student', showSwitcher = false, emptyMode = false }) {
  const [r, setR] = useState(role)
  const activeRole = showSwitcher ? r : role
  const data = JOURNAL_SCOPES[activeRole] || JOURNAL_SCOPES.student
  return (
    <section className="sp-card" aria-label="Баға журналы көрінісі">
      <div className="sp-head">
        <div>
          <span className="sp-eyebrow">Баға журналы · {ROLE_KK[activeRole]} · Демо үлгі</span>
          <h3 className="sp-title">{ROLE_KK[activeRole]} журналы</h3>
        </div>
        <span className="sp-pill sp-pill--neutral"><Lock size={12} />Рөл шегі</span>
      </div>
      {showSwitcher && (
        <div className="sp-tabs" role="tablist" aria-label="Журнал рөлі">
          {['student', 'teacher', 'parent', 'admin'].map(k => (
            <button key={k} type="button" role="tab" aria-selected={r === k} className={`sp-tab ${r === k ? 'is-on' : ''}`} onClick={() => setR(k)}>
              {ROLE_KK[k]}
            </button>
          ))}
        </div>
      )}
      <p className="sp-scope">{data.scope}</p>
      {emptyMode ? (
        <div className="sp-empty">
          <BookOpen size={22} />
          <b>Әзірге жарияланған баға жоқ</b>
          <p>{data.empty}</p>
        </div>
      ) : (
        <div className="sp-list">
          {data.rows.map((row, idx) => (
            <div key={idx} className="sp-row">
              <div className="sp-row-main">
                <b>{row.who}</b>
                <small>{row.meta}</small>
              </div>
              <div className="sp-row-right">
                <span className="sp-score">{row.score}</span>
                <span className="sp-status">{row.status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

// 4) Рөлге сай белсенділік хронологиясы
const TIMELINES = {
  student: [
    { t: 'Бүгін, 10:15', title: '8-сынып · for циклі сабағы басталды', desc: 'Python терминалында 2 есеп сәтті тексерілді', tone: 'ok' },
    { t: 'Кеше, 16:40', title: 'Көңіл күй белгіленді · Тыныш', desc: 'Сергек 2 минуттық көз жаттығуын ұсынды', tone: 'info' },
  ],
  teacher: [
    { t: 'Бүгін, 09:50', title: '8А сыныбына QR сабақ ашылды', desc: '18 оқушы қосылды · 25 минуттық кезең жүріп жатыр', tone: 'ok' },
    { t: 'Кеше, 14:20', title: 'Рефлексия жиынтығы жаңарды', desc: 'Анонимді бағдаршам: 82% жасыл, 14% сары', tone: 'info' },
  ],
  parent: [
    { t: 'Бүгін, 11:05', title: 'Жаңа баға жарияланды · 9/10', desc: 'Мұғалім пікірі және үй тапсырмасы қосылды', tone: 'ok' },
    { t: 'Осы апта', title: 'Апталық көңіл күй жиынтығы дайын', desc: 'Күнделік мәтіні жабық, тек жалпы динамика көрінеді', tone: 'info' },
  ],
  admin: [
    { t: 'Бүгін, 08:30', title: 'Жүйе аудиті · барлығы қалыпты', desc: '128 аккаунт · қауіпсіздік сүзгісі белсенді', tone: 'ok' },
    { t: 'Кеше, 18:10', title: 'Мұғалімдер есебі синхрондалды', desc: '6 негізгі ҚМЖ бағыты қолжетімді', tone: 'info' },
  ],
}
export function ActivityTimelinePreview({ role = 'student' }) {
  const items = TIMELINES[role] || TIMELINES.student
  return (
    <section className="sp-card" aria-label="Белсенділік хронологиясы">
      <div className="sp-head">
        <div>
          <span className="sp-eyebrow">Хронология · {ROLE_KK[role]} · Демо үлгі</span>
          <h3 className="sp-title">Соңғы белсенділік</h3>
        </div>
        <Activity size={18} className="sp-ic-muted" />
      </div>
      <ol className="sp-timeline">
        {items.map((it, i) => (
          <li key={i} className={`sp-tl-item t-${it.tone}`}>
            <span className="sp-tl-dot" aria-hidden="true" />
            <div className="sp-tl-body">
              <time><Clock size={12} />{it.t}</time>
              <b>{it.title}</b>
              <p>{it.desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

// 5) Сертификат табыстау карточкасы
export function CertificateCeremonyCard({ studentName = 'Айару', topic = 'Python: for циклі (8-сынып)', date = '2026 ж.' }) {
  return (
    <section className="sp-cert" aria-label="Сертификат үлгісі">
      <div className="sp-cert-top">
        <span className="sp-cert-seal" aria-hidden="true"><Award size={26} /></span>
        <div>
          <span className="sp-eyebrow">Ayala AI · Жетістік сертификаты</span>
          <h3>{studentName}</h3>
        </div>
        <span className="sp-pill sp-pill--ok">Демо үлгі</span>
      </div>
      <p className="sp-cert-desc">«<b>{topic}</b>» бағытын сәтті аяқтап, барлық оқу мақсаттарын меңгергені үшін беріледі.</p>
      <div className="sp-cert-foot">
        <span><CheckCircle2 size={15} />Критерийлер орындалды</span>
        <time>{date}</time>
      </div>
    </section>
  )
}

// 6) Android APK жүктеу карточкасы (жария бет және баптау үшін)
export function AndroidDownloadCard({ apkAvailable = true, version = '1.1.0', compact = false }) {
  return (
    <section className={`sp-apk ${compact ? 'is-compact' : ''}`} aria-label="Android қосымшасын жүктеу">
      <div className="sp-apk-ic" aria-hidden="true"><Smartphone size={26} /></div>
      <div className="sp-apk-body">
        <div className="sp-apk-row">
          <b>Ayala AI · Android қосымшасы</b>
          <span className="sp-pill sp-pill--info">v{version} · Android 10+</span>
        </div>
        <p>Сабақтар, Python терминалы және ЖИ көмекшілер телефонда бір басумен ашылады.</p>
        <div className="sp-apk-meta">
          <span><ShieldCheck size={14} />Ресми орнату жинағы</span>
          <span>Қол қойылған ресми нұсқа · Android 10+</span>
        </div>
      </div>
      <div className="sp-apk-act">
        {apkAvailable ? (
          <a href="/ayala-ai.apk" download="Ayala-AI.apk" className="btn btn-primary btn-sm">
            <Download size={16} />APK жүктеу
          </a>
        ) : (
          <span className="sp-pill sp-pill--warn">Сынақ жинағы дайындалуда</span>
        )}
      </div>
    </section>
  )
}

// 7) Хабарлама қоңырауы панелінің іші (App Header + UIKit-те ортақ)
export function NotificationBellList({ notes = [], onPick }) {
  if (!notes.length) {
    return (
      <div className="sp-bell-empty">
        <Bell size={22} />
        <b>Жаңа хабарлама жоқ</b>
        <p>Баға жарияланғанда немесе мұғалім сабақ ашқанда осында шығады.</p>
      </div>
    )
  }
  return (
    <div className="sp-bell-list">
      {notes.map((n, i) => (
        <a key={i} href={n.href} onClick={onPick} className="sp-bell-item">
          <span className="sp-bell-ic" aria-hidden="true">{n.icon}</span>
          <span className="sp-bell-tx">
            <b>{n.t}</b>
            {n.sub && <small>{n.sub}</small>}
          </span>
          <ChevronRight size={16} className="sp-ic-muted" />
        </a>
      ))}
    </div>
  )
}

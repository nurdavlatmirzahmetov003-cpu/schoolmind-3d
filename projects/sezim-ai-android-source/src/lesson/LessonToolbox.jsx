// 04-кезең: Сабақ ішіндегі бірыңғай құралдар панельдері:
// 1) Ресурстар (оқу мәтіні, сөздік, көшіру/жүктеу, D1 іздеу терезесі, D2 мессенджер+реті, D3 дереккөз үзіндісі, D5 кесте)
// 2) Жұппен жұмыс (рөлдер, шақыру қабылдау/бас тарту, жеке балама, ортақ vs жеке дәлел)
// 3) Үй тапсырмасы (ішкі орындау, критерий чек-листі, тапсыру күйі)
// 4) Сабақты бағалау + Рефлексия (квиз/практика/үй жұмысы, 1–5 жұлдыз, Бағдаршам, көңіл күй динамикасы, мұғалім пікірі)
import { useState } from 'react'
import {
  Copy, Download, Check, BookOpen, Users, ClipboardCheck, Award, Star, Search,
  MessageSquare, FileCheck2, Send, Sparkles, UserCheck, UserX, ExternalLink,
} from 'lucide-react'
import { LESSON_RESOURCES, triggerDownload } from './lessonResources'
import { generateSortSteps } from './classPlans'
import { uiSound, chime } from '../lib/fx'

// =========================================================================
// 1. Сабақ ресурстары + Пәндік шағын құралдар (D1–D6 сыртқы сайтсыз!)
// =========================================================================
export function ResourcesPanel({ plan, tbUrl, tbPage }) {
  const res = LESSON_RESOURCES[plan.lessonId]
  const [copiedId, setCopiedId] = useState('')
  const [downloadedId, setDownloadedId] = useState('')

  // D1 ойдан шығарылған қауіпсіз іздеу терезесі (ешқайда сыртқа шықпайды!)
  const [searchQ, setSearchQ] = useState('Қазақстан жануарлары')
  const [searchPick, setSearchPick] = useState(null)

  // D2 жауап ретін құру жаттығуы
  const [d2Seq, setD2Seq] = useState([])
  const d2Targets = [
    { id: 'support', label: '1. Досыңа жеке қолдау жазу' },
    { id: 'save', label: '2. Дәлелді (скриншот) қауіпсіз сақтау' },
    { id: 'adult', label: '3. Сенімді ересекке жеке көрсету' },
  ]
  const d2Ok = d2Seq.join(',') === 'support,save,adult'

  const copyText = async (id, txt) => {
    uiSound('tap')
    try { await navigator.clipboard?.writeText(txt) } catch { /* fallback */ }
    setCopiedId(id)
    setTimeout(() => setCopiedId(''), 1600)
  }

  const downloadFile = (d) => {
    uiSound('tap')
    triggerDownload(d.filename, d.content, d.mime)
    setDownloadedId(d.id)
    setTimeout(() => setDownloadedId(''), 2000)
  }

  // D5 [5, 1, 4, 2, 8] қайталанатын салыстыру кестесі
  const d5Rows = plan.lessonId === 'g10-sort-algos'
    ? [
        ['Көпіршікті (Bubble)', generateSortSteps('bubble', [5, 1, 4, 2, 8]).at(-1)],
        ['Таңдау (Selection)', generateSortSteps('selection', [5, 1, 4, 2, 8]).at(-1)],
        ['Кірістіру (Insertion)', generateSortSteps('insertion', [5, 1, 4, 2, 8]).at(-1)],
      ]
    : null

  return (
    <div className="tbx">
      <style>{CSS}</style>
      <div className="tbx-card">
        <div className="tbx-h">
          <BookOpen size={17} />
          <div><b>{res?.readingTitle || plan.topic}</b><small>{res?.readingSource} · Офлайн қолжетімді</small></div>
        </div>
        <ul className="tbx-ul">{(res?.readingBody || []).map((line, i) => <li key={i}>{line}</li>)}</ul>
      </div>

      {/* D1: Ойдан шығарылған қауіпсіз браузер іздеу терезесі */}
      {plan.lessonId === 'g2-internet' && (
        <div className="tbx-card">
          <div className="tbx-h"><Search size={17} /><b>Аяла Іздеу · Қауіпсіз іздеу симуляторы (ішкі)</b></div>
          <div className="tbx-search-bar">
            <input value={searchQ} onChange={e => setSearchQ(e.target.value)} aria-label="Іздеу жолы" />
            <span>🔒 ayala.local</span>
          </div>
          <div className="tbx-sres">
            <button type="button" className={`tbx-sitem ${searchPick === 'safe' ? 'ok' : ''}`}
              onClick={() => { uiSound('tap'); chime('ok'); setSearchPick('safe') }}>
              <b>📘 Балалар энциклопедиясы: «{searchQ || 'Қазақстан жануарлары'}»</b>
              <small>Сенімді оқу беті · ешқандай жеке дерек сұрамайды</small>
            </button>
            <button type="button" className={`tbx-sitem ${searchPick === 'bad' ? 'bad' : ''}`}
              onClick={() => { uiSound('tap'); setSearchPick('bad') }}>
              <b>🎁 «ҰТЫС! Атың мен мекенжайыңды жаз да сыйлық ал!»</b>
              <small>Күдікті сілтеме (бұғатталған оқу мысалы)</small>
            </button>
          </div>
          {searchPick && (
            <div role="status" className={`tbx-fb ${searchPick === 'safe' ? 'ok' : 'warn'}`}>
              {searchPick === 'safe'
                ? '✅ Дұрыс таңдау! Сенімді оқу сайты жеке дерегіңді сұрамайды.'
                : '💡 Тоқта! Бұл — күдікті сілтеме. Оны ашпай, сенімді ересекке көрсет. Қайта таңдап көр!'}
            </div>
          )}
        </div>
      )}

      {/* D2: Ойдан шығарылған сынып мессенджері және 3 қадам реті */}
      {plan.lessonId === 'g3-netiquette' && (
        <div className="tbx-card">
          <div className="tbx-h"><MessageSquare size={17} /><b>Сынып мессенджері · Қауіпсіз әрекет ретін құр</b></div>
          <div className="tbx-chat-sim">
            <p><b>Бейтаныс чатта:</b> «Айбектің суреті күлкілі екен, бәріңе жіберейік!»</p>
          </div>
          <p className="tbx-sub">Дұрыс ретпен 3 батырманы кезекпен бас ({d2Seq.length}/3):</p>
          <div className="tbx-inline">
            {d2Targets.map(t => {
              const idx = d2Seq.indexOf(t.id)
              return (
                <button key={t.id} type="button" className={`tbx-btn ${idx >= 0 ? 'on' : ''}`}
                  onClick={() => { uiSound('tap'); setD2Seq(prev => prev.includes(t.id) ? prev.filter(x => x !== t.id) : [...prev, t.id]) }}>
                  {idx >= 0 ? `#${idx + 1} ` : ''}{t.label}
                </button>
              )
            })}
            <button type="button" className="tbx-btn" onClick={() => setD2Seq([])}>Қайта</button>
          </div>
          {d2Seq.length === 3 && (
            <div role="status" className={`tbx-fb ${d2Ok ? 'ok' : 'warn'}`}>
              {d2Ok ? '✅ Дұрыс рет! Жеке қолдау → Дәлелді сақтау → Ересекке көрсету.' : '💡 Ретін тексер: алдымен досыңа қолдау, сосын дәлелді сақтау, кейін ересекке көрсету.'}
            </div>
          )}
        </div>
      )}

      {/* D3: Ішкі ойдан шығарылған дереккөз үзіндісі */}
      {plan.lessonId === 'g6-ai-ethics' && (
        <div className="tbx-card">
          <div className="tbx-h"><FileCheck2 size={17} /><b>Ішкі дереккөз үзіндісі · Факт салыстыру</b></div>
          <div className="tbx-compare">
            <div className="tbx-cmp bad">
              <b>🤖 ЖИ сенімді жауабы (ойдан шығарылған):</b>
              <p>«Python тілін 2019 жылы Астана қаласында робот ойлап тапқан.»</p>
            </div>
            <div className="tbx-cmp ok">
              <b>📗 Аяла тексерілген анықтама үзіндісі:</b>
              <p>«Python тілін Гвидо ван Россум жасаған, алғашқы нұсқасы 1991 жылы жарық көрді.»</p>
            </div>
          </div>
        </div>
      )}

      {/* D5: [5, 1, 4, 2, 8] қайталанатын салыстыру кестесі */}
      {d5Rows && (
        <div className="tbx-card">
          <div className="tbx-h"><BookOpen size={17} /><b>[5, 1, 4, 2, 8] қайталанатын салыстыру кестесі</b></div>
          <table className="tbx-tbl">
            <thead><tr><th>Алгоритм</th><th>Салыстыру</th><th>Swap</th><th>Shift/Write</th></tr></thead>
            <tbody>
              {d5Rows.map(([name, last]) => (
                <tr key={name}><td><b>{name}</b></td><td>{last.comparisons}</td><td>{last.swaps}</td><td>{last.shifts}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Сөздік */}
      {res?.glossary?.length > 0 && (
        <div className="tbx-card">
          <b>Терминдер сөздігі</b>
          <dl className="tbx-dl">
            {res.glossary.map(([term, def]) => (
              <div key={term}><dt>{term}</dt><dd>{def}</dd></div>
            ))}
          </dl>
        </div>
      )}

      {/* Жүктелетін / көшірілетін файлдар */}
      {res?.downloads?.length > 0 && (
        <div className="tbx-card">
          <b>Жүктеу және көшіру материалдары (офлайн дайын)</b>
          {res.downloads.map(d => (
            <div key={d.id} className="tbx-dl-row">
              <div>
                <b>{d.title}</b>
                <small>{d.purpose} · <code>{d.filename}</code></small>
              </div>
              <div className="tbx-inline">
                <button type="button" className="tbx-btn" onClick={() => copyText(d.id, d.content)}>
                  {copiedId === d.id ? <><Check size={14} />Көшірілді</> : <><Copy size={14} />Көшіру</>}
                </button>
                <button type="button" className="tbx-btn pri" onClick={() => downloadFile(d)}>
                  {downloadedId === d.id ? <><Check size={14} />Жүктелді</> : <><Download size={14} />Жүктеу</>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Библиографиялық оқулық сілтемесі (міндетті емес сыртқы сілтеме) */}
      {tbUrl && (
        <div className="tbx-bib">
          <span>📗 Мұғалім/оқулық библиографиясы: <b>{plan.textbook.publisher} · {plan.textbook.ref}</b></span>
          <a href={tbUrl} target="_blank" rel="noreferrer">PDF ашу{tbPage ? ` (${tbPage}-бет)` : ''} <ExternalLink size={13} /></a>
        </div>
      )}
    </div>
  )
}

// =========================================================================
// 2. Жұппен жұмыс (сабаққа байланған рөлдер, шақыру, ортақ vs жеке дәлел)
// =========================================================================
export function PairWorkPanel({ plan, draft, onPatch }) {
  const roles = plan.practiceConfig?.pairRoles || ['Зерттеуші', 'Тексеруші']
  const pair = draft.pair || { partnerName: 'Әлихан (демо-сыныптас)', status: 'idle', sharedEvidence: '', personalNote: '' }
  const setPair = (patch) => onPatch(prev => ({ ...prev, pair: { ...(prev.pair || pair), ...patch } }))

  return (
    <div className="tbx">
      <style>{CSS}</style>
      <div className="tbx-card">
        <div className="tbx-h"><Users size={18} /><div><b>Жұптық жұмыс режимі</b><small>Ортақ дәлел мен жеке түсіндірме бөлек сақталады</small></div></div>

        <label className="tbx-field">
          <span>Жұптасыңның аты (немесе сынып коды):</span>
          <input value={pair.partnerName || ''} maxLength={60}
            onChange={e => setPair({ partnerName: e.target.value })}
            placeholder="Мысалы: Әлихан" />
        </label>

        <div className="tbx-inline">
          <button type="button" className={`tbx-btn ${pair.status === 'accepted' ? 'ok' : 'pri'}`}
            onClick={() => { uiSound('tap'); chime('ok'); setPair({ status: 'accepted' }) }}>
            <UserCheck size={15} />Шақыруды қабылдау
          </button>
          <button type="button" className={`tbx-btn ${pair.status === 'declined' ? 'warn' : ''}`}
            onClick={() => { uiSound('tap'); setPair({ status: 'declined' }) }}>
            <UserX size={15} />Бас тарту → Жеке орындау
          </button>
        </div>

        <div role="status" className={`tbx-fb ${pair.status === 'accepted' ? 'ok' : 'warn'}`}>
          {pair.status === 'accepted'
            ? `✅ Жұп қосылды: ${pair.partnerName || 'Сыныптас'} · Сенің рөлің: ${draft.pairRole || roles[0]}`
            : pair.status === 'declined'
              ? '👤 Жеке орындау баламасы белсенді: барлық тапсырманы жеке толық тапсыра аласың.'
              : '⏳ Жұптасыңды шақыр немесе жеке орындау режимін таңда.'}
        </div>

        <div className="tbx-inline">
          {roles.map(r => (
            <button key={r} type="button" className={`tbx-btn ${draft.pairRole === r ? 'on' : ''}`}
              onClick={() => { uiSound('tap'); onPatch({ pairRole: r }) }}>
              Рөл: {r}
            </button>
          ))}
        </div>

        <label className="tbx-field">
          <span>🤝 Жұптық ортақ дәлел:</span>
          <textarea rows={2} value={pair.sharedEvidence || ''} maxLength={320}
            placeholder="Жұппен бірге тапқан ортақ шешім немесе нәтиже…"
            onChange={e => setPair({ sharedEvidence: e.target.value })} />
        </label>

        <label className="tbx-field">
          <span>✍️ Сенің жеке түсіндірмең (жеке сақталады):</span>
          <textarea rows={2} value={pair.personalNote || draft.practiceNote || ''} maxLength={320}
            placeholder="Өз сөзіңмен түсіндір: сен қай қадамды орындадың және неге бұл шешім дұрыс?"
            onChange={e => {
              const txt = e.target.value
              setPair({ personalNote: txt })
              onPatch(prev => ({
                ...prev,
                practiceNote: txt,
                waitingReview: txt.trim().length >= 12 || prev.waitingReview,
                rubricScores: txt.trim().length >= 12 ? { ...prev.rubricScores, r3: 1 } : prev.rubricScores,
              }))
            }} />
        </label>
      </div>
    </div>
  )
}

// =========================================================================
// 3. Үй тапсырмасы (қосымша ішінде орындау, критерий чек-листі, тапсыру)
// =========================================================================
export function HomeworkPanel({ plan, draft, onPatch, showTeacher }) {
  const hw = draft.homeworkWork || { text: '', checks: {}, submitted: false, teacherNote: '', status: 'draft' }
  const setHw = (patch) => onPatch(prev => ({ ...prev, homeworkWork: { ...(prev.homeworkWork || hw), ...patch } }))
  const checkedN = plan.homework.criteria.filter((_, i) => hw.checks?.[i]).length

  const submitHomework = () => {
    uiSound('tap')
    chime('ok')
    setHw({ submitted: true, status: 'submitted', submittedAt: Date.now() })
  }

  return (
    <div className="tbx">
      <style>{CSS}</style>
      <div className="tbx-card">
        <div className="tbx-h">
          <ClipboardCheck size={18} />
          <div>
            <b>Үй тапсырмасы · {plan.code} ({plan.grade}-сынып)</b>
            <small>{hw.status === 'approved' ? '✅ Мұғалім бекітті' : hw.submitted ? '⏳ Тапсырылды · тексеруді күтуде' : '📝 Жергілікті жоба сақталды'}</small>
          </div>
        </div>
        <p className="tbx-hw-task">{plan.homework.task}</p>

        <div className="tbx-checks">
          <b>Табыс критерийлері ({checkedN}/{plan.homework.criteria.length}):</b>
          {plan.homework.criteria.map((c, i) => (
            <label key={i} className={`tbx-chk ${hw.checks?.[i] ? 'on' : ''}`}>
              <input type="checkbox" checked={!!hw.checks?.[i]}
                onChange={() => { uiSound('tap'); setHw({ checks: { ...(hw.checks || {}), [i]: !hw.checks?.[i] } }) }} />
              <span>{c}</span>
            </label>
          ))}
        </div>

        <label className="tbx-field">
          <span>Үй тапсырмасының жауабы / коды / сипаттамасы:</span>
          <textarea rows={4} value={hw.text || ''} maxLength={1500}
            placeholder="Жауабыңды, 5/7 ережеңді немесе Python кодыңды осында жаз…"
            onChange={e => setHw({ text: e.target.value, submitted: false, status: 'draft' })} />
        </label>

        <div className="tbx-inline">
          {draft.pyCode && (
            <button type="button" className="tbx-btn"
              onClick={() => { uiSound('tap'); setHw({ text: (hw.text ? hw.text + '\n\n' : '') + draft.pyCode }) }}>
              🐍 Python кодын қосу
            </button>
          )}
          <button type="button" className="tbx-btn pri" disabled={!hw.text?.trim() && checkedN === 0} onClick={submitHomework}>
            <Send size={15} />{hw.submitted ? 'Тапсырылды ✓ (қайта жаңарту)' : 'Үй тапсырмасын тапсыру'}
          </button>
        </div>

        {showTeacher && (
          <div className="tbx-tbox">
            <b>👩‍🏫 Мұғалім тексерісі (үй тапсырмасы):</b>
            <input value={hw.teacherNote || ''} maxLength={240}
              placeholder="Оқушыға қысқа кері байланыс жазыңыз…"
              onChange={e => setHw({ teacherNote: e.target.value })} />
            <button type="button" className="tbx-btn ok" onClick={() => { uiSound('tap'); setHw({ status: 'approved', submitted: true }) }}>
              ✅ Үй тапсырмасын қабылдау
            </button>
          </div>
        )}
        {hw.teacherNote && !showTeacher && (
          <div className="tbx-fb ok">👩‍🏫 <b>Мұғалім пікірі:</b> {hw.teacherNote}</div>
        )}
      </div>
    </div>
  )
}

// =========================================================================
// 4. Сабақты бағалау + Кеңейтілген Рефлексия
// =========================================================================
const HELPFUL_PARTS = ['Бейнесабақ', 'Практика', 'Python / Калькулятор', 'Квиз-арена', 'Білгір көмегі', 'Жұптық жұмыс']
const MOOD_NAME = { great: '🤩 Керемет', ok: '🙂 Жақсы', tired: '😴 Шаршадым', worried: '😟 Уайым' }
const TRAFFIC = [
  { id: 'green', e: '🟢', t: 'Жасыл · Түсіндім' },
  { id: 'yellow', e: '🟡', t: 'Сары · Сұрағым бар' },
  { id: 'red', e: '🔴', t: 'Қызыл · Көмек керек' },
]

export function AssessmentReflectionPanel({ plan, draft, score, onPatch, showTeacher }) {
  const stars = draft.lessonStars || 0
  const helpful = draft.helpfulPart || ''
  const teacherComment = draft.teacherComment || ''
  const hwDone = !!draft.homeworkWork?.submitted
  const pct = Math.round(((score.quizPoints + score.practicePoints) / Math.max(1, score.combinedMax)) * 100)
  const level = pct >= 85 ? 'Жоғары деңгей 🌟' : pct >= 60 ? 'Жақсы деңгей ✅' : 'Қолдау / қайталау қажет 🌱'

  return (
    <div className="tbx">
      <style>{CSS}</style>
      {/* Сабақты бағалау блогы */}
      <div className="tbx-card">
        <div className="tbx-h">
          <Award size={18} />
          <div><b>Сабақты бағалау (Академиялық нәтиже)</b><small>{level} · {pct}%</small></div>
        </div>
        <div className="tbx-stats">
          <div><small>Квиз (мақсат ≥3)</small><b>{score.quizPoints} / {score.quizMax}</b></div>
          <div><small>Практика рубрикасы</small><b>{score.practicePoints} / {score.practiceMax}</b></div>
          <div><small>Жалпы балл</small><b>{score.combinedReady ? `${score.combinedPoints} / ${score.combinedMax}` : `${score.quizPoints + score.practicePoints} / ${score.combinedMax}*`}</b></div>
        </div>

        <div className="tbx-rub-list">
          {plan.practiceRubric.map(r => {
            const on = !!draft.rubricScores?.[r.id]
            return (
              <div key={r.id} className={`tbx-rub-item ${on ? 'ok' : ''}`}>
                <span><code>{r.objectiveCode}</code> {r.title}</span>
                {showTeacher ? (
                  <button type="button" className={`tbx-btn ${on ? 'ok' : ''}`}
                    onClick={() => onPatch(p => ({ ...p, rubricScores: { ...p.rubricScores, [r.id]: on ? 0 : 1 } }))}>
                    {on ? '1 / 1 ✓' : '0 / 1'}
                  </button>
                ) : <b>{on ? '1 / 1 ✓' : '0 / 1'}</b>}
              </div>
            )
          })}
        </div>

        <p className="tbx-note">
          Үй тапсырмасы: <b>{hwDone ? 'Тапсырылды ✓' : 'Әлі тапсырылмаған'}</b>. Жылдамдық, көңіл күй және Білгірден кеңес сұрау академиялық бағаға әсер етпейді.
        </p>

        {showTeacher && (
          <div className="tbx-tbox">
            <b>👩‍🏫 Мұғалімнің қорытынды пікірі:</b>
            <textarea rows={2} value={teacherComment} maxLength={300}
              placeholder="Мысалы: Практикада дәлелі нақты, квизде 4/4 — жарайсың!"
              onChange={e => onPatch({ teacherComment: e.target.value })} />
          </div>
        )}
        {teacherComment && !showTeacher && (
          <div className="tbx-fb ok">👩‍🏫 <b>Мұғалім кері байланысы:</b> {teacherComment}</div>
        )}
      </div>

      {/* Рефлексия және сабаққа кері байланыс блогы */}
      <div className="tbx-card">
        <div className="tbx-h">
          <Sparkles size={18} />
          <div><b>Рефлексия және сабақты бағалау</b><small>Өзін-өзі бағалау + көңіл күй динамикасы</small></div>
        </div>

        {(draft.moodStart || draft.moodEnd) && (
          <div className="tbx-mood-dyn">
            <span>Басында: <b>{MOOD_NAME[draft.moodStart] || 'Өткізілді'}</b></span>
            <span>→</span>
            <span>Соңында: <b>{MOOD_NAME[draft.moodEnd] || 'Әлі белгіленбеді'}</b></span>
          </div>
        )}

        <div className="tbx-inline">
          {TRAFFIC.map(tr => (
            <button key={tr.id} type="button" className={`tbx-btn ${draft.traffic === tr.id ? 'on' : ''}`}
              onClick={() => { uiSound('tap'); onPatch({ traffic: tr.id }) }}>
              {tr.e} {tr.t}
            </button>
          ))}
        </div>

        <div>
          <span className="tbx-sub">Сабақ саған қаншалықты ұнады? ({stars}/5 жұлдыз)</span>
          <div className="tbx-stars" role="group" aria-label="Сабаққа 1-ден 5-ке дейін жұлдыз қою">
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" className={`tbx-star ${n <= stars ? 'on' : ''}`}
                aria-label={`${n} жұлдыз`} onClick={() => { uiSound('tap'); onPatch({ lessonStars: n }) }}>
                <Star size={20} fill={n <= stars ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="tbx-sub">Ең пайдалы болған бөлім:</span>
          <div className="tbx-inline">
            {HELPFUL_PARTS.map(part => (
              <button key={part} type="button" className={`tbx-btn ${helpful === part ? 'on' : ''}`}
                onClick={() => { uiSound('tap'); onPatch({ helpfulPart: part }) }}>
                {part}
              </button>
            ))}
          </div>
        </div>

        <label className="tbx-field">
          <span>Өз қорытынды ойың:</span>
          <textarea rows={2} value={draft.reflectText || ''} maxLength={300}
            placeholder="Бүгін не үйрендім? Келесі сабақта нені жақсартамын?"
            onChange={e => onPatch({ reflectText: e.target.value })} />
        </label>
      </div>
    </div>
  )
}

const CSS = `
.tbx { display: grid; gap: 10px; }
.tbx-card { padding: 12px 14px; border-radius: 16px; background: #fff; border: 1.5px solid var(--border, #D6E4F0); display: grid; gap: 9px; }
.tbx-h { display: flex; align-items: flex-start; gap: 8px; color: var(--primary, #1B6FB8); }
.tbx-h b { display: block; font-size: 14.5px; color: var(--ink, #12242E); }
.tbx-h small { display: block; font-size: 12px; color: var(--muted, #4A6373); font-weight: 700; }
.tbx-ul { margin: 0; padding-left: 18px; display: grid; gap: 4px; font-size: 13.5px; line-height: 1.45; color: var(--ink-2, #2B4251); }
.tbx-search-bar { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 12px; background: #F4F9FE; border: 1.5px solid #B7CFE2; }
.tbx-search-bar input { flex: 1; min-width: 0; border: 0; background: transparent; font-weight: 700; font-size: 14px; color: var(--ink, #12242E); outline: none; }
.tbx-search-bar span { font-size: 11.5px; font-weight: 800; color: #0F764A; white-space: nowrap; }
.tbx-sres { display: grid; gap: 6px; }
.tbx-sitem { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 12px; background: #F7FBFF; border: 1.5px solid #D6E4F0; text-align: left; cursor: pointer; min-height: 44px; }
.tbx-sitem b { font-size: 13.5px; color: var(--ink, #12242E); }
.tbx-sitem small { font-size: 12px; color: var(--muted, #4A6373); }
.tbx-sitem.ok { background: #E6F7EF; border-color: #0F764A; }
.tbx-sitem.bad { background: #FCECEF; border-color: #C2253E; }
.tbx-chat-sim { padding: 10px 12px; border-radius: 12px; background: #FFF4F5; border-left: 4px solid #C2253E; font-size: 13.5px; }
.tbx-chat-sim p { margin: 0; }
.tbx-sub { display: block; font-size: 12.5px; font-weight: 800; color: var(--ink-2, #2B4251); margin-bottom: 4px; }
.tbx-inline { display: flex; flex-wrap: wrap; gap: 6px; }
.tbx-btn { display: inline-flex; align-items: center; gap: 5px; min-height: 40px; padding: 0 11px; border-radius: 11px; border: 1.5px solid var(--border-strong, #B7CFE2); background: #fff; color: var(--ink, #12242E); font-size: 12.5px; font-weight: 800; cursor: pointer; }
.tbx-btn:disabled { opacity: .45; cursor: not-allowed; }
.tbx-btn.pri, .tbx-btn.on { background: var(--primary, #1B6FB8); border-color: var(--primary, #1B6FB8); color: #fff; }
.tbx-btn.ok { background: #E6F7EF; border-color: #0F764A; color: #0B5937; }
.tbx-btn.warn { background: #FFF4DC; border-color: #C77A00; color: #7A4600; }
.tbx-fb { padding: 9px 12px; border-radius: 12px; font-size: 13px; font-weight: 700; line-height: 1.4; }
.tbx-fb.ok { background: #E6F7EF; border: 1.5px solid #9BD7BD; color: #0B5937; }
.tbx-fb.warn { background: #FFF6E5; border: 1.5px solid #F0CC8C; color: #7A4600; }
.tbx-compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
.tbx-cmp { padding: 10px; border-radius: 12px; font-size: 13px; }
.tbx-cmp p { margin: 4px 0 0; }
.tbx-cmp.bad { background: #FFF4F5; border: 1px solid #F2B5BE; }
.tbx-cmp.ok { background: #F1FBF6; border: 1px solid #9BD7BD; }
.tbx-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.tbx-tbl th, .tbx-tbl td { padding: 6px 8px; border-bottom: 1px solid #D6E4F0; text-align: left; }
.tbx-dl { margin: 0; display: grid; gap: 6px; }
.tbx-dl dt { font-size: 13px; font-weight: 900; color: var(--primary, #1B6FB8); }
.tbx-dl dd { margin: 0; font-size: 13px; color: var(--ink-2, #2B4251); }
.tbx-dl-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 10px; border-radius: 12px; background: #F7FBFF; border: 1px solid #D6E4F0; }
.tbx-dl-row b { display: block; font-size: 13.5px; }
.tbx-dl-row small { display: block; font-size: 12px; color: var(--muted, #4A6373); }
.tbx-bib { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 9px 12px; border-radius: 12px; background: #F3FBF7; border: 1px solid #9BD7BD; font-size: 12.5px; }
.tbx-bib a { display: inline-flex; align-items: center; gap: 4px; font-weight: 800; color: #0F764A; }
.tbx-field { display: grid; gap: 5px; font-size: 13px; font-weight: 800; color: var(--ink, #12242E); }
.tbx-field input, .tbx-field textarea { width: 100%; border-radius: 12px; border: 1.5px solid var(--border-strong, #B7CFE2); padding: 8px 10px; font: 600 13.5px/1.45 inherit; color: var(--ink, #12242E); background: #fff; }
.tbx-hw-task { margin: 0; padding: 10px 12px; border-radius: 12px; background: #F4F9FE; font-size: 14px; font-weight: 700; line-height: 1.45; }
.tbx-checks { display: grid; gap: 6px; font-size: 13px; }
.tbx-chk { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 11px; background: #F7FBFF; border: 1px solid #D6E4F0; cursor: pointer; font-weight: 700; min-height: 40px; }
.tbx-chk.on { background: #F1FBF6; border-color: #9BD7BD; }
.tbx-chk input { width: 17px; height: 17px; margin-top: 2px; accent-color: #0F764A; }
.tbx-tbox { padding: 10px 12px; border-radius: 12px; background: #FFFBF0; border: 1.5px solid #EBC779; display: grid; gap: 6px; font-size: 13px; }
.tbx-tbox input, .tbx-tbox textarea { width: 100%; border-radius: 10px; border: 1px solid #E0B963; padding: 7px 9px; background: #fff; font: 600 13px inherit; }
.tbx-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.tbx-stats > div { padding: 8px; border-radius: 12px; background: #F7FBFF; border: 1px solid #D6E4F0; text-align: center; }
.tbx-stats small { display: block; font-size: 11px; font-weight: 700; color: var(--muted, #4A6373); }
.tbx-stats b { font-size: 17px; font-weight: 900; color: var(--primary, #1B6FB8); }
.tbx-rub-list { display: grid; gap: 6px; }
.tbx-rub-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; border-radius: 10px; background: #F7FBFF; border: 1px solid #D6E4F0; font-size: 12.5px; }
.tbx-rub-item.ok { background: #F1FBF6; border-color: #9BD7BD; }
.tbx-rub-item code { font-family: var(--ff-mono, monospace); font-weight: 800; color: var(--primary, #1B6FB8); }
.tbx-note { margin: 0; font-size: 12px; color: var(--muted, #4A6373); font-weight: 600; }
.tbx-mood-dyn { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 8px 12px; border-radius: 12px; background: #F0F8FF; font-size: 13px; }
.tbx-stars { display: flex; gap: 6px; }
.tbx-star { width: 42px; height: 42px; border-radius: 12px; border: 1.5px solid #D6E4F0; background: #fff; color: #A0B3C2; display: grid; place-items: center; cursor: pointer; }
.tbx-star.on { background: #FFF8E1; border-color: #F5B53F; color: #E09100; }
`

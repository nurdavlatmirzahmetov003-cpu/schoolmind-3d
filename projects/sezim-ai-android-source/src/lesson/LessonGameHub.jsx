// 11-кезең: 12 оқу ойын механикасы, сабақ марапаттары, таңдамалы сынып рейтингі және шартты сертификат рәсімі.
// Барлық міндетті оқу әрекеттері анимация мен рейтинг өшірілсе де толық жұмыс істейді.
import { useCallback, useEffect, useState } from 'react'
import {
  Award, CheckCircle2, Compass, EyeOff, Gamepad2, Lock, Printer, RotateCcw,
  ShieldCheck, Sparkles, Trophy, Undo2, Users,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { liveApi } from '../lib/liveApi'
import { uiSound, chime } from '../lib/fx'
import { TWELVE_MECHANICS, LESSON_GAME_SIGNATURES, APPROVED_ALIASES } from './gameMechanics'
import { fmtSchoolTime } from '../lib/activityApi'

export function openPrintableCertificate(cert) {
  if (!cert) return
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const skillsHtml = (cert.skills || []).map(sk => `<li>✓ ${esc(sk)}</li>`).join('')
  const html = `<!doctype html><html lang="kk"><head><meta charset="utf-8" />
    <title>${esc(cert.typeLabel)} — ${esc(cert.studentName)}</title>
    <style>
      @page { size: A4 landscape; margin: 14mm; }
      body { font-family: "Segoe UI", Arial, sans-serif; color: #0F2940; margin: 0; padding: 24px; background: #F4FAFF; }
      .frame { position: relative; max-width: 980px; margin: 0 auto; background: #fff; border: 6px double #0284C7; border-radius: 24px; padding: 34px 42px; }
      .sample { position: absolute; top: 20px; right: 24px; padding: 6px 14px; border-radius: 999px; background: #FEF3C7; border: 2px solid #F59E0B; color: #92400E; font-weight: 900; font-size: 13px; letter-spacing: .06em; }
      .eyebrow { color: #0284C7; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
      h1 { font-size: 34px; margin: 8px 0 4px; color: #0F2940; }
      .who { font-size: 28px; font-weight: 900; color: #0369A1; margin: 14px 0 10px; }
      .desc { font-size: 16px; line-height: 1.55; color: #243B53; max-width: 780px; }
      .skills { margin: 18px 0; padding: 14px 18px; border-radius: 14px; background: #F0F9FF; border: 1px solid #BAE6FD; }
      .skills ul { margin: 8px 0 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
      .foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 24px; padding-top: 14px; border-top: 1px solid #D8E7F3; font-size: 13px; color: #486581; }
      .id { font-family: Consolas, monospace; font-weight: 800; color: #0F2940; }
      @media print { body { background: #fff; padding: 0; } button { display: none; } }
    </style></head><body>
    <button onclick="window.print()" style="display:block;margin:0 auto 14px;padding:9px 18px;border-radius:10px;border:none;background:#0284C7;color:#fff;font-weight:800;cursor:pointer">🖨️ PDF ретінде сақтау / Басып шығару</button>
    <div class="frame">
      ${cert.isSample ? `<div class="sample">${esc(cert.sampleLabel || 'ҮЛГІ · ДЕМО')}</div>` : ''}
      <div class="eyebrow">Ayala AI · Информатика және цифрлық сауаттылық</div>
      <h1>${esc(cert.typeLabel)}</h1>
      <div class="who">${esc(cert.studentName)}</div>
      <p class="desc">${esc(cert.masteryWording)}</p>
      <div class="skills">
        <b>Расталған 3 негізгі дағды (${esc(cert.lessonCode)} · ОМ ${(cert.objectiveCodes || []).join(', ')}):</b>
        <ul>${skillsHtml}</ul>
      </div>
      <div class="foot">
        <div>Берілген күні: <b>${new Date(cert.issuedAt).toLocaleDateString('kk-KZ')}</b>${cert.verifiedScore ? ` · Жарияланған нәтиже: <b>${esc(cert.verifiedScore)}</b>` : ''}</div>
        <div>Сертификат ID: <span class="id">${esc(cert.id)}</span></div>
      </div>
    </div>
  </body></html>`
  const w = window.open('', '_blank', 'width=1020,height=740')
  if (w) { w.document.write(html); w.document.close() }
}

export default function LessonGameHub({ plan, draft, stageIdx = 0, onJumpStage }) {
  const { s: app, toast } = useApp()
  const sig = LESSON_GAME_SIGNATURES[plan.lessonId] || LESSON_GAME_SIGNATURES['g8-for']
  const [subTab, setSubTab] = useState('mission') // mission | rewards | board | cert
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)

  // 2-механика: Алғашқы болжам белгісі
  const [predText, setPredText] = useState(draft?.problemReason || '')
  const [predClaimed, setPredClaimed] = useState(false)

  // 6 & 8-механика: Бақылау пазлы (undo/retry + қолдаушы қайталап көру)
  const [puzPick, setPuzPick] = useState(null)
  const [puzHistory, setPuzHistory] = useState([])
  const [puzChecked, setPuzChecked] = useState(false)

  // 10-механика: Қосымша сынақ
  const [extAns, setExtAns] = useState('')
  const [extDone, setExtDone] = useState(false)

  // 7-механика: Жұптық миссия / Жеке балама
  const [coopMode, setCoopMode] = useState('pair') // pair | solo
  const [coopDone, setCoopDone] = useState(false)

  // 12-механика: Статикалық / анимациясыз құттықтау баптауы
  const [staticCelebration, setStaticCelebration] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  const [issuedCert, setIssuedCert] = useState(null)
  const [certErr, setCertErr] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await liveApi(`/api/rewards/overview?lessonId=${encodeURIComponent(plan.lessonId)}`, null, { profile: app?.profile })
      setData(r)
      const existing = (r.certificates || []).find(c => c.lessonId === plan.lessonId && c.type === 'mastery')
        || (r.certificates || []).find(c => c.lessonId === plan.lessonId)
      if (existing) setIssuedCert(existing)
    } catch { /* офлайн күй */ }
  }, [plan.lessonId, app?.profile])

  useEffect(() => { load() }, [load])

  const claim = async (mechanicId, detail = '') => {
    try {
      const r = await liveApi('/api/rewards/claim', { lessonId: plan.lessonId, mechanicId, detail }, { profile: app?.profile })
      if (r.xpAdded > 0) chime('ok')
      else uiSound('tap')
      load()
      return r
    } catch {
      uiSound('tap')
      return null
    }
  }

  const pickPuzzle = (optId) => {
    setPuzHistory(h => [...h, puzPick])
    setPuzPick(optId)
    setPuzChecked(false)
    uiSound('tap')
  }

  const undoPuzzle = () => {
    if (!puzHistory.length) return
    const prev = puzHistory.at(-1)
    setPuzHistory(h => h.slice(0, -1))
    setPuzPick(prev)
    setPuzChecked(false)
  }

  const checkPuzzle = async () => {
    if (!puzPick) return
    setPuzChecked(true)
    const opt = sig.puzzle.options.find(o => o.id === puzPick)
    if (opt?.ok) {
      await claim('checkpoint_puzzle', opt.text)
      await claim('topic_sticker', sig.sticker.title)
    } else {
      await claim('constructive_retry', 'Қатеден үйрену')
    }
  }

  const toggleLeaderboard = async (optedIn, alias) => {
    setBusy(true)
    try {
      const r = await liveApi('/api/rewards/leaderboard-pref', { optedIn, alias }, { profile: app?.profile })
      setData(prev => prev ? { ...prev, profile: r.profile, leaderboard: r.leaderboard } : prev)
      uiSound('tap')
    } catch (e) { toast?.(e.message, '⚠️', 'error') } finally { setBusy(false) }
  }

  const requestCert = async (requestedType) => {
    setBusy(true)
    setCertErr('')
    try {
      const r = await liveApi('/api/rewards/certificate/issue', {
        lessonId: plan.lessonId,
        requestedType,
        isDemo: app?.profile?.demo !== false,
      }, { profile: app?.profile })
      setIssuedCert(r.certificate)
      chime('ok')
      load()
    } catch (e) {
      setCertErr(e.message)
    } finally { setBusy(false) }
  }

  const pickedOpt = sig.puzzle.options.find(o => o.id === puzPick)
  const claimedSet = new Set(data?.profile?.claimedKeys || [])
  const elig = data?.eligibility

  return (
    <section className="lgh" aria-label="12 оқу ойын механикасы және сертификат">
      <style>{CSS}</style>

      <div className="lgh-head">
        <div>
          <span className="lgh-eye">{sig.code} · {sig.themeTitle}</span>
          <b>🎮 12 оқу механикасы және марапаттар</b>
        </div>
        <span className="lgh-xp">✨ {data?.profile?.missionXp || 0} миссия XP</span>
      </div>

      <div className="lgh-sep">
        <ShieldCheck size={14} />
        <span>Ойын ұпайы, стикерлер және рейтинг мектеп бағасынан бөлек — бағаны алмастырмайды.</span>
      </div>

      <div className="lgh-tabs" role="tablist">
        {[
          ['mission', 'Миссия & Пазл', Compass],
          ['rewards', 'Стикер & Бейдж', Sparkles],
          ['board', 'Рейтинг', Trophy],
          ['cert', 'Сертификат', Award],
        ].map(([id, lbl, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={subTab === id}
            className={`lgh-tab ${subTab === id ? 'on' : ''}`}
            onClick={() => { uiSound('tap'); setSubTab(id) }}>
            <Icon size={13} /><span>{lbl}</span>
          </button>
        ))}
      </div>

      {/* 1. МИССИЯ КАРТАСЫ, БОЛЖАМ, ПАЗЛ, ҚОСЫМША СЫНАҚ */}
      {subTab === 'mission' && (
        <div className="lgh-col">
          {/* 1-механика: Сабақ миссия картасы */}
          <div className="lgh-card">
            <b>1. 🗺️ Сабақ миссия картасы (пернетақтамен қолжетімді)</b>
            <div className="lgh-map">
              {[
                { idx: 2, label: 'Болжам' },
                { idx: 3, label: 'Бейне' },
                { idx: 6, label: 'Практика' },
                { idx: 9, label: 'Квиз' },
                { idx: 11, label: 'Қорытынды' },
              ].map(m => (
                <button key={m.idx} type="button"
                  className={`lgh-step ${stageIdx === m.idx ? 'cur' : stageIdx > m.idx ? 'done' : ''}`}
                  onClick={() => onJumpStage?.(m.idx)}>
                  {stageIdx > m.idx ? '✓ ' : ''}{m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2-механика: Алғашқы болжам белгісі */}
          <div className="lgh-card">
            <b>2. 🔮 Алғашқы болжам белгісі</b>
            <small>Жауапты көрмей тұрып себебіңді айт (қате болжам да ойлау белсенділігі ретінде бағаланады, бағаны өзгертпейді):</small>
            <div className="lgh-row">
              <input value={predText} onChange={e => setPredText(e.target.value)} placeholder="Болжамың мен себебіңді 1 сөйлеммен жаз…" />
              <button type="button" className="lgh-btn pri" disabled={predText.trim().length < 4}
                onClick={async () => { await claim('prediction_token', predText); setPredClaimed(true) }}>
                Белгі алу
              </button>
            </div>
            {(predClaimed || claimedSet.has(`${plan.lessonId}::prediction_token`)) && (
              <span className="lgh-ok">🔮 Алғашқы болжам белгісі алынды (+15 миссия XP)!</span>
            )}
          </div>

          {/* 6 & 8-механика: Бақылау пазлы + Қолдаушы қайталап көру */}
          <div className="lgh-card" data-checkpoint-puzzle>
            <div className="lgh-ch">
              <b>6. 🧩 Бақылау пазлы (2–4 мин)</b>
              <button type="button" className="lgh-btn sm" disabled={!puzHistory.length} onClick={undoPuzzle}><Undo2 size={12} />Қайтару</button>
            </div>
            <p className="lgh-p">{sig.puzzle.prompt}</p>
            <div className="lgh-opts">
              {sig.puzzle.options.map(o => (
                <button key={o.id} type="button"
                  className={`lgh-opt ${puzPick === o.id ? 'sel' : ''} ${puzChecked && puzPick === o.id ? (o.ok ? 'ok' : 'retry') : ''}`}
                  onClick={() => pickPuzzle(o.id)}>
                  {o.text}
                </button>
              ))}
            </div>
            <div className="lgh-row">
              <button type="button" className="lgh-btn pri" disabled={!puzPick} onClick={checkPuzzle}>Тексеру</button>
              <button type="button" className="lgh-btn" onClick={() => { setPuzPick(null); setPuzChecked(false) }}><RotateCcw size={12} />Қайта бастау</button>
            </div>
            {puzChecked && pickedOpt && (
              <div role="status" className={pickedOpt.ok ? 'lgh-ok' : 'lgh-retry-box'}>
                {pickedOpt.ok ? (
                  <>✅ <b>{pickedOpt.explain}</b> (+20 XP және «{sig.sticker.title}» стикері!)</>
                ) : (
                  <>🌱 <b>8. Қолдаушы қайталап көру:</b> {pickedOpt.explain} Уайымдама — тағы бір нұсқаны байқап көр!</>
                )}
              </div>
            )}
          </div>

          {/* 10-механика: Қосымша сынақ (жылдам бітіргендерге, міндетті емес) */}
          <div className="lgh-card">
            <b>10. 🚀 {sig.extension.title}</b>
            <small>Міндетті емес: негізгі оқу мақсаты қосымша сынақсыз да толық меңгеріледі.</small>
            <p className="lgh-p">{sig.extension.prompt}</p>
            <textarea rows={2} value={extAns} onChange={e => setExtAns(e.target.value)} placeholder="Шешіміңді осында жаз…" />
            <div className="lgh-row">
              <button type="button" className="lgh-btn pri" disabled={extAns.trim().length < 4}
                onClick={async () => { await claim('extension_challenge', extAns); setExtDone(true) }}>
                Қосымша сынақты тапсыру
              </button>
            </div>
            {extDone && <div className="lgh-ok">🚀 Қосымша сынақ тіркелді! Үлгі идея: {sig.extension.sampleHint}</div>}
          </div>
        </div>
      )}

      {/* 2. СТИКЕР, БЕЙДЖ, ЖҰПТЫҚ МИССИЯ, ПИТОМЕЦ МАҚТАУЫ */}
      {subTab === 'rewards' && (
        <div className="lgh-col">
          {/* 4-механика: Тақырыптық стикер */}
          <div className="lgh-card">
            <b>4. 🏷️ Тақырыптық стикер: {sig.sticker.icon} {sig.sticker.title}</b>
            <p className="lgh-p">{sig.sticker.meaning}</p>
            <small>Оқу мақсаты: ОМ {sig.sticker.objectiveCode}</small>
            <button type="button" className="lgh-btn sm" onClick={() => claim('topic_sticker', sig.sticker.title)}>
              {claimedSet.has(`${plan.lessonId}::topic_sticker`) ? '✓ Жинақта бар' : 'Стикерді бекіту'}
            </button>
          </div>

          {/* 5-механика: Оқу белгісі (бейдж) шығу тегімен */}
          <div className="lgh-card">
            <b>5. 🏅 Оқу белгісі: {sig.badge.icon} {sig.badge.title}</b>
            <p className="lgh-p"><b>Талабы:</b> {sig.badge.requirement}</p>
            <small><b>Шығу тегі:</b> {sig.badge.origin} · ОМ {sig.badge.objectiveCodes.join(', ')}</small>
            <button type="button" className="lgh-btn sm pri" onClick={() => claim('learning_badge', sig.badge.title)}>
              {claimedSet.has(`${plan.lessonId}::learning_badge`) ? '✓ Бейдж сақталған' : 'Бейджді тіркеу'}
            </button>
          </div>

          {/* 7-механика: Жұптық рөл және ортақ миссия (жеке баламамен) */}
          <div className="lgh-card">
            <b>7. 🤝 Жұптық рөл және ортақ миссия</b>
            <small>Рөлдер: {sig.partnerRoles.join(' ↔ ')} · Жеке тапсыруың бөлек сақталады.</small>
            <div className="lgh-row">
              <button type="button" className={`lgh-btn sm ${coopMode === 'pair' ? 'pri' : ''}`} onClick={() => setCoopMode('pair')}><Users size={12} />Жұппен орындау</button>
              <button type="button" className={`lgh-btn sm ${coopMode === 'solo' ? 'pri' : ''}`} onClick={() => setCoopMode('solo')}>Жеке балама</button>
              <button type="button" className="lgh-btn sm ok" onClick={async () => { await claim('partner_mission', coopMode); setCoopDone(true) }}>Миссияны аяқтау</button>
            </div>
            {coopDone && <span className="lgh-ok">🤝 {coopMode === 'pair' ? 'Ортақ жұптық миссия' : 'Жеке миссия'} аяқталды!</span>}
          </div>

          {/* 11-механика: Питомец алғыс және мақтау карточкасы */}
          <div className="lgh-card praise">
            <b>11. 🐾 Питомец мақтауы · {sig.petPose.icon} {sig.petPose.title}</b>
            <p className="lgh-p">
              «Жарайсың, {app?.profile?.name || 'досым'}! Сен «{plan.topic}» тақырыбында табандылық таныттың
              {draft?.pyCode ? ' және Python терминалында өз шешіміңді сынап көрдің' : draft?.practiceNote ? ' және өз түсіндірмеңді жаздың' : ''}.
              Ақылы сатып алусыз тақырыптық кейіп ашылды!»
            </p>
            <button type="button" className="lgh-btn sm ok" onClick={() => claim('pet_praise_card', sig.petPose.title)}>
              {claimedSet.has(`${plan.lessonId}::pet_praise_card`) ? '✓ Кейіп жинақта' : `${sig.petPose.icon} Кейіпті сақтау`}
            </button>
          </div>
        </div>
      )}

      {/* 3. 9-МЕХАНИКА: ТАҢДАМАЛЫ СЫНЫП РЕЙТИНГІ */}
      {subTab === 'board' && (
        <div className="lgh-card" data-leaderboard-panel>
          <b>9. 📊 Таңдамалы сынып рейтингі (тек келісіммен)</b>
          <small>Тек осы сынып, бүркеншік атпен. Мектеп бағасы, көңіл күй, көмек сұрау және жылдамдық ЕСЕПТЕЛМЕЙДІ!</small>

          <div className="lgh-row">
            <label className="lgh-chk">
              <input
                type="checkbox"
                checked={!!data?.profile?.optedIn}
                disabled={busy}
                onChange={e => toggleLeaderboard(e.target.checked, data?.profile?.alias)}
              />
              <span>Рейтингке бүркеншік атпен қатысамын</span>
            </label>
            <select
              value={data?.profile?.alias || APPROVED_ALIASES[0]}
              disabled={busy}
              onChange={e => toggleLeaderboard(data?.profile?.optedIn, e.target.value)}
              aria-label="Бүркеншік ат"
            >
              {APPROVED_ALIASES.map(al => <option key={al} value={al}>{al}</option>)}
            </select>
          </div>

          {data?.leaderboard?.visible ? (
            <>
              <small className="lgh-tie">{data.leaderboard.tieRule}</small>
              <table className="lgh-tbl">
                <thead><tr><th>Орын</th><th>Бүркеншік ат</th><th>Миссия XP</th><th>Бейдж</th></tr></thead>
                <tbody>
                  {data.leaderboard.entries.map(e => (
                    <tr key={e.alias} className={e.isSelf ? 'self' : ''}>
                      <td><b>#{e.rank}</b></td>
                      <td>{e.alias}{e.isSelf ? ' (Сен)' : ''}</td>
                      <td><b>{e.missionXp}</b></td>
                      <td>{e.badgesCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <div className="lgh-priv-view">
              <EyeOff size={15} />
              <div>
                <b>Жеке прогресс көрінісі</b>
                <p>{data?.leaderboard?.message || 'Рейтинг жабық — барлық миссиялар жеке режимде қолжетімді.'}</p>
                <small>Сенің миссия XP: <b>{data?.profile?.missionXp || 0}</b> · Бейдж: <b>{data?.profile?.badges?.length || 0}</b></small>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. 12-МЕХАНИКА: ДАҒДЫ ҚОРЫТЫНДЫСЫ ЖӘНЕ ШАРТТЫ СЕРТИФИКАТ РӘСІМІ */}
      {subTab === 'cert' && (
        <div className="lgh-col" data-cert-panel>
          <div className="lgh-card">
            <b>12. 🎓 Үйренген 3 нақты дағды ({sig.code})</b>
            <ul className="lgh-skills">
              {sig.skills.map((sk, i) => <li key={i}><CheckCircle2 size={14} /><span>{sk}</span></li>)}
            </ul>
            <small><b>Келесі қадам:</b> {sig.nextStep}</small>
            <label className="lgh-chk">
              <input type="checkbox" checked={staticCelebration} onChange={e => setStaticCelebration(e.target.checked)} />
              <span>Статикалық құттықтау (анимациясыз)</span>
            </label>
          </div>

          <div className={`lgh-card cert-box ${elig?.eligibleForMastery ? 'ready' : 'wait'}`}>
            <div className="lgh-ch">
              <b>{elig?.eligibleForMastery ? '🏆 Меңгеру сертификаты ашық!' : '📋 Сертификат күйі (адал тексеру)'}</b>
              <span className="lgh-tag">{elig?.label || 'Тексерілуде'}</span>
            </div>
            <p className="lgh-p">{elig?.message || 'Меңгеру сертификаты тек расталған академиялық бағадан кейін беріледі.'}</p>

            {certErr && <div role="alert" className="lgh-retry-box"><Lock size={13} /> {certErr}</div>}

            <div className="lgh-row">
              {elig?.eligibleForMastery ? (
                <button type="button" className="lgh-btn ok" disabled={busy} onClick={() => requestCert('mastery')}>
                  <Award size={14} />Меңгеру сертификатын алу
                </button>
              ) : (
                <>
                  <button type="button" className="lgh-btn pri" disabled={busy} onClick={() => requestCert('participation')}>
                    Қатысу сертификатын алу
                  </button>
                  {elig?.retryHref && (
                    <a className="lgh-btn" href={elig.retryHref}>Пысықтау / Журнал →</a>
                  )}
                </>
              )}
            </div>

            {issuedCert && (
              <div className="lgh-cert-preview" data-issued-cert={issuedCert.id}>
                <div className="lgh-ch">
                  <b>{issuedCert.typeLabel} · {issuedCert.lessonCode}</b>
                  {issuedCert.isSample && <span className="lgh-sample">{issuedCert.sampleLabel}</span>}
                </div>
                <p>{issuedCert.masteryWording}</p>
                <small>ID: <code>{issuedCert.id}</code> · Күні: {fmtSchoolTime(issuedCert.issuedAt)}</small>
                <button type="button" className="lgh-btn pri" style={{ marginTop: 6 }} onClick={() => openPrintableCertificate(issuedCert)}>
                  <Printer size={14} />PDF жүктеу / Басып шығару
                </button>
              </div>
            )}
          </div>

          <details className="lgh-all12">
            <summary><Gamepad2 size={14} /> Барлық 12 оқу ойын механикасының тізімі</summary>
            <ol>
              {TWELVE_MECHANICS.map(m => (
                <li key={m.id}><b>{m.icon} {m.title}:</b> {m.desc}</li>
              ))}
            </ol>
          </details>
        </div>
      )}
    </section>
  )
}

const CSS = `
.lgh { display: grid; gap: 10px; color: #17324D; font-size: 13px; }
.lgh-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 15px; background: linear-gradient(135deg, #EFF8FF 0%, #F0FDF4 100%); border: 1px solid #CFE6F7; }
.lgh-eye { display: block; font-size: 10.5px; font-weight: 800; color: #0284C7; }
.lgh-xp { padding: 4px 10px; border-radius: 999px; background: #fff; border: 1px solid #BAE6FD; font-size: 12px; font-weight: 900; color: #0369A1; white-space: nowrap; }
.lgh-sep { display: flex; align-items: center; gap: 6px; padding: 7px 10px; border-radius: 11px; background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; font-size: 11.5px; font-weight: 700; }
.lgh-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.lgh-tab { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 7px 4px; border-radius: 10px; border: 1.5px solid #D3E4F2; background: #F8FBFF; color: #2D4A60; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.lgh-tab.on { background: #0284C7; border-color: #0284C7; color: #fff; }
.lgh-col { display: grid; gap: 9px; }
.lgh-card { padding: 11px 12px; border-radius: 14px; background: #fff; border: 1px solid #DCEAF6; display: grid; gap: 7px; }
.lgh-card.praise { background: linear-gradient(135deg, #FFFBEB 0%, #F0FDF4 100%); border-color: #FDE68A; }
.lgh-card.cert-box.ready { background: #F0FDF4; border-color: #86EFAC; }
.lgh-card.cert-box.wait { background: #FAFDFE; border-color: #BAE6FD; }
.lgh-ch { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.lgh-p { margin: 0; font-size: 12.5px; color: #243B53; line-height: 1.45; }
.lgh-map { display: flex; flex-wrap: wrap; gap: 5px; }
.lgh-step { padding: 5px 9px; border-radius: 999px; border: 1px solid #CBD5E1; background: #F8FBFF; font-size: 11.5px; font-weight: 800; cursor: pointer; color: #334155; }
.lgh-step.cur { background: #0284C7; border-color: #0284C7; color: #fff; }
.lgh-step.done { background: #DCFCE7; border-color: #86EFAC; color: #166534; }
.lgh-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.lgh-row input, .lgh-row select, .lgh-card textarea { flex: 1; min-width: 140px; padding: 7px 9px; border-radius: 9px; border: 1px solid #CBD5E1; font-family: inherit; font-size: 12.5px; }
.lgh-opts { display: grid; gap: 5px; }
.lgh-opt { text-align: left; padding: 8px 10px; border-radius: 10px; border: 1.5px solid #D3E4F2; background: #F8FBFF; font-size: 12.5px; font-weight: 700; cursor: pointer; color: #17324D; }
.lgh-opt.sel { border-color: #0284C7; background: #EFF8FF; }
.lgh-opt.ok { border-color: #16A34A; background: #ECFDF5; color: #14532D; }
.lgh-opt.retry { border-color: #F59E0B; background: #FFFBEB; color: #92400E; }
.lgh-ok { padding: 8px 10px; border-radius: 10px; background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; font-size: 12px; font-weight: 700; }
.lgh-retry-box { padding: 8px 10px; border-radius: 10px; background: #FFFBEB; border: 1px solid #FDE68A; color: #92400E; font-size: 12px; font-weight: 700; }
.lgh-chk { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; }
.lgh-tie { font-size: 11px; color: #486581; }
.lgh-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.lgh-tbl th, .lgh-tbl td { padding: 6px 8px; border-bottom: 1px solid #E2EEF8; text-align: left; }
.lgh-tbl tr.self { background: #EFF8FF; font-weight: 800; }
.lgh-priv-view { display: flex; gap: 8px; align-items: flex-start; padding: 10px; border-radius: 12px; background: #F8FAFC; border: 1px solid #CBD5E1; font-size: 12.5px; }
.lgh-priv-view p { margin: 2px 0; color: #475569; }
.lgh-skills { margin: 0; padding: 0; list-style: none; display: grid; gap: 5px; }
.lgh-skills li { display: flex; gap: 6px; align-items: flex-start; font-size: 12.5px; color: #14532D; font-weight: 700; }
.lgh-tag { font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: #E0F2FE; color: #0369A1; }
.lgh-sample { font-size: 10.5px; font-weight: 900; padding: 2px 8px; border-radius: 999px; background: #FEF3C7; border: 1px solid #F59E0B; color: #92400E; }
.lgh-cert-preview { padding: 10px; border-radius: 12px; background: #fff; border: 1.5px dashed #0284C7; display: grid; gap: 4px; font-size: 12.5px; }
.lgh-cert-preview p { margin: 0; }
.lgh-all12 { padding: 8px 10px; border-radius: 12px; background: #F8FBFF; border: 1px solid #DCEAF6; font-size: 12px; }
.lgh-all12 summary { display: flex; align-items: center; gap: 5px; font-weight: 800; cursor: pointer; }
.lgh-all12 ol { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 3px; }
.lgh-btn { display: inline-flex; align-items: center; gap: 5px; padding: 7px 11px; border-radius: 10px; border: 1px solid #C8DFF2; background: #fff; color: #163754; font-size: 12px; font-weight: 800; cursor: pointer; text-decoration: none; }
.lgh-btn.pri { background: #0284C7; border-color: #0284C7; color: #fff; }
.lgh-btn.ok { background: #16A34A; border-color: #16A34A; color: #fff; }
.lgh-btn.sm { padding: 5px 8px; font-size: 11.5px; }
.lgh-btn:disabled { opacity: .55; cursor: not-allowed; }
`

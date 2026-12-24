// 12-кезең: Жоба иесінің (Owner) AI провайдер баптаулары, write-only кілт басқаруы,
// бюджеттік шектеулер және тексерілетін Media Studio кезегі.
// МАҢЫЗДЫ:
// - Мектеп әкімшісі, мұғалім, ата-ана және оқушы бұл басқаруға кіре алмайды (403 FORBIDDEN_OWNER_ONLY).
// - Шикі кілт ешқашан көрсетілмейді және localStorage-ке сақталмайды; енгізілген соң өріс лезде тазартылады.
// - Owner fresh-auth токені тек React жадында (component state) сақталады.

import { useEffect, useState } from 'react'
import {
  ShieldAlert, KeyRound, Lock, CheckCircle2, PauseCircle, PlayCircle,
  Film, Volume2, RefreshCw, XCircle, UploadCloud, Sparkles, Clock, Globe, AlertTriangle,
} from 'lucide-react'
import { useApp } from '../lib/store'
import {
  ownerAuth, ownerOverview, ownerConnectKey, ownerDisconnectKey,
  ownerUpdateBudget, ownerCreateJob, ownerRegenLine, ownerCancelJob, ownerPublishJob,
} from '../lib/ownerApi'
import { CANONICAL_ORIGIN } from '../lib/origin'
import { fmtSchoolTime } from '../lib/activityApi'

const STATUS_KK = {
  draft: { label: 'Жоба (Draft)', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  queued: { label: 'Кезекте', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  running: { label: 'Орындалуда', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  review: { label: 'Тексеруде', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  published: { label: 'Жарияланды (Кэш)', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  failed: { label: 'Қате', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  cancelled: { label: 'Бас тартылды', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
  blocked: { label: 'Бұғатталды (Шек)', cls: 'bg-orange-100 text-orange-900 border-orange-200' },
}

const CAP_STATUS_KK = {
  ready: 'Дайын',
  needs_verification: 'Тексеру қажет',
  disabled: 'Өшірулі',
}

export default function OwnerMediaStudio() {
  const { s, toast } = useApp()
  const profileRole = s.profile?.role || 'student'

  // Иелік сессия тек нақты Owner аутентификациясы арқылы ашылады (мектеп әкімшісі автоматты түрде Owner ЕМЕС!)
  const [ownerActor, setOwnerActor] = useState(null)
  const [ownerToken, setOwnerToken] = useState('')
  const [ownerTokenExp, setOwnerTokenExp] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [authErr, setAuthErr] = useState('')

  const [data, setData] = useState(null)
  const [accessDenied, setAccessDenied] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  // Write-only кілт формасы
  const [providerType, setProviderType] = useState('vertex_ai')
  const [environment, setEnvironment] = useState('staging')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [enableVideo, setEnableVideo] = useState(true)
  const [keyNotice, setKeyNotice] = useState('')

  // Бюджет формасы
  const [policyDraft, setPolicyDraft] = useState(null)

  // Media Studio жаңа жұмыс формасы
  const [selectedLesson, setSelectedLesson] = useState('g8-for')
  const [durationSec, setDurationSec] = useState(8)
  const [lineDrafts, setLineDrafts] = useState({})
  const [cancelNote, setCancelNote] = useState('')

  const activeActor = ownerActor || {
    id: s.profile?.account || `usr-${profileRole}`,
    name: s.profile?.name || 'Пайдаланушы',
    role: profileRole,
  }

  const refresh = async (actorOverride = null) => {
    setLoading(true)
    setAccessDenied('')
    try {
      const res = await ownerOverview({ actor: actorOverride || activeActor })
      setData(res)
      setPolicyDraft(res.budgetPolicy)
      setProviderType(res.connection?.providerType || 'vertex_ai')
      setEnvironment(res.connection?.environment || 'staging')
    } catch (e) {
      setData(null)
      setAccessDenied(e.message || 'Бұл бөлім тек жоба иесіне (Owner) ғана ашық.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileRole])

  const unlockOwnerSession = async (e) => {
    e?.preventDefault?.()
    setBusy(true)
    setAuthErr('')
    try {
      const candidate = { id: 'owner-primary', name: 'Жоба иесі (Owner)', role: 'owner' }
      const r = await ownerAuth({ actor: candidate, passphrase: passphrase.trim() })
      setOwnerActor(candidate)
      setOwnerToken(r.ownerToken)
      setOwnerTokenExp(r.expiresAt)
      setPassphrase('')
      toast('Жоба иесінің сессиясы ашылды (15 мин)', '🔐', 'success')
      await refresh(candidate)
    } catch (err) {
      setAuthErr(err.message || 'Иелік аутентификация сәтсіз болды.')
    } finally {
      setBusy(false)
    }
  }

  const handleConnectKey = async (e) => {
    e.preventDefault()
    if (!ownerToken) {
      toast('Алдымен иелік аутентификацияны жаңартыңыз', '🔐')
      return
    }
    setBusy(true)
    setKeyNotice('')
    const secretVal = apiKeyInput.trim()
    setApiKeyInput('') // Енгізілген сәтте write-only өрісті тазартамыз!
    try {
      const r = await ownerConnectKey({
        actor: activeActor,
        ownerToken,
        providerType,
        environment,
        apiKey: secretVal,
        enableVideo,
      })
      setKeyNotice(r.notice)
      toast('Кілт тек сервер қоймасында жаңартылды', '✅', 'success')
      await refresh()
    } catch (err) {
      setKeyNotice(err.message)
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handleDisconnectKey = async () => {
    if (!ownerToken) {
      toast('Алдымен иелік аутентификацияны жаңартыңыз', '🔐')
      return
    }
    setBusy(true)
    try {
      await ownerDisconnectKey({ actor: activeActor, ownerToken })
      setKeyNotice('Кілт ажыратылды және сервер жадынан өшірілді.')
      toast('Кілт ажыратылды', '🔒')
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handleSavePolicy = async (override = null) => {
    setBusy(true)
    try {
      const nextPol = override || policyDraft
      const r = await ownerUpdateBudget({ actor: activeActor, policy: nextPol })
      setPolicyDraft(r.budgetPolicy)
      toast('Бюджет және авто-жоба саясаты сақталды', '🛡️', 'success')
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handleQueueJob = async () => {
    setBusy(true)
    setCancelNote('')
    try {
      const r = await ownerCreateJob({
        actor: activeActor,
        lessonId: selectedLesson,
        durationSec: Number(durationSec),
        idempotencyKey: `ui-${selectedLesson}-${durationSec}-${Date.now()}`,
        isDemoWorkspace: false,
      })
      if (r.blocked) {
        toast(`Жұмыс шекке байланысты бұғатталды: ${r.job.blockReason}`, '⛔')
      } else {
        toast('Қазақша жоба (Draft) тексеруге дайын', '🎬', 'success')
      }
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handleRegenLine = async (jobId, lineIndex) => {
    const k = `${jobId}:${lineIndex}`
    const txt = (lineDrafts[k] || '').trim()
    if (!txt) return
    setBusy(true)
    try {
      await ownerRegenLine({ actor: activeActor, jobId, lineIndex, newText: txt })
      toast(`${lineIndex + 1}-жол қайта дыбысталып, субтитр нұсқасы жаңарды`, '🔊', 'success')
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handleCancelJob = async (jobId) => {
    setBusy(true)
    try {
      const r = await ownerCancelJob({ actor: activeActor, jobId })
      setCancelNote(r.cancellationNote)
      toast('Жұмыстан бас тартылды', '🛑')
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  const handlePublishJob = async (jobId) => {
    setBusy(true)
    try {
      const r = await ownerPublishJob({ actor: activeActor, jobId })
      toast(`${r.published.lessonCode} v${r.published.version} барлық оқушыға кэш арқылы жарияланды`, '✨', 'success')
      await refresh()
    } catch (err) {
      toast(err.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }

  // Тексеру кезіндегі шамамен құн есебі
  const estRate = policyDraft?.qualityProfile === 'high_1080p' ? 0.14 : 0.08
  const previewEstUsd = (Number(durationSec) * estRate + 3 * 0.015).toFixed(3)

  return (
    <div className="max-w-[1280px] mx-auto pb-16 space-y-5">
      <div className="rounded-[26px] bg-white/90 border border-[var(--border)] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200">
              <KeyRound size={14} /> Жоба иесінің (Owner) бөлек аумағы · Write-Only
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--ink)] tracking-tight">
              AI провайдер баптаулары және Media Studio
            </h1>
            <p className="text-sm text-[var(--ink-2)] max-w-3xl">
              Провайдер кілттері, бюджеттік лимиттер және қазақша дыбыстау/бейне кезегі тек жоба иесіне тиесілі.
              Мектеп әкімшісі, мұғалім, ата-ана және оқушы бұл құпияларға қол жеткізе алмайды.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-900 border border-sky-200">
              <Globe size={14} /> Негізгі домен: {data?.canonicalOrigin || CANONICAL_ORIGIN}
            </span>
            {ownerTokenExp && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Lock size={13} /> Жаңа аутентификация белсенді ({fmtSchoolTime(ownerTokenExp)} дейін)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Мектеп әкімшісі / мұғалім / оқушы / ата-ана үшін қатаң 403 шекарасы */}
      {!loading && accessDenied && (
        <section className="rounded-[24px] bg-rose-50/90 border-2 border-rose-200 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert size={28} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-lg font-black text-rose-950">Қатынау шектелген (403 · Тек жоба иесіне арналған)</h2>
              <p className="text-sm text-rose-900">{accessDenied}</p>
              <p className="text-xs text-rose-800 font-semibold">
                Қазіргі рөл: <b>{profileRole === 'admin' ? 'Мектеп әкімшісі' : profileRole === 'teacher' ? 'Мұғалім' : profileRole === 'parent' ? 'Ата-ана' : 'Оқушы'}</b>.
                Мектеп әкімшісі тек сыныптарды, аккаунттарды және хабарландыруларды басқарады; API кілттері мен ақылы генерация бөлек қорғалған.
              </p>
            </div>
          </div>

          <form onSubmit={unlockOwnerSession} className="rounded-2xl bg-white border border-rose-200 p-4 flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[220px] grid gap-1 text-xs font-bold text-slate-700">
              Жоба иесінің (Owner) растау құпиясөзі
              <input
                type="password"
                autoComplete="off"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Жергілікті серверде бос қалдыруға немесе иелік құпиясөзді енгізуге болады"
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold transition"
            >
              {busy ? 'Тексерілуде…' : 'Жоба иесі ретінде кіру'}
            </button>
            {authErr && <p className="w-full text-xs font-bold text-rose-700">{authErr}</p>}
          </form>
        </section>
      )}

      {data && (
        <>
          {/* 1) Write-Only Провайдер және Кілт баптаулары */}
          <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[var(--ink)] flex items-center gap-2">
                  <Lock size={20} className="text-indigo-600" /> Провайдер байланысы (Write-Only)
                </h2>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">
                  Кілт мәні ешқашан браузерге қайтарылмайды, экспортқа және логтарға жазылмайды.
                </p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${data.connection.connected ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                {data.connection.connected ? 'Қосулы · Сервер қоймасы' : 'Кілт қосылмаған'}
              </span>
            </div>

            {/* Мүмкіндік карталары */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { k: 'chat', title: 'Автожауап (Чат)', icon: '🤖', cap: data.connection.capabilities.chat },
                { k: 'deepReasoning', title: 'Күрделі талдау', icon: '🧠', cap: data.connection.capabilities.deepReasoning },
                { k: 'tts', title: 'Қазақша дауыс (kk-KZ)', icon: '🔊', cap: data.connection.capabilities.tts },
                { k: 'video', title: 'Бюджеттелген бейне', icon: '🎬', cap: data.connection.capabilities.video },
              ].map((item) => (
                <div key={item.k} className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="text-xs font-extrabold text-[var(--ink-2)]">{item.icon} {item.title}</div>
                  <div className="text-sm font-black text-[var(--ink)] break-all">{item.cap?.model}</div>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className={`font-bold ${item.cap?.status === 'ready' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {CAP_STATUS_KK[item.cap?.status] || item.cap?.status}
                    </span>
                    <span className="text-[var(--muted)]">{item.cap?.enabled ? 'Белсенді' : 'Өшірулі'}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Метадерек жолағы (шикі кілт жоқ — тек SHA-256 таңба!) */}
            <div className="grid sm:grid-cols-3 gap-3 text-xs bg-slate-50 rounded-2xl p-3.5 border border-slate-200">
              <div><span className="text-slate-500">Провайдер:</span> <b className="text-slate-900">{data.connection.providerType === 'vertex_ai' ? 'Vertex AI (Google Cloud)' : 'Gemini Developer API (AI Studio)'}</b></div>
              <div><span className="text-slate-500">Қойма / Орта:</span> <b className="text-slate-900">{data.connection.storageBackend} · {data.connection.environment}</b></div>
              <div><span className="text-slate-500">SHA-256 таңбасы:</span> <b className="text-slate-900 font-mono">{data.connection.fingerprint || 'Әлі тексерілмеді'}</b></div>
            </div>

            {/* Кілт қосу/ауыстыру/ажырату формасы */}
            <form onSubmit={handleConnectKey} className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-extrabold text-indigo-950">Кілтті қосу немесе ауыстыру (Write-Only)</div>
                {!ownerToken && (
                  <button type="button" onClick={unlockOwnerSession} className="min-h-[38px] px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
                    Жаңа иелік растау ашу
                  </button>
                )}
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Провайдер түрі
                  <select value={providerType} onChange={(e) => setProviderType(e.target.value)} className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold">
                    <option value="vertex_ai">Vertex AI (Google Cloud)</option>
                    <option value="gemini_developer">Gemini Developer API (AI Studio)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Орта (Environment)
                  <select value={environment} onChange={(e) => setEnvironment(e.target.value)} className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold">
                    <option value="staging">Сынақ (Staging)</option>
                    <option value="production">Өндірістік (Production)</option>
                    <option value="development">Әзірлеу (Development)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Жаңа API кілті (тек жазу үшін)
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Жаңа кілтті қойыңыз…"
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input type="checkbox" checked={enableVideo} onChange={(e) => setEnableVideo(e.target.checked)} />
                  Бюджеттелген бейне генерациясын қосу (тек адам тексерген соң жарияланады)
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={busy || apiKeyInput.trim().length < 16}
                    className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-extrabold"
                  >
                    Тексеру және сақтау
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnectKey}
                    disabled={busy || !data.connection.connected}
                    className="min-h-[44px] px-4 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-sm font-extrabold"
                  >
                    Кілтті ажырату
                  </button>
                </div>
              </div>
              {keyNotice && <p className="text-xs font-bold text-indigo-900 bg-white/80 rounded-xl px-3 py-2 border border-indigo-200">{keyNotice}</p>}
            </form>
          </section>

          {/* 2) Бюджеттік саясат және Авто-жоба шектеулері */}
          {policyDraft && (
            <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-[var(--ink)] flex items-center gap-2">
                    <Sparkles size={20} className="text-amber-500" /> Бюджеттік шектеулер және Авто-жоба саясаты
                  </h2>
                  <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2 flex items-start gap-2 font-semibold">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>{policyDraft.estimateDisclaimer}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSavePolicy({ ...policyDraft, paused: !policyDraft.paused })}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 border ${policyDraft.paused ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-amber-100 text-amber-950 border-amber-300'}`}
                >
                  {policyDraft.paused ? <><PlayCircle size={17} /> Кезекті жалғастыру</> : <><PauseCircle size={17} /> Барлық генерацияны кідірту</>}
                </button>
              </div>

              {/* Күндік / Айлық резерв көрсеткіштері */}
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-3.5">
                  <div className="text-xs font-bold text-sky-900">Күндік резерв (қосымша бағалауы)</div>
                  <div className="text-xl font-black text-sky-950 mt-1">
                    ${data.budgetUsage.dailyReservedUsd} / ${policyDraft.dailyEstimateCap} USD
                  </div>
                  <div className="text-xs text-sky-800 mt-0.5">Қалдық: ${data.budgetUsage.dailyRemainingUsd} USD</div>
                </div>
                <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-3.5">
                  <div className="text-xs font-bold text-indigo-900">Айлық резерв (қосымша бағалауы)</div>
                  <div className="text-xl font-black text-indigo-950 mt-1">
                    ${data.budgetUsage.monthlyReservedUsd} / ${policyDraft.monthlyEstimateCap} USD
                  </div>
                  <div className="text-xs text-indigo-800 mt-0.5">Қалдық: ${data.budgetUsage.monthlyRemainingUsd} USD</div>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                  <div className="text-xs font-bold text-emerald-900">Жұмыс режимі және параллельдік</div>
                  <div className="text-xl font-black text-emerald-950 mt-1">
                    {policyDraft.paused ? 'Кідіртілген' : policyDraft.mode === 'auto_draft' ? 'Авто-жоба' : 'Қолмен (Manual)'}
                  </div>
                  <div className="text-xs text-emerald-800 mt-0.5">Белсенді: {data.budgetUsage.activeRunningCount} / {policyDraft.concurrencyCap}</div>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Режим
                  <select value={policyDraft.mode} onChange={(e) => setPolicyDraft({ ...policyDraft, mode: e.target.value })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm">
                    <option value="manual">Қолмен (Manual)</option>
                    <option value="auto_draft">Авто-жоба (Тексерумен)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Күндік шек (USD)
                  <input type="number" step="0.5" min="0" value={policyDraft.dailyEstimateCap} onChange={(e) => setPolicyDraft({ ...policyDraft, dailyEstimateCap: Number(e.target.value) })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-bold" />
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Айлық шек (USD)
                  <input type="number" step="1" min="0" value={policyDraft.monthlyEstimateCap} onChange={(e) => setPolicyDraft({ ...policyDraft, monthlyEstimateCap: Number(e.target.value) })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-bold" />
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  1 жұмыс шегі (USD)
                  <input type="number" step="0.25" min="0" value={policyDraft.perJobMax} onChange={(e) => setPolicyDraft({ ...policyDraft, perJobMax: Number(e.target.value) })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-bold" />
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Макс. ұзақтық (с)
                  <input type="number" min="4" max="180" value={policyDraft.maxSecondsPerLesson} onChange={(e) => setPolicyDraft({ ...policyDraft, maxSecondsPerLesson: Number(e.target.value) })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-bold" />
                </label>
                <label className="grid gap-1 text-xs font-bold text-slate-700">
                  Сапа профилі
                  <select value={policyDraft.qualityProfile} onChange={(e) => setPolicyDraft({ ...policyDraft, qualityProfile: e.target.value })} className="min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm">
                    <option value="standard_720p">720p Стандарт</option>
                    <option value="high_1080p">1080p Жоғары</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end">
                <button type="button" disabled={busy} onClick={() => handleSavePolicy()} className="min-h-[44px] px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold">
                  Бюджет саясатын сақтау
                </button>
              </div>
            </section>
          )}

          {/* 3) Тексерілетін Media Studio кезегі (D1–D6 + 3D ашылу) */}
          <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-[var(--ink)] flex items-center gap-2">
                  <Film size={20} className="text-sky-600" /> Media Studio · Тексерілетін медиа кезегі
                </h2>
                <p className="text-xs text-[var(--ink-2)] mt-0.5">
                  Тек бекітілген D1–D6 сабақ сценарийлері мен синтетикалық иллюстрациялар қолданылады. Жарияланған файл барлық оқушыға кэштен тегін (0 ақылы сұрау) беріледі.
                </p>
              </div>
            </div>

            {/* Жаңа жоба құру жолағы */}
            <div className="rounded-2xl bg-sky-50/60 border border-sky-200 p-4 flex flex-wrap items-end gap-3">
              <label className="flex-1 min-w-[240px] grid gap-1 text-xs font-bold text-slate-700">
                Сабақ сценарийі (D1–D6 немесе 3D ашылу)
                <select value={selectedLesson} onChange={(e) => setSelectedLesson(e.target.value)} className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold">
                  {data.storyboards.map((sb) => (
                    <option key={sb.lessonId} value={sb.lessonId}>
                      {sb.code} ({sb.grade}-сынып) — {sb.topic}
                    </option>
                  ))}
                  <option value="intro-motion">INTRO — 3D ашылу бейнесі (6 секунд)</option>
                </select>
              </label>
              <label className="w-[140px] grid gap-1 text-xs font-bold text-slate-700">
                Ұзақтық (секунд)
                <input type="number" min="4" max="30" value={durationSec} onChange={(e) => setDurationSec(e.target.value)} className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold" />
              </label>
              <div className="px-3.5 py-2 rounded-xl bg-white border border-sky-200 text-xs font-extrabold text-sky-950">
                Шамамен бағалау: ~${previewEstUsd} USD
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleQueueJob}
                className="min-h-[44px] px-5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-extrabold inline-flex items-center gap-2"
              >
                <UploadCloud size={17} /> Жоба (Draft) дайындау
              </button>
            </div>

            {cancelNote && (
              <div className="rounded-2xl bg-slate-100 border border-slate-300 px-4 py-3 text-xs font-bold text-slate-800">
                {cancelNote}
              </div>
            )}

            {/* Жұмыстар тізімі */}
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--ink)]">Соңғы генерация жұмыстары ({data.jobs.length})</h3>
              {data.jobs.length === 0 ? (
                <p className="text-sm text-[var(--muted)] rounded-2xl bg-slate-50 border border-slate-200 p-4">
                  Әзірге генерация жұмысы жоқ. Жоғарыдан сабақ таңдап, бюджет шегінде жоба дайындаңыз.
                </p>
              ) : (
                data.jobs.map((job) => {
                  const st = STATUS_KK[job.status] || { label: job.status, cls: 'bg-slate-100 text-slate-700 border-slate-200' }
                  return (
                    <div key={job.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-sm text-[var(--ink)]">{job.lessonCode} · {job.id}</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${st.cls}`}>{st.label}</span>
                          <span className="text-xs font-bold text-[var(--ink-2)]">{job.durationSec}с · {job.estimateLabel}</span>
                          <span className="text-xs font-bold text-sky-800">Субтитр v{job.subtitleVersion}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {job.status === 'review' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePublishJob(job.id)}
                              className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 size={15} /> Тексердім — жариялау
                            </button>
                          )}
                          {!['published', 'cancelled', 'blocked'].includes(job.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleCancelJob(job.id)}
                              className="min-h-[38px] px-3 rounded-xl bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-extrabold inline-flex items-center gap-1"
                            >
                              <XCircle size={14} /> Бас тарту
                            </button>
                          )}
                        </div>
                      </div>

                      {job.blockReason && (
                        <div className="text-xs font-bold text-orange-900 bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                          Себебі: {job.blockReason}
                        </div>
                      )}

                      {/* Қазақша дыбыстау жолдарын жеке-жеке қайта генерациялау */}
                      {Array.isArray(job.kazakhTranscript) && job.kazakhTranscript.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <div className="text-xs font-extrabold text-[var(--ink-2)] flex items-center gap-1.5">
                            <Volume2 size={14} /> Қазақша дыбыстау жолдары (жеке жолды қайта дыбыстау және мәтіндік резерв)
                          </div>
                          {job.kazakhTranscript.slice(0, 3).map((line, idx) => {
                            const draftKey = `${job.id}:${idx}`
                            const val = lineDrafts[draftKey] ?? line
                            return (
                              <div key={idx} className="flex flex-wrap items-center gap-2">
                                <input
                                  value={val}
                                  onChange={(e) => setLineDrafts((prev) => ({ ...prev, [draftKey]: e.target.value }))}
                                  aria-label={`${idx + 1}-дыбыстау жолы`}
                                  className="flex-1 min-w-[220px] min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                                />
                                {job.status === 'review' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleRegenLine(job.id, idx)}
                                    className="min-h-[38px] px-3 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-extrabold inline-flex items-center gap-1"
                                  >
                                    <RefreshCw size={13} /> Жолды жаңарту
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            {/* Жарияланған кэштелген D1–D6 медиасы */}
            <div className="space-y-2.5 pt-2">
              <h3 className="text-sm font-extrabold text-[var(--ink)]">Жарияланған сабақ медиасы (барлық оқушыға кэштен · 0 ақылы сұрау)</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.values(data.publishedMedia || {}).map((m) => (
                  <div key={m.lessonId} className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm text-emerald-950">{m.lessonCode}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">Нұсқа v{m.version}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800 line-clamp-1">{m.title}</div>
                    <div className="text-[11px] text-emerald-800 font-semibold">Кэштелген ортақ медиа · Бекітті: {m.approvedBy}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 4) Аудит журналы */}
          <section className="rounded-[24px] bg-white border border-[var(--border)] p-5 space-y-3 shadow-sm">
            <h2 className="text-base font-black text-[var(--ink)] flex items-center gap-2">
              <Clock size={18} className="text-slate-600" /> Иелік аудит журналы (құпия кілтсіз)
            </h2>
            {data.auditLog.length === 0 ? (
              <p className="text-xs text-[var(--muted)]">Әзірге оқиғалар жоқ.</p>
            ) : (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
                {data.auditLog.slice(0, 15).map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900">{a.actorName} · {a.details}</span>
                    <span className="text-slate-500 font-semibold">{fmtSchoolTime(a.at)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

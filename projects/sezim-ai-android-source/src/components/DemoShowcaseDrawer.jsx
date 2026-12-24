// 13-кезең: 5 минуттық мұғалім демонстрациясы · 4 рөлді интерактивті бағыттауыш (Drawer)
// Нақты аккаунт, нақты журнал, WhatsApp және ақылы AI бюджетінен 100% оқшауланған!

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  X, Play, CheckCircle2, RotateCcw, GraduationCap, School, Users, ShieldCheck,
  Bell, Award, Heart, Sparkles, Lock, AlertCircle, Send, ArrowRight,
} from 'lucide-react'
import { useApp } from '../lib/store'
import { switchRole, resetDemo, DEMO_TOUR_EVENT } from '../lib/demo'
import {
  fetchDemoState, postDemoStudentSubmit, postDemoTeacherGrade,
  postDemoParentPraise, postDemoAdminDraft,
} from '../lib/demoApi'

const STEPS = [
  { id: 'student_submit', n: 1, role: 'student', route: 'lessons/g8-for', title: 'Оқушы: QR, Python және 2 мин сергіту', icon: GraduationCap },
  { id: 'teacher_grade', n: 2, role: 'teacher', route: 'teacher/journal', title: 'Мұғалім: дескриптормен бағалап жариялау', icon: School },
  { id: 'parent_verify', n: 3, role: 'parent', route: 'parent/journal', title: 'Ата-ана: журналды тексеру және мадақтау', icon: Users },
  { id: 'student_awards', n: 4, role: 'student', route: 'awards', title: 'Оқушы: қоңырауша және ҮЛГІ сертификат', icon: Award },
  { id: 'admin_boundary', n: 5, role: 'admin', route: 'admin', title: 'Әкімші: мектеп жиынтығы мен құпиялылық', icon: ShieldCheck },
]

export default function DemoShowcaseDrawer() {
  const { s, set, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const [demoData, setDemoData] = useState(null)
  const [childId, setChildId] = useState('stu-asel')
  const [ownerPreview, setOwnerPreview] = useState(true)
  const [praiseText, setPraiseText] = useState('Жарайсың, Әсел! Python for циклін тамаша орындапсың!')
  const [draftTitle, setDraftTitle] = useState('Ашық сабақтар апталығы')
  const [busy, setBusy] = useState(false)
  const [errMsg, setErrMsg] = useState('')

  const activeStep = STEPS[stepIdx] || STEPS[0]

  useEffect(() => {
    const onOpen = () => setOpen(true)
    addEventListener(DEMO_TOUR_EVENT, onOpen)
    return () => removeEventListener(DEMO_TOUR_EVENT, onOpen)
  }, [])

  const loadRole = async (role = activeStep.role, cid = childId, ownPrev = ownerPreview) => {
    setErrMsg('')
    try {
      const res = await fetchDemoState({ role, childId: cid, ownerPreview: ownPrev })
      setDemoData(res)
    } catch (e) {
      setErrMsg(e.message)
    }
  }

  useEffect(() => {
    if (!open || !s.profile?.demo) return
    loadRole(activeStep.role, childId, ownerPreview)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stepIdx, childId, ownerPreview])

  if (!s.profile?.demo) return null

  const jumpToStep = (idx) => {
    const st = STEPS[idx]
    setStepIdx(idx)
    switchRole(set, st.role, st.route)
  }

  const doStudentSubmit = async () => {
    setBusy(true)
    try {
      await postDemoStudentSubmit({
        studentId: 'stu-asel',
        recordId: 'drec-asel-d4',
        codeSample: 's = 0\nfor i in range(1, 6):\n    s += i\nprint(s)',
        companionResetUsed: true,
      })
      toast('Демо тапсырма тапсырылды! Енді Мұғалім кезеңіне өтіңіз.', '📤', 'success')
      await loadRole('student', 'stu-asel')
    } catch (e) {
      toast(e.message, '⚠️')
    } finally { setBusy(false) }
  }

  const doTeacherAction = async (action) => {
    setBusy(true)
    try {
      const r = await postDemoTeacherGrade({
        recordId: 'drec-asel-d4',
        action,
        quizPoints: 3,
        practicePoints: 3,
        studentFeedback: action === 'return'
          ? 'range(1, 6) шекарасын тағы бір рет тексеріп, қайта жіберіңіз.'
          : 'Тамаша! Дескриптор бойынша 6/7 балл жинадың.',
        parentFeedback: 'Әсел Python циклі бойынша 6/7 балл алды (Демо).',
      })
      toast(action === 'return' ? 'Тапсырма қайта өңдеуге жіберілді (Демо)' : `Баға жарияланды: ${r.record.totalPoints}/7 (Оқушы мен Ата-ана журналы жаңарды!)`, '✅', 'success')
      await loadRole('teacher')
    } catch (e) {
      toast(e.message, '⚠️')
    } finally { setBusy(false) }
  }

  const doParentPraise = async () => {
    setBusy(true)
    try {
      await postDemoParentPraise({ studentId: childId, message: praiseText })
      toast('Демо-мадақтау оқушының қоңыраушасына жіберілді (0 сыртқы SMS/WhatsApp)', '💛', 'success')
      await loadRole('parent', childId)
    } catch (e) {
      setErrMsg(e.message)
      toast(e.message, '🔒')
    } finally { setBusy(false) }
  }

  const doAdminDraft = async () => {
    setBusy(true)
    try {
      await postDemoAdminDraft({ title: draftTitle, body: 'Бұл тек демо кеңістіктегі хабарландыру жобасы.' })
      toast('Демо хабарландыру жобасы сақталды (нақты мектепке әсер етпейді)', '📢', 'success')
      await loadRole('admin', childId, ownerPreview)
    } catch (e) {
      toast(e.message, '⚠️')
    } finally { setBusy(false) }
  }

  const doReset = async () => {
    setBusy(true)
    try {
      await resetDemo(set, s.profile)
      setStepIdx(0)
      setChildId('stu-asel')
      toast('Демо кеңістік бастапқы күйіне қайтарылды (нақты деректер өзгермеді)', '✨', 'success')
      await loadRole('student', 'stu-asel')
    } finally { setBusy(false) }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] bg-slate-900/35 backdrop-blur-[2px] flex justify-end"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}
        >
          <motion.aside
            role="dialog" aria-label="5 минуттық демонстрация сценарийі"
            initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="w-full max-w-[460px] h-full bg-white shadow-2xl border-l border-[var(--border-strong)] flex flex-col overflow-hidden"
          >
            {/* Тақырып */}
            <div className="p-4 border-b border-[var(--border)] bg-sky-50/70 flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-extrabold border border-sky-200">
                  <Sparkles size={12} /> ДЕМО · ҮЛГІ ДЕРЕКТЕР · ОҚШАУЛАНҒАН
                </div>
                <h2 className="text-base font-black text-[var(--ink)] mt-1">5 минуттық мұғалім демонстрациясы</h2>
                <p className="text-xs text-[var(--ink-2)]">Нақты аккаунттарға, журналға, WhatsApp-қа және AI бюджетіне әсер етпейді.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Жабу" className="w-10 h-10 rounded-full hover:bg-white grid place-items-center shrink-0">
                <X size={20} />
              </button>
            </div>

            {/* 5 қадам навигациясы */}
            <div className="px-4 py-2.5 border-b border-[var(--border)] flex gap-1.5 overflow-x-auto no-scrollbar bg-slate-50/70">
              {STEPS.map((st, idx) => (
                <button
                  key={st.id} type="button" onClick={() => jumpToStep(idx)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${stepIdx === idx ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'}`}
                >
                  {st.n}-қадам
                </button>
              ))}
            </div>

            {/* Негізгі мазмұн */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-black text-sky-950">
                  <activeStep.icon size={18} className="text-sky-600" />
                  <span>{activeStep.n}. {activeStep.title}</span>
                </div>
                <button
                  type="button" onClick={() => switchRole(set, activeStep.role, activeStep.route)}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-700 hover:underline"
                >
                  Сәйкес бетті ашу (#/{activeStep.route}) <ArrowRight size={13} />
                </button>
              </div>

              {errMsg && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-800 flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" /> <span>{errMsg}</span>
                </div>
              )}

              {/* 1-ҚАДАМ: ОҚУШЫ */}
              {stepIdx === 0 && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <b>Баяндаушы сөзі:</b> «Оқушы QR арқылы D4 сабағына кіреді, Python терминалын ашады, Ayala көмекшісінен 2 минут сергіту алады және тапсырманы тапсырады.»
                  </p>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <div className="font-extrabold text-slate-900">Үлгі сынып коды: <code className="text-sky-700">DMO8A4</code></div>
                    <div className="text-slate-600">Оқушы: Әсел Нұрлан (Үлгі) · 8 «А» сыныбы · D4 `for` циклі</div>
                  </div>
                  <button
                    type="button" disabled={busy} onClick={doStudentSubmit}
                    className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Play size={16} /> Үлгі тапсырманы тапсыру (2 мин сергітумен)
                  </button>
                  <button type="button" onClick={() => jumpToStep(1)} className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">
                    Келесі: 2-қадам — Мұғалім бағалауы →
                  </button>
                </div>
              )}

              {/* 2-ҚАДАМ: МҰҒАЛІМ */}
              {stepIdx === 1 && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <b>Баяндаушы сөзі:</b> «Мұғалім рөліне бір басумен ауысамыз. Мұнда күтудегі, кешіккен және қайтарылған жұмыстар бөлек көрінеді. Әселдің жұмысын дескриптормен 6/7 бағалап жариялайық.»
                  </p>
                  {demoData?.records?.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <b className="text-slate-900">{r.studentName} · {r.lessonCode}</b>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                          r.status === 'published' ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'late' ? 'bg-amber-100 text-amber-900'
                              : r.status === 'returned' ? 'bg-rose-100 text-rose-800'
                                : 'bg-sky-100 text-sky-900'
                        }`}>
                          {r.status === 'published' ? `Жарияланды (${r.totalPoints}/7)`
                            : r.status === 'late' ? 'Кешігіп тапсырылды'
                              : r.status === 'returned' ? 'Қайтарылды'
                                : 'Тексеруді күтуде'}
                        </span>
                      </div>
                      <div className="text-slate-600">{r.topic}</div>
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button" disabled={busy} onClick={() => doTeacherAction('publish')}
                      className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 size={15} /> Бағалап жариялау (6/7)
                    </button>
                    <button
                      type="button" disabled={busy} onClick={() => doTeacherAction('return')}
                      className="min-h-[44px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-extrabold"
                    >
                      Қайта өңдеуге қайтару
                    </button>
                  </div>
                  <button type="button" onClick={() => jumpToStep(2)} className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">
                    Келесі: 3-қадам — Ата-ана журналы →
                  </button>
                </div>
              )}

              {/* 3-ҚАДАМ: АТА-АНА */}
              {stepIdx === 2 && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <b>Баяндаушы сөзі:</b> «Ата-ана тек расталған балаларының жарияланған бағасын және оқушы рұқсатпен бөліскен сұрағын ғана көреді. Демо-мадақтау жіберейік.»
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(demoData?.verifiedChildren || []).map((c) => (
                      <button
                        key={c.id} type="button" onClick={() => setChildId(c.id)}
                        className={`px-3 py-1.5 rounded-xl font-extrabold border ${childId === c.id ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-700 border-slate-300'}`}
                      >
                        {c.name} ({c.grade}-сынып)
                      </button>
                    ))}
                    <button
                      type="button" onClick={() => loadRole('parent', 'stu-sanzhar')}
                      className="px-3 py-1.5 rounded-xl font-bold border border-rose-200 bg-rose-50 text-rose-700 inline-flex items-center gap-1"
                    >
                      <Lock size={12} /> Санжар (тоқтатылған)
                    </button>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 space-y-1">
                    <div className="font-extrabold text-emerald-950">Жарияланған бағалар ({demoData?.publishedGrades?.length || 0})</div>
                    {(demoData?.publishedGrades || []).map((g) => (
                      <div key={g.id} className="text-slate-800">• <b>{g.lessonCode}</b>: {g.totalPoints}/{g.maxPoints} балл — {g.parentFeedback || g.studentFeedback}</div>
                    ))}
                  </div>
                  {demoData?.sharedActivityOnly?.length > 0 && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 space-y-1">
                      <div className="font-extrabold text-indigo-950">Рұқсатпен бөлісілген оқу сұрағы (жеке күнделік жасырын)</div>
                      {demoData.sharedActivityOnly.map((q) => <div key={q.id} className="text-slate-800">«{q.question}»</div>)}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={praiseText} onChange={(e) => setPraiseText(e.target.value)}
                      aria-label="Ата-ана мадақтауы"
                      className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <button
                      type="button" disabled={busy} onClick={doParentPraise}
                      className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center gap-1"
                    >
                      <Heart size={14} /> Жіберу
                    </button>
                  </div>
                  <button type="button" onClick={() => jumpToStep(3)} className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">
                    Келесі: 4-қадам — Оқушы қоңыраушасы мен марапат →
                  </button>
                </div>
              )}

              {/* 4-ҚАДАМ: ОҚУШЫ ҚОҢЫРАУША + СЕРТИФИКАТ */}
              {stepIdx === 3 && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <b>Баяндаушы сөзі:</b> «Оқушыға қайта оралғанда мұғалім жариялаған 6/7 баға, ата-ананың мадақтауы және ҮЛГІ сертификаты бірден көрінеді.»
                  </p>
                  <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 space-y-1.5">
                    <div className="font-extrabold text-sky-950 flex items-center gap-1.5"><Bell size={14} /> Демо қоңырауша ({demoData?.notifications?.length || 0})</div>
                    {(demoData?.notifications || []).slice(0, 4).map((n) => (
                      <div key={n.id} className="bg-white rounded-lg px-2.5 py-1.5 border border-sky-100">
                        <div className="font-bold text-slate-900">{n.title}</div>
                        <div className="text-slate-600">{n.preview}</div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-1.5">
                    <div className="font-extrabold text-amber-950 flex items-center gap-1.5"><Award size={14} /> Үлгі сертификаттар ({demoData?.certificates?.length || 0})</div>
                    {(demoData?.certificates || []).length === 0 ? (
                      <div className="text-amber-900">2-қадамда D4 бағасын 6/7 етіп жарияласаңыз, D4 ҮЛГІ сертификаты осында бірден ашылады!</div>
                    ) : (
                      demoData.certificates.map((c) => (
                        <div key={c.id} className="bg-white rounded-lg px-2.5 py-2 border border-amber-200">
                          <div className="font-black text-slate-900">{c.title} · {c.scoreLabel}</div>
                          <div className="text-[11px] font-extrabold text-amber-700">Таңба: {c.watermark}</div>
                        </div>
                      ))
                    )}
                  </div>
                  <button type="button" onClick={() => jumpToStep(4)} className="w-full min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">
                    Келесі: 5-қадам — Мектеп әкімшісі →
                  </button>
                </div>
              )}

              {/* 5-ҚАДАМ: ӘКІМШІ */}
              {stepIdx === 4 && (
                <div className="space-y-3 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <b>Баяндаушы сөзі:</b> «Мектеп әкімшісі сыныптар жиынтығын, аудитті және құпиялылық шекарасын көреді. Демо хабарландыру жобасы нақты мектепке жіберілмейді.»
                  </p>
                  {demoData?.summary && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5"><div className="text-emerald-800 font-bold">Жарияланды</div><div className="text-lg font-black text-emerald-950">{demoData.summary.publishedCount}</div></div>
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5"><div className="text-amber-800 font-bold">Кешіккен / Қайтарылған</div><div className="text-lg font-black text-amber-950">{demoData.summary.lateCount} / {demoData.summary.returnedCount}</div></div>
                    </div>
                  )}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-slate-700 font-semibold">
                    🛡️ {demoData?.summary?.privacyGuarantee}
                  </div>
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input type="checkbox" checked={ownerPreview} onChange={(e) => setOwnerPreview(e.target.checked)} />
                    Симуляцияланған Owner-Media күйін көрсету (0 ақылы сұрау)
                  </label>
                  {demoData?.simulatedMediaStatus && (
                    <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 space-y-1 text-indigo-950">
                      <div className="font-extrabold">Симуляцияланған медиа күйі · {demoData.simulatedMediaStatus.canonicalOrigin}</div>
                      <div>Кэштелген сабақтар: {demoData.simulatedMediaStatus.cachedLessonsReady}/6 · Ақылы сұрау: {demoData.simulatedMediaStatus.paidProviderCalls}</div>
                      <div className="text-[11px] text-indigo-800">{demoData.simulatedMediaStatus.note}</div>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} aria-label="Демо хабарландыру" className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold" />
                    <button type="button" disabled={busy} onClick={doAdminDraft} className="min-h-[40px] px-3 rounded-xl bg-indigo-600 text-white font-extrabold inline-flex items-center gap-1">
                      <Send size={13} /> Жоба
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Төменгі Reset жолағы */}
            <div className="p-3.5 border-t border-[var(--border)] bg-slate-50 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600">
                Қалпына келтірулер: {demoData?.resetCount ?? 0} · Ақылы сұрау: 0
              </span>
              <button
                type="button" disabled={busy} onClick={doReset}
                className="min-h-[38px] px-3.5 rounded-xl bg-white border border-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Демоны тазарту (Reset)
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

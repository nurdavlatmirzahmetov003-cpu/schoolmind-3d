// 6 бекітілген ҚМЖ (D1–D6) қарау/жүктеу терезесі және «Алматыкітап» оқулықтарының бетке тікелей навигациясы
import { useState } from 'react'
import { BookOpen, Download, ExternalLink, FileText, Eye, Clock, CheckCircle2, Presentation, Image as ImageIcon } from 'lucide-react'
import { CLASS_PLANS } from '../lesson/classPlans'
import { BOOKS, firstPage, bookUrl } from '../lesson/books'
import { FEATURED_LESSONS, LESSON_MATERIALS } from '../lib/kazakh'
import { Modal } from './ui'
import { SectionBlock, StatusPill } from './AyalaDashboardKit'
import { uiSound } from '../lib/fx'

export const QMJ_DOCX = {
  'g2-internet': '/qmj/D1_2-synyp_QMJ.docx',
  'g3-netiquette': '/qmj/D2_3-synyp_QMJ.docx',
  'g6-ai-ethics': '/qmj/D3_6-synyp_QMJ.docx',
  'g8-for': '/qmj/D4_8-synyp_QMJ.docx',
  'g10-sort-algos': '/qmj/D5_10-synyp_QMJ.docx',
  'g11-ml': '/qmj/D6_11-synyp_QMJ.docx',
}

export function pageRangeOf(ref = '') {
  const m = String(ref).match(/(\d+)\s*[–-]\s*(\d+)\s*-?бет/)
  if (m) {
    const a = Number(m[1]), b = Number(m[2])
    const out = []
    for (let p = a; p <= Math.min(b, a + 7); p++) out.push(p)
    return out
  }
  const one = firstPage(ref)
  return one ? [one] : []
}

export function QmjViewerModal({ lessonId, onClose }) {
  const plan = lessonId ? CLASS_PLANS[lessonId] : null
  const book = plan?.textbook?.bookId ? BOOKS[plan.textbook.bookId] : null
  const startPg = firstPage(plan?.textbook?.ref || '') || 1
  const pages = pageRangeOf(plan?.textbook?.ref || '')
  const [customPage, setCustomPage] = useState(String(startPg))
  const mat = lessonId ? LESSON_MATERIALS[lessonId] : null
  const docxUrl = lessonId ? QMJ_DOCX[lessonId] : null

  if (!plan) return null

  const openBookAt = (pg) => {
    const u = bookUrl(plan.textbook?.bookId, Number(pg) || startPg)
    if (u) window.open(u, '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal open={!!plan} onClose={onClose} wide title={`ҚМЖ · ${plan.code} · ${plan.grade}-сынып — ${plan.topic}`}>
      <div className="space-y-4 text-[14px] text-[var(--ink)]">
        {/* Жоғарғы әрекеттер */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border)]">
          {docxUrl && (
            <a href={docxUrl} download={`${plan.code}_${plan.grade}-synyp_QMJ.docx`} onClick={() => uiSound('pop')} className="btn btn-primary btn-sm">
              <Download size={15} /> ҚМЖ жүктеу (.docx)
            </a>
          )}
          {book && (
            <a href={bookUrl(plan.textbook.bookId, startPg)} target="_blank" rel="noopener noreferrer" onClick={() => uiSound('open')} className="btn btn-soft btn-sm">
              <BookOpen size={15} /> Алматыкітап ({startPg}-бетті ашу) <ExternalLink size={13} />
            </a>
          )}
          {mat?.pdf && (
            <a href={mat.pdf} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
              <Presentation size={15} /> Презентация (10 слайд)
            </a>
          )}
          {mat?.img && (
            <a href={mat.img} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
              <ImageIcon size={15} /> Инфографика
            </a>
          )}
        </div>

        {/* Төлқұжат кестесі */}
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-white border border-[var(--border)]">
            <div className="text-xs font-bold text-[var(--muted)]">Пән · Тоқсан · Бөлім</div>
            <div className="font-extrabold mt-0.5">{plan.subject} · {plan.term}</div>
            <div className="text-[13px] text-[var(--ink-2)] mt-0.5">{plan.section}</div>
          </div>
          <div className="p-3 rounded-2xl bg-white border border-[var(--border)]">
            <div className="text-xs font-bold text-[var(--muted)]">Уақыт бөлінісі (45 мин)</div>
            <div className="font-extrabold mt-0.5 flex items-center gap-1.5">
              <Clock size={15} className="text-[var(--primary)]" />
              {plan.ayalaMin || 25} мин Ayala AI + {plan.teacherMin || 20} мин мұғалім & оқулық
            </div>
            <div className="text-[13px] text-[var(--ink-2)] mt-0.5">
              ОМ: {(plan.objectives || []).map(o => (typeof o === 'string' ? o : `${o.code || ''} ${o.text || ''}`.trim())).join('; ')}
            </div>
          </div>
        </div>

        {/* Алматыкітап оқулығы — бетке тікелей навигация */}
        {book && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-emerald-800">📗 «АЛМАТЫКІТАП» ОҚУЛЫҒЫ · {plan.textbook.ref}</div>
                <div className="font-extrabold text-[15px] text-slate-900 mt-0.5">{book.title}</div>
                <div className="text-xs text-slate-600">{book.authors} · {book.year}</div>
              </div>
              <a href={book.pdf} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white border-0">
                <Download size={14} /> Оқулық PDF ашу
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-extrabold text-emerald-900 mr-1">Бетке тікелей өту:</span>
              {pages.map(pg => (
                <a
                  key={pg}
                  href={bookUrl(plan.textbook.bookId, pg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-extrabold hover:bg-emerald-600 hover:text-white transition"
                >
                  {pg}-бет
                </a>
              ))}
              <form
                className="inline-flex items-center gap-1 ml-auto"
                onSubmit={(e) => { e.preventDefault(); openBookAt(customPage) }}
              >
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={customPage}
                  onChange={e => setCustomPage(e.target.value)}
                  aria-label="Оқулық бет нөмірі"
                  className="w-16 h-8 px-2 rounded-xl border border-emerald-300 bg-white text-xs font-bold text-center"
                />
                <button type="submit" className="h-8 px-2.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold">
                  Бетке өту →
                </button>
              </form>
            </div>
          </div>
        )}

        {/* 13 кезең кестесі */}
        <div className="rounded-2xl border border-[var(--border)] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[var(--surface-raised)] border-b border-[var(--border)] font-extrabold text-[14px]">
            Сабақ барысы (13 кезең · 45 минут)
          </div>
          <div className="max-h-[300px] overflow-y-auto divide-y divide-[var(--border)]">
            {(plan.stages || []).map((st, idx) => (
              <div key={st.id || idx} className="p-3 bg-white flex flex-col sm:flex-row sm:items-start gap-2">
                <span className="shrink-0 inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[var(--primary-soft)] text-[var(--primary-soft-ink)]">
                  {idx + 1}. {st.startMin}–{st.endMin} мин
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold text-[13.5px] flex flex-wrap items-center gap-2">
                    <span>{st.label}</span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${st.mode === 'ayala' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>
                      {st.mode === 'ayala' ? 'Ayala AI' : 'Мұғалім / Оқулық'}
                    </span>
                  </div>
                  {st.learnerPrompt && <p className="text-xs text-[var(--ink-2)] mt-1 mb-0">{st.learnerPrompt}</p>}
                  {st.teacherCue && <p className="text-xs text-emerald-800 mt-0.5 mb-0 font-semibold">Мұғалім бағыты: {st.teacherCue}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Дескрипторлар */}
        {Array.isArray(plan.rubric) && plan.rubric.length > 0 && (
          <div className="rounded-2xl border border-[var(--border)] p-3.5 bg-white space-y-2">
            <div className="font-extrabold text-[14px] flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-emerald-600" /> Бағалау критерийлері мен дескрипторлар
            </div>
            <div className="grid gap-1.5">
              {plan.rubric.map((r, i) => (
                <div key={r.id || i} className="text-xs p-2 rounded-xl bg-[var(--surface-raised)] flex justify-between gap-2">
                  <span><b>{r.criterion || r.title || `Критерий ${i + 1}`}:</b> {r.descriptor || r.desc || ''}</span>
                  <span className="shrink-0 font-extrabold text-[var(--primary-strong)]">{r.max ?? r.points ?? 1} балл</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

export function QmjAndBooksShelf({ onViewQmj }) {
  const [pageInputs, setPageInputs] = useState({})

  return (
    <SectionBlock
      title="6 ҚМЖ және «Алматыкітап» оқулықтары"
      subtitle="Қысқа мерзімді сабақ жоспарларын (Word .docx) қарап/жүктеп алыңыз және әр сыныптың оқулығын дәл тақырып бетінен ашыңыз"
      icon={<BookOpen size={20} />}
      badge={<StatusPill tone="emerald">2, 3, 6, 8, 10, 11-сынып</StatusPill>}
      action={
        <a href="/qmj/All_6_QMJ_Ayala_AI.docx" download="All_6_QMJ_Ayala_AI.docx" onClick={() => uiSound('pop')} className="btn btn-primary btn-sm">
          <Download size={15} /> Барлық 6 ҚМЖ (.docx)
        </a>
      }
    >
      <div className="grid md:grid-cols-2 gap-4">
        {FEATURED_LESSONS.map(f => {
          const plan = CLASS_PLANS[f.id]
          const book = plan?.textbook?.bookId ? BOOKS[plan.textbook.bookId] : null
          const startPg = firstPage(plan?.textbook?.ref || f.textbookRef) || 1
          const curPg = pageInputs[f.id] ?? String(startPg)
          const pages = pageRangeOf(plan?.textbook?.ref || f.textbookRef)
          const docxUrl = QMJ_DOCX[f.id]
          const mat = LESSON_MATERIALS[f.id]

          return (
            <article key={f.id} className="rounded-[22px] border-[1.5px] border-[var(--border)] bg-white p-4 flex flex-col gap-3 shadow-xs hover:border-[var(--border-strong)] transition">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--primary-soft)] text-[var(--primary-soft-ink)] text-xs font-extrabold">
                      {f.code} · {f.grade}-сынып
                    </span>
                    <span className="text-xs font-bold text-[var(--muted)]">{f.term} · {f.subject}</span>
                  </div>
                  <h3 className="text-[16px] font-extrabold text-[var(--ink)] mt-1 mb-0 leading-snug">{f.title}</h3>
                </div>
                <a href={`#/lessons/${f.id}/class`} className="btn btn-soft btn-sm shrink-0">Сабақ →</a>
              </div>

              {/* ҚМЖ әрекеттері */}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { uiSound('open'); onViewQmj?.(f.id) }} className="btn btn-primary btn-sm">
                  <Eye size={14} /> ҚМЖ қарау
                </button>
                {docxUrl && (
                  <a href={docxUrl} download={`${f.code}_${f.grade}-synyp_QMJ.docx`} onClick={() => uiSound('pop')} className="btn btn-soft btn-sm">
                    <FileText size={14} /> ҚМЖ (.docx)
                  </a>
                )}
                {mat?.pdf && (
                  <a href={mat.pdf} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
                    <Presentation size={14} /> Слайд PDF
                  </a>
                )}
              </div>

              {/* Алматыкітап оқулығы + бетке навигация */}
              {book && (
                <div className="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-3 space-y-2 mt-auto">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-emerald-800">📗 Алматыкітап · {plan?.textbook?.ref || f.textbookRef}</div>
                      <div className="text-[13px] font-bold text-slate-900 truncate" title={book.title}>{book.title}</div>
                    </div>
                    <a
                      href={book.pdf}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-extrabold hover:bg-emerald-600 hover:text-white transition"
                      title="Оқулықтың толық PDF файлын ашу/жүктеу"
                    >
                      <Download size={12} /> PDF
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={bookUrl(plan.textbook.bookId, startPg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => uiSound('open')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                    >
                      <BookOpen size={13} /> {startPg}-бетті ашу <ExternalLink size={12} />
                    </a>
                    {pages.slice(1, 4).map(pg => (
                      <a
                        key={pg}
                        href={bookUrl(plan.textbook.bookId, pg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-[11.5px] font-bold hover:border-emerald-500"
                      >
                        {pg}-б.
                      </a>
                    ))}
                    <form
                      className="inline-flex items-center gap-1 ml-auto"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const u = bookUrl(plan.textbook.bookId, Number(curPg) || startPg)
                        if (u) window.open(u, '_blank', 'noopener,noreferrer')
                      }}
                    >
                      <input
                        type="number"
                        min={1}
                        max={250}
                        value={curPg}
                        onChange={e => setPageInputs(prev => ({ ...prev, [f.id]: e.target.value }))}
                        aria-label={`${f.grade}-сынып оқулық беті`}
                        className="w-14 h-7 px-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-bold text-center"
                      />
                      <button type="submit" className="h-7 px-2 rounded-lg bg-emerald-800 text-white text-[11px] font-extrabold">
                        Өту
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </SectionBlock>
  )
}

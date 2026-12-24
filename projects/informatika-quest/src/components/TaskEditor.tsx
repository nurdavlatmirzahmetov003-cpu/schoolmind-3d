import { useState, type FormEvent } from 'react'
import { CalendarDays, Check, Flag } from 'lucide-react'
import Dialog from './Dialog'
import { isAndroid, plannerBridge } from '../planner/repository'
import { localDate, priorities, subjects, validateDraft, type PlannerTask, type TaskDraft } from '../planner/model'
import { usePlanner } from '../planner/usePlanner'

export default function TaskEditor({ task, date, onClose, onSaved }: { task?: PlannerTask; date?: string; onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState<TaskDraft>(task ?? { title: '', subject: 'Информатика', dueDate: date && date >= localDate() ? date : localDate(), priority: 'medium', notes: '' })
  const [error, setError] = useState<string | null>(null)
  const { save, busy } = usePlanner()
  function update<K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) { setDraft(d => ({ ...d, [key]: value })); setError(null) }
  async function submit(event: FormEvent) {
    event.preventDefault()
    const problem = validateDraft(draft, task?.dueDate)
    if (problem) { setError(problem); return }
    if (await save(draft, task?.id)) onSaved()
    else setError(usePlanner.getState().error)
  }
  async function chooseDate() {
    try { const result = await plannerBridge.pickDate({ date: draft.dueDate, minDate: task && task.dueDate < localDate() ? task.dueDate : localDate() }); if (!result.cancelled) update('dueDate', result.date) }
    catch { setError('Күнтізбе ашылмады. Қайта көріңіз.') }
  }
  return <Dialog title={task ? 'Тапсырманы өзгерту' : 'Жаңа тапсырма'} onClose={onClose} busy={busy}>
    <form onSubmit={submit} noValidate>
      <fieldset disabled={busy} className="editor-fields">
        <div className="field"><label htmlFor="task-title">Не істеу керек? <span>*</span></label><input id="task-title" autoFocus maxLength={120} placeholder="Мысалы, Python бойынша есеп шығару" value={draft.title} onChange={e => update('title', e.target.value)}/><small>{draft.title.length}/120</small></div>
        <div className="form-columns"><div className="field"><label htmlFor="task-subject">Пән</label><select id="task-subject" value={draft.subject} onChange={e => update('subject', e.target.value)}>{subjects.map(s => <option key={s}>{s}</option>)}</select></div><div className="field"><label htmlFor="task-date">Аяқтау күні</label>{isAndroid ? <button type="button" id="task-date" className="date-button" onClick={chooseDate}><CalendarDays size={17}/>{draft.dueDate}</button> : <input id="task-date" type="date" min={task && task.dueDate < localDate() ? task.dueDate : localDate()} value={draft.dueDate} onChange={e => update('dueDate', e.target.value)}/>}</div></div>
        <div className="field"><label><Flag size={14}/> Басымдық</label><div className="priority-options" role="group" aria-label="Басымдық">{(Object.keys(priorities) as TaskDraft['priority'][]).map(p => <button className={`priority-option ${p} ${draft.priority === p ? 'selected' : ''}`} aria-pressed={draft.priority === p} key={p} type="button" onClick={() => update('priority', p)}><i/>{priorities[p]}</button>)}</div></div>
        <div className="field"><label htmlFor="task-notes">Ескертпе <small>міндетті емес</small></label><textarea id="task-notes" rows={3} maxLength={2000} placeholder="Сілтеме, жоспар немесе есте сақтайтын ой…" value={draft.notes} onChange={e => update('notes', e.target.value)}/></div>
      </fieldset>
      {error && <p className="error-banner" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="secondary" type="button" disabled={busy} onClick={onClose}>Болдырмау</button><button className="primary" disabled={busy}><Check size={17}/>{busy ? 'Сақталуда…' : 'Сақтау'}</button></div>
    </form>
  </Dialog>
}

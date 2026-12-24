import { CalendarDays, Check, Pencil, Trash2 } from 'lucide-react'
import { dateLabel, localDate, priorities, type PlannerTask } from '../planner/model'
import { usePlanner } from '../planner/usePlanner'

export default function PlannerTaskRow({ task, onEdit, onDelete }: { task: PlannerTask; onEdit?: () => void; onDelete?: () => void }) {
  const { toggle, busy } = usePlanner()
  const overdue = !task.completed && task.dueDate < localDate()
  return <article className={`planner-task ${task.completed ? 'completed' : ''}`}>
    <button className="task-check" aria-label={`${task.title}: ${task.completed ? 'Орындалмады деп белгілеу' : 'Орындалды деп белгілеу'}`} aria-pressed={task.completed} disabled={busy} onClick={() => void toggle(task.id)}>{task.completed && <Check size={15}/>}</button>
    <div className="planner-task-content"><h3>{task.title}</h3><div className="task-meta"><span className="subject-tag">{task.subject}</span><span className={overdue ? 'overdue' : ''}><CalendarDays size={13}/>{dateLabel(task.dueDate)}{overdue ? ' · мерзімі өтті' : ''}</span><span className={`priority-tag ${task.priority}`}><i/>{priorities[task.priority]}</span></div>{task.notes && <p className="task-notes">{task.notes}</p>}</div>
    <div className="task-row-actions">{onEdit && <button className="icon-btn" disabled={busy} aria-label={`${task.title}: Өзгерту`} onClick={onEdit}><Pencil size={16}/></button>}{onDelete && <button className="icon-btn delete-action" disabled={busy} aria-label={`${task.title}: Өшіру`} onClick={onDelete}><Trash2 size={16}/></button>}</div>
  </article>
}

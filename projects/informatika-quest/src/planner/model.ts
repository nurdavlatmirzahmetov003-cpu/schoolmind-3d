export interface PlannerTask {
  id: string
  title: string
  subject: string
  dueDate: string
  priority: 'high' | 'medium' | 'low'
  completed: boolean
  notes: string
  createdAt: string
  completedAt: string | null
}
export type TaskDraft = Pick<PlannerTask, 'title' | 'subject' | 'dueDate' | 'priority' | 'notes'>
export const subjects = ['Информатика', 'Математика', 'Қазақ тілі', 'Ағылшын тілі', 'Физика', 'Басқа']
export const priorities = { high: 'Жоғары', medium: 'Орташа', low: 'Төмен' }
export const months = ['қаңтар','ақпан','наурыз','сәуір','мамыр','маусым','шілде','тамыз','қыркүйек','қазан','қараша','желтоқсан']
export const weekdays = ['Жс','Дс','Сс','Ср','Бс','Жм','Сб']
export function kazakhDate(date = new Date(), withWeekday = false): string { return `${date.getDate()} ${months[date.getMonth()]}${withWeekday ? `, ${weekdays[date.getDay()]}` : ''}` }
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function dateLabel(value: string): string {
  if (value === localDate()) return 'Бүгін'
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)
  if (value === localDate(tomorrow)) return 'Ертең'
  return kazakhDate(new Date(`${value}T12:00:00`))
}
export function validateDraft(draft: TaskDraft, originalDate?: string): string | null {
  if (!draft.title.trim() || draft.title.trim().length > 120) return 'Тапсырма атауын 1–120 таңбамен жазыңыз.'
  if (!subjects.includes(draft.subject)) return 'Пәнді таңдаңыз.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate) || Number.isNaN(new Date(`${draft.dueDate}T12:00:00`).getTime()) || localDate(new Date(`${draft.dueDate}T12:00:00`)) !== draft.dueDate) return 'Жарамды күнді таңдаңыз.'
  if (draft.dueDate < localDate() && draft.dueDate !== originalDate) return 'Жаңа тапсырмаға өткен күнді таңдауға болмайды.'
  if (!(draft.priority in priorities)) return 'Басымдықты таңдаңыз.'
  if (draft.notes.length > 2000) return 'Ескертпе 2000 таңбадан аспауы керек.'
  return null
}

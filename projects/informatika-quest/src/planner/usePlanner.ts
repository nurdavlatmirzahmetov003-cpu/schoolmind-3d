import { create } from 'zustand'
import { plannerRepository } from './repository'
import { validateDraft, type PlannerTask, type TaskDraft } from './model'

interface PlannerState {
  tasks: PlannerTask[]; ready: boolean; loading: boolean; busy: boolean; error: string | null
  load: () => Promise<void>
  save: (draft: TaskDraft, id?: string) => Promise<boolean>
  toggle: (id: string) => Promise<boolean>
  remove: (id: string) => Promise<PlannerTask | null>
  restore: (task: PlannerTask) => Promise<boolean>
}
const message = 'Деректерді сақтау мүмкін болмады. Қайта көріңіз.'
export const usePlanner = create<PlannerState>((set, get) => ({
  tasks: [], ready: false, loading: false, busy: false, error: null,
  load: async () => {
    if (get().loading || get().busy) return
    set({ loading: true, error: null })
    try { set({ tasks: await plannerRepository.list(), ready: true }) }
    catch { set({ error: 'Жоспар жүктелмеді. Қайта жүктеп көріңіз.' }) }
    finally { set({ loading: false }) }
  },
  save: async (draft, id) => {
    if (get().busy) return false
    if (get().loading) { set({ error: 'Жоспар жүктеліп жатыр. Бір сәттен кейін қайталаңыз.' }); return false }
    const previous = get().tasks.find(t => t.id === id)
    const error = validateDraft(draft, previous?.dueDate)
    if (error) { set({ error }); return false }
    if (id && !previous) { set({ error: 'Тапсырма табылмады. Тізімді жаңартыңыз.' }); return false }
    const task: PlannerTask = { ...draft, title: draft.title.trim(), notes: draft.notes.trim(), id: previous?.id ?? crypto.randomUUID(), createdAt: previous?.createdAt ?? new Date().toISOString(), completed: previous?.completed ?? false, completedAt: previous?.completedAt ?? null }
    set({ busy: true, error: null })
    try {
      await plannerRepository.save(task)
      set(s => ({ tasks: previous ? s.tasks.map(t => t.id === id ? task : t) : [...s.tasks, task] }))
      return true
    } catch { set({ error: message }); return false }
    finally { set({ busy: false }) }
  },
  toggle: async id => {
    const task = get().tasks.find(t => t.id === id)
    if (!task || get().busy) return false
    const changed = { ...task, completed: !task.completed, completedAt: task.completed ? null : new Date().toISOString() }
    set({ busy: true, error: null })
    try { await plannerRepository.save(changed); set(s => ({ tasks: s.tasks.map(t => t.id === id ? changed : t) })); return true }
    catch { set({ error: message }); return false }
    finally { set({ busy: false }) }
  },
  remove: async id => {
    const task = get().tasks.find(t => t.id === id)
    if (!task || get().busy) return null
    set({ busy: true, error: null })
    try { await plannerRepository.remove(id); set(s => ({ tasks: s.tasks.filter(t => t.id !== id) })); return task }
    catch { set({ error: message }); return null }
    finally { set({ busy: false }) }
  },
  restore: async task => {
    if (get().busy) return false
    set({ busy: true, error: null })
    try { await plannerRepository.save(task); set(s => ({ tasks: [...s.tasks.filter(t => t.id !== task.id), task] })); return true }
    catch { set({ error: message }); return false }
    finally { set({ busy: false }) }
  },
}))

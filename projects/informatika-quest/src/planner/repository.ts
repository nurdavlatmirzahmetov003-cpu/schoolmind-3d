import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import localforage from 'localforage'
import type { PlannerTask } from './model'
import { accountOwner } from '../auth/scope'

interface PlannerBridge {
  addListener(eventName: 'changed', listener: () => void): Promise<PluginListenerHandle>
  list(): Promise<{ tasks: PlannerTask[] }>
  save(options: { task: PlannerTask; restore?: boolean }): Promise<void>
  remove(options: { id: string }): Promise<void>
  pickDate(options: { date: string; minDate: string }): Promise<{ date: string; cancelled?: boolean }>
  openList(options?:{owner:string}): Promise<void>
}
export const plannerBridge = registerPlugin<PlannerBridge>('QuestPlanner')
export const isAndroid = Capacitor.getPlatform() === 'android'
const db = localforage.createInstance({ name: 'iq-student-planner', storeName: 'tasks' })
export const plannerRepository = {
  async list(): Promise<PlannerTask[]> {
    const owner=accountOwner(), prefix=owner==='demo'?'':`${owner}|`
    if (isAndroid) return (await plannerBridge.list()).tasks.filter(t=>prefix?t.id.startsWith(prefix):!t.id.includes('|')).map(t=>({...t,id:prefix?t.id.slice(prefix.length):t.id}))
    const tasks: PlannerTask[] = []
    await db.iterate<PlannerTask, void>(task => { if(prefix?task.id.startsWith(prefix):!task.id.includes('|')) tasks.push({...task,id:prefix?task.id.slice(prefix.length):task.id}) })
    return tasks
  },
  async save(task: PlannerTask,restore=false) {
    const prefix=accountOwner()==='demo'?'':`${accountOwner()}|`, scoped={...task,id:prefix+task.id}
    if (isAndroid) await plannerBridge.save({ task:scoped,restore })
    else await db.setItem(scoped.id, scoped)
  },
  async remove(id: string) {
    const scoped=(accountOwner()==='demo'?'':`${accountOwner()}|`)+id
    if (isAndroid) await plannerBridge.remove({ id:scoped })
    else await db.removeItem(scoped)
  },
}

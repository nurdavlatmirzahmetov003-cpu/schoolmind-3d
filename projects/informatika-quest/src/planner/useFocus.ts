import { create } from 'zustand'
import { persist } from 'zustand/middleware'
export interface FocusSession { id: string; completedAt: string; minutes: number; taskId: string | null }
interface FocusState {
  mode: 'focus' | 'break'; duration: number; remaining: number; deadline: number | null; taskId: string | null; sessions: FocusSession[]
  start: () => void; pause: () => void; reset: () => void; tick: () => boolean; selectMode: (mode: 'focus' | 'break') => void; setTask: (id: string | null) => void
}
export const useFocus = create<FocusState>()(persist((set,get)=>({
  mode:'focus',duration:25*60,remaining:25*60,deadline:null,taskId:null,sessions:[],
  start:()=>{const s=get();if(s.deadline===null)set({deadline:Date.now()+s.remaining*1000})},
  pause:()=>{const s=get();if(s.deadline!==null){get().tick();if(get().deadline!==null)set({remaining:Math.max(0,Math.ceil((s.deadline-Date.now())/1000)),deadline:null})}},
  reset:()=>set(s=>({remaining:s.duration,deadline:null})),
  selectMode:mode=>set({mode,duration:mode==='focus'?1500:300,remaining:mode==='focus'?1500:300,deadline:null}),
  setTask:taskId=>set({taskId}),
  tick:()=>{
    const s=get();if(s.deadline===null)return false
    const remaining=Math.max(0,Math.ceil((s.deadline-Date.now())/1000))
    if(remaining>0){set({remaining});return false}
    set({deadline:null,remaining:s.duration,sessions:s.mode==='focus'?[...s.sessions,{id:crypto.randomUUID(),completedAt:new Date(s.deadline).toISOString(),minutes:s.duration/60,taskId:s.taskId}]:s.sessions})
    return true
  },
}),{name:'iq-focus-v1'}))

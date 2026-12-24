import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import localforage from 'localforage'
import type { AppState, TaskResult } from '../types'
import { localDate } from '../planner/model'
import { useQuest } from '../quest/useQuest'

const initial: Pick<AppState,'student'|'results'|'reflections'|'gameResults'|'theme'|'sound'|'dailyDone'|'dailyDate'> = {
  student:{id:'student-1',fullName:'Айбар Нұрланұлы',className:'10 “А”',avatar:null,xp:0,streak:0},
  results:{},
  reflections:[],gameResults:[],theme:'light' as const,sound:true,dailyDone:false,dailyDate:''
}
export const useAppStore = create<AppState>()(persist((set,get)=>({
  ...initial, hydrated:false, setHydrated:(hydrated)=>set({hydrated}),
  updateProfile:(data)=>set(s=>({student:{...s.student,...data}})),
  completeTask:(result:TaskResult)=>{const previous=get().results[result.taskId],xp=previous?0:100+(result.score===10?50:0);useQuest.getState().record({id:`lesson:${result.taskId}:${result.completedAt}`,kind:'lesson',xp,correct:result.correct/2});set(s=>({results:{...s.results,[result.taskId]:result},student:{...s.student,xp:s.student.xp+xp}}))},
  addGameXP:(gameId)=>{ if(get().gameResults.some(x=>x.gameId===gameId)) return false; set(s=>({gameResults:[...s.gameResults,{gameId,xp:20,playedAt:new Date().toISOString()}],student:{...s.student,xp:s.student.xp+20}})); return true },
  submitReflection:(r)=>set(s=>({reflections:[...s.reflections,{...r,createdAt:new Date().toISOString()}],student:{...s.student,xp:s.student.xp+(s.reflections.length?0:10)}})),
  completeDaily:()=>{const today=localDate();if(!get().dailyDone||get().dailyDate!==today){useQuest.getState().record({id:`daily:${today}`,kind:'daily',xp:30,correct:3});set(s=>({dailyDone:true,dailyDate:today,student:{...s.student,xp:s.student.xp+30,streak:useQuest.getState().streak}}))}},
  toggleTheme:()=>set(s=>({theme:s.theme==='dark'?'light':'dark'})), toggleSound:()=>set(s=>({sound:!s.sound})),
  resetDemo:()=>set({...initial,hydrated:true})
}),{name:'informatika-quest-v1',storage:createJSONStorage(()=>localforage),partialize:(s)=>({student:s.student,results:s.results,reflections:s.reflections,gameResults:s.gameResults,theme:s.theme,sound:s.sound,dailyDone:s.dailyDone,dailyDate:s.dailyDate}),onRehydrateStorage:()=>state=>state?.setHydrated(true)}))

import type { TaskId, TaskResult } from '../types'
export const averageScore = (results: Partial<Record<TaskId,TaskResult>>) => { const a=Object.values(results); return a.length ? a.reduce((s,r)=>s+r.score,0)/a.length : 0 }
export const levelInfo = (score:number) => score >= 8 ? {number:3,name:'Жоғары деңгей',color:'#a679ff',next:'Ең жоғары деңгейге жеттіңіз!',progress:100} : score >= 4 ? {number:2,name:'Орта деңгей',color:'#24c8ff',next:`Жоғары деңгейге дейін ${(8-score).toFixed(1)} балл қалды`,progress:((score-4)/4)*100} : {number:1,name:'Төмен деңгей',color:'#ff785a',next:`Орта деңгейге дейін ${(4-score).toFixed(1)} балл қалды`,progress:(score/4)*100}
export const initials = (name:string) => name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()
export const prettyDate = (iso:string) => new Intl.DateTimeFormat('kk-KZ',{day:'numeric',month:'long',year:'numeric'}).format(new Date(iso))

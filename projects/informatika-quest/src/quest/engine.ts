export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
export const daysBetween = (a:string,b:string) => Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)
export interface Activity { id:string; kind:'lesson'|'game'|'daily'|'focus'|'review'; day:string; xp:number; correct:number; game?:string }
export interface ReviewItem { id:string; due:string; interval:number }
export interface Reward { id:string; title:string; coins:number; freeze:number; item?:string }
export interface QuestData { coins:number; activities:Activity[]; claims:Record<string,Reward>; streak:number; longest:number; lastStudy:string; freezes:number; owned:string[]; equipped:string; best:Record<string,number>; reviews:ReviewItem[]; league:boolean; goal:number }
export const initialQuest = ():QuestData => ({coins:0,activities:[],claims:{},streak:0,longest:0,lastStudy:'',freezes:0,owned:['sky'],equipped:'sky',best:{},reviews:[],league:false,goal:50})
export const wheelRewards:Reward[] = [
 {id:'coins20',title:'20 Quest монетасы',coins:20,freeze:0},
 {id:'coins40',title:'40 Quest монетасы',coins:40,freeze:0},
 {id:'freeze',title:'Стрик қорғағыш',coins:0,freeze:1},
 {id:'coins60',title:'60 Quest монетасы',coins:60,freeze:0},
 {id:'aurora',title:'Aurora аватар жақтауы',coins:0,freeze:0,item:'aurora'},
 {id:'coins30',title:'30 Quest монетасы',coins:30,freeze:0},
]
export function addActivity(state:QuestData, activity:Activity):QuestData {
 if(state.activities.some(a=>a.id===activity.id))return state
 const gap=state.lastStudy?daysBetween(state.lastStudy,activity.day):Infinity
 if(gap<0)return state
 const protect=gap===2&&state.freezes>0
 const streak=gap===0?state.streak:gap===1||protect?state.streak+1:1
 return {...state,activities:[...state.activities,activity],lastStudy:activity.day,streak,longest:Math.max(streak,state.longest),freezes:state.freezes-(protect?1:0)}
}
export function claimReward(state:QuestData,key:string,reward:Reward):QuestData {
 if(state.claims[key])return state
 const duplicate=reward.item&&state.owned.includes(reward.item)
 return {...state,coins:state.coins+reward.coins+(duplicate?25:0),freezes:state.freezes+reward.freeze,owned:reward.item&&!duplicate?[...state.owned,reward.item]:state.owned,claims:{...state.claims,[key]:duplicate?{...reward,title:reward.title+' · қайталанған зат үшін +25 монета',coins:25}:reward}}
}
export function dailyMissions(s:QuestData,day=dayKey()) {
 const a=s.activities.filter(x=>x.day===day)
 return [{id:'learn',title:'Білімге бір қадам',detail:'Сабақ, күн сынағы немесе қайталау аяқта',value:Math.min(1,a.filter(x=>['lesson','daily','review'].includes(x.kind)).length),target:1,to:'/map'},
 {id:'answers',title:'Ойыңды шыңда',detail:'5 сұраққа дұрыс жауап бер',value:Math.min(5,a.reduce((n,x)=>n+x.correct,0)),target:5,to:'/games'},
 {id:'focus',title:'Назарды жинақта',detail:'Бір фокус сессиясын аяқта',value:Math.min(1,a.filter(x=>x.kind==='focus').length),target:1,to:'/focus'}]
}
export function learningGoal(s:QuestData,day=dayKey()){return s.activities.filter(x=>x.day===day).some(x=>x.kind==='lesson'||x.kind==='daily'||x.kind==='focus'||x.correct>=3)}
export function currentStreak(s:QuestData,day=dayKey()){return s.lastStudy&&daysBetween(s.lastStudy,day)<=1?s.streak:0}
export function weekKey(day=dayKey()){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()-((d.getDay()+6)%7));return dayKey(d)}
export function reviewAnswer(state:QuestData,id:string,correct:boolean,day=dayKey()):QuestData {
 const old=state.reviews.find(x=>x.id===id),interval=correct?Math.min(30,(old?.interval??0)===0?1:(old!.interval*2)):1
 const due=new Date(day+'T12:00:00');due.setDate(due.getDate()+interval)
 return {...state,reviews:[...state.reviews.filter(x=>x.id!==id),{id,due:dayKey(due),interval}]}
}

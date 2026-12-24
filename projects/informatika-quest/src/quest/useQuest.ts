import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { addActivity, claimReward, dayKey, initialQuest, learningGoal, reviewAnswer, wheelRewards, type Activity, type QuestData, type Reward } from './engine'
import { accountOwner } from '../auth/scope'
interface QuestState extends QuestData {
 record:(event:Omit<Activity,'day'>)=>void; gameWin:(id:string,score:number,correct:number)=>number
 chest:()=>Reward|null; spin:()=>{index:number;reward:Reward}|null; buy:(id:string,cost:number)=>boolean; equip:(id:string)=>void
 review:(id:string,correct:boolean)=>void; addWrong:(ids:string[])=>void; settings:(data:Partial<Pick<QuestData,'league'|'goal'>>)=>void
}
export const useQuest=create<QuestState>()(persist((set,get)=>({
 ...initialQuest(),
 record:event=>set(s=>addActivity(s,{...event,day:dayKey()})),
 gameWin:(game,score,correct)=>{const today=dayKey(),id=`game:${game}:${today}`,s=get(),xp=s.activities.some(a=>a.id===id)?0:20;set({...addActivity(s,{id,kind:'game',day:today,xp,correct,game}),best:{...s.best,[game]:Math.max(score,s.best[game]??0)}});return xp},
 chest:()=>{const s=get(),day=dayKey(),key=`chest:${day}`;if(s.claims[key]||(!learningGoal(s)&&accountOwner()!=='demo'))return null;const consecutive=s.claims[`chest:${dayKey(new Date(Date.now()-86400000))}`];const reward={id:key,title:consecutive?'Күнделікті сандық · 35 монета':'Күнделікті сандық · 25 монета',coins:consecutive?35:25,freeze:0};set(claimReward(s,key,reward));return reward},
 spin:()=>{const s=get(),day=dayKey(),key=`wheel:${day}`;if(s.claims[key]||(!learningGoal(s)&&accountOwner()!=='demo'))return null;const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);const index=Math.floor(bytes[0]/4294967296*wheelRewards.length),reward=wheelRewards[index];set(claimReward(s,key,reward));return{index,reward:get().claims[key]}},
 buy:(id,cost)=>{const s=get();if(s.coins<cost||(id!=='freeze'&&s.owned.includes(id)))return false;set({coins:s.coins-cost,freezes:s.freezes+(id==='freeze'?1:0),owned:id==='freeze'?s.owned:[...s.owned,id]});return true},
 equip:id=>{if(get().owned.includes(id))set({equipped:id})},
 review:(id,correct)=>set(s=>reviewAnswer(s,id,correct)),
 addWrong:ids=>set(s=>({...s,reviews:[...s.reviews,...ids.filter(id=>!s.reviews.some(r=>r.id===id)).map(id=>({id,due:dayKey(),interval:0}))]})),
 settings:data=>set(data),
}),{name:'iq-quest-3'}))
export function questSnapshot(){const s=useQuest.getState();return Object.fromEntries(Object.keys(initialQuest()).map(k=>[k,s[k as keyof QuestData]])) as unknown as QuestData}
export async function withQuestLock<T>(action:(state:QuestState)=>T):Promise<T|null>{const owner=accountOwner();const perform=async()=>{await useQuest.persist.rehydrate();return owner===accountOwner()?action(useQuest.getState()):null};if(navigator.locks)return navigator.locks.request(`iq-rewards:${owner}`,perform);return perform()}
window.addEventListener('storage',event=>{if(event.key===`iq-quest-3:${accountOwner()}`)void useQuest.persist.rehydrate()})

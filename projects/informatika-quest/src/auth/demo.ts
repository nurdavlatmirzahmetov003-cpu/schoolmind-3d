import {tasks} from '../data/tasks'
import {dayKey,initialQuest,type Activity} from '../quest/engine'
import type {PlannerTask} from '../planner/model'
export function demoContent(){
 const today=dayKey(),date=(offset:number)=>{const d=new Date();d.setDate(d.getDate()+offset);return dayKey(d)},iso=(offset:number)=>`${date(offset)}T12:00:00.000Z`
 const activities:Activity[]=Array.from({length:7},(_,i)=>({id:`demo-study-${date(i-6)}`,day:date(i-6),kind:'lesson',xp:0,correct:5}))
 const sessions=Array.from({length:3},(_,i)=>({id:`demo-focus-${i}`,completedAt:iso(-i),minutes:25,taskId:null}))
 activities.push(...sessions.map((s,i)=>({id:s.id,day:date(-i),kind:'focus' as const,xp:30,correct:0})))
 const quest={...initialQuest(),coins:480,activities,streak:7,longest:7,lastStudy:today,freezes:2,owned:['sky','aurora','orbit','crown'],equipped:'aurora',best:{output:100,debug:80,cyber:100,binary:100,algorithm:100,terms:80},reviews:[{id:'p3',due:today,interval:1},{id:'d2',due:today,interval:1}]}
 const results=Object.fromEntries(tasks.map((t,i)=>[t.id,{taskId:t.id,score:i===1?8:10,correct:i===1?8:10,incorrect:i===1?2:0,completedAt:iso(-i)}]))
 const app={student:{id:'demo',fullName:'Айбар Нұрланұлы',className:'10 “А”',avatar:null,xp:900,streak:7},results,reflections:[{mood:'happy',clarity:5,rating:5,comment:'Бүгін алгоритм мен Python тақырыптарын қайталадым. Бұл — демо үлгі.',createdAt:iso(0)}],gameResults:[],dailyDone:false,dailyDate:''}
 const planner:PlannerTask[]=[['Python жобасын аяқтау','Информатика',0,'high',false],['Алгоритмдерді қайталау','Информатика',1,'medium',false],['Теңдеулерді шығару','Математика',2,'medium',false],['Ағылшынша 10 сөз үйрену','Ағылшын тілі',0,'low',true]].map(([title,subject,offset,priority,completed],i)=>({id:`demo-showcase-${i}`,title:String(title),subject:String(subject),dueDate:date(Number(offset)),priority:priority as PlannerTask['priority'],completed:Boolean(completed),notes:'Демо үлгі — өңдеп, орындап немесе өшіріп көруге болады.',createdAt:iso(-2),completedAt:completed?iso(0):null}))
 return{app,quest,planner,focus:{mode:'focus' as const,duration:1500,remaining:1500,deadline:null,taskId:null,sessions}}
}

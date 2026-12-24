import {create} from 'zustand'
import {classroomLogin,loginSampleQR} from '../classroom/repository'
import localforage from 'localforage'
import { useAppStore } from '../store/useAppStore'
import { useQuest, questSnapshot } from '../quest/useQuest'
import { initialQuest,dayKey } from '../quest/engine'
import {demoContent} from './demo'
import { useFocus } from '../planner/useFocus'
import { usePlanner } from '../planner/usePlanner'
import { plannerRepository } from '../planner/repository'
import { setAccountOwner,accountOwner } from './scope'
import { cloudAuth,cloudConfig,cloudSave,cloudLoad,refreshCloud,type CloudSession } from './firebase'
type Session={uid:string;name:string;email:string;kind:'demo'|'local'|'firebase';cloud?:CloudSession;role?:'teacher'|'student';classroomId?:string}
interface State {user:Session|null;ready:boolean;busy:boolean;error:string;syncStatus:string;loginQR:(token:string)=>Promise<void>;boot:()=>Promise<void>;demo:(refresh?:boolean)=>Promise<void>;authenticate:(email:string,password:string,name:string,register:boolean,importDemo:boolean)=>Promise<void>;logout:()=>Promise<void>;sync:(restore?:boolean)=>Promise<void>}
type LocalAccount={uid:string;email:string;name:string;salt:string;hash:string}
const db=localforage.createInstance({name:'iq-accounts-3'})
const bytesToHex=(bytes:ArrayBuffer|Uint8Array)=>Array.from(new Uint8Array(bytes)).map(b=>b.toString(16).padStart(2,'0')).join('')
async function passwordHash(password:string,salt:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return bytesToHex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:210000,hash:'SHA-256'},key,256))}
function appSnapshot(){const s=useAppStore.getState();return{student:s.student,results:s.results,reflections:s.reflections,gameResults:s.gameResults,dailyDone:s.dailyDone,dailyDate:s.dailyDate}}
function focusSnapshot(){const s=useFocus.getState();return{mode:s.mode,duration:s.duration,remaining:s.remaining,deadline:s.deadline,taskId:s.taskId,sessions:s.sessions}}
let loadedAccount=false
async function saveAccount(){if(loadedAccount)await db.setItem(`progress:${accountOwner()}`,{app:appSnapshot(),quest:questSnapshot(),focus:focusSnapshot()})}
async function activate(user:Session,importDemo=false,override?:any){
 await saveAccount();const inherited=importDemo?await db.getItem<any>('progress:demo'):null
 const oldOwner=accountOwner();setAccountOwner('demo');const demoTasks=importDemo?await plannerRepository.list():[];setAccountOwner(oldOwner)
 const data=override??await db.getItem<any>(`progress:${user.uid}`)??inherited
 loadedAccount=false;setAccountOwner(user.uid)
 useAppStore.setState(data?.app??{student:{id:user.uid,fullName:user.kind==='demo'?'Айбар Нұрланұлы':user.name,className:'Оқушы',avatar:null,xp:0,streak:0},results:{},reflections:[],gameResults:[],dailyDone:false,dailyDate:'',hydrated:true})
 useAppStore.setState(s=>({student:{...s.student,id:user.uid,fullName:data&&!inherited?s.student.fullName:user.kind==='demo'?s.student.fullName:user.name},hydrated:true}))
 useQuest.persist.setOptions({name:`iq-quest-3:${user.uid}`});useQuest.setState(data?.quest??initialQuest());useFocus.setState(data?.focus??{mode:'focus',duration:1500,remaining:1500,deadline:null,taskId:null,sessions:[]})
 usePlanner.setState({tasks:[],ready:false,loading:false,busy:false,error:null})
 for(const task of demoTasks)await plannerRepository.save(task,true)
 await usePlanner.getState().load()
 loadedAccount=true;await saveAccount();localStorage.setItem('iq-session-3',JSON.stringify(user));useSession.setState({user,error:'',busy:false})
}
let booting:Promise<void>|null=null
export const useSession=create<State>((set,get)=>({user:null,ready:false,busy:false,error:'',syncStatus:'',
 loginQR:async token=>{if(get().busy)return;set({busy:true,error:''});try{const c=await loginSampleQR(token);await activate({uid:c.uid,name:c.name,email:c.login,kind:'local',role:'student',classroomId:c.classroomId})}catch(e){set({busy:false,error:e instanceof Error?e.message:'QR арқылы кіру орындалмады.'})}},
 boot:()=>{if(booting)return booting;booting=(async()=>{try{await useAppStore.persist.rehydrate();if(!await db.getItem('progress:demo'))await db.setItem('progress:demo',{app:appSnapshot(),quest:questSnapshot(),focus:focusSnapshot()});localStorage.removeItem('iq-session-3')}catch{set({error:'Құрылғыдағы сақтау орны қолжетімсіз. Қайта көріңіз.'})}finally{set({user:null,ready:true})}})();return booting},
 demo:async(refresh=false)=>{if(get().busy)return;set({busy:true,error:''});try{if(refresh)await db.removeItem('showcase-3.1.1');await activate({uid:'demo',name:'Айбар Нұрланұлы',email:'',kind:'demo'});if(!await db.getItem('showcase-3.1.1')){const sample=demoContent(),a=useAppStore.getState(),q=useQuest.getState();useAppStore.setState({...sample.app,student:{...a.student,xp:Math.max(a.student.xp,900),streak:Math.max(a.student.streak,7)},results:{...sample.app.results,...a.results}});useQuest.setState({...sample.quest,...questSnapshot(),coins:Math.max(q.coins,480),owned:[...new Set([...q.owned,...sample.quest.owned])],best:{...sample.quest.best,...Object.fromEntries(Object.entries(q.best).filter(([id])=>id in sample.quest.best||id.startsWith('unity-')))},activities:[...sample.quest.activities.filter(x=>!q.activities.some(y=>y.id===x.id)),...q.activities],streak:Math.max(q.streak,7),longest:Math.max(q.longest,7),lastStudy:dayKey(),freezes:Math.max(q.freezes,2),reviews:q.reviews.length?q.reviews:sample.quest.reviews});useFocus.setState(sample.focus);for(const t of sample.planner)await plannerRepository.save(t,true);await usePlanner.getState().load();await saveAccount();await db.setItem('showcase-3.1.1',true)}}catch{set({busy:false,error:'Демо жүктелмеді. Қайта көріңіз.'})}},
 authenticate:async(email,password,name,register,importDemo)=>{if(get().busy)return;set({busy:true,error:''});try{
  email=email.trim().toLowerCase();if(!register){const classroom=await classroomLogin(email,password);if(classroom){await activate({uid:classroom.uid,name:classroom.name,email:classroom.login,kind:'local',role:classroom.role,classroomId:classroom.classroomId});return}}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Логин немесе email дұрыс емес. Басқа құрылғыда болсаңыз, мұғалімнің кіру файлын алдымен қосыңыз.');if(password.length<8)throw Error('Құпиясөз кемінде 8 таңба болсын.');if(register&&name.trim().length<2)throw Error('Атыңызды енгізіңіз.')
  if(cloudConfig()) {const cloud=await cloudAuth(email,password,register,name.trim());await activate({uid:cloud.uid,name:cloud.name,email,kind:'firebase',cloud},register&&importDemo)}
  else {const account=await db.getItem<LocalAccount>(`login:${email}`);if(register){if(account)throw Error('Бұл email осы құрылғыда тіркелген.');const salt=bytesToHex(crypto.getRandomValues(new Uint8Array(24)));const a={uid:'local-'+crypto.randomUUID(),email,name:name.trim(),salt,hash:await passwordHash(password,salt)};await db.setItem(`login:${email}`,a);await activate({uid:a.uid,email:a.email,name:a.name,kind:'local'},importDemo)}else{if(!account||await passwordHash(password,account.salt)!==account.hash)throw Error('Email немесе құпиясөз дұрыс емес.');await activate({uid:account.uid,email,name:account.name,kind:'local'})}}
 }catch(error){set({error:error instanceof Error?error.message:'Кіру мүмкін болмады.',busy:false})}},
 logout:async()=>{await saveAccount();localStorage.removeItem('iq-session-3');useFocus.getState().pause();set({user:null,error:'',syncStatus:''})},
 sync:async(restore=false)=>{const user=get().user;if(user?.kind!=='firebase'||!user.cloud){set({syncStatus:'Бұлтқа синхрондау үшін Firebase аккаунтымен кіріңіз.'});return}set({syncStatus:'Синхрондалып жатыр…',busy:true});try{const cloud=await refreshCloud(user.cloud),updated={...user,cloud};set({user:updated});localStorage.setItem('iq-session-3',JSON.stringify(updated));if(restore){const data=await cloudLoad(cloud);if(!data)throw Error('Бұлтта сақталған прогресс жоқ.');if(!data.app?.student||!Array.isArray(data.planner)||!data.quest)throw Error('Бұлттағы деректер форматы сәйкес емес.');await activate(updated,false,data);const existing=await plannerRepository.list();for(const t of existing)await plannerRepository.remove(t.id);for(const t of data.planner)await plannerRepository.save(t,true);await usePlanner.getState().load()}else{await saveAccount();await cloudSave(cloud,{app:appSnapshot(),quest:questSnapshot(),focus:focusSnapshot(),planner:await plannerRepository.list(),version:3})}set({syncStatus:restore?'Бұлттағы прогресс қалпына келді.':'Прогресс бұлтқа сақталды.',busy:false})}catch(e){set({syncStatus:e instanceof Error?e.message:'Синхрондау орындалмады.',busy:false})}},
}))

let saveQueue=Promise.resolve()
const cache=()=>{if(!loadedAccount)return;const owner=accountOwner(),data={app:appSnapshot(),quest:questSnapshot(),focus:focusSnapshot()};saveQueue=saveQueue.then(()=>db.setItem(`progress:${owner}`,data)).then(()=>{}).catch(()=>{})}
useAppStore.subscribe(cache);useQuest.subscribe(cache);useFocus.subscribe(cache)

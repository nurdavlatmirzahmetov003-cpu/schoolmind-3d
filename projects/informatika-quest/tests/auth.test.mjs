import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import {webcrypto} from 'node:crypto'
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto})
const entries=new Map(),storage=new Map()
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const store=`export function create(init){let state;const listeners=[];const set=x=>{state={...state,...(typeof x==='function'?x(state):x)};listeners.forEach(f=>f())};const get=()=>state;state=init(set,get);const use=()=>state;Object.assign(use,{getState:get,setState:set,subscribe:f=>listeners.push(f),persist:{rehydrate:async()=>{},setOptions:()=>{}}});return use}`
globalThis.__authTestEntries=entries
const dependencies={
 '../classroom/repository':url(`export const classroomLogin=async()=>null;export const loginSampleQR=async()=>{throw Error('QR missing')}`),
 'zustand':url(store),
 'localforage':url(`const db=globalThis.__authTestEntries;export default {createInstance:()=>({getItem:async k=>db.get(k)??null,setItem:async(k,v)=>db.set(k,structuredClone(v)),removeItem:async k=>db.delete(k)})}`),
 '../store/useAppStore':url(store+`;export const useAppStore=create(()=>({student:{id:'demo',fullName:'Demo',xp:0},results:{},reflections:[],gameResults:[],dailyDone:false,dailyDate:''}))`),
 '../quest/useQuest':url(store+`;export const useQuest=create(()=>({coins:0,activities:[],best:{}}));export const questSnapshot=()=>({...useQuest.getState()})`),
 '../quest/engine':url(`export const initialQuest=()=>({coins:0,activities:[],best:{}});export const dayKey=()=>''`),
 './demo':url(`export const demoContent=()=>{throw Error('Unexpected demo seed')}`),
 '../planner/useFocus':url(store+`;export const useFocus=create(()=>({sessions:[],deadline:null,pause:()=>{}}))`),
 '../planner/usePlanner':url(store+`;export const usePlanner=create(()=>({tasks:[],load:async()=>{}}))`),
 '../planner/repository':url(`export const plannerRepository={list:async()=>[],save:async()=>{},remove:async()=>{}}`),
 './scope':url(`let owner='demo';export const accountOwner=()=>owner;export const setAccountOwner=id=>{owner=id}`),
 './firebase':url(`export const cloudConfig=()=>null;export const cloudAuth=()=>{};export const cloudSave=()=>{};export const cloudLoad=()=>{};export const refreshCloud=()=>{}`),
}
let source=ts.transpileModule(fs.readFileSync('src/auth/session.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
for(const [name,target] of Object.entries(dependencies))source=source.replaceAll("'"+name+"'",JSON.stringify(target))
const launch=async n=>(await import(url(source)+'#'+n)).useSession
const demoProgress={app:{student:{id:'demo',fullName:'Demo',xp:900},results:{saved:true}},quest:{coins:480,best:{},activities:[]},focus:{sessions:[]}}
entries.set('progress:demo',structuredClone(demoProgress));entries.set('showcase-3.1.1',true)
localStorage.setItem('iq-session-3',JSON.stringify({uid:'demo',kind:'demo'}))
const session=await launch(1);await Promise.all([session.getState().boot(),session.getState().boot()])
assert.equal(session.getState().ready,true);assert.equal(session.getState().user,null)
assert.deepEqual(entries.get('progress:demo'),demoProgress)
await session.getState().demo();assert.equal(session.getState().user.kind,'demo')
await session.getState().logout();assert.equal(session.getState().user,null)
await session.getState().authenticate('qa@example.test','test-pass-123','Test',true,false)
assert.equal(session.getState().user.kind,'local');const uid=session.getState().user.uid
const account=entries.get('login:qa@example.test');assert.ok(account.hash);assert.equal(account.password,undefined)
await session.getState().logout()
await session.getState().authenticate('qa@example.test','wrong-pass','',false,false)
assert.equal(session.getState().user,null);assert.match(session.getState().error,/дұрыс емес/)
await session.getState().authenticate('qa@example.test','test-pass-123','',false,false)
assert.equal(session.getState().user.uid,uid)
const next=await launch(2);await next.getState().boot()
assert.equal(next.getState().user,null);assert.ok(entries.has('login:qa@example.test'));assert.ok(entries.has('progress:'+uid))
console.log('PASS: saved demo/local sessions require explicit entry; account and progress survive; registration, wrong password and login checked')

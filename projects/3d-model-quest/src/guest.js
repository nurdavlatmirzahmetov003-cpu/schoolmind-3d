import {initialState,hydrate,reducer,STORAGE_KEY} from './state.js';
import {badgeList,shopItems} from './data.js';

export const GUEST_KEY='quest-guest-progress-v1';
export const MODE_KEY='quest-guest-mode-v1';
export const read=(storage,key)=>{try{return storage?.getItem(key);}catch{return null;}};
export const storageFor=guest=>{try{return guest?window.sessionStorage:window.localStorage;}catch{return null;}};
export function guestState(settings={}){
 return {...initialState(),guest:true,profile:{name:'Қонақ',grade:'9',avatar:'🧑‍🚀'},xp:1200,coins:9999,hints:99,
  inventory:shopItems.filter(i=>i.id!=='hints').map(i=>i.id),badges:badgeList.map(b=>b.id),
  settings:{...initialState().settings,...settings}};
}
export function createSession(local,session){
 const learner={...hydrate(read(local,STORAGE_KEY)),guest:false};
 const raw=read(session,GUEST_KEY);
 const restored=hydrate(raw),base=guestState(learner.settings);
 const guest=raw?{...restored,guest:true,profile:restored.profile||base.profile,xp:Math.max(base.xp,restored.xp),coins:Math.max(base.coins,restored.coins),hints:Math.max(base.hints,restored.hints),inventory:base.inventory,badges:base.badges}:base;
 return {learner,guest,mode:read(session,MODE_KEY)==='1'?'guest':'learner'};
}
export function sessionReducer(s,a){
 if(a.type==='ENTER_GUEST')return {...s,mode:'guest'};
 if(a.type==='EXIT_GUEST')return {...s,mode:'learner'};
 if(a.type==='PROGRESS'){
  if(a.mode!==s.mode)return s;
  const next=reducer(s[s.mode],a.action);
  return next===s[s.mode]?s:{...s,[s.mode]:next};
 }
 return s;
}
// Only a changed profile is written; switching modes never serializes the learner.
export function persistSession(current,previous,local,session){
 if(current.learner!==previous.learner)local?.setItem(STORAGE_KEY,JSON.stringify(current.learner));
 if(current.guest!==previous.guest)session?.setItem(GUEST_KEY,JSON.stringify(current.guest));
 if(current.mode!==previous.mode){if(current.mode==='guest')session?.setItem(MODE_KEY,'1');else session?.removeItem(MODE_KEY);}
}

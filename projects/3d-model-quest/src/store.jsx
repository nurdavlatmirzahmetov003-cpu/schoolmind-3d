import React,{createContext,useContext,useEffect,useReducer,useState,useCallback,useRef} from 'react';
import {rankIndex,rankNames} from './state.js';
import {createSession,sessionReducer,persistSession,storageFor} from './guest.js';
const Context=createContext(null);
let audio;
export function tone(settings,type='click'){
 if(!settings.sound)return;
 try{audio ||= new (window.AudioContext||window.webkitAudioContext)();audio.resume();const frequencies=type==='wrong'?[190,150]:type==='victory'?[523,659,784,1046]:type==='success'?[523,784]:type==='chest'?[392,523,659,880]:[540];frequencies.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.09;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(settings.volume*.2,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.2);});}catch{}
}
export function Store({children}){
 const [session,sessionDispatch]=useReducer(sessionReducer,null,()=>createSession(storageFor(false),storageFor(true)));
 const state=session[session.mode],saved=useRef(session);
 const dispatch=useCallback(action=>sessionDispatch({type:'PROGRESS',mode:session.mode,action}),[session.mode]);
 const enterGuest=useCallback(()=>sessionDispatch({type:'ENTER_GUEST'}),[]);
 const exitGuest=useCallback(()=>sessionDispatch({type:'EXIT_GUEST'}),[]);
 const [notice,setNotice]=useState(null), timer=useRef(),previous=useRef(state);
 const toast=useCallback((message,kind='success')=>{clearTimeout(timer.current);setNotice({message,kind,id:Date.now()});timer.current=setTimeout(()=>setNotice(null),4200);},[]);
 useEffect(()=>{try{persistSession(session,saved.current,storageFor(false),storageFor(true));}catch{toast('Браузерде сақтау қолжетімсіз. Осы бетте ойнауды жалғастыра аласың.','info');}saved.current=session;},[session,toast]);
 useEffect(()=>{const old=previous.current;if(!!old.guest===!!state.guest){const newBadges=state.badges.filter(b=>!old.badges.includes(b));if(rankIndex(state)>rankIndex(old))toast('Жаңа дәреже: '+rankNames[rankIndex(state)]+'!');else if(newBadges.length)toast('Жаңа жетістік ашылды! 🏅');}else setNotice(null);previous.current=state;},[state]);
 useEffect(()=>{const a=state.settings;document.documentElement.classList.toggle('large-type',a.large);document.documentElement.classList.toggle('high-contrast',a.contrast);document.documentElement.classList.toggle('reduce-motion',a.reduced);},[state.settings]);
 const sound=useCallback(type=>tone(state.settings,type),[state.settings]);
 const success=useCallback((message='Керемет! Дәл таптың!')=>{dispatch({type:'CORRECT'});sound('success');toast(message);},[sound,toast]);
 const wrong=useCallback(message=>{dispatch({type:'WRONG'});sound('wrong');toast(message||'Тағы бір байқап көр. Көмекшіге жүгінуге болады.','info');},[sound,toast]);
 return <Context.Provider value={{state,dispatch,toast,sound,success,wrong,enterGuest,exitGuest}}><React.Fragment key={session.mode}>{children}</React.Fragment>{notice&&<div className={'toast '+notice.kind} role="status" key={notice.id}>{notice.message}</div>}</Context.Provider>;
}
export const useGame=()=>useContext(Context);

import React,{useEffect,useRef,useState} from 'react';
import {useGame} from '../store.jsx';
import {Button,Icon} from '../components/UI.jsx';
import './cyber-bridge.css';

// Жаңа бөлім ескі профильге тек тексерілген, қайталанбайтын марапат жібереді.
export default function CyberLab(){
 const {state,dispatch}=useGame(),frame=useRef(null),container=useRef(null),latest=useRef(state);
 const [height,setHeight]=useState(1500),[full,setFull]=useState(false);
 latest.current=state;
 const send=()=>{const s=latest.current;frame.current?.contentWindow?.postMessage({type:'cyber:host',snapshot:{guest:!!s.guest,legacyXp:Math.max(0,s.xp-(s.cyberRewardXp||0)),profile:s.profile,settings:s.settings}},window.location.origin);};
 useEffect(()=>{send();},[state.xp,state.cyberRewardXp,state.profile,state.settings]);
 useEffect(()=>{const receive=e=>{if(e.origin!==window.location.origin||e.source!==frame.current?.contentWindow)return;const d=e.data;if(!d||typeof d!=='object')return;
   if(d.type==='cyber:ready')send();
   if(d.type==='cyber:reward')dispatch({type:'CYBER_REWARD',reward:d.reward});
   if(d.type==='cyber:reset')dispatch({type:'CYBER_RESET'});
   if(d.type==='cyber:height'&&Number.isFinite(d.height))setHeight(Math.min(9500,Math.max(750,d.height+4)));
   if(d.type==='cyber:scroll')container.current?.scrollIntoView({behavior:latest.current.settings.reduced?'instant':'smooth',block:'start'});
  };window.addEventListener('message',receive);const fullscreen=()=>setFull(document.fullscreenElement===container.current);document.addEventListener('fullscreenchange',fullscreen);return()=>{window.removeEventListener('message',receive);document.removeEventListener('fullscreenchange',fullscreen);};},[dispatch]);
 return <section className={'cyber-embed '+(full?'is-full':'')} ref={container}><div className="cyber-embed-toolbar"><span><Icon name="Bot" size={17}/> Жаңа бөлім · Бөлме, кейіпкер және дағдылар</span><div><a href={"/cyber-lab.html"+(state.guest?"?guest=1":"")} target="_blank" rel="noreferrer">Жеке терезеде ашу ↗</a><Button variant="ghost" icon="Maximize2" onClick={async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await container.current.requestFullscreen();}catch{frame.current?.scrollIntoView({block:'start'});}}}>{full?'Қалыпты көрініс':'Толық экран'}</Button></div></div><iframe ref={frame} src={"/cyber-lab.html"+(state.guest?"?guest=1":"")} title="Киберзертхана — бөлме, кейіпкер және 3D ойындар" style={{height:full?'calc(100dvh - 64px)':height}} onLoad={send} allow="fullscreen" allowFullScreen/></section>;
}

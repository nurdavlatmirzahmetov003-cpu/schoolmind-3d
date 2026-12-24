import {useEffect,useRef,useState} from 'react';
import {voiceId} from './engine.js';

export default function useNarration(){
 const player=useRef(null),element=useRef(null),manifest=useRef({}),alive=useRef(true),generation=useRef(0);
 const [ready,setReady]=useState(false),[active,setActive]=useState(null),[error,setError]=useState(''),[rate,setRate]=useState(1),[automatic,setAutomatic]=useState(false);
 useEffect(()=>{alive.current=true;fetch('/audio/manifest.json').then(r=>{if(!r.ok)throw Error('audio');return r.json();}).then(m=>{manifest.current=m;if(alive.current)setReady(true);}).catch(()=>{if(alive.current)setError('Дыбыс файлдары жүктелмеді. Интернет байланысын тексеріп, бетті жаңарт.');});return()=>{alive.current=false;player.current?.pause();};},[]);
 const stop=()=>{generation.current++;player.current?.pause();player.current=null;setActive(null);};
 const speak=async text=>{const id=voiceId(text),url=manifest.current[id];if(!url||!element.current){setError('Бұл хабарламаға қазақша дыбыс әзірге қолжетімсіз. Мәтінін оқи аласың.');return;}if(active===id){stop();return;}const request=++generation.current;player.current?.pause();const audio=element.current;audio.src=url;player.current=audio;audio.playbackRate=rate;setError('');setActive(id);audio.onended=()=>{if(alive.current&&generation.current===request)setActive(null);};audio.onerror=()=>{if(alive.current&&generation.current===request){setActive(null);setError('Дыбыс жүктелмеді. Қайта тыңдау үшін батырманы бас.');}};try{await audio.play();}catch{if(alive.current&&generation.current===request){setActive(null);setError('Дыбысты қосу үшін хабарламадағы тыңдау батырмасын бас.');}}};
 useEffect(()=>{if(player.current)player.current.playbackRate=rate;},[rate]);
 return {ready,active,error,rate,setRate,automatic,setAutomatic,speak,stop,element};
}

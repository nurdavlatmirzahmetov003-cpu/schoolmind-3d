import {useEffect,useRef,useState} from 'react'
import {Gamepad2,RefreshCw,X,Maximize2,Minimize2} from 'lucide-react'
import {useQuest} from '../quest/useQuest'
import {useSession} from '../auth/session'
import {validUnityResult,unityModes} from '../quest/unityProtocol'

const unityCovers:Record<string,string>={'binary-islands':'media/unity-islands.png','algorithm-trail':'media/unity-maze.png','cyber-guard':'media/unity-arena.png'}
export default function UnityGame(){
 const frame=useRef<HTMLIFrameElement>(null),stage=useRef<HTMLDivElement>(null)
 const [nonce,setNonce]=useState(()=>crypto.randomUUID()),[status,setStatus]=useState(''),[open,setOpen]=useState(false),[mode,setMode]=useState<string>('binary-islands'),[available,setAvailable]=useState(false),[checked,setChecked]=useState(false),[expanded,setExpanded]=useState(false)
 const gameUrl=new URL('unity/index.html',document.baseURI)
 gameUrl.search=new URLSearchParams({nonce,v:'6.0.1'}).toString()
 const selected=unityModes.find(m=>m.id===mode)!
 useEffect(()=>{let live=true;fetch('unity/build/manifest.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(m=>{if(live)setAvailable(!!m.loaderUrl&&!!m.codeUrl&&!!m.dataUrl)}).catch(()=>{}).finally(()=>{if(live)setChecked(true)});return()=>{live=false}},[])
 useEffect(()=>{if(open)setStatus('Unity ойыны жүктелуде…')},[open,nonce])
 useEffect(()=>{if(!open)return;let awarded=false;const owner=useSession.getState().user?.uid
  function receive(e:MessageEvent){if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||e.data?.nonce!==nonce||useSession.getState().user?.uid!==owner)return
   if(e.data.type==='iq:unity:ready'){setStatus('Ойын дайын. Басқару ойынның ішінде.');frame.current?.contentWindow?.postMessage({type:'iq:unity:start',nonce,gameId:mode,name:useSession.getState().user?.name??'Оқушы'},location.origin)}
   else if(e.data.type==='iq:unity:error')setStatus('Unity жүктелмеді. «Қайта іске қосу» батырмасын басыңыз.')
   else if(e.data.type==='iq:unity:state'&&e.data.gameId===mode&&Number.isInteger(e.data.round)&&e.data.round>=1&&e.data.round<=5)setStatus(`${selected.title} · ${e.data.round}/5 деңгей · ${e.data.correct} миссия орындалды${e.data.phase==='running'?' · Робот жүріп жатыр…':''}`)
   else if(validUnityResult(e.data,nonce,mode)&&!awarded){awarded=true;const correct=Number(e.data.correct),xp=correct>=3?useQuest.getState().gameWin('unity-'+mode,correct*20,correct):0;setStatus(`Нәтиже: ${correct}/5 · ${xp?'+20 XP':'Жаттығу нәтижесі сақталды'}`)}
  }
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive)
 },[open,nonce,mode,selected.title])
 useEffect(()=>{const onChange=()=>{if(!document.fullscreenElement)setExpanded(false)};document.addEventListener('fullscreenchange',onChange);return()=>document.removeEventListener('fullscreenchange',onChange)},[])
 function dispose(){frame.current?.contentWindow?.postMessage({type:'iq:unity:dispose',nonce},location.origin)}
 function close(){dispose();setOpen(false);setExpanded(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})}
 async function fullscreen(){if(expanded){if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});setExpanded(false)}else{setExpanded(true);await stage.current?.requestFullscreen?.().catch(()=>{})}}
 return <section className="unity-section card">
  <div className="unity-heading"><span className="unity-cube">◈</span><div><span className="eyebrow">UNITY · 3 ОЙЫН · 3 ТҮРЛІ МЕХАНИКА</span><h2>Quest Frontier · 6 модель</h2><p>Басқарылатын техника, робот алгоритмдері, физикалық снарядтар және 360° камера.</p></div><span className="status-pill">{available?'Ойнауға дайын':'Жинақ тексерілуде'}</span></div>
  <div className="unity-game-cards" role="group" aria-label="Unity ойын бағыты">{unityModes.map((m,i)=><button key={m.id} aria-label={m.title+' — ойынды таңдау'} className={'unity-game-card '+(mode===m.id?'selected':'')} disabled={open} aria-pressed={mode===m.id} onClick={()=>setMode(m.id)}><img className="unity-cover" src={unityCovers[m.id]} alt={m.title+' үшөлшемді әлемі'} loading="lazy"/><span className="game-number">0{i+1}</span><strong>{m.title}</strong><span>{m.description}</span><small>{['Робот → техника · ұшу · конвой','Күзет · дабыл · шартты алгоритм','Police / Walker / Ship · қорғаныс'][i]}</small></button>)}</div>
  {open?<div ref={stage} className={'unity-stage '+(expanded?'expanded':'')}><div className="unity-toolbar"><span role="status">{status}</span><button className="secondary" onClick={()=>void fullscreen()} aria-label={expanded?'Толық экраннан шығу':'Толық экран'}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button><button className="secondary" onClick={()=>{dispose();setNonce(crypto.randomUUID())}} aria-label="Unity ойынын қайта іске қосу"><RefreshCw size={17}/></button><button className="secondary" onClick={close} aria-label="Unity ойынын жабу"><X size={17}/></button></div><iframe ref={frame} key={nonce} className="unity-frame" src={gameUrl.href} onError={()=>setStatus('Ойын беті жүктелмеді. Қайта іске қосып көріңіз.')} title={`Unity ${selected.title} ойыны`} allow="fullscreen"/></div>:<div className="unity-preview"><div className="unity-preview-image"><img src={unityCovers[mode]} alt={selected.title+' әлемінің ойын ішіндегі көрінісі'}/><span>360° · ЕРКІН КАМЕРА</span></div><div><h3>{selected.title}</h3><p>{selected.description} Камераны кез келген бағытқа бұр. Компьютерде WASD, телефонда джойстик арқылы басқар. Әр миссияның нұсқаулығын оқып, «Бастау» бас. Техникаға жақындап E басып мін. BLACKOUT терминалында командалар ретін құрастыр.</p><button className="primary" disabled={!checked||!available} onClick={()=>{setOpen(true);setNonce(crypto.randomUUID())}}><Gamepad2 size={17}/>{available?'3D ойынды бастау':checked?'Ойын жинағы табылмады':'Тексерілуде…'}</button></div></div>}
 </section>
}

import {sessionReady,requireSession} from './auth-session.js?v=1';
import {ambientMusic} from './ambient-music.js?v=2';
import {kazakhVoices} from './preference-utils.js';
// Shared preference adapter. Defaults preserve the existing platform appearance.
const defaults={theme:'dark',neon_brightness:100,cursor_size:'default',music_enabled:false,music_volume:25,interface_scale:100,voice_rate:1,animations:true,reduced_motion:false,simple_mode:false,keyboard_help:true,screen_reader:true,focus_highlight:false,color_safe:false,text_to_speech:false,subtitles:true,sound_effects:false,language:'kk',font:'system',line_spacing:'default',letter_spacing:'normal',font_size:16,voice_uri:'',visual_effects:true,time_limit:'none'};
const identity=await sessionReady;
const cacheKey='cyberquest-preferences-v3-'+(identity?.profile_id??'signed-out');
let adapterReady=false;
let saved={...defaults},current={...defaults},record=null,audioContext,enhancePending=false;
const clone=value=>({...value});
function message(text){const status=document.querySelector('#cq-reader-status');if(status&&current.screen_reader)status.textContent=text;document.dispatchEvent(new CustomEvent('cyberquest:voice-status',{detail:text}));}
function enhance(){
  const main=document.querySelector('#main')||document.body;if(!main)return;
  if(current.screen_reader){main.setAttribute('aria-describedby','cq-reader-context');}else if(main.getAttribute('aria-describedby')==='cq-reader-context')main.removeAttribute('aria-describedby');
  const modal=document.querySelector('#modal-content');
  const readingModal=modal&&!!modal.querySelector('#lesson-form,#mission-form');
  if(modal)modal.classList.toggle('cq-reading-content',readingModal);
  const articles=[...main.querySelectorAll('.lp-reading'),...(readingModal?[modal]:[])];
  for(const article of articles){
    let button=article.querySelector('.cq-listen-button'),note=article.querySelector('.cq-voice-fallback');
    if(current.text_to_speech&&!button){button=document.createElement('button');button.type='button';button.className='button outline cq-listen-button';button.dataset.cqSpeak='article';button.textContent='Материалды тыңдау';article.prepend(button);}
    if(button){button.disabled=!preferences.kazakhVoices().length;if(!current.text_to_speech)button.remove();}
    if(current.text_to_speech&&!preferences.kazakhVoices().length&&!note){note=document.createElement('p');note.className='cq-voice-fallback';note.textContent='Қазақша дауыс қолжетімсіз. Материалды мәтін күйінде оқи аласыз.';button.after(note);}
    if(note&&(!current.text_to_speech||preferences.kazakhVoices().length))note.remove();
  }
  for(const video of document.querySelectorAll('video')){
    const tracks=()=>{for(const track of video.textTracks)if(['subtitles','captions'].includes(track.kind))track.mode=current.subtitles?'showing':'disabled';};tracks();
    if(!video.dataset.cqMediaReady){video.dataset.cqMediaReady='true';video.addEventListener('loadedmetadata',tracks);video.textTracks.addEventListener('addtrack',tracks);}
  }
}
function apply(value){
  current={...defaults,...value};const root=document.documentElement;
  root.dataset.cqTheme=current.theme;root.dataset.cqPalette=['light','pastel','focus'].includes(current.theme)?'light':'dark';root.style.zoom=String(current.interface_scale/100);root.style.setProperty('--cq-scale',String(current.interface_scale/100));
  const quiet=['calm','focus'].includes(current.theme),neon=current.theme==='focus'?0:Math.min(current.neon_brightness,current.theme==='calm'?30:100);
  root.dataset.cqCursor=current.cursor_size;root.dataset.cqNeon=neon===0?'off':'on';root.style.setProperty('--cq-neon',String(neon/100));root.dataset.cqFocusMode=String(current.theme==='focus');
  ambientMusic.configure(current.music_enabled,current.music_volume);
  root.style.setProperty('--cq-reading-size',current.font_size+'px');root.dataset.cqEffects=String(current.visual_effects&&!quiet);root.dataset.cqScaled=String(current.interface_scale>100);
  root.dataset.cqLayout=innerWidth/(current.interface_scale/100)<=760?'mobile':'desktop';root.dataset.cqCompact=String(current.interface_scale>100&&innerWidth/(current.interface_scale/100)<1250);
  root.dataset.cqAnimations=current.animations&&!quiet?'on':'off';root.dataset.cqMotion=current.reduced_motion||quiet?'reduce':'system';
  root.dataset.cqSimple=String(current.simple_mode);root.dataset.cqFocus=String(current.focus_highlight);root.dataset.cqColorSafe=String(current.color_safe);
  root.dataset.cqFont=current.font;root.dataset.cqLine=current.line_spacing;root.dataset.cqLetters=current.letter_spacing;root.lang='kk';
  if(!current.text_to_speech&&'speechSynthesis' in window)window.speechSynthesis.cancel();
  if(adapterReady)enhance();document.dispatchEvent(new CustomEvent('cyberquest:preferences-preview',{detail:clone(current)}));
}
async function request(body){
  const response=await fetch('/api/preferences',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({preferences:body})}:{});
  requireSession(response);
  if(!response.ok)throw new Error('Баптауларды сақтау қызметі қолжетімсіз. Қайта көріңіз.');
  return response.json();
}
export const preferences={
  music:ambientMusic,
  defaults:clone(defaults),
  get:()=>clone(current),saved:()=>clone(saved),record:()=>record,
  preview:value=>apply(value),
  revert:()=>{apply(saved);return clone(saved);},
  async save(value){record=await request(value);saved={...defaults,...record.preferences};apply(saved);try{localStorage.setItem(cacheKey,JSON.stringify(saved));}catch{}document.dispatchEvent(new CustomEvent('cyberquest:preferences-saved',{detail:clone(saved)}));return record;},
  kazakhVoices:()=>('speechSynthesis' in window)?kazakhVoices(window.speechSynthesis.getVoices()):[],
  speechAvailable:()=>('speechSynthesis' in window)&&('SpeechSynthesisUtterance' in window),
  speak(text){
    if(!current.text_to_speech){message('Алдымен мәтінді дыбыстап оқуды қосыңыз.');return false;}
    if(!preferences.speechAvailable()){message('Бұл браузерде мәтінді дауыстап оқу қолжетімсіз.');return false;}
    const available=preferences.kazakhVoices();if(!available.length){message('Қазақша дауыс табылмады. Материалды мәтін күйінде оқыңыз немесе құрылғыға қазақша дауыс орнатыңыз.');return false;}
    const content=String(text).trim().slice(0,12000);if(!content)return false;
    window.speechSynthesis.cancel();const speech=new SpeechSynthesisUtterance(content);speech.lang='kk-KZ';speech.rate=current.voice_rate;
    speech.voice=available.find(v=>v.voiceURI===current.voice_uri)||available[0];
    speech.onstart=()=>message('Мәтін оқылып жатыр…');speech.onend=()=>message('Мәтінді оқу аяқталды.');speech.onerror=()=>message('Дауыстық қозғалтқыш мәтінді оқи алмады. Құрылғыдағы дауыс тілдерін тексеріңіз.');
    window.speechSynthesis.speak(speech);return true;
  },
  stopSpeech(){if('speechSynthesis' in window)window.speechSynthesis.cancel();message('Дауыстап оқу тоқтатылды.');},
  playSound(){
    if(!current.sound_effects)return false;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
    try{audioContext??=new Audio();audioContext.resume().catch(()=>{});const tone=audioContext.createOscillator(),gain=audioContext.createGain();tone.type='sine';tone.frequency.setValueAtTime(660,audioContext.currentTime);gain.gain.setValueAtTime(.025,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.045);tone.connect(gain).connect(audioContext.destination);tone.start();tone.stop(audioContext.currentTime+.05);return true;}catch{return false;}
  }
};
try{const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');if(cached&&['dark','light','contrast','calm','pastel','focus'].includes(cached.theme))saved={...defaults,...cached};}catch{}
adapterReady=true;apply(saved);
export const preferencesReady=request().then(data=>{record=data;saved={...defaults,...data.preferences};apply(saved);return data;}).catch(error=>({preferences:clone(saved),profile:null,error:error.message}));
const hidden=document.createElement('div');hidden.className='cq-sr-only';hidden.innerHTML='<p id="cq-reader-context">CyberQuest оқу платформасы. Негізгі бөлімдерге бүйір мәзір арқылы өтуге болады. Tab пернесі басқару элементтерінің арасында жылжытады.</p><span id="cq-reader-status" role="status" aria-live="polite"></span>';document.body.append(hidden);
enhance();
const observer=new MutationObserver(()=>{if(enhancePending)return;enhancePending=true;requestAnimationFrame(()=>{enhancePending=false;enhance();});});
if(document.querySelector('#main'))observer.observe(document.querySelector('#main'),{childList:true,subtree:true});
if(document.querySelector('#modal-content'))observer.observe(document.querySelector('#modal-content'),{childList:true,subtree:true});
if('speechSynthesis' in window)window.speechSynthesis.addEventListener('voiceschanged',()=>{enhance();document.dispatchEvent(new CustomEvent('cyberquest:voices-changed'));});
window.addEventListener('resize',()=>apply(current));
window.addEventListener('pageshow',event=>{if(event.persisted)apply(saved);});
document.addEventListener('click',event=>{
  const speak=event.target.closest('[data-cq-speak]');if(speak){const article=speak.closest('.lp-reading,.cq-reading-content');preferences.speak([...article.querySelectorAll(article.matches('.lp-reading')?'section':'p:not(.cq-voice-fallback),.mail-demo h3')].map(s=>s.innerText).join('\n'));}
  if(current.sound_effects&&event.isTrusted&&event.target.closest('button,a,input[type=checkbox],input[type=radio]'))preferences.playSound();
});
window.addEventListener('pagehide',()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel();});
window.addEventListener('storage',event=>{if(event.key!==cacheKey||!event.newValue)return;try{const value=JSON.parse(event.newValue);if(['dark','light','contrast','calm','pastel','focus'].includes(value.theme)){saved={...defaults,...value};apply(saved);document.dispatchEvent(new CustomEvent('cyberquest:preferences-external'));}}catch{}});
document.addEventListener('keydown',event=>{
  if(event.key!=='?'||!current.keyboard_help||event.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
  event.preventDefault();let dialog=document.querySelector('#cq-keyboard-guide');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='cq-keyboard-guide';dialog.className='cq-keyboard-guide';dialog.setAttribute('aria-labelledby','cq-keyboard-title');dialog.innerHTML='<h2 id="cq-keyboard-title">Пернетақтамен басқару</h2><p>Tab — келесі элемент, Shift + Tab — алдыңғы элемент.</p><p>Enter немесе бос орын — батырманы іске қосу.</p><p>Қойындыларда ← және → пернелерін қолданыңыз.</p><p>Esc — диалогті жабу. ? — осы нұсқаулықты ашу.</p><form method="dialog"><button class="button primary">Түсінікті</button></form>';document.body.append(dialog);}dialog.showModal();
});

document.addEventListener('cyberquest:music-volume-request',event=>{if(document.querySelector('#settings-page'))return;preferences.save({...current,music_volume:event.detail}).catch(error=>message(error.message));});

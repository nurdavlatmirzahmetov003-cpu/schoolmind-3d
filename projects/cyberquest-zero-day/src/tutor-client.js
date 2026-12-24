import {localGuidance} from './tutor-rules.js';
import {RobotVoice} from './robot-voice.js';
const $=id=>document.getElementById(id);
export class TutorClient{
 constructor(app){
  this.app=app;this.catalog={};this.queue=Promise.resolve();this.counts=new Map();this.revision=0;this.lastAuto=0;this.lastIssue='';this.offlineUntil=0;
  this.voice=new RobotVoice(app.player.companion,(text)=>this.caption(text),(text)=>{$('bot-voice-status').textContent=text;});
  this.topics=[];this.kk={};this.ready=Promise.all([fetch('./assets/tutor-lessons.json').then(r=>r.json()),fetch('./assets/tutor-topics.json').then(r=>r.json()),fetch('./assets/cybot-kk.json').then(r=>r.json())]).then(([c,t,k])=>{this.catalog=c;this.topics=t;this.kk=k;}).catch(()=>{});
  $('bot-talk-button').onclick=()=>this.toggle();$('bot-close').onclick=()=>this.toggle(false);$('bot-form').onsubmit=e=>{e.preventDefault();const question=$('bot-question').value.trim();if(question){$('bot-question').value='';this.request('question',{question},true);}};
  document.querySelectorAll('[data-bot-intent]').forEach(b=>b.onclick=()=>this.request(b.dataset.botIntent,{},true));
  $('bot-replay').onclick=()=>{this.voice.unlock();if(this.lastResponse)this.voice.speak(this.lastResponse.text);};$('bot-stop').onclick=()=>this.voice.stop();
  const configure=()=>{this.voice.configure({enabled:$('bot-voice-enabled').checked,volume:Number($('bot-volume').value),rate:Number($('bot-rate').value),robotic:$('bot-robotic').checked});this.syncVoice();};
  for(const id of ['bot-voice-enabled','bot-volume','bot-rate','bot-robotic'])$(id).addEventListener('change',configure);
  $('sound-button').onclick=()=>{this.voice.unlock();this.voice.configure({enabled:!this.voice.enabled});this.syncVoice();if(this.voice.enabled&&this.lastResponse)this.voice.speak(this.lastResponse.text);};
  this.syncVoice();
 }
 syncVoice(){const v=this.voice;$('bot-voice-enabled').checked=v.enabled;$('bot-robotic').checked=v.robotic;$('bot-volume').value=v.volume;$('bot-rate').value=v.rate;$('sound-button').setAttribute('aria-pressed',String(v.enabled));$('sound-button').querySelector('span').textContent=v.enabled?'Дауыс қосулы':'Дауыс өшірулі';this.app.sound=v.enabled;}
 start(){this.request('greeting',{},true);}
 context(){const a=this.app,mission=!a.missions.modal.hidden?a.missions.id:a.activeInterior?.district.id??(a.nearest?.type==='door'?a.nearest.object.id:null);return{profile:a.profileName,mission,simulation:!!a.missions.practical?.active,state:!a.missions.modal.hidden?structuredClone(a.missions.state):{},progress:a.profile,context:a.nearest?.type??(a.activeInterior?'interior':'city')};}
 toggle(open){const show=open??$('tutor-panel').hidden;if(show){this.voice.unlock();this.app.togglePanel('tutor-panel',true);this.request('hint',{},true);}else{this.revision++;this.app.togglePanel('tutor-panel',false);this.voice.stop();} }
 caption(text){this.app.say(text);$('bot-subtitles').textContent=text;}
 receive(response,audible=true){
  if(!response)return;if(!/[а-яәғқңөұүһі]/i.test(response.text)){const lesson=this.kk.missions?.[response.mission];response={...response,text:response.intent==='greeting'?this.kk.greeting:response.intent==='progress'?this.kk.progress:lesson?.issues?.[response.issue]??lesson?.hint??this.kk.explore??'Көмек керек болса, F пернесін бас.'};}response={...response,title:({'Explore together':'Қаланы бірге зерттейік','Secure channel online':'Қауіпсіз байланыс орнады','Your saved progress':'Сақталған нәтижелер','Cybersecurity tutor':'Киберқауіпсіздік тәлімгері'})[response.title]??response.title};this.lastResponse=response;$('bot-title').textContent=response.title;$('bot-message').textContent=response.text;
  $('bot-engine').textContent=['local-rules','local-simulation'].includes(response.source)?'FastAPI · жергілікті тәлімгер':'Жергілікті резервтік тәлімгер';$('bot-step').textContent=response.totalSteps?`ҚАДАМ ${response.step} / ${response.totalSteps} · КЕҢЕС ${response.hintLevel+1}`:'NEXO / ҚАЛА БАЙЛАНЫСЫ';
  $('tutor-panel').dataset.issue=response.issue??'';$('tutor-panel').dataset.source=response.source;$('tutor-panel').dataset.eventId=response.eventId??'';
  this.app.player.companion?.setDialogue(response.expression,false,response.scanning);
  if(audible){this.caption(response.text);this.voice.speak(response.text);}else if(!$('tutor-panel').hidden)this.caption(response.text);
 }
 request(event,extra={},audible=false){
  if(this.app.qaRunning)return Promise.resolve(null);
  const context=this.context(),body={...context,event,...extra},revision=++this.revision,key=context.profile+':'+context.mission;
  if(event==='mission_open'||extra.action==='reset')this.counts.set(key,0);
  const hint=this.counts.get(key)??0;if(['hint','explain'].includes(event))this.counts.set(key,hint+1);
  this.queue=this.queue.catch(()=>{}).then(async()=>{
   await this.ready;let response;
   try{
    if(Date.now()<this.offlineUntil)throw Error('Offline cooldown');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
    try{const r=await fetch('/api/tutor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});if(!r.ok)throw Error('Tutor offline');response=await r.json();}finally{clearTimeout(timer);}
   }catch{this.offlineUntil=Date.now()+10000;const snapshot=this.app.missions.practical?.state?.tutor;response=body.simulation&&snapshot?{...snapshot,source:'browser-simulation-snapshot'}:localGuidance(this.catalog,body,hint,this.topics);}
   // Older requests still enter the event log, but cannot overwrite newer dialogue.
   if(revision===this.revision&&body.profile===this.app.profileName){
    const changed=response.issue!==this.lastIssue,now=performance.now();const announce=audible||(event==='action'&&changed&&now-this.lastAuto>3500);
    this.receive({...response,intent:event},announce);this.lastIssue=response.issue;if(announce)this.lastAuto=now;
   }
   return response;
  });return this.queue;
 }
 action(action){return this.request('action',{action});}
 submitted(response){this.revision++;this.receive(response,true);}
 pause(value){this.voice.pause(value);}
 close(){this.revision++;this.voice.stop();}
}

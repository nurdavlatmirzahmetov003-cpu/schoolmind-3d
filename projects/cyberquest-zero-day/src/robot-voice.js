export function speechChunks(text){return String(text).split(/(?<=[.!?])\s+/u).map(s=>s.trim()).filter(Boolean).flatMap(s=>s.length>500?s.match(/.{1,480}(?:\s|$)/g)??[s.slice(0,500)]:[s]);}
export class RobotVoice{
 constructor(companion,onCaption,onStatus){
  this.companion=companion;this.caption=onCaption;this.status=onStatus;this.enabled=true;this.unlocked=false;this.volume=.75;this.rate=1;this.robotic=true;this.serial=0;this.cache=new Map();this.paused=false;
  try{const p=JSON.parse(localStorage.getItem('cq3d:cybot:voice')||'{}');if(typeof p.enabled==='boolean')this.enabled=p.enabled;if(typeof p.robotic==='boolean')this.robotic=p.robotic;if(Number.isFinite(p.volume))this.volume=Math.max(0,Math.min(1,p.volume));if(Number.isFinite(p.rate))this.rate=Math.max(.8,Math.min(1.25,p.rate));}catch{}
  const unlock=()=>{this.unlock();};document.addEventListener('pointerdown',unlock,{once:true});document.addEventListener('keydown',unlock,{once:true});
 }
 save(){try{localStorage.setItem('cq3d:cybot:voice',JSON.stringify({enabled:this.enabled,volume:this.volume,rate:this.rate,robotic:this.robotic}));}catch{}}
 async unlock(){if(this.unlocked)return;this.unlocked=true;try{this.context=new (window.AudioContext||window.webkitAudioContext)();await this.context.resume();}catch{}if(this.pending){const text=this.pending;this.pending=null;this.speak(text);}}
 configure(options){Object.assign(this,options);this.save();if(!this.enabled)this.stop();if(this.audio)this.audio.volume=this.volume;}
 stop(){this.serial++;this.pending=null;this.controller?.abort();if(this.audio){this.audio.pause();this.audio.onended=null;this.audio.onerror=null;}this.finishAudio?.();this.finishAudio=null;try{this.lfo?.stop();}catch{}this.lfo=null;this.effectNodes?.forEach(n=>n.disconnect());this.effectNodes=[];window.speechSynthesis?.cancel();this.utterance=null;this.companion?.setSpeaking(false);if(this.objectURL)URL.revokeObjectURL(this.objectURL);this.objectURL=null;this.audio=null;this.status(this.enabled?'Дайын':'Дауыс өшірулі');}
 pause(value){this.paused=value;if(this.audio){if(value)this.audio.pause();else this.audio.play().catch(()=>this.status('Жалғастыру үшін қайталау батырмасын бас'));}if(window.speechSynthesis){if(value)window.speechSynthesis.pause();else window.speechSynthesis.resume();}this.companion?.setSpeaking(!value&&!!(this.audio||this.utterance));}
 async wave(text,signal){if(this.cache.has(text))return this.cache.get(text);const r=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal});if(!r.ok)throw Error('Local speech unavailable');const blob=await r.blob();this.cache.set(text,blob);if(this.cache.size>24)this.cache.delete(this.cache.keys().next().value);return blob;}
 connectEffect(audio){
  if(!this.context)return;const ctx=this.context,source=ctx.createMediaElementSource(audio),low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=6900;source.connect(low);
  const dry=ctx.createGain();dry.gain.value=this.robotic?.94:1;low.connect(dry).connect(ctx.destination);this.effectNodes=[source,low,dry];
  if(this.robotic){const delay=ctx.createDelay(.05),wet=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();delay.delayTime.value=.012;wet.gain.value=.055;lfo.frequency.value=2.1;depth.gain.value=.001;low.connect(delay).connect(wet).connect(ctx.destination);lfo.connect(depth).connect(delay.delayTime);lfo.start();this.lfo=lfo;this.effectNodes.push(delay,wet,lfo,depth);}
 }
 async speak(text){
  this.stop();if(!this.enabled)return;if(!this.unlocked){this.pending=text;this.status('Дауыс үшін F бас немесе экранды бір рет бас');return;}
  const serial=this.serial;this.controller=new AbortController();this.status('Қазақша дауыс дайындалуда…');
  for(const chunk of speechChunks(text)){
   if(serial!==this.serial)return;
   try{
    const blob=await this.wave(chunk,this.controller.signal);if(serial!==this.serial)return;
    await new Promise((resolve,reject)=>{
     this.finishAudio=resolve;this.objectURL=URL.createObjectURL(blob);const audio=this.audio=new Audio(this.objectURL);audio.volume=this.volume;audio.playbackRate=this.rate;audio.preservesPitch=true;this.connectEffect(audio);
     audio.onplay=()=>{if(serial!==this.serial)return;this.caption(chunk);this.companion?.setSpeaking(true);this.status('Сөйлеп тұр · қазақша Aigul дауысы');};
     audio.ontimeupdate=()=>{if(serial===this.serial&&!audio.paused)this.status(`Сөйлеп тұр · қазақша Aigul дауысы · ${audio.currentTime.toFixed(1)} s`);};
     audio.onended=()=>resolve();audio.onerror=()=>reject(Error('Audio unavailable'));if(!this.paused)audio.play().catch(reject);
    });
    if(serial!==this.serial)return;this.lfo?.stop();this.lfo=null;this.effectNodes?.forEach(n=>n.disconnect());this.effectNodes=[];if(this.objectURL)URL.revokeObjectURL(this.objectURL);this.objectURL=null;this.audio=null;
   }catch(error){
    if(serial!==this.serial||error.name==='AbortError')return;
    const success=await this.browserSpeak(chunk,serial);if(!success){this.status('Қазақша дауыс қолжетімсіз · субтитр сақталды');this.caption(text);this.companion?.setSpeaking(false);return;}
   }
  }
  if(serial===this.serial){this.companion?.setSpeaking(false);this.status('Дайын');this.finishAudio=null;}
 }
 browserSpeak(text,serial){
  return new Promise(resolve=>{
   if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){resolve(false);return;}
   const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().startsWith('kk'));if(!voices.length){resolve(false);return;}
   const utterance=this.utterance=new SpeechSynthesisUtterance(text);utterance.voice=voices.find(v=>/Aigul/i.test(v.name))??voices[0];utterance.lang='kk-KZ';utterance.rate=this.rate;utterance.pitch=1;utterance.volume=this.volume;
   utterance.onstart=()=>{if(serial!==this.serial)return;this.caption(text);this.companion?.setSpeaking(true);this.status('Сөйлеп тұр · қазақша браузер дауысы');};utterance.onend=()=>{this.utterance=null;resolve(true);};utterance.onerror=()=>{this.utterance=null;resolve(false);};window.speechSynthesis.speak(utterance);
  });
 }
}

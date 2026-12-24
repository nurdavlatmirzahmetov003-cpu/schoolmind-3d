// Original lightweight ambient score. No network media, auto-start, or audio decoding.
let context=null,master=null,filter=null,voices=[],clock=null,playing=false,enabled=false,volume=25,step=0;
const chords=[[130.8128,164.8138,195.9977,261.6256],[110,130.8128,164.8138,220],[87.3071,110,130.8128,174.6141],[97.9989,123.4708,146.8324,195.9977]];
const supported=()=>!!(window.AudioContext||window.webkitAudioContext);
function state(){return {supported:supported(),enabled,volume,playing};}
function announce(){document.dispatchEvent(new CustomEvent('cyberquest:music-state',{detail:state()}));}
function nextChord(){if(!context||!playing)return;const chord=chords[step++%chords.length];voices.forEach((voice,i)=>{voice.frequency.cancelScheduledValues(context.currentTime);voice.frequency.setTargetAtTime(chord[i],context.currentTime,2.2);});}
function silence(){if(clock)clearInterval(clock);clock=null;for(const voice of voices){try{voice.stop();voice.disconnect();}catch{}}voices=[];if(master){master.disconnect();master=null;}if(filter){filter.disconnect();filter=null;}playing=false;announce();}
export const ambientMusic={
  state,
  configure(on,level){enabled=!!on;volume=Math.max(0,Math.min(100,Number(level)||0));if(!enabled&&playing)silence();if(master&&context)master.gain.setTargetAtTime(volume/100*.045,context.currentTime,.12);announce();},
  async play(){
    if(!enabled||!supported())return false;
    try{const Audio=window.AudioContext||window.webkitAudioContext;context??=new Audio();await context.resume();if(context.state!=='running')return false;if(playing)return true;
      master=context.createGain();master.gain.setValueAtTime(0,context.currentTime);master.gain.linearRampToValueAtTime(volume/100*.045,context.currentTime+1.5);filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1100;master.connect(filter);filter.connect(context.destination);
      voices=chords[0].map((f,i)=>{const oscillator=context.createOscillator();oscillator.type='sine';oscillator.frequency.value=f;oscillator.detune.value=i%2?3:-3;oscillator.connect(master);oscillator.start();return oscillator;});playing=true;step=1;clock=setInterval(nextChord,8000);announce();return true;
    }catch{silence();return false;}
  },
  pause(){silence();},
  async toggle(){if(playing){silence();return false;}return ambientMusic.play();}
};
function updatePlayer(){
  let player=document.querySelector('#cq-music-player');
  if(!enabled){player?.remove();return;}
  if(!player){player=document.createElement('aside');player.id='cq-music-player';player.className='cq-music-player';player.setAttribute('aria-label','Фондық музыканы басқару');player.innerHTML='<span>Оқу әуені</span><button type="button" data-cq-music-toggle>Ойнату</button><label>Дыбыс <input type="range" min="0" max="100" step="5" aria-label="Фондық музыка дыбысының деңгейі"></label><output></output>';document.body.append(player);player.querySelector('button').addEventListener('click',()=>ambientMusic.toggle());player.querySelector('input').addEventListener('input',e=>{document.dispatchEvent(new CustomEvent('cyberquest:music-volume-request',{detail:Number(e.target.value)}));});}
  const button=player.querySelector('button');button.disabled=!supported();button.textContent=!supported()?'Дыбыс қолжетімсіз':playing?'Кідірту':'Ойнату';button.setAttribute('aria-pressed',String(playing));player.querySelector('input').value=String(volume);player.querySelector('output').textContent=volume+'%';
}
document.addEventListener('cyberquest:music-state',updatePlayer);
window.addEventListener('pagehide',()=>{silence();if(context)context.close().catch(()=>{});context=null;});

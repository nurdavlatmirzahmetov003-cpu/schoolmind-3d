let active:{worker:Worker;reject:(e:Error)=>void}|undefined
export function stopLocalSpeech(){if(active){active.worker.terminate();active.reject(new DOMException('Дыбыс жасау тоқтатылды.','AbortError'));active=undefined}}
export async function localSpeechAudio(text:string,lang:'kk'|'ru'|'en',rate=1,progress?:(text:string)=>void):Promise<Blob>{
 if(!text.trim()||text.length>3500)throw Error('Дауысқа бір ретте 1–3500 таңба енгізіңіз.');
 stopLocalSpeech();return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('study/tts/worker.js',document.baseURI));
  const timer=setTimeout(()=>{worker.terminate();if(active?.worker===worker)active=undefined;reject(Error('Дауыс жасау ұзаққа созылды. Мәтінді қысқартып, қайта көріңіз.'))},180000);
  const finish=()=>{clearTimeout(timer);worker.terminate();if(active?.worker===worker)active=undefined};
  active={worker,reject:e=>{finish();reject(e)}};
  worker.onerror=()=>{finish();reject(Error('Қазақша дауыс қозғалтқышы ашылмады. Қосымшаның соңғы нұсқасын орнатыңыз.'))};
  worker.onmessage=e=>{if(e.data.type==='progress')progress?.(e.data.text);else if(e.data.type==='done'){finish();resolve(new Blob([e.data.buffer],{type:'audio/wav'}))}else if(e.data.type==='error'){finish();reject(Error(e.data.error))}};
  worker.postMessage({text,rate,lang});
 })
}
export const localKazakhAudio=(text:string,rate=1,progress?:(text:string)=>void)=>localSpeechAudio(text,'kk',rate,progress)

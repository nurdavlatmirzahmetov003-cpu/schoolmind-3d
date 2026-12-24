type Cue={start:number;end:number;text:string};
const xml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const tones:Record<string,[string,string]>={happy:['+5%','+7Hz'],celebrate:['+8%','+9Hz'],laugh:['+10%','+10Hz'],surprise:['+4%','+8Hz'],sad:['-10%','-3Hz'],hurt:['-7%','-2Hz'],angry:['-3%','-2Hz']};
export function ayuSSML(text:string,emotion:string){const [rate,pitch]=tones[emotion]||['-3%','+3Hz'];return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="kk-KZ"><voice name="kk-KZ-AigulNeural"><prosody rate="${rate}" pitch="${pitch}">${xml(text.replaceAll('AYU','Аю'))}</prosody></voice></speak>`;}
export async function synthesizeKazakh(text:string,emotion:string,bindings:Record<string,string>={}){
 const ssml=ayuSSML(text,emotion),key=bindings.CQ_SPEECH_KEY,region=bindings.CQ_SPEECH_REGION;
 if(key&&region&&/^[a-z0-9-]+$/.test(region)){
  const r=await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,{method:'POST',headers:{'Ocp-Apim-Subscription-Key':key,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},body:ssml,signal:AbortSignal.timeout(18000)});
  if(!r.ok)throw Error('Kazakh speech unavailable');return {audio:new Uint8Array(await r.arrayBuffer()),cues:[] as Cue[],provider:'azure-speech'};
 }
 // The same online Kazakh voice used for the project's recorded clips.
 // This is a public read-aloud client identifier, not an account secret.
 const clientId='6A5AA1D4EAFF4E9FB37E23D68491D6F4';
 const seconds=Math.floor(Date.now()/1000)+11644473600;
 const ticks=BigInt(seconds-seconds%300)*10000000n;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(String(ticks)+clientId));
 const signature=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
 const id=crypto.randomUUID().replaceAll('-','');
 const url=new URL('https://api.msedgeservices.com/tts/cognitiveservices/websocket/v1');
 url.search=new URLSearchParams({'Ocp-Apim-Subscription-Key':clientId,'Sec-MS-GEC':signature,'Sec-MS-GEC-Version':'1-155.0.4283.45',ConnectionId:id}).toString();
 const response=await fetch(url,{headers:{Upgrade:'websocket',Origin:'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold','User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36 Edg/155.0.0.0'},signal:AbortSignal.timeout(15000)});
 const socket=(response as Response & {webSocket?:WebSocket}).webSocket;
 if(!socket)throw Error('Kazakh voice connection unavailable');
 return new Promise<{audio:Uint8Array;cues:Cue[];provider:string}>((resolve,reject)=>{
  const parts:Uint8Array[]=[],cues:Cue[]=[];let done=false,total=0,queue=Promise.resolve();
  const timer=setTimeout(()=>finish(Error('Kazakh voice timed out')),18000);
  function finish(error?:Error){if(done)return;done=true;clearTimeout(timer);try{socket!.close();}catch{}if(error||!total){reject(error||Error('No Kazakh audio'));return;}const audio=new Uint8Array(total);let at=0;for(const b of parts){audio.set(b,at);at+=b.length;}resolve({audio,cues,provider:'online-kazakh'});}
  socket.addEventListener('message',event=>{queue=queue.then(async()=>{
   if(done)return;const value=event.data;
   if(typeof value==='string'){
    if(/Path:turn.end\r?\n/i.test(value)){finish();return;}
    if(/Path:audio.metadata/i.test(value)){try{const m=JSON.parse(value.slice(value.indexOf('\r\n\r\n')+4));for(const item of m.Metadata||[]){if(item.Type!=='SentenceBoundary')continue;const d=item.Data;if(typeof d?.text?.Text==='string')cues.push({start:d.Offset/1e7,end:(d.Offset+d.Duration)/1e7,text:d.text.Text});}}catch{}}
   }else{
    const b=new Uint8Array(value instanceof ArrayBuffer?value:await value.arrayBuffer());if(b.length<2)return;const header=2+(b[0]<<8|b[1]);if(!/Path:audio/i.test(new TextDecoder().decode(b.subarray(2,header))))return;const chunk=b.slice(header);total+=chunk.length;if(total>1500000){finish(Error('Audio too large'));return;}parts.push(chunk);
   }
  }).catch(()=>finish(Error('Audio stream unavailable')));});
  socket.addEventListener('error',()=>finish(Error('Voice service unavailable')));
  socket.addEventListener('close',()=>{queue.then(()=>{if(!done)finish();});});
  try{
   (socket as WebSocket & {accept:()=>void}).accept();
   const stamp=new Date().toUTCString();
   socket.send('X-Timestamp:'+stamp+'\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n'+JSON.stringify({context:{synthesis:{audio:{metadataoptions:{sentenceBoundaryEnabled:true,wordBoundaryEnabled:false},outputFormat:'audio-24khz-48kbitrate-mono-mp3'}}}}));
   socket.send('X-RequestId:'+id+'\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:'+stamp+'\r\nPath:ssml\r\n\r\n'+ssml);
  }catch{finish(Error('Voice connection unavailable'));}
 });
}

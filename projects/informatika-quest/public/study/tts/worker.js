/* Quest local Kazakh speech. Piper/ISSAI voice + ONNX Runtime; see NOTICE.txt. */
'use strict';
const root=new URL('./',self.location.href).href;
let modelPromise;
const report=text=>self.postMessage({type:'progress',text});
async function read(url){const r=await fetch(new URL(url,root));if(!r.ok)throw Error('Дауыс файлы ашылмады: '+r.status);return r;}
async function engine(lang){
 importScripts(root+'ort.wasm.min.js',root+'piper_phonemize.js');
 ort.env.wasm.wasmPaths=root;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
 report(lang==='kk'?'Қазақша дауыс моделі ашылуда…':'Дауыс моделі ашылуда. Бірінші рет шамамен 63 МБ жүктеледі…');
 let config,model;
 if(lang!=='kk'){
  const all=await(await read('remote-voices.json')).json(),entry=all[lang];if(!entry)throw Error('Бұл тіл қолдау таппады.');config=await(await read(entry.config)).json();
  let cache;try{cache=await caches.open('iq-study-remote-voices-1')}catch{}
  let response=cache?await cache.match(entry.url):null;
  if(!response){response=await fetch(entry.url);if(!response.ok)throw Error('Дауыс моделін жүктеу үшін интернет қажет.');}
  const bytes=await response.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(n=>n.toString(16).padStart(2,'0')).join('');if(bytes.byteLength!==entry.bytes||hash!==entry.sha256)throw Error('Дауыс моделі толық жүктелмеді.');
  if(cache)try{await cache.put(entry.url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
  model=new Uint8Array(bytes);
 }else{
 const manifest=await(await read('manifest.json')).json();config=await(await read(manifest.config)).json();
 const parts=[];for(const part of manifest.parts){if(!/^voice-kk-\d+\.bin$/.test(part.url))throw Error('Дауыс жинағының пішімі дұрыс емес.');const bytes=await(await read(part.url)).arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(n=>n.toString(16).padStart(2,'0')).join('');if(hash!==part.sha256||bytes.byteLength!==part.bytes)throw Error('Дауыс файлы толық жүктелмеді.');parts.push(new Uint8Array(bytes));}
 model=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let offset=0;parts.forEach(p=>{model.set(p,offset);offset+=p.length});
 }
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
 return{session,config};
}
function wav(pcm,sampleRate){const b=new ArrayBuffer(44+pcm.length*2),d=new DataView(b);const str=(p,s)=>{for(let i=0;i<s.length;i++)d.setUint8(p+i,s.charCodeAt(i));};str(0,'RIFF');d.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,sampleRate,true);d.setUint32(28,sampleRate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,pcm.length*2,true);for(let i=0;i<pcm.length;i++)d.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,pcm[i]))*32767),true);return b;}
self.onmessage=async event=>{try{
 const{text,rate=1,lang='kk'}=event.data;if(typeof text!=='string'||!text.trim()||text.length>3500||!['kk','ru','en'].includes(lang))throw Error('Бір ретте 1–3500 таңба және дұрыс тіл таңдаңыз.');
 modelPromise??=engine(lang);const{session,config}=await modelPromise;
 const sentences=text.replace(/\r/g,'').match(/[^.!?\n]+[.!?]?/gu)||[text],chunks=[];
 for(const sentence of sentences){let line='';for(const word of sentence.trim().split(/\s+/u)){if(line.length+word.length>280&&line){chunks.push(line);line=''}line+=(line?' ':'')+word;}if(line)chunks.push(line)}
 const samples=[];let total=0;
 for(let i=0;i<chunks.length;i++){
  report('Дыбыс жасалуда · '+(i+1)+'/'+chunks.length);
  let parsed,err='';
  const module=await createPiperPhonemize({noInitialRun:true,noExitRuntime:true,print:s=>{try{parsed=JSON.parse(s).phoneme_ids}catch{}},printErr:s=>{err=s},locateFile:name=>new URL(name,root).href});
  module.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text:chunks[i]}]),'--espeak_data','/espeak-ng-data']);
  if(!Array.isArray(parsed)||!parsed.length)throw Error('Қазақша мәтін дыбысталмады. '+err.slice(0,80));
  const ids=BigInt64Array.from(parsed,n=>BigInt(n)),feeds={input:new ort.Tensor('int64',ids,[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.from([ids.length],BigInt),[1]),scales:new ort.Tensor('float32',Float32Array.from([config.inference.noise_scale,config.inference.length_scale/Math.max(.5,Math.min(1.6,rate)),config.inference.noise_w]),[3])};
  const result=await session.run(feeds),pcm=new Float32Array(result.output.data);samples.push(pcm,new Float32Array(Math.round(config.audio.sample_rate*.18)));total+=pcm.length+Math.round(config.audio.sample_rate*.18);
 }
 const combined=new Float32Array(total);let offset=0;for(const part of samples){combined.set(part,offset);offset+=part.length}const buffer=wav(combined,config.audio.sample_rate);self.postMessage({type:'done',buffer},[buffer]);
}catch(e){self.postMessage({type:'error',error:e instanceof Error?e.message:String(e)});}};

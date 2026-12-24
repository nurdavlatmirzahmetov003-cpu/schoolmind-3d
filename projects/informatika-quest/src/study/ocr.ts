import {createWorker} from 'tesseract.js'
import {languages,type StudyLang} from './model'
export async function recognizePhoto(image:string,lang:StudyLang,onProgress:(n:number)=>void,signal:AbortSignal){
 let worker:Awaited<ReturnType<typeof createWorker>>|undefined
 const base=new URL('study/ocr/',document.baseURI).href
 let rejectAbort:(e:Error)=>void=()=>{};const aborted=new Promise<never>((_,reject)=>rejectAbort=reject)
 const stop=()=>{void worker?.terminate();rejectAbort(new DOMException('Тану тоқтатылды.','AbortError'))};signal.addEventListener('abort',stop,{once:true});
 try{if(signal.aborted)throw new DOMException('Тану тоқтатылды.','AbortError');const pending=createWorker([languages.find(l=>l.id===lang)!.ocr,'eng'].filter((v,i,a)=>a.indexOf(v)===i),1,{workerPath:base+'worker.min.js',corePath:base,langPath:base+'lang',gzip:false,workerBlobURL:false,errorHandler:error=>rejectAbort(Error('Тану моделі ашылмады. Қосымшаны жаңартып немесе веб бетті қайта жүктеп көріңіз. '+String(error).slice(0,100))),logger:m=>{if(m.status==='recognizing text')onProgress(Math.round(m.progress*100))}});pending.then(w=>{worker=w;if(signal.aborted)void w.terminate()}).catch(()=>{});worker=await Promise.race([pending,aborted]);const{data}=await Promise.race([worker.recognize(image),aborted]);const text=data.text.trim();if(!text||!/[\p{L}\p{N}]{2,}/u.test(text))throw Error('Бұл суреттен мәтін табылмады. Кітап бетін жарық жерде, жақыннан түсіріңіз.');if(data.confidence<25)throw Error('Сурет сапасы төмен: мәтін сенімді танылмады. Қайта түсіріп немесе контрастты қосып көріңіз.');return{text,confidence:Math.round(data.confidence)}}finally{signal.removeEventListener('abort',stop);await worker?.terminate().catch(()=>{})}
}

import {Capacitor,registerPlugin,type PluginListenerHandle} from '@capacitor/core'
export type StudyVoice={id:string;name:string;lang:string;network:boolean}
export const studyNative=registerPlugin<{
 addListener(name:'speechState',fn:(data:{speaking:boolean;error?:string})=>void):Promise<PluginListenerHandle>
 pickPhoto():Promise<{dataUrl?:string;cancelled?:boolean}>
 voices():Promise<{voices:StudyVoice[];ready:boolean}>
 speak(o:{text:string;lang:string;voice?:string;rate:number}):Promise<void>
 stop():Promise<void>
 settings():Promise<void>
 copyText(o:{text:string}):Promise<void>
 audio(o:{text:string;lang:string;voice?:string;rate:number}):Promise<{base64:string}>
 exportFile(o:{name:string;mime:string;base64:string;share:boolean}):Promise<{cancelled?:boolean}>
}>('QuestStudy')
export const nativeStudy=Capacitor.isNativePlatform()
export async function deliver(blob:Blob,name:string,share=false){
 if(nativeStudy){if(blob.size>35*1024*1024)throw Error('Телефонда бір файлды экспорттау шегі — 35 МБ. PDF-ті бөліп көріңіз.');const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(Error('Файл оқылмады.'));r.onload=()=>resolve(String(r.result).split(',')[1]);r.readAsDataURL(blob)});const result=await studyNative.exportFile({name,mime:blob.type||'application/octet-stream',base64:data,share});if(result?.cancelled)throw Error('Файлды сақтау тоқтатылды.');return}
 const file=new File([blob],name,{type:blob.type});if(share&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:name});return}catch(e){if(e instanceof DOMException&&e.name==='AbortError')return;throw e}}
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}

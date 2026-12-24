import {validOrigin,reply} from '../../../../lib/academy';
import {env} from 'cloudflare:workers';
import {synthesizeKazakh} from '../../../../lib/ayu-speech';
export const dynamic='force-dynamic';
const limits=new Map<string,{count:number;until:number}>();
export async function POST(request:Request){
 if(!validOrigin(request))return reply({error:'Сұраныс қабылданбады.'},403);
 try{
  const raw=await request.text();if(raw.length>6000)return reply({error:'Мәтін тым ұзын.'},413);
  let b;try{b=JSON.parse(raw);}catch{return reply({error:'Мәтін дұрыс емес.'},400);}
  if(!b||typeof b.text!=='string'||!b.text.trim()||b.text.length>1600)return reply({error:'Дауыс мәтіні 1–1600 таңба болуы керек.'},400);
  const key=request.headers.get('cf-connecting-ip')||'local',now=Date.now();
  if(limits.size>500)for(const [k,v]of limits)if(v.until<now)limits.delete(k);
  let limit=limits.get(key);if(!limit||limit.until<now){limit={count:0,until:now+60000};limits.set(key,limit);}if(++limit.count>24)return reply({error:'Дауысқа бір сәттен кейін қайта орал.'},429);
  const emotion=['happy','celebrate','laugh','surprise','sad','hurt','angry','greet','encourage','explain'].includes(b.emotion)?b.emotion:'explain';
  const result=await synthesizeKazakh(b.text.trim(),emotion,env as unknown as Record<string,string>);
  if(result.audio.length<500)throw Error('Empty audio');
  let binary='';for(let i=0;i<result.audio.length;i+=16384)binary+=String.fromCharCode(...result.audio.subarray(i,i+16384));
  return reply({audio:btoa(binary),cues:result.cues,locale:'kk-KZ',voice:'kk-KZ-AigulNeural'});
 }catch{return reply({error:'Қазақша дауыс қазір қолжетімсіз. Мәтіннен жалғастырып, қайта тыңдап көр.'},503);}
}

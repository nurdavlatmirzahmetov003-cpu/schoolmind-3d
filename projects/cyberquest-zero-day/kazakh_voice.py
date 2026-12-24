"""Native Kazakh voice. Only authored tutor phrases are sent for synthesis.

Prepared clips work offline; free-form player notes are never sent to a voice service.
"""
import asyncio
import hashlib
import json
import re
import threading
from pathlib import Path

ROOT=Path(__file__).resolve().parent
KK=json.loads((ROOT/'assets/cybot-kk.json').read_text(encoding='utf-8'))
def localize(response,event):
 r=dict(response);intent=getattr(event,'event','hint');mission=getattr(event,'mission',None);lesson=KK['missions'].get(mission)
 if intent=='greeting':text=KK['greeting']
 elif intent=='progress':text=KK['progress']
 elif intent=='question' and not lesson:text=KK['unsupported']
 elif not lesson:text=KK['explore']
 elif intent=='lesson':text=lesson['lesson']
 elif intent in ('enter','mission_open'):text=lesson['intro']
 elif intent=='submission' and getattr(event,'score',0)==100:text=KK['success']
 else:
  text=lesson['issues'].get(r.get('issue'),lesson['hint'])
  if r.get('hintLevel',0)>=1:text+=' '+lesson['hint']
  if r.get('hintLevel',0)>=2:text+=' '+lesson['lesson']
 r.update(text=text,intent=intent,language='kk-KZ',xp=event.progress.get('xp',0),completed=len(event.progress.get('missions',{})),score=getattr(event,'score',None));return r

def chunks(text):return [v.strip() for v in re.split(r'(?<=[.!?])\s+',text) if v.strip()]

def authored_phrases():
 from simulation import fresh,goals,hint_for,SPECS,MISTAKE_MESSAGES
 values=[]
 def walk(v):
  if isinstance(v,str):values.append(v)
  elif isinstance(v,dict):
   for x in v.values():walk(x)
 walk(KK)
 values+=['Барлық тәжірибелік қадам орындалды. Есепті экспорттап, нәтижені сақтай аласың.',*MISTAKE_MESSAGES]
 for mission,spec in SPECS.items():
  state=fresh(mission);hint=hint_for(state);values += [hint,spec['brief']+' Тек белгіге сенбей, нәтижені журнал, хэш немесе пакет сынағымен раста.']
  for label,_ in goals(state):values.append(label+'. '+hint)
 return set(part for text in values for part in chunks(text))

class KazakhSpeech:
 def __init__(self,directory):
  self.directory=Path(directory);self.directory.mkdir(parents=True,exist_ok=True);self.allowed=authored_phrases();self.lock=threading.Lock()
 def target(self,text):return self.directory/(hashlib.sha256(('aigul-clear-v1:'+text).encode()).hexdigest()+'.mp3')
 def render(self,text):
  if text not in self.allowed:raise RuntimeError('Бұл мәтін қазақша дауыс қорында жоқ. Субтитр сақталады.')
  target=self.target(text)
  if target.exists() and target.stat().st_size>1000:return target
  with self.lock:
   if target.exists() and target.stat().st_size>1000:return target
   import edge_tts
   async def synth():
    temporary=target.with_suffix('.part')
    try:
     await edge_tts.Communicate(text,voice='kk-KZ-AigulNeural',rate='-2%',pitch='+0Hz').save(str(temporary))
     temporary.replace(target)
    finally:temporary.unlink(missing_ok=True)
   try:asyncio.run(asyncio.wait_for(synth(),timeout=16))
   except Exception as exc:raise RuntimeError('Қазақша дауыс уақытша қолжетімсіз. Дайын аудио мен субтитрді пайдалан.') from exc
  return target

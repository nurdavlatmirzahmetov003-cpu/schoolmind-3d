"""Prepare authored native-Kazakh phrases once. Player text is never included."""
import asyncio
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import edge_tts
from kazakh_voice import KazakhSpeech
async def main():
 root=Path(__file__).resolve().parents[1];voice=KazakhSpeech(root/'assets/audio/kk');semaphore=asyncio.Semaphore(3);count=0;failures=[]
 async def build(text):
  nonlocal count
  async with semaphore:
   target=voice.target(text)
   if not target.exists() or target.stat().st_size<1000:
    for attempt in range(3):
     try:
      await asyncio.wait_for(edge_tts.Communicate(text,voice='kk-KZ-AigulNeural',rate='-2%',pitch='+0Hz').save(str(target)),timeout=35);break
     except Exception:
      target.unlink(missing_ok=True)
      if attempt==2:failures.append(text)
      else:await asyncio.sleep(1+attempt)
   count+=1
   if count%15==0:print(f'Kazakh voice {count}/{len(voice.allowed)}',flush=True)
 await asyncio.gather(*(build(text) for text in sorted(voice.allowed)))
 (voice.directory/'manifest.json').write_text(json.dumps({'voice':'kk-KZ-AigulNeural','rate':'-2%','pitch':'+0Hz','phrases':len(voice.allowed),'ready':len(voice.allowed)-len(failures),'failures':failures},ensure_ascii=False,indent=2),encoding='utf-8')
 print('Kazakh voice complete:',len(voice.allowed)-len(failures),'/',len(voice.allowed),flush=True)
 if failures:raise SystemExit(1)
if __name__=='__main__':asyncio.run(main())

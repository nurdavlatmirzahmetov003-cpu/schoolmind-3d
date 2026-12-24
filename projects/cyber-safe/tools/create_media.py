from pathlib import Path
import json,subprocess,math,textwrap,asyncio
from PIL import Image,ImageDraw,ImageFont
import imageio_ffmpeg
r=Path(__file__).resolve().parents[1];mods=json.loads((r/'tools/lesson-data.json').read_text(encoding='utf-8'));out=r/'dist/media';out.mkdir(exist_ok=True)
font=r/'dist/fonts/NotoSans-Regular.ttf';f=lambda n:ImageFont.truetype(str(font),n)
W,H,FPS=960,540,8;ff=imageio_ffmpeg.get_ffmpeg_exe();audio_ok={}
async def voices():
 try:import edge_tts
 except ImportError:return
 sem=asyncio.Semaphore(2)
 async def one(m):
  async with sem:
   if (out/(m['id']+'.mp3')).exists():audio_ok[m['id']]=True;return
   try:
    await asyncio.wait_for(edge_tts.Communicate('. '.join(m['video'])+'.',voice='kk-KZ-DauletNeural',rate='-5%').save(str(out/(m['id']+'.mp3'))),35);audio_ok[m['id']]=True
   except Exception as e:print('Narration unavailable:',m['id'],type(e).__name__,flush=True)
 await asyncio.gather(*(one(m) for m in mods))
asyncio.run(voices())
base=Image.new('RGB',(W,H));d=ImageDraw.Draw(base)
for y in range(H):d.line((0,y,W,y),fill=(9+int(y/H*6),18+int(y/H*9),35+int(y/H*10)))
for x in range(0,W,36):d.line((x,0,x,H),fill=(18,34,51))
for y in range(0,H,36):d.line((0,y,W,y),fill=(18,34,51))
for m in mods:
 target=out/(m['id']+'.mp4');args=[ff,'-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-']
 if audio_ok.get(m['id']):args+=['-i',str(out/(m['id']+'.mp3')),'-af','apad','-c:a','aac','-b:a','96k']
 args+=['-t','18','-c:v','libx264','-preset','ultrafast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(target)]
 p=subprocess.Popen(args,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 for frame in range(18*FPS):
  t=frame/FPS;scene=min(2,int(t/6));img=base.copy();dr=ImageDraw.Draw(img);dr.rounded_rectangle((42,38,918,502),22,fill=(15,29,48),outline=(45,78,101),width=2);dr.text((73,62),'CYBERSAFE  /  QORGAN',font=f(16),fill=(122,221,209));dr.text((73,103),m['title'],font=f(33),fill=(233,244,254));dr.text((73,159),f'0{scene+1} / 03   ҚАУІПСІЗ ӘРЕКЕТ',font=f(13),fill=(116,153,177))
  dr.rounded_rectangle((73,205,886,396),18,fill=(21,48,62),outline=(49,100,107),width=2)
  lines=textwrap.wrap(m['video'][scene],width=42)
  for i,line in enumerate(lines):dr.text((108,252+i*43),line,font=f(29),fill=(167,239,220))
  for i in range(3):
   cx=779+i*29;cy=172+math.sin(t*2+i)*6;dr.ellipse((cx,cy,cx+8,cy+8),fill=(103,205,191) if i<=scene else (51,77,97))
  dr.rounded_rectangle((73,431,886,438),3,fill=(37,62,80));dr.rounded_rectangle((73,431,73+max(3,int(813*t/18)),438),3,fill=(113,229,207));dr.text((73,460),'Тоқта. Байқа. Тексер. Қауіпсіз таңда.',font=f(15),fill=(122,154,177))
  if frame==0:img.save(out/(m['id']+'.jpg'),quality=93)
  p.stdin.write(img.tobytes())
 p.stdin.close();assert p.wait()==0,m['id']
 captions='WEBVTT\n\n'+'\n'.join(f'{i+1}\n00:00:{i*6:02d}.000 --> 00:00:{(i+1)*6:02d}.000\n{text}\n' for i,text in enumerate(m['video']));(out/(m['id']+'.vtt')).write_text(captions,encoding='utf-8');print('Video ready:',m['id'],target.stat().st_size,'narrated',audio_ok.get(m['id'],False),flush=True)
(out/'manifest.json').write_text(json.dumps({'seconds':18,'videos':8,'narration':audio_ok,'author':'CyberSafe educational animations, generated for this project','voice':'kk-KZ-DauletNeural when available'},ensure_ascii=False,indent=2),encoding='utf-8')

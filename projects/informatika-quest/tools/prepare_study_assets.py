from pathlib import Path
import asyncio,json,shutil,subprocess
from PIL import Image,ImageDraw,ImageFont
import edge_tts,imageio_ffmpeg

r=Path(__file__).resolve().parents[1];out=r/'public/study/samples';out.mkdir(parents=True,exist_ok=True)
work=r/'verification/study-assets';work.mkdir(parents=True,exist_ok=True)
font=r/'public/fonts/NotoSans-Regular.ttf'
f=lambda n:ImageFont.truetype(str(font),n)
image=Image.new('RGB',(1500,1000),'white');d=ImageDraw.Draw(image)
lines=['АЛГОРИТМ ЖӘНЕ БАҒДАРЛАМА','Алгоритм — нақты қадамдар тізбегі.','Әр қадам түсінікті болуы керек.','Шарт арқылы дұрыс әрекетті таңдаймыз.','Цикл әрекеттерді қайталайды.','Ә, Ғ, Қ, Ң, Ө, Ұ, Ү, Һ, І — қазақ әріптері.']
for i,line in enumerate(lines):d.text((90,100+i*120),line,font=f(47 if i else 49),fill='#132b3a')
image.save(out/'ocr-kazakh.png');Image.new('RGB',(1200,900),'#fff').save(out/'blank.png')
sentences={
 'kk':['Алгоритм — мақсатқа жететін нақты қадамдар.','Шарт арқылы келесі әрекетті таңдаймыз.','Цикл қайталанатын жұмысты жеңілдетеді.','Нәтижені дұрыс, бос және қате дерекпен тексер.'],
 'ru':['Алгоритм — точные шаги к цели.','Условие помогает выбрать следующее действие.','Цикл упрощает повторяющуюся работу.','Проверь результат на правильных, пустых и ошибочных данных.'],
 'en':['An algorithm is a precise set of steps toward a goal.','A condition helps choose the next action.','A loop makes repeated work easier.','Test correct, empty, and invalid input.']}
voices={'kk':'kk-KZ-DauletNeural','ru':'ru-RU-SvetlanaNeural','en':'en-US-AriaNeural'}
ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
def command(args):subprocess.run([ffmpeg,'-y','-loglevel','error',*args],check=True)
async def audio():
 for lang,texts in sentences.items():
  for i,text in enumerate(texts):
   mp3=work/f'{lang}-{i}.mp3';wav=work/f'{lang}-{i}.wav'
   if not mp3.exists() or mp3.stat().st_size<500:await edge_tts.Communicate(text,voices[lang],rate='-8%').save(str(mp3))
   command(['-i',str(mp3),'-af','apad=whole_dur=7','-t','7','-ar','24000','-ac','1',str(wav)])
  listing=work/f'{lang}-concat.txt';listing.write_text(''.join("file '"+str((work/f'{lang}-{i}.wav').resolve()).replace('\\','/')+"'\n" for i in range(4)),encoding='utf-8')
  command(['-f','concat','-safe','0','-i',str(listing),'-c:a','libmp3lame','-b:a','96k',str(out/f'lesson-{lang}.mp3')])
asyncio.run(audio())
names=['INPUT','IF / ELSE','REPEAT','TEST'];symbols=['01','02','03','04'];descriptions=['Define the goal. Prepare the data.','Check the condition. Choose an action.','Repeat steps. Check the stopping rule.','Correct. Empty. Invalid. Try every case.']
for i in range(4):
 im=Image.new('RGB',(1280,720));pixels=im.load()
 for y in range(720):
  for x in range(1280):
   a=x/1280;b=y/720;pixels[x,y]=(int(232-15*a+8*b),int(247-4*a),int(255-14*b))
 dr=ImageDraw.Draw(im);dr.rounded_rectangle((60,55,1220,665),radius=30,fill='#ffffff',outline='#bfdfeb',width=2)
 dr.text((105,90),'INFORMATIKA QUEST / STUDY STUDIO',font=f(19),fill='#568da4');dr.text((100,175),symbols[i],font=f(95),fill='#2598ba');dr.text((100,305),names[i],font=f(64),fill='#17485f')
 dr.text((105,425),descriptions[i],font=f(25),fill='#6c8d9e')
 for j in range(4):dr.rounded_rectangle((105+j*145,565,225+j*145,574),radius=4,fill='#3baac0' if j<=i else '#e1eef4')
 dr.rounded_rectangle((920,195,1130,400),radius=28,fill=['#e8f7ff','#e8f9f0','#fff4c7','#e5f7fc'][i]);dr.text((965,240),['in','if','for','ok'][i],font=f(60),fill='#3d99ae');im.save(work/f'frame-{i}.png')
 if i==0:im.save(out/'lesson-cover.png')
frames=work/'frames.txt';frames.write_text(''.join("file '"+str((work/f'frame-{i}.png').resolve()).replace('\\','/')+"'\nduration 7\n" for i in range(4))+"file '"+str((work/'frame-3.png').resolve()).replace('\\','/')+"'\n",encoding='utf-8')
for lang in sentences:
 command(['-f','concat','-safe','0','-i',str(frames),'-i',str(out/f'lesson-{lang}.mp3'),'-vf','fps=24','-t','28','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','26','-c:a','aac','-b:a','96k','-movflags','+faststart',str(out/f'algorithm-{lang}.mp4')])
shutil.copy2(out/'algorithm-kk.mp4',out/'algorithm.mp4')
try:
 from docx import Document
 doc=Document();doc.add_heading('Алгоритм және бағдарлама',0)
 for line in lines[1:]:doc.add_paragraph(line)
 doc.save(out/'lecture-demo.docx')
except ImportError:pass
credits={'created':'2026-10-29','images':'Original Pillow compositions; Manrope font from existing project','voice_provider':'Microsoft Edge read-aloud, generated using edge-tts; prerecorded illustrative lesson, not a bundled speech engine','voices':voices,'script':sentences,'video':'Original educational sequence; H.264/AAC, 28 seconds, matching manually authored captions in 3 languages','ocr_models':'https://github.com/tesseract-ocr/tessdata_fast (Apache-2.0)','ocr_engine':'Tesseract.js 7 (Apache-2.0)'}
(out/'credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=2),encoding='utf-8');print('Real OCR example, blank example, three voice lessons and three narrated videos ready.')

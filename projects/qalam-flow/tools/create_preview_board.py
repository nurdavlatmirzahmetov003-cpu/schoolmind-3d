"""Compose a showcase from verified native Android screenshots without changing their UI."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import shutil
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'previews'
for f in (P/'verified-final').glob('*.png'):shutil.copy2(f,P/f.name)
FONT=ROOT/'app/src/main/res/font/nunito_sans_variable.ttf'
def font(size,weight=600):
 f=ImageFont.truetype(str(FONT),size)
 axes=f.get_variation_axes()
 values=[a['default'] for a in axes]
 for i,a in enumerate(axes):
  if a['name']==b'Weight':values[i]=weight
 f.set_variation_by_axes(values)
 return f
W,H=2180,1080
out=Image.new('RGB',(W,H),'#F8F6FC')
d=ImageDraw.Draw(out)
for y in range(H):
 t=y/H;d.line((0,y,W,y),fill=(int(244+7*t),int(240+8*t),int(253-1*t)))
layer=Image.new('RGBA',(W,H));ld=ImageDraw.Draw(layer)
ld.ellipse((1640,-240,2350,470),fill=(192,228,239,95));ld.ellipse((-340,570,300,1250),fill=(236,216,232,85));layer=layer.filter(ImageFilter.GaussianBlur(65));out=Image.alpha_composite(out.convert('RGBA'),layer)
d=ImageDraw.Draw(out)
d.text((62,36),'QalamFlow',font=font(64,750),fill='#39364F')
d.rounded_rectangle((458,54,710,108),radius=27,fill='#E9E3F8');d.text((482,68),'PREMIUM  ·  1.1',font=font(24,700),fill='#7061AA')
d.text((64,124),'Сенің ойларың — сенің әлемің.',font=font(29,500),fill='#6B6D86')
shots=[('welcome.png','Қош келдің'),('home.png','Басты бет'),('home-notes.png','Ойлар'),('editor.png','Жазу'),('statistics.png','Статистика'),('profile.png','Профиль')]
start=52;gap=28;sw=318
for i,(name,label) in enumerate(shots):
 x=start+i*(sw+gap);y=222
 im=Image.open(P/name).convert('RGB');height=round(im.height*sw/im.width);im=im.resize((sw,height),Image.Resampling.LANCZOS)
 shadow=Image.new('RGBA',out.size);sd=ImageDraw.Draw(shadow);sd.rounded_rectangle((x-4,y+5,x+sw+4,y+height+15),radius=26,fill=(105,94,148,48));shadow=shadow.filter(ImageFilter.GaussianBlur(12));out=Image.alpha_composite(out,shadow)
 d=ImageDraw.Draw(out);d.rounded_rectangle((x-5,y-5,x+sw+5,y+height+5),radius=26,fill='#FEFDFF',outline='#E2DCEB',width=1)
 mask=Image.new('L',im.size,0);ImageDraw.Draw(mask).rounded_rectangle((0,0,sw-1,height-1),radius=22,fill=255);out.paste(im,(x,y),mask)
 d=ImageDraw.Draw(out);bbox=d.textbbox((0,0),label,font=font(24,650));d.text((x+(sw-(bbox[2]-bbox[0]))/2,y+height+26),label,font=font(24,650),fill='#5C5774')
d.text((64,1026),'Android экрандарынан алынған нақты көріністер',font=font(22,500),fill='#77798D')
out.convert('RGB').save(P/'QalamFlow-Premium.png')
print('QalamFlow-Premium.png ready from six native screenshots.')

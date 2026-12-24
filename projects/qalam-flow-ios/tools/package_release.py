from pathlib import Path
import hashlib, json, zipfile
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'deliverables';OUT.mkdir(exist_ok=True)
EXCLUDE={'.git','node_modules','DerivedData','xcuserdata','__pycache__','.sites'}
def archive(name,items):
    dest=OUT/name
    with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
        for file,relative in items:
            if file.is_file() and not any(p in EXCLUDE for p in file.relative_to(ROOT).parts): z.write(file,relative)
    with zipfile.ZipFile(dest) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(set(z.namelist())), 'Duplicate archive entry'
    return {'file':name,'bytes':dest.stat().st_size,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
docs=[ROOT/x for x in ['README.md','PUBLISHING_AND_UNITY_KK.md','TEST_REPORT.md']]
native=[(p,'QalamFlow-iOS/'+p.relative_to(ROOT/'ios').as_posix()) for p in (ROOT/'ios').rglob('*') if p.is_file()]
native += [(p,'QalamFlow-iOS/'+p.name) for p in docs]
web=[(p,'QalamFlow-iPhone-Web/'+p.relative_to(ROOT/'web').as_posix()) for p in (ROOT/'web').rglob('*') if p.is_file() and '.git' not in p.parts and '.openai' not in p.parts]
web += [(p,'QalamFlow-iPhone-Web/'+('IPHONE_GUIDE.md' if p.name=='README.md' else p.name)) for p in docs]
reports=[p for p in (ROOT/'verification').glob('*.json') if p.name not in {'qa-export.json'}]
allfiles=[(p,'QalamFlow-iPhone/'+p.relative_to(ROOT).as_posix()) for p in ROOT.rglob('*') if p.is_file() and not any(part in {'verification','deliverables','.git','node_modules','.sites'} for part in p.relative_to(ROOT).parts)]
allfiles += [(p,'QalamFlow-iPhone/verification/'+p.name) for p in reports]
# Real Chromium captures, cropped to the iPhone viewport, clearly labelled as web UI.
font=str(ROOT/'web/dist/assets/nunito.ttf')
board=Image.new('RGB',(1790,1130),'#F9F8FD');draw=ImageDraw.Draw(board)
draw.text((58,30),'QalamFlow for iPhone',font=ImageFont.truetype(font,45),fill='#303247')
draw.text((60,88),'Safari / PWA · қазақша жеке кеңістік',font=ImageFont.truetype(font,22),fill='#7A73D8')
for index,(name,label) in enumerate([('iphone-login','Қош келдің'),('iphone-home','Менің жазбаларым'),('iphone-detail','Менің ойым'),('iphone-profile','Менің әлемім')]):
    screenshot=Image.open(ROOT/'previews'/f'{name}.png').convert('RGB');screenshot=screenshot.crop((0,0,screenshot.width,min(screenshot.height,1704)))
    screenshot.thumbnail((390,850))
    x=60+index*430;y=155
    draw.rounded_rectangle((x-8,y-8,x+398,y+860),radius=38,fill='#E6E1F2')
    mask=Image.new('L',screenshot.size,0);ImageDraw.Draw(mask).rounded_rectangle((0,0,screenshot.width,screenshot.height),radius=28,fill=255)
    board.paste(screenshot,(x,y),mask)
    draw.text((x+8,1030),label,font=ImageFont.truetype(font,23),fill='#5F58B0')
draw.text((60,1090),'Браузер скриншоттары · Native iOS build әлі Mac-та тексерілуі тиіс',font=ImageFont.truetype(font,18),fill='#666B83')
board.save(ROOT/'previews/QalamFlow-iPhone.png')
results=[archive('QalamFlow-iOS-Xcode.zip',native),archive('QalamFlow-iPhone-Web.zip',web),archive('QalamFlow-iPhone-Full.zip',allfiles)]
(OUT/'checksums.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
print(json.dumps(results,indent=2))

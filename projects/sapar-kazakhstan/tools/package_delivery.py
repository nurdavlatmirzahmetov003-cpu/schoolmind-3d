from pathlib import Path
import json,re,html,shutil,zipfile,hashlib
ROOT=Path(__file__).resolve().parents[1]
credits=json.loads((ROOT/'app/src/main/assets/photo_credits.json').read_text(encoding='utf-8'))
def clean(o):return html.unescape(re.sub('<[^>]*>','',o.get('value',''))).replace('\n',' ').replace('|',' / ')
lines=['# Sapar — фотосурет авторлары және лицензиялар','','Барлық фотосуреттер Wikimedia Commons файлдарының бастапқы лицензиясы бойынша таратылады. Өлшемі кішірейтілді, JPEG ретінде сақталды; карточкада көрсету үшін қиылады. Түпнұсқа авторлары сақталған. CC BY-SA фотоларының өңделген көшірмелері сол CC BY-SA лицензиясы бойынша беріледі. Өзге лицензиялар әр файлдың сілтемесінде көрсетілген.','','| № | Орын | Автор | Лицензия | Түпнұсқа |','|---|---|---|---|---|']
for c in sorted(credits,key=lambda x:x['id']):
    m=c['metadata'];lines.append(f"| {c['id']} | {c['name']} | {clean(m.get('Artist',{}))} | {clean(m.get('LicenseShortName',{}))} | [{c['file'].replace('|',' ')}]({c['page']}) |")
    assert m.get('LicenseShortName'), c['name']+' missing license'
assert len(credits)==32
(ROOT/'PHOTO_CREDITS.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
out=ROOT/'delivery';out.mkdir(exist_ok=True)
apk=ROOT/'app/build/outputs/apk/debug/app-debug.apk'
if apk.exists():
    shutil.copy2(apk,out/'Sapar-debug.apk')
    (out/'SHA256.txt').write_text(hashlib.sha256(apk.read_bytes()).hexdigest()+'  Sapar-debug.apk\n',encoding='utf-8')
    with zipfile.ZipFile(out/'Sapar-AndroidStudio.zip','w',zipfile.ZIP_DEFLATED) as z:
        for p in ROOT.rglob('*'):
            relative=p.relative_to(ROOT)
            if not p.is_file() or any(part in {'.gradle','.idea','.git','build','delivery','versions','__pycache__'} for part in relative.parts):continue
            if p.name in {'google-java-format.jar','finish_sources.py','local.properties'}:continue
            z.write(p,Path('SaparKazakhstan')/relative)
    print('APK MB:',round(apk.stat().st_size/1024**2,2),'Photos:',len(credits))

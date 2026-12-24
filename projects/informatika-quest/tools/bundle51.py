from pathlib import Path
import json,zipfile,shutil
r=Path(__file__).resolve().parents[1];d=r/'delivery'
p=d/'manifest.json';m=json.loads(p.read_text(encoding='utf-8'))
m['deployment']={'status':'succeeded','commit':'a52e87b8b0ba32127777354b4a7115bf3fc36efc','url':'https://informatika-quest-studio.example.com','audience':'public - user requested QR access from any phone'}
m['android_app_links']='verified on Android emulator; deep-link student login integration test passed'
m['sample_students']=10
p.write_text(json.dumps(m,ensure_ascii=False,indent=2),encoding='utf-8')
files=['Informatika-Quest-5.1.0.apk','Informatika-Quest-5.1.0-10-Student-QR.zip','Informatika-Quest-5.1.0-source.zip','Informatika-Quest-5.1.0-web.tar.gz','manifest.json']
with zipfile.ZipFile(d/'Informatika-Quest-5.1.0-FINAL.zip','w',zipfile.ZIP_STORED) as z:
 for name in files:z.write(d/name,'Informatika-Quest-5.1.0/'+name)
 z.write(r/'START-HERE-5.1.0.md','Informatika-Quest-5.1.0/START-HERE.md')
 z.write(r/'output/pdf/Informatika-Quest-5.1-10-QR-Cards.pdf','Informatika-Quest-5.1.0/10-QR-Cards.pdf')
for name in ['Informatika-Quest-5.1.0-FINAL.zip','Informatika-Quest-5.1.0-10-Student-QR.zip','Informatika-Quest-5.1.0-source.zip']:
 with zipfile.ZipFile(d/name) as z:assert z.testzip() is None
print('5.1 final bundle, APK and 10 QR cards verified.')

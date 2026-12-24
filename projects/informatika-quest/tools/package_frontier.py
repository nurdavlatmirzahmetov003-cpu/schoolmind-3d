from pathlib import Path
import json,hashlib,zipfile,shutil,os,xml.etree.ElementTree as ET

r=Path(__file__).resolve().parents[1];out=r/'delivery';out.mkdir(exist_ok=True)
engine=json.loads(Path('D:/Unity/QuestArtifacts/frontier-final-play/checks.json').read_text())
assert engine['passed']==80
log=Path('D:/Unity/QuestArtifacts/android-frontier6-host.log').read_text(encoding='utf-8',errors='replace')
assert 'BUILD SUCCESSFUL' in log,'Latest Android tests have not passed'
cases={};failures=[]
for p in (r/'android/app/build/outputs/androidTest-results/connected/debug').rglob('TEST-*.xml'):
 for c in ET.parse(p).getroot().iter('testcase'):
  cases[(c.get('classname'),c.get('name'))]=c
  if c.find('failure') is not None or c.find('error') is not None:failures.append(c.get('name'))
assert len(cases)>=11 and not failures
assert any('UnityInstrumentedTest' in str(key) for key in cases)
apk=out/'Informatika-Quest-6.0.0.apk';shutil.copy2(r/'android/app/build/outputs/apk/debug/app-debug.apk',apk)
build=json.loads((r/'public/unity/build/manifest.json').read_text())
with zipfile.ZipFile(apk) as z:
 count=0
 for file in (r/'dist').rglob('*'):
  if not file.is_file() or '.well-known' in file.parts:continue
  relative=file.relative_to(r/'dist').as_posix();assert z.read('assets/public/'+relative)==file.read_bytes(),relative;count+=1
 assert b'BLACKOUT' in z.read('assets/public/unity/index.html')

def pack(folder,destination,prefix,skip):
 with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for base,dirs,files in os.walk(folder):
   base=Path(base);relative=base.relative_to(folder)
   dirs[:]=[d for d in dirs if d not in skip and (relative/d).as_posix() not in {'android/app/src/main/assets/public'}]
   for name in files:
    p=base/name
    if name.endswith(('.log','.tsbuildinfo')) or name in {'local.properties','capacitor.config.js','capacitor.config.d.ts','vite.config.js','vite.config.d.ts'}:continue
    if p.is_symlink():continue
    z.write(p,prefix+'/'+p.relative_to(folder).as_posix())
 with zipfile.ZipFile(destination) as z:assert z.testzip() is None

unity=out/'Quest-Frontier-6.0-Unity.zip'
pack(r/'unity/BinaryIslands',unity,'BinaryIslands',{'Library','Temp','Logs','UserSettings','obj'})
with zipfile.ZipFile(unity,'a',zipfile.ZIP_DEFLATED) as z:
 z.write(r/'unity/MODEL-CREDITS.json','MODEL-CREDITS.json');z.write(r/'START-HERE-6.0.0.md','START-HERE-6.0.0.md')
source=out/'Informatika-Quest-6.0.0-source.zip'
pack(r,source,'InformatikaQuest',{'node_modules','.git','.gradle','build','versions','delivery','verification','report','.idea','dist','web-release','Library','Temp','Logs','UserSettings','obj','__pycache__'})
# The general source walker excludes generated build directories. Add the exact tested Unity payload explicitly.
with zipfile.ZipFile(source,'a',zipfile.ZIP_DEFLATED) as z:
 for p in (r/'public/unity/build').rglob('*'):
  if p.is_file():z.write(p,'InformatikaQuest/'+p.relative_to(r).as_posix())
shutil.copy2(r/'START-HERE-6.0.0.md',out/'START-HERE-6.0.0.md')
proof=out/'Quest-Frontier-6.0-Renders';proof.mkdir(exist_ok=True)
for p in Path('D:/Unity/QuestArtifacts/frontier-final-play').glob('*.png'):shutil.copy2(p,proof/p.name)
manifest={'version':'6.0.0','date':'2026-10-22','apk':{'file':apk.name,'bytes':apk.stat().st_size,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest()},'unity':{'file':unity.name,'editor':'6000.3.26f1','glb_models':6,'engine_checks':engine['passed'],'operations':{'VECTOR':'5/5','BLACKOUT':'5/5','SENTINEL':'5/5'},'model_orientation':'Imported GLB root rotations preserved; car and spaceship renders reviewed; visual wheel meshes grouped by position'},'source':source.name,'validation':{'android_tests':len(cases),'android_failures':0,'android_webgl':'All three operations created, WebGL2 context valid, on-foot movement verified in real Android WebView with hardware GPU emulator','apk_web_assets_verified':count,'unity_data_chunks':len(build['dataChunks']),'unity_data_sha256':build['dataSha256'],'web_build':'passed','web_and_classroom_unit_tests':'passed','desktop_browser_ui':'unavailable: CUA kernel could not write its assets; no browser visual verification claimed','renders':'Actual Unity Camera.Render, 1920x1080'},'classroom':'Teacher panel, 10 fictional student QR accounts, existing offline SQLite/file exchange preserved','web':'https://informatika-quest-studio.example.com/','web_publication':'pending','model_credits':'unity/MODEL-CREDITS.json'}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf-8')
print(json.dumps({'apkBytes':apk.stat().st_size,'androidTests':len(cases),'unityChecks':engine['passed'],'verifiedAssets':count,'unityZip':str(unity),'sourceZip':str(source)},ensure_ascii=False))

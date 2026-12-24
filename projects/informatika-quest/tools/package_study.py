from pathlib import Path
import os,json,shutil,zipfile,hashlib,xml.etree.ElementTree as ET
r=Path(__file__).resolve().parents[1];out=r/'delivery';out.mkdir(exist_ok=True)
proofs=r/'verification/study-final';proofs.mkdir(exist_ok=True)
cases={}
for folder in [r/'verification/study-android-current',r/'android/app/build/outputs/androidTest-results/connected/debug']:
 for file in folder.rglob('TEST-*.xml'):
  root=ET.parse(file).getroot()
  for c in root.findall('testcase'):cases[(c.get('classname'),c.get('name'))]=(c.find('failure') is None and c.find('error') is None)
  dest=proofs/('full-suite.xml' if 'study-android-current' in str(folder) else 'unity-boot-regression.xml');shutil.copy2(file,dest)
assert len(cases)==15 and all(cases.values()),cases
assert 'BUILD SUCCESSFUL' in Path('D:/Unity/QuestArtifacts/study-android-unity-boot.log').read_text(encoding='utf-8',errors='replace')
unit=json.loads((r/'verification/study-tests/checks.json').read_text());assert unit['checks']==13
apk=out/'Informatika-Quest-7.0.0.apk';shutil.copy2(r/'android/app/build/outputs/apk/debug/app-debug.apk',apk)
with zipfile.ZipFile(apk) as z:
 assets=0
 for file in (r/'dist').rglob('*'):
  if not file.is_file() or '.well-known' in file.parts:continue
  assert z.read('assets/public/'+file.relative_to(r/'dist').as_posix())==file.read_bytes(),file;assets+=1
 for lang in ['kaz','rus','eng']:assert z.read('assets/public/study/ocr/lang/'+lang+'.traineddata')== (r/'public/study/ocr/lang'/(lang+'.traineddata')).read_bytes()
 assert 'assets/public/fonts/NotoSans-Regular.ttf' in z.namelist()
 assert 'assets/public/study/samples/algorithm-kk.mp4' in z.namelist()

source=out/'Informatika-Quest-7.0.0-source.zip';skip={'node_modules','.git','.gradle','build','dist','delivery','verification','versions','report','design','.idea','Library','Temp','Logs','UserSettings','obj','__pycache__'}
with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for base,dirs,files in os.walk(r):
  base=Path(base);relative=base.relative_to(r)
  dirs[:]=[d for d in dirs if d not in skip and d!='web-release' and (relative/d).as_posix()!='android/app/src/main/assets/public']
  for name in files:
   if name.endswith(('.log','.tsbuildinfo')) or name=='local.properties':continue
   f=base/name
   if not f.is_symlink():z.write(f,'InformatikaQuest/'+f.relative_to(r).as_posix())
 for f in (r/'public/unity/build').rglob('*'):
  if f.is_file():z.write(f,'InformatikaQuest/'+f.relative_to(r).as_posix())
 z.write(r/'design/study-7.0-state.json','InformatikaQuest/design/study-7.0-state.json')
for name in ['START-HERE-7.0.0.md','STUDY-STUDIO-PROMPT.md']:shutil.copy2(r/name,out/name)
for name in ['study-android-verified.log','study-android-unity-boot.log','study-all-tests.log','study-web-build.log','study-figma-build.log']:shutil.copy2(Path('D:/Unity/QuestArtifacts')/name,proofs/name)
shutil.copytree(r/'verification/study-tests',proofs/'document-exports',dirs_exist_ok=True)
figma=json.loads((r/'design/study-7.0-state.json').read_text())
record={'version':'7.0.0','versionCode':16,'date':'2026-10-29','apk':{'file':apk.name,'bytes':apk.stat().st_size,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest()},'source':source.name,'services':10,'validation':{'new_document_and_model_checks':13,'unique_android_scenarios_passed':15,'android_detail':'14 passed in full run; standalone Unity navigation test rerun after waiting for initial WebView boot, then passed. Updated test fixture only; shipped app unchanged.','apk_web_assets_exact':assets,'offline_ocr_models':['kaz','rus','eng'],'kazakh_pdf_docx_roundtrip':'passed, including Ә Ғ Қ Ң Ө Ұ Ү Һ І','native_photo_picker_and_blank_image_ocr':'passed','native_pdf_save_and_voice_missing_notice':'passed','trilingual_media_captions_notes_cards_slides_library':'passed','existing_embedded_Unity_modes_movement_retry':'passed','desktop_browser_visual':'not verified: browser config error; native Windows window remained minimized','figma_local_build':'passed','figma_import':figma['importReceipt']['status'],'figma_preview':figma['preview']['status']},'figma':figma['fileUrl'],'website':'https://informatika-quest-studio.example.com/?v=7.0.0#/studio','limitations':['Custom TTS requires a matching installed device/browser voice; no other-language substitution. Network voices may contact the engine provider.','Subtitles are edited/imported manually; automatic translation and transcription are not claimed.','Study notes use local extractive rules, not a remote generative AI.','Large audio/video is opened locally and is not included in project JSON.','Figma import confirmed; hosted preview/publishing readiness not independently verified.']}
(out/'verification-7.0.0.json').write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'apk':apk.name,'bytes':apk.stat().st_size,'assets':assets,'android_scenarios':len(cases),'source_zip_bytes':source.stat().st_size},ensure_ascii=False))

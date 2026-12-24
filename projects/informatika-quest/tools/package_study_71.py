from pathlib import Path
import os,json,shutil,zipfile,hashlib,xml.etree.ElementTree as ET
r=Path(__file__).resolve().parents[1];out=r/'delivery';out.mkdir(exist_ok=True)
proof=out/'Study-Studio-7.1.0-verification';proof.mkdir(exist_ok=True)
cases={}
for p in (r/'android/app/build/outputs/androidTest-results/connected/debug').rglob('TEST-*.xml'):
 root=ET.parse(p).getroot()
 for c in root.findall('testcase'):cases[(c.get('classname'),c.get('name'))]=c.find('failure') is None and c.find('error') is None and c.find('skipped') is None
 shutil.copy2(p,proof/p.name)
assert len(cases)==16 and all(cases.values()),cases
assert 'BUILD SUCCESSFUL' in Path('D:/Unity/QuestArtifacts/audit-final-android.log').read_text(encoding='utf-8',errors='replace')
assert '13 checks passed' in Path('D:/Unity/QuestArtifacts/audit-final-unit.log').read_text(encoding='utf-8',errors='replace')
audit=json.loads((r/'verification/Quest-audit-report-7.1.json').read_text(encoding='utf-8'))
assert len(audit['rows'])==10 and all(x['status']=='passed' for x in audit['rows'])
for n in ['Quest-audit-report-7.1.json','Kazakh-voice-check-7.1.wav']:shutil.copy2(r/'verification'/n,out/n)
for n in ['audit-final-android.log','audit-final-unit.log','audit-build.log','audit-figma-build.log']:shutil.copy2(Path('D:/Unity/QuestArtifacts')/n,proof/n)
shutil.copy2(r/'verification/audit-lecture-preview.png',proof/'lecture-pdf-preview.png')
apk=out/'Informatika-Quest-7.1.0.apk';shutil.copy2(r/'android/app/build/outputs/apk/debug/app-debug.apk',apk)
assets=0
with zipfile.ZipFile(apk) as z:
 for p in (r/'dist').rglob('*'):
  if not p.is_file() or '.well-known' in p.parts:continue
  assert z.read('assets/public/'+p.relative_to(r/'dist').as_posix())==p.read_bytes(),p
  assets+=1
 assert z.testzip() is None
with zipfile.ZipFile(out/'Study-Studio-7.1.0-sample-files.zip','w',zipfile.ZIP_DEFLATED) as z:
 for folder in ['fixtures','samples']:
  for p in (r/'public/study'/folder).rglob('*'):
   if p.is_file():z.write(p,p.relative_to(r/'public/study').as_posix())
 z.write(r/'START-HERE-7.1.0.md','START-HERE-7.1.0.md')
with zipfile.ZipFile(out/'Study-Studio-7.1.0-sample-files.zip') as z:assert z.testzip() is None
shutil.copy2(r/'START-HERE-7.1.0.md',out/'START-HERE-7.1.0.md')
shutil.copy2(r/'STUDY-STUDIO-PROMPT.md',out/'STUDY-STUDIO-PROMPT.md')
shutil.copytree(r/'THIRD-PARTY',out/'THIRD-PARTY',dirs_exist_ok=True)
shutil.copy2('C:/tmp/figma-import-db416a35c574af6435a9327cdcb8a23a2ad9d5d2f028ef88ecb9c628ace694e5.archive',out/'Study-Studio-7.1.0-Figma.tar.gz')
source=out/'Informatika-Quest-7.1.0-source.zip'
skip={'node_modules','.git','.gradle','build','dist','delivery','verification','versions','report','design','.idea','Library','Temp','Logs','UserSettings','obj','__pycache__'}
with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for base,dirs,files in os.walk(r):
  base=Path(base);relative=base.relative_to(r)
  dirs[:]=[d for d in dirs if d not in skip and d!='web-release' and (relative/d).as_posix()!='android/app/src/main/assets/public']
  for name in files:
   if name.endswith(('.log','.tsbuildinfo')) or name=='local.properties' or name.startswith('.env'):continue
   p=base/name
   if not p.is_symlink():z.write(p,'InformatikaQuest/'+p.relative_to(r).as_posix())
 for p in (r/'public/unity/build').rglob('*'):
  if p.is_file():z.write(p,'InformatikaQuest/'+p.relative_to(r).as_posix())
 z.write(r/'design/study-7.1-state.json','InformatikaQuest/design/study-7.1-state.json')
with zipfile.ZipFile(source) as z:assert z.testzip() is None
figma=json.loads((r/'design/study-7.1-state.json').read_text(encoding='utf-8'))
record={'version':'7.1.0','versionCode':17,'date':'2026-10-29','apk':{'name':apk.name,'bytes':apk.stat().st_size,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest(),'signature':'Android debug certificate SHA256 6893b8f59217e59ef416d40d4530bace8d266fc75323267d8b7b1f917f6101f4'},'validation':{'android_scenarios_passed':len(cases),'in_app_real_file_audit':'10/10 passed','fixture_files':len(audit['files']),'study_unit_checks_passed':13,'apk_assets_exactly_match_dist':assets,'custom_tts':['kk','ru','en'],'voice_playback':'WAV PCM non-silence, decode and Android audio currentTime advanced','kazakh_pronunciation_subjective':'not independently listened to','pdf_fixture_visual':'passed','docx_fixture':'real content round-trip passed; visual rendering unavailable (LibreOffice missing)','desktop_browser_visual':'not verified: Browser Use config error','figma_import':figma['status'],'figma_hosted_preview':figma['preview']['status']},'figma':figma['fileUrl'],'website':'https://informatika-quest-studio.example.com/?v=7.1.0#/studio','limitations':['RU/EN models need first download (~63MB each), then cached. Kazakh model bundled.','Subtitles are manually authored/imported; no automatic transcription or translation.','Notes use local extractive rules.','No universal 100 percent device/voice pronunciation guarantee.']}
(out/'verification-7.1.0.json').write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'apk_bytes':apk.stat().st_size,'source_bytes':source.stat().st_size,'assets_matched':assets,'android_tests':len(cases),'audit':'10/10'},ensure_ascii=False))

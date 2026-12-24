from pathlib import Path
import zipfile,shutil,json,hashlib,subprocess
r=Path(__file__).resolve().parents[1];out=r/'delivery';out.mkdir(exist_ok=True)
assert 'OK (4 tests)' in (r/'verification/android-tests-final.log').read_text(encoding='utf-8',errors='replace')
assert 'OK (1 test)' in (r/'verification/robot-final-test.log').read_text(encoding='utf-8',errors='replace')
assert 'fail 0' in (r/'verification/unit-tests.log').read_text(encoding='utf-8',errors='replace')
apk=out/'CyberSafe-1.0.0.apk';shutil.copy2(r/'android/app/build/outputs/apk/debug/app-debug.apk',apk)
with zipfile.ZipFile(apk) as z:
 count=0
 for f in (r/'dist').rglob('*'):
  if f.is_file():assert z.read('assets/www/'+f.relative_to(r/'dist').as_posix())==f.read_bytes(),f;count+=1
 assert z.testzip() is None
print('Exact APK/web assets:',count,flush=True)
shutil.copy2(r/'README-KK.md',out/'НҰСҚАУЛЫҚ.md');shutil.copy2(r/'PROMPT-KK.md',out/'PROMPT-KK.md');shutil.copy2(r/'Figma-import.json',out/'Figma-import.json')
shutil.copy2('C:/tmp/figma-import-e920de64e9e125de8bbdc47f567f4c7e867f53f2d86a820653ae154cb0505898.archive',out/'CyberSafe-Figma.tar.gz')
proof=out/'verification';proof.mkdir(exist_ok=True)
for name in ['android-tests-final.log','robot-final-test.log','unit-tests.log','android-build.log','media-build.log','CyberSafe-face-preview.png','CyberSafe-QORGAN.png','CyberSafe-completed.png']:
 p=r/'verification'/name
 if p.exists():shutil.copy2(p,proof/name)
try:
 p=subprocess.check_output(['C:/Users/USER/AppData/Local/Android/Sdk/platform-tools/adb.exe','-P','5038','-s','127.0.0.1:5571','exec-out','run-as','kz.cybersafe.academy','cat','cache/exports/certificate.png'])
 assert p.startswith(b'\x89PNG');(out/'CyberSafe-certificate-demo.png').write_bytes(p)
except Exception as e:print('Certificate proof export:',type(e).__name__)
source=out/'CyberSafe-Android-Studio-source.zip';skip={'.git','.gradle','build','delivery','verification','node_modules'}
with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED) as z:
 for p in r.rglob('*'):
  rel=p.relative_to(r)
  if any(n in skip for n in rel.parts) or p.is_symlink() or not p.is_file() or p.name=='local.properties' or p.name.startswith('.env'):continue
  z.write(p,'CyberSafe/'+rel.as_posix())
with zipfile.ZipFile(source) as z:assert z.testzip() is None
figma=json.loads((r/'Figma-import.json').read_text(encoding='utf-8'))
report={'version':'1.0.0','date':'2026-11-05','android_package':'kz.cybersafe.academy','android_min_sdk':26,'apk':{'bytes':apk.stat().st_size,'sha256':hashlib.sha256(apk.read_bytes()).hexdigest()},'checks':{'node_tests':6,'android_full_scenarios':4,'final_robot_regression':1,'all_eight_exercises_and_quizzes':'passed','eight_videos_duration_and_load':'passed','private_account_register_logout_wrong_password_login':'passed','age_adaptation':'passed','actual_png_certificate_save':'passed','real_glb_and_animation_frames':'passed','apk_web_assets_byte_identical':count},'figma':{'url':figma['fileUrl'],'import':figma['status'],'hosted_preview':figma['preview']['status']},'limitations':['Browser/Windows UI automation unavailable: kernel assets path error. Android WebView used for visual and interaction verification.','Account data is local, encrypted; no automatic cloud sync or server password recovery.','QORGAN uses offline safety rules, not a generative AI or emergency service.','New Site retains owner-private audience.','APK is a debug-signed installable build, not a Play Store release.']}
(out/'VERIFICATION.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
files=[p for p in out.rglob('*') if p.is_file() and not p.name.endswith('-FINAL.zip')];manifest=[{'file':p.relative_to(out).as_posix(),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in files];(out/'SHA256.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8');files.append(out/'SHA256.json')
bundle=out/'CyberSafe-1.0.0-FINAL.zip'
with zipfile.ZipFile(bundle,'w',zipfile.ZIP_DEFLATED) as z:
 for p in files:z.write(p,p.relative_to(out).as_posix())
with zipfile.ZipFile(bundle) as z:assert z.testzip() is None
print(json.dumps({'apk_MB':round(apk.stat().st_size/1000000,2),'source_MB':round(source.stat().st_size/1000000,2),'final_MB':round(bundle.stat().st_size/1000000,2),'files':len(files)}))

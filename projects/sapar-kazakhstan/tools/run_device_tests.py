from pathlib import Path
import subprocess,sys
root=Path(__file__).resolve().parents[1]
adb='C:/Users/USER/AppData/Local/Android/Sdk/platform-tools/adb.exe'
def run(*args):
    result=subprocess.run([adb,'-s','emulator-5556',*args],capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=240)
    print(result.stdout[-1500:] if 'instrument' in args else result.stdout,flush=True)
    if result.returncode: print(result.stderr,flush=True);sys.exit(result.returncode)
    return result.stdout
run('install','-r',str(root/'app/build/outputs/apk/debug/app-debug.apk'))
run('install','-r','-t',str(root/'app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk'))
result=run('shell','am','instrument','-w','-r','kz.sapar.travel.test/androidx.test.runner.AndroidJUnitRunner')
(root/'delivery/DEVICE_TEST_RESULTS.txt').write_text(result,encoding='utf-8')
if 'OK (13 tests)' not in result: sys.exit(1)

"""Package the Android Studio source and the already-tested debug APK."""
import hashlib
import shutil
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
apk = root / 'app/build/outputs/apk/debug/app-debug.apk'
assert apk.is_file(), 'Run gradlew.bat testDebugUnitTest assembleDebug first'
for name in ('MAXVoiceCalculator.apk', 'MAXVoiceCalculator-1.1.apk'):
    shutil.copy2(apk, root / name)

folders = ['app/src', 'app/schemas', 'gradle', 'tools']
names = ['.gitignore', 'README.md', 'VOICE_RELEASE.md', 'AI_TUTOR_SETUP.md',
         'build.gradle.kts', 'settings.gradle.kts', 'gradle.properties',
         'gradlew', 'gradlew.bat', 'app/build.gradle.kts', 'app/proguard-rules.pro']
files = [root / name for name in names if (root / name).is_file()]
for folder in folders:
    files.extend(p for p in (root / folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
output = root / 'MAXVoiceCalculator-AndroidStudio-1.1.zip'
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(set(files)):
        archive.write(path, 'MAXVoiceCalculator/' + path.relative_to(root).as_posix())
with zipfile.ZipFile(output, 'r') as archive:
    bad = archive.testzip()
    assert bad is None, bad
artifacts = [root / 'MAXVoiceCalculator-1.1.apk', output]
lines = [f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}' for p in artifacts]
(root / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
for path in artifacts:
    print(path.name, f'{path.stat().st_size / 1024 / 1024:.1f} MiB')

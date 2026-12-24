"""Create a portable Android Studio source ZIP and the installable debug APK."""
from pathlib import Path
import shutil, zipfile

root = Path(__file__).resolve().parents[1]
out = root/'deliverables';out.mkdir(exist_ok=True)
shutil.copy2(root/'app/build/outputs/apk/debug/app-debug.apk',out/'QalamFlow.apk')
skip = {'.gradle','.kotlin','.idea','build','deliverables','__pycache__'}
allowed_previews = {'auth.png','register.png','welcome.png','home.png','home-empty.png','home-notes.png','editor.png','detail.png','favorites.png','statistics.png','statistics-moods.png','profile.png','QalamFlow-Premium.png','qa-small.png'}
with zipfile.ZipFile(out/'QalamFlow-AndroidStudio.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(root.rglob('*')):
        if not path.is_file(): continue
        relative = path.relative_to(root)
        if any(part in skip for part in relative.parts): continue
        if path.name == 'local.properties' or path.suffix in ('.log','.iml','.db','.pyc'): continue
        if 'previews' in relative.parts and (relative.parent != Path('previews') or path.name not in allowed_previews): continue
        archive.write(path,Path('QalamFlow')/relative)
with zipfile.ZipFile(out/'QalamFlow-AndroidStudio.zip') as archive:
    assert archive.testzip() is None
    names=set(archive.namelist())
    for required in ('app/src/main/AndroidManifest.xml','gradle/wrapper/gradle-wrapper.jar','app/src/main/res/layout/fragment_notes.xml','app/schemas/kz.qalamflow.data.local.AppDatabase/1.json'):
        assert 'QalamFlow/'+required in names,required
for file in out.iterdir(): print(file.name, round(file.stat().st_size/1024/1024,2),'MB')

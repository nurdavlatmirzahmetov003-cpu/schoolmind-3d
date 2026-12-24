"""Copy the validated source/output to the retained Sites checkout and export archives."""
from pathlib import Path
import shutil, zipfile

root=Path(__file__).resolve().parents[1]
checkout=root/'web-release'
delivery=root/'delivery'
delivery.mkdir(exist_ok=True)
for name in ('src','public','tests','unity'):
    shutil.copytree(root/name,checkout/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('Library','Temp','Logs','UserSettings','obj','*.log'))
for pattern in ('package*.json','*.config.ts','tsconfig*.json','index.html','README.md','START-HERE-4.1.0.md'):
    for file in root.glob(pattern):shutil.copy2(file,checkout/file.name)
old=checkout/'dist'
if old.exists():
    backup=root/'verification/prepublish-dist-41'
    if not backup.exists():shutil.move(str(old),str(backup))
shutil.copytree(root/'dist',old,dirs_exist_ok=True)
# The retained checkout can contain earlier fingerprinted WebGL payloads.
latest={p.name for p in (root/'public/unity/build/Build').iterdir() if p.is_file()}
for file in (checkout/'public/unity/build/Build').glob('quest-*'):
    if file.is_file() and file.name not in latest:file.unlink()

with zipfile.ZipFile(delivery/'Informatika-Quest-4.1.0-Unity.zip','w',zipfile.ZIP_DEFLATED) as z:
    project=root/'unity/BinaryIslands'
    for name in ('Assets','Packages','ProjectSettings'):
        for file in (project/name).rglob('*'):
            if file.is_file() and not file.name.endswith('.log'):
                z.write(file,'Quest360Unity/'+file.relative_to(project).as_posix())
    z.write(project/'OPEN-QUEST.cmd','Quest360Unity/OPEN-QUEST.cmd')
    z.write(root/'START-HERE-4.1.0.md','Quest360Unity/README-KZ.md')
with zipfile.ZipFile(delivery/'Informatika-Quest-4.1.0-Design-SVG.zip','w',zipfile.ZIP_DEFLATED) as z:
    for file in (root/'design/final-4.0/editable-svg').iterdir():
        if file.is_file():z.write(file,'Quest-Design/'+file.name)
print('Prepared validated Sites checkout, Unity source archive and 22-screen SVG archive.')

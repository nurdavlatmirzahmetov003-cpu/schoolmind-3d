from pathlib import Path
import zipfile,json
root=Path(__file__).resolve().parents[1];d=root/'delivery'
with zipfile.ZipFile(d/'Informatika-Quest-5.0.0-Web.zip','w',zipfile.ZIP_DEFLATED) as z:
    for file in (root/'dist').rglob('*'):
        if file.is_file():z.write(file,'Quest-Web/dist/'+file.relative_to(root/'dist').as_posix())
    z.writestr('Quest-Web/START-WEB.cmd','@echo off\r\ncd /d "%~dp0"\r\necho Open http://127.0.0.1:5189/ in your browser\r\npython -m http.server 5189 --bind 127.0.0.1 --directory dist\r\npause\r\n')
    z.write(root/'START-HERE-5.0.0.md','Quest-Web/README-KZ.md')
names=['Informatika-Quest-5.0.0.apk','Informatika-Quest-5.0.0-source.zip','Informatika-Quest-5.0.0-Unity.zip','Informatika-Quest-5.0.0-Design-SVG.zip','Informatika-Quest-5.0.0-Web.zip','Informatika-Quest-5.0.0-web.tar.gz','manifest.json']
with zipfile.ZipFile(d/'Informatika-Quest-5.0.0-FINAL.zip','w',zipfile.ZIP_STORED) as z:
    for name in names:z.write(d/name,'Informatika-Quest-5.0.0/'+name)
    z.write(root/'START-HERE-5.0.0.md','Informatika-Quest-5.0.0/START-HERE.md')
for name in [n for n in names if n.endswith('.zip')]+['Informatika-Quest-5.0.0-FINAL.zip']:
    with zipfile.ZipFile(d/name) as z:assert z.testzip() is None
print('FINAL bundle checked:',(d/'Informatika-Quest-5.0.0-FINAL.zip').stat().st_size,'bytes')

from pathlib import Path
import shutil,datetime
r=Path(__file__).resolve().parents[1];c=r/'web-release'
if (c/'public').exists():
 old=(c/'public').resolve();assert old.is_relative_to(c.resolve())
 backup=Path('D:/Unity/QuestArtifacts/Frontier6/verification')/('site-public-before6-'+datetime.datetime.now().strftime('%H%M%S'))
 assert backup.resolve().is_relative_to(Path('D:/Unity/QuestArtifacts').resolve())
 shutil.move(str(old),str(backup))
for name in ['src','public','tests','unity','android']:
 ignored=['Library','Temp','Logs','UserSettings','obj','*.log']+(['.gradle','build','assets'] if name=='android' else [])
 shutil.copytree(r/name,c/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns(*ignored))
for pattern in ['package*.json','pnpm-lock.yaml','*.config.ts','tsconfig*.json','index.html','README.md','START-HERE-7.0.0.md','START-HERE-7.1.0.md','STUDY-STUDIO-PROMPT.md','.gitignore']:
 for file in r.glob(pattern):shutil.copy2(file,c/file.name)
if (c/'dist').exists():
 source=(c/'dist').resolve();assert source.is_relative_to(c.resolve())
 backup=Path('D:/Unity/QuestArtifacts/Frontier6/verification')/('site-dist-before6-'+datetime.datetime.now().strftime('%H%M%S'))
 assert backup.resolve().is_relative_to(Path('D:/Unity/QuestArtifacts').resolve())
 shutil.move(str(source),str(backup))
shutil.copytree(r/'dist',c/'dist')
files=list((c/'dist').rglob('*'));assert all(p.stat().st_size<25*1024*1024 for p in files if p.is_file())
print('Validated source and exact built dist copied; all static files below 25 MiB.')

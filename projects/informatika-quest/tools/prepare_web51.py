from pathlib import Path
import shutil,datetime
r=Path(__file__).resolve().parents[1];c=r/'web-release'
for name in ['src','public','tests','unity']:
 shutil.copytree(r/name,c/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('Library','Temp','Logs','UserSettings','obj','*.log'))
for pattern in ['package*.json','pnpm-lock.yaml','*.config.ts','tsconfig*.json','index.html','README.md','START-HERE-5.1.0.md','.gitignore']:
 for file in r.glob(pattern):shutil.copy2(file,c/file.name)
if (c/'dist').exists():
 backup=r/'verification'/('dist-before-51-'+datetime.datetime.now().strftime('%H%M%S'))
 assert backup.resolve().is_relative_to(r.resolve())
 shutil.move(str(c/'dist'),str(backup))
shutil.copytree(r/'dist',c/'dist')
print('Validated 5.1 source and dist copied to retained Sites checkout.')

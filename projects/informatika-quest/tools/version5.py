from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
p=root/'package.json';d=json.loads(p.read_text(encoding='utf-8'));d['version']='5.0.0';d['scripts']['test']+=' && node tests/classroom.test.mjs';p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
p=root/'android/app/build.gradle';s=p.read_text(encoding='utf-8').replace('versionCode 10','versionCode 11').replace('versionName "4.1.0"','versionName "5.0.0"');p.write_text(s,encoding='utf-8')
p=root/'vite.config.ts';s=p.read_text(encoding='utf-8').replace('iq-pages-4.1','iq-pages-5.0').replace('iq-unity-manifest-4.1','iq-unity-manifest-5.0').replace('iq-unity-assets-4.1','iq-unity-assets-5.0');p.write_text(s,encoding='utf-8')
p=root/'src/pages/ClassroomPage.tsx';s=p.read_text(encoding='utf-8').replace('c.notices.at(-1)!','c.notices[c.notices.length-1]').replace(".replaceAll('\"','\"\"')",".replace(/\"/g,'\"\"')");p.write_text(s,encoding='utf-8')

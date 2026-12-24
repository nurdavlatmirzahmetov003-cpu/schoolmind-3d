from pathlib import Path
r=Path(__file__).resolve().parents[1]
p=r/'dist/app.js';s=p.read_text(encoding='utf-8');s=s.replace(' pattern="[A-Za-z0-9_.-]{3,24}"','');s=s.replace("{user:false,text:answer(s)}","{user:false,text:answer(s).replace(/ ([1-6]\\. )/g,'\\n$1')}");p.write_text(s,encoding='utf-8')
p=r/'dist/enhance.css';s=p.read_text(encoding='utf-8');s+='\n.mobile-nav .nav-count{display:none}\n';p.write_text(s,encoding='utf-8')
print('Fixed input pattern and mobile counter; improved assistant steps.')

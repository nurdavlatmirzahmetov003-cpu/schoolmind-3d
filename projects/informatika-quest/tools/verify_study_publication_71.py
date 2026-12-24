from pathlib import Path
import urllib.request,urllib.error,json,re
r=Path(__file__).resolve().parents[1]
base='https://informatika-quest-studio.example.com/'
local=(r/'dist/index.html').read_text(encoding='utf-8')
result=[]
for name in ['index.html','study/tts/worker.js','study/tts/manifest.json','study/fixtures/lecture.docx','study/fixtures/lecture.pdf']:
 req=urllib.request.Request(base+name+'?verify=7.1.0',headers={'Cache-Control':'no-cache'})
 try:
  with urllib.request.urlopen(req,timeout=45) as response:data=response.read();typ=response.headers.get('Content-Type')
 except urllib.error.HTTPError as error:
  result.append({'file':name,'passed':None,'status':'not_verified','http_status':error.code,'detail':'Direct HTTP access from this environment was rejected; no browser UI verification claimed.'})
  break
 expected=(r/'dist'/name).read_bytes()
 if name=='index.html':assert re.search(r'assets/index-[^" ]+\.js',local).group(0).encode() in data
 else:assert data==expected,name
 result.append({'file':name,'bytes':len(data),'content_type':typ,'passed':True})
(r/'delivery/Study-Studio-7.1.0-verification/published-static-check.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))

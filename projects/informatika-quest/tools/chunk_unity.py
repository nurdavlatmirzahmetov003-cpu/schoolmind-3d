"""Split the Unity data payload below the static host per-file limit, preserving every byte."""
from pathlib import Path
import hashlib,json,shutil
root=Path(__file__).resolve().parents[1];build=root/'public/unity/build'
path=build/'manifest.json';manifest=json.loads(path.read_text(encoding='utf-8'))
if manifest.get('dataChunks'):
 print('Unity data already chunked.');raise SystemExit(0)
data=build/manifest['dataUrl'];payload=data.read_bytes();full=hashlib.sha256(payload).hexdigest();chunks=[]
for i,offset in enumerate(range(0,len(payload),12*1024*1024)):
 part=payload[offset:offset+12*1024*1024];sha=hashlib.sha256(part).hexdigest();name=f'Build/quest-{sha[:12]}-frontier-{i:03}.data'
 (build/name).write_bytes(part);chunks.append({'url':name,'sha256':sha,'bytes':len(part)})
manifest.update(dataUrl=chunks[0]['url'],dataChunks=chunks,dataSha256=full,dataBytes=len(payload),version='6.0.0')
assert b''.join((build/c['url']).read_bytes() for c in chunks)==payload
raw=root/'verification/frontier-unity-raw';raw.mkdir(parents=True,exist_ok=True);shutil.move(str(data),str(raw/data.name))
path.write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print(json.dumps({'dataBytes':len(payload),'chunks':len(chunks),'sha256':full}))

"""Create mobile-ready GLBs without touching the user's originals or attribution."""
import io, json, struct, hashlib
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'unity/BinaryIslands/Assets/Resources/Models'
OUT.mkdir(parents=True,exist_ok=True)
MODELS={
 'Spaceship':'cool_alien_spaceship_by_jungle_jim.glb',
 'Artillery':'pelter_-_artillery_mech.glb',
 'Police':'robot_police_unit_animated.glb',
 'Walker':'walker_mech.glb',
 'Car':'free_concept_car_011__-_public_domain_cc0.glb',
 'Hovercar':'free_cyberpunk_hovercar.glb',
}
report=[]
for name,filename in MODELS.items():
 source=Path.home()/'Downloads'/filename
 raw=source.read_bytes();size,kind=struct.unpack_from('<II',raw,12)
 d=json.loads(raw[20:20+size]);bs,bkind=struct.unpack_from('<II',raw,20+size)
 binary=raw[28+size:28+size+bs]
 images={im['bufferView']:im for im in d.get('images',[]) if 'bufferView' in im}
 buffer=bytearray()
 for index,v in enumerate(d['bufferViews']):
  data=binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
  if index in images:
   im=Image.open(io.BytesIO(data));im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
   encoded=io.BytesIO()
   if im.mode in ('RGBA','LA'):
    im.save(encoded,format='PNG',optimize=True);images[index]['mimeType']='image/png'
   else:
    im.convert('RGB').save(encoded,format='JPEG',quality=88);images[index]['mimeType']='image/jpeg'
   data=encoded.getvalue()
  buffer.extend(b'\0'*((-len(buffer))%4));v['byteOffset']=len(buffer);v['byteLength']=len(data);buffer.extend(data)
 d['buffers'][0]['byteLength']=len(buffer)
 # This export contains hundreds of redundant static per-mesh clips. Doors remain separately addressable.
 if name=='Car':d.pop('animations',None)
 payload=json.dumps(d,separators=(',',':'),ensure_ascii=True).encode();payload+=b' '*((-len(payload))%4)
 buffer.extend(b'\0'*((-len(buffer))%4))
 result=struct.pack('<III',0x46546c67,2,28+len(payload)+len(buffer))+struct.pack('<II',len(payload),0x4e4f534a)+payload+struct.pack('<II',len(buffer),0x004e4942)+buffer
 (OUT/(name+'.glb')).write_bytes(result)
 item={'id':name,'file':filename,'originalBytes':len(raw),'optimizedBytes':len(result),'sha256':hashlib.sha256(raw).hexdigest(),'attribution':d.get('asset',{}).get('extras',{}),'animations':[]}
 for a in d.get('animations',[]):
  duration=max((d['accessors'][s['input']].get('max',[0])[0] for s in a['samplers']),default=0)
  item['animations'].append({'name':a.get('name'),'duration':duration,'channels':len(a.get('channels',[]))})
 report.append(item)
 print(name,len(raw),'->',len(result),'animations',item['animations'])
(ROOT/'unity/MODEL-CREDITS.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')

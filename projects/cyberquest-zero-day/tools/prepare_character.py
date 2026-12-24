"""Prepare embedded textures/UVs without modifying the user's source GLB."""
import copy
import hashlib
from io import BytesIO
import json
from pathlib import Path
import struct
import numpy as np
from PIL import Image

import argparse
parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('output_directory',type=Path);args=parser.parse_args()
SOURCE=args.source
OUT=args.output_directory/'character-prepared.glb'
OUT.parent.mkdir(parents=True,exist_ok=True)
b=SOURCE.read_bytes();size=struct.unpack_from('<I',b,12)[0]
g=json.loads(b[20:20+size]);binary=b[28+size:]
result=copy.deepcopy(g);result['accessors']=[];result['bufferViews']=[];result['images']=[]
blob=bytearray()
def view(data):
    blob.extend(b'\0'*(-len(blob)%4));index=len(result['bufferViews'])
    result['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(data)});blob.extend(data);return index
types={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
widths={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def read(i):
    a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];w=widths[a['type']];dt=np.dtype(types[a['componentType']])
    return np.ndarray((a['count'],w),dtype=dt,buffer=binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',w*dt.itemsize),dt.itemsize)).copy()
def accessor(i):
    a=copy.deepcopy(g['accessors'][i]);a['bufferView']=view(read(i).tobytes());a.pop('byteOffset',None)
    result['accessors'].append(a);return len(result['accessors'])-1
for mi,m in enumerate(result['meshes']):
    for pi,p in enumerate(m['primitives']):
        original=g['meshes'][mi]['primitives'][pi];attrs=original['attributes'];uv=read(attrs['TEXCOORD_0'])
        # The exporter repeats one UV layout under five attribute names.
        for k,i in attrs.items():
            if k.startswith('TEXCOORD'):assert np.array_equal(read(i),uv),f'Nonidentical UV: {k}'
        p['attributes']={k:accessor(i) for k,i in attrs.items() if k in ['POSITION','NORMAL','TEXCOORD_0']}
        p['indices']=accessor(original['indices'])
for mat in result['materials']:
    for key in ['normalTexture','emissiveTexture','occlusionTexture']:
        if key in mat:mat[key]['texCoord']=0
    for value in mat.get('pbrMetallicRoughness',{}).values():
        if isinstance(value,dict) and 'index' in value:value['texCoord']=0
texture_stats=[]
for im in g['images']:
    v=g['bufferViews'][im['bufferView']];pic=Image.open(BytesIO(binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')
    before=pic.size;pic.thumbnail((2048,2048),Image.Resampling.LANCZOS)
    out=BytesIO();pic.save(out,format='JPEG',quality=90,optimize=True)
    result['images'].append({'bufferView':view(out.getvalue()),'mimeType':'image/jpeg'})
    texture_stats.append({'source_size':before,'prepared_size':pic.size,'bytes':out.tell()})
result['buffers']=[{'byteLength':len(blob)}];js=json.dumps(result,separators=(',',':')).encode();js+=b' '*(-len(js)%4);blob+=b'\0'*(-len(blob)%4)
OUT.write_bytes(struct.pack('<III',0x46546c67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(blob),0x004e4942)+blob)
manifest={'source':g['asset'].get('extras',{}),'source_sha256':hashlib.sha256(b).hexdigest(),'source_bytes':len(b),'source_triangles':1707718,'source_skins':len(g.get('skins',[])),'source_animations':[a.get('name') for a in g.get('animations',[])],'textures':texture_stats}
(OUT.parent/'character-source-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print('Prepared character:',OUT,OUT.stat().st_size,'bytes',flush=True)

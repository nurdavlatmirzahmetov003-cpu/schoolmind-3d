"""Offline CC0 avatar -> compact, animated GLB. No Blender required.

Run with the project's existing Python environment (NumPy, Pillow).
Source VRM is a development input, never a runtime download.
"""
import argparse
from collections import defaultdict
from copy import deepcopy
from io import BytesIO
import hashlib
import json
import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
DT={5126:'<f4',5125:'<u4',5123:'<u2',5122:'<i2',5121:'u1',5120:'i1'}
SIZE={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}

def quat(x=0,y=0,z=0):
    sx,cx=math.sin(x/2),math.cos(x/2);sy,cy=math.sin(y/2),math.cos(y/2);sz,cz=math.sin(z/2),math.cos(z/2)
    return [sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz+sx*sy*cz,cx*cy*cz-sx*sy*sz]

def build(source,output):
    raw=source.read_bytes();size=struct.unpack_from('<I',raw,12)[0]
    old=json.loads(raw[20:20+size]);binary=raw[28+size:]
    vrm=old['extensions']['VRM'];assert vrm['meta']['licenseName']=='CC0'
    bones={b['bone']:b['node'] for b in vrm['humanoid']['humanBones']}
    g={'asset':{'version':'2.0','generator':'CyberQuest offline avatar pipeline'},'scene':0,'scenes':deepcopy(old['scenes']),'nodes':deepcopy(old['nodes']),'meshes':[],'skins':deepcopy(old['skins']),'materials':[],'images':[],'textures':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],'accessors':[],'bufferViews':[],'animations':[]}
    data=bytearray();copied={};image_ids={};texture_ids={}
    def view(buf):
        data.extend(b'\0'*((-len(data))%4));offset=len(data);data.extend(buf)
        i=len(g['bufferViews']);g['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(buf)});return i
    def acc(a,typ='VEC3',component=5126,normalized=False):
        a=np.asarray(a,dtype=DT[component]).reshape(-1,SIZE[typ]);v=view(a.tobytes());entry={'bufferView':v,'componentType':component,'count':len(a),'type':typ}
        if normalized:entry['normalized']=True
        if component==5126 and typ in {'VEC3','SCALAR'}:entry.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        g['accessors'].append(entry);return len(g['accessors'])-1
    def read(i):
        a=old['accessors'][i];v=old['bufferViews'][a['bufferView']];dtype=np.dtype(DT[a['componentType']]);width=SIZE[a['type']]
        return np.ndarray((a['count'],width),dtype=dtype,buffer=binary,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',width*dtype.itemsize),dtype.itemsize)).copy()
    def copy_acc(i):
        if i not in copied:
            a=old['accessors'][i];copied[i]=acc(read(i),a['type'],a['componentType'],a.get('normalized',False))
        return copied[i]
    def texture(i):
        if i in texture_ids:return texture_ids[i]
        src=old['textures'][i]['source']
        if src not in image_ids:
            im=old['images'][src];v=old['bufferViews'][im['bufferView']];pic=Image.open(BytesIO(binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGBA')
            max_size=1024 if 'Face' in im.get('name','') else 512
            pic.thumbnail((max_size,max_size),Image.Resampling.LANCZOS)
            buf=BytesIO();alpha=pic.getchannel('A').getextrema()[0]<255
            if alpha:pic.save(buf,format='PNG',optimize=True)
            else:pic.convert('RGB').save(buf,format='JPEG',quality=91,optimize=True)
            image_ids[src]=len(g['images']);g['images'].append({'name':im.get('name','texture'),'mimeType':'image/png' if alpha else 'image/jpeg','bufferView':view(buf.getvalue())})
        texture_ids[i]=len(g['textures']);g['textures'].append({'source':image_ids[src],'sampler':0});return texture_ids[i]
    for original in old['materials']:
        m=deepcopy(original);m.pop('extensions',None);pbr=m['pbrMetallicRoughness'];pbr['metallicFactor']=0;pbr['roughnessFactor']=.8
        for key in ('normalTexture','occlusionTexture','emissiveTexture'):m.pop(key,None)
        pbr.pop('metallicRoughnessTexture',None)
        if 'baseColorTexture' in pbr:pbr['baseColorTexture']['index']=texture(pbr['baseColorTexture']['index'])
        name=m['name']
        if 'HAIR' in name:pbr['baseColorFactor']=[.3,.17,.65,1];m['emissiveFactor']=[.026,.012,.06];m['alphaMode']='MASK';m['alphaCutoff']=.42;m['doubleSided']=True
        elif 'Tops' in name:pbr['baseColorFactor']=[.19,.09,.36,1];pbr['roughnessFactor']=.55;pbr['metallicFactor']=.18
        elif 'Shoes' in name:pbr['baseColorFactor']=[.18,.13,.33,1];pbr['metallicFactor']=.3
        else:m['emissiveFactor']=[.09,.065,.09] # Preserve the painted anime face in dark streets.
        g['materials'].append(m)
    blink=next(b['binds'][0] for b in vrm['blendShapeMaster']['blendShapeGroups'] if b.get('presetName')=='blink')
    for mi,mesh in enumerate(old['meshes']):
        groups=defaultdict(list)
        for p in mesh['primitives']:groups[(p['material'],tuple(sorted(p['attributes'])))].append(p)
        new={'name':['Nova_Face','Nova_Body','Nova_Hair'][mi],'primitives':[]}
        for (mat,keys),primitives in groups.items():
            arrays={k:[] for k in keys};indices=[];targets=[];offset=0
            for p in primitives:
                used,remapped=np.unique(read(p['indices']).reshape(-1),return_inverse=True);count=len(used)
                for k in keys:arrays[k].append(read(p['attributes'][k])[used])
                indices.append(remapped.astype(np.uint32).reshape(-1,1)+offset);offset+=count
                if mi==blink['mesh']:
                    target=p.get('targets',[])[blink['index']];targets.append(read(target['POSITION'])[used] if 'POSITION' in target else np.zeros((count,3),np.float32))
            attributes={}
            for k in keys:
                a=old['accessors'][primitives[0]['attributes'][k]];attributes[k]=acc(np.concatenate(arrays[k]),a['type'],a['componentType'],a.get('normalized',False))
            item={'attributes':attributes,'indices':acc(np.concatenate(indices),'SCALAR',5125),'material':mat}
            if targets:item['targets']=[{'POSITION':acc(np.concatenate(targets))}]
            new['primitives'].append(item)
        if mi==blink['mesh']:new['weights']=[0];new['extras']={'targetNames':['blink']}
        g['meshes'].append(new)
    for node in g['nodes']:
        node.pop('extensions',None)
        if 'weights' in node:node.pop('weights')
    for skin in g['skins']:skin['inverseBindMatrices']=copy_acc(skin['inverseBindMatrices'])

    # Curved armor shells and a wrist terminal are attached to the real rig.
    armor=len(g['materials']);g['materials'] += [
        {'name':'Nova_Titanium_Plum','pbrMetallicRoughness':{'baseColorFactor':[.055,.025,.12,1],'metallicFactor':.65,'roughnessFactor':.35}},
        {'name':'Nova_Neon_Violet','pbrMetallicRoughness':{'baseColorFactor':[.28,.06,.62,1],'metallicFactor':.2,'roughnessFactor':.5},'emissiveFactor':[.32,.045,.7]},
        {'name':'Nova_Terminal_Cyan','pbrMetallicRoughness':{'baseColorFactor':[.04,.45,.65,1],'roughnessFactor':.5,'metallicFactor':.1},'emissiveFactor':[.04,.65,.85]}]
    def shell(name,parent,center,radii,material):
        verts=[];normals=[];uv=[];idx=[];rows=7;cols=12
        for j in range(rows+1):
            p=j/rows*math.pi
            for i in range(cols+1):
                a=i/cols*math.pi*2;n=[math.sin(p)*math.cos(a),math.cos(p),math.sin(p)*math.sin(a)]
                verts.append([n[k]*radii[k] for k in range(3)]);normals.append([n[k]/radii[k] for k in range(3)]);uv.append([i/cols,j/rows])
        normals=np.asarray(normals);normals/=np.linalg.norm(normals,axis=1)[:,None]
        for j in range(rows):
            for i in range(cols):
                a=j*(cols+1)+i;b=a+cols+1;idx += [a,b,a+1,b,b+1,a+1]
        mesh={'name':name,'primitives':[{'attributes':{'POSITION':acc(verts),'NORMAL':acc(normals),'TEXCOORD_0':acc(uv,'VEC2')},'indices':acc(idx,'SCALAR',5123),'material':material}]}
        node={'name':name,'mesh':len(g['meshes']),'translation':center};g['meshes'].append(mesh);g['nodes'][parent].setdefault('children',[]).append(len(g['nodes']));g['nodes'].append(node)
    for side,sign in [('left',-1),('right',1)]:
        arm=bones[side+'UpperArm'];shell('Nova_'+side+'_Pauldron',arm,[sign*.015,.012,0],[.105,.07,.09],armor)
        shell('Nova_'+side+'_ShoulderLight',arm,[sign*.015,.061,-.01],[.075,.012,.062],armor+1)
        shell('Nova_'+side+'_HipGuard',bones['hips'],[sign*.125,-.025,-.013],[.055,.095,.075],armor)
    shell('Nova_ChestShield',bones['chest'],[0,.035,-.09],[.102,.115,.023],armor)
    shell('Nova_Core',bones['chest'],[0,.045,-.115],[.022,.045,.009],armor+1)
    shell('Nova_WristTerminal',bones['leftHand'],[.01,.005,-.032],[.052,.042,.019],armor)
    shell('Nova_WristScreen',bones['leftHand'],[.01,.005,-.051],[.039,.028,.005],armor+2)

    animated=['hips','spine','chest','neck','head','leftUpperArm','rightUpperArm','leftLowerArm','rightLowerArm','leftUpperLeg','rightUpperLeg','leftLowerLeg','rightLowerLeg','leftFoot','rightFoot']
    def pose(name,t,duration):
        p={k:[0,0,0] for k in animated};bob=0;phase=t/duration*math.pi*2
        p['leftUpperArm'][2]=1.38;p['rightUpperArm'][2]=-1.38
        p['leftLowerArm'][1]=-.17;p['rightLowerArm'][1]=.17
        p['head'][1]=math.sin(phase)*.018;p['chest'][0]=.025*math.sin(phase)
        if name in ('Walk','Run'):
            run=name=='Run';stride=.82 if run else .48;wave=math.sin(phase)
            for side,sign in [('left',1),('right',-1)]:
                leg=wave*sign;p[side+'UpperLeg'][0]=leg*stride
                p[side+'LowerLeg'][0]=-max(0,-leg)*(1.15 if run else .7)
                p[side+'Foot'][0]=max(0,leg)*.2
                p[side+'UpperArm'][0]=-leg*(.65 if run else .34)
                p[side+'UpperArm'][2]=(1 if side=='left' else -1)*(1.1 if run else 1.38)
                p[side+'LowerArm'][1]=(1 if side=='right' else -1)*(.85 if run else .3)
            p['spine'][0]=-.13 if run else -.025;bob=.025+abs(math.cos(phase*1))* (.035 if run else .012)
        elif name=='Jump':
            crouch=math.sin(min(1,t/.22)*math.pi/2);p['leftUpperLeg'][0]=.4*crouch;p['rightUpperLeg'][0]=.23*crouch
            p['leftLowerLeg'][0]=-.62*crouch;p['rightLowerLeg'][0]=-.45*crouch
            p['leftUpperArm'][0]=-.35;p['rightUpperArm'][0]=-.35
        elif name=='Fall':
            p['leftUpperArm'][2]=1.05;p['rightUpperArm'][2]=-1.05;p['leftLowerLeg'][0]=-.25;p['rightLowerLeg'][0]=-.25
        elif name=='Land':
            v=math.sin(t/duration*math.pi);bob=-.1*v
            p['leftUpperLeg'][0]=p['rightUpperLeg'][0]=.3*v;p['leftLowerLeg'][0]=p['rightLowerLeg'][0]=-.6*v
            p['spine'][0]=-.1*v
        elif name.startswith('Turn'):
            sign=1 if name=='TurnLeft' else -1;p['chest'][1]=sign*.14;p['head'][1]=sign*.08
            p['leftUpperLeg'][0]=math.sin(phase)*.13;p['rightUpperLeg'][0]=-math.sin(phase)*.13;bob=abs(math.sin(phase))*.008
        elif name=='Interact':
            v=math.sin(min(1,t/.25)*math.pi/2)*(1-min(1,max(0,t-.65)/.3))
            p['rightUpperArm'][2]=-1.38+.8*v;p['rightUpperArm'][1]=1.1*v;p['rightLowerArm'][1]=.17+.9*v
            p['head'][0]=-.08*v;p['chest'][1]=-.12*v
        else:bob=.006*math.sin(phase);p['spine'][2]=.008*math.sin(phase)
        return p,bob
    for name,duration in [('Idle',3.2),('Walk',1),('Run',.68),('Jump',.5),('Fall',1),('Land',.3),('TurnLeft',.65),('TurnRight',.65),('Interact',.95)]:
        times=np.linspace(0,duration,max(10,round(duration*24)+1));time_acc=acc(times,'SCALAR');samplers=[];channels=[]
        for key in animated:
            vals=[quat(*pose(name,t,duration)[0][key]) for t in times]
            samplers.append({'input':time_acc,'output':acc(vals,'VEC4'),'interpolation':'LINEAR'});channels.append({'sampler':len(samplers)-1,'target':{'node':bones[key],'path':'rotation'}})
        pos=old['nodes'][bones['hips']]['translation'];vals=[[pos[0],pos[1]+pose(name,t,duration)[1],pos[2]] for t in times]
        samplers.append({'input':time_acc,'output':acc(vals),'interpolation':'LINEAR'});channels.append({'sampler':len(samplers)-1,'target':{'node':bones['hips'],'path':'translation'}})
        g['animations'].append({'name':name,'samplers':samplers,'channels':channels})
    g['extras']={'cyberquest':{'name':'Agent Nova','humanoid':bones,'source':'Vita / VRoid Studio beta, pixiv Inc.','license':'CC0-1.0','sourceSHA256':hashlib.sha256(raw).hexdigest(),'modifications':'Merged material batches, compact textures, blink morph only, violet palette, rig-mounted armor, nine authored animations.'}}
    g['buffers']=[{'byteLength':len(data)}];blob=json.dumps(g,separators=(',',':')).encode();blob+=b' '*((-len(blob))%4);data+=b'\0'*((-len(data))%4)
    result=struct.pack('<III',0x46546c67,2,12+8+len(blob)+8+len(data))+struct.pack('<II',len(blob),0x4e4f534a)+blob+struct.pack('<II',len(data),0x004e4942)+data
    output.parent.mkdir(parents=True,exist_ok=True);output.write_bytes(result)
    report={'file':output.name,'bytes':len(result),'triangles':sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives']),'primitives':sum(len(m['primitives']) for m in g['meshes']),'textures':len(g['images']),'bones':len(g['skins'][0]['joints']),'clips':[a['name'] for a in g['animations']],'sha256':hashlib.sha256(result).hexdigest(),'sourceSHA256':g['extras']['cyberquest']['sourceSHA256']}
    output.with_suffix('.manifest.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('--output',type=Path,default=ROOT/'assets/characters/nova.glb');args=parser.parse_args();build(args.source,args.output)

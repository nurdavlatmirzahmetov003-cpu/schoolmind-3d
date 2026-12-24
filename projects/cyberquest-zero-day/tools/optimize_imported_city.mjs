// Build-only meshoptimizer 1.1.1 (MIT). Plain GLB output needs no WASM decoder.
// Usage: node optimize_imported_city.mjs prepared.glb city.glb meshopt_simplifier.js
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const [source,target,simplifierPath]=process.argv.slice(2);
const {MeshoptSimplifier:S}=await import(pathToFileURL(simplifierPath));
await S.ready;
const raw=fs.readFileSync(source),size=raw.readUInt32LE(12),old=JSON.parse(raw.subarray(20,20+size));
const binary=raw.subarray(28+size);
const g={...old,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],images:[]};
let offset=0;const buffers=[];
function view(buf){const pad=(4-offset%4)%4;if(pad){buffers.push(Buffer.alloc(pad));offset+=pad;}const i=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:offset,byteLength:buf.byteLength});buffers.push(buf);offset+=buf.byteLength;return i;}
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array};
function read(index){const a=old.accessors[index],v=old.bufferViews[a.bufferView],Type=types[a.componentType];const b=binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function accessor(array,type,component){const a={bufferView:view(Buffer.from(array.buffer,array.byteOffset,array.byteLength)),componentType:component,type,count:array.length/widths[type]};if(type==='VEC3'){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<array.length;i++){const k=i%3;a.min[k]=Math.min(a.min[k],array[i]);a.max[k]=Math.max(a.max[k],array[i]);}}g.accessors.push(a);return g.accessors.length-1;}
for(const image of old.images){const v=old.bufferViews[image.bufferView];g.images.push({...image,bufferView:view(binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength))});}
let before=0,after=0;const merged=new Map();
for(let mi=0;mi<old.meshes.length;mi++){
 const p=old.meshes[mi].primitives[0],materialJSON=JSON.stringify(old.materials[p.material]),attrs=Object.fromEntries(Object.entries(p.attributes).filter(([k])=>!k.startsWith('TEXCOORD')||(/Texture/.test(materialJSON)&&(k!=='TEXCOORD_1'||/"texCoord":1/.test(materialJSON)))).map(([k,i])=>[k,{data:read(i),a:old.accessors[i]}]));
 const position=attrs.POSITION.data,indices=new Uint32Array(read(p.indices));before+=indices.length/3;
 const normal=attrs.NORMAL?.data,uv=attrs.TEXCOORD_0?.data,stride=(normal?3:0)+(uv?2:0),weights=[...(normal?[.2,.2,.2]:[]),...(uv?[1,1]:[])];
 const appearance=new Float32Array(position.length/3*stride);
 for(let i=0;i<position.length/3;i++){let k=i*stride;if(normal)for(let j=0;j<3;j++)appearance[k++]=normal[i*3+j];if(uv)for(let j=0;j<2;j++)appearance[k++]=uv[i*2+j];}
 const [simple,error]=S.simplifyWithAttributes(indices,position,3,appearance,stride,weights,null,Math.floor(indices.length*.36/3)*3,.0009,['Permissive']);
 after+=simple.length/3;
 // Split material-batched geometry into spatial chunks for actual frustum culling.
 const chunks=new Map();for(let i=0;i<simple.length;i+=3){const a=simple[i]*3,b=simple[i+1]*3,c=simple[i+2]*3,x=(position[a]+position[b]+position[c])/3,z=(position[a+2]+position[b+2]+position[c+2])/3;const key=`${Math.floor(x/38)},${Math.floor(z/38)}`;if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(simple[i],simple[i+1],simple[i+2]);}
 for(const [chunk,ids] of chunks){const remap=new Map(),used=[];const local=ids.map(id=>{if(!remap.has(id)){remap.set(id,used.length);used.push(id);}return remap.get(id);});
  const attributes={};for(const [key,{data,a}]of Object.entries(attrs)){const w=widths[a.type],reduced=new Float32Array(used.length*w);for(let i=0;i<used.length;i++)for(let j=0;j<w;j++)reduced[i*w+j]=data[used[i]*w+j];attributes[key]={data:reduced,type:a.type};}
  const key=`${p.material}:${chunk}`;if(!merged.has(key))merged.set(key,[]);merged.get(key).push({attributes,local,material:p.material,count:used.length});
 }
 console.log(`${mi+1}/${old.meshes.length}: ${indices.length/3} -> ${simple.length/3} triangles, error ${error.toFixed(6)}, chunks ${chunks.size}`);
}
for(const [key,parts]of merged){
 const count=parts.reduce((n,p)=>n+p.count,0),attributes={},keys=new Set(parts.flatMap(p=>Object.keys(p.attributes)));
 for(const attr of keys){const type=parts.find(p=>p.attributes[attr]).attributes[attr].type,w=widths[type],data=new Float32Array(count*w);let at=0;for(const p of parts){const input=p.attributes[attr]?.data??(attr==='TEXCOORD_1'?p.attributes.TEXCOORD_0?.data:null);if(input)data.set(input,at*w);at+=p.count;}attributes[attr]=accessor(data,type,5126);}
 const Type=count<65536?Uint16Array:Uint32Array,indices=new Type(parts.reduce((n,p)=>n+p.local.length,0));let at=0,base=0;
 for(const p of parts){for(const i of p.local)indices[at++]=i+base;base+=p.count;}
 const index=accessor(indices,'SCALAR',count<65536?5123:5125),name=`city_${key}`,mesh=g.meshes.length;
 g.meshes.push({name,primitives:[{attributes,indices:index,material:parts[0].material}]});g.nodes.push({name,mesh});g.scenes[0].nodes.push(g.nodes.length-1);
}
g.buffers=[{byteLength:offset}];g.asset.extras={...g.asset.extras,modifications:'Texture resize, attribute-aware mesh simplification, metre scale, spatial chunks. CyberQuest adaptation.'};
const json=Buffer.from(JSON.stringify(g)),jsonPad=Buffer.alloc((4-json.length%4)%4,32),bin=Buffer.concat(buffers),binPad=Buffer.alloc((4-bin.length%4)%4);
const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+jsonPad.length+bin.length+binPad.length,8);header.writeUInt32LE(json.length+jsonPad.length,12);header.writeUInt32LE(0x4e4f534a,16);
const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length+binPad.length,0);bh.writeUInt32LE(0x004e4942,4);
fs.writeFileSync(target,Buffer.concat([header,json,jsonPad,bh,bin,binPad]));
console.log(JSON.stringify({before,after,chunks:g.meshes.length,bytes:fs.statSync(target).size}));

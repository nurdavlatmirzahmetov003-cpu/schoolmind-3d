// Build-only optimization. Output is plain GLB; runtime needs no mesh decoder.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const [source,target,simplifierPath]=process.argv.slice(2);
const {MeshoptSimplifier:S}=await import(pathToFileURL(simplifierPath));await S.ready;
const raw=fs.readFileSync(source),size=raw.readUInt32LE(12),g=JSON.parse(raw.subarray(20,20+size)),binary=raw.subarray(28+size);
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4},types={5126:Float32Array,5125:Uint32Array,5123:Uint16Array};
function read(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],Type=types[a.componentType],start=(v.byteOffset??0)+(a.byteOffset??0);const b=binary.subarray(start,start+a.count*widths[a.type]*Type.BYTES_PER_ELEMENT);return new Type(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));}
const positions=[],normals=[],uvs=[],indexParts=[];let vertices=0;
for(const m of g.meshes){const p=m.primitives[0],position=read(p.attributes.POSITION);positions.push(position);normals.push(read(p.attributes.NORMAL));uvs.push(read(p.attributes.TEXCOORD_0));indexParts.push(Uint32Array.from(read(p.indices),x=>x+vertices));vertices+=position.length/3;}
function join(parts,Type){const data=new Type(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){data.set(p,at);at+=p.length;}return data;}
const position=join(positions,Float32Array),normal=join(normals,Float32Array),uv=join(uvs,Float32Array),indices=join(indexParts,Uint32Array),appearance=new Float32Array(vertices*5);
for(let i=0;i<vertices;i++){appearance.set(normal.subarray(i*3,i*3+3),i*5);appearance.set(uv.subarray(i*2,i*2+2),i*5+3);}
const [simple,error]=S.simplifyWithAttributes(indices,position,3,appearance,5,[.2,.2,.2,1,1],null,120000*3,.0028,['Permissive']);
const remap=new Map(),used=[];const local=Uint32Array.from(simple,id=>{if(!remap.has(id)){remap.set(id,used.length);used.push(id);}return remap.get(id);});
const output={asset:g.asset,scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Character',mesh:0}],meshes:[],materials:g.materials,textures:g.textures,samplers:g.samplers,images:[],accessors:[],bufferViews:[]};
let offset=0;const chunks=[];
function view(data){const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}const i=output.bufferViews.length;output.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length});chunks.push(data);offset+=data.length;return i;}
function accessor(data,type,component){const a={bufferView:view(Buffer.from(data.buffer,data.byteOffset,data.byteLength)),type,componentType:component,count:data.length/widths[type]};if(type==='VEC3'){a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<data.length;i++){a.min[i%3]=Math.min(a.min[i%3],data[i]);a.max[i%3]=Math.max(a.max[i%3],data[i]);}}output.accessors.push(a);return output.accessors.length-1;}
for(const im of g.images){const v=g.bufferViews[im.bufferView];output.images.push({...im,bufferView:view(binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength))});}
const attributes={};for(const [key,input,w]of [['POSITION',position,3],['NORMAL',normal,3],['TEXCOORD_0',uv,2]]){const data=new Float32Array(used.length*w);for(let i=0;i<used.length;i++)data.set(input.subarray(used[i]*w,used[i]*w+w),i*w);attributes[key]=accessor(data,'VEC'+w,5126);}
// The supplied source's two axis conversions cancel exactly; all 16 mesh
// nodes are identity transforms. Refuse a different hierarchy before flattening.
const expected=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){return Array.from({length:16},(_,k)=>{const row=k%4,col=Math.floor(k/4);let n=0;for(let i=0;i<4;i++)n+=a[row+i*4]*b[i+col*4];return n;});}
function check(i,parent){const node=g.nodes[i];if(node.translation||node.rotation||node.scale)throw Error('Unexpected transform');const world=mul(parent,node.matrix??expected);if(node.mesh!==undefined&&!world.every((x,k)=>Math.abs(x-expected[k])<1e-6))throw Error('Nonidentity source mesh transform');for(const child of node.children??[])check(child,world);}
for(const i of g.scenes[g.scene??0].nodes)check(i,expected);
output.meshes=[{name:'Rosa Elliott / optimized',primitives:[{attributes,indices:accessor(local,'SCALAR',5125),material:0}]}];
output.asset={...output.asset,generator:'CyberQuest character preparation',extras:{...output.asset.extras,modifications:'Identical UV consolidation, 2048px embedded textures, attribute-aware geometry simplification and one material draw.'}};
output.buffers=[{byteLength:offset}];let js=Buffer.from(JSON.stringify(output));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);let bin=Buffer.concat(chunks);bin=Buffer.concat([bin,Buffer.alloc((4-bin.length%4)%4)]);const header=Buffer.alloc(20),binHeader=Buffer.alloc(8);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+js.length+bin.length,8);header.writeUInt32LE(js.length,12);header.writeUInt32LE(0x4e4f534a,16);binHeader.writeUInt32LE(bin.length,0);binHeader.writeUInt32LE(0x004e4942,4);fs.writeFileSync(target,Buffer.concat([header,js,binHeader,bin]));
console.log(JSON.stringify({sourceTriangles:indices.length/3,triangles:simple.length/3,error,vertices:used.length,bytes:fs.statSync(target).size}));

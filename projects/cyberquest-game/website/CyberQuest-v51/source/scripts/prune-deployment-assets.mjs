import {existsSync,readFileSync,rmSync,statSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../dist/client/',import.meta.url));
if(!existsSync(root))throw Error('Build output missing; original public assets must never be pruned.');
const inside=relative=>{const target=path.resolve(root,relative);if(!target.startsWith(path.resolve(root)+path.sep))throw Error('Deployment path escapes dist/client');return target;};
// The KAI scene reuses the contact scene geometry and native-v3 textures.
const active=inside('shell/assets/brand-v8/opening-kai-v20/scene.gltf');
const scene=JSON.parse(readFileSync(active,'utf8'));
const required=[...(scene.buffers||[]),...(scene.images||[])].map(x=>x.uri).filter(x=>x&&!x.startsWith('data:')).map(uri=>path.resolve(path.dirname(active),decodeURIComponent(uri)));
const retired=['shell/assets/brand-v8/opening-native-v2','shell/assets/brand-v8/opening-native-v3/scene.bin','shell/assets/brand-v8/opening-native-v3/scene.gltf'];
for(const relative of retired){const target=inside(relative);if(required.some(p=>p===target||p.startsWith(target+path.sep)))throw Error('Retired output still has an active dependency: '+relative);if(existsSync(target))rmSync(target,{recursive:true,force:true});}
for(const file of required)if(!existsSync(file))throw Error('Active opening dependency missing: '+file);
let size=0;function count(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())count(p);else size+=statSync(p).size;}}count(root);
if(size>250*1024*1024)throw Error('Client assets leave insufficient space for the 256 MiB Sites archive limit.');
console.log(JSON.stringify({deploymentClientMiB:Math.round(size/1048576*10)/10,activeOpeningDependencies:required.length,sourcePublicAssetsUntouched:true}));

from pathlib import Path
import shutil,json,struct,urllib.request,hashlib
r=Path(__file__).resolve().parents[1];vendor=r/'dist/vendor'
for name in ['GLTFLoader.js','BufferGeometryUtils.js','three.module.js','three.core.js']:assert (vendor/name).is_file(),name+' missing from source distribution'
assert (r/'dist/media/ROBOT-LICENSE.md').is_file()
b=(r/'dist/media/qorgan.glb').read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);print('Model nodes:',[n.get('name') for n in j['nodes']])
android=r/'android';(android/'gradle/wrapper').mkdir(parents=True,exist_ok=True)
for name in ['gradlew','gradlew.bat','gradle/wrapper/gradle-wrapper.jar','gradle/wrapper/gradle-wrapper.properties']:assert (android/name).is_file(),name+' missing from source distribution'
assets=android/'app/src/main/assets/www';assets.mkdir(parents=True,exist_ok=True);shutil.copytree(r/'dist',assets,dirs_exist_ok=True)
files=['./'+p.relative_to(r/'dist').as_posix() for p in (r/'dist').rglob('*') if p.is_file() and p.name!='sw.js']
revision=hashlib.sha256(b''.join((r/'dist'/name[2:]).read_bytes() for name in files)).hexdigest()[:12]
sw="const CACHE='cybersafe-v1.0.0-"+revision+"';const FILES="+json.dumps(files)+";self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(x=>x.startsWith('cybersafe-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===self.location.origin)e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});"
(r/'dist/sw.js').write_text(sw,encoding='utf-8');shutil.copy2(r/'dist/sw.js',assets/'sw.js');print('Prepared native assets and offline cache:',len(files))

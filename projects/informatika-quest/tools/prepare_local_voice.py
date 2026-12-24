from pathlib import Path
import urllib.request,shutil,json,hashlib
r=Path(__file__).resolve().parents[1];out=r/'public/study/tts';out.mkdir(parents=True,exist_ok=True)
for file in ['ort.wasm.min.js','ort-wasm-simd.wasm','ort-wasm.wasm']:
 shutil.copy2(r/'node_modules/onnxruntime-web/dist'/file,out/file)
for file in ['piper_phonemize.js','piper_phonemize.wasm','piper_phonemize.data']:
 shutil.copy2(r/'node_modules/@diffusionstudio/piper-wasm/build'/file,out/file)
base='https://huggingface.co/rhasspy/piper-voices/resolve/main/kk/kk_KZ/iseke/x_low/'
raw=r/'verification/kk_KZ-iseke-x_low.onnx';raw.parent.mkdir(exist_ok=True)
if not raw.exists():
 with urllib.request.urlopen(base+'kk_KZ-iseke-x_low.onnx',timeout=120) as stream,raw.open('wb') as target:shutil.copyfileobj(stream,target)
data=raw.read_bytes();assert len(data)==28130791
parts=[];size=12*1024*1024
for i in range(0,len(data),size):
 chunk=data[i:i+size];name='voice-kk-'+str(i//size)+'.bin';(out/name).write_bytes(chunk);parts.append({'url':name,'bytes':len(chunk),'sha256':hashlib.sha256(chunk).hexdigest()})
(out/'voice.json').write_bytes(urllib.request.urlopen(base+'kk_KZ-iseke-x_low.onnx.json',timeout=60).read())
card=urllib.request.urlopen(base+'MODEL_CARD',timeout=60).read().decode()
(out/'MODEL_CARD.txt').write_text(card,encoding='utf-8')
license_text=(r/'node_modules/onnxruntime-web/README.md').read_text(encoding='utf-8')[:1000]
(out/'NOTICE.txt').write_text('Offline Kazakh voice: Piper kk_KZ-iseke-x_low, source '+base+'\n'+card+'\nPiper WASM: @diffusionstudio/piper-wasm 1.0.0 (includes eSpeak-ng). ONNX Runtime Web 1.18.0 (MIT). https://github.com/microsoft/onnxruntime https://github.com/rhasspy/piper\n',encoding='utf-8')
for root in [r/'node_modules/onnxruntime-web',r/'node_modules/@diffusionstudio/piper-wasm']:
 for f in root.glob('LICENSE*'):shutil.copy2(f,out/(root.name+'-'+f.name))
manifest={'voice':'ISSAI Iseke','language':'kk-KZ','sampleRate':16000,'parts':parts,'sha256':hashlib.sha256(data).hexdigest(),'source':base,'bytes':len(data),'config':'voice.json'}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
assert all(p.stat().st_size<25*1024*1024 for p in out.rglob('*') if p.is_file())
print('Kazakh neural voice assets bundled, '+str(len(data))+' model bytes, '+str(len(parts))+' integrity-checked parts.')

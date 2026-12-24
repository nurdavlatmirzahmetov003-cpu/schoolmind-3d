"""Generate reviewed, fixed Kazakh dialogue; no student text is transmitted."""
import asyncio, json, pathlib, hashlib
import edge_tts
ROOT = pathlib.Path(__file__).resolve().parents[1]
async def main():
    items = json.loads((ROOT / '.sites-runtime/voice-texts.json').read_text(encoding='utf-8'))
    target = ROOT / 'public/audio'
    target.mkdir(exist_ok=True)
    semaphore = asyncio.Semaphore(4)
    failures = []
    fingerprints_path = target / 'fingerprints.json'
    fingerprints = json.loads(fingerprints_path.read_text()) if fingerprints_path.exists() else {}
    async def generate(item):
        output = target / (item['id'] + '.mp3')
        spoken = item.get('spoken', item['text'])
        digest = hashlib.sha256(spoken.encode('utf-8')).hexdigest()
        if output.exists() and output.stat().st_size > 1000 and fingerprints.get(item['id']) == digest:
            return
        async with semaphore:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(spoken, 'kk-KZ-AigulNeural', rate='-5%').save(str(output))
                    if output.stat().st_size < 1000:
                        raise RuntimeError('Audio file is empty')
                    fingerprints[item['id']] = digest
                    return
                except Exception as error:
                    if attempt == 2:
                        failures.append({'id':item['id'],'error':str(error)})
                    else:
                        await asyncio.sleep(2)
    await asyncio.gather(*(generate(item) for item in items))
    if failures:
        print(json.dumps(failures,ensure_ascii=False))
        raise SystemExit(1)
    manifest_path = target / 'manifest.json'
    previous = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    manifest = {key:value for key,value in previous.items() if (target/(key+'.mp3')).exists()}
    manifest.update({item['id']: '/audio/' + item['id'] + '.mp3' for item in items})
    (ROOT / 'public/audio/manifest.json').write_text(json.dumps(manifest,ensure_ascii=False),encoding='utf-8')
    fingerprints_path.write_text(json.dumps(fingerprints),encoding='utf-8')
    print(f'{len(manifest)} Kazakh audio clips ready.')
asyncio.run(main())

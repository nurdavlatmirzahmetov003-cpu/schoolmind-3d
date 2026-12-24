"""S7 (owner: «адамның дыбыстары адамға, ал робот пен зұлым кейіпкерлердің дыбыстарын қалдыра бер»): real human voices for
the people of the story — Microsoft's neural Kazakh voices (kk-KZ-DauletNeural, kk-KZ-AigulNeural) through the
edge-tts package, no account or key. Each character gets its own pitch / pace on one of the two voices (cast.json
"neural"), the line's mood moves the pace a little. The robots (PIXEL, FROST, BOLT, SHADOW), MASK and the «Жүйе»
announcer keep their Piper voices with effects.

  python tools/voice/neural.py [--force] [--only <id>...]   → assets-src/voice-human/<id>.mp3 (+ .json with a hash)
  then  <piper python> tools/voice/generate.py                → public/voice (lip-sync frames, loudness, Opus)
"""
import asyncio, hashlib, json, os, sys
import edge_tts

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets-src', 'voice-human')
VOICES = {'male': 'kk-KZ-DauletNeural', 'female': 'kk-KZ-AigulNeural'}

def pct(x): return f'{"+" if x >= 0 else ""}{round(x)}%'
def hz(x): return f'{"+" if x >= 0 else ""}{round(x)}Hz'

async def main():
    force = '--force' in sys.argv; only = set(sys.argv[sys.argv.index('--only') + 1:]) if '--only' in sys.argv else None
    script = json.load(open(os.path.join(ROOT, 'content', 'voice', 'script.json'), encoding='utf8'))
    cast = json.load(open(os.path.join(ROOT, 'content', 'voice', 'cast.json'), encoding='utf8'))
    os.makedirs(OUT, exist_ok=True); made = skipped = 0
    for L in script['lines']:
        c = next(ch for ch in cast['characters'] if L['who'].startswith(ch['who'])); n = c.get('neural')
        if not n or (only and L['id'] not in only): continue
        m = cast['moods'].get(L.get('mood'), cast['moods']['neutral'])
        # the mood's Piper length scale (>1 slower) → a pace change; its pitch in semitones → a few hertz
        rate, pitch = n.get('rate', 0) + (1 / m['rate'] - 1) * 100, n.get('pitch', 0) + m['pitch'] * 5
        params = dict(text=L['text'].strip(), voice=VOICES[n['voice']], rate=pct(rate), pitch=hz(pitch))
        h = hashlib.sha1(json.dumps(params, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]
        mp3, meta = os.path.join(OUT, L['id'] + '.mp3'), os.path.join(OUT, L['id'] + '.mp3.json')
        if not force and os.path.exists(mp3) and os.path.exists(meta) and json.load(open(meta, encoding='utf8')).get('h') == h:
            skipped += 1; continue
        for attempt in range(3):
            try: await edge_tts.Communicate(params['text'], params['voice'], rate=params['rate'], pitch=params['pitch']).save(mp3); break
            except Exception as e:
                if attempt == 2: raise
                print('  retry', L['id'], e); await asyncio.sleep(2)
        json.dump({'h': h, 'who': L['who'], 'voice': params['voice'], 'rate': params['rate'], 'pitch': params['pitch']}, open(meta, 'w', encoding='utf8'), ensure_ascii=False)
        made += 1; print(f'{made:3d} {L["id"]} {L["who"][:16]:16s} {params["voice"][6:]:14s} {params["rate"]:>5s} {params["pitch"]:>6s}  {L["text"][:60]}', flush=True)
    print(f'done: {made} made, {skipped} unchanged → assets-src/voice-human; now run tools/voice/generate.py')

if __name__ == '__main__':
    asyncio.run(main())

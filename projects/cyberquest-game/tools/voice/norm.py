"""Writes .cache/voice-norm.json = {line id: spoken text} with generate.py's Kazakh text normalisation
(numbers in words, Latin names in Kazakh letters) without loading Piper. Used by tools/voice/gemini.mjs."""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = open(os.path.join(ROOT, 'tools', 'voice', 'generate.py'), encoding='utf8').read()
start, end = src.index('# ------------------------------------------------------------------------------------------- text normalisation'), src.index('# ------------------------------------------------------------------------------------------- audio helpers')
ns = {'re': re}
exec(src[start:end], ns)
script = json.load(open(os.path.join(ROOT, 'content', 'voice', 'script.json'), encoding='utf8'))
out = {L['id']: re.sub(r'\s+,', ',', ns['normalize'](L['text'])) for L in script['lines']}
os.makedirs(os.path.join(ROOT, '.cache'), exist_ok=True)
json.dump(out, open(os.path.join(ROOT, '.cache', 'voice-norm.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(f'norm: {len(out)} lines')

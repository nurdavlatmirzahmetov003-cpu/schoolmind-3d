"""Verify all bundled calculator speech without requiring Piper or NumPy."""
import array
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'app/src/main/assets/speech'
count = 0
total = 0
for lang in ('kk', 'ru', 'en'):
    manifest = json.loads((root / lang / 'manifest.json').read_text(encoding='utf-8'))
    assert (manifest['sampleRate'], manifest['channels'], manifest['sampleWidth']) == (22050, 1, 2)
    for key, meta in manifest['clips'].items():
        pcm = (root / lang / (key + '.pcm')).read_bytes()
        assert len(pcm) == meta['bytes'] and len(pcm) % 2 == 0, (lang, key, 'length')
        assert hashlib.sha256(pcm).hexdigest() == meta['sha256'], (lang, key, 'hash')
        samples = array.array('h', pcm)
        assert max(abs(s) for s in samples) > 4000, (lang, key, 'silent')
        assert 0.09 < len(samples) / 22050 < 20, (lang, key, 'duration')
        count += 1
        total += len(pcm)
print(f'Validated {count} non-silent PCM clips; {total:,} bytes; 3 languages; SHA-256 hashes match.')

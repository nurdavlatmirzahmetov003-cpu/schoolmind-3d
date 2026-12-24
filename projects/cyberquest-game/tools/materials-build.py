# Owner's lesson materials -> web assets.
# PDF slides (each page = one raw RGB FlateDecode image) -> academy/media/<cohort>/<NN>/slide-<i>.webp (+ -sm),
# infographic PNG -> academy/media/<cohort>/<NN>/infographic.webp (+ -sm). Writes manifest.json.
import re, zlib, io, os, sys, json, glob
from PIL import Image
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
SRC = 'D:/CyberQuest-Game/content/materials-src'
OUT = 'D:/CyberQuest-Game/website/CyberQuest-v51/dist/client/academy/media'
TOPICS = ['Phishing-Detection', 'Account-Security', 'Source-Verification', 'Evidence-Analysis', 'Digital-Footprint']
def pdf_images(path):
    b = open(path, 'rb').read(); out = []
    for m in re.finditer(rb'<<(.*?)>>\s*stream\r?\n', b, re.S):
        d = m.group(1)
        if b'/Subtype /Image' not in d and b'/Subtype/Image' not in d: continue
        w = int(re.search(rb'/Width (\d+)', d).group(1)); h = int(re.search(rb'/Height (\d+)', d).group(1))
        n = int(re.search(rb'/Length (\d+)', d).group(1)); raw = zlib.decompress(b[m.end():m.end() + n])
        cs = b'/DeviceGray' in d and 'L' or 'RGB'
        out.append(Image.frombytes(cs, (w, h), raw).convert('RGB'))
    return out
manifest = {}
for cohort in ('primary', 'middle', 'upper'):
    manifest[cohort] = []
    for n, topic in enumerate(TOPICS, 1):
        tag = f'{n:02d}-{topic}'
        pdf = [p for p in glob.glob(f'{SRC}/{cohort}/**/*.pdf', recursive=True) if os.path.basename(p).startswith(tag)][0]
        png = [p for p in glob.glob(f'{SRC}/{cohort}/**/*.png', recursive=True) if os.path.basename(p).startswith(tag)][0]
        dest = f'{OUT}/{cohort}/{n:02d}'; os.makedirs(dest, exist_ok=True)
        slides = pdf_images(pdf)
        for i, im in enumerate(slides, 1):
            im.save(f'{dest}/slide-{i}.webp', 'WEBP', quality=86, method=6)
            im.resize((960, round(960 * im.height / im.width)), Image.LANCZOS).save(f'{dest}/slide-{i}-sm.webp', 'WEBP', quality=82, method=6)
        info = Image.open(png).convert('RGB')
        info.save(f'{dest}/infographic.webp', 'WEBP', quality=88, method=6)
        info.resize((1100, round(1100 * info.height / info.width)), Image.LANCZOS).save(f'{dest}/infographic-sm.webp', 'WEBP', quality=84, method=6)
        manifest[cohort].append({'topic': topic, 'slides': len(slides), 'slideSize': list(slides[0].size), 'infographicSize': list(info.size), 'pdf': os.path.basename(pdf)})
        print(cohort, tag, len(slides), 'slides', slides[0].size, 'info', info.size)
json.dump(manifest, open(f'{OUT}/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

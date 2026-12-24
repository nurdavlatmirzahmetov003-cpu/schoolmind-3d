"""Макеттерден суреттерді қиып, фонын алып тастау (rembg) — сайтта қозғалатын бөлшек ретінде қолдану үшін.
Қолдану: python tools/cutout.py tools/cuts_home.json
JSON: { "src": "design/....png", "out": "public/art/home", "items": { "name": [x1, y1, x2, y2, "keep"?], ... } }
"keep" — фонын алмай, тек қию (мысалы, карточканың өз фоны керек болса).
"""
import json, sys, os
from PIL import Image
from rembg import remove, new_session

cfg = json.load(open(sys.argv[1], encoding='utf-8'))
src = Image.open(cfg['src']).convert('RGBA')
os.makedirs(cfg['out'], exist_ok=True)
session = new_session(cfg.get('model', 'isnet-general-use'))
for name, box in cfg['items'].items():
    keep = len(box) > 4 and box[4] == 'keep'
    crop = src.crop(tuple(box[:4]))
    if not keep:
        crop = remove(crop, session=session, alpha_matting=True, alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=20, alpha_matting_erode_size=6)
        bbox = crop.getbbox()
        if bbox: crop = crop.crop(bbox)
    # 2x үлкейтпейміз — макеттің өз ажыратымдылығы
    path = os.path.join(cfg['out'], name + '.png')
    crop.save(path, optimize=True)
    print(name, crop.size)

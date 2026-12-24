# Turns the rendered panorama into the three web sizes and the still that shows before the 3D scene starts.
#   py -3.10 tools/blender/obb/login_textures.py .cache/obb/login/pano8k.png
import sys, math, os
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src = Image.open(sys.argv[1]).convert('RGB'); out = 'obb-project/CyberQuest/app/static/assets/auth/'
for w, name, q in ((6144, 'lab-pano-6k', 86), (3072, 'lab-pano-3k', 84), (1024, 'lab-pano-1k', 84)):
    im = src.resize((w, w // 2), Image.LANCZOS) if w != src.width else src; im.save(out + name + '.webp', quality=q, method=6)
a = np.asarray(src.resize((6144, 3072), Image.LANCZOS) if src.width > 6144 else src); H, W = a.shape[:2]; w, h = 1920, 1080; f = h / 2 / math.tan(math.radians(23)); yaw = -.52
x, y = np.meshgrid(np.arange(w) - w / 2 + .5, np.arange(h) - h / 2 + .5); lon = np.arctan2(x, f) + yaw; lat = np.arctan2(-y, np.hypot(x, f)); u = (lon / math.tau + .5) % 1 * W; v = (.5 - lat / math.pi) * H
Image.fromarray(a[np.clip(v.astype(int), 0, H - 1), u.astype(int) % W]).save(out + 'lab-still.webp', quality=82, method=6)
for n in sorted(os.listdir(out)): print(n, os.path.getsize(out + n) // 1024 if os.path.isfile(out + n) else '', 'KB')

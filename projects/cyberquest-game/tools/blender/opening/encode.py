# Packs the Blender opening render for the site: crops to the band the team uses, stacks colour over alpha
# (plays in every browser as plain H.264) and writes layout.json next to it.
#   python tools/blender/opening/encode.py
import json, os, subprocess, numpy as np
from PIL import Image
ROOT = 'D:/CyberQuest-Game'; SRC = ROOT + '/tools/blender/opening/out'
DST = ROOT + '/website/CyberQuest-v51/dist/client/shell/assets/opening-v52'
FF = ROOT + '/tools/ffmpeg/build/bin/ffmpeg.exe'
os.makedirs(DST, exist_ok=True)
lay = json.load(open(SRC + '/layout.json'))
frames = sorted(f for f in os.listdir(SRC) if f.startswith('f') and f.endswith('.png'))
W0, H0 = Image.open(os.path.join(SRC, frames[0])).size
top, bottom = H0, 0
for f in frames[::3] + frames[-1:]:
    a = np.array(Image.open(os.path.join(SRC, f)))[:, :, 3]
    rows = np.where(a.max(axis=1) > 6)[0]
    if len(rows): top, bottom = min(top, rows[0]), max(bottom, rows[-1])
top = max(0, (top - 16) // 8 * 8); bottom = min(H0, ((bottom + 24) + 7) // 8 * 8)
h = bottom - top
OUT_W = 1600; out_h = round(h * OUT_W / W0 / 2) * 2
vf = (f"crop={W0}:{h}:0:{top},format=rgba,split[c][a];[c]format=rgb24,scale={OUT_W}:{out_h}:flags=lanczos[cc];"
      f"[a]alphaextract,scale={OUT_W}:{out_h}:flags=lanczos,format=rgb24[aa];[cc][aa]vstack,format=yuv420p")
subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-framerate', str(lay['fps']), '-i', SRC + '/f%04d.png',
                '-filter_complex', vf, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high',
                '-movflags', '+faststart', DST + '/team-push.mp4'], check=True)
lay['crop'] = [0, round(top / H0, 5), 1, round(bottom / H0, 5)]
lay.setdefault('floor', 0.845)   # projected floor line, written by push_scene.py
json.dump(lay, open(DST + '/layout.json', 'w'))
print('crop', top, bottom, 'video', OUT_W, out_h * 2, os.path.getsize(DST + '/team-push.mp4') // 1024, 'KB')

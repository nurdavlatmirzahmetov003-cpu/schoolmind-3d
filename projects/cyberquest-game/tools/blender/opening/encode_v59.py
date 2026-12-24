# v59: packs the 120 fps Blender opening render for the site.
#   python tools/blender/opening/encode_v59.py [src_dir]
# Per frame: drop the shadow catcher's stray specks, push the colour out past the alpha edge (no dark halo when the
# video is scaled or chroma-subsampled), crop to the band the team uses, area-downscale to 1920 wide, then stack
# colour over alpha (plain H.264 — plays in every browser, Safari included, and keeps the matte at full luma resolution).
# Writes team-120.mp4 (all 840 frames) and team-60.mp4 (every 2nd frame), a WebP poster and layout.json.
import json, os, subprocess, sys
import numpy as np, cv2

ROOT = 'D:/CyberQuest-Game'
SRC = sys.argv[1] if len(sys.argv) > 1 else ROOT + '/tools/blender/opening/out120'
DST = ROOT + '/website/CyberQuest-v51/dist/client/shell/assets/opening-v59'
FF = ROOT + '/tools/ffmpeg/build/bin/ffmpeg.exe'
OUT_W = 1920
os.makedirs(DST, exist_ok=True)
lay = json.load(open(SRC + '/layout.json'))
frames = sorted(f for f in os.listdir(SRC) if f.startswith('f') and f.endswith('.png'))
assert len(frames) == lay['frames'], (len(frames), lay['frames'])

def read(name):
    im = cv2.imread(os.path.join(SRC, name), cv2.IMREAD_UNCHANGED)       # BGRA, 8 or 16 bit, straight alpha
    return im.astype(np.float32) / (65535.0 if im.dtype == np.uint16 else 255.0)

# the band (rows) any frame uses, so the video carries no empty sky
H0, W0 = read(frames[0]).shape[:2]
top, bottom = H0, 0
for f in frames[::12] + frames[-1:]:
    a = read(f)[:, :, 3]; rows = np.where(a.max(axis=1) > 6 / 255)[0]
    if len(rows): top, bottom = min(top, rows[0]), max(bottom, rows[-1])
top = max(0, top - 24); bottom = min(H0, bottom + 32)
out_h = int(round((bottom - top) * OUT_W / W0 / 2)) * 2
print('band', top, bottom, '->', OUT_W, 'x', out_h, '(stacked', out_h * 2, ')', flush=True)

def clean_alpha(a):
    a = np.where(a < 3 / 255, 0, a)
    m = (a > 4 / 255).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    small = np.zeros(n, bool); small[1:] = st[1:, cv2.CC_STAT_AREA] < 400          # specks, not bodies or shadows
    return np.where(small[lab], 0, a)

def bleed(rgb, a):
    # push-pull fill: transparent pixels take the alpha-weighted colour of their neighbourhood at growing scales.
    # the wide scales run on a 1/4-size copy (they only colour fully transparent pixels, so detail there is not needed).
    out = rgb.copy(); filled = a > 0.5 / 255
    pa = rgb * a[..., None]; H, W = a.shape
    sm_pa = cv2.resize(pa, (W // 4, H // 4), interpolation=cv2.INTER_AREA); sm_a = cv2.resize(a, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    for k in (3, 7, 15, 31, 63):
        if k <= 7:
            num = cv2.GaussianBlur(pa, (0, 0), k); den = cv2.GaussianBlur(a, (0, 0), k)
        else:
            num = cv2.resize(cv2.GaussianBlur(sm_pa, (0, 0), k / 4), (W, H), interpolation=cv2.INTER_LINEAR)
            den = cv2.resize(cv2.GaussianBlur(sm_a, (0, 0), k / 4), (W, H), interpolation=cv2.INTER_LINEAR)
        take = (~filled) & (den > 1e-4)
        if take.any(): out[take] = num[take] / np.maximum(den[take], 1e-6)[..., None]
        filled |= take
        if filled.all(): break
    return out

def frame_rgb(name):
    im = read(name)[top:bottom]
    a = clean_alpha(im[:, :, 3]); c = bleed(im[:, :, :3], a)
    c = cv2.resize(c, (OUT_W, out_h), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (OUT_W, out_h), interpolation=cv2.INTER_AREA)
    c8 = np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)[:, :, ::-1]          # BGR → RGB
    a8 = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    return np.vstack([c8, np.repeat(a8[..., None], 3, axis=2)]), c8, a8

def encoder(path, fps):
    return subprocess.Popen([FF, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
        '-s', f'{OUT_W}x{out_h * 2}', '-r', str(fps), '-i', '-',
        '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high',
        '-x264-params', f'keyint={fps}:min-keyint={fps // 2}', '-color_range', 'tv', '-colorspace', 'bt709',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', path], stdin=subprocess.PIPE)

fps = lay['fps']
if __name__ == '__main__':
    from multiprocessing import Pool
    cv2.setNumThreads(1)
    e120 = encoder(DST + '/team-120.mp4', fps); e60 = encoder(DST + '/team-60.mp4', fps // 2)
    with Pool(9) as pool:
        for i, (st, c8, a8) in enumerate(pool.imap(frame_rgb, frames, chunksize=2)):
            e120.stdin.write(st.tobytes())
            if i % 2 == 0: e60.stdin.write(st.tobytes())
            if i == 0:
                rgba = np.dstack([c8, a8]); cv2.imwrite(DST + '/first.webp', cv2.cvtColor(rgba, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 92])
            if i % 60 == 0: print('frame', i, flush=True)
    for e in (e120, e60): e.stdin.close(); e.wait(); assert e.returncode == 0
    lay['crop'] = [0, top / H0, 1, bottom / H0]
    json.dump(lay, open(DST + '/layout.json', 'w'))
    for n in ('team-120.mp4', 'team-60.mp4'): print(n, round(os.path.getsize(DST + '/' + n) / 1e6, 1), 'MB')

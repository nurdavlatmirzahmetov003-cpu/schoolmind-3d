# Seamless (horizontally tiling) lilac mist bands for the account screen and other pages.
# Spectral synthesis: an inverse FFT of 1/f noise is periodic by construction, so the strips loop without a seam.
import numpy as np
from PIL import Image
OUT = 'website/CyberQuest-v51/dist/client/shell/assets/mist'
import os; os.makedirs(OUT, exist_ok=True)
def field(w, h, beta, seed):
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :] * (h / w) * 2.2
    f = np.sqrt(fx ** 2 + fy ** 2); f[0, 0] = 1
    spec = (rng.normal(size=(h, w)) + 1j * rng.normal(size=(h, w))) / f ** beta
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec)); n = (n - n.mean()) / n.std()
    return n
def band(name, w, h, seed, top_col, bot_col, center=.5, width=.32, thr=-.25, soft=1.3, alpha=.92):
    n = field(w, h, 1.55, seed) + .35 * field(w, h, 1.1, seed + 7)
    y = np.linspace(0, 1, h)[:, None]
    env = np.exp(-((y - center) / width) ** 2)
    d = np.clip((n - thr) / soft, 0, 1) ** 1.4 * env
    d = np.clip(d * 1.25, 0, 1)
    shade = np.clip(.55 + .45 * (n / 2.5) - (y - center) * .6, 0, 1)   # lit tops, darker undersides
    col = np.array(bot_col)[None, None, :] * (1 - shade[..., None]) + np.array(top_col)[None, None, :] * shade[..., None]
    rgba = np.dstack([col, d * 255 * alpha]).clip(0, 255).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(f'{OUT}/{name}.webp', 'WEBP', quality=82, method=6)
    print(name, rgba.shape)
band('band-back', 2048, 520, 3, (205, 190, 255), (92, 84, 170), center=.55, width=.3, thr=-.1)
band('band-mid', 2048, 460, 11, (226, 212, 255), (110, 98, 196), center=.5, width=.28, thr=-.3)
band('band-low', 2048, 420, 23, (190, 182, 250), (70, 64, 150), center=.62, width=.36, thr=-.45, alpha=.95)

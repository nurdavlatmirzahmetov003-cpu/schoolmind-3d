# Ayala AI иконкалары: кіру бетіндегі қол бұлғаған робот (design-src/robot-icon.png, 3D рендер, мөлдір фон)
# көгілдір градиент фонда. Рендерді жаңарту: dev-серверде /icon-studio.html?v=bust&face=pill&yaw=0.15
# Іске қосу: python -I tools/make-icons-robot.py [store-қалтасы]
#   → public/icons/*, public/apple-touch-icon.png, public/favicon-64.png, public/logo-mark.png,
#     android mipmap-* (legacy, round, adaptive foreground/background), [store]/icon-512.png
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'design-src', 'robot-icon.png')
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
PUB = os.path.join(ROOT, 'public')
STORE = sys.argv[1] if len(sys.argv) > 1 else None
BIG = 2048  # бәрін осы өлшемде салып, сосын кішірейтеміз


def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def background(S):
    """Бұрынғы иконкадағы көгілдір градиент + екі бұрыштық жарқыл."""
    y, x = np.mgrid[0:S, 0:S] / S
    t = ((x + y) / 2)[..., None]
    c0, c1, c2 = hexc('#1E7FE6'), hexc('#38A8F5'), hexc('#5FE0EE')
    col = np.where(t < .5, c0 + (c1 - c0) * (t * 2), c1 + (c2 - c1) * ((t - .5) * 2))
    for cx, cy, r, cc, a in [(.86, .9, .55, '#8DF6FF', .6), (.16, .1, .6, '#B9E4FF', .45)]:
        k = (np.clip(1 - np.sqrt((x - cx) ** 2 + (y - cy) ** 2) / r, 0, 1) ** 1.6 * a)[..., None]
        col = col * (1 - k) + hexc(cc) * k
    return Image.fromarray(col.clip(0, 255).astype(np.uint8), 'RGB').convert('RGBA')


ROBOT = Image.open(SRC).convert('RGBA')
ROBOT = ROBOT.crop(ROBOT.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


def robot_layer(S, top, height):
    """Роботты S×S мөлдір қабатқа қояды: жоғарғы шеті top·S, биіктігі height·S, төменгі жағы шетке дейін кетуі мүмкін."""
    h = round(S * height); w = round(ROBOT.width * h / ROBOT.height)
    rb = ROBOT.resize((w, h), Image.LANCZOS)
    lay = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ox, oy = (S - w) // 2 - round(S * .015), round(S * top)
    # жұмсақ көлеңке (артқы фонға тереңдік береді)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); sh.paste((8, 42, 96, 105), (ox + round(S * .012), oy + round(S * .03)), rb.getchannel('A'))
    lay = Image.alpha_composite(lay, sh.filter(ImageFilter.GaussianBlur(S * .028)))
    lay.alpha_composite(rb, (ox, oy))
    return lay


def glow(S, cy=.45, r=.38, a=80):
    g = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(g)
    d.ellipse((S * (.5 - r), S * (cy - r), S * (.5 + r), S * (cy + r)), fill=(255, 255, 255, a))
    return g.filter(ImageFilter.GaussianBlur(S * .09))


def compose(top, height, S=BIG):
    out = Image.alpha_composite(background(S), glow(S, cy=top + height * .45))
    return Image.alpha_composite(out, robot_layer(S, top, height))


def mask(im, kind):
    S = im.width; m = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(m)
    if kind == 'circle': d.ellipse((0, 0, S * 2 - 1, S * 2 - 1), fill=255)
    else: d.rounded_rectangle((0, 0, S * 2 - 1, S * 2 - 1), radius=round(S * 2 * .225), fill=255)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.paste(im, (0, 0), m.resize((S, S), Image.LANCZOS)); return out


def save(im, path, size, flat=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = im.resize((size, size), Image.LANCZOS)
    (im.convert('RGB') if flat else im).save(path, optimize=True)
    print('  ', os.path.relpath(path, ROOT) if path.startswith(ROOT) else path, size)


# Негізгі композициялар
FULL = compose(top=.07, height=.98)        # толық иконка: робот төменгі шетке дейін
SAFE = compose(top=.17, height=.88)        # маскаланатын иконка: бас ортаңғы қауіпсіз шеңберде
FG = Image.new('RGBA', (BIG, BIG)); FG = Image.alpha_composite(FG, glow(BIG, cy=.5, r=.3, a=60)); FG = Image.alpha_composite(FG, robot_layer(BIG, .2, .68))
BG = background(BIG)

# Веб / PWA / iPhone
save(mask(FULL, 'rr'), f'{PUB}/icons/icon-any-192.png', 192)
save(mask(FULL, 'rr'), f'{PUB}/icons/icon-any-512.png', 512)
save(SAFE, f'{PUB}/icons/icon-maskable-192.png', 192, flat=True)
save(SAFE, f'{PUB}/icons/icon-maskable-512.png', 512, flat=True)
save(FULL, f'{PUB}/apple-touch-icon.png', 180, flat=True)
save(mask(FULL, 'rr'), f'{PUB}/favicon-64.png', 64)
save(mask(FULL, 'rr'), f'{PUB}/logo-mark.png', 256)

# Android: legacy (rounded / circle) + adaptive (foreground мөлдір, background градиент)
for d, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    save(mask(SAFE, 'rr'), f'{RES}/mipmap-{d}/ic_launcher.png', round(48 * k))
    save(mask(SAFE, 'circle'), f'{RES}/mipmap-{d}/ic_launcher_round.png', round(48 * k))
    save(FG, f'{RES}/mipmap-{d}/ic_launcher_foreground.png', round(108 * k))
    save(BG, f'{RES}/mipmap-{d}/ic_launcher_background.png', round(108 * k), flat=True)

# Google Play: 512×512, толық шаршы (Play бұрыштарын өзі дөңгелектейді)
if STORE: save(FULL, os.path.join(STORE, 'icon-512.png'), 512, flat=True)

# Тексеру парағы: Android маскалары (шеңбер, squircle, шаршы) + кішкентай өлшемдер
prev = Image.new('RGBA', (1500, 420), (236, 243, 250, 255))
ad = Image.alpha_composite(BG, FG)
for i, kind in enumerate(['circle', 'rr', 'sq']):
    # adaptive иконка: 108dp қабаттың ортаңғы 72dp бөлігі көрінеді
    c = ad.crop((BIG * 18 // 108, BIG * 18 // 108, BIG * 90 // 108, BIG * 90 // 108)).resize((300, 300), Image.LANCZOS)
    prev.alpha_composite(c if kind == 'sq' else mask(c, kind), (30 + i * 330, 30))
for j, s in enumerate([144, 96, 72, 48]):
    prev.alpha_composite(mask(FULL.resize((s, s), Image.LANCZOS), 'rr'), (1020 + sum([144, 96, 72, 48][:j]) + j * 16, 120))
prev.convert('RGB').save(os.path.join(ROOT, 'design-src', 'icon-preview.png'))
print('ok')

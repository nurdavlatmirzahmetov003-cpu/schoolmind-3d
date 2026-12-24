# Google Play графикасы: жазуы бар скриншоттар (1080×1920), feature graphic (1024×500), иконка (512×512)
# python -I tools/store-art.py <store-қалтасы> <жоба-түбірі>
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

STORE, ROOT = sys.argv[1], sys.argv[2]
RAW, OUT = os.path.join(STORE, 'raw'), os.path.join(STORE, 'screens')
os.makedirs(OUT, exist_ok=True)
F = 'C:/Windows/Fonts/'
bold = lambda s: ImageFont.truetype(F + 'segoeuib.ttf', s)
reg = lambda s: ImageFont.truetype(F + 'segoeui.ttf', s)

CAPS = {
    '01-entry': ('Сезімге қамқор,\nбілімге серік', 'Анимациялы 3D кіру беті'),
    '02-informatics': ('Информатика + ЖИ\n1–11-сынып', 'Бағдарламаға сай тақырыптар'),
    '03-code-coach': ('Python тікелей\nтелефонда', 'Қиналғаныңды байқап, кеңес береді'),
    '04-maze': ('3D алгоритм\nзертханасы', 'Робот, екілік код, сұрыптау, ML'),
    '05-chat': ('Қазақша\nЖИ көмекшілер', 'Сабақ, күн тәртібі, сезім'),
    '06-ai-studio': ('ЖИ-ді жауапты\nқолдануды үйрен', 'Промпт, факт тексеру, қауіпсіздік'),
    '07-games': ('17 EQ ойын', 'Эмпатия, детектив, эмоция бағы'),
    '08-pulse': ('Мұғалімге:\nсынып пульсі', 'Анонимді, кемінде 5 жауаптан'),
}

def gradient(w, h):
    top, mid, bot = (58, 153, 242), (75, 186, 255), (56, 227, 242)
    im = Image.new('RGB', (w, h))
    px = im.load()
    for y in range(h):
        t = y / (h - 1)
        a, b, k = (top, mid, t / .5) if t < .5 else (mid, bot, (t - .5) / .5)
        c = tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
        for x in range(w): px[x, y] = c
    return im

def rounded(img, r):
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], r, fill=255)
    out = img.convert('RGBA'); out.putalpha(m); return out

def shadowed(canvas, img, xy, r=44, blur=34, off=18):
    sh = Image.new('RGBA', (img.size[0] + blur * 4, img.size[1] + blur * 4), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([blur * 2, blur * 2, blur * 2 + img.size[0], blur * 2 + img.size[1]], r, fill=(11, 78, 143, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(sh, (xy[0] - blur * 2, xy[1] - blur * 2 + off))
    canvas.alpha_composite(rounded(img, r), xy)

W, H = 1080, 1920
bg = gradient(W, H).convert('RGBA')
for name, (title, sub) in CAPS.items():
    src = os.path.join(RAW, name + '.png')
    if not os.path.exists(src): continue
    c = bg.copy(); d = ImageDraw.Draw(c)
    y = 96
    for line in title.split('\n'):
        f = bold(84); w = d.textlength(line, font=f); d.text(((W - w) / 2, y), line, font=f, fill='white'); y += 100
    f = reg(44); w = d.textlength(sub, font=f); d.text(((W - w) / 2, y + 14), sub, font=f, fill=(234, 248, 255))
    shot = Image.open(src).convert('RGB')
    sh = 1920 - (y + 120) - 40
    sw = int(shot.width * sh / shot.height)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    shadowed(c, shot, ((W - sw) // 2, y + 120))
    c.convert('RGB').save(os.path.join(OUT, name + '.png'), optimize=True)
    print('screen', name)

# Feature graphic 1024×500
fw, fh = 1024, 500
fg = gradient(fh, fw).rotate(90, expand=True).resize((fw, fh)).convert('RGBA')
d = ImageDraw.Draw(fg)
logo = Image.open(os.path.join(ROOT, 'public/icons/icon-any-512.png')).convert('RGBA').resize((150, 150), Image.LANCZOS)
fg.alpha_composite(logo, (64, 92))
d.text((64, 262), 'Ayala AI', font=bold(76), fill='white')
d.text((66, 352), 'Сезімге қамқор, білімге серік', font=reg(34), fill=(240, 250, 255))
d.text((66, 404), 'Информатика + ЖИ · 1–11-сынып', font=bold(26), fill=(255, 255, 255))
entry = Image.open(os.path.join(RAW, '01-entry.png')).convert('RGB')
ph = 440; pw = int(entry.width * ph / entry.height)
entry = entry.resize((pw, ph), Image.LANCZOS).crop((0, 0, pw, ph))
shadowed(fg, entry, (fw - pw - 70, 30), r=30, blur=20, off=10)
fg.convert('RGB').save(os.path.join(STORE, 'feature-graphic-1024x500.png'), optimize=True)
print('feature graphic')

# Иконка 512×512 (толық квадрат — Play өзі пішінге келтіреді)
Image.open(os.path.join(ROOT, 'public/icons/icon-maskable-512.png')).convert('RGBA').save(os.path.join(STORE, 'icon-512.png'))
print('icon')

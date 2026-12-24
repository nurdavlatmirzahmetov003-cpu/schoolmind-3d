# Unpack the owner's 3 material zips into content/materials-src/<cohort>/ (names fixed: cp437->utf8/cp866).
import zipfile, sys, os, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
SRC = {'primary': 'D:/Downloads/Бастауыш.zip', 'middle': 'D:/Downloads/5-9сынып.zip', 'upper': 'D:/Downloads/10-11 сынып және ересектер.zip'}
OUT = 'D:/CyberQuest-Game/content/materials-src'
def fix(n, flag):
    if flag & 0x800: return n
    for enc in ('utf-8', 'cp866'):
        try: return n.encode('cp437').decode(enc)
        except Exception: pass
    return n
for cohort, z in SRC.items():
    f = zipfile.ZipFile(z); base = os.path.join(OUT, cohort); os.makedirs(base, exist_ok=True)
    print('==', cohort)
    for i in f.infolist():
        name = fix(i.filename, i.flag_bits)
        if name.endswith('/') or '__MACOSX' in name: continue
        dest = os.path.normpath(os.path.join(base, name))
        assert dest.startswith(os.path.normpath(base))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with f.open(i) as s, open(dest, 'wb') as d: d.write(s.read())
        print(f'{i.file_size:>10}  {name}')

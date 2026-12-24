# Жанама зақымды іздеу: жаңа нұсқа мәтіні өзі арналмаған сұрақтың нұсқалар тізіміне түсіп кеткен бе?
#   python tools/collateral-tells.py tools/out/tells-fix-*.json
import json, sys, glob, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
L = json.load(open('tools/out/tells-full.json', encoding='utf-8'))
src = {f: open(f, encoding='utf-8', newline='').read() for f in sorted(glob.glob('src/lesson/data/*.js'))}
QSTART = re.compile(r"""(?:\[\s*|q:\s*)'((?:[^'\\]|\\.){4,}?\?)'""")

found = 0
for path in sys.argv[1:]:
    for k, new in json.load(open(path, encoding='utf-8')).items():
        it = L[int(k)]
        for f, s in src.items():
            for tok in ("'" + new.replace("'", "\\'") + "'", '"' + new + '"'):
                st = 0
                while True:
                    j = s.find(tok, st)
                    if j < 0: break
                    # осы нұсқадан бұрынғы ең жақын сұрақ мәтіні (? белгісімен аяқталатын)
                    qs = list(QSTART.finditer(s, max(0, j - 700), j))
                    q = qs[-1].group(1).replace("\\'", "'") if qs else ''
                    if q and q != it['q']:
                        found += 1
                        line = s.count('\n', 0, j) + 1
                        print(f"✗ {f.split(os.sep)[-1]}:{line} · жаңа «{new}» · бұл сұрақта: «{q[:70]}» (арналғаны: «{it['q'][:50]}»)")
                    st = j + len(tok)
print('Жанама зақым:', found)

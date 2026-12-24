# «Сыбырлайтын» жауаптарды түзетудің тексерісі: python tools/verify-tells.py tools/out/tells-fix-1.json [...]
# Әр сұрақтың ӨЗ нұсқалар тізімінде жаңа нұсқа тұр ма, ескі қысқа нұсқа кетті ме — соны көреді.
import json, sys, glob, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
L = json.load(open('tools/out/tells-full.json', encoding='utf-8'))
src = {f: open(f, encoding='utf-8', newline='').read() for f in sorted(glob.glob('src/lesson/data/*.js'))}

def arrays(q):
    """q сұрағының әр кездесуінен кейінгі нұсқалар тізімі (мәтін түрінде)"""
    out = []
    for qv in (q, q.replace("'", "\\'")):
        for f, s in src.items():
            st = 0
            while True:
                i = s.find(qv, st)
                if i < 0: break
                a0 = s.find('[', i + len(qv)); d = 0; a1 = -1
                for p in range(a0, min(len(s), a0 + 1200)):
                    if s[p] == '[': d += 1
                    elif s[p] == ']':
                        d -= 1
                        if d == 0: a1 = p; break
                if a0 >= 0 and a1 > 0 and a0 - (i + len(qv)) <= 40: out.append((f, s[a0:a1 + 1]))
                st = i + len(qv)
    return out

bad = 0
for path in sys.argv[1:]:
    for k, new in json.load(open(path, encoding='utf-8')).items():
        it = L[int(k)]
        wrong = it['a'][1 - it['c']]
        arrs = arrays(it['q'])
        newv = new.replace("'", "\\'")
        ok = arrs and all((new in a or newv in a) for _, a in arrs) and all(("'" + wrong + "'") not in a for _, a in arrs)
        if not ok:
            bad += 1
            print(f'✗ {k} {it["id"]}: {it["q"][:50]} | табылған тізімдер: {len(arrs)}')
print(f'Тексерілді. Мәселе: {bad}')

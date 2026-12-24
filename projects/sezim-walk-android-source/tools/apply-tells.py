# «Сыбырлайтын» жауаптарды түзету (v3, 6-кезең): python tools/apply-tells.py tools/out/tells-fix-1.json
# tools/out/tells-full.json-дағы сұрақты деректер файлынан тауып, сол сұрақтың ішіндегі ҚАТЕ нұсқаны жаңасымен ауыстырады.
# Бір сұрақ бірнеше сабақта қайталанса — бәрінде ауыстырылады.
import json, sys, glob, re, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
# TELLS_LIST — сұрақтар тізімі (әдепкі: tools/out/tells-full.json; қайта түзетуде — tells-cur.json)
L = json.load(open(os.environ.get('TELLS_LIST', 'tools/out/tells-full.json'), encoding='utf-8'))
fix = json.load(open(sys.argv[1], encoding='utf-8'))
files = sorted(glob.glob('src/lesson/data/*.js'))
src = {f: open(f, encoding='utf-8', newline='').read() for f in files}  # жол соңдары өзгермесін

def lit(s):
    """JS жол ішіндегі мәтін нұсқалары: «'» экрандалған болуы мүмкін"""
    return [s, s.replace("'", "\\'")]

ok, miss = 0, []
for k, new in fix.items():
    it = L[int(k)]
    wrong = it['a'][1 - it['c']]
    done = 0
    for f in files:
        s = src[f]
        for qv in lit(it['q']):
            start = 0
            while True:
                i = s.find(qv, start)
                if i < 0: break
                # Тек осы сұрақтың нұсқалар тізімі: сұрақтан кейінгі алғашқы «[» мен оған сай «]» аралығы
                a0 = s.find('[', i + len(qv))
                depth, a1 = 0, -1
                for p in range(a0, min(len(s), a0 + 1200)):
                    if s[p] == '[': depth += 1
                    elif s[p] == ']':
                        depth -= 1
                        if depth == 0: a1 = p; break
                if a0 < 0 or a1 < 0 or a0 - (i + len(qv)) > 40:
                    start = i + len(qv); continue
                i = a0
                win = s[a0:a1 + 1]
                rep = None
                for wv in lit(wrong):
                    for qc in ("'", '"', '`'):
                        token = qc + wv + qc
                        j = win.find(token)
                        if j >= 0 and (rep is None or j < rep[0]): rep = (j, token, qc)
                if rep:
                    j, token, qc = rep
                    newv = new.replace("'", "\\'") if qc == "'" else new
                    s = s[:i + j] + qc + newv + qc + s[i + j + len(token):]
                    done += 1
                start = i + len(qv)
        src[f] = s
    if done: ok += 1
    else: miss.append(f"{k}: {it['id']} · {it['q'][:50]} · «{wrong}»")
for f in files: open(f, 'w', encoding='utf-8', newline='').write(src[f])
print(f'ауыстырылды: {ok} / {len(fix)}')
for m in miss: print('  табылмады:', m)

# v55 · builds the ҚМЖ book (Word) — 11 short-term 45-minute lesson plans built on CyberQuest:
# 10 lessons = the 3D game's chapters 1–10 (+ the site's lessons and Astraport islands), 1 lesson = «Маскты тап».
# Lesson texts, missions and check questions come from content/chapters/chN.json; the teacher part from kmzh_content.py.
# Usage (python-docx is in Python 3.10):  py -3.10 tools/kmzh/build_kmzh.py [--base https://site.example]
import os, sys, json, re
import docx
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH as AL, WD_BREAK
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import docx.opc.constants as RT

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import kmzh_content as K

BASE = sys.argv[sys.argv.index('--base') + 1].rstrip('/') if '--base' in sys.argv else 'http://localhost:8787'
OUT = os.path.join(ROOT, 'docs', 'kmzh'); os.makedirs(OUT, exist_ok=True)
TIER = '2'  # grade 7 = the game's «Кибердетектив» level

# the site's five «Оқу» lessons for the middle cohort (5–9 grades) and the Astraport islands
SITE_LESSON = {'L03': 'Фишингті анықтау · «Күмәнді хаттың белгілері»', 'L07': 'Аккаунт қауіпсіздігі · «Екі қадамды растау»',
               'L17': 'Дереккөзді тексеру · «Wi-Fi желісін таңдау»', 'L22': 'Дәлелдерді талдау · «Deepfake және жалған медиа»',
               'L11': 'Цифрлық із · «Цифрлық із»'}
MAP = {1: ('L03', 1), 2: ('L03', 1), 3: ('L07', 2), 4: ('L07', 2), 5: ('L03', 3), 6: ('L22', 4), 7: ('L11', 5), 8: ('L07', 2), 9: ('L11', 3), 10: ('L22', 4)}

def url(kind, v=None):
    if kind == 'game': return f'{BASE}/play.html?screen=game3d&go={v}'
    if kind == 'lesson': return f'{BASE}/play.html?screen=lesson&id={v}'
    if kind == 'island': return f'{BASE}/play.html?screen=islands&island={v}'
    if kind == 'ach': return f'{BASE}/play.html?screen=achievements'
    if kind == 'cabinet': return f'{BASE}/play.html?screen=cabinet'
    return f'{BASE}/play.html'

def chapter(n): return json.load(open(os.path.join(ROOT, 'content', 'chapters', f'ch{n}.json'), encoding='utf-8'))

# ---------------------------------------------------------------- docx helpers
d = docx.Document()
st = d.styles['Normal']; st.font.name = 'Times New Roman'; st.font.size = Pt(11)
st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
st.paragraph_format.space_after = Pt(2); st.paragraph_format.line_spacing = 1.05
sec = d.sections[0]; sec.orientation = WD_ORIENT.LANDSCAPE
sec.page_width, sec.page_height = Cm(29.7), Cm(21.0)
for m in ('left_margin', 'right_margin'): setattr(sec, m, Cm(1.6))
sec.top_margin = sec.bottom_margin = Cm(1.3)
WIDTH = 29.7 - 3.2
INK, ACC, MUTE = RGBColor(0x1d, 0x23, 0x3b), RGBColor(0x5b, 0x3c, 0xc4), RGBColor(0x5f, 0x66, 0x7a)

def para(text='', bold=False, size=None, align=None, color=None, italic=False, after=None, before=None, p=None):
    p = p or d.add_paragraph()
    if text: run(p, text, bold, size, color, italic)
    if align is not None: p.alignment = align
    if after is not None: p.paragraph_format.space_after = Pt(after)
    if before is not None: p.paragraph_format.space_before = Pt(before)
    return p

CELL_PT = 10
def run(p, text, bold=False, size=None, color=None, italic=False):
    r = p.add_run(text); r.bold = bold; r.italic = italic
    if size is None and p._parent is not None and p._parent.__class__.__name__ == '_Cell': size = CELL_PT
    if size: r.font.size = Pt(size)
    if color: r.font.color.rgb = color
    return r

def link(p, text, href, size=None):
    rid = p.part.relate_to(href, RT.RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    h = OxmlElement('w:hyperlink'); h.set(qn('r:id'), rid)
    r = OxmlElement('w:r'); pr = OxmlElement('w:rPr')
    c = OxmlElement('w:color'); c.set(qn('w:val'), '2F5BD3'); pr.append(c)
    u = OxmlElement('w:u'); u.set(qn('w:val'), 'single'); pr.append(u)
    if size: s = OxmlElement('w:sz'); s.set(qn('w:val'), str(int(size * 2))); pr.append(s)
    r.append(pr); t = OxmlElement('w:t'); t.text = text; t.set(qn('xml:space'), 'preserve'); r.append(t); h.append(r)
    p._p.append(h)

def shade(cell, fill):
    tc = cell._tc.get_or_add_tcPr(); s = OxmlElement('w:shd'); s.set(qn('w:val'), 'clear'); s.set(qn('w:color'), 'auto'); s.set(qn('w:fill'), fill); tc.append(s)

def table(rows, widths, header=False, fill_first_col=None):
    t = d.add_table(rows=0, cols=len(widths)); t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'fixed'); t._tbl.tblPr.append(lay)  # Word keeps the column widths
    for gc, w in zip(t._tbl.tblGrid.findall(qn('w:gridCol')), widths): gc.set(qn('w:w'), str(int(w / 2.54 * 1440)))
    for i, row in enumerate(rows):
        cells = t.add_row().cells
        for j, (c, w) in enumerate(zip(cells, widths)):
            c.width = Cm(w)
            fill(c, row[j] if j < len(row) else '')
            if header and i == 0: shade(c, 'E7E2FA')
            elif fill_first_col and j == 0: shade(c, fill_first_col)
        trPr0 = t.rows[i]._tr.get_or_add_trPr(); cs = OxmlElement('w:cantSplit'); cs.set(qn('w:val'), 'true'); trPr0.append(cs)
        if header and i == 0:
            trPr = t.rows[i]._tr.get_or_add_trPr(); h = OxmlElement('w:tblHeader'); h.set(qn('w:val'), 'true'); trPr.append(h)
    return t

def fill(cell, v):
    """cell content: a string (\\n = new paragraph, **x** = bold start of a paragraph) or a list of parts:
    str | ('b', text) | ('link', text, href) | ('li', text) | ('i', text)"""
    cell.paragraphs[0].text = ''
    parts = v if isinstance(v, list) else [v]
    first = True
    for part in parts:
        if isinstance(part, str):
            for line in part.split('\n'):
                p = cell.paragraphs[0] if first else cell.add_paragraph(); first = False
                m = re.match(r'\*\*(.+?)\*\*(.*)', line)
                if m: run(p, m.group(1), bold=True); run(p, m.group(2))
                else: run(p, line)
            continue
        kind = part[0]
        p = cell.paragraphs[0] if first else cell.add_paragraph(); first = False
        if kind == 'b': run(p, part[1], bold=True)
        elif kind == 'i': run(p, part[1], italic=True, color=MUTE)
        elif kind == 'li': run(p, '• ' + part[1]); p.paragraph_format.left_indent = Cm(0.3)
        elif kind == 'link':
            if part[1]: run(p, part[1] + ' ')
            link(p, part[2], part[2], size=9.5)

def heading(text, size=15, color=ACC, before=0, after=4):
    p = para(text, bold=True, size=size, color=color, before=before, after=after)
    p.paragraph_format.keep_with_next = True
    return p

def page_break(): d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------------------------------------------------------- practice questions → text
def practice_lines(items):
    out = []
    for q in items:
        t = q.get('type')
        if t == 'choice':
            opts = '; '.join(f"{'ABCD'[i]}) {o}" for i, o in enumerate(q['options']))
            out.append(f"{q['q']} — {opts}. Дұрыс жауап: {'ABCD'[q['answer']]}. {q.get('why', '')}")
        elif t == 'truefalse':
            out.append(f"«{q['q']}» — {'Ақиқат' if q['answer'] else 'Жалған'}. {q.get('why', '')}")
        elif t == 'sort':
            groups = {}
            for it in q['items']: groups.setdefault(q['bins'][it['bin']], []).append(it['text'])
            out.append(f"{q['q']}: " + ' | '.join(f"{b}: {', '.join(v)}" for b, v in groups.items()))
        elif t == 'order':
            out.append(f"{q['q']}: " + ' → '.join(q.get('items', q.get('steps', []))))
        else:
            out.append(q.get('q', ''))
    return out

def missions(c):
    ob = c['objectives']; keys = [k for k in ob if k != 'lesson']
    return [ob[k]['title'] for k in keys]

# ---------------------------------------------------------------- title + how to use
para('CyberQuest · Алматы 2040', bold=True, size=13, color=MUTE, align=AL.CENTER, before=40)
para('Қысқа мерзімді жоспарлар (ҚМЖ)', bold=True, size=26, color=INK, align=AL.CENTER, after=2)
para('Информатика · 7-сынып · «' + K.SECTION + '»', size=14, align=AL.CENTER, after=2)
para('11 сабақ × 45 минут: 3D ойынның 10 тарауы + «Маскты тап» сыныптық режимі', size=12, color=MUTE, align=AL.CENTER, after=6)
para('Оқулық: ' + K.BOOK, size=11, color=INK, align=AL.CENTER, after=2)
para('ҚТЖ бөлімі: «' + K.KTJ_SECTION.split(' (')[0] + '» (1-тоқсан) · оқулық: 2.1 — 24-бет, 2.2 — 30-бет', size=11, color=MUTE, align=AL.CENTER, after=24)

heading('Бұл жоспарларды қалай қолдану керек', 13)
for line in [
    'Әр сабақ бір құрылыммен жүреді: сабақтың басы (5 мин) → сайттағы «Оқу» сабағы (7 мин) → 3D ойынның тарауы (18 мин) → бекіту: ойынның сұрақтары және Астрапорт аралы (7 мин) → талқылау (3 мин) → рефлексия және үй жұмысы (5 мин).',
    'Әр кезеңнің жанында нақты сілтеме бар: сілтеме сайтты дәл керек бетте ашады (сабақ, арал, 3D ойынның тарауы). 3D ойынның сілтемесі ойынды бірден сол тарауда іске қосады.',
    'Оқушылар мұғалім берген аккаунтпен кіреді (сыныптың логиндері — «Кіру деректерінің каталогында»). Бір сыныптың оқушылары бір тарауға кірсе, бір-бірін ойын ішінде көреді.',
    'Мұғалімнің кабинетінде (Хабарламалар, сынып нәтижелері) әр оқушының тапсырмалары, XP және «Маскты тап» раундтарының қорытындысы көрінеді.',
    'Бағалау — формативті: ойындағы жұлдыздар мен дәлелдер, Астрапорт тапсырмалары, ауызша жауап және шығу билеті. Бағалау критерийлері әр сабақтың кестесінде.',
    'Қауіпсіздік: оқушылар ойын ішінде тек дайын сөз тіркестерімен сөйлеседі (еркін чат жоқ). Жаттығулардағы барлық адамдар, нөмірлер және сайттар ойдан шығарылған.',
]:
    p = para('• ' + line, after=3); p.paragraph_format.left_indent = Cm(0.4)
p = para('Оқу бағдарламасымен сәйкестік: ', bold=True, before=4)
run(p, 'Информатиканың 7-сынып бағдарламасында қауіпсіздікке бір бөлім арналған — «Желілер және қауіпсіздік» (1-тоқсан, 3 сағат), оқу мақсаттары 7.1.3.1 және 7.4.2.1. Сондықтан 7- және 8-сабақ ҚТЖ-дағы информатика сағаттарына толық сәйкес келеді, 2-сабақ — ішінара. 6-сабақ 2026–2027 оқу жылынан енгізілген ЖИ мақсатына (7.4.2.1, жаңа редакция) ішінара сай. Қалған сабақтар 5–9-сыныптарға арналған «Жеке қауіпсіздік» курсының мазмұнына (цифрлық ортада қауіпсіз мінез-құлық) сай: оларды сол курста, сынып сағатында немесе факультативте өткізуге болады. Толық кесте — келесі бетте.')

page_break()
heading('ҚТЖ және оқулықпен сәйкестік', 15)
para('Оқулық: ' + K.BOOK + '. Параграф нөмірі мен бетін мектептегі басылымнан қойыңыз (басылым жылына қарай өзгереді).', size=10, color=MUTE, after=4)
rows = [['№', 'Сабақтың тақырыбы', 'Қай сабақта өтеді', 'Оқу мақсаты / бағдарлама тақырыбы', 'Сәйкестік']]
for L in K.LESSONS + [dict(ch=11, theme=K.MASK['theme'])]:
    where, obj, lvl = K.KTJ[L['ch']]
    rows.append([str(L['ch']), L['theme'], where, obj, [('b', lvl)]])
table(rows, [0.9, 7.2, 6.6, 8.0, WIDTH - 22.7], header=True)
para('Дереккөздер (бүкіл Қазақстанға ортақ): ҚР Оқу-ағарту министрлігінің үлгілік оқу бағдарламасы; «Жиынтық бағалауға арналған әдістемелік ұсыныстар. Информатика. 7-сынып» («Желілер және қауіпсіздік»: 7.1.3.1, 7.4.2.1); Ы. Алтынсарин атындағы Ұлттық білім академиясы, 2026–2027 оқу жылына әдістемелік нұсқау хат (12-кесте, «Жеке қауіпсіздік» курсы). Оқулық беттері баспаның ресми онлайн нұсқасынан: 2.1 — 24-бет, 2.2 — 30-бет. 2026–2027 оқу жылынан 7.4.2.1 коды ЖИ мақсатына да берілген, сондықтан мектептің бекітілген ҚТЖ-сындағы редакцияны басшылыққа алыңыз.', size=9.5, color=MUTE, before=4)

page_break()
heading('Сабақтар картасы', 15)
rows = [['№', 'Сабақтың тақырыбы', '3D ойын', 'Сайттағы «Оқу» сабағы', 'Астрапорт аралы']]
for L in K.LESSONS:
    lid, isl = MAP[L['ch']]
    rows.append([str(L['ch']), L['theme'], [('link', f"{L['ch']}-тарау", url('game', f"ch{L['ch']}"))],
                 [SITE_LESSON[lid], ('link', '', url('lesson', lid))], [f"{isl}. {K.ISLANDS[isl]}", ('link', '', url('island', isl))]])
rows.append(['11', K.MASK['theme'], [('link', '«Маскты тап»', url('game', 'mask'))], 'Барлық тақырыптар (бекеттердегі сұрақтар)', [('link', 'Жетістіктер', url('ach'))]])
table(rows, [0.9, 8.6, 4.8, 6.4, 5.8], header=True)

# ---------------------------------------------------------------- one lesson plan
def header_rows(theme, goals_text, goals, n=None):
    where = K.KTJ[n][0] if n else ''
    sect = K.KTJ_SECTION if n in (7, 8) else K.SECTION
    return [
        ['Бөлім:', [sect] + ([('i', 'Қай сабақта: ' + where)] if where else [])],
        ['Оқулық:', K.BOOK],
        ['Педагогтің аты-жөні:', ''],
        ['Күні:', ''],
        ['Сынып: 7 ___', 'Қатысушылар саны: ____        Қатыспағандар саны: ____'],
        ['Сабақтың тақырыбы:', [('b', theme)]],
        ['Оқу бағдарламасына сәйкес оқу мақсаттары:', [('i', goals_text)]],
        ['Сабақтың мақсаттары:', ['Барлық оқушылар:'] + [('li', g) for g in goals[:1]] + ['Көпшілігі:'] + [('li', g) for g in goals[1:2]] + ['Кейбірі:'] + [('li', g) for g in goals[2:]]],
    ]

def plan(L):
    n = L['ch']; c = chapter(n); lid, isl = MAP[n]
    lesson = c['lesson'][TIER]; prac = practice_lines(c['practice'][TIER])
    page_break()
    heading(f"{n}-сабақ. {L['theme']}", 15)
    table(header_rows(L['theme'], K.KTJ[n][1] + ' (сәйкестік: ' + K.KTJ[n][2] + ')', L['goals'], n), [6.0, WIDTH - 6.0], fill_first_col='F3F1FA')
    para('', after=2)
    table([
        ['Бағалау критерийлері', [('li', x) for x in L['criteria']]],
        ['Тілдік мақсаттар', ['**Терминдер: **' + L['terms'], '**Талқылауға арналған сұрақтар:**'] + [('li', x) for x in L['discuss']]],
        ['Құндылықтарды дарыту', [('li', K.VALUES[v]) for v in L['values']]],
        ['Пәнаралық байланыс', L['cross']],
        ['АКТ қолдану дағдылары', 'CyberQuest сайты (Оқу, Астрапорт), 3D ойын «Кибер Квест: Алматы 2040» (браузерде, орнатусыз), құлаққап.'],
        ['Бастапқы білім', L['prior']],
    ], [6.0, WIDTH - 6.0], fill_first_col='F3F1FA')

    heading('Сабақтың барысы', 13, before=8)
    ob = missions(c)
    rows = [['Кезең / уақыт', 'Педагогтің әрекеті', 'Оқушының әрекеті', 'Бағалау', 'Ресурстар']]
    rows.append(['Сабақтың басы\n0–5 мин',
                 ['**Ұйымдастыру. **Сәлемдесу, түгендеу, «Бір сөзбен көңіл-күй» шеңбері.', '**Қызығушылықты ояту. **' + L['hook'], 'Сабақтың тақырыбы мен мақсатын бірге тұжырымдайды.'],
                 'Жағдаятты талдайды, болжам айтады, сабақтың мақсатын өз сөзімен айтады.',
                 'Ауызша кері байланыс, мадақтау',
                 [('link', 'Сайттың басты беті:', url('home'))]])
    rows.append(['Сабақтың ортасы\n5–12 мин\nЖаңа білім',
                 ['Сайттағы «Оқу» сабағын (презентация, инфографика, видео) көрсетіп, негізгі ұғымдарды түсіндіреді. Ойындағы PIXEL сабағының тірек тезистері:'] + [('li', f"{s['title'].rstrip(':')} — {s['text']}" + (' ' + '; '.join(b.rstrip('.') for b in s['bullets']) + '.' if s.get('bullets') else '')) for s in lesson],
                 'Тірек сызба толтырады: «Қауіп белгісі → Не істеймін?». Терминдерді дәптерге жазады.',
                 '«Бас бармақ» әдісі: түсіндім / сұрағым бар',
                 [SITE_LESSON[lid], ('link', '', url('lesson', lid))]])
    rows.append(['12–30 мин\nОйын-зерттеу\n(жұппен)',
                 ['Оқушыларды жұпқа бөледі (бірі — «детектив», бірі — «тексеруші», 9 минуттан кейін ауысады). 3D ойынның тарауын сілтеме арқылы ашқызады. Сынып бойынша жүріп, сұрақ қояды: «Бұл дәлел неге маңызды?»', '**Тараудың миссиялары: **' + ' → '.join(ob)],
                 'Тарауды өтеді: сабақты оқиды, дәлел жинайды, күдікті хабарды талдайды, дұрыс шешім таңдайды. Тексеруші табылған дәлелді жұмыс парағына жазады.',
                 'Ойындағы жұлдыздар (1–3) және дәлелдер саны; мұғалімнің бақылау парағы',
                 [('link', f"3D ойын, {n}-тарау «{c['title']}»:", url('game', f'ch{n}')), 'Құлаққап, ойын ішіндегі PIXEL кеңестері']])
    rows.append(['30–37 мин\nБекіту',
                 ['Ойынның жаттығу сұрақтарын фронталды талқылайды:'] + [('li', x) for x in prac[:4]] + [f'Астрапорттың «{K.ISLANDS[isl]}» аралындағы тапсырманы орындатады.'],
                 'Сұрақтарға жауап береді, жауабын дәлелдейді; аралдағы тапсырманы орындап, кілт алады.',
                 'Өзара бағалау (жұп), Астрапорт XP',
                 [f'{isl}-арал «{K.ISLANDS[isl]}»:', ('link', '', url('island', isl))]])
    rows.append(['37–40 мин\nТалқылау',
                 ['Сұрақтар:'] + [('li', x) for x in L['discuss']],
                 'Пікір айтады, сыныптасының ойын толықтырады.',
                 'Ауызша бағалау',
                 'Тақта'])
    rows.append(['Сабақтың соңы\n40–45 мин',
                 ['**Рефлексия «Бағдаршам». **Жасыл — бәрін түсіндім, сары — сұрағым бар, қызыл — көмек керек.', '**Шығу билеті: **«Бүгін үйренген бір қауіп белгісі және оған не істеймін».', '**Үй жұмысы: **' + L['homework']],
                 'Стикерді бағдаршамға іледі, шығу билетін толтырады.',
                 'Шығу билеті',
                 [('link', 'Жетістіктер (XP):', url('ach'))]])
    table(rows, [2.9, 9.0, 5.6, 3.6, WIDTH - 21.1], header=True)
    tail()

def tail(extra_safety=''):
    heading('Саралау, бағалау, денсаулық және қауіпсіздік', 13, before=8)
    table([['Саралау — оқушыларға қалай көбірек қолдау көрсетуді жоспарлайсыз? Қабілеті жоғары оқушыларға қандай міндет қоюды жоспарлайсыз?',
            'Бағалау — оқушылардың материалды меңгеру деңгейін қалай тексеруді жоспарлайсыз?',
            'Денсаулық және қауіпсіздік техникасының сақталуы'],
           [[('li', 'Қолдауды қажет ететін оқушы: ойынның 1-деңгейі («Кіші детектив») — қысқа мәтін, үлкен кеңес, дауыстық түсіндірме; жұпта «тексеруші» рөлінен бастайды.'),
             ('li', 'Қабілетті оқушы: 3-деңгей («Кибер-операция») мәтіндері, тарауды кеңессіз өту, сыныпқа «қауіп белгілері» кестесін түсіндіру.'),
             ('li', 'Жұптар деңгейі әртүрлі оқушылардан құрылады.')],
            [('li', 'Ойындағы жұлдыздар мен дәлелдер (автоматты).'), ('li', 'Астрапорт тапсырмалары және XP (мұғалім кабинетінде).'), ('li', 'Бағалау критерийлері бойынша ауызша кері байланыс, шығу билеті.')],
            [('li', 'Экран алдында үздіксіз 20 минуттан аспау, 30-минутта көзге жаттығу (1 мин).'), ('li', 'Құлаққаптың дыбысы орташа деңгейде.'), ('li', 'Жаттығуларда нақты жеке деректер (телефон, мекенжай, құпиясөз) енгізілмейді.')] + ([('li', extra_safety)] if extra_safety else [])]],
          [WIDTH / 3] * 3, header=True)
    heading('Сабақ бойынша рефлексия', 12, before=6)
    table([['Сабақ мақсаттары / оқу мақсаттары қолжетімді болды ма? Бүгін оқушылар не білді? Сабақ жоспарға сай өтті ме, уақыт сақталды ма? Жоспардан ауытқу болды ма, неге?', ''],
           ['Жалпы баға. Сабақтың жақсы өткен екі аспектісі? Сабақты жақсартуға не ықпал ете алады? Келесі сабақта нені ескеремін?', '']],
          [12.0, WIDTH - 12.0])

for L in K.LESSONS: plan(L)

# ---------------------------------------------------------------- lesson 11 — «Маскты тап»
M = K.MASK
page_break()
heading('11-сабақ. ' + M['theme'], 15)
table(header_rows(M['theme'], K.KTJ[11][1], M['goals'], 11), [6.0, WIDTH - 6.0], fill_first_col='F3F1FA')
para('', after=2)
table([
    ['Бағалау критерийлері', [('li', x) for x in M['criteria']]],
    ['Тілдік мақсаттар', ['**Терминдер: **' + M['terms'], '**Кеңестегі дайын сөз тіркестері (ойында):** «{name} бекетте болды», «Менің дәлелім бар», «Дәлелсіз айыптамайық» т.б.']],
    ['Құндылықтарды дарыту', [('li', K.VALUES[v]) for v in M['values']]],
    ['Пәнаралық байланыс', M['cross']],
    ['АКТ қолдану дағдылары', 'Ортақ сынып сервері: бір картада 4–10 оқушы бір уақытта ойнайды. Әр оқушыға жеке компьютер және өз аккаунты керек.'],
    ['Бастапқы білім', M['prior']],
], [6.0, WIDTH - 6.0], fill_first_col='F3F1FA')

heading('Ойын ережесі (мұғалімге қысқаша)', 12, before=6)
table([['Рөлдер', 'Ойын басталғанда сервер жасырын рөл береді: 1 МАСК (9 және одан көп ойыншы болса — 2), қалғандары — қала қорғаушылары (детективтер). Әр ойыншының өз кейіпкері (KAI, AIKO, REN, YUNA) және өз «құрылғысы» (түсі мен IP-мекенжайының соңы) бар.'],
       ['Қорғаушылар', 'Қаладағы 8 бекетте кибер-тапсырма орындайды (SMS, хат, құпиясөз, аккаунт, сайт, жаңалық, дипфейк, цифрлық із) — әр дұрыс жауап «Қорғаныс» жолағын толтырады. Жолақ толса — қала жеңеді.'],
       ['МАСК', 'Саботаж жасайды: мұнараны бұзады, фишинг хабармен ойыншыны «қатырады», жарықты өшіреді. Әр саботаж шынайы із қалдырады: құрылғы түсі не IP соңы және сол сәтте 30 метр ішінде болғандар тізімі.'],
       ['Кеңес', 'Кез келген ойыншы алаңдағы қоңырауды соғып Кеңес шақырады (60 с талқылау, 30 с дауыс). Дауыс бергенде міндетті түрде дәлел тіркеледі. Дұрыс табылса — МАСК ұсталады; кінәсіз адам айыпталса — ойын «Дәлелсіз айыптау — кибербуллинг» сабағын көрсетеді.'],
       ['Жеңіс', 'Қала: барлық МАСК ұсталды немесе қорғаныс жолағы толды. МАСК: қорғаныс нөлге түсті немесе уақыт бітті. Соңында — 3 MVP, әр ойыншының XP-і, мұғалімге раунд қорытындысы хабарламамен келеді.']],
      [4.0, WIDTH - 4.0], fill_first_col='F3F1FA')

heading('Сабақтың барысы', 13, before=8)
rows = [['Кезең / уақыт', 'Педагогтің әрекеті', 'Оқушының әрекеті', 'Бағалау', 'Ресурстар']]
rows.append(['Сабақтың басы\n0–5 мин',
             ['**Ұйымдастыру. **Сәлемдесу, түгендеу.', '**Кейс: **«Сынып чатына біреу басқаның атынан жаман хабар жазды. Кім жазғанын қалай анықтаймыз? “Ол сондай бала ғой” деген дәлел бола ма?»', 'Болжам мен дәлелдің айырмасын тақтада Т-кестеге жазады.'],
             'Пікір айтады: қандай із дәлел бола алады (уақыт, құрылғы, кім қасында болды).',
             'Ауызша кері байланыс', 'Тақта, Т-кесте «Болжам | Дәлел»'])
rows.append(['5–10 мин\nДайындық',
             ['Барлық оқушыға сілтемені ашқызады. Лоббиде әр оқушы кейіпкерін таңдап, «Дайынмын» басады. Ережені экраннан (лоббидегі «Ереже») бірге оқиды.', 'Рөл құпия екенін ескертеді: «Рөліңді ешкімге айтпа, экраныңды көрсетпе».', 'Барлығы дайын болғанда «Бастау» басады.'],
             'Кейіпкер таңдайды, ережені оқиды, сұрақ қояды.',
             '—', [('link', '«Маскты тап»:', url('game', 'mask'))]])
rows.append(['10–21 мин\n1-раунд',
             ['Раунд әдетте 3–6 минутқа созылады (ең көбі 10 мин + Кеңестер). Ойынды бақылайды, кедергі болса көмектеседі. Кеңес кезінде талқылау мәдениетін қадағалайды: «Дәлеліңді көрсет», «Сыпайы сөйле».'],
             'Бекеттерде тапсырма орындайды, іздерді жинап дәптерге (N) түсіреді, Кеңесте дәлел көрсетіп дауыс береді. МАСК саботаж жасап, байқалмауға тырысады.',
             'Ойын ішіндегі қорғаныс жолағы, дұрыс жауаптар, жиналған іздер',
             'Ойынның «Дәптер» (N), Кеңес терезесі'])
rows.append(['21–30 мин\n2-раунд\n(уақыт қалса — 3-раунд)',
             ['«Жаңа раунд» басады — рөлдер қайта бөлінеді. 1-раундтан кейінгі қысқа кеңес: «Қай із ең сенімді болды?»'],
             'Тәжірибесін қолданып, іздерді салыстырады: құрылғы түсі + IP + «жақын болғандар» тізімінің қиылысы.',
             'Өзара бағалау: «ең жақсы дәлел» дауысы',
             [('link', '«Маскты тап»:', url('game', 'mask'))]])
rows.append(['30–38 мин\nТалдау',
             ['Мұғалім кабинетіндегі «Маскты тап · раунд қорытындысы» хабарламасын экранға шығарады: кім жеңді, MVP, жиналған іздер.', 'Сұрақтар: «Қай дәлел шешуші болды?», «Біреу кінәсіз айыпталды ма — ол не сезінді?», «Өмірде дәлелсіз айыптау қандай зиян келтіреді?»'],
             'Раундты талдайды, Т-кестені толықтырады, «Дәлелсіз айыптау — кибербуллинг» қорытындысын тұжырымдайды.',
             'Критерийлер бойынша ауызша бағалау',
             [('link', 'Мұғалім кабинеті:', url('cabinet'))]])
rows.append(['Сабақтың соңы\n38–45 мин',
             ['**Рефлексия «Үш сөйлем». **«Мен ... дәлелге сендім», «Мен ... түсіндім», «Келесі жолы ... жасаймын».', '**Үй жұмысы: **«Цифрлық тергеуші» жадынамасы: интернетте біреуді айыптамас бұрын тексерілетін 5 сұрақ.'],
             'Үш сөйлемді жазып, тапсырады.',
             'Шығу билеті', [('link', 'Жетістіктер (XP):', url('ach'))]])
table(rows, [2.9, 9.0, 5.6, 3.6, WIDTH - 21.1], header=True)
tail('Ойын ішінде еркін чат жоқ — тек дайын сөз тіркестері; оқушылар бір-бірін аты-жөнінің қысқартылған түрімен көреді.')

# ---------------------------------------------------------------- appendix: links
page_break()
heading('Қосымша. Барлық сілтемелер', 15)
rows = [['Не ашады', 'Сілтеме']]
rows += [[f"3D ойын, {n}-тарау «{chapter(n)['title']}»", [('link', '', url('game', f'ch{n}'))]] for n in range(1, 11)]
rows += [['«Маскты тап» (сыныптық режим)', [('link', '', url('game', 'mask'))]], ['Қаланы еркін аралау + жарыс (сынып бірге)', [('link', '', url('game', 'city'))]]]
rows += [[f"«Оқу»: {v}", [('link', '', url('lesson', k))]] for k, v in SITE_LESSON.items()]
rows += [[f"Астрапорт: {i}-арал «{v}»", [('link', '', url('island', i))]] for i, v in K.ISLANDS.items()]
rows += [['Жетістіктер', [('link', '', url('ach'))]], ['Мұғалім кабинеті', [('link', '', url('cabinet'))]]]
table(rows, [10.0, WIDTH - 10.0], header=True)
para('Ескерту: сайт интернетке жарияланғанда сілтемелердің басы (' + BASE + ') сайттың доменіне ауысады; құжатты қайта жинау: py -3.10 tools/kmzh/build_kmzh.py --base https://<домен>', size=9.5, color=MUTE, before=6)

# footer: page numbers
for s in d.sections:
    p = s.footer.paragraphs[0]; p.alignment = AL.RIGHT
    run(p, 'CyberQuest · ҚМЖ · 7-сынып · бет ', size=8.5, color=MUTE)
    r = p.add_run(); r.font.size = Pt(8.5)
    for tag, txt in (('begin', None), (None, 'PAGE'), ('end', None)):
        if tag: e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), tag)
        else: e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = txt
        r._r.append(e)

out = os.path.join(OUT, 'CyberQuest-ҚМЖ-7-сынып.docx'); d.save(out); print('saved', out.encode('ascii','replace').decode())

# v55 · the login catalogue of the base accounts (from private/accounts.json, written by tools/seed-accounts.mjs):
# private/accounts-catalogue.xlsx (a real Excel file, written by hand — no extra packages) and .md.
# usage: python tools/seed-catalogue.py private/accounts.json [site-url]
import json, sys, zipfile, datetime, os
from xml.sax.saxutils import escape

store = json.load(open(sys.argv[1], encoding='utf-8'))
site = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8787'
A = store['accounts']; cls = store.get('class', {})
ROLE = {'admin': 'Әкімші', 'teacher': 'Мұғалім', 'student': 'Оқушы', 'parent': 'Ата-ана'}
order = ['admin', 'teacher'] + [f's{i}' for i in range(1, 11)] + [f'p{i}' for i in range(1, 11)]
rows = []
for n, k in enumerate(order, 1):
    a = A[k]
    if a['role'] == 'parent': link = 'Баласы: ' + A[a['child']]['name']
    elif a['role'] == 'student': link = 'Ата-анасы: ' + next((A[p]['name'] for p in A if A[p].get('child') == k), '')
    elif a['role'] == 'teacher': link = f"{cls.get('title', '7А')} сыныбы (10 оқушы)"
    else: link = 'Барлық қолданушылар, журнал, шағымдар'
    rows.append([n, ROLE[a['role']], a['name'], a['email'], a['password'], cls.get('title', '7А') if a['role'] in ('student', 'teacher') else '', link, a['age'], a.get('note', '')])
HEAD = ['№', 'Рөлі', 'Аты-жөні', 'Логин (email)', 'Құпиясөз', 'Сынып', 'Байланыс', 'Жасы', 'Ескерту']
stamp = datetime.date.today().strftime('%d.%m.%Y')
title = f'CyberQuest · базалық аккаунттар · {stamp}'
info = [f'Сайт: {site}/play.html?screen=auth  ·  Сынып коды: {cls.get("code", "")}  ·  Кірген соң: Профиль → Кабинет',
        'Логиндер .test доменінде — бұл тек кіру аты, оған хат бармайды. Email-кодтар қосылғанда әр адамның нақты поштасы кабинетте ауыстырылады.',
        'Құпиясөздер құпия: файлды тек иесі сақтайды, балаларға жеке-жеке беріледі. Ауыстыру: Профиль → Құпиясөзді өзгерту.']

# ---------- .xlsx ----------
def col(i): return chr(65 + i)
def cell(ref, v, s=0):
    if isinstance(v, (int, float)): return f'<c r="{ref}" s="{s}"><v>{v}</v></c>'
    return f'<c r="{ref}" s="{s}" t="inlineStr"><is><t xml:space="preserve">{escape(str(v))}</t></is></c>'
xml_rows = [f'<row r="1" ht="30" customHeight="1">{cell("A1", title, 1)}</row>']
for i, t in enumerate(info): xml_rows.append(f'<row r="{2 + i}">{cell(f"A{2 + i}", t, 2)}</row>')
h = 2 + len(info) + 1
xml_rows.append(f'<row r="{h}" ht="22" customHeight="1">' + ''.join(cell(f'{col(j)}{h}', v, 3) for j, v in enumerate(HEAD)) + '</row>')
FILL = {'Әкімші': 4, 'Мұғалім': 5, 'Оқушы': 6, 'Ата-ана': 7}
for i, r in enumerate(rows):
    n = h + 1 + i; s = FILL[r[1]]
    xml_rows.append(f'<row r="{n}" ht="20" customHeight="1">' + ''.join(cell(f'{col(j)}{n}', v, 8 if j == 4 else s) for j, v in enumerate(r)) + '</row>')
widths = [5, 11, 34, 38, 22, 8, 40, 7, 42]
sheet = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
         f'<sheetViews><sheetView workbookViewId="0"><pane ySplit="{h}" topLeftCell="A{h + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
         '<cols>' + ''.join(f'<col min="{i + 1}" max="{i + 1}" width="{w}" customWidth="1"/>' for i, w in enumerate(widths)) + '</cols>'
         '<sheetData>' + ''.join(xml_rows) + '</sheetData>'
         f'<mergeCells count="{1 + len(info)}"><mergeCell ref="A1:I1"/>' + ''.join(f'<mergeCell ref="A{2 + i}:I{2 + i}"/>' for i in range(len(info))) + '</mergeCells>'
         f'<autoFilter ref="A{h}:I{h + len(rows)}"/>'
         '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>')
def fill(rgb): return f'<fill><patternFill patternType="solid"><fgColor rgb="FF{rgb}"/><bgColor indexed="64"/></patternFill></fill>'
styles = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
          '<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF4C1D95"/><name val="Calibri"/></font>'
          '<font><i/><sz val="10"/><color rgb="FF555555"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
          '<font><b/><sz val="11"/><name val="Consolas"/></font></fonts>'
          '<fills count="8"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
          + fill('6D28D9') + fill('FDE68A') + fill('DDD6FE') + fill('DBEAFE') + fill('DCFCE7') + fill('FCE7F3') + '</fills>'
          '<borders count="2"><border/><border><left style="thin"><color rgb="FFCCCCCC"/></left><right style="thin"><color rgb="FFCCCCCC"/></right><top style="thin"><color rgb="FFCCCCCC"/></top><bottom style="thin"><color rgb="FFCCCCCC"/></bottom></border></borders>'
          '<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="9">'
          '<xf/>'
          '<xf fontId="1" applyFont="1"><alignment vertical="center"/></xf>'
          '<xf fontId="2" applyFont="1"/>'
          '<xf fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" horizontal="center"/></xf>'
          '<xf fillId="3" borderId="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>'
          '<xf fillId="4" borderId="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>'
          '<xf fillId="5" borderId="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>'
          '<xf fillId="6" borderId="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>'
          '<xf fontId="4" borderId="1" applyFont="1" applyBorder="1"><alignment vertical="center"/></xf>'
          '</cellXfs></styleSheet>')
out = os.path.join(os.path.dirname(sys.argv[1]), 'accounts-catalogue.xlsx')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>')
    z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    z.writestr('xl/workbook.xml', f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Аккаунттар" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Аккаунттар\'!$A${h}:$I${h + len(rows)}</definedName></definedNames></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
    z.writestr('xl/styles.xml', styles); z.writestr('xl/worksheets/sheet1.xml', sheet)

# ---------- .md ----------
md = [f'# {title}', '', *[f'- {t}' for t in info], '', '| ' + ' | '.join(HEAD) + ' |', '|' + '---|' * len(HEAD)]
md += ['| ' + ' | '.join(str(v).replace('|', '/') if j != 4 else f'`{v}`' for j, v in enumerate(r)) + ' |' for r in rows]
open(os.path.join(os.path.dirname(sys.argv[1]), 'accounts-catalogue.md'), 'w', encoding='utf-8').write('\n'.join(md) + '\n')
print('✓ catalogue:', out)

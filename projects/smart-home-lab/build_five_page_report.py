import ast
import json
import textwrap
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ASSETS = Path('D:/CoppeliaSim_results/Smart_Home_Lab')
OUTPUT = Path.home() / 'Downloads' / 'Smart_Home_Lab_5_тәжірибе.docx'
CODE = (ASSETS / 'Smart_Home_Python.py').read_text(encoding='utf-8')
MEASURED = json.loads((ASSETS / 'verification.json').read_text(encoding='utf-8'))
assert MEASURED['passed']

PAGES = [
    {
        'title': 'Ақылды жарықтандыру',
        'intro': 'Келуші есіктен өткенде шам автоматты түрде жанады. Қозғалыс тоқтағаннан кейін бөлме 5 секунд жарық болып тұрады.',
        'chain': 'PIR сенсоры → GPIO кірісі → Raspberry Pi → GPIO шығысы → реле → шам',
        'images': [('sim_01_lamp.png', 'Келуші қозғалыс аймағында тұр, шам мен реле индикаторы жанып тұр.')],
        'components': 'PIR қозғалыс сенсоры, Raspberry Pi, 3,3 В логикасымен үйлесімді реле модулі, төмен кернеулі LED шам, қорек және жалғау сымдары. Сахнада есік, келуші, PIR макеті, реле тақшасы және жарық көзі орналасқан.',
        'steps': [
            'Келуші есіктен өткенде `PIR_motion_proxy` сәулесі оның денесін байқайды. `environment()` функциясы орын ауысуын тексеріп, қозғалыс белгісін шығарады.',
            'Қозғалыс анықталса, Python соңғы қозғалыс уақытын жаңартады. Өткен уақыт 5 секундтан аз болса, шам қосулы тұрады. Қайта қозғалғанда уақыт санағы жаңадан басталады.',
            '`render()` жарық көзін қосып, шамның жарығын және реле индикаторын өзгертеді. Таймер біткенде екеуі де сөнеді.',
        ],
        'location': 'Smart_Home_Lab → 01_PIR тармағында келуші мен шам бар. Smart_Home_Python скриптіндегі HomeLogic.update() таймерді, SmartHouse.environment() қозғалысты өңдейді.',
        'run': 'Play → 01 Шам батырмасын басыңыз. Қайталау үшін Келуші кірсін батырмасын қолданыңыз. Панель PIR күйін және шамның сөнуіне қалған уақытты көрсетеді.',
        'result': 'Соңғы қозғалыстан кейін шам 5,05 секундта сөнді. Бағдарламадағы шек 5,0 секунд, өлшем симуляция қадамдарымен алынды.',
    },
    {
        'title': 'Температураны автоматты реттеу',
        'intro': 'Бөлме қызғанда желдеткіш қосылады. Қосу мен өшіру шектерінің арасы температура аздап ауытқығанда реленің қайта-қайта ауысуын тежейді.',
        'chain': 'DHT22 → Raspberry Pi → GPIO шығысы → реле → желдеткіш',
        'images': [('sim_02_fan.png', 'DHT22 макеті, айналатын желдеткіш және көк реле индикаторы.')],
        'components': 'DHT22 температура мен ауа ылғалдылығы сенсоры, Raspberry Pi, үйлесімді реле, төмен кернеулі желдеткіш және қорек. Осы алгоритм DHT22-нің температура көрсеткішін қолданады. Сахнада сенсор тақшасы үстелде, реле еденде, желдеткіш бөлек тұғырда тұр.',
        'steps': [
            'Температура мәнін тәжірибе сценарийі немесе °C жүгірткісі береді. Оқу нәтижесі `readings.temperature` айнымалысына түседі.',
            '28°C-тан жоғары мән желдеткішті қосады. 25°C және одан төмен мән өшіреді. 25°C-тан жоғары және 28°C-қа дейінгі аралықта алдыңғы күй сақталады. Бұл екі шекті басқару гистерезис деп аталады.',
            '`render()` қосулы күйде `Fan_motor` айналмалы буынының бұрышын өзгертеді. Күй өшкенде бұрыш жаңартылмайды, қалақшалар тоқтайды.',
        ],
        'location': 'Smart_Home_Lab → 02_DHT22 → Fan_motor. Smart_Home_Python скриптінде HomeLogic.update() шектерді тексереді, SmartHouse.render() буынды басқарады.',
        'run': 'Play → 02 Климат батырмасын басыңыз. Панельдегі температура мен желдеткіш күйін бірге бақылаңыз. Қолмен көрсету үшін °C мәнін 31, 27, 25 ретімен өзгертіңіз.',
        'result': '31°C-та желдеткіш айналды. 27°C-та қосулы қалды. 25°C-та тоқтады.',
    },
    {
        'title': 'Өсімдікті автоматты суару',
        'intro': 'Топырақ құрғағанда сорғы су береді. Ылғал қажетті деңгейге жеткенде сол өлшем сорғыны тоқтатады.',
        'chain': 'Топырақ сенсоры → ADC → Raspberry Pi → реле → су сорғысы',
        'images': [('sim_03_pump.png', 'Өсімдікке су тамшылары түсіп, сорғы релесінің жасыл индикаторы жанып тұр.')],
        'components': 'Топырақ ылғалдылығы сенсоры, аналогтік сенсорға арналған ADC түрлендіргіші, Raspberry Pi, реле, шағын DC сорғы, су ыдысы, түтік және қорек. 3D аймақта құмыралар, зонд, су ыдысы, ADC тақшасы және сорғы бар.',
        'steps': [
            'Сценарий топырақ ылғалын 28%-ға түсіреді. 35%-дан төмен мәнде `HomeLogic.update()` сорғыны қосады.',
            'Сорғы қосулы кезде модель ылғалды секундына 8 пайыздық тармаққа арттырады. `render()` сорғы буынын айналдырып, тамшыларды өсімдікке қарай жылжытады.',
            'Көрсеткіш 60%-ға жеткенде сорғы өшеді. Ылғал 35%-дан бастап 60%-ға жеткенше алдыңғы күй сақталады, сондықтан суару қосылғаннан кейін жоғарғы шекке дейін жалғасады.',
        ],
        'location': 'Smart_Home_Lab → 03_SOIL → Pump_motor. Smart_Home_Python ішіндегі SmartHouse.environment() ылғалдың өсуін, SmartHouse.render() тамшылар мен моторды басқарады.',
        'run': 'Play → 03 Суару батырмасын басыңыз. Панельде ылғалдың өсуі мен сорғы күйін бақылаңыз. Ылғал % жүгірткісін 35-тен төмен түсіріп, суаруды қайта бастауға болады.',
        'result': 'Сорғының айналғаны тексерілді. Өшкеннен кейінгі алғашқы өлшем 60,4% болды.',
    },
    {
        'title': 'Газды анықтау және дабыл беру',
        'intro': 'Газ сенсорының көрсеткіші көтерілгенде дыбыс пен қызыл маяк қосылады. Жүйе әр газ оқиғасына бір ескерту тіркейді.',
        'chain': 'Газ сенсоры → ADC → Raspberry Pi → сирена және хабарлама',
        'images': [('sim_04_alarm.png', 'Дабыл қосылып, қызыл маяк пен телефон экранында газ ескертуі көрінеді.')],
        'components': 'MQ санатындағы газ сенсоры, аналогтік шығысқа арналған ADC, Raspberry Pi, зуммер немесе сирена және индикатор. Сахнада асүй плитасы, газды бейнелейтін бөлшектер, MQ тақшасы, маяк және телефон макеті бар.',
        'steps': [
            'Бағдарлама 0–100 аралығындағы модельдік газ индексін оқиды. Индекс 55-ке жетсе және дабыл өшірулі болса, дабыл қосылып, хабарлама саны біреуге артады.',
            'Газ жоғары болып тұрғанда дабыл қосулы қалады. `not self.alarm` шарты бір оқиғада хабарламаның қайталануына жол бермейді. Индекс 30 немесе одан төмен болса, дабыл сөнеді.',
            '`AlarmAudio` дыбысты Windows-та `winsound` арқылы ойнатады. `render()` маякты жыпылықтатып, ескертуді телефон макеті мен жергілікті журналда көрсетеді.',
        ],
        'location': 'Smart_Home_Lab → 04_GAS → Gas_sensor, Siren_beacon және Phone_screen. Логика Smart_Home_Python ішіндегі HomeLogic.update() пен AlarmAudio.set_active() бөлімдерінде.',
        'run': 'Play → 04 Газ батырмасын басыңыз. Қолмен тексеру үшін газ индексін 72-ге көтеріп, кейін 19-ға түсіріңіз. Панельден дабыл күйі мен хабарлама санын қараңыз.',
        'result': '72/100-де дыбыс іске қосылып, бір жергілікті ескерту тіркелді. 19/100-де дабыл сөнді. Телефон экраны хабарлама арнасын макетте көрсетеді.',
    },
    {
        'title': 'Ақылды перде',
        'intro': 'Таңертең жарық көбейгенде мотор пердені ашады. Кешке жарық азайғанда мотор бағытын өзгертіп, пердені жабады.',
        'chain': 'Жарық сенсоры → Raspberry Pi → H-көпір драйвері → мотор → перде',
        'images': [('sim_05_curtain_open.png', '720 лк кезінде ашық перде'), ('sim_05_curtain_closed.png', '135 лк кезінде жабық перде')],
        'components': 'Цифрлық жарық сенсоры, Raspberry Pi, екі бағытты мотор драйвері, DC мотор, бағыттауыш және шеткі ажыратқыштар. Сахнада терезе, жарық сенсорының тақшасы, рельс және екі жылжымалы перде бар. Қозғалыс шегі симуляцияда буын орны арқылы беріледі.',
        'steps': [
            'Сценарий немесе Жарық лк жүгірткісі люкс мәнін береді. 550 лк және одан жоғарыда ашу, 220 лк және одан төменде жабу күйі таңдалады.',
            'Екі шектің арасында бағдарлама алдыңғы күйді сақтайды. Сондықтан 400 лк мәні ашық пердені жаппайды және жабық пердені ашпайды.',
            '`render()` мақсатты орынды ашуға 0,78 м, жабуға 0 м деп қояды. `approach()` орын мәнін біртіндеп өзгертеді. `sim.setJointPosition()` екі пердені қарама-қарсы бағытта жылжытады.',
        ],
        'location': 'Smart_Home_Lab → 05_LUX → Curtain_slide_0 және Curtain_slide_1. Шектер HomeLogic.update() ішінде, жылжу SmartHouse.render() және approach() ішінде берілген.',
        'run': 'Play → 05 Перде батырмасын басыңыз. Қолмен көрсету үшін 720 → 400 → 135 лк ретімен өзгертіп, әр мәнде перденің қозғалысын немесе сақталған қалпын бақылаңыз.',
        'result': '720 лк-де әр жақ 0,78 м жылжыды, 400 лк-де ашық күй сақталды, 135 лк-де перде толық жабылды.',
    },
]


tree = ast.parse(CODE)
logic_class = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == 'HomeLogic')
update = next(node for node in logic_class.body if isinstance(node, ast.FunctionDef) and node.name == 'update')
excerpts = [[*update.body[:2]], *[[node] for node in update.body[2:]]]
assert len(excerpts) == len(PAGES)
code_lines = CODE.splitlines()


def font(style, name, size, color='000000', bold=False):
    style.font.name = name
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor.from_string(color)
    style.font.bold = bold
    style.font.italic = False
    fonts = style.element.get_or_add_rPr().rFonts
    for attr in ('ascii', 'hAnsi', 'eastAsia', 'cs'):
        fonts.set(qn(f'w:{attr}'), name)
    for attr in ('asciiTheme', 'hAnsiTheme', 'eastAsiaTheme', 'cstheme'):
        fonts.attrib.pop(qn(f'w:{attr}'), None)


def paragraph_style(name, size, before=0, after=0, leading=1.08, *, bold=False, color='000000', face='Calibri'):
    try:
        style = doc.styles[name]
    except KeyError:
        style = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
    font(style, face, size, color, bold)
    pf = style.paragraph_format
    pf.space_before, pf.space_after = Pt(before), Pt(after)
    pf.line_spacing = leading
    pf.widow_control = True
    return style


def add_runs(paragraph, content):
    for index, part in enumerate(content.split('`')):
        run = paragraph.add_run(part)
        if index % 2:
            run.font.name = 'Consolas'
            run.font.size = Pt(10)
    return paragraph


def para(content, style='Normal', bold_start=None):
    p = doc.add_paragraph(style=style)
    if bold_start:
        p.add_run(bold_start + ' ').bold = True
    return add_runs(p, content)


def figure(paragraph, image, alt, width, close_up=False):
    height = Cm(6.35) if close_up else None
    frame = paragraph.add_run().add_picture(str(ASSETS / 'images' / image), width=Cm(width), height=height)
    if close_up:
        crop = OxmlElement('a:srcRect')
        crop.set('l', '16000')
        crop.set('r', '8170')
        frame._inline.graphic.graphicData.pic.blipFill.insert(1, crop)
    frame._inline.docPr.set('descr', alt)


def add_field(paragraph, instruction, fallback):
    field = OxmlElement('w:fldSimple')
    field.set(qn('w:instr'), instruction)
    run = OxmlElement('w:r')
    t = OxmlElement('w:t')
    t.text = fallback
    run.append(t)
    field.append(run)
    paragraph._p.append(field)


def curtain_test_table():
    table = doc.add_table(rows=1, cols=3)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for column, width in zip(table.columns, (3.0, 6.1, 8.3)):
        column.width = Cm(width)
    rows = [('Жарық', 'Бағдарлама шешімі', 'Сахнадағы нәтиже'),
            ('720 лк', 'Ашу күйін таңдайды', 'Перделер екі жаққа 0,78 м жылжиды'),
            ('400 лк', 'Алдыңғы күйін сақтайды', 'Ашық перделер орнында қалады'),
            ('135 лк', 'Жабу күйін таңдайды', 'Екі перде ортаға қайтады')]
    props = table._tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        border = OxmlElement(f'w:{edge}')
        border.set(qn('w:val'), 'single')
        border.set(qn('w:sz'), '5')
        border.set(qn('w:color'), 'D9D9D9')
        borders.append(border)
    props.append(borders)
    for n, values in enumerate(rows):
        row = table.rows[0] if n == 0 else table.add_row()
        if n == 0:
            row._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
        for i, (cell, value) in enumerate(zip(row.cells, values)):
            cell.width = Cm((3.0, 6.1, 8.3)[i])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell.paragraphs[0].style = 'Table entry'
            cell.paragraphs[0].add_run(value).bold = n == 0
            if n == 0:
                fill = OxmlElement('w:shd')
                fill.set(qn('w:fill'), 'E9F1F7')
                cell._tc.get_or_add_tcPr().append(fill)


doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.top_margin, sec.bottom_margin = Cm(1.35), Cm(1.28)
sec.left_margin = sec.right_margin = Cm(1.8)
sec.footer_distance = Cm(.68)
doc.core_properties.title = 'CoppeliaSim ақылды үй зертханасы'
doc.core_properties.subject = 'Raspberry Pi мен GPIO бойынша бес практикалық тәжірибе'
doc.core_properties.author = ''

paragraph_style('Normal', 10.8, after=3.8, leading=1.08)
paragraph_style('Title', 22.5, after=3.0, leading=1.0, bold=True)
paragraph_style('Heading 1', 19, after=4.5, leading=1.04, bold=True)
paragraph_style('Heading 2', 11.1, before=5.2, after=2.2, leading=1.02, bold=True)
paragraph_style('Lab intro', 10.6, after=4.5, leading=1.07)
paragraph_style('Lab chain', 10.6, after=5.5, leading=1.02, bold=True, color='205651')
paragraph_style('Lab figure', 1, after=2, leading=1.0)
paragraph_style('Lab caption', 9.0, after=3.5, leading=1.02, color='3D4851')
paragraph_style('Lab code', 9.5, after=4, leading=1.02, face='Consolas')
paragraph_style('Lab details', 10.3, after=3, leading=1.06)
paragraph_style('Table entry', 10, before=3, after=3, leading=1.07)
paragraph_style('Footer', 8.8, color='3D4851')
title_props = doc.styles['Title'].element.get_or_add_pPr()
title_border = title_props.find(qn('w:pBdr'))
if title_border is not None:
    title_props.remove(title_border)
doc.styles['Footer'].paragraph_format.tab_stops.clear_all()
for style_name in ('Title', 'Heading 1', 'Heading 2', 'Lab figure'):
    doc.styles[style_name].paragraph_format.keep_with_next = True
doc.styles['Lab code'].paragraph_format.left_indent = Cm(.35)
doc.styles['Lab code'].paragraph_format.keep_together = True

footer = sec.footer.paragraphs[0]
footer.style = 'Footer'
footer.paragraph_format.tab_stops.add_tab_stop(Cm(17.4), WD_TAB_ALIGNMENT.RIGHT)
footer.add_run('CoppeliaSim ақылды үй зертханасы\t')
add_field(footer, 'PAGE', '1')
footer.add_run(' / 5')

for index, data in enumerate(PAGES, 1):
    if index == 1:
        doc.add_paragraph('CoppeliaSim ақылды үй зертханасы', style='Title')
    heading = doc.add_paragraph(f'{index} {data["title"]}', style='Heading 1')
    if index > 1:
        heading.paragraph_format.page_break_before = True
    para(data['intro'], 'Lab intro')
    if index == 1:
        para('Бес тәжірибеде Raspberry Pi мен GPIO Python арқылы модельденеді. Орта мәндері CoppeliaSim сахнасынан немесе басқару панелінен алынады.', 'Lab details')
    para(data['chain'], 'Lab chain')

    picture = doc.add_paragraph(style='Lab figure')
    picture.alignment = WD_ALIGN_PARAGRAPH.CENTER
    if len(data['images']) == 1:
        image, alt = data['images'][0]
        figure(picture, image, alt, 17.4)
        para(f'{index}-сурет. {alt}', 'Lab caption')
    else:
        for i, (image, alt) in enumerate(data['images']):
            if i:
                gap = picture.add_run('  ')
                gap.font.size = Pt(8)
            figure(picture, image, alt, 8.56, close_up=True)
        caption = para('5а-сурет. 720 лк кезінде ашық.\t5ә-сурет. 135 лк кезінде жабық.', 'Lab caption')
        caption.paragraph_format.tab_stops.add_tab_stop(Cm(8.82))

    doc.add_paragraph('Құрылғылар мен сахна', style='Heading 2')
    para(data['components'])
    doc.add_paragraph('Жұмыс алгоритмі', style='Heading 2')
    for n, step in enumerate(data['steps'], 1):
        p = para(step, bold_start=f'{n}.')
        p.paragraph_format.space_after = Pt(2.0)

    doc.add_paragraph('Python коды', style='Heading 2')
    nodes = excerpts[index - 1]
    first, last = nodes[0].lineno, nodes[-1].end_lineno
    source = textwrap.dedent('\n'.join(code_lines[first - 1:last]))
    para(source, 'Lab code')
    para(data['location'], 'Lab details')
    para(f'Толық файл — Smart_Home_Python.py. Үзінді {first}–{last}-жолдардан алынды.', 'Lab details')

    doc.add_paragraph('Көрсету және нәтиже', style='Heading 2')
    para(data['run'], 'Lab details')
    if index == 5:
        curtain_test_table()
    else:
        para(data['result'], 'Lab details', bold_start='Тексеру.')

doc.save(OUTPUT)
print(str(OUTPUT).encode('unicode_escape').decode())

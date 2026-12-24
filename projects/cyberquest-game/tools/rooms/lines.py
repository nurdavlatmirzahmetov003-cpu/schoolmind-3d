"""Collects everything NEXO says inside the laboratories for tools/nexo-voice.mjs: py -3.10 tools/rooms/lines.py"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'obb-project/CyberQuest'
sys.path.insert(0, str(ROOT))
from app.services.room_tasks import LABS  # noqa: E402

lines = {}


def add(key, text, emotion):
    lines[key] = dict(text=re.sub(r'[\U0001F000-\U0001FAFF☀-➿️]', '', text).strip(), emotion=emotion)


for i, text in enumerate(['Иә, дұрыс!', 'Таптың!', 'Керемет, жалғастыр!', 'Дәл солай!'], 1):
    add(f'all_yes{i}', text, 'joy')
for i, text in enumerate(['Мм, тағы бір ойланып көрейік.', 'Ой, бұл жерде айла бар!', 'Ештеңе етпейді, қайта байқап көр.', 'Асықпа, мұқият қарашы.'], 1):
    add(f'all_no{i}', text, 'calm')
for lab in LABS.values():
    room = lab['room'].replace('-', '')
    add(f'{room}_hello', lab['hello'], 'joy')
    for task in lab['tasks']:
        add(f'{room}_{task["id"]}_intro', task['story'], 'happy')
        for n, hint in enumerate(task['_hints'] if '_hints' in task else task['hints'], 1):
            add(f'{room}_{task["id"]}_hint{n}', hint, 'think')
        done = task['done']  # two or three words alone are spoken unclearly: a short result is said inside a whole sentence
        add(f'{room}_{task["id"]}_done', done if len(done) > 60 else ['Жарайсың! {} Әрі қарай жүрейік!', 'Өте жақсы! {} Сен мұны жақсы түсіндің.', 'Тамаша жұмыс! {} Бөлме жарқырап кетті.'][len(lines) % 3].format(done), 'happy')
    add(f'{room}_finale', lab['finale'], 'proud')
# how short or Latin-filled hints are said aloud; the screen keeps the exact text
SAY = {
    'all_no3': 'Ештеңе етпейді! Қайтадан байқап көрейік.',
    'lab01_chat_hint3': 'Үш қадам бар. Жеке дерегіңді айтпа. Оны бұғатта. Содан кейін шағымдан.',
    'lab06_news_hint2': 'Есіңде болсын: екі сенімді дереккөз бірдей айтуы керек.',
    'lab03_network_hint3': 'Үстелдегі хабарландыруда жазылған ресми желіге ғана қосыл. Қалғандарына қосылма.',
    'lab03_portal_hint2': 'Қарашы, бұл бет сенен қандай артық дерек сұрап тұр? Интернетке қосылу үшін ол керек пе?',
    'lab04_files_hint3': 'Бағдарлама файлы, макросы бар құжат және құпиясөзі бар архив. Осы үшеуі сканерге кетеді.',
    'lab07_domain_hint2': 'Мекенжайдың соңғы екі сөзіне қара. Олар академияның ресми атауымен дәл келуі керек.',
    'lab07_domain_hint3': 'Үш мекенжай ғана ресми. Қалғандары соған ұқсатып жасалған жалған мекенжайлар.',
    'lab07_support_hint1': 'Ойланып көрші: бұл құпия код негізі кімге арналып келеді?',
    'lab02_password_hint3': 'Кездейсоқ төрт сөз таңда, ұзындығы жиырма таңба болсын. Оны тек осы аккаунтта қолдан, менеджерде сақта.',
    'lab02_twofa_intro': 'Құпиясөзің ұрланып кетсе де, екінші фактор есікті жабық ұстайды. Кел, оны дұрыс ретпен қосайық.',
    'lab02_sessions_hint2': 'Ойланшы: көпшілік қолданатын компьютерде ашық қалған ескі сеанс та қауіпті.',
    'lab08_choose_hint3': 'Қолтаңбасы бар екі құжат қана тексеріледі. Скан мен жай мәтін файлы тексеруге жарамайды.',
    'lab08_hash_hint2': 'Екінші құжаттың жолдарына мұқият қара. Дәлел сол жерде.',
    'lab08_verdict_hint1': 'Бақылау саны сәйкес келмесе, құжат өзгерген деген сөз. Сонда шешім біреу ғана.',
    'lab09_access_hint2': 'Қонаққа да, жұмыстан кеткен қызметкерге де ешқандай рұқсат қалмауы керек.',
}
for key, text in SAY.items():
    lines[key]['text'] = text
out = ROOT / 'app/static/js/rooms/lines.js'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('// NEXO in the laboratories. Made by tools/rooms/lines.py from room_tasks.py; do not edit by hand.\nexport const lines = ' + json.dumps(lines, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
print(len(lines), sum(len(v['text']) for v in lines.values()), 'letters')

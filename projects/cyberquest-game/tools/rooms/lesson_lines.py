"""Collects what NEXO says about the tasks of the lessons for tools/nexo-voice.mjs lessons: py -3.10 tools/rooms/lesson_lines.py"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / 'obb-project/CyberQuest'
sys.path.insert(0, str(ROOT))
from app.services.lesson_tasks import TASKS  # noqa: E402

clean = lambda text: re.sub(r'[\U0001F000-\U0001FAFF☀-➿️]', '', text).strip()  # noqa: E731
lines = {}
# two or three words alone are spoken unclearly: a short result is said inside a whole sentence
PRAISE = ['Жарайсың! {} Келесі тапсырмаға өтейік!', 'Өте жақсы! {} Сен мұны жақсы түсіндің.', 'Тамаша жұмыс! {} Әрі қарай жалғастырайық.']
full = lambda text, n: PRAISE[n % 3].format(text) if len(text) < 60 else text  # noqa: E731
for key, tasks in TASKS.items():
    group, lesson = key.split('/') if isinstance(key, str) else key
    for task in tasks:
        name = f'{group}_{re.sub(chr(92) + "W", "", lesson)}_{task["id"]}'
        lines[name + '_intro'] = dict(text=clean(task['story']), emotion='happy')
        lines[name + '_done'] = dict(text=full(clean(task['done']), len(lines) // 2), emotion='happy')
out = ROOT / 'app/static/js/lessons/lines.js'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text('// NEXO about the tasks of the lessons. Made by tools/rooms/lesson_lines.py from lesson_tasks.py; do not edit by hand.\nexport const lines = ' + json.dumps(lines, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
print(len(lines), sum(len(v['text']) for v in lines.values()), 'letters')

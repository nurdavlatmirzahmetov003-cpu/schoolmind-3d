"""The lessons shared by each of the three school levels."""
import json
from pathlib import Path

from app.services.curriculum import exact, order

COURSES = json.loads(Path(__file__).with_name('school_lessons.json').read_text(encoding='utf-8'))


def source_for(entry):
    book = entry['book']
    section, page, code, goal = entry['topic']['reference']
    digital = book['format'] == 'digital'
    return {
        'book': book['title'], 'authors': book['authors'], 'publisher': 'Алматыкітап',
        'year': book['year'], 'stream': book.get('stream'), 'topic': section, 'page': page,
        'location_label': f'{page}-сабақ' if digital else f'{page}-бет',
        'book_url': book['url'] if digital else f"{book['url']}#page={page}",
        'goal_code': code, 'goal': goal, 'goal_url': book['goal_url'],
        'basis': entry.get('source_basis', 'book'),
    }


def audit(topic):
    labels = {}
    answers = {}
    choices = []
    for index, (label, correct, alternative) in enumerate(topic['controls']):
        name = f'decision_{index}'
        options = sorted((correct, alternative), key=str.casefold)
        labels[name] = label
        answers[name] = str(options.index(correct) + 1)
        choices.append(f'{label}\n1 — {options[0]}\n2 — {options[1]}')
    return exact(topic['title'], 'Оқу жағдайын талдаңыз. Әр параметрге сәйкес 1 немесе 2 санын енгізіңіз.',
                 topic['case'] + '\n\n' + '\n\n'.join(choices), answers, labels) | {
                     'hint': 'Әр жолдағы таңдауды нақты жағдаймен салыстырыңыз.',
                 }


def focused_activity(item, entry):
    topic = entry['topic']
    if entry['practice'] == 'order':
        practice = order(topic['action'], 'Оқиғаға сай әрекеттерді орындалу ретіне келтіріңіз.', topic['steps']) | {
            'artifact': topic['case'],
        }
    else:
        practice = audit(topic)
    return item | {
        'title': entry['title'],
        'sections': [('Негізгі ұғым', topic['concept']), ('Қауіпсіздік қағидасы', topic['safety']), ('Оқу жағдайы', topic['case'])],
        'practice': practice, 'source': source_for(entry),
    }


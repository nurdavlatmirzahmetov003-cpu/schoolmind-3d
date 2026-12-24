"""NEXO uses CyberQuest's curriculum and the shared learner record."""
from contextlib import closing
import json
import re

import httpx

from app.services import store, progress
from app.services.lab_catalog import ALL_LABS, CHALLENGES
from app.services.learning import latest_practice, school_state, track_for
from app.services.learning_catalog import ACTIVITIES, LESSONS, PATHS, completed_key, find_lesson
from app.services.learning_tracks import adapt_activity, school_lessons
from app.services.nexo_knowledge import GENERAL_FAQ, LAB_EXAMPLES, LAB_TIPS, LESSON_TIPS
from app.services.nexo_providers import configured_provider


LAB_LESSONS = dict(zip(
    ('phishing-trace', 'password-forge', 'network-bastion', 'malware-vault',
     'privacy-dome', 'mirror-signal', 'social-engineering', 'terminal-harbor', 'incident-pulse', 'digital-trail'),
    ('crypto-1', 'social-2', 'network-1', 'response-1', 'forensics-1', 'crypto-4',
     'crypto-4', 'fundamentals-4', 'response-3', 'fundamentals-4'),
))


def topic(key, title, url):
    return {'id': key, 'title': title, 'url': url}


def lesson_topic(item):
    return topic('lesson:' + item['id'], item['title'], item['url'])


def lab_topic(lab):
    return topic('lab:' + lab['id'], lab['code'] + ' · ' + lab['title'], '/labs/' + lab['id'])


def module_topic(module):
    return topic('module:' + module['id'], module['title'], '/learning-path/' + module['id'])


GENERAL = topic('general', 'Жалпы көмек', '/nexo')
LAB_CATALOG = topic('labs', 'Виртуалды зертханалар', '/labs')
LEARNING_PATH = topic('learning', 'Оқу жолы', '/learning-path')
MISSION = topic('mission', 'Фишинг хатын анықта', None)
SECURITY = topic('security', 'Киберқауіпсіздік кеңестері', '/learning-path')
PLATFORM = topic('platform', 'Платформа нұсқаулығы', '/')
ANALYSIS = topic('analysis', 'Қателерді талдау', '/statistics')
FIREWALL = topic('firewall', 'Желіаралық қалқан: желіні қорғау', '/learning-path/network/2')
LAB_BY_ID = {lab['id']: lab for lab in ALL_LABS}
MODULE_BY_ID = {module['id']: module for module in PATHS}
TOPICS = {
    t['id']: t for t in [
        GENERAL, LAB_CATALOG, LEARNING_PATH, MISSION, SECURITY, PLATFORM, ANALYSIS, FIREWALL,
        *(lab_topic(lab) for lab in ALL_LABS),
        *(module_topic(module) for module in PATHS),
        *(lesson_topic(item) for item in ACTIVITIES),
    ]
}


def canonical_context(context):
    if context and context.startswith('lesson:'):
        item=find_lesson(context[7:])
        if item:
            return 'lesson:' + item['id']
    return context


def faq_for(question):
    words = question.casefold()
    return next(((answer, lesson_id) for aliases, answer, lesson_id in GENERAL_FAQ
                 if any(re.search(r'(?<!\w)' + re.escape(alias), words) for alias in aliases)), None)


def question_kind(question):
    words = question.casefold()
    if any(word in words for word in ('қате', 'сәйкес келм', 'өтпей', 'қабылданб', 'дұрыс емес')):
        return 'mistake'
    if any(word in words for word in ('мысал', 'үлгі келтір')):
        return 'example'
    if any(word in words for word in ('мақсат', 'не үйрен', 'не істей', 'қандай сабақ')):
        return 'objective'
    if any(word in words for word in ('кеңес', 'қадам', 'неден баста', 'қалай баста', 'көмек', 'дайын жауап', 'жауабын айт')):
        return 'hint'
    return 'concept'


def topic_tip(context):
    if context.startswith('lesson:'):
        return LESSON_TIPS[context[7:]]
    if context.startswith('lab:'):
        return LAB_TIPS[context[4:]]
    return None


def context_for(question, selected, previous):
    selected=canonical_context(selected)
    previous=canonical_context(previous)
    words = question.casefold()
    for lab in ALL_LABS:
        if lab['code'].casefold() in words or lab['title'].casefold() in words:
            return 'lab:' + lab['id']
    tip = topic_tip(selected) if selected else None
    if tip and words.strip(' ?.!') == tip.question.casefold().strip(' ?.!'):
        return selected
    for item in ACTIVITIES:
        if item['title'].casefold() in words:
            return 'lesson:' + item['id']
    for path in PATHS:
        if path['title'].casefold() in words:
            return 'module:' + path['id']
    if 'миссия' in words:
        return 'mission'
    if selected:
        return selected
    if 'зертхан' in words:
        return 'labs'
    if any(word in words for word in ('сабақ', 'модуль', 'оқу жол')):
        return 'learning'
    if any(word in words for word in ('қате', 'нәтиже')):
        return 'analysis'
    if any(word in words for word in ('xp', 'ұпай', 'ілгерілеу')):
        return 'platform'
    if faq_for(question) and question_kind(question) == 'concept':
        return 'security'
    if any(word in words for word in ('фишинг', 'қауіпсіздік', 'құпиясөз')):
        return 'security'
    return previous or 'general'


def last_lab_step(db, key):
    completed = {
        r[0] for r in db.execute(
            'SELECT content_key FROM completions WHERE profile_id=current_profile_id() AND content_key LIKE ?',
            ('lab:' + key + ':%',),
        )
    }
    return next((step for step in CHALLENGES if f"lab:{key}:{step['id']}" not in completed), None)


def lab_guidance(db, lab, kind):
    key = lab['id']
    lines = [lab['title'] + '. ' + lab['description']]
    if not lab['available']:
        lines.append('Бұл зертхананың сценарийі әзірленуде. Шолу бөлімінде мақсаттарын көре аласыз.')
    if kind == 'objective':
        lines += ['• ' + objective for objective in lab['objectives']]
    elif kind == 'example':
        lines.append(LAB_EXAMPLES[key])
    elif not lab['available']:
        tip = LAB_TIPS[key]
        lines.append(tip.hint if kind in ('hint', 'mistake') else tip.answer)
    elif step := last_lab_step(db, key):
        lines += [step['title'] + ' — ' + step['instruction'], step['hints'][0]]
        if kind == 'mistake':
            event = db.execute('''
                SELECT e.correct FROM lab_events e JOIN lab_runs r ON r.id=e.run_id
                WHERE r.profile_id=current_profile_id() AND r.lab_id=? AND e.kind=? ORDER BY e.id DESC LIMIT 1
            ''', (key, 'submit:' + step['id'])).fetchone()
            if event and not event['correct']:
                lines.append('Осы кезеңдегі соңғы жауап қабылданбады. ' + step['hints'][1])
            elif not event:
                lines.append('Бұл кезең бойынша сақталған жауап табылмады. Қиналған қадамыңызды сипаттаңыз.')
    else:
        lines.append('Зертхананың үш кезеңі де аяқталған. «Нәтижелер» бөлімінен қорытындыны көре аласыз.')
    return '\n\n'.join(lines), [lab_topic(lab), lesson_topic(find_lesson(LAB_LESSONS[key]))]


def lesson_guidance(db, item, kind):
    track=track_for(db)
    track_id=track['id']
    focused=item['id'] in school_lessons(track)
    item=adapt_activity(item,track_id)
    exercise = item['practice']
    tip = LESSON_TIPS[item['id']]
    lines = [item['title']]
    if kind == 'example':
        lines.append(item['sections'][-1][1] if focused else tip.answer if item['id'] == 'crypto-1' else item['sections'][1][1])
    elif kind == 'objective':
        lines.append(item['sections'][0][1])
        lines.append('Оқу тапсырмасы — «' + exercise['title'] + '».')
    elif kind in ('hint', 'mistake'):
        lines.append(exercise['hint'] if focused else tip.hint)
        if kind == 'mistake':
            last = latest_practice(db,item['id'],track_id)
            if not last:
                lines.append('Бұл сабақта тексерілген жауап әлі жоқ. Қай өріс немесе қадам қиын екенін жазыңыз.')
            elif last['correct']:
                lines.append('Соңғы тапсырмаңыз дұрыс орындалған.')
            elif exercise['type'] == 'fields':
                values = json.loads(last['values_json'])
                fields = [field['label'] for field in exercise['fields']
                          if str(values.get(field['name'], '')).strip().casefold()
                          != exercise['_answers'][field['name']].strip().casefold()]
                if fields:
                    lines.append('Соңғы жауапта қайта тексерілетін өрістер: ' + ', '.join(fields) + '.')
            else:
                lines.append('Соңғы әрекет тапсырма шартына сәйкес келмеді. ' + exercise['hint'])
    else:
        lines += [item['sections'][0][1], item['sections'][1][1] if focused else tip.answer]
    return '\n\n'.join(lines), [lesson_topic(item)]


def next_module_lesson(db, module_id):
    lessons = MODULE_BY_ID[module_id]['lessons']
    read = {row[0] for row in db.execute(
        "SELECT content_key FROM completions WHERE profile_id=current_profile_id() AND content_key LIKE ?",
        ('path:' + module_id + ':%',),
    )}
    return next((item for item in lessons if not completed_key(item,'content_key',read)), lessons[-1])


def guidance(db, selected, question):
    kind = question_kind(question)
    tip = topic_tip(selected)
    if tip and question.casefold().strip(' ?.!') == tip.question.casefold().strip(' ?.!'):
        return tip.answer, [TOPICS[selected]]
    # A named general concept can be answered from the offline glossary even
    # inside another lesson. The active learning context is retained for follow-ups.
    faq = faq_for(question)
    if faq and kind == 'concept' and any(word in question.casefold() for word in ('деген не', 'не үшін', 'дегеніміз', 'түсіндір', 'қалай жұмыс істейді')):
        return faq[0], [lesson_topic(find_lesson(faq[1]))]
    if selected.startswith('lab:'):
        return lab_guidance(db, LAB_BY_ID[selected[4:]], kind)
    if selected.startswith('lesson:'):
        return lesson_guidance(db, find_lesson(selected[7:]), kind)
    if selected.startswith('module:'):
        track = track_for(db)
        active = next((key for key in school_lessons(track) if find_lesson(key)['module_id'] == selected[7:]), None)
        if active:
            return lesson_guidance(db, find_lesson(active), kind)
        module = MODULE_BY_ID[selected[7:]]
        lesson = next_module_lesson(db, module['id'])
        titles = '\n'.join(f'{n}. {item["title"]}' for n, item in enumerate(module['lessons'], 1))
        recommendation = f'Келесі ұсыныс — «{lesson["title"]}».'
        if kind == 'hint':
            return (recommendation + '\n\n' + LESSON_TIPS[lesson['id']].hint,
                    [module_topic(module), lesson_topic(lesson)])
        return (f'{module["description"]}\n\n{titles}\n\n{recommendation}',
                [module_topic(module), lesson_topic(lesson)])
    if selected == 'labs':
        active = [lab for lab in ALL_LABS if not lab.get('archived')]
        playable = [lab for lab in active if lab['available']]
        return (
            f'Каталогта {len(active)} зертхана бар, оның {len(playable)} сценарийі қолжетімді. '
            '«Шолу» зертхана мақсаттарын, «Тапсырмалар» оқу әрекеттерін, ал «Нәтижелер» орындалған қадамдарды көрсетеді. '
            'Фишинг зертханасында виртуалды хатты тексеріп, журналдарды салыстыра аласыз.',
            [LAB_CATALOG, *map(lab_topic, playable)],
        )
    if selected == 'learning':
        lessons, _ = school_state(db, track_for(db))
        titles = ' және '.join(f'«{item["title"]}»' for item in lessons)
        return (f'Таңдалған санатта екі киберқауіпсіздік сабағы бар. {titles}.',
                [LEARNING_PATH, *map(lesson_topic, lessons)])
    if selected == 'mission':
        attempt = db.execute("SELECT correct FROM attempts WHERE profile_id=current_profile_id() AND content_key='phishing' ORDER BY id DESC LIMIT 1").fetchone()
        tip = 'Хаттың тақырыбымен шектелмеңіз. Жіберуші доменіне, әрекеттің қаншалықты шұғыл көрсетілгеніне және қандай деректер сұралғанына назар аударыңыз.'
        if kind == 'mistake' and attempt and not attempt['correct']:
            tip += ' Соңғы жауапта барлық күмәнді белгі қамтылмады немесе бейтарап белгі қосылды. Үш күмәнді белгіні қайта тексеріңіз.'
        return tip, [MISSION, lab_topic(ALL_LABS[0])]
    if selected == 'analysis':
        attempt = db.execute('''
            SELECT content_key,correct,created_at FROM attempts WHERE profile_id=current_profile_id()
            UNION ALL
            SELECT 'lesson:' || lesson_id,correct,created_at FROM learning_practice_attempts WHERE profile_id=current_profile_id()
            ORDER BY created_at DESC LIMIT 1
        ''').fetchone()
        if attempt and not attempt['correct']:
            key = attempt['content_key']
            if key == 'phishing':
                return guidance(db, 'mission', 'қате')
            if key.startswith('lesson:') and (item:=find_lesson(key[7:])):
                return lesson_guidance(db,item,'mistake')
            for lab in ALL_LABS:
                if key.startswith('lab:' + lab['id'] + ':'):
                    return lab_guidance(db, lab, 'mistake')
            if key == 'firewall':
                return ('Соңғы Firewall жауабы қате болды. Қызметке қажет ең аз рұқсатты таңдаңыз. HTTPS үшін хаттама мен портты қайта тексеріңіз.',
                        [TOPICS['lesson:network-1']])
        return ('Соңғы оқу әрекеттерінен қате жауап табылмады. Нақты жауапты немесе қиналған қадамды талдау үшін тақырыпты таңдап, не істегеніңізді жазыңыз.',
                [ANALYSIS])
    if selected == 'security':
        if faq:
            return faq[0], [lesson_topic(find_lesson(faq[1]))]
        return ('Күмәнді хаттағы сілтемені ашпаңыз. Ресми мекенжайды өзіңіз теріңіз, ұзын әрі бірегей құпиясөз қолданыңыз және көп факторлы растауды қосыңыз. Бір белгіге сүйенбей, дереккөзді тәуелсіз арнамен тексеріңіз.',
                [TOPICS['lesson:crypto-1'], TOPICS['lesson:social-1']])
    if selected == 'platform':
        data = progress.summary(connection=db)
        return (f"Сізде {data['xp']} XP бар, деңгейіңіз — {data['level']}. «Оқу жолында» материал мен тәжірибе бар. Орындалған әрекеттер мен ұпайлар «Статистикада» көрсетіледі.",
                [LEARNING_PATH, ANALYSIS])
    if selected == 'firewall':
        return lesson_guidance(db, find_lesson('network-4'), kind)
    return ('Тақырыпты нақтылай аласыз ба? Мысалы, «LAB-03 неден басталады?», «URL мекенжайын талдау» немесе «Соңғы қатемді талда». Тақырыпты тізімнен де таңдауға болады.',
            [LAB_CATALOG, LEARNING_PATH, MISSION])


def offline_reply(question):
    """Stateless compatibility for the original assistant endpoint."""
    context = context_for(question, None, None)
    with closing(store.connect()) as db:
        return guidance(db, context, question)[0]


def context_card(context, section=None):
    context=canonical_context(context)
    label = TOPICS[context]['title']
    tip = topic_tip(context)
    suggestions = ['Неден бастаймын?', 'Соңғы қатемді түсіндіріңіз.']
    if tip:
        suggestions.insert(0, tip.question)
    if context.startswith('lesson:') or context == 'firewall':
        item = find_lesson(context[7:] if context != 'firewall' else 'network-4')
        module = MODULE_BY_ID[item['module_id']]
        intro = item['sections'][0][1]
        with closing(store.connect()) as db:
            task = adapt_activity(item,track_for(db)['id'])['practice']['title']
        if section == 'video' and not item['video_url']:
            task = 'Бейнематериал әзірленуде. Сабақ мәтіні мен жеке жаттығу қолжетімді.'
        if section != 'practice':
            suggestions.append('Басқа мысал келтіріңіз.')
        return dict(title=label, intro=intro, task=task, suggestions=suggestions,
                    module=module_topic(module))
    if context.startswith('module:'):
        module = MODULE_BY_ID[context[7:]]
        with closing(store.connect()) as db:
            next_item = next_module_lesson(db, module['id'])
        return dict(title=label, intro=module['description'], task='Келесі сабақ — «' + next_item['title'] + '».',
                    objectives=[item['title'] for item in module['lessons']],
                    suggestions=['Бұл модульде не үйренемін?', 'Неден бастаймын?'])
    if context.startswith('lab:'):
        lab = LAB_BY_ID[context[4:]]
        if not lab['available']:
            task = 'Сценарий әзірленуде. Қазір оқу мақсаты мен дайындық кеңестері қолжетімді.'
            suggestions = [tip.question, 'Зертхананың мақсаты қандай?']
        else:
            with closing(store.connect()) as db:
                step = last_lab_step(db, lab['id'])
            task = f'Келесі кезең — «{step["title"]}».' if step else 'Барлық кезең расталған. Нәтижелерді көре аласыз.'
            if section == 'leaderboard':
                task = 'Нәтижелер кестесінде расталған кезеңдер мен ұпайлар көрсетіледі. ' + task
        return dict(title=label, intro=lab['description'], task=task, objectives=lab['objectives'],
                    suggestions=suggestions + ['Мысал келтіріңіз.'])
    if context == 'mission':
        with closing(store.connect()) as db:
            completed = db.execute(
                'SELECT 1 FROM rewards WHERE profile_id=current_profile_id() AND reward_key=?',
                ('mission:' + store.today(),),
            ).fetchone()
        task = 'Бүгінгі миссия аяқталды. Жауапты қайта тексеруге болады.' if completed else 'Күмәнді оқу хатынан үш белгі табыңыз.'
        return dict(title=label, intro='Жіберушіні, хат тілін және сұралған әрекетті бөлек қарастырыңыз.',
                    task=task, suggestions=['Хатты неден тексеремін?', 'Соңғы қатемді түсіндіріңіз.'])
    intros = {
        'learning': 'Модульді немесе сабақты таңдаңыз. NEXO оқу мақсатын түсіндіріп, мысал ұсынады.',
        'labs': 'Зертхана таңдаңыз немесе LAB кодын жазыңыз. NEXO қолжетімді жаттығу мен дайындық жолын көрсетеді.',
        'general': 'Киберқауіпсіздік ұғымын сұраңыз немесе оқу тақырыбын таңдаңыз.',
        'security': 'Қауіпсіздік ұғымдарын қазақша анықтамалықтан қарап шығуға болады.',
        'platform': 'Мұнда оқу барысы мен CyberQuest мүмкіндіктері туралы сұрай аласыз.',
        'analysis': 'NEXO соңғы сақталған оқу әрекетін қарап, келесі қадамды ұсынады.',
    }
    return dict(title=label, intro=intros[context], task=None,
                suggestions={
                    'learning': ['Оқуды неден бастаймын?'],
                    'labs': ['Виртуалды зертханалар қалай жұмыс істейді?', 'LAB-01 неден басталады?'],
                    'security': ['Фишинг деген не?', 'Көп факторлы растау деген не?'],
                    'platform': ['XP қалай есептеледі?'],
                    'analysis': ['Соңғы қатемді талдаңыз.'],
                }.get(context, ['Фишинг деген не?', 'DNS не үшін керек?']))


def preferences(db):
    row = db.execute('SELECT suggestions, expanded, generation FROM nexo_preferences WHERE profile_id=current_profile_id()').fetchone()
    return (dict(suggestions=bool(row['suggestions']), expanded=bool(row['expanded']), generation=row['generation'])
            if row else dict(suggestions=True, expanded=False, generation=0))


def save_preferences(values):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        current = preferences(db) | values
        db.execute('''
            INSERT INTO nexo_preferences(profile_id,suggestions,expanded) VALUES (current_profile_id(),?,?)
            ON CONFLICT(profile_id) DO UPDATE SET suggestions=excluded.suggestions,expanded=excluded.expanded
        ''', (current['suggestions'], current['expanded']))
        return preferences(db)


def reset():
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('''
            INSERT INTO nexo_preferences(profile_id,generation) VALUES (current_profile_id(),1)
            ON CONFLICT(profile_id) DO UPDATE SET generation=generation+1
        ''')
        db.execute('DELETE FROM nexo_turns WHERE profile_id=current_profile_id()')
        return preferences(db)


def history(db, before=None, limit=20):
    rows = db.execute('''
        SELECT id,question,answer,context,source,links,created_at FROM nexo_turns
        WHERE profile_id=current_profile_id() AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT ?
    ''', (before, before, limit + 1)).fetchall()
    return [dict(row) | {'links': json.loads(row['links'])} for row in reversed(rows[:limit])], len(rows) > limit


def overview():
    with closing(store.connect()) as db:
        db.execute('BEGIN')
        records, more = history(db)
        data = progress.summary(connection=db)
        settings = preferences(db)
    return {'turns': records, 'more': more, 'ai_configured': configured_provider() is not None,
            'preferences': settings,
            'level': data['level'], 'xp': data['xp'], 'name': data['profile']['name'],
            'topics': [t for t in TOPICS.values() if t['id'] != 'lab:digital-trail']}


def generate(question, context, material, recent, provider):
    prompt = (
        'Сен CyberQuest академиясының NEXO оқу көмекшісісің. Әдеби қазақ тілінде жауап бер. '
        'Оқушыға нақты келесі қадам мен бір кеңес бер. Қате туралы мәлімет болмаса, нақтылауды сұра. '
        'Тапсырманың дайын жауабын берме. Платформа мүмкіндігін ойдан шығарма, қауіпсіз оқу ортасымен шектел. '
        f"Тақырып: {TOPICS[context]['title']}. Тексерілген оқу деректері: {material}"
    )
    messages = [{'role': 'system', 'content': prompt}]
    for turn in recent:
        messages.extend([{'role': 'user', 'content': turn['question'][:800]},
                         {'role': 'assistant', 'content': turn['answer'][:1000]}])
    messages.append({'role': 'user', 'content': question})
    return provider.reply(messages)


class ConversationChanged(Exception):
    pass


def ask(question, selected, expected_generation=None):
    with closing(store.connect()) as db:
        db.execute('BEGIN')
        generation = preferences(db)['generation']
        if expected_generation is not None and generation != expected_generation:
            raise ConversationChanged
        recent, _ = history(db, limit=4)
        context = context_for(question, selected, recent[-1]['context'] if recent else None)
        answer, links = guidance(db, context, question)
    provider = configured_provider()
    source = 'guide'
    if provider:
        try:
            generated = generate(question, context, answer, recent, provider)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, AttributeError):
            generated = ''
        if generated:
            answer, source = generated, 'ai'
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if preferences(db)['generation'] != generation:
            raise ConversationChanged
        created_at = store.timestamp()
        cursor = db.execute('''
            INSERT INTO nexo_turns(profile_id,question,answer,context,source,links,created_at)
            VALUES (current_profile_id(),?,?,?,?,?,?)
        ''', (question, answer, context, source, json.dumps(links, ensure_ascii=False), created_at))
        return dict(id=cursor.lastrowid, question=question, answer=answer, context=context, source=source,
                    created_at=created_at, links=links, ai_unavailable=bool(provider and source == 'guide'))

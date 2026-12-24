"""Statistics views of the existing curriculum and earned results."""
from datetime import date, datetime, timedelta

from app.services import activity, store
from app.services.learning import curriculum_state
from app.services.learning_catalog import ACTIVITIES, LESSONS, completed_key


def completion_day(stamp):
    return datetime.fromtimestamp(stamp, activity.ZONE).date() if stamp is not None else None


def skill_progress(completions, dated_completions, lab_keys, today):
    def keys(field, modules=()):
        return {lesson[field] for lesson in LESSONS if not modules or lesson['module_id'] in modules}

    readings = keys('content_key')
    practice = keys('practice_key')
    groups = [
        ('Киберқауіпсіздік', keys('content_key', {'web', 'crypto', 'response'}) | {'firewall', 'phishing'}),
        ('Талдау', keys('practice_key', {'forensics', 'response', 'crypto'}) | lab_keys),
        ('Практика', practice | lab_keys | {'firewall', 'phishing'}),
        ('Теория', readings),
        ('Логика', keys('practice_key', {'fundamentals', 'network', 'defense'})),
    ]
    ranked = []
    for name, targets in groups:
        done = targets & completions.keys()
        dated = [dated_completions[key] for key in done if key in dated_completions and dated_completions[key] <= today]
        value = round(100 * len(done) / len(targets))
        ranked.append((dict(label=name, value=value, completed=len(done), total=len(targets)), dated))
    skills = [result for result, _ in ranked]
    lead, dated = max(ranked, key=lambda pair: (bool(pair[1]), pair[0]['value']))
    monday = today - timedelta(days=today.weekday())
    weeks = []
    for offset in range(3, -1, -1):
        start = monday - timedelta(weeks=offset)
        end = min(today, start + timedelta(days=6))
        weeks.append(dict(start=start.isoformat(), end=end.isoformat(),
                          value=round(100 * sum(day <= end for day in dated) / lead['total'])))
    return skills, dict(label=lead['label'], weeks=weeks, has_data=bool(dated))


def recent_history(completions, rewards, badges, labs):
    events = []
    by_reward = {row['reward_key']: row['xp'] for row in rewards}

    def add(kind, title, stamp, xp=0, href=None, action=None, day=None):
        date_value = completion_day(stamp)
        events.append(dict(kind=kind, title=title, timestamp=stamp, xp=xp, href=href, action=action,
                           day=day or (date_value.isoformat() if date_value else None)))

    for lesson in ACTIVITIES:
        for field, suffix in [('content_key', 'сабағы оқылды'), ('practice_key', 'жаттығуы орындалды')]:
            key = completed_key(lesson,field,completions)
            if key:
                if lesson['kind']=='project':
                    suffix = 'материалы оқылды' if field=='content_key' else 'жұмысы тапсырылды'
                add('lesson', f'«{lesson["title"]}» {suffix}', completions[key], href=lesson['url'])
    if 'firewall' in completions:
        add('lesson', '«Firewall: желіні қорғау» сабағы аяқталды', completions['firewall'],
            by_reward.get('lesson:firewall', 0), action='lesson')
    for lab in labs:
        key = 'lab:' + lab['id']
        href = '/labs/' + lab['id'] + '?view=challenges'
        if key in completions:
            add('lab', f'«{lab["title"]}» зертханасы аяқталды', completions[key], href=href)
        for stage_key, title in [('headers','хат тақырыбын талдау'), ('trace','цифрлық ізді қадағалау'),
                                 ('containment','қауіпті оқшаулау')]:
            result_key = key + ':' + stage_key
            if result_key in completions:
                add('lab', f'«{lab["title"]}»: {title}', completions[result_key],
                    by_reward.get(result_key, 0), href=href)
    for reward in rewards:
        if reward['reward_key'].startswith('mission-os:'):
            from app.services.mission_catalog import BY_ID
            mid=reward['reward_key'][11:]
            item=BY_ID.get(mid)
            if item:
                add('mission', '«'+item['title']+'» OS миссиясы аяқталды', reward['created_at'],
                    reward['xp'], href='/missions/'+mid, day=reward['local_day'])
        if reward['reward_key'].startswith('mission:'):
            add('mission', '«Фишинг хатын анықта» миссиясы аяқталды', reward['created_at'],
                reward['xp'], action='mission', day=reward['local_day'])
    for badge in badges:
        if badge['unlocked']:
            add('achievement', f'«{badge["title"]}» жетістігі ашылды', badge['unlocked_at'], href='/achievements')
    return sorted(events, key=lambda item: (item['day'] or '', item['timestamp'] or 0), reverse=True)


def overview(db, data, badges, profile_id=None):
    profile_id = store.profile_id(profile_id)
    today = date.fromisoformat(store.today())
    monday = today - timedelta(days=today.weekday())
    first = monday - timedelta(weeks=7)
    calendar = activity.calendar(db, profile_id)
    days = []
    for offset in range(56):
        day = first + timedelta(days=offset)
        stamps = calendar['days'].get(day.isoformat(), [])
        days.append(dict(date=day.isoformat(), count=len(set(stamps)) if day <= today else 0,
                         future=day > today, today=day == today))
    completions = {row['content_key']: row['completed_at'] for row in db.execute(
        'SELECT content_key,completed_at FROM completions WHERE profile_id=?', (profile_id,)
    )}
    rewards = list(db.execute(
        'SELECT reward_key,xp,local_day,created_at FROM rewards WHERE profile_id=?', (profile_id,)
    ))
    dated_completions = {key: completion_day(stamp) for key, stamp in completions.items() if stamp is not None}
    # Older mission rewards retained the completion day even when the exact time was unavailable.
    for reward in rewards:
        if 'phishing' not in completions or not reward['reward_key'].startswith('mission:') or not reward['local_day']:
            continue
        try:
            day = date.fromisoformat(reward['local_day'])
        except ValueError:
            continue
        dated_completions['phishing'] = min(dated_completions.get('phishing', day), day)
    lessons, modules = curriculum_state(db, profile_id)
    labs = data['lab_summaries']
    skill_records = completions.copy()
    for item in LESSONS:
        for field in ('content_key','practice_key'):
            credit=completed_key(item,field,completions)
            if credit:
                skill_records[item[field]]=completions[credit]
    skill_dates={key:completion_day(stamp) for key,stamp in skill_records.items() if stamp is not None}
    skill_dates.update(dated_completions)
    skills, weekly = skill_progress(skill_records, skill_dates, {'lab:' + lab['id'] for lab in labs}, today)
    history = recent_history(completions, rewards, badges, labs)
    missions = [item for item in history if item['kind'] == 'mission']
    return dict(
        completed_modules=sum(module['progress'] == 100 for module in modules if module['kind']=='module'),
        module_total=sum(module['kind']=='module' for module in modules),
        completed_lessons=sum(lesson['completed'] for lesson in lessons),
        lesson_total=len(lessons),
        progress=round(sum(module['progress'] for module in modules) / len(modules)),
        level_span=500, level_xp=data['xp'] % 500,
        completed_missions=len(missions), mission_history=missions[:30],
        days=days, skills=skills, weekly=weekly, history=history[:50],
    )

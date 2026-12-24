"""Independent course exercises with a shared identity, SQLite store and XP wallet."""
from contextlib import closing
import json
from fastapi import HTTPException
from app.services import store, progress
from app.services.learning_catalog import ACTIVITIES, PATHS, PROJECT, completed_key, find_lesson
from app.services.learning_tracks import (
    DEFAULT_SCHOOL_TRACK, DEFAULT_TRACK, GROUP_TRACKS, SCHOOL_GROUPS, SCHOOL_TRACKS,
    adapt_activity, practice_track, school_lessons,
)


def public_lesson(item, records):
    credit = completed_key(item,'content_key',records)
    return {k:item[k] for k in ['id','module_id','number','title','kind','content_key','available','video_url','url']} | dict(
        completed=credit is not None, practice_completed=completed_key(item,'practice_key',records) is not None,
        historical=credit is not None and (credit != item['content_key'] or records[credit].startswith('curriculum-history:')))


def track_for(db):
    profile=db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()
    track_id=json.loads(profile['value']).get('learning_track',DEFAULT_TRACK)
    return SCHOOL_TRACKS.get(track_id, SCHOOL_TRACKS[DEFAULT_SCHOOL_TRACK])


def save_track(track_id):
    if track_id not in SCHOOL_TRACKS:
        raise HTTPException(422,'Оқу бағыты табылмады.')
    store.update(lambda profile:profile.update(learning_track=track_id))
    return {'track':SCHOOL_TRACKS[track_id]}


def latest_practice(db, lesson_id, track_id, correct_only=False):
    track = SCHOOL_TRACKS.get(track_id)
    if track:
        entry = school_lessons(track).get(lesson_id, {})
        return db.execute('''
            SELECT correct,values_json FROM learning_practice_attempts
            WHERE profile_id=current_profile_id() AND (correct=1 OR NOT ?)
              AND ((lesson_id=? AND json_extract(values_json,'$._track')=?)
                   OR (lesson_id=? AND json_extract(values_json,'$._track')=?))
            ORDER BY id DESC LIMIT 1
        ''', (correct_only, lesson_id, practice_track(track), entry.get('previous_lesson'), entry.get('previous_track'))).fetchone()
    return db.execute('''
        SELECT correct,values_json FROM learning_practice_attempts
        WHERE profile_id=current_profile_id() AND lesson_id=?
          AND COALESCE(json_extract(values_json,'$._track'),?)=?
        ORDER BY id DESC LIMIT 1
    ''',(lesson_id,DEFAULT_TRACK,track_id)).fetchone()


def curriculum_state(db, profile_id=None):
    profile_id = store.profile_id(profile_id)
    records={r['content_key']:r['source'] for r in db.execute('SELECT content_key,source FROM completions WHERE profile_id=?',(profile_id,))}
    floors={r['module_id']:r['progress'] for r in db.execute('SELECT module_id,progress FROM learning_legacy_modules WHERE profile_id=?',(profile_id,))}
    activities=[public_lesson(l,records) for l in ACTIVITIES]
    modules=[]
    for path in PATHS:
        items=[l for l in activities if l['module_id']==path['id']]
        read_count=sum(l['completed'] for l in items)
        practice_count=sum(l['practice_completed'] for l in items)
        historical=floors.get(path['id'],0)
        is_project=path['id']=='defense'
        previous=(next((module for module in modules if module['progress']<100),None)
                  if is_project else modules[-1] if modules else None)
        # Existing recorded progress keeps its module accessible.
        locked=bool(previous and previous['progress']<100 and not (read_count or practice_count or historical))
        prerequisite={k:previous[k] for k in ('number','title','url','progress')} if previous else None
        for item in items:
            item['available']=item['available'] and not locked
            item['locked']=locked
        progress_value=(read_count+practice_count)*50 if is_project else round(read_count/len(items)*100)
        modules.append({k:v for k,v in path.items() if k!='lessons'} | dict(kind='project' if is_project else 'module',
            progress=max(historical,progress_value),
            completed_lessons=read_count, total_lessons=len(items),
            completed_practices=practice_count,locked=locked,prerequisite=prerequisite,
            historical_progress=historical,lessons=items,url=items[0]['url']))
    return [item for item in activities if item['kind']=='reading'], modules


def require_active(db, item):
    track = track_for(db)
    if item['kind'] != 'project' and item['id'] not in school_lessons(track):
        raise HTTPException(404, 'Бұл сабақ таңдалған санатта жоқ.')
    _, modules, project = school_state(db, track)
    activity = project if item['kind'] == 'project' else next(m for m in modules if m['id'] == item['module_id'])
    if activity['locked']:
        raise HTTPException(409, 'Бұл қадамның алдында көрсетілген тақырыпты толық аяқтаңыз.')
    return track


def grade_read_key(content_key, track_id):
    return f'{content_key}@{track_id}'


def previous_read_key(entry):
    if entry.get('previous_lesson'):
        item = find_lesson(entry['previous_lesson'])
        return grade_read_key(item['content_key'], entry['previous_track'])
    return None


def school_state(db, track):
    paths = {path['id']: path for path in PATHS}
    keys = {row[0] for row in db.execute('SELECT content_key FROM completions WHERE profile_id=current_profile_id()')}
    modules = []

    def make_module(item, entry, number):
        variant = adapt_activity(item, track['id'])
        read = (
            grade_read_key(item['content_key'], practice_track(track)) in keys
            or previous_read_key(entry) in keys
        )
        practiced = latest_practice(db, item['id'], track['id'], correct_only=True) is not None
        is_project = item['kind'] == 'project'
        previous = next((m for m in modules if m['progress'] < 100), None)
        # A student can resume a topic they had already started before the map was ordered.
        locked = bool(previous and (is_project or not (read or practiced)))
        prerequisite = {key: previous[key] for key in ('title', 'url', 'progress')} if locked else None
        public = public_lesson(variant, {}) | dict(
            number=1, completed=read, practice_completed=practiced,
            locked=locked, available=not locked, source=variant.get('source'), prerequisite=prerequisite,
        )
        path = paths[item['module_id']]
        return dict(
            id=path['id'], number=number, kind='project' if is_project else 'module', title=variant['title'],
            icon=path['icon'], art=path['art'], description=variant['sections'][1][1],
            progress=50 * (read + practiced), completed_lessons=int(read), total_lessons=1,
            completed_practices=int(practiced), locked=locked, prerequisite=prerequisite,
            historical_progress=0, lessons=[public], url=item['url'],
        )

    for number, (lesson_id, entry) in enumerate(school_lessons(track).items(), 1):
        modules.append(make_module(find_lesson(lesson_id), entry, number))
    project = make_module(PROJECT, {}, len(modules) + 1)
    return [m['lessons'][0] for m in modules], modules, project


def summary(include_map=True):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN')
        track = track_for(db)
        lessons, modules, project = school_state(db, track)
        map_courses = {}
        if include_map:
            for group_track in GROUP_TRACKS.values():
                group = group_track['group']
                group_modules = modules if group == track['group'] else school_state(db, group_track)[1]
                map_courses[group] = [
                    dict(id=m['lessons'][0]['id'], title=m['title'], progress=m['progress'], url=m['url'], locked=m['locked'])
                    for m in group_modules
                ]
        xp = db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=current_profile_id()').fetchone()[0]
        row = db.execute('SELECT lesson_id FROM learning_state WHERE profile_id=current_profile_id()').fetchone()
    pending = [lesson for lesson in lessons if lesson['available'] and not (lesson['completed'] and lesson['practice_completed'])]
    current = next((lesson for lesson in pending if row and lesson['id'] == row['lesson_id']),
                   pending[0] if pending else project['lessons'][0])
    overall = round(sum(module['progress'] for module in modules) / len(modules))
    skills = [dict(label=module['title'], icon=module['icon'], value=module['progress']) for module in modules]
    return dict(
        modules=modules, lessons=lessons, project=project, track=track, school_groups=SCHOOL_GROUPS, map_courses=map_courses,
        current_lesson=current, xp=xp, overall=overall, pathway_progress=overall,
        completed_modules=sum(module['progress']==100 for module in modules), module_total=len(modules),
        completed_lessons=sum(lesson['completed'] for lesson in lessons), lesson_total=len(lessons),
        available_lessons=sum(lesson['available'] for lesson in lessons), completed_practices=sum(lesson['practice_completed'] for lesson in lessons),
        practice_total=len(lessons), skills=skills, certificates=[], certificate_available=False,
        certificate_reason='Оқу жолында әзірге сертификат берілмейді.',
    )


def lesson(lesson_id):
    item=find_lesson(lesson_id)
    if not item:raise HTTPException(404,'Сабақ табылмады.')
    data=summary(include_map=False)
    module=data['project'] if item['kind']=='project' else next((m for m in data['modules'] if m['id']==item['module_id']), None)
    result=next((l for l in module['lessons'] if l['id']==item['id']), None) if module else None
    if not result:
        raise HTTPException(404, 'Бұл сабақ таңдалған санатта жоқ.')
    track=data['track']
    item=adapt_activity(item,track['id'])
    practice={k:v for k,v in item['practice'].items() if not k.startswith('_')}
    with closing(store.connect()) as db:
        last=latest_practice(db,item['id'],track['id'])
    values=json.loads(last['values_json']) if last else {}
    values.pop('_track',None)
    return dict(result,module_title=module['title'],module_number=module['number'],art=module['art'],sections=item['sections'],track=track,
                practice=practice,practice_values=values,siblings=module['lessons'],
                guidance='Алдымен материалдағы мысалды қараңыз. «Тәжірибе» қойындысында осы сабақтың шағын тапсырмасын орындаңыз. '+practice['hint'])


def visit(lesson_id):
    item=find_lesson(lesson_id)
    if not item:raise HTTPException(404,'Сабақ табылмады.')
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        require_active(db,item)
        db.execute('INSERT INTO learning_state VALUES (current_profile_id(),?,?) ON CONFLICT(profile_id) DO UPDATE SET lesson_id=excluded.lesson_id,updated_at=excluded.updated_at',(item['id'],store.timestamp()))
    return {'ok':True}


def mark_read(lesson_id,session_id,expected_track=None):
    item=find_lesson(lesson_id)
    if not item:raise HTTPException(404,'Сабақ табылмады.')
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        progress._tick(db,session_id,item['content_key'])
        track=require_active(db,item)
        keys={r[0] for r in db.execute('SELECT content_key FROM completions WHERE profile_id=current_profile_id()')}
        track_id=track['id']
        if expected_track is not None and expected_track!=track_id:
            raise HTTPException(409,'Сынып өзгерді. Материалды қайта ашу үшін бетті жаңартыңыз.')
        shared_saved=completed_key(item,'content_key',keys) is None
        now=store.timestamp()
        if shared_saved:
            db.execute("INSERT INTO completions VALUES (current_profile_id(),?,?,'reading')",(item['content_key'],now))
        entry=school_lessons(track).get(item['id'], {})
        old_key=previous_read_key(entry)
        scope=practice_track(track)
        key=grade_read_key(item['content_key'],scope)
        saved=key not in keys and old_key not in keys
        if saved:
            db.execute('INSERT INTO completions VALUES (current_profile_id(),?,?,?)',
                       (key,now,f'school-reading:{scope}'))
    return dict(completed=True,saved=saved,xp=0,message='Оқылған материал сақталды. Оқу үлесі жаңартылды; XP қосылған жоқ.')


def check_practice(spec,values):
    def normalized(value):return value.strip().casefold() if isinstance(value,str) else None
    if spec['type']=='fields':
        return all(normalized(values.get(k))==normalized(v) for k,v in spec['_answers'].items())
    if spec['type']=='order':return values.get('order')==spec['_order']
    text=values.get('text')
    if not isinstance(text,str):return False
    lowered=text.casefold()
    if spec['type']=='redact':
        return len(text.strip())>=30 and not any(s.casefold() in lowered for s in spec['_forbidden']) and all(s.casefold() in lowered for s in spec['_required'])
    if spec['type']=='plan':return len(text.strip())>=60 and all(s.casefold() in lowered for s in spec['_keywords'])
    return False


def start_practice(lesson_id,session_id):
    item=find_lesson(lesson_id)
    if not item:raise HTTPException(404,'Сабақ табылмады.')
    from app.services.preferences import Preferences
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        progress._tick(db,session_id,item['content_key'])
        require_active(db,item)
        row=db.execute('SELECT * FROM learning_practice_timers WHERE session_id=? AND profile_id=current_profile_id()',(session_id,)).fetchone()
        if not row:
            pref=db.execute('SELECT value FROM profile_preferences WHERE profile_id=current_profile_id()').fetchone()
            limit=Preferences.model_validate(json.loads(pref['value']) if pref else {}).time_limit
            seconds=None if limit=='none' else int(limit)*60
            db.execute('INSERT INTO learning_practice_timers VALUES (?,current_profile_id(),?,?,?)',(session_id,item['id'],store.timestamp(),seconds))
            row=db.execute('SELECT * FROM learning_practice_timers WHERE session_id=?',(session_id,)).fetchone()
        remaining=None if row['limit_seconds'] is None else max(0,row['limit_seconds']-(store.timestamp()-row['started_at']))
        return dict(limit_seconds=row['limit_seconds'],remaining_seconds=remaining,started_at=row['started_at'])


def submit_practice(lesson_id,values,session_id,expected_track=None):
    item=find_lesson(lesson_id)
    if not item:raise HTTPException(404,'Сабақ табылмады.')
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        progress._tick(db,session_id,item['content_key'])
        track=require_active(db,item)
        track_id=track['id']
        if expected_track is not None and expected_track!=track_id:
            raise HTTPException(409,'Оқу бағыты өзгерді. Жаңа жаттығуды ашу үшін бетті жаңартыңыз.')
        spec=adapt_activity(item,track_id)['practice']
        correct=check_practice(spec,values)
        encoded=json.dumps({**values,'_track':practice_track(track)},ensure_ascii=False)
        if len(encoded)>10000:raise HTTPException(422,'Жауап тым ұзын.')
        timer=db.execute('SELECT * FROM learning_practice_timers WHERE session_id=? AND profile_id=current_profile_id() AND lesson_id=?',(session_id,item['id'])).fetchone()
        if timer and timer['limit_seconds'] is not None and store.timestamp()-timer['started_at']>=timer['limit_seconds']:
            raise HTTPException(409,'Оқу таймері аяқталды. Енгізілген жауапты өшірмей, таймерді қайта бастап тексеріңіз.')
        if not timer:
            pref=db.execute('SELECT value FROM profile_preferences WHERE profile_id=current_profile_id()').fetchone()
            if pref and json.loads(pref['value']).get('time_limit','none')!='none':
                raise HTTPException(409,'Алдымен осы жаттығудың оқу таймерін бастаңыз.')
        db.execute('INSERT INTO learning_practice_attempts(profile_id,lesson_id,values_json,correct,created_at,session_id) VALUES(current_profile_id(),?,?,?,?,?)',
                   (item['id'],encoded,int(correct),store.timestamp(),session_id))
        keys={r[0] for r in db.execute('SELECT content_key FROM completions WHERE profile_id=current_profile_id()')}
        completed=completed_key(item,'practice_key',keys) is not None
        if correct and not completed:
            db.execute("INSERT INTO completions VALUES(current_profile_id(),?,?,'learning-practice')",(item['practice_key'],store.timestamp()))
            completed=True
        completed = correct or latest_practice(db, item['id'], track_id, correct_only=True) is not None
    return dict(correct=correct,completed=completed,xp=0,
                message='Шағын жаттығу дұрыс орындалды. Нәтиже осы сабақта сақталды; XP қосылған жоқ.' if correct else 'Нәтиже тапсырма шартына сай емес. Материалды, өріс атауларын және қадамдардың ретін қайта тексеріңіз.')

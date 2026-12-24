"""Single source of earned progress for Dashboard and Learning Progress."""
from contextlib import closing, nullcontext
from datetime import date, timedelta
import json
import uuid
from fastapi import HTTPException
from app.services import store
from app.services.catalog import CONTENT_ACTION, CONTENT_MODULE


def start(content_key):
    if content_key not in CONTENT_MODULE:
        raise HTTPException(404, 'Бұл модульдің оқу мазмұны әзірге қолжетімсіз.')
    token, now = uuid.uuid4().hex, store.timestamp()
    with closing(store.connect()) as db, db:
        if content_key.startswith('lab:') and not db.execute('SELECT 1 FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?', (content_key[4:],)).fetchone():
            raise HTTPException(409, 'Алдымен зертханадағы тергеуді бастаңыз.')
        db.execute('INSERT INTO training_sessions(id,profile_id,content_key,started_at,last_seen) VALUES (?,current_profile_id(),?,?,?)', (token, content_key, now, now))
    return {'session_id': token}


def _tick(db, token, content_key=None, stop=False, active=None):
    row = db.execute('SELECT * FROM training_sessions WHERE id=? AND profile_id=current_profile_id()', (token,)).fetchone()
    if not row or (content_key and row['content_key'] != content_key):
        raise HTTPException(422, 'Оқу сеансы жарамсыз.')
    if row['closed']:
        if not stop:
            raise HTTPException(409, 'Оқу сеансы жабылған. Сабақты қайта ашыңыз.')
        return row['active_seconds']
    now = store.timestamp()
    # Heartbeats are sent while the training dialog is visible and focused.
    # A long hidden/idle gap is never counted as hours of training.
    delta = max(0, now - row['last_seen'])
    delta = delta if delta <= 20 and row['active'] else 0
    seconds = row['active_seconds'] + delta
    active = row['active'] if active is None else int(active)
    db.execute('UPDATE training_sessions SET last_seen=?,active_seconds=?,closed=?,active=? WHERE id=?', (now, seconds, int(stop), active, token))
    return seconds


def tick(token, stop=False, active=None):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        return {'active_seconds': round(_tick(db, token, stop=stop, active=active), 1)}


def submit(content_key, correct, token=None):
    now, day = store.timestamp(), store.today()
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        if token:
            _tick(db, token, content_key)
        db.execute('INSERT INTO attempts(profile_id,content_key,score,correct,created_at,local_day,session_id) VALUES (current_profile_id(),?,?,?,?,?,?)',
                   (content_key, 100 if correct else 0, int(correct), now, day, token))
        awarded = 0
        if correct:
            db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'training')", (content_key, now))
            key = 'lesson:firewall' if content_key == 'firewall' else 'mission:' + day
            amount = 80 if content_key == 'firewall' else 150
            result = db.execute('INSERT OR IGNORE INTO rewards VALUES (current_profile_id(),?,?,?,?)', (key, amount, day, now))
            awarded = amount if result.rowcount else 0
            p = json.loads(db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()['value'])
            if content_key == 'firewall':
                p['lesson_complete'] = True
            else:
                p['mission_date'] = day
            p['xp'] = db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=current_profile_id()').fetchone()[0]
            db.execute('UPDATE profile SET value=? WHERE id=current_profile_id()', (json.dumps(p),))
        return awarded


def summary(profile_id=None, connection=None):
    profile_id = store.profile_id(profile_id)
    with (nullcontext(connection) if connection is not None else closing(store.connect())) as db:
        if connection is None:
            db.execute('BEGIN')
        profile = json.loads(db.execute('SELECT value FROM profile WHERE id=?', (profile_id,)).fetchone()['value'])
        completed = {row['content_key'] for row in db.execute('SELECT content_key FROM completions WHERE profile_id=?', (profile_id,))}
        xp = db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=?', (profile_id,)).fetchone()[0]
        sessions = list(db.execute('SELECT content_key,SUM(active_seconds) AS seconds,COUNT(*) AS count FROM training_sessions WHERE profile_id=? GROUP BY content_key', (profile_id,)))
        seconds = {r['content_key']: round(r['seconds'], 1) for r in sessions}
        scores = {r['content_key']: dict(r) for r in db.execute('SELECT content_key,COUNT(*) AS attempts,AVG(score) AS average,MAX(score) AS best FROM attempts WHERE profile_id=? GROUP BY content_key', (profile_id,))}
        from app.services.activity import calendar
        streak=calendar(db,profile_id)['current']
        correct_count = db.execute('SELECT COUNT(*) FROM attempts WHERE profile_id=? AND correct=1', (profile_id,)).fetchone()[0]
        lab_summaries=[]
        for row in db.execute('SELECT * FROM labs ORDER BY position'):
            lab=json.loads(row['value'])
            if lab.get('archived'):continue
            step_count=sum(k.startswith('lab:'+lab['id']+':') for k in completed)
            if lab['id']=='password-forge':
                from app.services.lab02_progress import cases_completed
                run=db.execute('SELECT state FROM lab_runs WHERE profile_id=? AND lab_id=?', (profile_id, lab['id'])).fetchone()
                step_count=cases_completed(json.loads(run['state'])) if run else 0
                lab['available']=True
            lab_summaries.append(dict(id=lab['id'], title=lab['title'], module=lab['module'], available=lab['available'],
                                      progress=round(step_count/3*100), completed_challenges=step_count, total_challenges=3,
                                      finished='lab:'+lab['id'] in completed,
                                      duration_seconds=seconds.get('lab:'+lab['id'])))
        lab_complete=sum(l['finished'] for l in lab_summaries)
        from app.services.learning import curriculum_state
        _, course = curriculum_state(db,profile_id)
        course_progress = {module['id']:module['progress'] for module in course}
        modules = []
        for row in db.execute('SELECT * FROM modules ORDER BY position'):
            m = dict(row)
            key = m['content_key']
            m.update(available=key is not None, progress=100 if key in completed else 0,
                     status='completed' if key in completed else ('in_progress' if key in seconds else ('not_started' if key else 'unavailable')),
                     action=CONTENT_ACTION.get(key), duration_seconds=seconds.get(key),
                     best_score=scores.get(key, {}).get('best'), attempts=scores.get(key, {}).get('attempts', 0))
            available_labs=[l for l in lab_summaries if l['module']==m['id'] and l['available']]
            if available_labs:
                m['lab_id']=available_labs[0]['id']
                m['progress']=max(m['progress'],max(l['progress'] for l in available_labs))
                if m['progress']==100:m['status']='completed'
                elif any(l['completed_challenges'] or l['duration_seconds'] is not None for l in available_labs):m['status']='in_progress'
                lab_times=[l['duration_seconds'] for l in available_labs if l['duration_seconds'] is not None]
                if lab_times:m['duration_seconds']=round((m['duration_seconds'] or 0)+sum(lab_times),1)
                for lab in available_labs:
                    for attempt_key,values in scores.items():
                        if attempt_key.startswith('lab:'+lab['id']+':'):
                            m['attempts']+=values['attempts']
                            m['best_score']=max(m['best_score'] or 0,values['best'])
            if m['id'] in course_progress:
                # Preserve every prior verified module result. New readings contribute to
                # the same module record without resetting older completion criteria.
                m['progress'] = max(m['progress'], course_progress[m['id']])
                m['available'] = True
                if not m['action']: m['action'] = 'learning:'+m['id']
                if m['progress']==100: m['status']='completed'
                elif m['progress']>0: m['status']='in_progress'
                elif m['status']=='unavailable': m['status']='not_started'
                reading_times=[v for k,v in seconds.items() if k.startswith('path:'+m['id']+':')]
                if reading_times: m['duration_seconds']=round((m['duration_seconds'] or 0)+sum(reading_times),1)
            modules.append(m)
        scenario = dict(db.execute("SELECT COUNT(*) AS attempts,AVG(score) AS average,MAX(score) AS best FROM attempts WHERE profile_id=? AND (content_key='phishing' OR content_key LIKE 'lab:%' OR content_key LIKE 'mission-os:%')", (profile_id,)).fetchone())
        return {'profile': profile, 'xp': xp, 'streak': streak, 'level': 1 + xp // 500,
                'modules': modules, 'completed_keys': sorted(completed),
                'completed_modules': sum(m['progress'] == 100 for m in modules),
                'overall': round(sum(m['progress'] for m in modules) / len(modules)),
                'lesson_progress': 100 if 'firewall' in completed else 0,
                'scenario_attempts': scenario['attempts'], 'completed_scenarios': int('phishing' in completed)+lab_complete+sum(k.startswith('mission-os:') for k in completed),
                'average_score': round(scenario['average'] or 0, 1), 'best_score': scenario['best'] or 0,
                'has_scenario_scores': bool(scenario['attempts']), 'lab_seconds': seconds.get('firewall', 0),
                'scenario_seconds': seconds.get('phishing', 0)+sum(v for k,v in seconds.items() if k.startswith(('lab:','mission-os:'))), 'correct_count': correct_count,
                'lab_summaries':lab_summaries,'completed_labs':lab_complete,'lab_total':len(lab_summaries),
                'completed_lab_challenges':sum(l['completed_challenges'] for l in lab_summaries),
                'mission_complete': db.execute("SELECT 1 FROM rewards WHERE profile_id=? AND (reward_key=? OR (reward_key LIKE 'mission-os:%' AND local_day=?))", (profile_id, 'mission:' + store.today(),store.today())).fetchone() is not None}


def reports(limit=100):
    with closing(store.connect()) as db:
        rows = db.execute('''SELECT a.id,a.score,a.correct,a.created_at,a.content_key,m.title,m.code
            FROM attempts a LEFT JOIN modules m ON m.content_key=a.content_key
            WHERE a.profile_id=current_profile_id() ORDER BY a.id DESC LIMIT ?''', (limit,))
        result=[dict(r) for r in rows]
        lab_map={r['id']:json.loads(r['value']) for r in db.execute('SELECT id,value FROM labs')}
        for row in result:
            if row['content_key'].startswith('mission-os:'):
                from app.services.mission_catalog import BY_ID
                mission=BY_ID.get(row['content_key'][11:],{})
                row['title']=mission.get('title','Миссия')
                row['code']='OS'
            if not row['title'] and row['content_key'].startswith('lab:'):
                lab=lab_map.get(row['content_key'].split(':')[1],{})
                row['title']=lab.get('title','Зертхана')
                row['code']=lab.get('code','LAB')
        return {'reports': result, 'limit': limit}

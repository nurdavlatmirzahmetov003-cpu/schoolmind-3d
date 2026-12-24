"""LAB-02 account investigation. All devices and operations are simulation data."""

import json
from contextlib import closing
from uuid import uuid4

from fastapi import HTTPException

from app.services import lab02_progress, store


LAB_ID = lab02_progress.LAB_ID
CASE_KEY = 'device_case'
DEVICES = (
    {'id': 'laptop', 'kind': 'laptop', 'name': 'Windows ноутбугі', 'client': 'Windows · Chrome',
     'system': 'Windows 11', 'browser': 'Chrome', 'recognition': 'current',
     'city': 'Алматы', 'day': 'Бүгін', 'time': '09:12', 'last_seen': '09:31'},
    {'id': 'android', 'kind': 'phone', 'name': 'Android құрылғысы', 'client': 'Android · Chrome',
     'system': 'Android', 'browser': 'Chrome', 'recognition': 'unknown',
     'city': 'Астана', 'day': 'Бүгін', 'time': '09:19', 'last_seen': '09:24'},
    {'id': 'office', 'kind': 'monitor', 'name': 'Жұмыс компьютері', 'client': 'Windows · Edge',
     'system': 'Windows 10', 'browser': 'Edge', 'recognition': 'trusted',
     'city': 'Алматы', 'day': 'Кеше', 'time': '18:42', 'last_seen': '18:55'},
)
BY_ID = {device['id']: device for device in DEVICES}
ALERT = {'client': 'Android · Chrome', 'city': 'Астана', 'time': '09:19',
         'device': 'Android', 'browser': 'Chrome', 'entry_id': 'android'}
MATCH_FIELDS = ('client', 'city', 'time')
PASSWORD_PLANS = frozenset({'reuse', 'suffix', 'unique'})
INITIAL = dict(stage=1, alert_pinned=False, entry=None, hypothesis=None, reason='',
               inspected=None, revoked=False, password_plan=None, completed=False)


def _read(db):
    return db.execute(
        'SELECT id,state FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?', (LAB_ID,)
    ).fetchone()


def _case(data):
    return {**INITIAL, **data.get(CASE_KEY, {})}


def _response(case):
    return {
        'state': case, 'alert': ALERT, 'devices': DEVICES,
        'progress': 100 if case['completed'] else {1: 0, 2: 33, 3: 67}[case['stage']],
    }


def get_case():
    with closing(store.connect()) as db:
        row = _read(db)
        return _response(_case(json.loads(row['state'])) if row else INITIAL)


def _require(condition, message):
    if not condition:
        raise HTTPException(409, message)


def _apply(case, action, value, reason):
    stage = case['stage']
    if action == 'pin_alert':
        _require(stage == 1, 'Бұл дәлел салыстыру кезеңінде бекітіледі.')
        case['alert_pinned'] = True
    elif action == 'pin_entry':
        _require(stage == 1, 'Бұл дәлел салыстыру кезеңінде бекітіледі.')
        _require(value in BY_ID, 'Кіру журналынан бір жазбаны таңда.')
        case['entry'] = value
    elif action == 'clear':
        _require(stage == 1, 'Алғашқы салыстыру аяқталды.')
        case.update(alert_pinned=False, entry=None)
    elif action == 'compare':
        _require(case['alert_pinned'] and case['entry'], 'Хабарлама мен журналдан бір-бір дәлел бекіт.')
        selected = BY_ID[case['entry']]
        _require(all(selected[key] == ALERT[key] for key in MATCH_FIELDS),
                 'Құрылғыны, уақытты және қаланы салыстыр. Таңдалған жазба хабарламамен сәйкес келмейді.')
        _require(value == 'investigate',
                 'Деректердің сәйкес келуі құрылғының сенікі екенін растамайды. Сеансты тексеріп көр.')
        _require(len(reason) >= 8, 'Болжамыңның негізін қысқаша жаз.')
        case.update(stage=2, hypothesis=value, reason=reason)
    elif action == 'inspect':
        _require(stage == 2 and value in BY_ID, 'Тексеру үшін белсенді сеансты таңда.')
        case['inspected'] = value
    elif action == 'verify':
        _require(stage == 2 and case['inspected'] == case['entry'],
                 'Алдымен хабарламаға сәйкес келген сеанстың деректерін аш.')
        _require(value == 'unrecognized',
                 'Сеанс деректерін сенімді құрылғылармен салыстыр. Тізімде осы Android құрылғысы бар ма?')
        case['stage'] = 3
    elif action == 'revoke':
        _require(stage == 3 and value == case['inspected'], 'Расталған бөтен сеансты ғана жап.')
        case['revoked'] = True
    elif action == 'finish':
        _require(stage == 3 and case['revoked'], 'Алдымен бөтен сеансты жап.')
        _require(value in PASSWORD_PLANS, 'Екі аккаунтты қорғау әдісін таңда.')
        _require(value == 'unique',
                 'Бір құпиясөз тараса, екінші аккаунтқа да кіруі мүмкін. Әр сервиске бөлек құпиясөз таңда.')
        case.update(completed=True, password_plan=value)


def perform(action, value, reason):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row = _read(db)
        data = json.loads(row['state']) if row else {}
        case = _case(data)
        if case['completed']:
            return _response(case)
        if action == 'compare' and case['stage'] >= 2 or action == 'verify' and case['stage'] >= 3:
            return _response(case)
        before = case.copy()
        _apply(case, action, value, reason.strip())
        if case == before:
            return _response(case)
        data[CASE_KEY] = case
        state = json.dumps(data, ensure_ascii=False)
        now = store.timestamp()
        if row:
            run_id = row['id']
            db.execute('UPDATE lab_runs SET state=? WHERE id=?', (state, run_id))
        else:
            run_id = uuid4().hex
            db.execute(
                'INSERT INTO lab_runs(id,profile_id,lab_id,state,started_at) VALUES (?,current_profile_id(),?,?,?)',
                (run_id, LAB_ID, state, now),
            )
        db.execute(
            'INSERT INTO lab_events(run_id,kind,value,correct,created_at) VALUES (?,?,?,?,?)',
            (run_id, 'device-case:' + action, json.dumps(value), 1, now),
        )
        if case['completed']:
            lab02_progress.finish_if_ready(db, run_id, data)
        return _response(case)

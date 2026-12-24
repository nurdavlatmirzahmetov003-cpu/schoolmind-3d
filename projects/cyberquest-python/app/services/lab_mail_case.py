"""Local-only mailbox and evidence workflow for LAB-02."""

import json
from contextlib import closing
from uuid import uuid4

from fastapi import HTTPException

from app.services import lab02_progress, store


LAB_ID = lab02_progress.LAB_ID
CASE_KEY = 'mail_case'
DIRECTORY = (
    {'id': 'academy', 'name': 'Академия аккаунттары',
     'from': 'identity.academy.example', 'reply_to': 'support.academy.example',
     'link': 'accounts.academy.example'},
    {'id': 'campus', 'name': 'Академия бөлімдері',
     'from': 'campus.academy.example', 'reply_to': 'campus.academy.example',
     'link': 'campus.academy.example'},
)
RECORDS = {record['id']: record for record in DIRECTORY}
FIELDS = ('from', 'reply_to', 'link')
INCIDENT = 'CQ-2194'
MESSAGES = (
    {'id': 'CQ-2196', 'name': 'Оқу бөлімі', 'from': 'courses@campus.academy.example',
     'reply_to': 'courses@campus.academy.example', 'link': 'campus.academy.example/schedule',
     'subject': 'Сәрсенбі күнгі зертхана кестесі', 'time': '09:46', 'date': 'Бүгін',
     'preview': 'Топтарға бөліну кестесі жаңартылды.',
     'body': ['Сәлем!', 'Сәрсенбі күнгі зертхана кестесі жаңарды.',
              'Өз тобыңды оқу порталындағы сабақ кестесінен көре аласың.'],
     'link_label': 'Сабақ кестесін көру', 'record': 'campus', 'color': 'indigo', 'size_kb': 48},
    {'id': INCIDENT, 'name': 'Аккаунт қызметі', 'from': 'notice@identity.academy.example',
     'reply_to': 'queue@access-desk.example', 'link': 'account-review.example/request',
     'subject': 'Аккаунтты қалпына келтіру сұрауы', 'time': '09:31', 'date': 'Бүгін',
     'preview': 'Поштаға кіруді қалпына келтіру сұрауы тіркелді.',
     'body': ['Поштаға кіруді қалпына келтіру сұрауы тіркелгені хабарланды.',
              'Хатта сұрау деректерін жеке бет арқылы тексеру ұсынылған.'],
     'link_label': 'Сұрау деректерін көру', 'record': 'academy', 'color': 'violet'},
    {'id': 'CQ-2191', 'name': 'NEXO · Тәлімгер', 'from': 'mentor@campus.academy.example',
     'reply_to': 'mentor@campus.academy.example', 'link': 'campus.academy.example/notes',
     'subject': 'Зертханаға дайындық', 'time': '08:58', 'date': 'Бүгін',
     'preview': 'Хаттың көрсетілетін атауы мен нақты мекенжайын ажырат.',
     'body': ['Бүгін поштадағы қалпына келтіру туралы хабарды зерттейсің.',
              'Алдымен нақты жіберуші мекенжайын аш. Жауап мекенжайы мен батырманың доменін ресми анықтамалықтағы жазбамен салыстыр.'],
     'link_label': 'Оқу жазбасын көру', 'record': 'campus', 'color': 'cyan'},
    {'id': 'CQ-2185', 'name': 'Аккаунт қызметі', 'from': 'notice@identity.academy.example',
     'reply_to': 'help@support.academy.example', 'link': 'accounts.academy.example/activity',
     'subject': 'Аккаунт қызметі туралы апталық шолу', 'time': '17:12', 'date': 'Кеше',
     'preview': 'Апта бойғы кіру тарихы оқу порталында қолжетімді.',
     'body': ['Апта бойғы кіру тарихы дайын.',
              'Оны ресми оқу порталындағы «Аккаунт белсенділігі» бөлімінен қарауға болады.'],
     'link_label': 'Кіру тарихын көру', 'record': 'academy', 'color': 'emerald'},
    {'id': 'CQ-2178', 'name': 'Академия кітапханасы', 'from': 'library@campus.academy.example',
     'reply_to': 'library@campus.academy.example', 'link': 'campus.academy.example/library',
     'subject': 'Құпиясөздер туралы жаңа оқу материалы', 'time': '15:40', 'date': 'Кеше',
     'preview': 'Кітапханаға аутентификация жөніндегі нұсқаулық қосылды.',
     'body': ['Аутентификация және аккаунтты қалпына келтіру туралы оқу материалы жаңартылды.'],
     'link_label': 'Материалдар бөлімін көру', 'record': 'campus', 'color': 'indigo'},
)
BY_ID = {message['id']: message for message in MESSAGES}
PUBLIC_MESSAGES = [{k: v for k, v in msg.items() if k not in ('reply_to', 'link', 'record')}
                   for msg in MESSAGES]
LOCAL_RECIPIENTS = {'mentor': 'NEXO · Тәлімгер', 'support': 'Академияның оқу қолдауы'}


def _read(db):
    return db.execute(
        'SELECT id,state FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?',
        (LAB_ID,),
    ).fetchone()


def _require(condition, message):
    if not condition:
        raise HTTPException(409, message)


def _status(case):
    if case.get('report'):
        return 100
    entry = case.get('messages', {}).get(INCIDENT, {})
    if entry.get('verified'):
        return 90
    if pins := entry.get('pins'):
        return 55 + 10 * len(pins)
    if entry.get('record'):
        return 50
    if entry.get('headers') or entry.get('destination'):
        return 25
    return 0


def _response(data):
    case = data.get(CASE_KEY, {})
    completed = bool(case.get('report'))
    return {'state': case, 'progress': _status(case), 'completed': completed,
            'lab_completed': lab02_progress.cases_completed(data)}


def get_case():
    with closing(store.connect()) as db:
        row = _read(db)
        data = json.loads(row['state']) if row else {}
    sample = MESSAGES[0]
    return {**_response(data), 'mailbox': PUBLIC_MESSAGES, 'directory': DIRECTORY,
            'recipients': LOCAL_RECIPIENTS,
            'sample': {'id': sample['id'], 'record': sample['record'],
                       'from': sample['from'], 'reply_to': sample['reply_to'],
                       'link': sample['link'], 'matches': _comparison(sample, RECORDS[sample['record']])}}


def _observed(message):
    return {
        'from': message['from'].partition('@')[2],
        'reply_to': message['reply_to'].partition('@')[2],
        'link': message['link'].partition('/')[0],
    }


def _comparison(message, record):
    return {key: _observed(message)[key] == record[key] for key in FIELDS}


def _apply(case, message, action, value, reason):
    entry = case.setdefault('messages', {}).setdefault(message['id'], {})
    if action == 'read':
        entry['read'] = value != 'unread'
    elif action == 'star':
        entry['starred'] = value == 'on'
    elif action == 'archive':
        _require(not entry.get('reported'), 'Жіберілген есеп карантинде сақталады.')
        entry['archived'] = value == 'on'
    elif action == 'trash':
        _require(not entry.get('reported'), 'Есебі бар хат карантинде сақталады.')
        entry['trashed'] = value == 'on'
    elif action == 'headers':
        entry['headers'] = {'from': message['from'], 'reply_to': message['reply_to']}
    elif action == 'destination':
        entry['destination'] = {'host': _observed(message)['link'], 'path': '/' + message['link'].partition('/')[2]}
    elif action == 'scan':
        _require(not entry.get('reported'), 'Бұл талдау қорытынды есепте сақталған.')
        _require(entry.get('headers') and entry.get('destination'),
                 'Сканерлеу үшін хат тақырыптары мен сілтеме бағытын аш.')
        _require(value in RECORDS, 'Ресми анықтамалықтан тиісті жазбаны таңда.')
        if entry.get('record') != value:
            entry.update(record=value, matches=_comparison(message, RECORDS[value]), pins=[], verified=False)
    elif action == 'pin':
        _require(entry.get('record') and value in FIELDS, 'Алдымен салыстыруды орында.')
        _require(not entry.get('reported'), 'Есепке тіркелген дәлелдер сақталған.')
        pins = entry.setdefault('pins', [])
        if value in pins:
            pins.remove(value)
            entry['verified'] = False
            entry.pop('portal_result', None)
        else:
            pins.append(value)
    elif action == 'verify':
        _require(not entry.get('reported'), 'Ресми тексерудің нәтижесі есепте сақталған.')
        _require(message['record'] == 'academy' and entry.get('record') == 'academy',
                 'Аккаунт қызметі үшін академия аккаунттарының ресми жазбасын пайдалан.')
        _require(set(entry.get('pins', [])) == set(FIELDS), 'Алдымен үш салыстыру нәтижесін дәлелдерге бекіт.')
        entry['verified'] = True
        entry['portal_result'] = ('Бұл хатқа сәйкес қалпына келтіру сұрауы тіркелмеген.'
                                  if message['id'] == INCIDENT else
                                  'Бұл хат аккаунт белсенділігінің апталық шолуына қатысты.')
    elif action == 'report':
        if case.get('report') and entry.get('reported'):
            return
        _require(entry.get('verified') and set(entry.get('pins', [])) == set(FIELDS),
                 'Есепке үш дәлел мен ресми порталдан тексеру нәтижесі қажет.')
        _require(message['id'] == INCIDENT, 'Ресми портал бұл хаттан сәйкессіздік таппады.')
        _require(len(reason) >= 20, 'Нақты байқаған белгілерді кемі 20 таңбамен жаз.')
        entry['reported'] = True
        case['report'] = {'message_id': message['id'], 'reason': reason,
                          'evidence': {field: _observed(message)[field] for field in FIELDS},
                          'portal_result': entry['portal_result']}


def _change_case(mutate, event, event_value):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row = _read(db)
        data = json.loads(row['state']) if row else {}
        case = data.setdefault(CASE_KEY, {})
        before = json.dumps(case, ensure_ascii=False)
        mutate(case)
        if json.dumps(case, ensure_ascii=False) == before:
            return _response(data)
        now = store.timestamp()
        state = json.dumps(data, ensure_ascii=False)
        if row:
            run_id = row['id']
            db.execute('UPDATE lab_runs SET state=? WHERE id=?', (state, run_id))
        else:
            run_id = uuid4().hex
            db.execute('INSERT INTO lab_runs(id,profile_id,lab_id,state,started_at) VALUES (?,current_profile_id(),?,?,?)',
                       (run_id, LAB_ID, state, now))
        db.execute('INSERT INTO lab_events(run_id,kind,value,correct,created_at) VALUES (?,?,?,?,?)',
                   (run_id, 'mail-case:' + event, json.dumps(event_value), 1, now))
        if event == 'report':
            lab02_progress.finish_if_ready(db, run_id, data)
        return _response(data)


def perform(action, message_id, value, reason):
    message = BY_ID.get(message_id)
    if not message:
        raise HTTPException(404, 'Хат табылмады.')
    return _change_case(lambda case: _apply(case, message, action, value, reason.strip()),
                        action, {'message': message_id, 'value': value})


def compose(action, recipient, subject, body):
    _require(recipient in LOCAL_RECIPIENTS or not recipient, 'Оқу поштасындағы алушыны таңдаңыз.')
    subject, body = subject.strip(), body.strip()
    if action == 'send':
        _require(recipient and subject and body, 'Алушыны таңдап, хаттың тақырыбы мен мәтінін толтырыңыз.')

    def mutate(case):
        if action == 'discard':
            case.pop('draft', None)
        elif action == 'save':
            case['draft'] = {'recipient': recipient, 'subject': subject, 'body': body}
        else:
            sent = case.setdefault('sent', [])
            _require(len(sent) < 40, 'Оқу поштасында 40 жіберілген хат сақталады.')
            sent.insert(0, {'id': 'OUT-' + uuid4().hex[:12], 'recipient': recipient,
                            'subject': subject, 'body': body})
            case.pop('draft', None)

    return _change_case(mutate, 'compose-' + action, {'recipient': recipient})

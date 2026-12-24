"""Profile-scoped LAB-02 simulation for enrollment and session containment."""

from contextlib import closing
from uuid import uuid4
from hashlib import sha1, sha256
import hmac
import json
import secrets
import time

from fastapi import HTTPException

from app.services import lab02_progress, lab_device_case, store


LAB_ID = lab02_progress.LAB_ID
CASE_KEY = 'sessions_case'
INITIAL = {
    'stage': 1, 'session_evidence': False, 'mfa_evidence': False, 'inspected': None,
    'reviewed_mfa': False, 'note': '', 'enabled': False, 'backup_saved': False,
    'revoked': False, 'completed': False,
}
DEVICES = tuple({
    **device, 'system': 'Android 14' if device['id'] == 'android' else device['system'],
} for device in lab_device_case.DEVICES)


def _require(condition, message):
    if not condition:
        raise HTTPException(409, message)


def _token(secret, period):
    digest = hmac.new(bytes.fromhex(secret), period.to_bytes(8, 'big'), sha1).digest()
    offset = digest[-1] & 15
    value = int.from_bytes(digest[offset:offset + 4], 'big') & 0x7fffffff
    return f'{value % 1000000:06d}'


def _backup_codes(secret):
    digits = hmac.new(bytes.fromhex(secret), b'cq-lab02-training-backup', sha256).hexdigest().upper()
    return [digits[i:i + 4] + '-' + digits[i + 4:i + 8] for i in range(0, 32, 8)]


def _response(data, case, *, show_backup=False, awarded_xp=0):
    stage = case['stage']
    secret = case.get('seed')
    now = time.time()
    token = None
    if secret and not case['completed']:
        period = int(now) // 30
        token = {'code': _token(secret, period), 'remaining': (period + 1) * 30 - now}
    return {
        'unlocked': True,
        'lab_completed': lab02_progress.cases_completed(data),
        'state': {key: case[key] for key in INITIAL},
        'devices': DEVICES,
        'token': token,
        'backup_codes': _backup_codes(secret) if show_backup and secret else None,
        'progress': 100 if case['completed'] else {1: 0, 2: 33, 3: 67}[stage],
        'completed': case['completed'],
        'reward_xp': lab02_progress.REWARD_XP,
        'awarded_xp': awarded_xp,
    }


def get_case():
    with closing(store.connect()) as db:
        row = lab_device_case._read(db)
    data = json.loads(row['state']) if row else {}
    return _response(data, {**INITIAL, **data.get(CASE_KEY, {})})


def _review(case, action, value, note, actions):
    if action == 'inspect':
        _require(value in lab_device_case.BY_ID, 'Тізімнен құрылғыны таңда.')
        case['inspected'] = value
    elif action == 'inspect_mfa':
        case['reviewed_mfa'] = True
    elif action == 'pin_session':
        _require(case['inspected'] == lab_device_case.ALERT['entry_id'],
                 'Кіру журналындағы бейтаныс құрылғының деректерін аш.')
        case['session_evidence'] = True
    elif action == 'pin_mfa':
        _require(case['reviewed_mfa'], 'Әуелі 2FA параметрлерін ашып, қорғаныс күйін тексер.')
        case['mfa_evidence'] = True
    elif action == 'advance':
        _require(case['session_evidence'] and case['mfa_evidence'], 'Алдымен екі дәлелді бекіт.')
        _require(set(actions) == {'revoke', 'enable'}, 'Қорғау жоспарына екі әрекетті де қос.')
        _require(len(note) >= 10, 'Тергеу жазбасына байқағаныңды кемінде 10 таңбамен енгіз.')
        case.update(stage=2, note=note)
    else:
        _require(False, 'Бұл әрекет келесі кезеңде қолжетімді.')


def _enroll(case, action, value):
    if action == 'enroll':
        case.setdefault('seed', secrets.token_hex(20))
    elif action == 'verify':
        secret = case.get('seed')
        _require(secret, 'Алдымен аутентификаторды іске қос.')
        step = int(time.time()) // 30
        _require(value.isascii() and len(value) == 6 and value.isdecimal()
                 and any(hmac.compare_digest(value, _token(secret, period)) for period in (step, step - 1)),
                 'Телефондағы алты таңбалы кодты қарап, қайта енгіз.')
        case['enabled'] = True
    elif action == 'backup':
        _require(case['enabled'], 'Алдымен телефондағы кодпен 2FA-ны раста.')
        case['backup_opened'] = True
    elif action == 'save_backup':
        _require(case.get('backup_opened'), 'Алдымен резервтік кодтарды аш.')
        case['backup_saved'] = True
    elif action == 'advance':
        _require(case['enabled'] and case['backup_saved'], '2FA-ны раста және резервтік кодтарды сақта.')
        case['stage'] = 3
    else:
        _require(False, 'Бұл әрекет 2FA қосылғаннан кейін қолжетімді.')


def _contain(case, action, value):
    if action == 'revoke':
        _require(value == lab_device_case.ALERT['entry_id'], 'Тек бейтаныс сеансты таңда.')
        case['revoked'] = True
    elif action == 'advance':
        _require(case['revoked'], 'Алдымен бейтаныс сеансты аяқта.')
        case['completed'] = True
    elif action == 'backup':
        _require(case['backup_saved'], 'Резервтік кодтарды 2FA баптау кезінде сақта.')
    else:
        _require(False, 'Бұл кезеңде сеансты аяқтау керек.')


def perform(action, value, note, actions):
    from app.services import labs

    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row = lab_device_case._read(db)
        data = json.loads(row['state']) if row else {}
        case = {**INITIAL, **data.get(CASE_KEY, {})}
        if case['completed']:
            return _response(data, case)
        before = case.copy()
        if case['stage'] == 1:
            _review(case, action, value, note.strip(), actions)
        elif case['stage'] == 2:
            _enroll(case, action, value.strip())
        else:
            _contain(case, action, value)
        awarded_xp = 0
        if case != before:
            data[CASE_KEY] = case
            saved_state = json.dumps(data, ensure_ascii=False)
            if row:
                run_id = row['id']
                db.execute('UPDATE lab_runs SET state=? WHERE id=?', (saved_state, run_id))
            else:
                run_id = uuid4().hex
                db.execute('INSERT INTO lab_runs(id,profile_id,lab_id,state,started_at) VALUES (?,current_profile_id(),?,?,?)',
                           (run_id, LAB_ID, saved_state, store.timestamp()))
            safe_value = value if action in ('inspect', 'revoke') else ''
            labs._event(db, {'id': run_id}, 'sessions-case:' + action, safe_value, True)
            if case['completed']:
                awarded_xp = lab02_progress.finish_if_ready(db, run_id, data)
        return _response(data, case, show_backup=action == 'backup', awarded_xp=awarded_xp)

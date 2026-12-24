"""Beginner phishing scenario. All calls, messages, and bank records are local fixtures."""
from contextlib import closing

from fastapi import HTTPException

from app.services import labs, progress, store
from app.services.lab_catalog import CHALLENGES


CASE_SUMMARY = (
    'Telegram-да өзін Kaspi қызметкері деп таныстырған аккаунт растау кодын '
    'сұрап, жалған сілтеме жіберді. Қоңырау банк қолданбасының тарихында '
    'көрінбеді. Аккаунт бұғатталып, алаяқтық туралы оқу шағымы жіберілді.'
)
VERIFICATION = {'message', 'sender', 'link', 'bank'}
CHECKS = {'read': 'message', 'sender': 'sender', 'link': 'link', 'verify': 'bank',
          'block': 'blocked', 'report': 'reported'}


def initial_case():
    return {'call': 'ringing', 'checks': []}


def completed(case):
    checks = set(case['checks'])
    return (case['call'] in {'ended', 'declined'}, VERIFICATION <= checks, 'reported' in checks)


def advance(case, action):
    call = case['call']
    if action in {'answer', 'decline'}:
        if call != 'ringing':
            return False
        case['call'] = 'connected' if action == 'answer' else 'declined'
        return True
    if action == 'hangup':
        if call != 'connected':
            return False
        case['call'] = 'ended'
        return True

    checks = set(case['checks'])
    check = CHECKS[action]
    if check in checks:
        return False
    if call not in {'ended', 'declined'}:
        raise HTTPException(409, 'Алдымен қоңырауды аяқтаңыз немесе қабылдамаңыз.')
    if action != 'read' and 'message' not in checks:
        raise HTTPException(409, 'Алдымен Telegram-дағы хабарламаны ашыңыз.')
    if action == 'report' and not (VERIFICATION | {'blocked'}) <= checks:
        raise HTTPException(409, 'Хабарламаны, жіберушіні, сілтемені және банк тарихын тексеріп, аккаунтты бұғаттаңыз.')
    case['checks'].append(check)
    return True


def perform(lab_id, action, session_id=None):
    if lab_id != labs.PLAYABLE:
        raise HTTPException(404, 'Оқу сценарийі табылмады.')
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row, state = labs._run(db, lab_id)
        case = state.setdefault('social_case', initial_case())
        previous = completed(case)
        if not advance(case, action):
            return {'case': case, 'xp': 0}
        if session_id:
            progress._tick(db, session_id, 'lab:' + lab_id)
        xp = 0
        for definition, was_done, is_done in zip(CHALLENGES, previous, completed(case)):
            if is_done and not was_done:
                xp += labs._award_stage(db, 'lab:' + lab_id + ':' + definition['id'], definition['xp'])
        if action == 'report':
            case['summary'] = CASE_SUMMARY
            if row['finished_at'] is None:
                state['report'] = CASE_SUMMARY
                db.execute('UPDATE lab_runs SET finished_at=?,score=? WHERE id=?', (store.timestamp(), 100, row['id']))
                db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'lab')",
                           ('lab:' + lab_id, store.timestamp()))
        if xp:
            labs._sync_profile_xp(db)
        labs._event(db, row, 'telegram:' + action, action, True)
        labs._save(db, row, state)
        return {'case': case, 'xp': xp}


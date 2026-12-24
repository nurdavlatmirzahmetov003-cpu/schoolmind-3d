from contextlib import closing

from fastapi import HTTPException

from app.services import labs, progress, store
from app.services.lab_catalog import CHALLENGES


# The reward slots are shared with previous versions of LAB-01.
CASES = {
    'bank': (
        CHALLENGES[0], 'report',
        {'inspect': (), 'compare': ('inspect',), 'no_match': ('compare',), 'report': ('no_match',)},
        {
            'preview': 'SMS-тегі бет төлемді қайтару үшін карта деректерін сұрап тұр. Оны жауып, банк қолданбасын өзіңіз ашыңыз.',
            'match': 'SMS-тегі сома 8 900 ₸. Төлемдер тарихындағы сомаларды қайта қарап шығыңыз.',
        },
    ),
    'call': (
        CHALLENGES[1], 'block',
        {'answer': (), 'decline': (), 'hangup': ('answer',), 'callback': ('decline|hangup',), 'block': ('callback',)},
        {'share': 'Кодты айтсаңыз, басқа адам оны пайдалана алады. Кодты бермей, қоңырауды аяқтаңыз.'},
    ),
    'telegram': (
        CHALLENGES[2], 'report',
        {'profile': (), 'verify': ('profile',), 'block': ('verify',), 'report': ('block',)},
        {'send': 'Ақша жібермес бұрын, бұрын сөйлескен чатыңыздан танысыңыздың өзіне жазыңыз.'},
    ),
}
SUMMARY = 'Жалған SMS, код сұраған қоңырау және таныстың атын жамылған Telegram аккаунты тексерілді.'


def perform(lab_id, case_id, action, session_id=None):
    if lab_id != labs.PLAYABLE or case_id not in CASES:
        raise HTTPException(404, 'Оқу ісі табылмады.')
    definition, final, steps, practice = CASES[case_id]
    if action != 'restart' and action not in steps and action not in practice:
        raise HTTPException(422, 'Бұл әрекет осы іске жатпайды.')

    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row, state = labs._run(db, lab_id)
        decisions = state.setdefault('case_files', {})
        replays = state.setdefault('case_replays', {})
        performed = replays.get(case_id, decisions.get(case_id, []))
        if action == 'restart':
            if final not in performed:
                raise HTTPException(409, 'Қайталау үшін алдымен істі аяқтаңыз.')
            replays[case_id] = []
            labs._event(db, row, 'case:' + case_id + ':restart', action, True)
            labs._save(db, row, state)
            return {'xp': 0, 'case_files': decisions}
        if final in performed or action in performed:
            return {'xp': 0, 'case_files': decisions}
        if case_id == 'call' and (
            action == 'answer' and 'decline' in performed or
            action == 'decline' and 'answer' in performed
        ):
            raise HTTPException(409, 'Қоңыраудың күйі өзгерді. Ағымдағы әрекетті таңдаңыз.')

        if action in practice:
            if case_id == 'call' and ('answer' not in performed or 'hangup' in performed):
                raise HTTPException(409, 'Қоңырау белсенді емес.')
            if case_id == 'bank' and action == 'match' and 'compare' not in performed:
                raise HTTPException(409, 'Алдымен төлемдер тарихын ашыңыз.')
            labs._event(db, row, 'case:' + case_id + ':' + action, action, False)
            return {'xp': 0, 'case_files': decisions, 'feedback': practice[action]}

        for requirement in steps[action]:
            if not any(choice in performed for choice in requirement.split('|')):
                raise HTTPException(409, 'Істегі көрсетілген алдыңғы әрекетті орындаңыз.')
        if session_id:
            progress._tick(db, session_id, 'lab:' + lab_id)
        performed.append(action)
        if case_id not in replays:
            decisions[case_id] = performed
        labs._event(db, row, 'case:' + case_id + ':' + action, action, True)
        xp = 0
        if action == final:
            xp = labs._award_stage(db, 'lab:' + lab_id + ':' + definition['id'], definition['xp'])
            if xp:
                labs._sync_profile_xp(db)
            if all(last in decisions.get(key, []) for key, (_, last, _, _) in CASES.items()) and row['finished_at'] is None:
                state['report'] = state.get('report') or SUMMARY
                db.execute('UPDATE lab_runs SET finished_at=?, score=? WHERE id=?', (store.timestamp(), 100, row['id']))
                db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'lab')",
                           ('lab:' + lab_id, store.timestamp()))
        labs._save(db, row, state)
        return {'xp': xp, 'case_files': decisions}

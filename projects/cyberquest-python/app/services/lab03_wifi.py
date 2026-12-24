"""Local evidence-based investigation with a fixed set of training networks."""
from contextlib import closing
import json
import uuid

from fastapi import HTTPException

from app.services import labs, store

LAB_ID = 'network-bastion'
REWARD_XP = 150
EVIDENCE = ('ssid', 'encryption', 'properties')
NETWORKS = (
    dict(id='home5', ssid='HomeNet_5G', encryption='WPA3-Personal', frequency='5 ГГц',
         standard='Wi-Fi 6 (802.11ax)', ip='192.168.0.105', signal=89),
    dict(id='home24', ssid='HomeNet_2.4G', encryption='WPA2-Personal', frequency='2.4 ГГц',
         standard='Wi-Fi 4 (802.11n)', ip='192.168.0.121', signal=76),
    dict(id='office', ssid='OfficeNet', encryption='WPA2-Personal', frequency='5 ГГц',
         standard='Wi-Fi 5 (802.11ac)', ip='192.168.1.106', signal=71),
    dict(id='cafe', ssid='Free_WiFi_Cafe', encryption='Жоқ (ашық)', frequency='2.4 ГГц',
         standard='Wi-Fi 4 (802.11n)', ip='192.168.2.110', signal=59),
    dict(id='guest', ssid='Guest_Hotel', encryption='WPA2-Personal', frequency='2.4 ГГц',
         standard='Wi-Fi 4 (802.11n)', ip='192.168.3.115', signal=44),
)
IDS = {network['id'] for network in NETWORKS}


def _load(db):
    row = db.execute(
        'SELECT * FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?', (LAB_ID,)
    ).fetchone()
    state = json.loads(row['state']) if row else {}
    case = state.setdefault('wifi_case', dict(
        scanned=False, selected='home5', inspected=[], compared={}, evidence={}, note='', completed=False
    ))
    return row, state, case


def get_case():
    with closing(store.connect()) as db:
        _, _, case = _load(db)
        return dict(networks=NETWORKS, state=case, reward_xp=REWARD_XP)


def perform(action, value, note):
    with closing(store.connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        row, state, case = _load(db)
        if case['completed']:
            return dict(state=case, awarded=0)
        selected = case['selected']
        error = None
        if action == 'scan':
            case['scanned'] = True
        elif not case['scanned']:
            error = 'Алдымен желілерді жаңарту батырмасымен сканерле.'
        elif action == 'inspect' and value in IDS:
            case['selected'] = value
            if value not in case['inspected']:
                case['inspected'].append(value)
        elif selected not in case['inspected']:
            error = 'Қасиеттерін зерттеу үшін желіні таңда.'
        elif action == 'compare' and value in IDS and value != selected:
            case['compared'][selected] = value
        elif action == 'pin' and value in EVIDENCE:
            pins = case['evidence'].setdefault(selected, [])
            if value not in pins:
                pins.append(value)
        elif action == 'finish':
            note = note.strip()
            if selected not in case['compared']:
                error = 'Таңдаған желіңді кемінде бір басқа желімен салыстыр.'
            elif len(case['evidence'].get(selected, [])) != len(EVIDENCE):
                error = 'Таңдаған желіңнің үш дәлелін бекіт.'
            elif len(note) < 20:
                error = 'Таңдауыңды кемінде 20 таңбамен түсіндір.'
            elif selected != 'home5':
                error = 'Бұл желі кітапхананың тіркелген оқу желісіне сәйкес келмейді. Windows параметрлеріндегі желі профилін қара.'
            else:
                case.update(note=note, completed=True)
        else:
            error = 'Осы әрекетке жарамды деректі таңда.'

        if error and not row:
            raise HTTPException(409, error)
        if not row:
            db.execute(
                'INSERT INTO lab_runs(id,profile_id,lab_id,state,started_at) VALUES (?,current_profile_id(),?,?,?)',
                (uuid.uuid4().hex, LAB_ID, '{}', store.timestamp()),
            )
            row, _, _ = _load(db)

        awarded = 0
        if case['completed']:
            awarded = labs._award_stage(db, f'lab:{LAB_ID}:wifi', REWARD_XP)
            if awarded:
                labs._sync_profile_xp(db)
        labs._save(db, row, state, mistake=action == 'finish' and bool(error))
        evidence = dict(value=value, selected=selected)
        if action == 'finish':
            evidence['note'] = note
        labs._event(db, row, 'wifi:' + action, evidence, error is None)
        return dict(state=case, awarded=awarded, message=error)


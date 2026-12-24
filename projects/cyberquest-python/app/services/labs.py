"""Deterministic hands-on investigation using virtual artifacts, never host/network tools."""
from contextlib import closing
from email import policy
from email.parser import HeaderParser
from hashlib import sha256
import json
import re
import uuid
from urllib.parse import urlparse
from fastapi import HTTPException
from app.services import lab02_progress, store, progress
from app.services.lab_catalog import CHALLENGES, MAILS, FILES

PLAYABLE = 'phishing-trace'
BAD_MAIL = 'M-1042'
SENDER = 'cyberquest-verify.example'
WEB_HOST = 'login.cyberquest-verify.example'
SINK_HOST = 'collect.cq-audit.example'
SINK_IP = '203.0.113.77'
TRAINING_PAGES = {
    MAILS[0]['url']: 'plan',
    MAILS[1]['url']: 'verification',
    MAILS[2]['url']: 'materials',
    'https://' + SINK_HOST + '/submit': 'receiver',
}


def _lab(db, lab_id):
    row = db.execute('SELECT value FROM labs WHERE id=?', (lab_id,)).fetchone()
    if not row:
        raise HTTPException(404, 'Зертхана табылмады.')
    return json.loads(row['value'])


def _run(db, lab_id):
    lab = _lab(db, lab_id)
    if not lab['available']:
        raise HTTPException(409, 'Бұл зертхана әзірленуде. Орындау мен XP жинау әлі қолжетімсіз.')
    row = db.execute('SELECT * FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?', (lab_id,)).fetchone()
    if not row:
        raise HTTPException(409, 'Алдымен тергеуді бастаңыз.')
    return row, json.loads(row['state'])


def _steps(db, lab_id):
    prefix = 'lab:' + lab_id + ':'
    return [r['content_key'][len(prefix):] for r in db.execute('SELECT content_key FROM completions WHERE profile_id=current_profile_id() AND content_key LIKE ?', (prefix+'%',))]


def _event(db, row, kind, value, correct=None):
    db.execute('INSERT INTO lab_events(run_id,kind,value,correct,created_at) VALUES (?,?,?,?,?)',
               (row['id'], kind, json.dumps(value, ensure_ascii=False), None if correct is None else int(correct), store.timestamp()))


def _save(db, row, state, mistake=False):
    db.execute('UPDATE lab_runs SET state=?,mistakes=mistakes+? WHERE id=?', (json.dumps(state, ensure_ascii=False), int(mistake), row['id']))


def _public_run(db, lab_id, row):
    if not row:
        return None
    state = json.loads(row['state'])
    state.setdefault('opened_mail', [])
    activity = [dict(event) for event in db.execute(
        'SELECT kind,correct,created_at FROM lab_events WHERE run_id=? ORDER BY id DESC LIMIT 40',
        (row['id'],)
    )]
    evidence = {
        event['kind'].split(':', 1)[1]: json.loads(event['value'])
        for event in db.execute(
            "SELECT kind,value FROM lab_events WHERE run_id=? AND correct=1 AND kind IN ('submit:headers','submit:trace')",
            (row['id'],)
        )
    }
    return dict(id=row['id'], state=state, mistakes=row['mistakes'], score=row['score'],
                finished=row['finished_at'] is not None, completed=_steps(db, lab_id),
                started_at=row['started_at'], finished_at=row['finished_at'], activity=activity, evidence=evidence)


def catalog():
    with closing(store.connect()) as db:
        results=[]
        for row in db.execute('SELECT * FROM labs ORDER BY position'):
            lab=json.loads(row['value'])
            if lab.get('archived'):continue
            steps=_steps(db, lab['id'])
            run=db.execute('SELECT * FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?',(lab['id'],)).fetchone()
            completed = len(steps)
            reward = 250 if lab['available'] else None
            if lab['id'] == lab02_progress.LAB_ID:
                completed = lab02_progress.cases_completed(json.loads(run['state'])) if run else 0
                reward = lab02_progress.REWARD_XP
                lab['available'] = True
            results.append({**lab,'progress':round(completed/3*100),'completed_challenges':completed,
                            'challenge_total':3,'started':run is not None,'finished':bool(run and run['finished_at']),
                            'reward_xp':reward})
        return {'labs':results,'completed_labs':sum(l['finished'] for l in results),
                'completed_challenges':sum(l['completed_challenges'] for l in results)}


def detail(lab_id):
    with closing(store.connect()) as db:
        lab=_lab(db,lab_id)
        row=db.execute('SELECT * FROM lab_runs WHERE profile_id=current_profile_id() AND lab_id=?',(lab_id,)).fetchone()
        if lab_id == lab02_progress.LAB_ID:
            return {**lab, 'available': True, 'challenges': [], 'run': {'finished': bool(row['finished_at'])} if row else None,
                    'mailbox': [], 'virtual_files': [], 'reward_xp': lab02_progress.REWARD_XP}
        return {**lab,'challenges':[{k:v for k,v in c.items() if k!='hints'} for c in CHALLENGES] if lab['available'] else [],
                'run':_public_run(db,lab_id,row),'mailbox':[{k:v for k,v in mail.items() if k!='headers'} for mail in MAILS] if row else [],
                'virtual_files':list(FILES) if row else [],'reward_xp':250 if lab['available'] else None}


def start(lab_id, *, workbench=False):
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        lab=_lab(db,lab_id)
        if not lab['available']:
            raise HTTPException(409,'Бұл зертхананың тапсырмалары әзірге қолжетімсіз.')
        state={'headers':[],'viewed_files':[],'url_analyzed':False,'quarantined':[], 'blocked':[], 'hints':{},'report':''}
        db.execute('INSERT OR IGNORE INTO lab_runs(id,profile_id,lab_id,state,started_at) VALUES (?,current_profile_id(),?,?,?)',
                   (uuid.uuid4().hex,lab_id,json.dumps(state),store.timestamp()))
        if workbench and lab_id == PLAYABLE:
            row,state=_run(db,lab_id)
            if not row['finished_at'] and not state.get('workbench'):
                state['workbench']=True
                _save(db,row,state)
    return detail(lab_id)


def tool(lab_id, operation, value):
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row,state=_run(db,lab_id)
        if row['finished_at'] and operation in {'quarantine','block_domain'}:
            return {'correct':True,'message':'Іс аяқталған. Оқшаулау әрекеттері сақталған.'}
        correct=True
        output={}
        if operation in {'open_mail', 'headers'}:
            mail=next((m for m in MAILS if m['id']==value.upper().strip()),None)
            if not mail:
                correct=False;message='Мұндай хат ID-і жоқ. Поштадан хатты ашыңыз.'
            elif operation=='open_mail':
                opened=state.setdefault('opened_mail', [])
                if mail['id'] not in opened:
                    opened.append(mail['id'])
                output={'message_id':mail['id']}
                message='Виртуалды хат ашылды.'
            else:
                if mail['id'] not in state['headers']:state['headers'].append(mail['id'])
                parsed=HeaderParser(policy=policy.default).parsestr(mail['headers']+'\n\n')
                fields={name:str(parsed[name]) for name in ('From','Reply-To','Received','Authentication-Results') if parsed[name] is not None}
                output={'headers':mail['headers'],'message_id':mail['id'],'fields':fields}
                message='Тақырыптар талданды. From, Reply-To және Authentication-Results өрістерін салыстырыңыз.'
        elif operation=='read_file':
            if value not in FILES:
                correct=False;message='Бұл іс материалдарында мұндай файл жоқ.'
            else:
                if value not in state['viewed_files']:state['viewed_files'].append(value)
                output={'filename':value,'content':FILES[value]};message='Виртуалды файл ашылды.'
        elif operation=='browse':
            url=value.strip()
            page=TRAINING_PAGES.get(url)
            if not page:
                correct=False
                value='Оқу ортасына кірмейтін мекенжай'
                message='Бұл мекенжайға оқу ортасында кіру мүмкін емес.'
            else:
                host=urlparse(url).hostname
                output={'url':url,'host':host,'page':'blocked' if host in state['blocked'] else page}
                message='Оқу ортасындағы бет ашылды.'
        elif operation=='analyze_url':
            url=value.strip()
            if TRAINING_PAGES.get(url) in {'plan','materials'}:
                output={'chain':[dict(host=urlparse(url).hostname,status='200',destination=None)]}
                message='Оқу беті тікелей ашылады. Қайта бағыттау жоқ.'
            elif url!=MAILS[1]['url']:
                correct=False;message='Тексеру үшін бастапқы хаттағы толық сілтемені пайдаланыңыз.'
            else:
                state['url_analyzed']=True
                output={'chain':[dict(host=WEB_HOST,status='302',destination='https://'+SINK_HOST+'/submit'),dict(host=SINK_HOST,status='Соңғы қабылдаушы',destination=None)]}
                message='Бағыттау тізбегі виртуалды журналдан қалпына келтірілді. Соңғы доменнің IP-ін DNS файлынан табыңыз.'
        elif operation=='inspect_attachment':
            if value != MAILS[1]['attachment'] or lab_id != PLAYABLE:
                correct=False
                message='Бұл іске жататын оқу тіркемесін поштадан таңдаңыз.'
            elif not row['finished_at'] and 'trace' not in _steps(db, lab_id):
                correct=False
                message='Тіркемені талдау үшін алдымен домен мен IP туралы дәлелді растаңыз.'
            else:
                sample=b'CyberQuest training fixture CQ-1042: inert credential-collection indicator'
                evidence={
                    'name':value,'type':'Windows орындалатын файлы',
                    'sha256':sha256(sample).hexdigest(),
                    'indicator':'Есептік жазба деректерін жинауға нұсқайтын оқу белгісі',
                }
                state['attachment_evidence']=evidence
                output={'attachment':evidence}
                message='Тіркеме қауіпсіз талданды. Дәлел сақталды.'
        elif operation=='quarantine':
            if value.strip().upper()!=BAD_MAIL:
                correct=False;message='Бұл хатта расталған қауіп жоқ. Қалыпты хатты оқшауламаңыз; күмәнді хаттың ID-ін тексеріңіз.'
            else:
                if BAD_MAIL not in state['quarantined']:state['quarantined'].append(BAD_MAIL)
                message='M-1042 виртуалды карантинге жіберілді. Қалыпты хаттар сақталды.'
        elif operation=='block_domain':
            host=value.strip().lower().rstrip('.')
            if host not in {WEB_HOST,SINK_HOST}:
                correct=False;message='Бұл домен бағыттау тізбегіндегі расталған қауіпті веб-домен емес. Ресми домендер мен пошта доменін шатастырмаңыз.'
            else:
                if host not in state['blocked']:state['blocked'].append(host)
                message=host+' виртуалды бұғаттау тізіміне қосылды.'
        else:
            raise HTTPException(422,'Құрал әрекеті жарамсыз.')
        _event(db,row,operation,value,correct)
        _save(db,row,state,mistake=not correct and operation!='browse' and not row['finished_at'])
        return {'correct':correct,'message':message,**output}


def hint(lab_id,challenge):
    index=next((i for i,c in enumerate(CHALLENGES) if c['id']==challenge),None)
    if index is None:raise HTTPException(404,'Тапсырма табылмады.')
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row,state=_run(db,lab_id)
        count=state['hints'].get(challenge,0)
        if not row['finished_at']:state['hints'][challenge]=min(3,count+1)
        _save(db,row,state)
        _event(db,row,'hint',challenge)
        shown=max(1,min(3,count+1))
        return {'answer':CHALLENGES[index]['hints'][shown-1],'level':shown,'total':3}


def _award_stage(db, key, xp):
    db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'lab')", (key, store.timestamp()))
    result = db.execute('INSERT OR IGNORE INTO rewards VALUES (current_profile_id(),?,?,?,?)',
                        (key, xp, store.today(), store.timestamp()))
    return xp if result.rowcount else 0


def _sync_profile_xp(db):
    profile = json.loads(db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()['value'])
    profile['xp'] = db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=current_profile_id()').fetchone()[0]
    db.execute('UPDATE profile SET value=? WHERE id=current_profile_id()', (json.dumps(profile),))


def submit(lab_id,challenge,findings,session_id=None):
    definition=next((c for c in CHALLENGES if c['id']==challenge),None)
    if definition is None:raise HTTPException(404,'Тапсырма табылмады.')
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row,state=_run(db,lab_id)
        completed=_steps(db,lab_id)
        if challenge in completed:
            return {'correct':True,'xp':0,'message':'Бұл тапсырма бұрын аяқталған. Марапат қайта берілмейді.','finished':bool(row['finished_at'])}
        order=[c['id'] for c in CHALLENGES]
        if any(previous not in completed for previous in order[:order.index(challenge)]):
            raise HTTPException(409,'Алдымен алдыңғы тергеу кезеңін аяқтаңыз.')
        if session_id:progress._tick(db,session_id,'lab:'+lab_id)
        if challenge=='headers':
            correct=(BAD_MAIL in state['headers'] and findings.get('message_id','').strip().upper()==BAD_MAIL and findings.get('sender_domain','').strip().lower().rstrip('.')==SENDER)
            message='Хат ID-ін және From доменін тексеріңіз. Алдымен күмәнді хатты тақырыптарды талдау құралымен ашу қажет.'
        elif challenge=='trace':
            correct=(state['url_analyzed'] and {'dns-cache.csv','redirects.log'}<=set(state['viewed_files']) and findings.get('destination_domain','').strip().lower().rstrip('.')==SINK_HOST and findings.get('destination_ip','').strip()==SINK_IP)
            message='Талдағышты қолданыңыз, redirects.log пен dns-cache.csv файлдарын ашыңыз. Соңғы қабылдаушының домені мен IP-ін салыстырыңыз.'
        else:
            report=findings.get('summary','').strip()
            attachment_ready=not state.get('workbench') or bool(state.get('attachment_evidence'))
            correct=(attachment_ready and BAD_MAIL in state['quarantined'] and {WEB_HOST,SINK_HOST}<=set(state['blocked']) and len(report)>=60 and SENDER in report.casefold() and SINK_IP in report)
            message='Карантинді және екі веб-доменнің бұғатталғанын тексеріңіз. Қорытынды кемінде 60 таңба болуы және жіберуші домені мен соңғы IP-ді атауы керек.'
            if not attachment_ready:
                message='Алдымен тіркемені қауіпсіз талдап, үшінші дәлелді сақтаңыз.'
        key='lab:'+lab_id+':'+challenge
        db.execute('INSERT INTO attempts(profile_id,content_key,score,correct,created_at,local_day,session_id) VALUES (current_profile_id(),?,?,?,?,?,?)',
                   (key,100 if correct else 0,int(correct),store.timestamp(),store.today(),session_id))
        _event(db,row,'submit:'+challenge,findings,correct)
        awarded=0
        if correct:
            awarded = _award_stage(db, key, definition['xp'])
            if challenge=='containment':
                state['report']=findings['summary'].strip()
                score=max(40,100-row['mistakes']*5-sum(state['hints'].values())*2)
                db.execute('UPDATE lab_runs SET finished_at=?,score=? WHERE id=?',(store.timestamp(),score,row['id']))
                db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'lab')",('lab:'+lab_id,store.timestamp()))
            _sync_profile_xp(db)
        _save(db,row,state,mistake=not correct)
        return {'correct':correct,'xp':awarded,'message':('Дәлелдер расталды. Кезең аяқталды!' if challenge!='containment' else 'Тергеу аяқталды! Қауіп оқшауланды, есеп сақталды. CQ{mail_trace_closed}') if correct else message,
                'finished':correct and challenge=='containment'}


def leaderboard(lab_id):
    with closing(store.connect()) as db:
        _lab(db,lab_id)
        rows=db.execute('''SELECT r.*,p.value AS profile FROM lab_runs r JOIN profile p ON p.id=r.profile_id
            WHERE r.lab_id=? AND r.finished_at IS NOT NULL
            AND (r.profile_id=current_profile_id() OR EXISTS (
                SELECT 1 FROM ranking_memberships m WHERE m.profile_id=r.profile_id AND m.visible=1)) ORDER BY r.score DESC,r.finished_at ASC LIMIT 100''',(lab_id,))
        entries=[]
        for i,row in enumerate(rows,1):
            seconds=db.execute('SELECT SUM(active_seconds) FROM training_sessions WHERE profile_id=? AND content_key=?',(row['profile_id'],'lab:'+lab_id)).fetchone()[0]
            entries.append(dict(rank=i,name=json.loads(row['profile'])['name'],score=row['score'],duration_seconds=None if seconds is None else round(seconds),completed_at=row['finished_at']))
        return {'entries':entries,'scope':'local'}

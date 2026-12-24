"""Transactional, per-student CyberQuest OS exercises; never execute user commands."""
from contextlib import closing
import json
import re
import uuid
from fastapi import HTTPException
from app.services import store, progress
from app.services.mission_catalog import BY_ID, LEVELS, MISSIONS, SCHOOL_BY_ID, SCHOOL_GROUPS, SCHOOL_MISSIONS


def connect():
    db = store.connect()
    db.executescript('''
      CREATE TABLE IF NOT EXISTS mission_definitions (
        id TEXT PRIMARY KEY, position INTEGER NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS mission_runs (
        profile_id INTEGER NOT NULL REFERENCES profile(id),
        mission_id TEXT NOT NULL REFERENCES mission_definitions(id),
        state TEXT NOT NULL, started_at REAL NOT NULL, finished_at REAL,
        training_id TEXT NOT NULL REFERENCES training_sessions(id),
        PRIMARY KEY(profile_id,mission_id));
      CREATE TABLE IF NOT EXISTS mission_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT, profile_id INTEGER NOT NULL REFERENCES profile(id),
        mission_id TEXT NOT NULL REFERENCES mission_definitions(id), action TEXT NOT NULL, created_at REAL NOT NULL);
      CREATE TABLE IF NOT EXISTS mission_preferences (
        profile_id INTEGER PRIMARY KEY REFERENCES profile(id), group_id TEXT NOT NULL);
    ''')
    with db:
        for index, item in enumerate(BY_ID.values()):
            db.execute('INSERT OR IGNORE INTO mission_definitions VALUES (?,?,?)',
                       (item['id'],index,json.dumps(item,ensure_ascii=False)))
    return db


def find(mission_id):
    item = BY_ID.get(mission_id)
    if not item:
        raise HTTPException(404, 'Миссия табылмады.')
    return item


def unlocked(db, item):
    mission_id = item['id']
    catalog = SCHOOL_MISSIONS if mission_id in SCHOOL_BY_ID else MISSIONS
    group = [mission for mission in catalog if mission['group'] == item['group']]
    index = next(i for i, mission in enumerate(group) if mission['id'] == mission_id)
    if index == 0:
        return True
    return db.execute('''
        SELECT 1 FROM mission_runs WHERE profile_id=current_profile_id() AND mission_id=?
        UNION ALL
        SELECT 1 FROM completions WHERE profile_id=current_profile_id() AND content_key IN (?,?)
        LIMIT 1
    ''', (mission_id, 'mission-os:'+mission_id, 'mission-os:'+group[index-1]['id'])).fetchone() is not None


def overview():
    with closing(connect()) as db:
        db.execute('BEGIN')
        items=SCHOOL_MISSIONS
        completed={r['content_key'][11:] for r in db.execute("SELECT content_key FROM completions WHERE profile_id=current_profile_id() AND content_key LIKE 'mission-os:%'")}
        runs={r['mission_id']:json.loads(r['state']) for r in db.execute('SELECT mission_id,state FROM mission_runs WHERE profile_id=current_profile_id()')}
        xp=db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=current_profile_id()').fetchone()[0]
        selected=db.execute('SELECT group_id FROM mission_preferences WHERE profile_id=current_profile_id()').fetchone()
        cards=[]
        for item in items:
            card={k:v for k,v in item.items() if k!='artifacts'}
            card.update(completed=item['id'] in completed, unlocked=unlocked(db,item),
                        done=len(runs.get(item['id'],{}).get('done',[])),total=len(item['objectives']))
            cards.append(card)
        groups=[{**g,'total':sum(m['group']==g['id'] for m in items),
                 'completed':sum(m['group']==g['id'] and m['id'] in completed for m in items)} for g in SCHOOL_GROUPS]
        saved_group = selected['group_id'] if selected else SCHOOL_GROUPS[0]['id']
        if saved_group not in {group['id'] for group in SCHOOL_GROUPS}:
            saved_group = SCHOOL_GROUPS[-1]['id'] if saved_group == 'professional' else SCHOOL_GROUPS[0]['id']
        count=sum(m['id'] in completed for m in items)
        level=1+xp//500
        titles={n:t for n,t,_ in LEVELS}
        visible_levels=range(max(3,level)-2,max(3,level)+1)
        return dict(groups=groups,missions=cards,selected_group=saved_group,
                    completed=count,total=len(items),percent=round(100*count/len(items)),xp=xp,level=level,
                    levels=[dict(level=n,title=titles.get(n,'Кибер-қорғаушы'),xp=(n-1)*500,unlocked=level>=n) for n in visible_levels])


def select_group(group):
    if group not in {g['id'] for g in SCHOOL_GROUPS}:raise HTTPException(422,'Сынып санаты жарамсыз.')
    with closing(connect()) as db, db:
        db.execute('INSERT INTO mission_preferences VALUES (current_profile_id(),?) ON CONFLICT(profile_id) DO UPDATE SET group_id=excluded.group_id',(group,))
    return {'ok':True}


def run_view(db,item):
    run=db.execute('SELECT * FROM mission_runs WHERE profile_id=current_profile_id() AND mission_id=?',(item['id'],)).fetchone()
    if not run:raise HTTPException(404,'Алдымен миссияны бастаңыз.')
    state=json.loads(run['state'])
    seconds=db.execute('SELECT active_seconds FROM training_sessions WHERE id=?',(run['training_id'],)).fetchone()[0]
    return dict(mission=item,state=state,completed=run['finished_at'] is not None,
                started_at=run['started_at'],training_id=run['training_id'],active_seconds=round(seconds,1))


def start(mission_id):
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        item=find(mission_id)
        if not unlocked(db,item):raise HTTPException(403,'Алдымен осы санаттағы алдыңғы миссияны аяқтаңыз.')
        old=db.execute('SELECT 1 FROM mission_runs WHERE profile_id=current_profile_id() AND mission_id=?',(mission_id,)).fetchone()
        if not old:
            now=store.timestamp();token=uuid.uuid4().hex
            db.execute('INSERT INTO training_sessions(id,profile_id,content_key,started_at,last_seen) VALUES (?,current_profile_id(),?,?,?)',
                       (token,'mission-os:'+mission_id,now,now))
            state=dict(done=[],inspected=[],quarantined=[],blocked=[],revoked=[],code=item['artifacts'].get('code',''))
            db.execute('INSERT INTO mission_runs VALUES (current_profile_id(),?,?,?,NULL,?)',
                       (mission_id,json.dumps(state,ensure_ascii=False),now,token))
        return run_view(db,item)


def get_run(mission_id):
    with closing(connect()) as db:return run_view(db,find(mission_id))


def apply(item,state,action,value):
    """Validate concrete simulator operations against this scenario's evidence."""
    mid=item['id'];done=set(state['done']);art=item['artifacts']
    def require(*ids):
        if not set(ids)<=done:raise HTTPException(409,'Алдымен тапсырма тізіміндегі алдыңғы әрекетті орындаңыз.')
    def reject(text):raise HTTPException(422,text)
    def parsed():
        try:return json.loads(value)
        except (ValueError,TypeError):reject('Баптау пішімі жарамсыз.')
    if action=='inspect':
        valid={f['id'] for f in art.get('files',[])}|({'logs'} if 'logs' in art else set())
        if value not in valid:reject('Бұл файл осы миссияда жоқ.')
        done.add('inspect');state['inspected']=sorted(set(state['inspected'])|{value})
    elif action=='chat-inspect' and 'chat' in art:
        done.add('inspect')
    elif action=='chat-choice' and 'chat' in art:
        require('inspect')
        expected = 'nickname' if mid == 'game-privacy' else 'ignore'
        if value != expected:
            reject('Ойынға жеке мәліметтеріңді берме. Кейіпкерге ойдан шығарылған ат таңда.' if mid == 'game-privacy'
                   else 'Күмәнді сілтемені ашпа және таратпа. Хабарламаны жабуды таңда.')
        done.add('decision')
    elif action=='tell-adult' and 'chat' in art:
        require('decision')
        done.add('notify')
    elif action=='attachment-info' and mid=='attachment-quarantine':
        if value not in {file['id'] for file in art['attachments']}:
            reject('Бұл тіркеме табылмады.')
        state['inspected']=sorted(set(state['inspected'])|{value})
        if value=='program':
            done.add('inspect')
    elif action=='quarantine-attachment' and mid=='attachment-quarantine':
        require('inspect')
        if value!='program':
            reject('Файлдың толық атауын тексер. Күмәнді тіркеменің соңғы кеңейтілімі — .exe.')
        state['quarantined']=['program']
        done.add('quarantine')
    elif action=='report-attachment' and mid=='attachment-quarantine':
        require('quarantine')
        if len(value.strip()) < 25 or 'сабақ.pdf.exe' not in value.casefold():
            reject('Есепке сабақ.pdf.exe файлының толық атауын және қабылдаған шараңды жаз.')
        state['report']=value
        done.add('report')
    elif action=='headers' and mid=='mail-trace':
        if value not in {m['id'] for m in art['mail']}:reject('Хат табылмады.')
        state['inspected']=sorted(set(state['inspected'])|{value})
        if value=='m1':done.add('inspect')
    elif action=='quarantine' and mid=='mail-trace':
        require('inspect')
        if value!='m1':reject('Бұл хатта қауіп белгісі табылмады. Жіберуші мен SPF нәтижесін салыстыр.')
        state['quarantined']=['m1'];done.add('quarantine')
    elif action=='password' and mid=='password-vault':
        if len(value.strip())<15 or len(set(value))<6:reject('Сынақ тіркесі кемінде 15 таңбадан және әртүрлі таңбалардан тұрсын.')
        state['password_length']=len(value);done.add('password')
    elif action=='mfa' and mid=='password-vault':
        require('password')
        if value!=art['code']:reject('Растау қолданбасындағы сынақ кодын дұрыс енгіз.')
        done.add('mfa')
    elif action=='revoke' and mid in {'password-vault','log-hunt'}:
        require('mfa' if mid=='password-vault' else 'block')
        if value!=('tablet-07' if mid=='password-vault' else 'remote-19'):reject('Бейтаныс сеанстың идентификаторын таңда.')
        state['revoked']=[value];done.add('revoke')
    elif action=='scan' and mid=='wifi-rescue':done.add('scan')
    elif action=='connect' and mid=='wifi-rescue':
        require('scan')
        if value!='academy':reject('Желі иесін және WPA3 қорғанысын тексер. Ашық желіге қосылма.')
        state['connected']='academy';done.add('connect')
    elif action=='auto' and mid=='wifi-rescue':
        require('connect')
        if value!='off':reject('Ашық желілерге автоматты қосылуды өшір.')
        done.add('auto')
    elif action=='private' and mid=='privacy-lock':require('inspect');done.add('private')
    elif action=='location' and mid=='privacy-lock':
        require('private')
        if value!='deny':reject('Орналасу деректеріне рұқсатты алып таста.')
        done.add('location')
    elif action=='terminal' and mid in {'update-shield','log-hunt','secret-vault'}:
        require('inspect');command=' '.join(value.strip().split())
        expected={'update-shield':'sha256sum browser-1.3.1.pkg','log-hunt':'grep failed auth.log','secret-vault':'scan-secrets config.json'}[mid]
        if command!=expected:reject('Бұл — шектеулі оқу терминалы. Қолдау көрсетілетін пәрмен: '+expected)
        flag={'update-shield':'verify','log-hunt':'filter','secret-vault':'scan'}[mid];done.add(flag)
        state['terminal_output']={'update-shield':'SHA-256 сәйкес. Ресми пакет тексерілді.','log-hunt':'09:04 failed admin 198.51.100.24\n09:05 failed admin 198.51.100.24','secret-vault':'config.json: api_key = DEMO-EXPOSED-KEY\nАшық кілт табылды. Кілтті ауыстырып, орта айнымалысын қолдан.'}[mid]
    elif action=='install' and mid=='update-shield':require('verify');done.add('install')
    elif action=='restart' and mid=='update-shield':require('install');done.add('restart')
    elif action=='restore' and mid in {'backup-restore','incident-response'}:
        require(*(['inspect'] if mid=='backup-restore' else ['inspect','isolate','block']))
        if value!=('clean-0900' if mid=='backup-restore' else 'clean-1400'):reject('Оқиғадан бұрынғы, бақылау сомасы дұрыс көшірмені таңда.')
        state['restored']=value;done.add('restore')
    elif action=='verify-files' and mid=='backup-restore':require('restore');done.add('verify')
    elif action=='block' and mid in {'log-hunt','incident-response'}:
        require('filter' if mid=='log-hunt' else 'isolate')
        if value!=('198.51.100.24' if mid=='log-hunt' else '203.0.113.66'):reject('Журналдағы күмәнді сыртқы IP мекенжайын енгіз.')
        state['blocked']=[value];done.add('block')
    elif action=='isolate' and mid=='incident-response':
        require('inspect')
        if value!='agent-07':reject('Журналда көрсетілген жұмыс станциясын оқшаула.')
        done.add('isolate')
    elif action=='save-code' and mid in {'web-repair','secret-vault'}:
        require('inspect')
        if mid=='web-repair':
            if not re.fullmatch(r'\s*function\s+renderMessage\s*\(\s*output\s*,\s*message\s*\)\s*\{\s*output\.textContent\s*=\s*message\s*;?\s*\}\s*',value):reject('renderMessage функциясында output.textContent = message; арқылы қауіпсіз мәтіндік шығаруды сақта.')
        else:
            require('scan','rotate');config=parsed()
            if not isinstance(config,dict) or config.get('api_key')!='ENV:ACADEMY_KEY':reject('api_key мәні ENV:ACADEMY_KEY орта айнымалысына сілтесін.')
        state['code']=value;done.add('patch')
    elif action=='web-test' and mid=='web-repair':require('patch');done.add('test');state['test_output']='2/2 сынақ өтті: қалыпты мәтін және HTML үлгісі мәтін ретінде көрсетілді.'
    elif action=='rotate' and mid=='secret-vault':require('scan');done.add('rotate')
    elif action=='access-policy' and mid=='least-privilege':
        require('inspect')
        if set(re.split(r'[,\s]+',value.strip()))!={'read:catalog','write:orders'}:reject('Аудитте көрсетілген екі қажетті рұқсатты ғана қалдыр.')
        done.add('policy');state['permissions']=['read:catalog','write:orders']
    elif action=='network-policy' and mid=='network-defense':
        require('inspect');config=parsed()
        if not isinstance(config,dict) or config!={'https':True,'ssh_network':'10.10.0.0/24','default_deny':True}:reject('HTTPS ашық қалсын, SSH тек 10.10.0.0/24 желісіне берілсін, қалған кіріс жабылсын.')
        state['network_policy']=config;done.add('policy')
    elif action=='policy-test' and mid in {'least-privilege','network-defense'}:
        require('policy');done.add('test');state['test_output']='Саясат тексерілді: қажетті әрекеттерге рұқсат берілді, артық қолжетімділік бұғатталды.'
    elif action=='report' and mid in {'mail-trace','log-hunt','incident-response'}:
        require(*({'mail-trace':['quarantine'],'log-hunt':['block','revoke'],'incident-response':['restore']}[mid]))
        keyword={'mail-trace':'cyberquest-verify.example','log-hunt':'198.51.100.24','incident-response':'203.0.113.66'}[mid]
        if len(value.strip())<25 or keyword not in value:reject('Есепте күмәнді доменді немесе IP мекенжайын және қабылдаған шараңды жаз (кемінде 25 таңба).')
        state['report']=value;done.add('report')
    else:reject('Бұл әрекет осы миссияда қолжетімсіз.')
    state['done']=sorted(done)


def act(mission_id,action,value=''):
    with closing(connect()) as db,db:
        db.execute('BEGIN IMMEDIATE');item=find(mission_id);view=run_view(db,item)
        state=view['state'];awarded=0
        if action=='finish':
            if not {x['id'] for x in item['objectives']}<=set(state['done']):raise HTTPException(409,'Барлық практикалық тапсырманы аяқтаңыз.')
            if not view['completed']:
                now=store.timestamp();key='mission-os:'+mission_id
                progress._tick(db,view['training_id'],key,stop=True)
                result=db.execute('INSERT OR IGNORE INTO rewards VALUES (current_profile_id(),?,?,?,?)',(key,item['xp'],store.today(),now))
                awarded=item['xp'] if result.rowcount else 0
                db.execute("INSERT OR IGNORE INTO completions VALUES (current_profile_id(),?,?,'mission-os')",(key,now))
                db.execute('INSERT INTO attempts(profile_id,content_key,score,correct,created_at,local_day,session_id) VALUES (current_profile_id(),?,100,1,?,?,?)',(key,now,store.today(),view['training_id']))
                db.execute('UPDATE mission_runs SET finished_at=? WHERE profile_id=current_profile_id() AND mission_id=?',(now,mission_id))
                profile=json.loads(db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()[0])
                profile['xp']=db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=current_profile_id()').fetchone()[0]
                db.execute('UPDATE profile SET value=? WHERE id=current_profile_id()',(json.dumps(profile,ensure_ascii=False),))
        else:
            if view['completed']:raise HTTPException(409,'Миссия аяқталған. Нәтижені қарап шыға аласыз.')
            apply(item,state,action,value)
            db.execute('UPDATE mission_runs SET state=? WHERE profile_id=current_profile_id() AND mission_id=?',(json.dumps(state,ensure_ascii=False),mission_id))
            db.execute('INSERT INTO mission_events(profile_id,mission_id,action,created_at) VALUES (current_profile_id(),?,?,?)',(mission_id,action,store.timestamp()))
        return {**run_view(db,item),'awarded':awarded,'message':'Миссия аяқталды!' if action=='finish' else 'Әрекет сақталды.'}

"""One achievement catalog and durable earned ledger; never awards extra XP."""
from contextlib import closing, nullcontext
from app.services import store,progress,activity
from app.services.learning import curriculum_state
from app.services.learning_catalog import LESSONS, READING_CONTENT, completed_key

CATEGORIES=[
    dict(id='security',title='Киберқауіпсіздік',icon='shield',art=0,href='/learning-path/web'),
    dict(id='learning',title='Оқу модульдері',icon='book',art=1,href='/learning-path'),
    dict(id='labs',title='Виртуалды зертханалар',icon='flask',art=2,href='/labs'),
    dict(id='missions',title='Миссиялар',icon='target',art=3,action='mission'),
    dict(id='special',title='Арнайы марапаттар',icon='star',art=4,href='/learning-path'),
    dict(id='collections',title='Коллекциялар',icon='layers',art=5,href='/leaderboard'),
]
# Existing IDs/order are retained for Dashboard compatibility.
CATALOG=[
    ('first','Алғашқы қадам','Алғашқы оқу материалын немесе сабақ жаттығуын аяқтау.','star','purple','learning',1,'нәтиже','/learning-path',None),
    ('code','Код зерттеушісі','Веб қауіпсіздігі модуліндегі бір жеке жаттығуды дұрыс орындау.','code','blue','security',1,'жаттығу','/learning-path/web',None),
    ('flag','Ту бағындырушы','Алғашқы толық зертханалық тергеуді аяқтау.','flag','green','labs',1,'зертхана','/labs',None),
    ('crown','Табанды қорғаушы','Жеті күн қатарынан нақты оқу әрекетін орындау.','crown','gold','special',7,'күн','/learning-path',None),
    ('shield','Желі сақшысы','Firewall қысқа сабағын немесе желі модулін аяқтау.','shield','cyan','security',100,'%','/learning-path/network','lesson'),
    ('target','Дәл мерген','Оқу тапсырмаларын бес рет дұрыс тексеруден өткізу.','target','purple','missions',5,'дұрыс нәтиже',None,'mission'),
    ('book','Білімге құштар','Он түрлі сабақ материалын аяқтау.','book','blue','learning',10,'сабақ','/learning-path',None),
    ('fire','Жалынды апта','Толық жеті күндік үздіксіз оқу сериясына жету.','fire','gold','special',7,'күн','/learning-path',None),
    ('lock','Фишинг сарапшысы','Күнделікті фишинг миссиясын алғаш рет дұрыс орындау.','mail','cyan','missions',1,'миссия',None,'mission'),
    ('lab','Зертхана шебері','Алғашқы толық виртуалды зертхананы аяқтау.','flask','purple','labs',1,'зертхана','/labs',None),
    ('pro','Киберқорғаушы','Ортақ бағдарламадағы барлық оқу модулін аяқтау.','shield','green','collections',None,'модуль','/learning-path',None),
    ('top','Академия аңызы','Нақты оқу нәтижелері арқылы 10 000 XP жинау.','crown','gold','collections',10000,'XP','/leaderboard',None),
]


def evaluate(data,profile_id=None,connection=None):
    profile_id = store.profile_id(profile_id)
    own=connection is None
    with (closing(store.connect()) if own else nullcontext(connection)) as db:
        if own:db.execute('BEGIN IMMEDIATE')
        try:
            result=_evaluate(db,data,profile_id,persist=own)
            if own:db.commit()
            return result
        except Exception:
            if own:db.rollback()
            raise


def _evaluate(db,data,profile_id,persist):
    keys=set(data['completed_keys'])
    completions={r['content_key']:r['completed_at'] for r in db.execute('SELECT content_key,completed_at FROM completions WHERE profile_id=?',(profile_id,))}
    readings=keys & (READING_CONTENT.keys()|{'firewall'})
    web_practice={credit for item in LESSONS if item['module_id']=='web'
                  if (credit:=completed_key(item,'practice_key',keys))}
    correct_times=sorted(r[0] for r in db.execute('''SELECT created_at FROM attempts WHERE profile_id=? AND correct=1
        UNION ALL SELECT created_at FROM learning_practice_attempts WHERE profile_id=? AND correct=1''',(profile_id,profile_id)))
    active=activity.calendar(db,profile_id)
    network=next(m['progress'] for m in data['modules'] if m['id']=='network')
    values=dict(first=int('firewall' in keys or any(k.startswith('path:') for k in keys)),code=len(web_practice),
                flag=data['completed_labs'],crown=active['best'],shield=100 if 'firewall' in keys else network,
                target=len(correct_times),book=len(readings),fire=active['best'],lock=int('phishing' in keys),
                lab=data['completed_labs'],pro=data['completed_modules'],top=data['xp'])
    def first_time(selected):
        times=[completions[k] for k in selected if k in completions]
        return None if not times or any(t is None for t in times) else min(times)
    lab_keys={k for k in keys if k.startswith('lab:') and k.count(':')==1}
    times=dict(first=first_time(readings|{k for k in keys if k.startswith('path:')}),code=first_time(web_practice),
               flag=first_time(lab_keys),crown=active['seven_at'],shield=first_time({'firewall'}) if 'firewall' in keys else None,
               target=correct_times[4] if len(correct_times)>=5 else None,book=None,fire=active['seven_at'],
               lock=first_time({'phishing'}),lab=first_time(lab_keys),pro=None,top=None)
    network_keys=[completed_key(item,'content_key',keys) for item in LESSONS if item['module_id']=='network']
    if 'firewall' not in keys and all(key and completions.get(key) is not None for key in network_keys):
        times['shield']=max(completions[k] for k in network_keys)
    rewards=list(db.execute('SELECT xp,created_at FROM rewards WHERE profile_id=? ORDER BY created_at,reward_key',(profile_id,)))
    if rewards and all(r['created_at'] is not None for r in rewards):
        total=0
        for row in rewards:
            total+=row['xp']
            if total>=10000:
                times['top']=row['created_at'];break
    if len(readings)>=10:
        known=sorted(completions[k] for k in readings if completions.get(k) is not None)
        times['book']=known[9] if len(known)>=10 and all(completions.get(k) is not None for k in readings) else None
    ledger={r['achievement_id']:r['unlocked_at'] for r in db.execute('SELECT achievement_id,unlocked_at FROM earned_achievements WHERE profile_id=?',(profile_id,))}
    categories={c['id']:c for c in CATEGORIES};result=[]
    for aid,title,description,icon,color,category,target,unit,href,action in CATALOG:
        target=target or len(data['modules'])
        qualifies=values[aid]>=target
        if qualifies and aid not in ledger and persist:
            db.execute('INSERT OR IGNORE INTO earned_achievements VALUES (?,?,?,?,?)',(profile_id,aid,times[aid],store.timestamp(),'verified-records'))
            ledger[aid]=times[aid]
        unlocked=qualifies or aid in ledger
        current=target if unlocked else min(target,values[aid])
        result.append(dict(id=aid,title=title,description=description,icon=icon,color=color,category=category,
                           category_title=categories[category]['title'],art=categories[category]['art'],unlocked=unlocked,
                           current=current,target=target,unit=unit,progress=round(current/target*100),
                           unlocked_at=ledger.get(aid,times[aid]) if unlocked else None,
                           href=href,action=action,bonus_available=False,bonus_xp=0,
                           reward='Жеке коллекцияға белгі қосылады. Қосымша XP сыйлығы әзірге берілмейді.',
                           note='Кейбір оқу модульдері әзірленуде; бұрынғы нәтиже сақталады.' if aid=='pro' else 'Бұрын алынған белгі кейін жоғалмайды.'))
    return result


def hall(profile_id=None):
    profile_id = store.profile_id(profile_id)
    with closing(store.connect()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        data=progress.summary(profile_id,db)
        badges=_evaluate(db,data,profile_id,True)
        streak=activity.calendar(db,profile_id)
        _, learning_modules=curriculum_state(db,profile_id)
        completed_missions=db.execute(
            "SELECT COUNT(*) FROM rewards WHERE profile_id=? AND (reward_key LIKE 'mission:%' OR reward_key LIKE 'mission-os:%')", (profile_id,)
        ).fetchone()[0]
    from app.services.leaderboard import ranking
    board=ranking(profile_id=profile_id)
    rank=board['personal']
    categories=[c|dict(unlocked=sum(b['unlocked'] for b in badges if b['category']==c['id']),
                       total=sum(b['category']==c['id'] for b in badges)) for c in CATEGORIES]
    for category in categories:category['progress']=round(category['unlocked']/category['total']*100)
    unlocked=[b for b in badges if b['unlocked']]
    recent=sorted(unlocked,key=lambda b:(b['unlocked_at'] is not None,b['unlocked_at'] or 0),reverse=True)
    return dict(name=data['profile']['name'],xp=data['xp'],level=data['level'],level_progress=data['xp']%500,
                next_level_xp=500-data['xp']%500,level_span=500,rank=rank['rank'],rank_participants=board['participant_count'],
                registered=rank['registered'],unlocked=len(unlocked),locked=len(badges)-len(unlocked),total=len(badges),
                overall=round(len(unlocked)/len(badges)*100),categories=categories,badges=badges,recent=recent,
                completed_modules=sum(m['progress']==100 for m in learning_modules if m['kind']=='module'),
                module_total=sum(m['kind']=='module' for m in learning_modules),
                completed_labs=data['completed_labs'],lab_total=data['lab_total'],completed_missions=completed_missions,
                streak=dict(current=streak['current'],best=streak['best'],week=streak['week']),
                bonus_available=False,generated_at=store.timestamp())

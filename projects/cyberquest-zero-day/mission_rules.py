"""Server-side grading for the seven 3D locations; no client score is trusted."""
from copy import deepcopy

IDS={'crime','deepfake','university','time','court','arena','dna'}


def grade(mission,payload,skills=None):
    if mission not in IDS or not isinstance(payload,dict):raise ValueError('Unknown mission or invalid payload.')
    lessons={
        'crime':'Аккаунттың қолданылуы оның иесінің кінәсін дәлелдемейді. Расталған кіру журналы мен сессия ізін байланыстырып, тәуелсіз дәлел ізде.',
        'deepfake':'Кадр ақауы жалғыз өзі AI-ды дәлелдемейді. Авторды, түпнұсқаны, уақытты және хэшті салыстыр; расталмаған хабарды таратпа.',
        'university':'Қонақтар ішкі архивке жетпеуі керек. Сегменттеу, ең аз рұқсат, MFA және жаңарту бірігіп қорғайды.',
        'time':'Алдымен оқшаула. Хэші расталған тәуелсіз резервті таңда. Қалпына келтіруді сына; бұрынғы күйге қайту барлық параметрді қайтаруы тиіс.',
        'court':'Тұлғаны дәлелсіз айыптама. Расталған журнал мен сессия дерегін сақта, жүйелік әлсіздіктерді фактіден ажырат.',
        'arena':'Аккаунтқа шабуылда MFA/сессия, зиянды файлда оқшаулау, ескі қызметте жаңарту, таралуда сегменттеу қолданылады.',
        'dna':'Оқу мақсаты нақты өлшенген әлсіз дағдыдан басталады. Нәтиже — қабілеттің тұрақты бағасы емес, келесі жаттығуға бағыт.'}
    if mission=='crime':
        evidence=set(payload.get('evidence',[]));score=20*len(evidence&{'auth','token','mail'})+25*(payload.get('theory')=='external')+15*(payload.get('link')=='auth-token')
        score-=15*len(evidence-{'auth','token','mail'})
        if not {'auth','token'}.issubset(evidence):score=min(score,45)
    elif mission=='deepfake':
        inspected=set(payload.get('inspected',[]));score=20*len(inspected&{'source','time','hash'})+25*(payload.get('verdict')=='verify')+15*bool(payload.get('contain'))
        if not payload.get('contain'):score=min(score,40)
    elif mission=='university':
        correct={'guestIsolated':True,'mfa':True,'patched':True,'adminAccess':False};score=sum(payload.get(k)==v for k,v in correct.items())*25
        if not payload.get('guestIsolated') or payload.get('adminAccess'):score=min(score,50)
    elif mission=='time':
        state={'integrity':60,'isolated':False,'backup':'none','restored':False};history=[]
        actions=payload.get('actions',[])
        if not isinstance(actions,list) or len(actions)>100:raise ValueError('Invalid timeline.')
        for action in actions:
            if action=='rewind':
                if history:state=history.pop()
                continue
            if action not in {'isolate','verified','corrupt','risky','restore'}:raise ValueError('Invalid timeline action.')
            history.append(deepcopy(state))
            if action=='isolate':state['isolated']=not state['isolated']
            elif action in {'verified','corrupt'}:state['backup']=action
            elif action=='risky':state.update(integrity=max(0,state['integrity']-40),restored=False)
            else:
                good=state['isolated'] and state['backup']=='verified'
                state.update(integrity=100 if good else 20,restored=good)
        score=100 if state['isolated'] and state['backup']=='verified' and state['restored'] else 25
    elif mission=='court':
        evidence=set(payload.get('evidence',[]));rules=set(payload.get('rules',[]));score=max(0,40-15*len({'auth','token'}^evidence))+max(0,25-10*len({'mfa','permissions'}^rules))
        score+=35*(payload.get('conclusion')=='evidence' and {'auth','token'}.issubset(evidence))
        if payload.get('conclusion')=='accuse' or 'guilty' in rules:score=min(score,30)
    elif mission=='arena':
        answers=payload.get('answers',[])
        score=sum(a==b for a,b in zip(answers,['mfa','isolate','patch','segment']))*25
    else:
        measured={k:v for k,v in (skills or {}).items() if v is not None}
        if not measured:raise ValueError('Алдымен бір операцияны аяқтап, өлшенген дағды ал.')
        selected=payload.get('skill')
        if selected not in measured:raise ValueError('Өлшенген дағдыны таңда.')
        score=100 if measured[selected]==min(measured.values()) else 50
    return max(0,min(100,int(score))),lessons[mission]

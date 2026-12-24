"""Dashboard-only routes. Future academy sections can add independent routers."""
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from app.services import nexo, store, progress

router = APIRouter(prefix='/api')
SEARCH = [
    {'id':'leaderboard','title':'Көшбасшылар','type':'Академия рейтингі','action':'leaderboard'},
    {'id':'settings','title':'Баптаулар','type':'Көрініс пен қолжетімділік','action':'settings'},
    {'id': 'network', 'title': 'Желі қауіпсіздігі', 'type': 'Оқу модулі', 'action': 'lesson'},
    {'id': 'firewall', 'title': 'Firewall: желіні қорғау', 'type': 'Ағымдағы сабақ', 'action': 'lesson'},
    {'id': 'mission', 'title': 'Фишинг хатын анықта', 'type': 'Күнделікті миссия', 'action': 'mission'},
    {'id': 'web', 'title': 'Web Security', 'type': 'Оқу кезеңі', 'action': 'stage:web'},
    {'id': 'fundamentals', 'title': 'Киберқауіпсіздік негіздері', 'type': 'Оқу бағыты', 'action': 'learning:fundamentals'},
    {'id': 'learning-path', 'title': 'Оқу жолы және оқу картасы', 'type': '8 негізгі бағыт', 'action': 'learning'},
    {'id': 'statistics', 'title': 'Статистика және оқу барысы', 'type': 'Оқу статистикасы', 'action': 'stats'},
    {'id': 'achievements', 'title': 'Менің жетістіктерім', 'type': 'Жетістіктер', 'action': 'achievements'},
    {'id': 'nexo', 'title': 'NEXO көмекшісі', 'type': 'Оқу нұсқаулығы', 'action': 'assistant'},
    {'id': 'labs', 'title': 'Зертханалар', 'type': 'Практикалық оқу', 'action': 'labs'},
    {'id': 'phishing-lab', 'title': 'Фишинг және алаяқ хаттар', 'type': 'Фишингті тергеу зертханасы', 'action': 'lab:phishing-trace'},
]


def achievement_data(data,profile_id=None,connection=None):
    profile_id = store.profile_id(profile_id)
    from app.services.achievements import evaluate
    return evaluate(data,profile_id,connection)


@router.get('/dashboard')
def dashboard():
    data = progress.summary()
    p = data['profile']
    now = datetime.now(timezone(timedelta(hours=6)))
    midnight = datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), tzinfo=now.tzinfo)
    achievements = achievement_data(data)
    return {**p, 'xp': data['xp'], 'streak': data['streak'], 'level': data['level'],
            'overall': data['overall'], 'modules': data['completed_modules'], 'module_total': len(data['modules']),
            'labs': data['completed_labs'], 'lab_total': data['lab_total'], 'achievement_count': sum(a['unlocked'] for a in achievements),
            'lesson_progress': data['lesson_progress'], 'network_progress': next(m['progress'] for m in data['modules'] if m['id']=='network'), 'mission_complete': data['mission_complete'],
            'module_progress': {m['id']: m['progress'] for m in data['modules']},
            'mission_expires': midnight.isoformat(),
            'achievements': achievements}


@router.get('/search')
def search(q: str = Query('', max_length=100)):
    query = q.strip().casefold()
    return {'results': [item for item in SEARCH if query and query in (item['title'] + ' ' + item['type']).casefold()]}


@router.get('/lesson/current')
def lesson():
    return {'title': 'Firewall: желіні қорғау', 'module': '2-модуль · Желі қауіпсіздігі',
            'paragraphs': ['Firewall — кіріс және шығыс желілік трафикті ережелер бойынша тексеретін қорғаныс жүйесі. Ол рұқсат етілген қосылымдарды өткізіп, күмәнді қосылымдарды бұғаттайды.',
                           'TCP қосылымның орнатылуын және деректердің ретімен жеткізілуін қадағалайды. UDP деректерді қосылым орнатпай жібереді. Firewall ережелері IP мекенжайына, портқа және хаттамаға сүйене алады.',
                           'Ең аз артықшылық қағидасын ұстаныңыз: тек қажет трафикке рұқсат беріңіз. Мысалы, HTTPS веб-серверіне TCP 443 портын ашып, қажетсіз кіріс порттарын жабуға болады.'],
            'question': 'HTTPS веб-серверіне қай кіріс ережесі орынды?',
            'options': ['Барлық портты барлығына ашу', 'TCP 443 портына рұқсат беру', 'Firewall жүйесін өшіру'],
            'complete': store.read()['lesson_complete']}


class LessonAnswer(BaseModel):
    answer: int = Field(ge=0, le=2)
    session_id: str | None = Field(default=None, pattern=r'^[a-f0-9]{32}$')


@router.post('/lesson/complete')
def complete_lesson(body: LessonAnswer):
    awarded = progress.submit('firewall', body.answer == 1, body.session_id)
    if body.answer != 1:
        return {'correct': False, 'message': 'Қайта ойланып көріңіз: HTTPS әдетте TCP 443 портын пайдаланады.'}
    return {'correct': True, 'xp': awarded, 'message': 'Дұрыс! HTTPS үшін TCP 443 портына рұқсат береміз. Сабақ аяқталды.'}


@router.get('/mission')
def mission():
    return {'title': 'Фишинг хатын анықта', 'sender': 'Қолдау қызметі <support@cyberquest-verify.example>',
            'subject': 'Шұғыл: есептік жазбаңызды растаңыз!',
            'body': 'Есептік жазбаңыз 30 минуттан кейін жабылады. Құпиясөзіңізді және SMS кодын төмендегі сілтеме арқылы дереу енгізіңіз.',
            'link': 'https://cyberquest-verify.example/login',
            'question': 'Хаттағы үш күмәнді белгіні таңдаңыз.',
            'options': ['Жіберушінің күмәнді домені', 'Асықтыру және қорқыту', 'Құпиясөз бен SMS кодын сұрау', 'Хатта тақырыптың болуы'],
            'complete': store.read()['mission_date'] == store.today()}


class MissionAnswer(BaseModel):
    answers: list[int] = Field(min_length=1, max_length=4)
    session_id: str | None = Field(default=None, pattern=r'^[a-f0-9]{32}$')


@router.post('/mission/submit')
def submit_mission(body: MissionAnswer):
    if len(set(body.answers)) != len(body.answers) or any(x not in range(4) for x in body.answers):
        raise HTTPException(422, 'Жауаптар жарамсыз.')
    awarded = progress.submit('phishing', set(body.answers) == {0, 1, 2}, body.session_id)
    if set(body.answers) != {0, 1, 2}:
        return {'correct': False, 'message': 'Доменді, асықтыратын сөздерді және сұралған деректерді тексеріңіз. Үш белгі болуы керек.'}
    return {'correct': True, 'xp': awarded, 'message': 'Дұрыс! Күмәнді домен, асықтыру және құпия деректерді сұрау — фишинг белгілері. Мұндай сілтемені ашпаңыз.'}


@router.post('/notifications/read')
def read_notifications():
    store.update(lambda p: p.update(notification_read=True))
    return {'ok': True}


class AssistantQuestion(BaseModel):
    message: str = Field(min_length=1, max_length=500)


@router.post('/assistant')
def assistant(body: AssistantQuestion):
    return {'answer': nexo.offline_reply(body.message)}

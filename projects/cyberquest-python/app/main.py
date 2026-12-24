from contextlib import closing
from pathlib import Path
from urllib.parse import urlencode
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool
from app.api.auth import router as auth_router
from app.api.missions import router as missions_router
from app.services import auth, store
from app.api.dashboard import router
from app.api.statistics import router as statistics_router
from app.api.labs import router as labs_router
from app.api.learning import router as learning_router
from app.api.preferences import router as preferences_router
from app.api.leaderboard import router as leaderboard_router
from app.api.achievements import router as achievements_router
from app.api.nexo import router as nexo_router
from app.services.learning import track_for
from app.services.learning_catalog import PATHS, find_lesson
from app.services.learning_tracks import school_lessons
from app.services.lab_catalog import ALL_LABS

STATIC = Path(__file__).parent / 'static'
app = FastAPI(title='CyberQuest: Cyber Academy', version='1.0.0')
app.include_router(auth_router)
app.include_router(missions_router)
app.include_router(router)
app.include_router(statistics_router)
app.include_router(labs_router)
app.include_router(learning_router)
app.include_router(preferences_router)
app.include_router(leaderboard_router)
app.include_router(achievements_router)
app.include_router(nexo_router)
app.mount('/static', StaticFiles(directory=STATIC), name='static')


@app.exception_handler(RequestValidationError)
async def validation_error(request, error):
    if request.url.path.startswith('/api/auth/'):
        return JSONResponse({'detail': 'Өрістерді дұрыс толтырыңыз.'}, status_code=422)
    return await request_validation_exception_handler(request, error)


@app.middleware('http')
async def authentication(request: Request, call_next):
    path = request.url.path
    asset = path.startswith('/static/') and not path.endswith('.html')
    if asset or path == '/health':
        return await call_next(request)
    if request.method in {'POST', 'PUT', 'PATCH', 'DELETE'}:
        origin = request.headers.get('origin')
        if (origin and origin.rstrip('/') != str(request.base_url).rstrip('/')) or request.headers.get('sec-fetch-site') == 'cross-site':
            return JSONResponse({'detail': 'Сұрау көзі расталмады.'}, status_code=403)
        if request.method != 'DELETE' and request.headers.get('content-type', '').split(';')[0].strip().lower() not in {'', 'application/json'}:
            return JSONResponse({'detail': 'Сұрауды JSON түрінде жіберіңіз.'}, status_code=415)
        if path.startswith('/api/auth/'):
            length = request.headers.get('content-length', '0')
            if not length.isdecimal() or int(length) > 16384:
                return JSONResponse({'detail': 'Сұрау тым үлкен.'}, status_code=413)
    token = request.cookies.get(auth.COOKIE_NAME)
    identity = await run_in_threadpool(auth.resolve_session, token)
    request.state.identity = identity
    public = path == '/login' or path.startswith('/api/auth/')
    if not identity and not public:
        login_url = '/login'
        if path.startswith('/labs/'):
            destination = path + ('?' + request.url.query if request.url.query else '')
            login_url += '?' + urlencode({'next': destination})
        response = (JSONResponse({'detail': 'Жалғастыру үшін кіріңіз.'}, status_code=401)
                    if path.startswith('/api/') else RedirectResponse(login_url, status_code=303))
        response.headers['Cache-Control'] = 'no-store'
        if token:
            response.delete_cookie(auth.COOKIE_NAME, path='/')
        return response
    context = store.bind_profile(identity['profile_id']) if identity else None
    try:
        response = await call_next(request)
    finally:
        if context is not None:
            store.reset_profile(context)
    response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'same-origin'
    response.headers['X-Frame-Options'] = 'DENY'
    return response


@app.get('/', include_in_schema=False)
def index():
    return FileResponse(STATIC / 'index.html')


@app.get('/statistics', include_in_schema=False, response_class=HTMLResponse)
def statistics_page():
    return render_page('statistics.html', 'Статистика')


def render_page(fragment_name, title):
    # One canonical sidebar/topbar/NEXO shell: only replace the main content.
    shell = (STATIC / 'index.html').read_text(encoding='utf-8')
    before, rest = shell.split('<main id="main" tabindex="-1">', 1)
    _, after = rest.split('</main>', 1)
    fragment = (STATIC / 'pages' / fragment_name).read_text(encoding='utf-8')
    if fragment_name in {'missions.html','mission-os.html'}:
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/missions.css?v=6">\n</head>')
    if fragment_name == 'statistics.html':
        before=before.replace('dashboard.js?v=156', 'dashboard.js?v=158')
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/statistics-reference.css?v=7">\n</head>')
    if fragment_name in {'learning.html', 'learning-lesson.html'}:
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/learning.css?v=8">\n</head>')
    if fragment_name == 'learning.html':
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/learning-reference.css?v=36">\n</head>')
    if fragment_name=='labs.html':
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/labs-catalog.css?v=4"><link rel="stylesheet" href="/static/css/labs-arena.css?v=12">\n</head>')
        before=before.replace('<body>', '<body class="labs-arena-shell">')
    if fragment_name=='nexo.html':
        before=before.replace('<body>', '<body class="nexo-shell">')
    if fragment_name=='settings.html':
        before=before.replace('dashboard.js?v=156', 'dashboard.js?v=159')
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/settings.css?v=4"><link rel="stylesheet" href="/static/css/settings-reference.css?v=12">\n</head>')
    if fragment_name=='leaderboard.html':
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/leaderboard.css?v=8">\n</head>')
    if fragment_name=='achievements.html':
        before=before.replace('</head>', '<link rel="stylesheet" href="/static/css/achievements.css?v=7">\n</head>')
    return before.replace('Басты бет · CyberQuest', title+' · CyberQuest') + '<main id="main" tabindex="-1">' + fragment + '</main>' + after


@app.get('/labs', include_in_schema=False, response_class=HTMLResponse)
def labs_page():
    return render_page('labs.html', 'Виртуалды зертханалар')


@app.get('/labs/{lab_id}', include_in_schema=False, response_class=HTMLResponse)
def lab_page(lab_id:str):
    lab=next((l for l in ALL_LABS if l['id']==lab_id),None)
    if not lab:raise HTTPException(404,'Зертхана табылмады.')
    return render_page('lab.html',lab['title'])


@app.get('/health')
def health():
    return {'status': 'ok', 'part': 1}


@app.get('/learning-path', include_in_schema=False, response_class=HTMLResponse)
def learning_page():
    return render_page('learning.html', 'Оқу жолы')


@app.get('/learning-path/{module_id}', include_in_schema=False, response_class=HTMLResponse)
@app.get('/learning-path/{module_id}/{lesson_number}', include_in_schema=False, response_class=HTMLResponse)
def learning_lesson(request: Request, module_id: str, lesson_number: int = 1):
    item=find_lesson(f'{module_id}-{lesson_number}')
    if not item: raise HTTPException(404, 'Сабақ табылмады.')
    with closing(store.connect()) as db:
        course = school_lessons(track_for(db))
    if item['id'] not in course and item['kind'] != 'project':
        alternative = next((key for key in course if find_lesson(key)['module_id'] == module_id), None)
        return RedirectResponse(find_lesson(alternative)['url'] if alternative else '/learning-path', status_code=307)
    if item['number'] != lesson_number:
        query='?' + request.url.query if request.url.query else ''
        return RedirectResponse(item['url'] + query,status_code=307)
    title = item['title'] if item['kind'] == 'project' else course[item['id']]['title']
    return render_page('learning-lesson.html', title)


@app.get('/settings',include_in_schema=False,response_class=HTMLResponse)
def settings_page():
    return render_page('settings.html','Баптаулар')


@app.get('/leaderboard', include_in_schema=False, response_class=HTMLResponse)
def leaderboard_page():
    return render_page('leaderboard.html', 'Көшбасшылар')


@app.get('/achievements', include_in_schema=False, response_class=HTMLResponse)
def achievements_page():
    return render_page('achievements.html','Жетістіктер')


@app.get('/nexo', include_in_schema=False, response_class=HTMLResponse)
def nexo_page():
    return render_page('nexo.html', 'NEXO көмекшісі')


@app.get('/missions', include_in_schema=False, response_class=HTMLResponse)
def missions_page():
    return render_page('missions.html','Миссиялар')


@app.get('/missions/{mission_id}', include_in_schema=False, response_class=HTMLResponse)
def mission_os_page(mission_id:str):
    from app.services.mission_catalog import BY_ID
    if mission_id not in BY_ID:raise HTTPException(404,'Миссия табылмады.')
    return render_page('mission-os.html',BY_ID[mission_id]['title'])

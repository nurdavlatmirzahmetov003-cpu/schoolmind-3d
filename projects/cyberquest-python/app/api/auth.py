from pathlib import Path
from contextlib import closing
import re

from fastapi import APIRouter, Request
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from app.services import auth


router = APIRouter(tags=['authentication'])
AUTH_PAGE = Path(__file__).resolve().parents[1] / 'static' / 'auth.html'


class Login(BaseModel):
    model_config = ConfigDict(extra='forbid')
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)
    remember: StrictBool = False


class Registration(BaseModel):
    model_config = ConfigDict(extra='forbid')
    name: str = Field(max_length=60)
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


def lab_return_target(request: Request) -> str:
    target = request.query_params.get('next', '')
    if (not target or len(target) > 2048 or '\\' in target
            or any(ord(char) < 32 or ord(char) == 127 for char in target)):
        return '/'
    path = target.partition('?')[0].partition('#')[0]
    return target if re.fullmatch(r'/labs/[a-z0-9-]+', path) else '/'


def session_response(request, token, duration, **extra):
    response = JSONResponse({'redirect': lab_return_target(request), **extra})
    response.set_cookie(auth.COOKIE_NAME, token, max_age=duration, httponly=True,
                        secure=request.url.scheme == 'https', samesite='lax', path='/')
    return response


@router.get('/login', include_in_schema=False)
def login_page(request: Request):
    if request.state.identity:
        return RedirectResponse(lab_return_target(request), status_code=303)
    response = FileResponse(AUTH_PAGE)
    if request.cookies.get(auth.COOKIE_NAME):
        response.delete_cookie(auth.COOKIE_NAME, path='/')
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; "
        "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    )
    return response


@router.get('/api/auth/status')
def status(request: Request):
    identity = request.state.identity
    with closing(auth.connect()) as db:
        legacy_available = not db.execute("SELECT 1 FROM auth_metadata WHERE key='legacy_claimed'").fetchone()
    response = {'authenticated': bool(identity), 'identity': identity, 'legacy_available': legacy_available}
    if 'next' in request.query_params:
        response['redirect'] = lab_return_target(request)
    return response


@router.post('/api/auth/register')
def register(body: Registration, request: Request):
    token, profile_id, legacy = auth.register(body.name, body.email, body.password,
                                            request.client.host if request.client else 'unknown',
                                            request.cookies.get(auth.COOKIE_NAME))
    return session_response(request, token, auth.SESSION_SECONDS,
                            profile_id=profile_id, legacy_preserved=legacy)


@router.post('/api/auth/login')
def login(body: Login, request: Request):
    token, duration = auth.login(body.email, body.password, body.remember,
                                request.client.host if request.client else 'unknown',
                                request.cookies.get(auth.COOKIE_NAME))
    return session_response(request, token, duration)


@router.post('/api/auth/demo')
def demo(request: Request):
    token, profile_id = auth.demo(request.client.host if request.client else 'unknown',
                                  request.cookies.get(auth.COOKIE_NAME))
    return session_response(request, token, auth.DEMO_SECONDS, profile_id=profile_id)


@router.post('/api/auth/logout')
def logout(request: Request):
    auth.revoke(request.cookies.get(auth.COOKIE_NAME))
    response = JSONResponse({'redirect': '/login'})
    response.delete_cookie(auth.COOKIE_NAME, path='/')
    return response

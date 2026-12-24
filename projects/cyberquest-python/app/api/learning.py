from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.services import learning

router = APIRouter(prefix='/api/learning-path')


@router.get('')
def overview(): return learning.summary()


class SelectTrack(BaseModel):
    track_id: str = Field(max_length=20)


@router.post('/track')
def select_track(body: SelectTrack): return learning.save_track(body.track_id)


@router.get('/lessons/{lesson_id}')
def lesson(lesson_id: str): return learning.lesson(lesson_id)


@router.post('/lessons/{lesson_id}/visit')
def visit(lesson_id: str): return learning.visit(lesson_id)


class ReadLesson(BaseModel):
    session_id: str = Field(pattern=r'^[a-f0-9]{32}$')
    track_id: str | None = Field(default=None,max_length=20)


@router.post('/lessons/{lesson_id}/read')
def read(lesson_id: str, body: ReadLesson): return learning.mark_read(lesson_id, body.session_id, body.track_id)


class PracticeAnswer(ReadLesson):
    values: dict[str,str | list[str]] = Field(max_length=10)


@router.post('/lessons/{lesson_id}/practice/start')
def start_practice(lesson_id: str, body: ReadLesson):
    return learning.start_practice(lesson_id,body.session_id)


@router.post('/lessons/{lesson_id}/practice')
def practice(lesson_id: str, body: PracticeAnswer):
    return learning.submit_practice(lesson_id,body.values,body.session_id,body.track_id)

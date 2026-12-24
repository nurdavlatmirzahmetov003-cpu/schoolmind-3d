from contextlib import closing
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.services import nexo, store

router = APIRouter(prefix='/api/nexo', tags=['nexo'])


class Question(BaseModel):
    message: str = Field(min_length=1, max_length=1600)
    context: str | None = Field(default=None, max_length=90)
    generation: int | None = Field(default=None, ge=0)


class PreferencesUpdate(BaseModel):
    suggestions: bool | None = None
    expanded: bool | None = None


def check_context(context):
    if nexo.canonical_context(context) not in nexo.TOPICS:
        raise HTTPException(422, 'Оқу тақырыбы табылмады.')


@router.get('')
def overview():
    return nexo.overview()


@router.get('/history')
def history(before: int = Query(gt=0)):
    with closing(store.connect()) as db:
        turns, more = nexo.history(db, before)
    return {'turns': turns, 'more': more}


@router.get('/context')
def context(context: str = Query(max_length=90),
            section: Literal['material', 'practice', 'video', 'presentation', 'overview', 'challenges', 'leaderboard'] | None = None):
    check_context(context)
    return nexo.context_card(context, section)


@router.patch('/preferences')
def preferences(body: PreferencesUpdate):
    return nexo.save_preferences(body.model_dump(exclude_none=True))


@router.delete('/history')
def reset():
    return nexo.reset()


@router.post('/messages')
def send(body: Question):
    message = body.message.strip()
    if not message:
        raise HTTPException(422, 'Сұрағыңызды жазыңыз.')
    if body.context:
        check_context(body.context)
    try:
        return nexo.ask(message, body.context, body.generation)
    except nexo.ConversationChanged:
        raise HTTPException(409, 'Сұхбат жаңартылды. Тарихты жүктеп, хабарды қайта жіберіңіз.')

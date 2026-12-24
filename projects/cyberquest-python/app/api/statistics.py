from contextlib import closing
from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.services import progress, statistics_overview, store

router = APIRouter(prefix='/api')


@router.get('/statistics')
def statistics():
    from app.api.dashboard import achievement_data
    with closing(store.connect()) as db:
        db.execute('BEGIN')
        data = progress.summary(connection=db)
        badges = achievement_data(data, connection=db)
        data['achievement_count'] = sum(a['unlocked'] for a in badges)
        data['overview'] = statistics_overview.overview(db, data, badges)
    data.pop('profile')
    return data


@router.get('/statistics/reports')
def reports():
    return progress.reports()


class StartTraining(BaseModel):
    content_key: str = Field(min_length=1, max_length=40)


class TrainingSession(BaseModel):
    session_id: str = Field(pattern=r'^[a-f0-9]{32}$')


class TrainingPulse(TrainingSession):
    active: bool = True


@router.post('/training/start')
def start(body: StartTraining):
    return progress.start(body.content_key)


@router.post('/training/tick')
def tick(body: TrainingPulse):
    return progress.tick(body.session_id, active=body.active)


@router.post('/training/stop')
def stop(body: TrainingSession):
    return progress.tick(body.session_id, stop=True)

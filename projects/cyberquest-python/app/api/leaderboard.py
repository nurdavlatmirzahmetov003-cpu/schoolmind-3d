from typing import Literal
from fastapi import APIRouter
from app.services.leaderboard import ranking

router = APIRouter(prefix='/api')


@router.get('/leaderboard')
def leaderboard(scope: Literal['overall', 'weekly', 'monthly', 'friends', 'university'] = 'overall'):
    # Same local identity as every current page; replace centrally when auth is added.
    return ranking(scope)

from fastapi import APIRouter,HTTPException
from app.services.achievements import hall

router=APIRouter(prefix='/api/achievements')


@router.get('')
def achievements():return hall()


@router.get('/{achievement_id}')
def detail(achievement_id:str):
    badge=next((b for b in hall()['badges'] if b['id']==achievement_id),None)
    if not badge:raise HTTPException(404,'Жетістік табылмады.')
    return badge

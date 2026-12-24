from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict
from app.services import preferences

router=APIRouter(prefix='/api/preferences')


class SavePreferences(BaseModel):
    model_config=ConfigDict(extra='forbid')
    preferences: preferences.Preferences


@router.get('')
def read():return preferences.read()


@router.post('')
def save(body: SavePreferences):return preferences.save(body.preferences)

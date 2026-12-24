from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from app.services import missions

router=APIRouter(prefix='/api/missions',tags=['missions'])

class Selection(BaseModel):
    model_config=ConfigDict(extra='forbid')
    group:str=Field(max_length=30)

class Action(BaseModel):
    model_config=ConfigDict(extra='forbid')
    action:str=Field(min_length=1,max_length=40)
    value:str=Field(default='',max_length=3000)

@router.get('')
def catalog():return missions.overview()

@router.post('/selection')
def selection(body:Selection):return missions.select_group(body.group)

@router.post('/{mission_id}/start')
def start(mission_id:str):return missions.start(mission_id)

@router.get('/{mission_id}/run')
def run(mission_id:str):return missions.get_run(mission_id)

@router.post('/{mission_id}/actions')
def action(mission_id:str,body:Action):return missions.act(mission_id,body.action,body.value)

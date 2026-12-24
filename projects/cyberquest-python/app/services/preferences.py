"""Local demo preferences for the existing shared profile; storage stays replaceable."""
from contextlib import closing
from typing import Literal
import json
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from app.services import store


class Preferences(BaseModel):
    model_config=ConfigDict(extra='forbid')
    theme: Literal['dark','light','contrast','calm','pastel','focus']='dark'
    neon_brightness: int=Field(default=100,ge=0,le=100)
    cursor_size: Literal['default','large','extra']='default'
    music_enabled: StrictBool=False
    music_volume: int=Field(default=25,ge=0,le=100)
    interface_scale: int=Field(default=100,ge=80,le=150)
    voice_rate: float=Field(default=1.0,ge=0.5,le=2)
    voice_uri: str=Field(default='',max_length=250)
    font_size: int=Field(default=16,ge=14,le=24)
    visual_effects: StrictBool=True
    time_limit: Literal['none','10','15','30']='none'
    animations: StrictBool=True
    reduced_motion: StrictBool=False
    simple_mode: StrictBool=False
    keyboard_help: StrictBool=True
    screen_reader: StrictBool=True
    focus_highlight: StrictBool=False
    color_safe: StrictBool=False
    text_to_speech: StrictBool=False
    subtitles: StrictBool=True
    sound_effects: StrictBool=False
    language: Literal['kk']='kk'
    font: Literal['system','arial','georgia']='system'
    line_spacing: Literal['default','comfortable','wide']='default'
    letter_spacing: Literal['normal','comfortable','wide']='normal'


def read(profile_id=None):
    profile_id = store.profile_id(profile_id)
    with closing(store.connect()) as db:
        row=db.execute('SELECT value,updated_at FROM profile_preferences WHERE profile_id=?',(profile_id,)).fetchone()
        profile=json.loads(db.execute('SELECT value FROM profile WHERE id=?',(profile_id,)).fetchone()['value'])
        xp=db.execute('SELECT COALESCE(SUM(xp),0) FROM rewards WHERE profile_id=?',(profile_id,)).fetchone()[0]
    value=Preferences.model_validate(json.loads(row['value']) if row else {}).model_dump()
    return dict(preferences=value,updated_at=row['updated_at'] if row else None,storage='sqlite_demo',
                profile=dict(id=profile_id,name=profile['name'],xp=xp,level=1+xp//500))


def save(value: Preferences, profile_id=None):
    profile_id = store.profile_id(profile_id)
    now=store.timestamp()
    with closing(store.connect()) as db,db:
        db.execute('INSERT INTO profile_preferences VALUES (?,?,?) ON CONFLICT(profile_id) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at',
                   (profile_id,json.dumps(value.model_dump(),ensure_ascii=False),now))
    return read(profile_id)

from contextlib import closing
from pathlib import Path
import tempfile
import unittest
from auth_support import TestClient
from app.main import app
from app.services import store
from app.services.preferences import Preferences
from app.services import preferences
from unittest.mock import patch
import json


class PreferencesTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.original=store.DB_PATH
        store.DB_PATH=Path(self.temp.name)/'preferences.sqlite3'
        self.client=TestClient(app)

    def tearDown(self):
        store.DB_PATH=self.original
        self.temp.cleanup()

    def test_default_preferences_preserve_existing_appearance(self):
        result=self.client.get('/api/preferences').json()
        self.assertEqual(result['preferences'],Preferences().model_dump())
        self.assertIsNone(result['updated_at'])
        self.assertEqual(result['profile']['xp'],0)
        self.assertEqual(result['preferences']['theme'],'dark')
        self.assertEqual(result['preferences']['interface_scale'],100)
        self.assertFalse(result['preferences']['text_to_speech'])
        self.assertFalse(result['preferences']['sound_effects'])

    def test_save_and_reload_without_progress_or_profile_mutation(self):
        self.client.post('/api/lesson/complete',json={'answer':1})
        before=self.client.get('/api/dashboard').json()
        value=Preferences(theme='light',interface_scale=110,voice_rate=1.25,reduced_motion=True,color_safe=True,font='arial',line_spacing='comfortable')
        response=self.client.post('/api/preferences',json={'preferences':value.model_dump()})
        self.assertEqual(response.status_code,200)
        self.assertEqual(response.json()['preferences'],value.model_dump())
        self.assertIsNotNone(response.json()['updated_at'])
        self.assertEqual(self.client.get('/api/preferences').json()['preferences'],value.model_dump())
        after=self.client.get('/api/dashboard').json()
        for key in ['xp','overall','modules','labs','achievement_count','name']:
            self.assertEqual(before[key],after[key])
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM profile_preferences').fetchone()[0],1)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM rewards').fetchone()[0],1)

    def test_validation_rejects_bad_values_without_writing(self):
        for update in [dict(theme='unknown'),dict(interface_scale=200),dict(voice_rate=0),dict(language='en'),dict(sound_effects='true'),dict(extra='value')]:
            values=Preferences().model_dump()|update
            self.assertEqual(self.client.post('/api/preferences',json={'preferences':values}).status_code,422)
        self.assertEqual(self.client.get('/api/preferences').json()['preferences'],Preferences().model_dump())
        self.assertIsNone(self.client.get('/api/preferences').json()['updated_at'])

    def test_replacing_preferences_does_not_accumulate_rows(self):
        for theme in ['contrast','light','dark']:
            response=self.client.post('/api/preferences',json={'preferences':Preferences(theme=theme).model_dump()})
            self.assertEqual(response.status_code,200)
        self.assertEqual(self.client.get('/api/preferences').json()['preferences']['theme'],'dark')
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM profile_preferences').fetchone()[0],1)

    def test_settings_reuses_shell_and_preserves_other_routes(self):
        page=self.client.get('/settings')
        self.assertEqual(page.status_code,200)
        for marker in ['id="sidebar"','class="topbar"','class="nexo-card"']:
            self.assertEqual(page.text.count(marker),1)
        for label in ['Жалпы','Қолжетімділік','Оқу параметрлері','Дыбыс және медиа','Тіл және мәтін','Көрініс және дизайн','Профиль']:
            self.assertIn(label,page.text)
        for url in ['/','/statistics','/labs','/learning-path','/learning-path/network/1']:
            response=self.client.get(url)
            self.assertEqual(response.status_code,200)
            self.assertIn('href="/settings"',response.text)
            self.assertNotIn('/static/css/settings.css',response.text)
        self.assertEqual(len(self.client.get('/api/labs').json()['labs']),9)
        self.assertEqual(self.client.get('/api/search?q=Баптаулар').json()['results'][0]['action'],'settings')

    def test_settings_artwork_and_runtime_assets(self):
        for url in ['/static/js/preferences.js','/static/js/settings.js','/static/css/preferences.css','/static/css/settings.css','/static/assets/settings/banner.webp','/static/assets/settings/light.webp']:
            self.assertEqual(self.client.get(url).status_code,200)

    def test_old_settings_gain_new_defaults_without_overwriting_saved_choices(self):
        with closing(store.connect()) as db,db:
            db.execute('INSERT INTO profile_preferences VALUES (1,?,?)',(json.dumps({'theme':'light','interface_scale':110,'font':'georgia'}),100))
        saved=self.client.get('/api/preferences').json()['preferences']
        self.assertEqual(saved['theme'],'light')
        self.assertEqual(saved['font'],'georgia')
        self.assertEqual(saved['font_size'],16)
        self.assertEqual(saved['time_limit'],'none')
        with closing(store.connect()) as db:
            self.assertEqual(json.loads(db.execute('SELECT value FROM profile_preferences').fetchone()[0]),{'theme':'light','interface_scale':110,'font':'georgia'})

    def test_full_preferences_boundaries_and_future_profile_isolation(self):
        values=Preferences(theme='contrast',interface_scale=150,font_size=24,voice_rate=2,time_limit='15',voice_uri='kk-local',visual_effects=False)
        with closing(store.connect()) as db,db:
            profile=db.execute('SELECT value FROM profile WHERE id=1').fetchone()[0]
            db.execute('INSERT INTO profile VALUES (2,?)',(profile,))
        preferences.save(values,profile_id=2)
        self.assertEqual(preferences.read(2)['preferences'],values.model_dump())
        self.assertEqual(preferences.read(1)['preferences'],Preferences().model_dump())
        for invalid in [dict(interface_scale=151),dict(font_size=13),dict(time_limit='1'),dict(visual_effects='no')]:
            self.assertEqual(self.client.post('/api/preferences',json={'preferences':Preferences().model_dump()|invalid}).status_code,422)
        self.assertEqual(self.client.post('/api/preferences',json={'profile_id':2,'preferences':values.model_dump()}).status_code,422)

    def test_practice_time_limits_resume_and_expire_without_awarding_or_resetting(self):
        self.client.post('/api/preferences',json={'preferences':Preferences(time_limit='10').model_dump()})
        lesson='crypto-1'
        token=self.client.post('/api/training/start',json={'content_key':'path:crypto:intro'}).json()['session_id']
        url='/api/learning-path/lessons/'+lesson+'/practice'
        body={'session_id':token}
        started=self.client.post(url+'/start',json=body).json()
        self.assertEqual(started['limit_seconds'],600)
        self.client.post('/api/preferences',json={'preferences':Preferences(time_limit='15').model_dump()})
        resumed=self.client.post(url+'/start',json=body).json()
        self.assertEqual(resumed['started_at'],started['started_at'])
        self.assertEqual(resumed['limit_seconds'],600)
        with patch.object(store,'timestamp',return_value=started['started_at']+601):
            response=self.client.post(url,json=body|{'values':{}})
            self.assertEqual(response.status_code,409)
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM learning_practice_attempts').fetchone()[0],0)
            self.assertEqual(db.execute('SELECT count(*) FROM rewards').fetchone()[0],0)
        token2=self.client.post('/api/training/start',json={'content_key':'path:crypto:intro'}).json()['session_id']
        self.assertEqual(self.client.post(url+'/start',json={'session_id':token2}).json()['limit_seconds'],900)
        self.assertEqual(self.client.post('/api/learning-path/lessons/web-1/practice/start',json=body).status_code,422)

    def test_unlimited_and_thirty_minute_practice_settings_preserve_reading(self):
        for limit,seconds in [('none',None),('30',1800)]:
            self.client.post('/api/preferences',json={'preferences':Preferences(time_limit=limit).model_dump()})
            token=self.client.post('/api/training/start',json={'content_key':'path:crypto:intro'}).json()['session_id']
            self.assertEqual(self.client.post('/api/learning-path/lessons/crypto-1/practice/start',json={'session_id':token}).json()['limit_seconds'],seconds)
            self.assertEqual(self.client.post('/api/learning-path/lessons/crypto-1/read',json={'session_id':token}).status_code,200)
        self.assertEqual(self.client.get('/api/learning-path').json()['completed_lessons'],1)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)

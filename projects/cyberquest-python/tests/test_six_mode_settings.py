from contextlib import closing
from pathlib import Path
import json
import tempfile
import unittest
from auth_support import TestClient
from app.main import app
from app.services import store,preferences
from app.services.preferences import Preferences


class SixModeSettingsTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.original=store.DB_PATH
        store.DB_PATH=Path(self.temp.name)/'six-modes.sqlite3'
        self.client=TestClient(app)

    def tearDown(self):
        store.DB_PATH=self.original
        self.temp.cleanup()

    def test_six_modes_persist_without_touching_earned_progress(self):
        self.client.post('/api/lesson/complete',json={'answer':1})
        before=self.client.get('/api/dashboard').json()
        with closing(store.connect()) as db:
            preserved={table:list(map(tuple,db.execute('SELECT * FROM '+table))) for table in ['profile','rewards','completions','attempts']}
        for mode in ['dark','light','contrast','calm','pastel','focus']:
            value=Preferences(theme=mode,neon_brightness=45,cursor_size='large',music_enabled=True,music_volume=35).model_dump()
            response=self.client.post('/api/preferences',json={'preferences':value})
            self.assertEqual(response.status_code,200)
            self.assertEqual(self.client.get('/api/preferences').json()['preferences'],value)
            for key in ['xp','overall','modules','labs','achievement_count']:
                self.assertEqual(self.client.get('/api/dashboard').json()[key],before[key])
        with closing(store.connect()) as db:
            for table,rows in preserved.items():self.assertEqual(list(map(tuple,db.execute('SELECT * FROM '+table))),rows)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM profile_preferences').fetchone()[0],1)

    def test_legacy_values_gain_safe_audio_cursor_defaults_without_rewriting(self):
        old={'theme':'contrast','interface_scale':125,'font_size':20,'sound_effects':True}
        with closing(store.connect()) as db,db:db.execute('INSERT INTO profile_preferences VALUES (1,?,?)',(json.dumps(old),99))
        value=preferences.read()['preferences']
        for key,v in old.items():self.assertEqual(value[key],v)
        self.assertFalse(value['music_enabled'])
        self.assertEqual(value['music_volume'],25)
        self.assertEqual(value['cursor_size'],'default')
        self.assertEqual(value['neon_brightness'],100)
        with closing(store.connect()) as db:self.assertEqual(json.loads(db.execute('SELECT value FROM profile_preferences').fetchone()[0]),old)

    def test_new_controls_validate_and_defaults_do_not_reset_learning(self):
        for update in [dict(neon_brightness=-1),dict(neon_brightness=101),dict(music_volume=101),dict(music_volume=-5),dict(music_enabled='true'),dict(cursor_size='giant'),dict(theme='sepia')]:
            self.assertEqual(self.client.post('/api/preferences',json={'preferences':Preferences().model_dump()|update}).status_code,422)
        for update in [dict(neon_brightness=0,music_volume=0,cursor_size='extra'),dict(neon_brightness=100,music_volume=100,music_enabled=True)]:
            value=Preferences().model_dump()|update
            self.assertEqual(self.client.post('/api/preferences',json={'preferences':value}).json()['preferences'],value)
        self.client.post('/api/preferences',json={'preferences':Preferences().model_dump()})
        self.assertEqual(self.client.get('/api/preferences').json()['preferences'],Preferences().model_dump())
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)

    def test_all_routes_share_theme_runtime_and_one_shell(self):
        urls=['/','/settings','/statistics','/achievements','/leaderboard','/learning-path','/learning-path/network/1']
        urls += ['/labs/'+lab['id']+'?view='+view for lab in self.client.get('/api/labs').json()['labs'] for view in ['overview','challenges','leaderboard']]
        for url in urls:
            page=self.client.get(url)
            self.assertEqual(page.status_code,200,url)
            self.assertEqual(page.text.count('id="sidebar"'),1,url)
            self.assertEqual(page.text.count('class="nexo-card"'),1,url)
            self.assertIn('/static/css/themes.css',page.text,url)
            self.assertIn('/static/js/preferences.js?v=5',page.text,url)
            if url!='/settings':self.assertNotIn('settings-reference.css',page.text,url)
        for asset in ['hero','calm','pastel','focus','cubes','book','access','globe','crystals']:
            self.assertEqual(self.client.get('/static/assets/settings/reference-v3/'+asset+'.webp').status_code,200)
        for asset in ['/static/js/ambient-music.js','/static/css/themes.css','/static/css/settings-reference.css','/static/assets/cursor-large.svg','/static/assets/cursor-extra.svg']:
            self.assertEqual(self.client.get(asset).status_code,200)

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime,timedelta,timezone
from pathlib import Path
import json
import tempfile
import unittest
from unittest.mock import patch
from auth_support import TestClient
from app.main import app
from app.services import store
from app.services.achievements import hall
from app.services.learning_catalog import LESSONS


class AchievementTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.original=store.DB_PATH
        store.DB_PATH=Path(self.temp.name)/'achievements.sqlite3';self.client=TestClient(app)

    def tearDown(self):
        store.DB_PATH=self.original;self.temp.cleanup()

    def test_fresh_profile_zero_six_categories_and_no_reward_claims(self):
        data=self.client.get('/api/achievements').json()
        self.assertEqual((data['xp'],data['unlocked'],data['overall'],data['streak']['current']),(0,0,0,0))
        self.assertEqual((len(data['categories']),len(data['badges'])),(6,12))
        self.assertEqual(sum(c['total'] for c in data['categories']),data['total'])
        self.assertEqual(data['recent'],[]);self.assertIsNone(data['rank'])
        self.assertEqual((data['completed_modules'],data['module_total'],data['completed_labs'],data['lab_total'],data['completed_missions']),
                         (0,7,0,9,0))
        self.assertTrue(all(not b['unlocked'] and b['bonus_xp']==0 and not b['bonus_available'] for b in data['badges']))
        self.assertEqual(self.client.post('/api/achievements',json={'xp':500}).status_code,405)
        self.assertEqual(self.client.get('/api/achievements/unknown').status_code,404)

    def test_completion_updates_every_section_and_persists_without_bonus_xp(self):
        self.client.post('/api/lesson/complete',json={'answer':1})
        self.client.post('/api/mission/submit',json={'answers':[0,1,2]})
        first=self.client.get('/api/achievements').json()
        self.assertEqual(first['xp'],230);self.assertEqual(first['unlocked'],3)
        self.assertEqual(first['completed_missions'],1)
        self.assertEqual({b['id'] for b in first['badges'] if b['unlocked']},{'first','shield','lock'})
        self.assertEqual(first['unlocked'],self.client.get('/api/dashboard').json()['achievement_count'])
        self.assertEqual(first['unlocked'],self.client.get('/api/statistics').json()['achievement_count'])
        again=TestClient(app).get('/api/achievements').json()
        self.assertEqual(first['badges'],again['badges'])
        self.assertEqual(again['streak']['current'],self.client.get('/api/dashboard').json()['streak'])
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM earned_achievements').fetchone()[0],3)
            self.assertEqual(db.execute('SELECT sum(xp) FROM rewards').fetchone()[0],230)

    def test_new_reading_and_practice_conditions_are_real_and_shared(self):
        with closing(store.connect()) as db,db:
            for lesson in LESSONS[:10]:db.execute('INSERT INTO completions VALUES (1,?,?,?)',(lesson['content_key'],store.timestamp(),'reading'))
            web=next(l for l in LESSONS if l['module_id']=='web')
            db.execute('INSERT INTO completions VALUES (1,?,?,?)',(web['practice_key'],store.timestamp(),'learning-practice'))
            db.execute("INSERT INTO completions VALUES (1,'lab:phishing-trace',?,'lab')",(store.timestamp(),))
        data=self.client.get('/api/achievements').json();flags={b['id']:b for b in data['badges']}
        for name in ['first','book','code','flag','lab']:self.assertTrue(flags[name]['unlocked'],name)
        self.assertEqual(flags['book']['current'],10);self.assertEqual(flags['code']['progress'],100)
        self.assertEqual(data['xp'],0)
        self.assertEqual((data['completed_modules'],data['completed_labs']),(5,1))
        self.assertEqual(self.client.get('/api/learning-path').json()['completed_modules'],0)
        self.assertEqual(data['unlocked'],self.client.get('/api/dashboard').json()['achievement_count'])

    def test_streak_badges_survive_a_broken_streak_and_reading_counts_as_activity(self):
        zone=timezone(timedelta(hours=6));last=datetime(2026,11,10,12,tzinfo=zone)
        with closing(store.connect()) as db,db:
            for i in range(7):
                day=last-timedelta(days=6-i)
                db.execute('INSERT INTO attempts(profile_id,content_key,score,correct,created_at,local_day) VALUES (1,?,0,0,?,?)',('phishing',day.timestamp(),day.date().isoformat()))
        with patch.object(store,'today',return_value='2026-11-10'):
            data=self.client.get('/api/achievements').json()
            self.assertEqual(data['streak']['current'],7)
            self.assertTrue(next(b for b in data['badges'] if b['id']=='crown')['unlocked'])
        with patch.object(store,'today',return_value='2026-12-01'):
            data=self.client.get('/api/achievements').json()
            self.assertEqual(data['streak']['current'],0);self.assertEqual(data['streak']['best'],7)
            self.assertTrue(next(b for b in data['badges'] if b['id']=='fire')['unlocked'])
        token=self.client.post('/api/training/start',json={'content_key':'path:crypto:intro'}).json()['session_id']
        self.client.post('/api/learning-path/lessons/crypto-1/read',json={'session_id':token})
        self.assertGreaterEqual(self.client.get('/api/dashboard').json()['streak'],1)

    def test_unknown_historical_dates_are_not_replaced_by_observation_time(self):
        with closing(store.connect()) as db,db:
            db.execute("INSERT INTO completions VALUES(1,'firewall',NULL,'legacy')")
            db.execute("INSERT INTO rewards VALUES(1,'lesson:firewall',80,NULL,NULL)")
        data=self.client.get('/api/achievements').json()
        for badge in data['recent']:self.assertIsNone(badge['unlocked_at'])
        self.assertEqual(data['xp'],80)
        with closing(store.connect()) as db:
            self.assertTrue(all(r['unlocked_at'] is None for r in db.execute('SELECT * FROM earned_achievements')))

    def test_xp_threshold_uses_recorded_crossing_time_without_new_rewards(self):
        with closing(store.connect()) as db,db:
            db.execute("INSERT INTO rewards VALUES(1,'earned-one',9000,NULL,100)")
            db.execute("INSERT INTO rewards VALUES(1,'earned-two',1000,NULL,200)")
        badge=self.client.get('/api/achievements/top').json()
        self.assertTrue(badge['unlocked']);self.assertEqual(badge['unlocked_at'],200)
        self.assertEqual(badge['current'],10000)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],10000)
        with closing(store.connect()) as db:self.assertEqual(db.execute('SELECT count(*) FROM rewards').fetchone()[0],2)

    def test_concurrent_sync_is_idempotent_and_profile_ledgers_are_isolated(self):
        with closing(store.connect()) as db,db:
            value=db.execute('SELECT value FROM profile WHERE id=1').fetchone()[0]
            db.execute('INSERT INTO profile VALUES(2,?)',(value,))
            db.execute("INSERT INTO completions VALUES(2,'firewall',?,'training')",(store.timestamp(),))
            db.execute("INSERT INTO rewards VALUES(2,'lesson:firewall',80,NULL,?)",(store.timestamp(),))
        with ThreadPoolExecutor(max_workers=4) as pool:
            results=list(pool.map(lambda _:hall(2),range(6)))
        self.assertTrue(all(r['unlocked']==2 for r in results))
        self.assertEqual(self.client.get('/api/achievements').json()['unlocked'],0)
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM earned_achievements WHERE profile_id=2').fetchone()[0],2)

    def test_shell_routes_search_and_art_preserve_existing_platform(self):
        page=self.client.get('/achievements');self.assertEqual(page.status_code,200)
        for marker in ['id="sidebar"','class="topbar"','class="nexo-card"']:self.assertEqual(page.text.count(marker),1)
        for marker in ['id="ah-wheel"','id="ah-plan"','id="ah-categories"','id="ah-collectibles"']:self.assertIn(marker,page.text)
        for route in ['/','/learning-path','/labs','/settings','/statistics','/leaderboard']:
            response=self.client.get(route);self.assertEqual(response.status_code,200)
            self.assertIn('href="/achievements"',response.text)
            self.assertNotIn('/static/css/achievements.css',response.text)
        self.assertEqual(len(self.client.get('/api/labs').json()['labs']),9)
        for route in ['/static/js/achievements.js','/static/css/achievements.css','/static/assets/achievements/hall.webp','/static/assets/achievements/badges.webp']:self.assertEqual(self.client.get(route).status_code,200)
        self.assertEqual(self.client.get('/api/search?q=жетістіктер').json()['results'][0]['action'],'achievements')

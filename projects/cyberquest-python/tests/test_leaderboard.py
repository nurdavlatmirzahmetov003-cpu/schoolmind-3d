from contextlib import closing
from datetime import datetime, timezone, timedelta
from pathlib import Path
import json
import tempfile
import unittest
from unittest.mock import patch
from auth_support import TestClient
from app.main import app
from app.services import store


class LeaderboardTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = store.DB_PATH
        store.DB_PATH = Path(self.temp.name)/'ranking.sqlite3'
        self.client = TestClient(app)
        self.now = datetime(2026,11,10,12,tzinfo=timezone(timedelta(hours=6))).timestamp()
        self.clock = patch.object(store,'timestamp',return_value=self.now)
        self.clock.start()
        with closing(store.connect()):
            pass

    def tearDown(self):
        self.clock.stop()
        store.DB_PATH = self.original
        self.temp.cleanup()

    def member(self,pid,name='Тест агенті',role='student',university='Тест университеті',visible=1):
        with closing(store.connect()) as db,db:
            value=json.loads(db.execute('SELECT value FROM profile WHERE id=1').fetchone()['value'])
            value['name']=name
            db.execute('INSERT OR REPLACE INTO profile VALUES (?,?)',(pid,json.dumps(value)))
            db.execute('INSERT INTO ranking_memberships VALUES (?,?,?,?,?,?)',(pid,role,university,self.now-86400,visible,'cyan' if role=='teacher' else 'violet'))

    def reward(self,pid,key,xp,when):
        with closing(store.connect()) as db,db:
            db.execute('INSERT INTO rewards VALUES (?,?,?,NULL,?)',(pid,key,xp,when))

    def test_demo_profile_is_not_a_registered_agent_and_totals_are_preserved(self):
        self.client.post('/api/lesson/complete',json={'answer':1})
        before=self.client.get('/api/dashboard').json()
        data=self.client.get('/api/leaderboard').json()
        self.assertEqual(data['top'],[])
        self.assertEqual(data['podium'],[])
        self.assertEqual(data['registered_count'],0)
        self.assertIsNone(data['personal']['rank'])
        self.assertFalse(data['personal']['registered'])
        self.assertEqual(data['personal']['xp'],before['xp'])
        self.assertEqual(data['personal']['next_level_xp'],420)
        self.assertEqual(before,self.client.get('/api/dashboard').json())
        with closing(store.connect()) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM ranking_memberships').fetchone()[0],0)

    def test_registered_roles_use_the_existing_wallet_and_achievement_rules(self):
        self.member(1,'Оқушы')
        self.member(2,'Ұстаз',role='teacher')
        self.reward(2,'earned',1200,self.now-20)
        self.client.post('/api/lesson/complete',json={'answer':1})
        data=self.client.get('/api/leaderboard').json()
        self.assertEqual([a['profile_id'] for a in data['top']],[2,1])
        self.assertEqual(data['top'][0]['xp'],1200)
        self.assertEqual(data['top'][0]['level'],3)
        self.assertEqual(data['top'][0]['role'],'teacher')
        self.assertEqual(data['top'][0]['achievements'],0)
        self.assertEqual(data['top'][1]['achievements'],self.client.get('/api/dashboard').json()['achievement_count'])
        self.assertEqual(data['personal']['rank'],2)
        self.assertEqual(data['personal']['xp'],80)
        self.assertFalse(data['rewards_available'])

    def test_period_boundaries_exclude_undated_and_future_events(self):
        self.member(1)
        monday=datetime(2026,11,9,tzinfo=timezone(timedelta(hours=6))).timestamp()
        month=datetime(2026,11,1,tzinfo=timezone(timedelta(hours=6))).timestamp()
        self.reward(1,'undated',90,None)
        self.reward(1,'before-month',20,month-1)
        self.reward(1,'month-start',30,month)
        self.reward(1,'before-week',40,monday-1)
        self.reward(1,'mission:boundary',50,monday)
        self.reward(1,'present',60,self.now)
        self.reward(1,'future',70,self.now+1)
        weekly=self.client.get('/api/leaderboard?scope=weekly').json()
        monthly=self.client.get('/api/leaderboard?scope=monthly').json()
        overall=self.client.get('/api/leaderboard').json()
        self.assertEqual(weekly['top'][0]['xp'],110)
        self.assertEqual(weekly['top'][0]['missions'],1)
        self.assertEqual(monthly['top'][0]['xp'],180)
        self.assertEqual(overall['top'][0]['xp'],360)
        self.assertEqual(weekly['personal']['xp'],360)
        self.assertEqual(weekly['period_start'],monday)
        self.assertEqual(monthly['period_start'],month)
        self.assertEqual(weekly['rising'][0]['xp_growth'],70)

    def test_ties_top_ten_limit_visibility_and_no_invented_growth(self):
        for pid in range(1,13):
            self.member(pid,name=f'Агент {pid}',visible=pid!=12)
            self.reward(pid,'earned',100 if pid<3 else 90-pid,self.now-10)
        self.reward(12,'hidden',90000,self.now)
        data=self.client.get('/api/leaderboard').json()
        self.assertEqual(len(data['top']),10)
        self.assertEqual(data['participant_count'],11)
        self.assertEqual([a['rank'] for a in data['top'][:3]],[1,1,3])
        self.assertNotIn(12,[a['profile_id'] for a in data['top']])
        self.assertEqual(data['personal']['rank'],1)
        self.assertEqual(len(data['rising']),3)
        self.assertTrue(all(a['xp_growth']>0 for a in data['rising']))

    def test_legacy_mission_with_recorded_day_counts_in_the_correct_period(self):
        self.member(1)
        with closing(store.connect()) as db,db:
            db.execute("INSERT INTO rewards VALUES (1,'mission:2026-11-01',150,'2026-11-01',NULL)")
        weekly=self.client.get('/api/leaderboard?scope=weekly').json()['top'][0]
        monthly=self.client.get('/api/leaderboard?scope=monthly').json()['top'][0]
        self.assertEqual((weekly['xp'],weekly['missions']),(0,0))
        self.assertEqual((monthly['xp'],monthly['missions']),(150,1))

    def test_university_scope_is_from_the_shared_membership(self):
        self.assertEqual(self.client.get('/api/leaderboard?scope=university').json()['state'],'university_missing')
        self.member(1,university='A')
        self.member(2,university='B')
        self.member(3,university='A')
        self.reward(2,'earned',900,self.now)
        self.reward(3,'earned',100,self.now)
        data=self.client.get('/api/leaderboard?scope=university').json()
        self.assertEqual([a['profile_id'] for a in data['top']],[3,1])
        self.assertEqual(data['participant_count'],2)
        self.assertEqual(data['personal']['university'],'A')
        self.assertEqual([a['profile_id'] for a in data['rising']],[3])

    def test_no_activity_has_no_rising_agents_or_fake_rank_movement(self):
        self.member(1)
        self.reward(1,'old',900,self.now-30*86400)
        data=self.client.get('/api/leaderboard?scope=weekly').json()
        self.assertEqual(data['rising'],[])
        self.assertEqual(data['top'][0]['xp'],0)
        self.assertNotIn('rank_change',data['personal'])
        self.assertEqual(self.client.get('/api/leaderboard?scope=invalid').status_code,422)
        self.assertEqual(self.client.post('/api/leaderboard',json={'xp':99999}).status_code,405)

    def test_friends_require_visible_accepted_memberships_and_keep_own_rank(self):
        def board():
            return self.client.get('/api/leaderboard?scope=friends').json()

        self.assertEqual(board()['state'],'friends_unregistered')
        self.member(1)
        self.assertEqual(board()['state'],'friends_empty')
        for pid in range(2,6):
            self.member(pid,visible=pid!=3)
            self.reward(pid,'earned',200+pid,self.now-5)
        self.reward(1,'earned',100,self.now-5)
        with closing(store.connect()) as db,db:
            db.executemany('INSERT INTO ranking_friendships VALUES (?,?,?)',[
                (1,2,self.now-5),(1,3,self.now-5),(1,4,self.now+10)
            ])
        result=board()
        self.assertEqual([a['profile_id'] for a in result['top']],[2,1])
        self.assertEqual(result['personal']['rank'],2)
        self.assertEqual(result['personal']['xp_to_next_rank'],103)
        self.assertEqual(result['personal']['next_rank'],1)

    def test_season_and_rewards_come_from_configuration(self):
        default=self.client.get('/api/leaderboard').json()
        self.assertEqual(default['season']['start'],'2026-11-01')
        self.assertEqual(default['season']['end'],'2026-11-30')
        config=Path(self.temp.name)/'season.json'
        config.write_text(json.dumps({
            'season':{'title':'Тексеру маусымы','schedule':'fixed','start':'2026-12-01','end':'2026-12-15'},
            'rewards':[{'rank':2,'title':'Тексеру сандығы','description':'Тексеру сипаттамасы'}]
        }),encoding='utf-8')
        with patch.dict('os.environ',{'CYBERQUEST_LEADERBOARD_CONFIG':str(config)}):
            result=self.client.get('/api/leaderboard').json()
        self.assertEqual(result['season']['status'],'upcoming')
        self.assertEqual(result['season']['title'],'Тексеру маусымы')
        self.assertEqual([r['rank'] for r in result['rewards']],[2])
        self.assertFalse(result['rewards_available'])

    def test_shared_shell_search_assets_and_existing_pages(self):
        page=self.client.get('/leaderboard')
        self.assertEqual(page.status_code,200)
        for marker in ['id="sidebar"','class="topbar"','class="nexo-card"']:
            self.assertEqual(page.text.count(marker),1)
        self.assertEqual(page.text.count('data-lb-scope='),4)
        self.assertIn('id="lb-table-body"',page.text)
        for url in ['/','/statistics','/labs','/learning-path','/settings']:
            response=self.client.get(url)
            self.assertEqual(response.status_code,200)
            self.assertIn('href="/leaderboard"',response.text)
            self.assertNotIn('/static/css/leaderboard.css',response.text)
        for url in ['/static/js/leaderboard.js','/static/css/leaderboard.css','/static/assets/leaderboard/arena.webp','/static/assets/leaderboard/agents.webp']:
            self.assertEqual(self.client.get(url).status_code,200)
        self.assertEqual(self.client.get('/api/search?q=Көшбасшылар').json()['results'][0]['action'],'leaderboard')

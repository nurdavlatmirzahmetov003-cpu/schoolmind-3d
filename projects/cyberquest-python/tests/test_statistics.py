from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from auth_support import TestClient
from app.main import app
from app.services import activity, store
from app.services.learning_catalog import LESSONS


class StatisticsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = store.DB_PATH
        store.DB_PATH = Path(self.temp.name) / 'profile.sqlite3'
        self.client = TestClient(app)

    def tearDown(self):
        store.DB_PATH = self.original
        self.temp.cleanup()

    def test_fresh_profile_starts_at_zero_and_shares_totals(self):
        stats = self.client.get('/api/statistics').json()
        home = self.client.get('/api/dashboard').json()
        self.assertEqual(len(stats['modules']), 10)
        self.assertEqual(sum(m['available'] for m in stats['modules']), 8)
        for key in ['xp', 'overall', 'achievement_count']:
            self.assertEqual(stats[key], 0)
            self.assertEqual(home[key], stats[key])
        self.assertEqual(stats['scenario_attempts'], 0)
        self.assertEqual(stats['lab_seconds'], 0)
        self.assertTrue(all(m['progress'] == 0 for m in stats['modules']))
        self.assertEqual(home['streak'], 0)
        self.assertEqual(home['modules'], 0)
        overview = stats['overview']
        self.assertEqual((overview['progress'], overview['completed_modules'], overview['completed_lessons']), (0, 0, 0))
        self.assertEqual((overview['module_total'], overview['lesson_total']), (7, 14))
        self.assertEqual(len(overview['days']), 56)
        self.assertTrue(all(day['count'] == 0 for day in overview['days']))
        self.assertTrue(all(skill['value'] == 0 for skill in overview['skills']))
        self.assertFalse(overview['weekly']['has_data'])
        self.assertEqual(overview['history'], [])

    def test_statistics_reuses_single_existing_shell(self):
        page = self.client.get('/statistics')
        self.assertEqual(page.status_code, 200)
        self.assertEqual(page.text.count('id="sidebar"'), 1)
        self.assertEqual(page.text.count('class="topbar"'), 1)
        self.assertEqual(page.text.count('class="nexo-card"'), 1)
        self.assertNotIn('class="hero panel"', page.text)
        self.assertIn('id="statistics-page"', page.text)
        for panel in ('overview', 'modules', 'labs', 'missions', 'activity'):
            self.assertIn('id="st-panel-' + panel + '"', page.text)
        self.assertIn('href="/statistics"', self.client.get('/').text)

    def test_results_scores_reports_and_homepage_sync(self):
        self.client.post('/api/lesson/complete', json={'answer': 1})
        self.client.post('/api/mission/submit', json={'answers': [0]})
        self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]})
        stats = self.client.get('/api/statistics').json()
        home = self.client.get('/api/dashboard').json()
        self.assertEqual(stats['xp'], 230)
        self.assertEqual(stats['overall'], 20)
        self.assertEqual(stats['completed_modules'], 2)
        self.assertEqual(stats['scenario_attempts'], 2)
        self.assertEqual(stats['average_score'], 50)
        self.assertEqual(stats['best_score'], 100)
        for key in ['xp', 'overall', 'achievement_count']:
            self.assertEqual(stats[key], home[key])
        reports = self.client.get('/api/statistics/reports').json()['reports']
        self.assertEqual([r['score'] for r in reports], [100, 0, 100])
        overview = stats['overview']
        self.assertEqual(overview['completed_missions'], 1)
        self.assertEqual(sum(item['xp'] for item in overview['history']), 230)
        self.assertTrue(any(day['count'] for day in overview['days']))
        self.assertTrue(overview['weekly']['has_data'])

    def test_learning_calendar_and_skill_history_use_verified_dates(self):
        dated = datetime(2026, 11, 2, 14, tzinfo=activity.ZONE).timestamp()
        with closing(store.connect()) as db, db:
            db.execute("INSERT INTO completions VALUES(1,?,?,'reading')", (LESSONS[0]['content_key'], dated))
            db.execute("INSERT INTO completions VALUES(1,?,NULL,'legacy')", (LESSONS[1]['content_key'],))
        with patch.object(store, 'today', return_value='2026-11-09'):
            overview = self.client.get('/api/statistics').json()['overview']
        self.assertEqual(overview['completed_lessons'], 2)
        self.assertEqual(next(day['count'] for day in overview['days'] if day['date']=='2026-11-02'), 1)
        self.assertTrue(all(day['count']==0 for day in overview['days'] if day['future']))
        self.assertEqual(overview['weekly']['label'], 'Теория')
        self.assertEqual([week['value'] for week in overview['weekly']['weeks']], [0, 0, 7, 7])
        self.assertTrue(any(item['day'] is None for item in overview['history']))

    def test_unavailable_module_cannot_award_progress(self):
        self.assertEqual(self.client.post('/api/training/start', json={'content_key': 'crypto'}).status_code, 404)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'], 0)

    def test_measured_time_ignores_long_idle_gap_and_wrong_session(self):
        with patch.object(store, 'timestamp', return_value=100):
            token = self.client.post('/api/training/start', json={'content_key': 'firewall'}).json()['session_id']
        with patch.object(store, 'timestamp', return_value=112):
            self.client.post('/api/training/tick', json={'session_id': token})
        with patch.object(store, 'timestamp', return_value=200):
            self.client.post('/api/training/tick', json={'session_id': token})
        self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2], 'session_id': token}).status_code, 422)
        with patch.object(store, 'timestamp', return_value=205):
            result = self.client.post('/api/training/stop', json={'session_id': token}).json()
        self.assertEqual(result['active_seconds'], 17)
        stats = self.client.get('/api/statistics').json()
        self.assertEqual(stats['lab_seconds'], 17)
        self.assertEqual(stats['scenario_seconds'], 0)
        self.assertEqual(self.client.post('/api/lesson/complete', json={'answer': 1, 'session_id': token}).status_code, 409)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'], 0)

    def test_daily_rewards_and_concurrent_reward_protection(self):
        self.client.get('/api/dashboard')
        def complete(_):
            with TestClient(app) as client:
                return client.post('/api/lesson/complete', json={'answer': 1}).json()['xp']
        with ThreadPoolExecutor(max_workers=4) as executor:
            credits = list(executor.map(complete, range(4)))
        self.assertEqual(sum(credits), 80)
        with patch.object(store, 'today', return_value='2026-11-01'):
            self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]}).json()['xp'], 150)
            self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]}).json()['xp'], 0)
        with patch.object(store, 'today', return_value='2026-11-02'):
            self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]}).json()['xp'], 150)
        self.assertEqual(self.client.get('/api/statistics').json()['xp'], 380)

    def test_hidden_or_unfocused_time_is_not_counted(self):
        with patch.object(store, 'timestamp', return_value=100):
            token = self.client.post('/api/training/start', json={'content_key': 'firewall'}).json()['session_id']
        with patch.object(store, 'timestamp', return_value=105):
            self.client.post('/api/training/tick', json={'session_id': token, 'active': False})
        with patch.object(store, 'timestamp', return_value=115):
            self.client.post('/api/training/tick', json={'session_id': token, 'active': True})
        with patch.object(store, 'timestamp', return_value=120):
            result = self.client.post('/api/training/stop', json={'session_id': token}).json()
        self.assertEqual(result['active_seconds'], 10)

    def test_legacy_migration_preserves_earned_records_not_seeded_totals(self):
        # Seed the pre-authentication database before signing in this fixture.
        self.client.close()
        store.DB_PATH = store.DB_PATH.with_name('legacy.sqlite3')
        original = {'name': 'Аян', 'xp': 3070, 'streak': 12, 'lesson_complete': True,
                    'mission_date': '2026-11-01', 'notification_read': True}
        with closing(sqlite3.connect(store.DB_PATH)) as db, db:
            db.execute('CREATE TABLE profile (id INTEGER PRIMARY KEY,value TEXT NOT NULL)')
            db.execute('INSERT INTO profile VALUES (1,?)', (json.dumps(original),))
        self.client = TestClient(app)
        for _ in range(2):
            with patch.object(store, 'today', return_value='2026-11-09'):
                stats = self.client.get('/api/statistics').json()
            self.assertEqual(stats['xp'], 230)
            self.assertEqual(stats['completed_modules'], 2)
            self.assertEqual(stats['scenario_attempts'], 0)
            self.assertTrue(all(m['best_score'] is None and m['duration_seconds'] is None for m in stats['modules']))
            weekly = stats['overview']['weekly']
            self.assertTrue(weekly['has_data'])
            self.assertEqual([week['value'] for week in weekly['weeks']], [0, 12, 12, 12])
        with closing(store.connect()) as db:
            archived = json.loads(db.execute('SELECT value FROM legacy_profiles WHERE id=1').fetchone()[0])
            self.assertEqual(archived, original)
        self.assertEqual(self.client.post('/api/lesson/complete', json={'answer': 1}).json()['xp'], 0)


if __name__ == '__main__':
    unittest.main()

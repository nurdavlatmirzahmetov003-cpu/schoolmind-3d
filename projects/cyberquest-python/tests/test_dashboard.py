"""Verify persistence and reward integrity without touching the running demo."""
import tempfile
import unittest
from pathlib import Path
from auth_support import TestClient
from app.main import app
from app.services import store


class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.original = store.DB_PATH
        store.DB_PATH = Path(self.directory.name) / 'test.sqlite3'
        self.client = TestClient(app)

    def tearDown(self):
        store.DB_PATH = self.original
        self.directory.cleanup()

    def test_page_assets_and_search(self):
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        self.assertIn('lang="kk"', response.text)
        self.assertEqual(self.client.get('/static/assets/hero.webp').status_code, 200)
        self.assertEqual(self.client.get('/api/search', params={'q': 'ФИШИНГ'}).json()['results'][0]['action'], 'mission')
        self.assertEqual(self.client.get('/api/search', params={'q': '<script>'}).json()['results'], [])

    def test_lesson_awards_once_and_persists(self):
        self.assertFalse(self.client.post('/api/lesson/complete', json={'answer': 0}).json()['correct'])
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'], 0)
        self.assertEqual(self.client.post('/api/lesson/complete', json={'answer': 1}).json()['xp'], 80)
        self.assertEqual(self.client.post('/api/lesson/complete', json={'answer': 1}).json()['xp'], 0)
        reloaded = TestClient(app).get('/api/dashboard').json()
        self.assertEqual(reloaded['xp'], 80)
        self.assertEqual(reloaded['lesson_progress'], 100)
        self.assertEqual(reloaded['overall'], 10)

    def test_mission_awards_once_and_unlocks_badge(self):
        self.assertFalse(self.client.post('/api/mission/submit', json={'answers': [0, 1]}).json()['correct'])
        self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]}).json()['xp'], 150)
        self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 2]}).json()['xp'], 0)
        state = self.client.get('/api/dashboard').json()
        self.assertEqual(state['xp'], 150)
        self.assertTrue(state['mission_complete'])
        self.assertTrue(state['achievements'][8]['unlocked'])
        self.assertEqual(state['achievement_count'], 1)

    def test_input_validation(self):
        self.assertEqual(self.client.post('/api/lesson/complete', json={'answer': 8}).status_code, 422)
        self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 0, 1]}).status_code, 422)
        self.assertEqual(self.client.post('/api/mission/submit', json={'answers': [0, 1, 8]}).status_code, 422)
        self.assertEqual(self.client.post('/api/assistant', json={'message': ''}).status_code, 422)
        answer = self.client.post('/api/assistant', json={'message': 'Фишинг деген не?'}).json()['answer']
        self.assertIn('жіберушінің', answer)


if __name__ == '__main__':
    unittest.main()

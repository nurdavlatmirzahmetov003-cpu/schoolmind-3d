"""Exercise real authentication, legacy preservation and cross-student boundaries."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services import auth, progress, store


PASSWORD = 'A long CyberQuest password 2026'


class AuthenticationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.previous = store.DB_PATH
        store.DB_PATH = Path(self.temp.name) / 'auth.sqlite3'
        self.a = TestClient(app)
        self.b = TestClient(app)
        self.provider = patch('app.services.nexo.configured_provider', return_value=None)
        self.provider.start()

    def tearDown(self):
        self.provider.stop()
        self.a.close()
        self.b.close()
        store.DB_PATH = self.previous
        self.temp.cleanup()

    def register(self, client, email='first@cyberquest.test', name='Бірінші оқушы'):
        result = client.post('/api/auth/register', json={'name': name, 'email': email, 'password': PASSWORD})
        self.assertEqual(result.status_code, 200, result.text)
        return result

    def test_first_page_and_all_private_entry_points(self):
        for route in ['/', '/learning-path', '/labs', '/statistics', '/settings', '/leaderboard', '/achievements', '/nexo', '/static/index.html']:
            response = self.a.get(route, follow_redirects=False)
            self.assertEqual(response.status_code, 303, route)
            self.assertEqual(response.headers['location'], '/login')
        for route in ['/api/dashboard', '/api/nexo', '/api/statistics', '/api/preferences', '/api/labs']:
            self.assertEqual(self.a.get(route).status_code, 401, route)
        page = self.a.get('/login')
        self.assertEqual(page.status_code, 200)
        self.assertIn('Кіру', page.text)
        self.assertIn('Тіркелу', page.text)
        self.assertIn('Демо режим', page.text)
        self.assertNotIn('Қош келдіңіз', page.text)
        self.assertIn("frame-ancestors 'none'", page.headers['content-security-policy'])
        self.assertEqual(self.a.get('/health').status_code, 200)

    def test_registration_valid_session_and_password_storage(self):
        response = self.register(self.a)
        self.assertEqual(response.json()['redirect'], '/')
        self.assertEqual(self.a.get('/login', follow_redirects=False).status_code, 303)
        self.assertEqual(self.a.get('/').status_code, 200)
        self.assertTrue(self.a.get('/api/auth/status').json()['authenticated'])
        self.assertIn('HttpOnly', response.headers['set-cookie'])
        self.assertIn('SameSite=lax', response.headers['set-cookie'])
        token = self.a.cookies.get(auth.COOKIE_NAME)
        with closing(auth.connect()) as db:
            saved = db.execute('SELECT password_hash FROM auth_accounts').fetchone()[0]
            stored_token = db.execute('SELECT token_hash FROM auth_sessions').fetchone()[0]
        self.assertNotEqual(saved, PASSWORD)
        self.assertTrue(auth.verify_password(PASSWORD, saved))
        self.assertFalse(auth.verify_password('incorrect', saved))
        self.assertNotEqual(stored_token, token)

    def test_legacy_progress_is_claimed_once_and_new_students_start_empty(self):
        progress.submit('firewall', True)
        before = progress.summary()
        first = self.register(self.a)
        second = self.register(self.b, 'second@cyberquest.test', 'Екінші оқушы')
        self.assertTrue(first.json()['legacy_preserved'])
        self.assertFalse(second.json()['legacy_preserved'])
        self.assertEqual(first.json()['profile_id'], 1)
        self.assertNotEqual(first.json()['profile_id'], second.json()['profile_id'])
        self.assertEqual(self.a.get('/api/dashboard').json()['xp'], before['xp'])
        self.assertEqual(self.b.get('/api/dashboard').json()['xp'], 0)
        self.assertEqual(self.b.get('/api/dashboard').json()['lesson_progress'], 0)

    def test_login_bad_password_logout_and_session_revocation(self):
        self.register(self.a)
        stolen = self.a.cookies.get(auth.COOKIE_NAME)
        self.assertEqual(self.a.post('/api/auth/logout', json={}).status_code, 200)
        self.b.cookies.set(auth.COOKIE_NAME, stolen)
        self.assertEqual(self.b.get('/api/dashboard').status_code, 401)
        wrong = self.a.post('/api/auth/login', json={'email': 'FIRST@cyberquest.test', 'password': 'wrong'})
        self.assertEqual(wrong.status_code, 401)
        correct = self.a.post('/api/auth/login', json={'email': 'FIRST@cyberquest.test', 'password': PASSWORD, 'remember': True})
        self.assertEqual(correct.status_code, 200)
        self.assertIn('Max-Age=2592000', correct.headers['set-cookie'])
        self.assertNotEqual(self.a.cookies.get(auth.COOKIE_NAME), stolen)
        self.assertEqual(self.a.get('/api/dashboard').status_code, 200)

    def test_demo_is_functional_and_separate_for_every_visitor(self):
        first = self.a.post('/api/auth/demo', json={})
        second = self.b.post('/api/auth/demo', json={})
        self.assertEqual(first.status_code, 200)
        self.assertNotEqual(first.json()['profile_id'], second.json()['profile_id'])
        self.assertTrue(self.a.get('/api/auth/status').json()['identity']['is_demo'])
        self.assertEqual(self.a.get('/').status_code, 200)
        self.assertEqual(self.a.post('/api/lesson/complete', json={'answer': 1}).json()['xp'], 80)
        self.assertEqual(self.a.get('/api/dashboard').json()['xp'], 80)
        self.assertEqual(self.b.get('/api/dashboard').json()['xp'], 0)
        self.assertTrue(self.a.get('/api/auth/status').json()['legacy_available'])

    def test_preferences_nexo_and_training_tokens_are_isolated(self):
        self.register(self.a)
        self.register(self.b, 'second@cyberquest.test')
        pref = self.a.get('/api/preferences').json()['preferences']
        pref['theme'] = 'light'
        self.assertEqual(self.a.post('/api/preferences', json={'preferences': pref}).status_code, 200)
        self.assertEqual(self.b.get('/api/preferences').json()['preferences']['theme'], 'dark')
        message = self.a.post('/api/nexo/messages', json={'message': 'Фишинг деген не?'})
        self.assertEqual(message.status_code, 200)
        self.assertEqual(len(self.a.get('/api/nexo').json()['turns']), 1)
        self.assertEqual(self.b.get('/api/nexo').json()['turns'], [])
        session = self.a.post('/api/training/start', json={'content_key': 'firewall'}).json()['session_id']
        self.assertEqual(self.b.post('/api/training/tick', json={'session_id': session}).status_code, 422)
        self.assertEqual(self.a.post('/api/training/tick', json={'session_id': session}).status_code, 200)
        self.assertEqual(store.profile_id(), 1)

    def test_sessions_expire_and_https_cookies_are_secure(self):
        secure = TestClient(app, base_url='https://testserver')
        response = self.register(secure)
        self.assertIn('Secure', response.headers['set-cookie'])
        self.assertEqual(secure.get('/api/dashboard').status_code, 200)
        with closing(auth.connect()) as db, db:
            db.execute('UPDATE auth_sessions SET expires_at=0')
        self.assertEqual(secure.get('/api/dashboard').status_code, 401)
        secure.close()

    def test_origin_and_content_type_checks_prevent_browser_csrf(self):
        self.register(self.a)
        self.assertEqual(self.a.post('/api/lesson/complete', json={'answer': 1}, headers={'Origin': 'https://other.example'}).status_code, 403)
        self.assertEqual(self.a.post('/api/auth/logout', json={}, headers={'Sec-Fetch-Site': 'cross-site'}).status_code, 403)
        self.assertEqual(self.a.post('/api/lesson/complete', content='{"answer":1}', headers={'Content-Type': 'text/plain'}).status_code, 415)
        self.assertEqual(self.a.get('/api/dashboard').json()['xp'], 0)

    def test_duplicate_email_validation_and_atomic_rollback(self):
        self.register(self.a)
        duplicate = self.b.post('/api/auth/register', json={'name': 'Басқа оқушы', 'email': 'FIRST@cyberquest.test', 'password': PASSWORD})
        self.assertEqual(duplicate.status_code, 409)
        short = self.b.post('/api/auth/register', json={'name': 'Оқушы', 'email': 'second@cyberquest.test', 'password': 'short'})
        self.assertEqual(short.status_code, 422)
        with closing(auth.connect()) as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM profile').fetchone()[0], 1)
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')

    def test_failed_logins_are_rate_limited(self):
        self.register(self.a)
        codes = [self.b.post('/api/auth/login', json={'email': 'first@cyberquest.test', 'password': 'wrong'}).status_code for _ in range(9)]
        self.assertEqual(codes[:8], [401] * 8)
        self.assertEqual(codes[-1], 429)

    def test_concurrent_registrations_only_claim_legacy_once(self):
        def create(index):
            with TestClient(app) as client:
                return client.post('/api/auth/register', json={'name': 'Оқушы', 'email': f'concurrent{index}@cyberquest.test', 'password': PASSWORD}).json()
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(create, [1, 2]))
        self.assertEqual(sum(item['legacy_preserved'] for item in responses), 1)
        self.assertEqual(len({item['profile_id'] for item in responses}), 2)


if __name__ == '__main__':
    unittest.main()

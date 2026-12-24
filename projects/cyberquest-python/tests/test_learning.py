from contextlib import closing
from pathlib import Path
import json
import tempfile
import unittest

from auth_support import TestClient
from app.main import app
from app.services import store
from app.services.learning_catalog import find_lesson
from app.services.learning_tracks import adapt_activity


class LearningTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = store.DB_PATH
        store.DB_PATH = Path(self.temp.name) / 'learning.sqlite3'
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        store.DB_PATH = self.original
        self.temp.cleanup()

    def summary(self):
        return self.client.get('/api/learning-path').json()

    def select(self, track):
        response = self.client.post('/api/learning-path/track', json={'track_id': track})
        self.assertEqual(response.status_code, 200)

    def start(self, lesson):
        return self.client.post('/api/training/start', json={'content_key': lesson['content_key']}).json()['session_id']

    def answer(self, lesson_id, track):
        spec = adapt_activity(find_lesson(lesson_id), track)['practice']
        if spec['type'] == 'fields':
            return spec['_answers']
        if spec['type'] == 'plan':
            return {'text': 'Оқу жобасындағы құжаттарды қауіпсіз сақтау үшін тексерілетін жоспар. ' + ', '.join(spec['_keywords'])}
        return {'order': spec['_order']}

    def test_five_shared_lessons_per_school_group_with_verified_attribution(self):
        groups = self.summary()['school_groups']
        self.assertEqual([group['id'] for group in groups], ['primary', 'middle', 'upper'])
        self.assertEqual([[grade['number'] for grade in group['grades']] for group in groups],
                         [list(range(1, 5)), list(range(5, 10)), [10, 11]])
        titles = set()
        for group in groups:
            self.select('school-' + group['id'])
            summary = self.summary()
            self.assertEqual((summary['module_total'], summary['lesson_total'], summary['xp']), (5, 5, 0))
            self.assertTrue(summary['project']['locked'])
            self.assertEqual([item['locked'] for item in summary['map_courses'][group['id']]],
                             [False, True, True, True, True])
            self.assertEqual(summary['overall'], 0)
            self.assertEqual([item['id'] for item in summary['map_courses'][group['id']]],
                             [lesson['id'] for lesson in summary['lessons']])
            group_titles = {lesson['title'] for lesson in summary['lessons']}
            self.assertEqual(len(group_titles), 5)
            titles.update(group_titles)
            for grade in group['grades']:
                self.select(grade['id'])
                selected = self.summary()
                self.assertEqual(selected['track']['id'], grade['id'])
                self.assertEqual({lesson['title'] for lesson in selected['lessons']}, group_titles)
                for lesson in selected['lessons']:
                    source = lesson['source']
                    self.assertEqual(source['publisher'], 'Алматыкітап')
                    self.assertTrue(source['authors'] and source['year'] and source['goal_code'] and source['book_url'])
        self.assertEqual(len(titles), 15)

    def test_all_fifteen_practices_validate_and_keep_answers_private(self):
        for track in ('school-primary', 'school-middle', 'school-upper'):
            self.select(track)
            project_url = '/api/learning-path/lessons/defense-1'
            locked_project = self.client.get(project_url).json()
            self.assertTrue(locked_project['locked'])
            blocked = {'session_id': self.start(locked_project), 'track_id': track}
            self.assertEqual(self.client.post(project_url+'/read', json=blocked).status_code, 409)
            self.assertEqual(self.client.post(project_url+'/practice', json=blocked | {'values': {}}).status_code, 409)
            for card in self.summary()['lessons']:
                url = '/api/learning-path/lessons/' + card['id']
                lesson = self.client.get(url).json()
                self.assertFalse(lesson['locked'])
                self.assertTrue(lesson['sections'])
                self.assertFalse(any(key.startswith('_') for key in lesson['practice']))
                body = {'session_id': self.start(lesson), 'track_id': track}
                self.assertFalse(self.client.post(url+'/practice', json=body | {'values': {}}).json()['correct'])
                answer = self.answer(lesson['id'], track)
                for _ in range(2):
                    self.assertTrue(self.client.post(url+'/practice', json=body | {'values': answer}).json()['correct'])
                self.assertTrue(self.client.post(url+'/read', json=body).json()['saved'])
                self.assertFalse(self.client.post(url+'/read', json=body).json()['saved'])
                self.assertEqual(self.client.get(url).json()['practice_values'], answer)
            result = self.summary()
            self.assertEqual((result['completed_lessons'], result['completed_practices'], result['overall'], result['xp']),
                             (5, 5, 100, 0))
            self.assertFalse(result['project']['locked'])
            self.assertEqual(result['project']['progress'], 0)
            self.assertEqual(result['current_lesson']['id'], 'defense-1')
            project = self.client.get(project_url).json()
            self.assertEqual(self.client.get(project['url']).status_code, 200)
            body = {'session_id': self.start(project), 'track_id': track}
            self.assertTrue(self.client.post(project_url+'/read', json=body).json()['saved'])
            self.assertTrue(self.client.post(project_url+'/practice', json=body | {'values': self.answer(project['id'], track)}).json()['correct'])
            self.assertEqual(self.summary()['project']['progress'], 100)

    def test_grade_changes_share_course_results_without_cross_group_completion(self):
        self.select('grade-11')
        card = self.summary()['lessons'][0]
        url = '/api/learning-path/lessons/' + card['id']
        body = {'session_id': self.start(card), 'track_id': 'grade-11'}
        self.assertTrue(self.client.post(url+'/read', json=body).json()['saved'])
        self.select('grade-10')
        self.assertTrue(self.client.get(url).json()['completed'])
        self.select('grade-1')
        self.assertFalse(self.client.get(url).json()['completed'])
        self.assertEqual(self.client.post(url+'/read', json=body).status_code, 409)
        self.assertEqual(self.client.post('/api/learning-path/track', json={'track_id': 'grade-12'}).status_code, 422)

    def test_retired_routes_hide_material_and_keep_legacy_credit_and_xp(self):
        archive = find_lesson('fundamentals-1')
        with closing(store.connect()) as db, db:
            db.execute("INSERT INTO completions VALUES (1,?,123,'reading')", (archive['content_key'],))
            db.execute("INSERT INTO rewards VALUES (1,'historic-earnings',230,NULL,123)")
        old = self.client.get('/learning-path/fundamentals/3', follow_redirects=False)
        self.assertEqual((old.status_code, old.headers['location']), (307, '/learning-path'))
        path = '/api/learning-path/lessons/fundamentals-1'
        self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(self.client.post(path+'/read', json={'session_id': self.start(archive)}).status_code, 404)
        self.assertEqual((self.summary()['xp'], self.summary()['completed_lessons']), (230, 0))
        with closing(store.connect()) as db:
            self.assertIsNotNone(db.execute('SELECT 1 FROM completions WHERE content_key=?',
                                            (archive['content_key'],)).fetchone())

    def test_previous_matching_school_activity_retains_completion(self):
        previous = find_lesson('web-1')
        values = self.answer('response-1', 'school-middle') | {'_track': 'grade-7'}
        with closing(store.connect()) as db, db:
            db.execute("INSERT INTO completions VALUES (1,?,123,'school-reading:grade-7')",
                       (previous['content_key'] + '@grade-7',))
            db.execute('''INSERT INTO learning_practice_attempts(profile_id,lesson_id,values_json,correct,created_at)
                          VALUES (1,'web-1',?,1,123)''', (json.dumps(values),))
        self.select('grade-9')
        result = self.client.get('/api/learning-path/lessons/response-1').json()
        self.assertTrue(result['completed'] and result['practice_completed'])
        self.assertEqual(self.summary()['completed_practices'], 1)

    def test_existing_shell_and_resume(self):
        data = self.summary()
        for url in ['/learning-path', *[lesson['url'] for lesson in data['lessons']]]:
            page = self.client.get(url)
            self.assertEqual(page.status_code, 200)
            for marker in ('id="sidebar"', 'class="topbar"', 'class="nexo-card"'):
                self.assertEqual(page.text.count(marker), 1)
        first, second = (lesson['id'] for lesson in data['lessons'][:2])
        self.assertEqual(self.client.post(f'/api/learning-path/lessons/{second}/visit').status_code, 409)
        self.assertEqual(self.client.post(f'/api/learning-path/lessons/{first}/visit').status_code, 200)
        self.assertEqual(self.summary()['current_lesson']['id'], first)
        self.assertEqual(self.client.get('/learning-path/unknown/1').status_code, 404)


import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import httpx
from auth_support import TestClient

from app.main import app
from app.services import nexo, store


class NexoTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        for patcher in (patch.object(store, 'DB_PATH', Path(temporary.name) / 'nexo.sqlite3'),
                        patch.dict(os.environ, {'CYBERQUEST_NEXO_MODEL': ''})):
            patcher.start()
            self.addCleanup(patcher.stop)
        self.client = TestClient(app)

    def ask(self, message, context=None):
        response = self.client.post('/api/nexo/messages', json={'message': message, 'context': context})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_catalog_context_and_persistent_history(self):
        self.assertEqual(self.client.get('/nexo').status_code, 200)
        initial = self.client.get('/api/nexo').json()
        self.assertEqual(initial['turns'], [])
        self.assertFalse(initial['ai_configured'])
        labs = [t for t in initial['topics'] if t['id'].startswith('lab:')]
        lessons = [t for t in initial['topics'] if t['id'].startswith('lesson:')]
        self.assertEqual((len(labs), len(lessons)), (9, 15))
        for item in labs + lessons:
            answer = self.ask('Қалай бастаймын?', item['id'])
            self.assertEqual(answer['context'], item['id'])
            self.assertEqual(answer['source'], 'guide')
            self.assertEqual(answer['links'][0]['url'], item['url'])
        answer = self.ask('LAB-03 бойынша кеңес беріңіз.')
        self.assertEqual(answer['context'], 'lab:network-bastion')
        follow_up = self.ask('Тағы қандай кеңес бар?')
        self.assertEqual(follow_up['context'], answer['context'])
        new_client = TestClient(app)
        saved = new_client.get('/api/nexo').json()
        self.assertEqual(saved['turns'][-1]['id'], follow_up['id'])
        self.assertTrue(saved['more'])
        older = new_client.get('/api/nexo/history', params={'before': saved['turns'][0]['id']}).json()
        self.assertEqual(older['turns'][-1]['id'] + 1, saved['turns'][0]['id'])
        self.assertEqual(older['turns'][0]['context'], 'lab:phishing-trace')
        self.assertFalse(older['more'])
        self.assertEqual(new_client.get('/api/dashboard').json()['xp'], 0)

    def test_mission_mistake_and_input_validation(self):
        self.client.post('/api/mission/submit', json={'answers': [3]})
        answer = self.ask('Соңғы қатемді талдаңыз.', 'analysis')
        self.assertIn('Соңғы жауапта', answer['answer'])
        self.assertEqual(answer['links'][0]['id'], 'mission')
        for body in [{'message': ' '}, {'message': 'Сәлем', 'context': 'lab:unknown'}]:
            self.assertEqual(self.client.post('/api/nexo/messages', json=body).status_code, 422)

    def test_optional_provider_request_and_failure(self):
        self.ask('LAB-06 бойынша кеңес беріңіз.')
        real_client = httpx.Client

        def respond(request):
            import json
            self.assertEqual(str(request.url), 'http://127.0.0.1:11434/api/chat')
            data = json.loads(request.content)
            self.assertEqual(data['model'], 'test-model')
            self.assertIn('Интернеттегі ақпараттың сенімділігін ажырату', data['messages'][0]['content'])
            self.assertEqual(data['messages'][-2]['role'], 'assistant')
            return httpx.Response(200, json={'message': {'content': 'Дереккөзді салыстырыңыз.'}})

        def local_client(**kwargs):
            return real_client(transport=httpx.MockTransport(respond), **kwargs)

        with patch.dict(os.environ, {'CYBERQUEST_NEXO_MODEL': 'test-model'}):
            with patch('app.services.nexo_providers.httpx.Client', side_effect=local_client):
                result = self.ask('Қайта түсіндіріңіз.')
                self.assertEqual(result['source'], 'ai')
                self.assertEqual(result['answer'], 'Дереккөзді салыстырыңыз.')
            with patch('app.services.nexo.generate', side_effect=httpx.ConnectError('offline')):
                result = self.ask('Қайта түсіндіріңіз.')
                self.assertEqual(result['source'], 'guide')
                self.assertTrue(result['ai_unavailable'])

    def test_all_context_cards_and_offline_concept(self):
        topics = self.client.get('/api/nexo').json()['topics']
        learning = [topic for topic in topics if topic['id'].startswith(('module:', 'lesson:', 'lab:'))]
        self.assertEqual(len(learning), 32)
        for topic in learning:
            self.assertEqual(self.client.get(topic['url']).status_code, 200, topic['id'])
            response = self.client.get('/api/nexo/context', params={'context': topic['id']})
            self.assertEqual(response.status_code, 200, response.text)
            card = response.json()
            self.assertTrue(card['intro'] and card['task'] and card['suggestions'])
            self.assertEqual(card['title'], topic['title'])
            answer = self.ask(card['suggestions'][0], topic['id'])
            self.assertEqual(answer['context'], topic['id'])
        answer = self.ask('DNS деген не?', 'lesson:fundamentals-1')
        self.assertIn('домен', answer['answer'])
        self.assertEqual(answer['context'], 'lesson:fundamentals-1')
        self.assertEqual(answer['links'][0]['id'], 'lesson:network-2')
        hint = self.ask('Неден бастаймын?', 'lesson:fundamentals-2')
        self.assertIn('1024', hint['answer'])
        self.assertNotIn('3072', hint['answer'])

    def test_reset_keeps_preferences_and_rejects_stale_reply(self):
        self.ask('Фишинг деген не?')
        settings = self.client.patch('/api/nexo/preferences', json={'suggestions': False, 'expanded': True})
        self.assertEqual(settings.status_code, 200)
        with patch.dict(os.environ, {'CYBERQUEST_NEXO_MODEL': 'test-model'}):
            def interrupted(*args):
                nexo.reset()
                return 'Жауап сақталмауы керек.'

            with patch('app.services.nexo.generate', side_effect=interrupted):
                stale = self.client.post('/api/nexo/messages', json={'message': 'Фишинг деген не?', 'generation': 0})
        self.assertEqual(stale.status_code, 409)
        data = self.client.get('/api/nexo').json()
        self.assertEqual(data['turns'], [])
        self.assertEqual(data['preferences'], {'suggestions': False, 'expanded': True, 'generation': 1})
        self.assertEqual(self.client.delete('/api/nexo/history').json()['generation'], 2)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'], 0)

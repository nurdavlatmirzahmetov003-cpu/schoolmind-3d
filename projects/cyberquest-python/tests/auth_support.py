"""Authenticate legacy API regression fixtures through the real account endpoints."""
from fastapi.testclient import TestClient as BaseClient


class TestClient(BaseClient):
    def __init__(self, app, **kwargs):
        super().__init__(app, **kwargs)
        account = {'name': 'Аян', 'email': 'fixture@cyberquest.test',
                   'password': 'CyberQuest fixture password 2026'}
        response = self.post('/api/auth/register', json=account)
        if response.status_code not in (200, 409):
            raise AssertionError(response.text)
        response = self.post('/api/auth/login', json={
            'email': account['email'], 'password': account['password'], 'remember': True
        })
        if response.status_code != 200:
            raise AssertionError(response.text)

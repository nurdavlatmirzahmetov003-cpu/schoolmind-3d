"""Atomic, versioned profile storage. All data stays on this computer."""
import json
import sqlite3
from pathlib import Path


class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(self.path)
        self.conn.execute('PRAGMA journal_mode=WAL')
        self.conn.executescript('''
        CREATE TABLE IF NOT EXISTS profiles (
            id TEXT PRIMARY KEY, state TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS results (
            profile TEXT NOT NULL, mission TEXT NOT NULL, score INTEGER NOT NULL,
            skills TEXT NOT NULL, PRIMARY KEY(profile, mission));
        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY, profile TEXT NOT NULL, action TEXT NOT NULL,
            created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        ''')

    def load(self, profile):
        row = self.conn.execute('SELECT state FROM profiles WHERE id=?', (profile,)).fetchone()
        return json.loads(row[0]) if row else None

    def save(self, profile, state, action, result=None):
        with self.conn:
            self.conn.execute('INSERT INTO profiles(id,state) VALUES(?,?) '
                              'ON CONFLICT(id) DO UPDATE SET state=excluded.state',
                              (profile, json.dumps(state, ensure_ascii=False)))
            if result:
                mission, score, skills = result
                self.conn.execute('INSERT INTO results VALUES(?,?,?,?) ON CONFLICT(profile,mission) '
                                  'DO UPDATE SET score=MAX(results.score,excluded.score), skills=excluded.skills',
                                  (profile, mission, score, json.dumps(skills, ensure_ascii=False)))
            self.conn.execute('INSERT INTO events(profile,action) VALUES(?,?)', (profile, action))

    def results(self, profile):
        return {m: {'score': s, 'skills': json.loads(k)} for m, s, k in
                self.conn.execute('SELECT mission,score,skills FROM results WHERE profile=?', (profile,))}

    def reset_demo(self):
        with self.conn:
            for table, key in [('profiles', 'id'), ('results', 'profile'), ('events', 'profile')]:
                self.conn.execute(f'DELETE FROM {table} WHERE {key}=?', ('demo',))

    def close(self):
        self.conn.close()

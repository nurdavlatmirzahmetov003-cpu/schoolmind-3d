"""Shared SQLite storage, preserving legacy records through a versioned migration."""
import json
import os
import sqlite3
from contextlib import closing
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
from pathlib import Path
from app.services.catalog import MODULES
from app.services.lab_catalog import ALL_LABS

DB_PATH = Path(os.environ.get('CYBERQUEST_DB', Path(__file__).resolve().parents[2] / 'data' / 'demo.sqlite3'))


_profile_context = ContextVar('cyberquest_profile_id', default=1)


def profile_id(value=None):
    return _profile_context.get() if value is None else value


def bind_profile(value):
    return _profile_context.set(value)


def reset_profile(token):
    _profile_context.reset(token)


def today():
    return datetime.now(timezone(timedelta(hours=6))).date().isoformat()


def timestamp():
    return datetime.now(timezone.utc).timestamp()


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=15)
    connection.row_factory = sqlite3.Row
    active_profile = profile_id()
    connection.create_function('current_profile_id', 0, lambda: active_profile)
    connection.execute('PRAGMA foreign_keys=ON')
    connection.executescript('''
        CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS legacy_profiles (id INTEGER PRIMARY KEY, value TEXT NOT NULL, archived_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS modules (
            id TEXT PRIMARY KEY, code TEXT NOT NULL, title TEXT NOT NULL,
            description TEXT NOT NULL, content_key TEXT UNIQUE, icon TEXT NOT NULL, position INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS completions (
            profile_id INTEGER NOT NULL REFERENCES profile(id), content_key TEXT NOT NULL,
            completed_at REAL, source TEXT NOT NULL, PRIMARY KEY(profile_id, content_key));
        CREATE TABLE IF NOT EXISTS rewards (
            profile_id INTEGER NOT NULL REFERENCES profile(id), reward_key TEXT NOT NULL,
            xp INTEGER NOT NULL CHECK(xp>=0), local_day TEXT, created_at REAL,
            PRIMARY KEY(profile_id, reward_key));
        CREATE TABLE IF NOT EXISTS training_sessions (
            id TEXT PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profile(id),
            content_key TEXT NOT NULL, started_at REAL NOT NULL, last_seen REAL NOT NULL,
            active_seconds REAL NOT NULL DEFAULT 0, closed INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE IF NOT EXISTS attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT, profile_id INTEGER NOT NULL REFERENCES profile(id),
            content_key TEXT NOT NULL, score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
            correct INTEGER NOT NULL, created_at REAL NOT NULL, local_day TEXT NOT NULL,
            session_id TEXT REFERENCES training_sessions(id));
        CREATE INDEX IF NOT EXISTS attempts_profile_content ON attempts(profile_id,content_key);
        CREATE TABLE IF NOT EXISTS labs (
            id TEXT PRIMARY KEY, position INTEGER NOT NULL, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS lab_runs (
            id TEXT PRIMARY KEY, profile_id INTEGER NOT NULL REFERENCES profile(id),
            lab_id TEXT NOT NULL REFERENCES labs(id), state TEXT NOT NULL,
            mistakes INTEGER NOT NULL DEFAULT 0, started_at REAL NOT NULL,
            finished_at REAL, score INTEGER, UNIQUE(profile_id,lab_id));
        CREATE TABLE IF NOT EXISTS lab_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT, run_id TEXT NOT NULL REFERENCES lab_runs(id),
            kind TEXT NOT NULL, value TEXT NOT NULL, correct INTEGER, created_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS learning_state (
            profile_id INTEGER PRIMARY KEY REFERENCES profile(id), lesson_id TEXT NOT NULL, updated_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS learning_migrations (
            profile_id INTEGER NOT NULL REFERENCES profile(id), version TEXT NOT NULL, applied_at REAL NOT NULL,
            PRIMARY KEY(profile_id,version));
        CREATE TABLE IF NOT EXISTS learning_legacy_modules (
            profile_id INTEGER NOT NULL REFERENCES profile(id), module_id TEXT NOT NULL,
            progress INTEGER NOT NULL CHECK(progress BETWEEN 0 AND 100), captured_at REAL NOT NULL,
            PRIMARY KEY(profile_id,module_id));
        CREATE TABLE IF NOT EXISTS learning_practice_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT, profile_id INTEGER NOT NULL REFERENCES profile(id),
            lesson_id TEXT NOT NULL, values_json TEXT NOT NULL, correct INTEGER NOT NULL,
            created_at REAL NOT NULL, session_id TEXT REFERENCES training_sessions(id));
        CREATE TABLE IF NOT EXISTS profile_preferences (
            profile_id INTEGER PRIMARY KEY REFERENCES profile(id), value TEXT NOT NULL, updated_at REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS earned_achievements (
            profile_id INTEGER NOT NULL REFERENCES profile(id), achievement_id TEXT NOT NULL,
            unlocked_at REAL, observed_at REAL NOT NULL, source TEXT NOT NULL,
            PRIMARY KEY(profile_id,achievement_id));
        CREATE TABLE IF NOT EXISTS learning_practice_timers (
            session_id TEXT PRIMARY KEY REFERENCES training_sessions(id),
            profile_id INTEGER NOT NULL REFERENCES profile(id), lesson_id TEXT NOT NULL,
            started_at REAL NOT NULL, limit_seconds INTEGER);
        CREATE TABLE IF NOT EXISTS ranking_memberships (
            profile_id INTEGER PRIMARY KEY REFERENCES profile(id),
            role TEXT NOT NULL CHECK(role IN ('student','teacher')),
            university TEXT, registered_at REAL NOT NULL,
            visible INTEGER NOT NULL DEFAULT 0 CHECK(visible IN (0,1)),
            avatar_key TEXT NOT NULL DEFAULT 'violet' CHECK(avatar_key IN ('violet','cyan','rose')));
        CREATE TABLE IF NOT EXISTS ranking_friendships (
            profile_a INTEGER NOT NULL REFERENCES ranking_memberships(profile_id) ON DELETE CASCADE,
            profile_b INTEGER NOT NULL REFERENCES ranking_memberships(profile_id) ON DELETE CASCADE,
            accepted_at REAL NOT NULL,
            PRIMARY KEY(profile_a,profile_b), CHECK(profile_a < profile_b));
        CREATE TABLE IF NOT EXISTS nexo_turns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL REFERENCES profile(id),
            question TEXT NOT NULL, answer TEXT NOT NULL, context TEXT NOT NULL, links TEXT NOT NULL,
            source TEXT NOT NULL CHECK(source IN ('guide','ai')), created_at REAL NOT NULL);
        CREATE INDEX IF NOT EXISTS nexo_profile_history ON nexo_turns(profile_id,id);
        CREATE TABLE IF NOT EXISTS nexo_preferences (
            profile_id INTEGER PRIMARY KEY REFERENCES profile(id),
            suggestions INTEGER NOT NULL DEFAULT 1 CHECK(suggestions IN (0,1)),
            expanded INTEGER NOT NULL DEFAULT 0 CHECK(expanded IN (0,1)),
            generation INTEGER NOT NULL DEFAULT 0);
    ''')
    if 'active' not in {row['name'] for row in connection.execute('PRAGMA table_info(training_sessions)')}:
        connection.execute('ALTER TABLE training_sessions ADD COLUMN active INTEGER NOT NULL DEFAULT 1')
    try:
        connection.execute('BEGIN IMMEDIATE')
        row = connection.execute('SELECT value FROM profile WHERE id=1').fetchone()
        if not row:
            initial = {'name': 'Аян', 'xp': 0, 'streak': 0, 'lesson_complete': False,
                       'mission_date': None, 'notification_read': False, 'schema_version': 2}
            connection.execute('INSERT INTO profile VALUES (1,?)', (json.dumps(initial),))
        else:
            profile = json.loads(row['value'])
            if profile.get('schema_version', 1) < 2:
                connection.execute('INSERT OR IGNORE INTO legacy_profiles VALUES (1,?,?)', (row['value'], timestamp()))
                # The original release seeded exactly 2,840 XP. Preserve its earned delta,
                # actual completion flags, and exact original JSON; never import sample scores/time.
                earned = max(0, int(profile.get('xp', 2840)) - 2840)
                remaining = earned
                if profile.get('lesson_complete'):
                    connection.execute("INSERT OR IGNORE INTO completions VALUES (1,'firewall',NULL,'legacy')")
                    credit = min(80, remaining)
                    remaining -= credit
                    connection.execute('INSERT OR IGNORE INTO rewards VALUES (1,?,?,NULL,NULL)', ('lesson:firewall', credit))
                if profile.get('mission_date'):
                    day = profile['mission_date']
                    connection.execute("INSERT OR IGNORE INTO completions VALUES (1,'phishing',NULL,'legacy')")
                    credit = min(150, remaining)
                    remaining -= credit
                    connection.execute('INSERT OR IGNORE INTO rewards VALUES (1,?,?,?,NULL)', ('mission:' + day, credit, day))
                if remaining:
                    connection.execute("INSERT OR IGNORE INTO rewards VALUES (1,'legacy-earned',?,NULL,NULL)", (remaining,))
                profile.update(schema_version=2, xp=earned, streak=0)
                connection.execute('UPDATE profile SET value=? WHERE id=1', (json.dumps(profile),))
        for position, module in enumerate(MODULES, 1):
            connection.execute('INSERT OR IGNORE INTO modules VALUES (?,?,?,?,?,?,?)', (*module, position))
        for position, lab in enumerate(ALL_LABS, 1):
            connection.execute('INSERT OR IGNORE INTO labs VALUES (?,?,?)', (lab['id'], position, json.dumps(lab, ensure_ascii=False)))
        from app.services.lab_catalog_upgrade import synchronize
        synchronize(connection,ALL_LABS,timestamp())
        from app.services.learning_migration import preserve_previous_curriculum
        preserve_previous_curriculum(connection,timestamp())
        connection.commit()
    except Exception:
        connection.rollback()
        connection.close()
        raise
    return connection


def read():
    with closing(connect()) as db:
        row = db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()
        return json.loads(row['value'])


def update(operation):
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        profile = json.loads(db.execute('SELECT value FROM profile WHERE id=current_profile_id()').fetchone()['value'])
        operation(profile)
        db.execute('UPDATE profile SET value=? WHERE id=current_profile_id()', (json.dumps(profile),))
        return profile

"""Password authentication and revocable server-side sessions in the shared store."""
from contextlib import closing
import base64
import hashlib
import hmac
import json
import re
import secrets
import sqlite3
import threading

from fastapi import HTTPException

from app.services import store


COOKIE_NAME = 'cyberquest_session'
SESSION_SECONDS = 12 * 60 * 60
REMEMBER_SECONDS = 30 * 24 * 60 * 60
DEMO_SECONDS = 8 * 60 * 60
_hash_slots = threading.BoundedSemaphore(2)


def connect():
    db = store.connect()
    db.executescript('''
        CREATE TABLE IF NOT EXISTS auth_accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL UNIQUE REFERENCES profile(id),
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS auth_sessions (
            token_hash TEXT PRIMARY KEY,
            account_id INTEGER REFERENCES auth_accounts(id) ON DELETE CASCADE,
            profile_id INTEGER NOT NULL REFERENCES profile(id),
            is_demo INTEGER NOT NULL CHECK(is_demo IN (0,1)),
            created_at REAL NOT NULL,
            expires_at REAL NOT NULL,
            CHECK((account_id IS NULL AND is_demo=1) OR
                  (account_id IS NOT NULL AND is_demo=0))
        );
        CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);
        CREATE TABLE IF NOT EXISTS auth_limits (
            key TEXT PRIMARY KEY,
            count INTEGER NOT NULL,
            started_at REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS auth_metadata (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
    ''')
    return db


def normalize_email(value):
    email = value.strip().casefold()
    if len(email) > 254 or not re.fullmatch(r'[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+', email):
        raise HTTPException(422, 'E-mail мекенжайын дұрыс енгізіңіз.')
    return email


def password_digest(password, salt):
    with _hash_slots:
        return hashlib.scrypt(password.encode('utf-8'), salt=salt,
                              n=32768, r=8, p=3, dklen=32, maxmem=64 * 1024 * 1024)


def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = password_digest(password, salt)
    return 'scrypt$32768$8$3$' + base64.b64encode(salt).decode() + '$' + base64.b64encode(digest).decode()


_dummy_hash = hash_password('cyberquest timing comparison only')


def verify_password(password, encoded):
    try:
        algorithm, n, r, p, salt, expected = encoded.split('$')
        if (algorithm, n, r, p) != ('scrypt', '32768', '8', '3'):
            return False
        salt = base64.b64decode(salt, validate=True)
        expected = base64.b64decode(expected, validate=True)
        if len(salt) != 16 or len(expected) != 32:
            return False
        return hmac.compare_digest(password_digest(password, salt), expected)
    except (ValueError, TypeError):
        return False


def limit_attempt(action, client, identifier=''):
    now = store.timestamp()
    limits = [(f'ip:{client}', 60, 600), (f'{action}:{client}:{identifier}', 8 if action == 'login' else 20, 600)]
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('DELETE FROM auth_limits WHERE started_at < ?', (now - 3600,))
        for text, maximum, window in limits:
            key = hashlib.sha256(text.encode()).hexdigest()
            row = db.execute('SELECT count,started_at FROM auth_limits WHERE key=?', (key,)).fetchone()
            if row and now - row['started_at'] < window:
                if row['count'] >= maximum:
                    raise HTTPException(429, 'Әрекет тым көп қайталанды. 10 минуттан кейін көріңіз.',
                                        headers={'Retry-After': str(max(1, int(window - (now - row['started_at']))))})
                db.execute('UPDATE auth_limits SET count=count+1 WHERE key=?', (key,))
            else:
                db.execute('INSERT OR REPLACE INTO auth_limits VALUES (?,1,?)', (key, now))


def new_profile(db, name):
    value = {'name': name, 'xp': 0, 'streak': 0, 'lesson_complete': False,
             'mission_date': None, 'notification_read': False, 'schema_version': 2}
    return db.execute('INSERT INTO profile(value) VALUES (?)',
                      (json.dumps(value, ensure_ascii=False),)).lastrowid


def issue_session(db, account_id, profile_id, is_demo, duration, previous=None):
    now = store.timestamp()
    if previous:
        db.execute('DELETE FROM auth_sessions WHERE token_hash=?', (hashlib.sha256(previous.encode()).hexdigest(),))
    db.execute('DELETE FROM auth_sessions WHERE expires_at<=?', (now,))
    token = secrets.token_urlsafe(32)
    db.execute('INSERT INTO auth_sessions VALUES (?,?,?,?,?,?)',
               (hashlib.sha256(token.encode()).hexdigest(), account_id, profile_id, int(is_demo), now, now + duration))
    return token


def register(name, email, password, client, previous=None):
    email = normalize_email(email)
    name = name.strip()
    if not 2 <= len(name) <= 60 or any(ord(ch) < 32 for ch in name):
        raise HTTPException(422, 'Атыңыз 2–60 таңбадан тұруы керек.')
    if not 15 <= len(password) <= 128 or not password.strip():
        raise HTTPException(422, 'Құпиясөз 15–128 таңбадан тұруы керек.')
    limit_attempt('register', client)
    encoded = hash_password(password)
    try:
        with closing(connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            first_account = not db.execute("SELECT 1 FROM auth_metadata WHERE key='legacy_claimed'").fetchone()
            if first_account:
                profile_id = 1
                value = json.loads(db.execute('SELECT value FROM profile WHERE id=1').fetchone()['value'])
                value['name'] = name
                db.execute('UPDATE profile SET value=? WHERE id=1', (json.dumps(value, ensure_ascii=False),))
                db.execute("INSERT INTO auth_metadata VALUES ('legacy_claimed','1')")
            else:
                profile_id = new_profile(db, name)
            account_id = db.execute('INSERT INTO auth_accounts(profile_id,email,password_hash,created_at) VALUES (?,?,?,?)',
                                    (profile_id, email, encoded, store.timestamp())).lastrowid
            token = issue_session(db, account_id, profile_id, False, SESSION_SECONDS, previous)
        return token, profile_id, first_account
    except sqlite3.IntegrityError:
        raise HTTPException(409, 'Бұл деректермен тіркелу мүмкін болмады. E-mail мекенжайын тексеріңіз немесе кіріп көріңіз.')


def login(email, password, remember, client, previous=None):
    email = normalize_email(email)
    if len(password) > 128:
        raise HTTPException(422, 'Құпиясөз тым ұзын.')
    limit_attempt('login', client, email)
    with closing(connect()) as db:
        account = db.execute('SELECT id,profile_id,password_hash FROM auth_accounts WHERE email=?', (email,)).fetchone()
    valid = verify_password(password, account['password_hash'] if account else _dummy_hash)
    if not account or not valid:
        raise HTTPException(401, 'E-mail немесе құпиясөз дұрыс емес.')
    duration = REMEMBER_SECONDS if remember else SESSION_SECONDS
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        token = issue_session(db, account['id'], account['profile_id'], False, duration, previous)
        key = hashlib.sha256(f'login:{client}:{email}'.encode()).hexdigest()
        db.execute('DELETE FROM auth_limits WHERE key=?', (key,))
    return token, duration


def demo(client, previous=None):
    limit_attempt('demo', client)
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        profile_id = new_profile(db, 'Демо агент')
        token = issue_session(db, None, profile_id, True, DEMO_SECONDS, previous)
    return token, profile_id


def resolve_session(token):
    if not token or len(token) > 100:
        return None
    with closing(connect()) as db:
        row = db.execute('''
            SELECT s.profile_id,s.account_id,s.is_demo,a.email,p.value
            FROM auth_sessions s JOIN profile p ON p.id=s.profile_id
            LEFT JOIN auth_accounts a ON a.id=s.account_id
            WHERE s.token_hash=? AND s.expires_at>?
              AND (s.is_demo=1 OR a.id IS NOT NULL)
        ''', (hashlib.sha256(token.encode()).hexdigest(), store.timestamp())).fetchone()
    if not row:
        return None
    return {'profile_id': row['profile_id'], 'account_id': row['account_id'],
            'is_demo': bool(row['is_demo']), 'email': row['email'], 'name': json.loads(row['value'])['name']}


def revoke(token):
    if token and len(token) <= 100:
        with closing(connect()) as db, db:
            db.execute('DELETE FROM auth_sessions WHERE token_hash=?', (hashlib.sha256(token.encode()).hexdigest(),))

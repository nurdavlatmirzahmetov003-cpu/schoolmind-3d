"""Smart Student деректері: SQLite аккаунттары және жеке оқу мәліметтері."""

import csv
import hashlib
import hmac
import json
import math
import os
import re
import shutil
import sqlite3
import time
from datetime import date, datetime, timedelta
from pathlib import Path

from utils import vault
from utils.helpers import KZ_WEEKDAYS, letter_grade, parse_deadline
from utils.task_board import PRIORITIES, normalize_priority, parse_ddmmyyyy
from utils.profile import sample_profile
from utils.vault import VaultError  # noqa: F401  (main.py осы жерден импорттайды)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "smartstudent.db"
_current_user_id = None
DEMO_EMAIL = "demo@smartstudent.local"

XP_PER_TASK = 20  # әр аяқталған тапсырмаға берілетін XP
XP_PER_FOCUS = 10  # әр аяқталған фокус сессиясына берілетін XP


# --------------------------- DEFAULT МӘЛІМЕТТЕР ---------------------------

def _default_student():
    return {
        "name": "Даулетбек Мамадалиев",
        "group": "IT-2 2309",
        "major": "Information Technology",
        "xp": 240,
        "scores": {"Python": 92, "Database": 88, "Mathematics": 84, "English": 90},
        "score_scale": 100,
    }


def _default_tasks():
    today = date.today()

    def in_days(count):
        return (today + timedelta(days=count)).isoformat()

    return [
        {"id": 1, "title": "Python практикалық жұмыс", "subject": "Python",
         "deadline": in_days(2), "priority": "Жоғары", "completed": False},
        {"id": 2, "title": "Database тапсырмасы", "subject": "Деректер қоры",
         "deadline": in_days(4), "priority": "Орташа", "completed": False},
        {"id": 3, "title": "Математика есептері", "subject": "Математика",
         "deadline": in_days(6), "priority": "Төмен", "completed": False},
    ]


def _default_lessons():
    """Апталық оқу кестесі (Дүйсенбі–Жексенбі).

    Кестені өзгерту үшін data/lessons.json файлын өңдеу жеткілікті.
    kind: «лек» (дәріс) немесе «паб» (практика/лаб).
    """
    return {
        "group": "вВО1373 — Информатика, АКТ және робототехника",
        "days": {
            "Дүйсенбі": [
                {"time": "08:30", "end": "10:20", "subject": "Білім беруді сандықтандыру", "kind": "паб", "subgroup": "А-мөв", "room": "244"},
                {"time": "10:30", "end": "11:20", "subject": "Python тілінде бағдарламалау", "kind": "лек", "subgroup": "", "room": "248"},
                {"time": "11:30", "end": "12:20", "subject": "Мобильді кодтау технологиясы", "kind": "паб", "subgroup": "", "room": "248"},
                {"time": "12:30", "end": "14:20", "subject": "Білім беруді сандықтандыру", "kind": "паб", "subgroup": "Б-мөв", "room": "244"},
                {"time": "14:30", "end": "16:20", "subject": "Веб бағдарламалау / Web programlama", "kind": "паб", "subgroup": "Б-мөв", "room": "246"},
            ],
            "Сейсенбі": [
                {"time": "08:30", "end": "10:20", "subject": "Python тілінде бағдарламалау", "kind": "паб", "subgroup": "А-мөв", "room": "248"},
                {"time": "10:30", "end": "11:20", "subject": "Веб бағдарламалау / Web programlama", "kind": "лек", "subgroup": "", "room": "242"},
                {"time": "11:30", "end": "12:20", "subject": "Объектіге бағытталған бағдарламалау II", "kind": "лек", "subgroup": "", "room": "242"},
                {"time": "12:30", "end": "14:20", "subject": "Python тілінде бағдарламалау", "kind": "паб", "subgroup": "Б-мөв", "room": "248"},
            ],
            "Сәрсенбі": [
                {"time": "08:30", "end": "10:20", "subject": "Цифрлық білім беру ортасын құру технологиялары", "kind": "паб", "subgroup": "А-мөв", "room": "246"},
                {"time": "08:30", "end": "10:20", "subject": "Объектіге бағытталған бағдарламалау II", "kind": "паб", "subgroup": "Б-мөв", "room": "244"},
                {"time": "11:30", "end": "12:20", "subject": "Білім беруді сандықтандыру", "kind": "лек", "subgroup": "", "room": "242"},
                {"time": "11:30", "end": "13:20", "subject": "Объектіге бағытталған бағдарламалау II", "kind": "паб", "subgroup": "А-мөв", "room": "244"},
                {"time": "11:30", "end": "13:20", "subject": "Цифрлық білім беру ортасын құру технологиялары", "kind": "паб", "subgroup": "Б-мөв", "room": "246"},
                {"time": "13:30", "end": "15:20", "subject": "Веб бағдарламалау / Web programlama", "kind": "паб", "subgroup": "А-мөв", "room": "246"},
            ],
            "Бейсенбі": [
                {"time": "08:30", "end": "09:20", "subject": "Цифрлық білім беру ортасын құру технологиялары", "kind": "лек", "subgroup": "", "room": "248"},
                {"time": "09:30", "end": "11:20", "subject": "Мобильді қосымшалар ойлап табу", "kind": "паб", "subgroup": "Б-мөв", "room": "244"},
                {"time": "11:30", "end": "13:20", "subject": "Мобильді қосымшалар ойлап табу", "kind": "паб", "subgroup": "А-мөв", "room": "244"},
            ],
            "Жұма": [
                {"time": "13:30", "end": "15:20", "subject": "Мобильді жүйелерді модельдеу (MATLAB / Simulink&Arduino)", "kind": "паб", "subgroup": "", "room": "Мекеме"},
                {"time": "15:30", "end": "16:20", "subject": "Мобильді жүйелерді модельдеу (MATLAB / Simulink&Arduino)", "kind": "лек", "subgroup": "", "room": "Мекеме"},
                {"time": "16:30", "end": "18:20", "subject": "Мобильді жүйелерді модельдеу (MATLAB / Simulink&Arduino)", "kind": "паб", "subgroup": "", "room": "Мекеме"},
            ],
            "Сенбі": [],
            "Жексенбі": [],
        },
    }


def _default_achievements():
    return [
        {"id": "first_step", "icon": "🏆", "title": "Алғашқы қадам",
         "description": "Бірінші тапсырманы аяқтау", "unlocked": False},
        {"id": "active_student", "icon": "🔥", "title": "Белсенді студент",
         "description": "5 тапсырманы аяқтау", "unlocked": False},
        {"id": "best_result", "icon": "⭐", "title": "Үздік нәтиже",
         "description": "Орташа балл 90+ болу", "unlocked": False},
        {"id": "knowledge_seeker", "icon": "📚", "title": "Білімқұмар",
         "description": "10 тапсырманы орындау", "unlocked": False},
        {"id": "focus_master", "icon": "🍅", "title": "Фокус шебері",
         "description": "Бір фокус сессиясын толық аяқтау", "unlocked": False},
        {"id": "gpa_star", "icon": "🎓", "title": "GPA жұлдызы",
         "description": "GPA 3.5 немесе одан жоғары болу", "unlocked": False},
    ]


def _default_settings():
    return {"theme": "Light", "daily_goal": 3, "daily_stats": {},
            "ui_scale": 1.0, "focus_sessions": 0, "focus_minutes": 0}


def sample_scores():
    """Демоға арналған 100 балдық үлгі бағалар."""
    return {
        "Білім беруді сандықтандыру": 97,
        "Python тілінде бағдарламалау": 99,
        "Мобильді кодтау технологиясы": 96,
        "Веб бағдарламалау / Web programlama": 98,
        "Объектіге бағытталған бағдарламалау II": 97,
        "Цифрлық білім беру ортасын құру технологиялары": 96,
        "Мобильді қосымшалар ойлап табу": 98,
        "Мобильді жүйелерді модельдеу (MATLAB / Simulink&Arduino)": 97,
        "Python": 99,
        "Database": 96,
        "Mathematics": 97,
        "English": 98,
    }


LEGACY_KINDS = ("student", "tasks", "lessons", "achievements", "settings")
# «profile» — жеке бас деректері: PIN-мен қорғалады және оқылатын student.json-ға жазылмайды
PRIVATE_KINDS = ("profile",)
DOCUMENT_KINDS = LEGACY_KINDS + PRIVATE_KINDS + ("services", "assessment")

PIN_LENGTH = 4
DEMO_PIN = "1234"
PIN_LOCK_STEPS = {5: 30, 10: 120, 15: 600}  # қате саны → бұғат секунды
WEAK_PINS = {str(d) * PIN_LENGTH for d in range(10)} | {"1234", "4321", "0123", "3210", "2580"}
HASH_ROUNDS = 310_000
ROLE_LABELS = {"student": "Студент", "teacher": "Оқытушы"}


class PinLockedError(Exception):
    """PIN көп қате енгізілгенде: seconds — қанша секундтан кейін қайталауға болады."""

    def __init__(self, seconds):
        self.seconds = max(1, int(math.ceil(seconds)))
        super().__init__(f"PIN уақытша бұғатталды ({self.seconds} с).")


def _connect():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.execute("PRAGMA foreign_keys = ON")
    # өшірілген/жаңартылған жазбалардың ескі мазмұны файлда қалмасын (шифрланбаған қалдық болмайды)
    connection.execute("PRAGMA secure_delete = ON")
    return connection


# --------------------------- ДЕРЕКТЕРДІ ШИФРЛАУ (AES-256-GCM) ---------------------------

_key_cache = {}


def _vault_key():
    """Шифрлау кілті. Файл жоқ болса және дерекқорда шифрланған жазба болса — қате (жаңа кілт жасалмайды)."""
    cache_id = str(DATA_DIR)
    if cache_id not in _key_cache:
        if not vault.key_exists(DATA_DIR) and DB_PATH.exists():
            with _connect() as db:
                has_table = db.execute("SELECT 1 FROM sqlite_master WHERE name = 'user_documents'"
                                       ).fetchone()
                lost = has_table and db.execute(
                    "SELECT 1 FROM user_documents WHERE payload LIKE ? LIMIT 1",
                    (vault.PREFIX + "%",)).fetchone()
            if lost:
                raise VaultError("Шифрлау кілті (data/vault.key) жоқ — шифрланған деректерді оқу мүмкін емес.")
        _key_cache[cache_id] = vault.load_key(DATA_DIR, create=True)
    return _key_cache[cache_id]


def _seal(user_id, kind, obj):
    """Құжатты JSON-ға айналдырып, шифрлайды."""
    return vault.encrypt(_vault_key(), json.dumps(obj, ensure_ascii=False), f"{user_id}:{kind}")


def _seal_name(user_id, name):
    """users.fullname мәні де шифрланады: аты-жөн дерекқор файлында ашық тұрмайды."""
    return vault.encrypt(_vault_key(), str(name or ""), f"{user_id}:fullname")


def _open_name(user_id, value):
    if vault.is_encrypted(value):
        return vault.decrypt(_vault_key(), value, f"{user_id}:fullname")
    return value or ""


def _unseal(user_id, kind, payload):
    """Шифрланған жазбаны ашады; ескі (шифрланбаған) жазбаны да оқи алады."""
    if vault.is_encrypted(payload):
        return json.loads(vault.decrypt(_vault_key(), payload, f"{user_id}:{kind}"))
    return json.loads(payload)


def encrypt_plaintext_documents():
    """Шифрланбаған барлық құжатты шифрлайды (бір рет). Алдымен дерекқордың көшірмесін жасайды."""
    with _connect() as db:
        rows = db.execute("SELECT user_id, kind, payload FROM user_documents "
                          "WHERE payload NOT LIKE ?", (vault.PREFIX + "%",)).fetchall()
    if not rows:
        return 0
    backups = DATA_DIR / "backups"
    backups.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    shutil.copy2(DB_PATH, backups / f"smartstudent-before-encryption-{stamp}.db")
    sealed = []
    for user_id, kind, payload in rows:
        sealed.append((_seal(user_id, kind, json.loads(payload)), user_id, kind))
    with _connect() as db:
        db.executemany("UPDATE user_documents SET payload = ? WHERE user_id = ? AND kind = ?",
                       sealed)
    return len(rows)


def init_database():
    """Дерекқорды бірінші іске қосқанда құрады."""
    with _connect() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_salt BLOB NOT NULL,
            password_hash BLOB NOT NULL,
            is_demo INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )""")
        columns = {row[1] for row in db.execute("PRAGMA table_info(users)")}
        if "is_demo" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0")
        if "role" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'")
        if "fullname" not in columns:  # 11-апта: users(id, fullname, email, password_hash, role)
            db.execute("ALTER TABLE users ADD COLUMN fullname TEXT NOT NULL DEFAULT ''")
        if "last_login_at" not in columns:
            db.execute("ALTER TABLE users ADD COLUMN last_login_at TEXT")
        for name, ddl in (("pin_salt", "BLOB"), ("pin_hash", "BLOB"),
                          ("pin_failed", "INTEGER NOT NULL DEFAULT 0"),
                          ("pin_locked_until", "REAL NOT NULL DEFAULT 0")):
            if name not in columns:
                db.execute(f"ALTER TABLE users ADD COLUMN {name} {ddl}")
        db.execute("""CREATE TABLE IF NOT EXISTS user_documents (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            kind TEXT NOT NULL,
            payload TEXT NOT NULL,
            PRIMARY KEY (user_id, kind)
        )""")
        _create_tasks_table(db)
    encrypt_plaintext_documents()
    migrate_task_documents()
    _backfill_fullnames()


def _read_legacy(kind):
    """Алғашқы аккаунтқа ескі JSON деректерін бір рет көшіру."""
    try:
        with (DATA_DIR / f"{kind}.json").open(encoding="utf-8") as file:
            return json.load(file)
    except (OSError, json.JSONDecodeError):
        return None


def export_student_json():
    """Студенттердің қысқаша (қорытынды) тізімін оқуға ыңғайлы JSON ретінде жаңартады.

    Бағалар, тапсырмалар, кесте және жеке бас деректері бұл файлға жазылмайды: олар тек
    дерекқорда шифрланып сақталады.
    """
    with _connect() as db:
        accounts = _read_accounts(db)
    if not accounts:
        return
    students = [_summarize_account(*account) for account in accounts]
    path = DATA_DIR / "student.json"
    temporary = DATA_DIR / "student.json.tmp"
    payload = {
        "description": "Smart Student студенттерінің қысқаша тізімі (оқуға арналған көшірме)",
        "security_note": "Толық деректер data/smartstudent.db ішінде AES-256-GCM арқылы шифрланған; "
                         "құпиясөз бен PIN — хэш түрінде. Бұл файлда тек қорытынды көрсеткіштер бар.",
        "students_count": sum(1 for student in students if not student["is_demo"]),
        "students": students,
    }
    rendered = json.dumps(payload, ensure_ascii=False, indent=2)
    if path.exists() and path.read_text(encoding="utf-8") == rendered:
        return
    try:
        temporary.write_text(rendered, encoding="utf-8")
        os.replace(temporary, path)
    finally:
        if temporary.exists():
            temporary.unlink()


def register_user(name, email, password, role="student"):
    if role not in ("student", "teacher"):
        raise ValueError("Аккаунт рөлі дұрыс емес.")
    name = name.strip()
    email = email.strip().lower()
    if not name or len(name) > 120:
        raise ValueError("Аты-жөніңізді енгізіңіз (120 таңбадан аспасын).")
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254:
        raise ValueError("Электрондық пошта мекенжайын дұрыс енгізіңіз.")
    if len(password) < 6:
        raise ValueError("Құпиясөз кемінде 6 таңбадан тұруы керек.")
    if len(password) > 1024:
        raise ValueError("Құпиясөз тым ұзын.")

    init_database()
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
    with _connect() as db:
        first_user = role == "student" and db.execute("SELECT COUNT(*) FROM users WHERE role='student'").fetchone()[0] == 0
        try:
            cursor = db.execute(
                "INSERT INTO users (email, password_salt, password_hash, role) VALUES (?, ?, ?, ?)",
                (email, salt, digest, role),
            )
        except sqlite3.IntegrityError as error:
            raise ValueError("Бұл электрондық поштамен аккаунт тіркелген.") from error
        db.execute("UPDATE users SET fullname = ? WHERE id = ?",
                   (_seal_name(cursor.lastrowid, name), cursor.lastrowid))

        student = {"name": name, "group": "", "major": "", "xp": 0,
                   "scores": {}, "score_scale": 100}
        defaults = {
            "student": student,
            "tasks": [],
            "lessons": {"group": "", "days": {day: [] for day in KZ_WEEKDAYS}},
            "achievements": _default_achievements(),
            "settings": _default_settings(),
        }
        if first_user:
            for kind in LEGACY_KINDS:
                old = _read_legacy(kind)
                if kind == "student" and not (isinstance(old, dict) and "name" in old):
                    continue
                if isinstance(old, type(defaults[kind])):
                    defaults[kind] = old
            defaults["student"]["name"] = name
        for kind, payload in defaults.items():
            if kind == "tasks":
                _write_tasks(db, cursor.lastrowid, payload)
                continue
            db.execute(
                "INSERT INTO user_documents (user_id, kind, payload) VALUES (?, ?, ?)",
                (cursor.lastrowid, kind, _seal(cursor.lastrowid, kind, payload)),
            )
        user_id = cursor.lastrowid
    export_student_json()
    return user_id


def authenticate_user(email, password, role="student"):
    init_database()
    with _connect() as db:
        row = db.execute(
            "SELECT id, password_salt, password_hash FROM users WHERE email = ? AND is_demo = 0 AND role = ?",
            (email.strip().lower(), role),
        ).fetchone()
    if row is None:
        return None
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), row[1], 310_000)
    if not hmac.compare_digest(digest, row[2]):
        return None
    record_login(row[0])
    return row[0]


def record_login(user_id):
    """Сессия басталған уақытты сақтайды (оқытушы студенттің соңғы кіруін көреді)."""
    with _connect() as db:
        db.execute("UPDATE users SET last_login_at = ? WHERE id = ?",
                   (datetime.now().isoformat(timespec="minutes"), user_id))


def prepare_demo_user():
    """Демо профилін ашады және үлгі деректерді әр кіргенде жаңартады."""
    init_database()
    lessons = _read_legacy("lessons")
    if not isinstance(lessons, dict) or not any(lessons.get("days", {}).values()):
        lessons = _default_lessons()
    student = {
        "name": "Демо студент", "group": lessons.get("group", ""),
        "major": "Информатика, АКТ және робототехника", "xp": 240,
        "scores": sample_scores(), "score_scale": 100,
        "scores_are_sample": True,
    }
    demo_tasks = _default_tasks()
    subjects = list(sample_scores())
    for index in range(10):
        demo_tasks.append({
            "id": index + 4,
            "title": f"Үлгі оқу жұмысы {index + 1}",
            "subject": subjects[index],
            "deadline": date.today().isoformat(),
            "priority": "Орташа",
            "completed": True,
        })
    demo_settings = _default_settings()
    demo_settings["daily_stats"][date.today().isoformat()] = 2
    defaults = {
        "student": student,
        "tasks": demo_tasks,
        "lessons": lessons,
        "achievements": _default_achievements(),
        "settings": demo_settings,
        "services": {},
    }
    with _connect() as db:
        row = db.execute("SELECT id FROM users WHERE email = ? AND is_demo = 1",
                         (DEMO_EMAIL,)).fetchone()
        if row:
            user_id = row[0]
        else:
            cursor = db.execute(
                "INSERT INTO users (email, password_salt, password_hash, is_demo) "
                "VALUES (?, ?, ?, 1)", (DEMO_EMAIL, os.urandom(16), os.urandom(32)))
            user_id = cursor.lastrowid
        db.execute("UPDATE users SET fullname = ? WHERE id = ?",
                   (_seal_name(user_id, student["name"]), user_id))
        defaults["profile"] = sample_profile(user_id, {**student, "name": "Демо Студент"},
                                             DEMO_EMAIL)
        for kind, payload in defaults.items():
            if kind == "tasks":
                _write_tasks(db, user_id, payload)
                continue
            db.execute("""INSERT INTO user_documents (user_id, kind, payload)
                VALUES (?, ?, ?) ON CONFLICT(user_id, kind) DO UPDATE SET payload = excluded.payload""",
                (user_id, kind, _seal(user_id, kind, payload)),
            )
        _store_pin(db, user_id, DEMO_PIN)  # демода PIN әрдайым 1234
    from utils.academics import seed_demo_assessments
    seed_demo_assessments(user_id, lessons)
    export_student_json()
    return user_id


def is_demo_user():
    with _connect() as db:
        row = db.execute("SELECT is_demo FROM users WHERE id = ?", (_require_user(),)).fetchone()
    return bool(row and row[0])


def change_password(old_password, new_password):
    user_id = _require_user()
    if len(new_password) < 6:
        raise ValueError("Жаңа құпиясөз кемінде 6 таңбадан тұруы керек.")
    if len(new_password) > 1024:
        raise ValueError("Құпиясөз тым ұзын.")
    with _connect() as db:
        row = db.execute(
            "SELECT password_salt, password_hash FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        old_digest = hashlib.pbkdf2_hmac("sha256", old_password.encode("utf-8"), row[0], 310_000)
        if not hmac.compare_digest(old_digest, row[1]):
            raise ValueError("Қазіргі құпиясөз қате.")
        salt = os.urandom(16)
        digest = hashlib.pbkdf2_hmac("sha256", new_password.encode("utf-8"), salt, 310_000)
        db.execute(
            "UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?",
            (salt, digest, user_id),
        )


def set_current_user(user_id):
    global _current_user_id
    if user_id is not None:
        with _connect() as db:
            if db.execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone() is None:
                raise ValueError("Аккаунт табылмады.")
    _current_user_id = user_id


def _require_user():
    if _current_user_id is None:
        raise RuntimeError("Алдымен жүйеге кіріңіз.")
    return _current_user_id


def current_user_email():
    with _connect() as db:
        row = db.execute("SELECT email FROM users WHERE id = ?", (_require_user(),)).fetchone()
    return row[0]


def _load_document(kind):
    if kind not in DOCUMENT_KINDS:
        raise ValueError("Белгісіз дерек түрі.")
    if kind == "tasks":  # тапсырмалар жеке «tasks» кестесінде
        with _connect() as db:
            return _read_tasks(db, _require_user())
    with _connect() as db:
        row = db.execute(
            "SELECT payload FROM user_documents WHERE user_id = ? AND kind = ?",
            (_require_user(), kind),
        ).fetchone()
    return _unseal(_require_user(), kind, row[0]) if row else None


def _save_document(kind, payload):
    if kind not in DOCUMENT_KINDS:
        raise ValueError("Белгісіз дерек түрі.")
    with _connect() as db:
        if kind == "tasks":
            _write_tasks(db, _require_user(), payload)
        else:
            db.execute("""INSERT INTO user_documents (user_id, kind, payload)
                VALUES (?, ?, ?) ON CONFLICT(user_id, kind) DO UPDATE SET payload = excluded.payload""",
                (_require_user(), kind, _seal(_require_user(), kind, payload)),
            )
        if kind == "student" and payload.get("name"):
            db.execute("UPDATE users SET fullname = ? WHERE id = ?",
                       (_seal_name(_require_user(), payload["name"]), _require_user()))
    export_student_json()


def load_student():
    student = _load_document("student")
    if student is not None and student.get("score_scale") != 100:
        scores = student.get("scores", {})
        if scores and all(isinstance(value, (int, float)) and 0 <= value <= 10
                          for value in scores.values()):
            student["scores"] = {key: round(value * 10, 2) for key, value in scores.items()}
        student["score_scale"] = 100
        save_student(student)
    return student


def save_student(student):
    _save_document("student", student)


def load_tasks():
    return _load_document("tasks")


def save_tasks(tasks):
    _save_document("tasks", tasks)


def next_task_id(tasks):
    return max((task.get("id", 0) for task in tasks), default=0) + 1


def add_task(title, subject, deadline, priority, completed=False, note=""):
    tasks = load_tasks()
    task = {
        "id": next_task_id(tasks),
        "title": title,
        "subject": subject,
        "deadline": deadline,
        "priority": normalize_priority(priority),
        "completed": completed,
        "created_at": date.today().isoformat(),
    }
    if note:
        task["note"] = note
    if completed:
        task["completed_at"] = date.today().isoformat()
    tasks.append(task)
    save_tasks(tasks)
    return task


TASK_FIELDS = ("title", "subject", "deadline", "priority", "completed", "note")


def update_task(task_id, **changes):
    from utils.academics import task_is_graded
    if task_is_graded(task_id):
        raise ValueError("Бағаланған практиканы өзгертуге болмайды.")
    """Тапсырманың рұқсат етілген өрістерін өзгертеді; табылмаса None қайтарады."""
    unknown = set(changes) - set(TASK_FIELDS)
    if unknown:
        raise ValueError(f"Белгісіз өріс: {', '.join(sorted(unknown))}")
    if "priority" in changes:
        changes["priority"] = normalize_priority(changes["priority"])
    tasks = load_tasks()
    for task in tasks:
        if task.get("id") == task_id:
            if task.get("assigned_by") is not None and current_role() != "teacher":
                raise ValueError("Оқытушы тағайындаған тапсырманы тек оқытушы өзгерте алады.")
            if "completed" in changes and changes["completed"] != task.get("completed"):
                if changes["completed"]:
                    task["completed_at"] = date.today().isoformat()
                else:
                    task.pop("completed_at", None)
            task.update(changes)
            if not task.get("note"):
                task.pop("note", None)
            save_tasks(tasks)
            return task
    return None


def add_sample_tasks():
    """Бағдарламаны тексеруге арналған 5 сынақ тапсырмасын қосады."""
    today = date.today()
    samples = (
        ("CTkTabview практикалық жұмысы", "Python", 1, "Жоғары"),
        ("SQL сұраныстарын жазу", "Мәліметтер базасы", 3, "Орташа"),
        ("Arduino бағдаршам жобасы", "Робототехника", 5, "Жоғары"),
        ("«Менің мамандығым» эссесі", "English", 2, "Төмен"),
        ("Интеграл есептері №4", "Mathematics", 7, "Орташа"),
    )
    for title, subject, days, priority in samples:
        add_task(title, subject, (today + timedelta(days=days)).isoformat(), priority,
                 note="🧪 Сынақ тапсырмасы")
    return len(samples)


def delete_task(task_id):
    from utils.academics import task_is_graded
    if task_is_graded(task_id):
        raise ValueError("Бағаланған практиканы жоюға болмайды.")
    tasks = load_tasks()
    target = next((task for task in tasks if task.get("id") == task_id), None)
    if target is not None and target.get("assigned_by") is not None and current_role() != "teacher":
        raise ValueError("Оқытушы тағайындаған тапсырманы тек оқытушы жоя алады.")
    save_tasks([task for task in tasks if task.get("id") != task_id])


def complete_task(task_id, completed=True):
    from utils.academics import task_is_graded
    if not completed and task_is_graded(task_id):
        raise ValueError("Бағаланған практика орындалған күйде сақталады.")
    tasks = load_tasks()
    for task in tasks:
        if task.get("id") == task_id:
            task["completed"] = completed
            if completed:
                task["completed_at"] = date.today().isoformat()
            else:
                task.pop("completed_at", None)
    save_tasks(tasks)


def get_active_tasks():
    return [task for task in load_tasks() if not task.get("completed")]


def get_completed_tasks():
    return [task for task in load_tasks() if task.get("completed")]


# --------------------------- LESSONS / ACHIEVEMENTS / SETTINGS ---------------------------

def load_lessons():
    data = _load_document("lessons")
    if not isinstance(data, dict) or "days" not in data:
        # ескі формат немесе бұзылған файл → жаңа апталық кесте жасалады
        data = _default_lessons()
        save_lessons(data)
    return data


def save_lessons(lessons):
    _save_document("lessons", lessons)


def get_lessons_for_today():
    """Бүгінгі апта күнінің сабақтарын қайтарады."""
    today_name = KZ_WEEKDAYS[date.today().weekday()]
    return load_lessons().get("days", {}).get(today_name, [])


def load_achievements():
    data = _load_document("achievements")
    if data is None:
        data = _default_achievements()
        save_achievements(data)
    changed = False
    for achievement in data:
        if achievement.get("id") == "best_result" and achievement.get("description") != "Орташа балл 90+ болу":
            achievement["description"] = "Орташа балл 90+ болу"
            changed = True
    # жаңа нұсқада қосылған жетістіктер ескі аккаунттарға да қосылады
    known = {achievement.get("id") for achievement in data}
    for achievement in _default_achievements():
        if achievement["id"] not in known:
            data.append(achievement)
            changed = True
    if changed:
        save_achievements(data)
    return data


def save_achievements(achievements):
    _save_document("achievements", achievements)


def load_settings():
    data = _load_document("settings")
    if data is None:
        data = _default_settings()
        save_settings(data)
    # жаңа кілттер қосылғанда ескі файлда кеміс қалмас үшін default-пен біріктіреміз
    return {**_default_settings(), **data}


def save_settings(settings):
    _save_document("settings", settings)


def ensure_data_files():
    """Ескі шақырулар үшін дерекқор құрылымын дайындайды."""
    init_database()
    try:
        export_student_json()
    except VaultError:
        pass  # кілт жоқ: кіру бетінде түсінікті хабарлама көрсетіледі


# --------------------------- СТАТИСТИКА ЖӘНЕ GAMIFICATION ---------------------------

def calculate_average_score():
    """Студент балдарының орташа мәні (100 балдық жүйе)."""
    scores = load_student().get("scores", {})
    values = [value for value in scores.values() if isinstance(value, (int, float))]
    if not values:
        return 0.0
    # +1e-9 — float дәлдігі үшін (8.85 сияқты сандар дұрыс жұмырлансын)
    return round(sum(values) / len(values) + 1e-9, 1)


def add_xp(amount):
    student = load_student()
    student["xp"] = student.get("xp", 0) + amount
    save_student(student)
    return student["xp"]


def get_level_info():
    """Level = әр 100 XP; келесі деңгей табалдырығы = level * 100."""
    xp = load_student().get("xp", 0)
    level = xp // 100 + 1
    next_level_xp = level * 100
    progress = min(xp / next_level_xp, 1.0)
    return {"level": level, "xp": xp, "next": next_level_xp, "progress": progress}


def record_daily_completion():
    """Бүгін аяқталған тапсырмалар санын күн бойынша сақтайды."""
    settings = load_settings()
    today = date.today().isoformat()
    stats = settings.setdefault("daily_stats", {})
    stats[today] = stats.get(today, 0) + 1
    save_settings(settings)
    return stats[today]


def get_daily_goal_progress():
    """(бүгін орындалды, күндік мақсат) жұбын қайтарады."""
    settings = load_settings()
    goal = settings.get("daily_goal", 3)
    today = date.today().isoformat()
    done = settings.get("daily_stats", {}).get(today, 0)
    return done, goal


def check_achievements():
    """Жетістік шарттарын тексеріп, жаңа ашылғандарының атауларын қайтарады."""
    achievements = load_achievements()
    completed_count = len(get_completed_tasks())
    average = calculate_average_score()
    rules = {
        "first_step": completed_count >= 1,
        "active_student": completed_count >= 5,
        "best_result": average >= 90.0,
        "knowledge_seeker": completed_count >= 10,
        "focus_master": load_settings().get("focus_sessions", 0) >= 1,
        "gpa_star": calculate_gpa() >= 3.5,
    }
    unlocked_now = []
    for achievement in achievements:
        if not achievement.get("unlocked") and rules.get(achievement.get("id"), False):
            achievement["unlocked"] = True
            achievement["unlocked_at"] = date.today().isoformat()
            unlocked_now.append(achievement.get("title", ""))
    if unlocked_now:
        save_achievements(achievements)
    return unlocked_now


def calculate_gpa(scores=None):
    """Пән бағаларынан 4.0 шкаласындағы GPA есептейді."""
    if scores is None:
        scores = load_student().get("scores", {})
    values = [value for value in (scores or {}).values() if isinstance(value, (int, float))]
    if not values:
        return 0.0
    return round(sum(letter_grade(value)["gpa"] for value in values) / len(values) + 1e-9, 2)


def seed_sample_scores():
    """Бос үлгерім бетіне арналған үш үлгі пән."""
    student = load_student()
    student.setdefault("scores", {}).update(
        {"Python": 85, "Мәліметтер базасы": 70, "Робототехника": 92})
    student["scores_are_sample"] = True
    save_student(student)


def record_focus_session(minutes):
    """Аяқталған фокус сессиясын санап, XP қосады."""
    settings = load_settings()
    settings["focus_sessions"] = settings.get("focus_sessions", 0) + 1
    settings["focus_minutes"] = settings.get("focus_minutes", 0) + int(minutes)
    today = date.today().isoformat()
    daily = settings.setdefault("focus_daily", {})
    daily[today] = daily.get(today, 0) + int(minutes)
    save_settings(settings)
    add_xp(XP_PER_FOCUS)
    return settings["focus_sessions"]


# --------------------------- НЕГІЗГІ ДЕРЕКҚОР: СТУДЕНТТЕР ---------------------------

def current_user_id():
    return _current_user_id


def _read_accounts(db):
    """Барлық аккаунтты құжаттарымен бірге оқиды (құпиясөзсіз)."""
    accounts = []
    for user_id, email, is_demo, created_at in db.execute(
            "SELECT id, email, is_demo, created_at FROM users WHERE role='student' ORDER BY id").fetchall():
        documents = {
            kind: _unseal(user_id, kind, payload)
            for kind, payload in db.execute(
                "SELECT kind, payload FROM user_documents WHERE user_id = ? AND kind NOT IN ('profile')",
                (user_id,))
        }
        documents["tasks"] = _read_tasks(db, user_id)
        accounts.append((user_id, email, is_demo, created_at, documents))
    return accounts


def _summarize_account(user_id, email, is_demo, created_at, documents):
    student = documents.get("student") or {}
    tasks = documents.get("tasks") or []
    achievements = documents.get("achievements") or []
    scores = student.get("scores") or {}
    values = [value for value in scores.values() if isinstance(value, (int, float))]
    xp = student.get("xp", 0) or 0
    return {
        "user_id": user_id,
        "email": email,
        "is_demo": bool(is_demo),
        "created_at": created_at,
        "name": student.get("name") or "Студент",
        "group": student.get("group", ""),
        "major": student.get("major", ""),
        "average": round(sum(values) / len(values) + 1e-9, 1) if values else 0.0,
        "gpa": calculate_gpa(scores),
        "subjects": len(values),
        "xp": xp,
        "level": xp // 100 + 1,
        "tasks_total": len(tasks),
        "tasks_done": sum(1 for task in tasks if task.get("completed")),
        "achievements": sum(1 for item in achievements if item.get("unlocked")),
    }


def list_students(include_demo=False):
    """Негізгі дерекқордағы студенттер: орташа балл, XP және аты бойынша рейтинг."""
    init_database()
    with _connect() as db:
        students = [_summarize_account(*account) for account in _read_accounts(db)]
    if not include_demo:
        students = [student for student in students if not student["is_demo"]]
    students.sort(key=lambda item: (-item["average"], -item["xp"], item["name"].lower()))
    return students


def platform_stats():
    """Кіру бетіне және студенттер бетіне арналған жалпы статистика."""
    students = list_students()
    graded = [student["average"] for student in students if student["subjects"]]
    return {
        "students": len(students),
        "completed_tasks": sum(student["tasks_done"] for student in students),
        "average": round(sum(graded) / len(graded) + 1e-9, 1) if graded else 0.0,
        "db_size_kb": round(DB_PATH.stat().st_size / 1024, 1) if DB_PATH.exists() else 0.0,
    }


def _write_csv(path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    # utf-8-sig — Excel қазақ әріптерін дұрыс ашуы үшін
    with path.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.writer(file, delimiter=";")
        writer.writerow(header)
        writer.writerows(rows)
    return path


def export_students_csv(include_demo=False):
    rows = [
        (place, item["name"], item["email"], item["group"], item["average"], item["gpa"],
         item["level"], item["xp"], f"{item['tasks_done']}/{item['tasks_total']}")
        for place, item in enumerate(list_students(include_demo), start=1)
    ]
    return _write_csv(DATA_DIR / "exports" / "students.csv",
                      ("№", "Аты-жөні", "Пошта", "Тобы", "Орташа балл", "GPA",
                       "Деңгей", "XP", "Тапсырмалар"), rows)


def export_transcript_csv():
    scores = load_student().get("scores", {})
    rows = []
    for index, (subject, score) in enumerate(scores.items(), start=1):
        grade = letter_grade(score)
        rows.append((index, subject, score, grade["letter"], grade["gpa"], grade["traditional"]))
    rows.append(("", "Орташа / GPA", calculate_average_score(), "", calculate_gpa(), ""))
    return _write_csv(DATA_DIR / "exports" / f"transcript-{_require_user()}.csv",
                      ("№", "Пән", "Балл", "Әріптік баға", "GPA", "Дәстүрлі баға"), rows)


# --------------------------- «ЕСТЕ САҚТАУ» ---------------------------

def load_remembered_email():
    try:
        data = json.loads((DATA_DIR / "remember.json").read_text(encoding="utf-8"))
        return str(data.get("email", ""))
    except (OSError, ValueError, AttributeError):
        return ""


def save_remembered_email(email):
    """Кіру бетіндегі поштаны есте сақтайды; бос болса өшіреді (құпиясөз сақталмайды)."""
    path = DATA_DIR / "remember.json"
    if not email:
        if path.exists():
            path.unlink()
        return
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"email": email}, ensure_ascii=False), encoding="utf-8")


# --------------------------- ЖЕКЕ ПРОФИЛЬ ЖӘНЕ PIN-КОД ---------------------------

def _hash_secret(secret, salt):
    return hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), salt, HASH_ROUNDS)


def _store_pin(db, user_id, pin):
    """PIN-ді кездейсоқ salt + PBKDF2-SHA256 хэшімен сақтайды (PIN мәтіні сақталмайды)."""
    salt = os.urandom(16)
    db.execute(
        "UPDATE users SET pin_salt = ?, pin_hash = ?, pin_failed = 0, pin_locked_until = 0 "
        "WHERE id = ?", (salt, _hash_secret(pin, salt), user_id))


def has_pin():
    with _connect() as db:
        row = db.execute("SELECT pin_hash FROM users WHERE id = ?", (_require_user(),)).fetchone()
    return bool(row and row[0])


def pin_status():
    """PIN күйі: орнатылған ба, қате саны, бұғаттың қалған секундтары."""
    with _connect() as db:
        row = db.execute("SELECT pin_hash, pin_failed, pin_locked_until FROM users WHERE id = ?",
                         (_require_user(),)).fetchone()
    has, failed, locked_until = bool(row and row[0]), row[1] or 0, row[2] or 0
    return {"has_pin": has, "failed": failed,
            "locked_for": max(0.0, locked_until - time.time()),
            "attempts_left": 5 - failed % 5}


def set_pin(new_pin, password=None):
    """PIN орнатады немесе ауыстырады. Нақты аккаунтта аккаунт құпиясөзі талап етіледі."""
    user_id = _require_user()
    if not re.fullmatch(rf"\d{{{PIN_LENGTH}}}", new_pin or ""):
        raise ValueError(f"PIN дәл {PIN_LENGTH} саннан тұруы керек.")
    if new_pin in WEAK_PINS:
        raise ValueError("PIN тым оңай (1111, 1234 сияқты). Басқа код таңдаңыз.")
    with _connect() as db:
        row = db.execute("SELECT password_salt, password_hash, is_demo FROM users WHERE id = ?",
                         (user_id,)).fetchone()
        if not row[2] and not (password and hmac.compare_digest(
                _hash_secret(password, row[0]), row[1])):
            raise ValueError("Аккаунт құпиясөзі қате.")
        _store_pin(db, user_id, new_pin)


def verify_pin(pin):
    """PIN дұрыс болса True. Қате болса False; 5, 10, 15... қатеден кейін PinLockedError."""
    with _connect() as db:
        row = db.execute("SELECT pin_salt, pin_hash, pin_failed, pin_locked_until "
                         "FROM users WHERE id = ?", (_require_user(),)).fetchone()
        locked_for = (row[3] or 0) - time.time() if row else 0
        ok, lock_seconds = False, 0
        if row and row[1] and locked_for <= 0:
            if hmac.compare_digest(_hash_secret(pin or "", row[0]), row[1]):
                ok = True
                db.execute("UPDATE users SET pin_failed = 0, pin_locked_until = 0 WHERE id = ?",
                           (_require_user(),))
            else:
                failed = (row[2] or 0) + 1
                lock_seconds = PIN_LOCK_STEPS.get(failed, 600) if failed % 5 == 0 else 0
                db.execute("UPDATE users SET pin_failed = ?, pin_locked_until = ? WHERE id = ?",
                           (failed, time.time() + lock_seconds if lock_seconds else 0,
                            _require_user()))
    # with-блоктан кейін: exception транзакцияны кері қайтармас үшін
    if locked_for > 0:
        raise PinLockedError(locked_for)
    if lock_seconds:
        raise PinLockedError(lock_seconds)
    return ok


def load_profile():
    """Студент профилі. Алғаш ашқанда үлгі деректермен толтырылады (is_sample=True)."""
    data = _load_document("profile")
    if not isinstance(data, dict):
        data = sample_profile(_require_user(), load_student(), current_user_email())
        _save_document("profile", data)
    return data


def update_profile(values):
    """Тексерілген мәндерді профильге жазады; аты, тобы, мамандығы негізгі студент деректеріне де жаңарады."""
    profile = load_profile()
    profile.update(values)
    profile["is_sample"] = False
    profile["updated_at"] = date.today().isoformat()
    _save_document("profile", profile)

    student = load_student()
    full_name = f"{profile.get('first_name', '')} {profile.get('last_name', '')}".strip()
    changed = False
    for key, value in (("name", full_name), ("group", profile.get("group", "")),
                       ("major", profile.get("major", ""))):
        if value and student.get(key) != value:
            student[key] = value
            changed = True
    if changed:
        save_student(student)
        lessons = load_lessons()
        if student.get("group") and lessons.get("group") != student["group"]:
            lessons["group"] = student["group"]
            save_lessons(lessons)
    return profile


# --------------------------- ДЕРЕКҚОР ЖАЙЛЫ МӘЛІМЕТ (қауіпсіздік панелі) ---------------------------

def database_overview():
    """Дерекқордың күйі: көлемі, кестелер, студенттер, шифрланған жазбалар, резервтер."""
    init_database()
    with _connect() as db:
        tables = [row[0] for row in db.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
            "ORDER BY name")]
        users = db.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        students = db.execute("SELECT COUNT(*) FROM users WHERE is_demo = 0").fetchone()[0]
        documents = db.execute("SELECT COUNT(*) FROM user_documents").fetchone()[0]
        encrypted = db.execute("SELECT COUNT(*) FROM user_documents WHERE payload LIKE ?",
                               (vault.PREFIX + "%",)).fetchone()[0]
        # тапсырмалар жеке кестеде: әр жолдың мазмұны (payload) да шифрланған
        documents += db.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        encrypted += db.execute("SELECT COUNT(*) FROM tasks WHERE payload LIKE ?",
                                (vault.PREFIX + "%",)).fetchone()[0]
        pins = db.execute("SELECT COUNT(*) FROM users WHERE pin_hash IS NOT NULL").fetchone()[0]
    backups = DATA_DIR / "backups"
    return {
        "db_name": DB_PATH.name,
        "db_size_kb": round(DB_PATH.stat().st_size / 1024, 1) if DB_PATH.exists() else 0.0,
        "tables": tables,
        "users": users,
        "students": students,
        "documents": documents,
        "encrypted": encrypted,
        "pins": pins,
        "cipher": vault.CIPHER_NAME,
        "key_file": vault.KEY_FILE,
        "key_exists": vault.key_exists(DATA_DIR),
        "backups": len(list(backups.glob("*.db"))) if backups.exists() else 0,
    }


def encrypted_sample():
    """Ағымдағы студенттің «student» жазбасы: дерекқордағы шифрланған көрінісі мен ашылған мазмұны."""
    with _connect() as db:
        row = db.execute("SELECT payload FROM user_documents WHERE user_id = ? AND kind = 'student'",
                         (_require_user(),)).fetchone()
    if row is None:
        return "", ""
    student = load_student()
    readable = json.dumps({
        "name": student.get("name"), "group": student.get("group"),
        "xp": student.get("xp"), "subjects": len(student.get("scores", {})),
    }, ensure_ascii=False)
    return row[0], readable


# --------------------------- TASKS КЕСТЕСІ (10-апта) ---------------------------
# Басымдық, мерзім және күй SQL бағандарында (сұраныс жасауға болады), ал атауы, пәні,
# ескертпесі сияқты мазмұн payload бағанында AES-256-GCM арқылы шифрланған.

_TASK_COLUMN_KEYS = ("id", "priority", "deadline", "completed", "created_at", "completed_at",
                     "assigned_by", "assigned_by_name")
_TASK_INSERT = ("INSERT INTO tasks (user_id, id, priority, deadline, completed, created_at, "
                "completed_at, assigned_by, payload) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
_PRIORITY_SQL = "CASE t.priority WHEN 'Жоғары' THEN 0 WHEN 'Орташа' THEN 1 ELSE 2 END"


def _create_tasks_table(db):
    db.execute(f"""CREATE TABLE IF NOT EXISTS tasks (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        id INTEGER NOT NULL,
        priority TEXT NOT NULL DEFAULT 'Орташа'
            CHECK (priority IN ({", ".join(repr(p) for p in PRIORITIES)})),
        deadline TEXT,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT,
        completed_at TEXT,
        assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        payload TEXT NOT NULL,
        PRIMARY KEY (user_id, id)
    )""")
    db.execute("CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(user_id, completed, deadline)")
    db.execute("CREATE INDEX IF NOT EXISTS idx_tasks_teacher ON tasks(assigned_by)")


def _task_values(user_id, task):
    task_id = int(task["id"])
    raw_due = task.get("deadline")
    due = parse_deadline(raw_due) if raw_due not in (None, "", "—") else None
    completed = bool(task.get("completed"))
    content = {key: value for key, value in task.items() if key not in _TASK_COLUMN_KEYS}
    return (user_id, task_id, normalize_priority(task.get("priority")),
            due.isoformat() if due else None, int(completed), task.get("created_at"),
            task.get("completed_at") if completed else None, task.get("assigned_by"),
            _seal(user_id, f"task:{task_id}", content))


def _read_tasks(db, user_id, order_by_priority=False):
    """Студенттің тапсырмалары (қосылу реті немесе басымдық → мерзім бойынша)."""
    order = f"{_PRIORITY_SQL}, t.deadline IS NULL, t.deadline, t.id" if order_by_priority else "t.id"
    rows = db.execute(
        "SELECT t.id, t.priority, t.deadline, t.completed, t.created_at, t.completed_at, "
        "t.assigned_by, t.payload, u.fullname FROM tasks t "
        "LEFT JOIN users u ON u.id = t.assigned_by WHERE t.user_id = ? ORDER BY " + order,
        (user_id,)).fetchall()
    tasks = []
    for task_id, priority, due, completed, created, finished, teacher_id, payload, teacher in rows:
        task = {"id": task_id, **_unseal(user_id, f"task:{task_id}", payload),
                "priority": priority, "deadline": due or "—", "completed": bool(completed)}
        for key, value in (("created_at", created), ("completed_at", finished),
                           ("assigned_by", teacher_id)):
            if value is not None:
                task[key] = value
        if teacher_id is not None:
            task["assigned_by_name"] = _open_name(teacher_id, teacher) or "Оқытушы"
        tasks.append(task)
    return tasks


def _write_tasks(db, user_id, tasks):
    """Студенттің бүкіл тапсырма тізімін кестеге жазады (бір транзакция ішінде)."""
    used, rows = set(), []
    next_free = max((int(task.get("id") or 0) for task in tasks), default=0) + 1
    for task in tasks:
        task = dict(task)
        if not task.get("id") or int(task["id"]) in used:
            task["id"] = next_free
            next_free += 1
        used.add(int(task["id"]))
        rows.append(_task_values(user_id, task))
    db.execute("DELETE FROM tasks WHERE user_id = ?", (user_id,))
    db.executemany(_TASK_INSERT, rows)


def load_tasks_by_priority():
    """Жоғары басымдықтағы тапсырмалар тізімнің басында (SQL ORDER BY арқылы)."""
    with _connect() as db:
        return _read_tasks(db, _require_user(), order_by_priority=True)


def tasks_due_on(day=None):
    """datetime модулі арқылы: көрсетілген күні (әдепкі — бүгін) аяқталатын орындалмаған тапсырмалар."""
    day = day or datetime.now().date()
    with _connect() as db:
        ids = {row[0] for row in db.execute(
            "SELECT id FROM tasks WHERE user_id = ? AND completed = 0 AND deadline = ?",
            (_require_user(), day.isoformat()))}
        return [task for task in _read_tasks(db, _require_user(), order_by_priority=True)
                if task["id"] in ids]


def overdue_tasks(day=None):
    """Мерзімі өтіп кеткен (кешіктірілген) орындалмаған тапсырмалар."""
    day = day or datetime.now().date()
    with _connect() as db:
        ids = {row[0] for row in db.execute(
            "SELECT id FROM tasks WHERE user_id = ? AND completed = 0 AND deadline < ?",
            (_require_user(), day.isoformat()))}
        return [task for task in _read_tasks(db, _require_user(), order_by_priority=True)
                if task["id"] in ids]


def migrate_task_documents():
    """Бұрынғы JSON-тапсырмаларды «tasks» кестесіне бір рет көшіреді (алдында резерв көшірме)."""
    with _connect() as db:
        rows = db.execute("SELECT user_id, payload FROM user_documents WHERE kind = 'tasks'"
                          ).fetchall()
    if not rows:
        return 0
    backups = DATA_DIR / "backups"
    backups.mkdir(parents=True, exist_ok=True)
    shutil.copy2(DB_PATH, backups / f"smartstudent-before-tasks-table-{time.strftime('%Y%m%d-%H%M%S')}.db")
    moved = 0
    with _connect() as db:
        for user_id, payload in rows:
            tasks = _unseal(user_id, "tasks", payload) or []
            _write_tasks(db, user_id, tasks)
            moved += len(tasks)
        db.execute("DELETE FROM user_documents WHERE kind = 'tasks'")
    return moved


def _backfill_fullnames():
    """users.fullname бос не шифрланбаған болса, студент құжатындағы аты-жөнмен (шифрлап) толтырады."""
    with _connect() as db:
        rows = db.execute(
            "SELECT u.id, u.fullname, d.payload FROM users u JOIN user_documents d "
            "ON d.user_id = u.id AND d.kind = 'student' WHERE u.fullname NOT LIKE ?",
            (vault.PREFIX + "%",)).fetchall()
        for user_id, current, payload in rows:
            name = current or (_unseal(user_id, "student", payload) or {}).get("name", "")
            if name:
                db.execute("UPDATE users SET fullname = ? WHERE id = ?",
                           (_seal_name(user_id, name), user_id))


# --------------------------- РӨЛДЕР ЖӘНЕ ОҚЫТУШЫ (11-апта) ---------------------------

def current_role(user_id=None):
    user_id = _require_user() if user_id is None else user_id
    with _connect() as db:
        row = db.execute("SELECT role FROM users WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise ValueError("Аккаунт табылмады.")
    return row[0]


def current_fullname():
    with _connect() as db:
        row = db.execute("SELECT fullname FROM users WHERE id = ?", (_require_user(),)).fetchone()
    return (_open_name(_require_user(), row[0]) if row else "") or "Қолданушы"


def _require_teacher():
    user_id = _require_user()
    if current_role(user_id) != "teacher":
        raise PermissionError("Бұл әрекет тек оқытушыға рұқсат етілген.")
    return user_id


def _student_row(db, student_id):
    row = db.execute("SELECT id, fullname, email, is_demo, last_login_at, role FROM users "
                     "WHERE id = ?", (int(student_id),)).fetchone()
    if row is None or row[5] != "student":
        raise ValueError("Студент табылмады.")
    return row


def search_students(query="", include_demo=True, on=None):
    """Оқытушы студентті аты (немесе поштасы) бойынша іздейді; әрқайсысының тапсырма статистикасы."""
    _require_teacher()
    current = (on or datetime.now().date()).isoformat()
    needle = str(query or "").strip().casefold()
    result = []
    with _connect() as db:
        for user_id, name, email, is_demo, last_login in db.execute(
                "SELECT id, fullname, email, is_demo, last_login_at FROM users "
                "WHERE role = 'student' ORDER BY id").fetchall():
            if is_demo and not include_demo:
                continue
            name = _open_name(user_id, name)
            if needle and needle not in (name or "").casefold() and needle not in email.casefold():
                continue
            total, done, late, today = db.execute(
                "SELECT COUNT(*), COALESCE(SUM(completed), 0), "
                "COALESCE(SUM(completed = 0 AND deadline < ?), 0), "
                "COALESCE(SUM(completed = 0 AND deadline = ?), 0) FROM tasks WHERE user_id = ?",
                (current, current, user_id)).fetchone()
            row = db.execute("SELECT payload FROM user_documents WHERE user_id = ? AND kind = 'student'",
                             (user_id,)).fetchone()
            group = (_unseal(user_id, "student", row[0]) or {}).get("group", "") if row else ""
            result.append({"user_id": user_id, "name": name or "Студент", "email": email,
                           "group": group, "is_demo": bool(is_demo), "last_login_at": last_login,
                           "total": total, "done": done, "overdue": late, "today": today})
    return sorted(result, key=lambda item: (item["name"].casefold(), item["user_id"]))


def student_tasks(student_id):
    """Оқытушы таңдаған студенттің барлық тапсырмасы (басымдық бойынша)."""
    _require_teacher()
    with _connect() as db:
        _student_row(db, student_id)
        return _read_tasks(db, int(student_id), order_by_priority=True)


def _validated_task_fields(title, subject, deadline, priority, note):
    title = str(title or "").strip()
    if not title:
        raise ValueError("Тапсырма атауын енгізіңіз — бос тапсырма қосуға болмайды.")
    if len(title) > 200:
        raise ValueError("Тапсырма атауы 200 таңбадан аспасын.")
    if str(priority or "").strip() not in PRIORITIES:
        raise ValueError("Басымдықты таңдаңыз: Жоғары, Орташа немесе Төмен.")
    note = str(note or "").strip()
    if len(note) > 500:
        raise ValueError("Ескертпе 500 таңбадан аспасын.")
    deadline = str(deadline or "").strip()
    due = parse_ddmmyyyy(deadline).isoformat() if deadline else "—"
    fields = {"title": title, "subject": str(subject or "").strip() or "Жалпы",
              "deadline": due, "priority": str(priority).strip()}
    if note:
        fields["note"] = note
    return fields


def assign_task(student_id, title, subject, deadline, priority, note=""):
    """Оқытушы жаңа тапсырма жасап, оны студентке тағайындайды."""
    teacher = _require_teacher()
    fields = _validated_task_fields(title, subject, deadline, priority, note)
    student_id = int(student_id)
    with _connect() as db:
        _student_row(db, student_id)
        task = {"id": next_task_id(_read_tasks(db, student_id)), **fields, "completed": False,
                "created_at": date.today().isoformat(), "assigned_by": teacher}
        db.execute(_TASK_INSERT, _task_values(student_id, task))
    export_student_json()
    return task


def _assigned_task(db, student_id, task_id):
    task = next((t for t in _read_tasks(db, student_id) if t["id"] == int(task_id)), None)
    if task is None:
        raise ValueError("Тапсырма табылмады.")
    if task.get("assigned_by") is None:
        raise PermissionError("Студенттің өз тапсырмасын оқытушы өзгерте алмайды.")
    return task


def update_assigned_task(student_id, task_id, title, subject, deadline, priority, note="",
                         new_student_id=None):
    """Оқытушы тағайындаған тапсырманы өзгертеді; new_student_id берілсе — басқа студентке ауыстырады."""
    _require_teacher()
    fields = _validated_task_fields(title, subject, deadline, priority, note)
    student_id = int(student_id)
    target = student_id if new_student_id in (None, "") else int(new_student_id)
    with _connect() as db:
        _student_row(db, student_id)
        task = _assigned_task(db, student_id, task_id)
        task.pop("note", None)
        task.pop("assigned_by_name", None)
        task.update(fields)
        db.execute("DELETE FROM tasks WHERE user_id = ? AND id = ?", (student_id, int(task_id)))
        if target != student_id:
            _student_row(db, target)
            task = {**task, "id": next_task_id(_read_tasks(db, target)), "completed": False}
            task.pop("completed_at", None)
        db.execute(_TASK_INSERT, _task_values(target, task))
    export_student_json()
    return {**task, "user_id": target}


def delete_assigned_task(student_id, task_id):
    _require_teacher()
    with _connect() as db:
        _student_row(db, student_id)
        _assigned_task(db, int(student_id), task_id)
        db.execute("DELETE FROM tasks WHERE user_id = ? AND id = ?", (int(student_id), int(task_id)))
    export_student_json()


def teacher_overview(on=None):
    """Оқытушы панелінің көрсеткіштері."""
    teacher = _require_teacher()
    current = (on or datetime.now().date()).isoformat()
    with _connect() as db:
        students = db.execute("SELECT COUNT(*) FROM users WHERE role = 'student'").fetchone()[0]
        total, done, late = db.execute(
            "SELECT COUNT(*), COALESCE(SUM(completed), 0), "
            "COALESCE(SUM(completed = 0 AND deadline < ?), 0) FROM tasks WHERE assigned_by = ?",
            (current, teacher)).fetchone()
    return {"students": students, "assigned": total, "completed": done, "overdue": late,
            "active": total - done - late}

"""Сынып ортасы: оқытушы материалдары, оқытушымен байланыс, сынып бұрышы және пәндік олимпиада.

Барлық мәтін (тақырып, сипаттама, хат пен жауап, байланыс деректері, олимпиада сұрақтары мен жауаптары)
және жүктелген файлдар (PDF, блок-схема суреттері) дерекқорға AES-256-GCM арқылы шифрланып жазылады.
Шифрлау контексіне жазбаның иесі мен id-і кіреді: жазбаны басқа жолға көшірсе, ол ашылмайды.
"""

import mimetypes
import random
import re
import sqlite3
import time
from contextlib import closing
from datetime import date, datetime, timedelta
from pathlib import Path

from utils import data_manager as dm
from utils import olympiad_bank as bank
from utils import vault
from utils.task_board import parse_ddmmyyyy

GROUPS = ("А", "Б")
DUTIES = ("Староста", "Староста орынбасары", "Спорт секторы", "Тазалық секторы", "Оқу секторы",
          "Мәдени сектор", "Оқушы")
UNIQUE_DUTIES = ("Староста", "Староста орынбасары")      # әр топта біреуден
EDITOR_DUTIES = ("Староста", "Староста орынбасары")      # сынып бұрышын өзгерте алады (оқытушымен бірге)
DUTY_ICONS = {"Староста": "👑", "Староста орынбасары": "🎖", "Спорт секторы": "⚽", "Тазалық секторы": "🧹",
              "Оқу секторы": "📚", "Мәдени сектор": "🎭", "Оқушы": "🎓"}

MATERIAL_KINDS = ("📄 Тапсырма (PDF)", "🔷 Блок-схема тапсырма", "🖼 Фото / сурет", "📘 Дәріс материалы")
AUDIENCES = {"all": "Барлық сынып", "А": "А тобы", "Б": "Б тобы"}
ALLOWED_FILES = {".pdf", ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp", ".docx", ".pptx", ".xlsx",
                 ".txt", ".py"}
IMAGE_FILES = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp"}
MAX_FILE_BYTES = 15 * 1024 * 1024
MAX_FILES = 6

REQUEST_CATEGORIES = ("📝 Өтініш", "🙋 Жеке мәселе", "❓ Сұрақ", "💡 Ұсыныс")
COMPLAINT_REASONS = ("Сабақ түсініксіз болды", "Тақырып тым жылдам өтілді", "Материал/мысал жеткіліксіз",
                     "Баға әділ емес деп ойлаймын", "Басқа себеп")
STATUSES = {"new": "🆕 Жаңа", "progress": "⏳ Қаралуда", "resolved": "✅ Шешілді"}

OLYMPIAD_STATES = {"upcoming": "⏳ Жақында", "active": "🔥 Жүріп жатыр", "finished": "🏁 Аяқталды"}
MEDALS = {1: "🥇", 2: "🥈", 3: "🥉"}

SEED_KEY = "class_seed_v1"
# Ойдан шығарылған 10 студенттің ортақ тест құпиясөзі (тек осы жергілікті жобаға арналған)
SEED_PASSWORD = "SmartClass2026"
SEED_STUDENTS = (
    ("Аружан Сейітқали", "aruzhan.seitkali", "А", "Староста", "14.03.2008", "Шахмат, дебат клубы"),
    ("Нұрасыл Жақсылықов", "nurasyl.zhaksylykov", "А", "Спорт секторы", "02.07.2008", "Футбол, жеңіл атлетика"),
    ("Дана Төлеген", "dana.tolegen", "А", "Тазалық секторы", "21.11.2008", "Экология, гүл өсіру"),
    ("Ерасыл Мұратұлы", "erasyl.muratuly", "А", "Оқу секторы", "09.01.2009", "Робототехника, Arduino"),
    ("Айым Қайратқызы", "aiym.kairatkyzy", "А", "Мәдени сектор", "30.05.2008", "Домбыра, ән айту"),
    ("Әлихан Бекжанов", "alikhan.bekzhanov", "Б", "Староста", "17.09.2008", "Программалау олимпиадалары"),
    ("Мадина Серікқызы", "madina.serikkyzy", "Б", "Спорт секторы", "05.04.2008", "Волейбол, жүзу"),
    ("Темірлан Асқаров", "temirlan.askarov", "Б", "Тазалық секторы", "12.12.2008", "Велоспорт, туризм"),
    ("Жансая Нұрланқызы", "zhansaya.nurlankyzy", "Б", "Оқу секторы", "26.02.2009", "Сурет салу, UI дизайн"),
    ("Бексұлтан Оразбаев", "beksultan.orazbaev", "Б", "Мәдени сектор", "08.08.2008", "Театр, бейнемонтаж"),
)

SCHEMA = """
CREATE TABLE IF NOT EXISTS class_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS class_members (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    grp TEXT NOT NULL DEFAULT 'А' CHECK (grp IN ('А', 'Б')),
    duty TEXT NOT NULL DEFAULT 'Оқушы',
    updated_at TEXT NOT NULL,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS class_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    audience TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'А', 'Б')),
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS material_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL REFERENCES class_materials(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    content BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS material_views (
    material_id INTEGER NOT NULL REFERENCES class_materials(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seen_at TEXT NOT NULL,
    PRIMARY KEY (material_id, student_id)
);
CREATE TABLE IF NOT EXISTS teacher_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('request', 'complaint')),
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'progress', 'resolved')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS olympiads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    starts_on TEXT NOT NULL,
    ends_on TEXT NOT NULL,
    duration_min INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS olympiad_results (
    olympiad_id INTEGER NOT NULL REFERENCES olympiads(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    seconds INTEGER NOT NULL,
    submitted_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    PRIMARY KEY (olympiad_id, student_id)
);
"""

_READY = set()


# ------------------------------------------------------------------ жалпы көмекшілер
def _prepare():
    path = str(dm.DB_PATH)
    if path in _READY and dm.DB_PATH.exists():
        return
    dm.init_database()
    with closing(dm._connect()) as db:
        db.executescript(SCHEMA)
    _READY.add(path)


def _db():
    _prepare()
    return closing(dm._connect())


def _now():
    return datetime.now().isoformat(timespec="seconds")


def _actor():
    user_id = dm._require_user()
    return user_id, dm.current_role(user_id)


def _require_student():
    user_id, role = _actor()
    if role != "student":
        raise PermissionError("Бұл әрекет тек студентке арналған.")
    return user_id


def _text(value, label, minimum=0, maximum=200):
    value = str(value or "").strip()
    if len(value) < minimum:
        raise ValueError(f"«{label}» өрісін толтырыңыз" + (f" (кемінде {minimum} таңба)." if minimum > 1 else "."))
    if len(value) > maximum:
        raise ValueError(f"«{label}» {maximum} таңбадан аспасын.")
    return value


def _name(db, user_id):
    row = db.execute("SELECT fullname FROM users WHERE id = ?", (user_id,)).fetchone()
    return (dm._open_name(user_id, row[0]) if row else "") or "—"


def _member_group(db, user_id):
    row = db.execute("SELECT grp FROM class_members WHERE user_id = ?", (user_id,)).fetchone()
    return row[0] if row else None


def _backup(label):
    if not dm.DB_PATH.exists():
        return None
    folder = dm.DATA_DIR / "backups"
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / f"smartstudent-{label}-{time.strftime('%Y%m%d-%H%M%S')}.db"
    with closing(dm._connect()) as source, closing(sqlite3.connect(target)) as copy:
        source.backup(copy)
    return target


def list_teachers():
    with _db() as db:
        rows = db.execute("SELECT id, fullname FROM users WHERE role = 'teacher' ORDER BY id").fetchall()
    return [{"user_id": uid, "name": dm._open_name(uid, name) or "Оқытушы"} for uid, name in rows]


# ------------------------------------------------------------------ СЫНЫП БҰРЫШЫ
def _sync_members(db):
    """Әр студент аккаунтына сынып бұрышында орын береді (топтар тепе-тең толады)."""
    counts = dict(db.execute("SELECT grp, COUNT(*) FROM class_members GROUP BY grp").fetchall())
    missing = db.execute("SELECT id FROM users WHERE role = 'student' AND id NOT IN "
                         "(SELECT user_id FROM class_members) ORDER BY id").fetchall()
    for (user_id,) in missing:
        group = min(GROUPS, key=lambda g: (counts.get(g, 0), g))
        counts[group] = counts.get(group, 0) + 1
        db.execute("INSERT INTO class_members (user_id, grp, duty, updated_at, payload) VALUES (?, ?, ?, ?, ?)",
                   (user_id, group, "Оқушы", _now(), dm._seal(user_id, "class-member", {})))


def ensure_classroom(seed=True):
    """Кестелерді құрады, бір рет 10 үлгі студентті тіркейді және барлық студентті топқа бөледі."""
    _prepare()
    added = seed_class() if seed else 0
    with _db() as db, db:
        _sync_members(db)
    return added


def seed_class():
    with _db() as db:
        if db.execute("SELECT 1 FROM class_meta WHERE key = ?", (SEED_KEY,)).fetchone():
            return 0
    _backup("before-class-seed")
    people = []
    for name, login, group, duty, birthday, hobby in SEED_STUDENTS:
        email = f"{login}@smartstudent.local"
        with _db() as db:
            row = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        user_id = row[0] if row else dm.register_user(name, email, SEED_PASSWORD)
        people.append((user_id, group, duty, {"birthday": birthday, "hobby": hobby, "seeded": True,
                                              "phone": f"+7 700 000 00 {len(people) + 10}"}))
    with _db() as db, db:
        for user_id, group, duty, details in people:
            db.execute("""INSERT INTO class_members (user_id, grp, duty, updated_at, payload)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET grp = excluded.grp,
                duty = excluded.duty, updated_at = excluded.updated_at, payload = excluded.payload""",
                       (user_id, group, duty, _now(), dm._seal(user_id, "class-member", details)))
        _seed_olympiads(db, [person[0] for person in people])
        db.execute("INSERT INTO class_meta (key, value) VALUES (?, ?)", (SEED_KEY, _now()))
    return len(people)


def _duty_rank(duty):
    return DUTIES.index(duty) if duty in DUTIES else len(DUTIES)


def can_edit_class(db, user_id):
    """Сынып бұрышын оқытушы және староста (орынбасары) өзгерте алады."""
    if dm.current_role(user_id) == "teacher":
        return True
    row = db.execute("SELECT duty FROM class_members WHERE user_id = ?", (user_id,)).fetchone()
    return bool(row and row[0] in EDITOR_DUTIES)


def class_roster():
    """Сынып тізімі. Телефон мен пошта тек оқытушыға және старостаға көрінеді."""
    me, role = _actor()
    with _db() as db, db:
        _sync_members(db)
        editor = can_edit_class(db, me)
        rows = db.execute("""SELECT m.user_id, m.grp, m.duty, m.payload, u.fullname, u.email, u.is_demo
            FROM class_members m JOIN users u ON u.id = m.user_id WHERE u.role = 'student'""").fetchall()
    members = []
    for user_id, group, duty, payload, fullname, email, is_demo in rows:
        details = dm._unseal(user_id, "class-member", payload) or {}
        members.append({
            "user_id": user_id, "name": dm._open_name(user_id, fullname) or "Студент", "group": group,
            "duty": duty, "icon": DUTY_ICONS.get(duty, "🎓"), "is_demo": bool(is_demo), "is_me": user_id == me,
            "email": email if editor else "", "phone": details.get("phone", "") if editor else "",
            "birthday": details.get("birthday", ""), "hobby": details.get("hobby", ""),
            "note": details.get("note", "") if editor else "",
        })
    members.sort(key=lambda m: (m["group"], _duty_rank(m["duty"]), m["name"].casefold()))
    groups = {g: [m for m in members if m["group"] == g] for g in GROUPS}
    return {"members": members, "groups": groups, "can_edit": editor, "role": role, "me": me}


def update_member(user_id, name, group, duty, phone="", birthday="", hobby="", note=""):
    """Сынып мүшесін өзгерту (оқытушы немесе староста). Староста орны әр топта біреу ғана."""
    actor = dm._require_user()
    user_id = int(user_id)
    name = _text(name, "Аты-жөні", 3, 120)
    if group not in GROUPS:
        raise ValueError("Топты таңдаңыз: А немесе Б.")
    if duty not in DUTIES:
        raise ValueError("Сыныптағы міндетті тізімнен таңдаңыз.")
    phone = str(phone or "").strip()
    if phone and not re.fullmatch(r"\+?[\d\s()\-]{6,20}", phone):
        raise ValueError("Телефон нөмірі дұрыс емес (мысалы: +7 700 123 45 67).")
    birthday = str(birthday or "").strip()
    if birthday:
        day = parse_ddmmyyyy(birthday)
        if day >= date.today():
            raise ValueError("Туған күн бүгінгі күннен бұрын болуы керек.")
    hobby = _text(hobby, "Қызығушылығы", 0, 160)
    note = _text(note, "Ескертпе", 0, 300)
    demoted = []
    with _db() as db, db:
        if not can_edit_class(db, actor):
            raise PermissionError("Сынып бұрышын тек оқытушы немесе староста өзгерте алады.")
        row = db.execute("SELECT m.payload FROM class_members m JOIN users u ON u.id = m.user_id "
                         "WHERE m.user_id = ? AND u.role = 'student'", (user_id,)).fetchone()
        if row is None:
            raise ValueError("Сынып мүшесі табылмады.")
        if duty in UNIQUE_DUTIES:
            for other, in db.execute("SELECT user_id FROM class_members WHERE grp = ? AND duty = ? AND user_id != ?",
                                     (group, duty, user_id)).fetchall():
                db.execute("UPDATE class_members SET duty = 'Оқушы', updated_at = ? WHERE user_id = ?",
                           (_now(), other))
                demoted.append(_name(db, other))
        details = dm._unseal(user_id, "class-member", row[0]) or {}
        details.update({"phone": phone, "birthday": birthday, "hobby": hobby, "note": note})
        db.execute("UPDATE class_members SET grp = ?, duty = ?, updated_at = ?, payload = ? WHERE user_id = ?",
                   (group, duty, _now(), dm._seal(user_id, "class-member", details), user_id))
        doc = db.execute("SELECT payload FROM user_documents WHERE user_id = ? AND kind = 'student'",
                         (user_id,)).fetchone()
        student = (dm._unseal(user_id, "student", doc[0]) if doc else None) or {}
        if student.get("name") != name:
            student["name"] = name
            db.execute("""INSERT INTO user_documents (user_id, kind, payload) VALUES (?, 'student', ?)
                ON CONFLICT(user_id, kind) DO UPDATE SET payload = excluded.payload""",
                       (user_id, dm._seal(user_id, "student", student)))
        db.execute("UPDATE users SET fullname = ? WHERE id = ?", (dm._seal_name(user_id, name), user_id))
    dm.export_student_json()
    return {"demoted": demoted}


# ------------------------------------------------------------------ ОҚЫТУШЫ МАТЕРИАЛДАРЫ
def _check_files(paths):
    paths = [Path(p) for p in paths or ()]
    if len(paths) > MAX_FILES:
        raise ValueError(f"Бір материалға ең көбі {MAX_FILES} файл тіркеуге болады.")
    files = []
    for path in paths:
        if not path.is_file():
            raise ValueError(f"Файл табылмады: {path.name}")
        if path.suffix.lower() not in ALLOWED_FILES:
            raise ValueError(f"{path.name}: бұл файл түріне рұқсат жоқ (PDF, сурет, DOCX, PPTX, XLSX, TXT, PY).")
        size = path.stat().st_size
        if size > MAX_FILE_BYTES:
            raise ValueError(f"{path.name}: файл 15 МБ-тан аспасын.")
        if size == 0:
            raise ValueError(f"{path.name}: файл бос.")
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        files.append((path.name, mime, path.read_bytes()))
    return files


def publish_material(title, subject, kind, description="", deadline="", audience="all", files=()):
    teacher = dm._require_teacher()
    title = _text(title, "Тақырыбы", 3, 150)
    subject = _text(subject, "Пән", 2, 120)
    if kind not in MATERIAL_KINDS:
        raise ValueError("Материал түрін таңдаңыз.")
    description = _text(description, "Сипаттамасы", 0, 3000)
    if audience not in AUDIENCES:
        raise ValueError("Кімге арналғанын таңдаңыз.")
    deadline = str(deadline or "").strip()
    due = parse_ddmmyyyy(deadline).isoformat() if deadline else None
    attached = _check_files(files)
    if not attached and not description:
        raise ValueError("Файл тіркеңіз (PDF, блок-схема суреті) немесе тапсырма сипаттамасын жазыңыз.")
    key = dm._vault_key()
    with _db() as db, db:
        material_id = db.execute("INSERT INTO class_materials (teacher_id, audience, created_at, payload) "
                                 "VALUES (?, ?, ?, '')", (teacher, audience, _now())).lastrowid
        db.execute("UPDATE class_materials SET payload = ? WHERE id = ?", (dm._seal(teacher, f"material:{material_id}", {
            "title": title, "subject": subject, "kind": kind, "description": description, "deadline": due}),
            material_id))
        for name, mime, data in attached:
            file_id = db.execute("INSERT INTO material_files (material_id, name, mime, size, content) "
                                 "VALUES (?, '', ?, ?, x'')", (material_id, mime, len(data))).lastrowid
            db.execute("UPDATE material_files SET name = ?, content = ? WHERE id = ?",
                       (dm._seal(teacher, f"material-file:{file_id}:name", name),
                        vault.encrypt_bytes(key, data, f"{teacher}:material-file:{file_id}"), file_id))
    return material_id


def _visible(role, group, audience):
    return role == "teacher" or audience == "all" or audience == group


def list_materials():
    me, role = _actor()
    with _db() as db, db:
        _sync_members(db)
        group = _member_group(db, me)
        seen = {mid for (mid,) in db.execute("SELECT material_id FROM material_views WHERE student_id = ?", (me,))}
        class_size = dict(db.execute("SELECT grp, COUNT(*) FROM class_members m JOIN users u ON u.id = m.user_id "
                                     "WHERE u.role = 'student' GROUP BY grp").fetchall())
        result = []
        for mid, teacher, audience, created, payload in db.execute(
                "SELECT id, teacher_id, audience, created_at, payload FROM class_materials "
                "ORDER BY created_at DESC, id DESC").fetchall():
            if not _visible(role, group, audience):
                continue
            item = dm._unseal(teacher, f"material:{mid}", payload)
            files = [{"id": fid, "name": dm._unseal(teacher, f"material-file:{fid}:name", name), "mime": mime,
                      "size": size} for fid, name, mime, size in db.execute(
                "SELECT id, name, mime, size FROM material_files WHERE material_id = ? ORDER BY id", (mid,))]
            for file in files:
                file["is_image"] = Path(file["name"]).suffix.lower() in IMAGE_FILES
            views = db.execute("SELECT COUNT(*) FROM material_views WHERE material_id = ?", (mid,)).fetchone()[0]
            result.append({**item, "id": mid, "teacher_id": teacher, "teacher_name": _name(db, teacher),
                           "audience": audience, "audience_label": AUDIENCES[audience], "created_at": created,
                           "files": files, "seen": mid in seen, "views": views, "mine": teacher == me,
                           "audience_total": sum(class_size.values()) if audience == "all"
                           else class_size.get(audience, 0)})
    return result


def unseen_materials():
    if dm.current_role() != "student":
        return []
    return [m for m in list_materials() if not m["seen"]]


def mark_materials_seen(material_ids):
    me = _require_student()
    with _db() as db, db:
        db.executemany("INSERT OR IGNORE INTO material_views (material_id, student_id, seen_at) VALUES (?, ?, ?)",
                       [(int(mid), me, _now()) for mid in material_ids])


def material_file(file_id):
    """(файл аты, байттары): шифр ашылады, тек материалды көруге рұқсаты барға."""
    me, role = _actor()
    with _db() as db:
        row = db.execute("SELECT f.name, f.content, m.teacher_id, m.audience FROM material_files f "
                         "JOIN class_materials m ON m.id = f.material_id WHERE f.id = ?", (int(file_id),)).fetchone()
        group = _member_group(db, me)
    if row is None:
        raise ValueError("Файл табылмады.")
    name, content, teacher, audience = row
    if not _visible(role, group, audience):
        raise PermissionError("Бұл материал сіздің тобыңызға арналмаған.")
    return (dm._unseal(teacher, f"material-file:{file_id}:name", name),
            vault.decrypt_bytes(dm._vault_key(), content, f"{teacher}:material-file:{file_id}"))


def delete_material(material_id):
    teacher = dm._require_teacher()
    with _db() as db, db:
        row = db.execute("SELECT teacher_id FROM class_materials WHERE id = ?", (int(material_id),)).fetchone()
        if row is None:
            raise ValueError("Материал табылмады.")
        if row[0] != teacher:
            raise PermissionError("Тек өзіңіз жүктеген материалды өшіре аласыз.")
        db.execute("DELETE FROM class_materials WHERE id = ?", (int(material_id),))


# ------------------------------------------------------------------ ОҚЫТУШЫМЕН БАЙЛАНЫС
def send_message(teacher_id, kind, category, text, subject="", title="", anonymous=False):
    """Студент оқытушыға өтініш/мәселе (request) немесе сабақ туралы арыз-шағым (complaint) жібереді."""
    student = _require_student()
    if kind not in ("request", "complaint"):
        raise ValueError("Хат түрі дұрыс емес.")
    choices = REQUEST_CATEGORIES if kind == "request" else COMPLAINT_REASONS
    if category not in choices:
        raise ValueError("Санатты тізімнен таңдаңыз.")
    subject = _text(subject, "Пән", 2 if kind == "complaint" else 0, 120)
    title = _text(title, "Тақырыбы", 3 if kind == "request" else 0, 120) or category
    text = _text(text, "Хат мәтіні", 10, 2000)
    with _db() as db, db:
        row = db.execute("SELECT role FROM users WHERE id = ?", (int(teacher_id),)).fetchone()
        if not row or row[0] != "teacher":
            raise ValueError("Оқытушыны тізімнен таңдаңыз.")
        stamp = _now()
        message_id = db.execute("INSERT INTO teacher_messages (student_id, teacher_id, kind, status, created_at, "
                                "updated_at, payload) VALUES (?, ?, ?, 'new', ?, ?, '')",
                                (student, int(teacher_id), kind, stamp, stamp)).lastrowid
        db.execute("UPDATE teacher_messages SET payload = ? WHERE id = ?", (dm._seal(student, f"message:{message_id}", {
            "category": category, "subject": subject, "title": title, "text": text,
            "anonymous": bool(anonymous) and kind == "complaint", "reply": "", "replied_at": None}), message_id))
    return message_id


def _message_rows(db, where, args):
    rows = db.execute("SELECT id, student_id, teacher_id, kind, status, created_at, updated_at, payload "
                      f"FROM teacher_messages WHERE {where} ORDER BY created_at DESC, id DESC", args).fetchall()
    result = []
    for mid, student, teacher, kind, status, created, updated, payload in rows:
        body = dm._unseal(student, f"message:{mid}", payload)
        result.append({**body, "id": mid, "student_id": student, "teacher_id": teacher, "kind": kind,
                       "status": status, "status_label": STATUSES[status], "created_at": created,
                       "updated_at": updated, "teacher_name": _name(db, teacher)})
    return result


def my_messages():
    student = _require_student()
    with _db() as db:
        return _message_rows(db, "student_id = ?", (student,))


def teacher_inbox():
    """Оқытушыға келген хаттар. Анонимді арызда студенттің аты мен тобы көрсетілмейді."""
    teacher = dm._require_teacher()
    with _db() as db:
        items = _message_rows(db, "teacher_id = ?", (teacher,))
        for item in items:
            if item["anonymous"]:
                item["student_name"], item["group"] = "Аноним студент", ""
            else:
                item["student_name"], item["group"] = _name(db, item["student_id"]), _member_group(
                    db, item["student_id"]) or ""
            item.pop("student_id")
    return items


def answer_message(message_id, reply, status):
    teacher = dm._require_teacher()
    if status not in STATUSES:
        raise ValueError("Күйін таңдаңыз.")
    reply = _text(reply, "Жауап", 0, 2000)
    with _db() as db, db:
        row = db.execute("SELECT student_id, teacher_id, payload FROM teacher_messages WHERE id = ?",
                         (int(message_id),)).fetchone()
        if row is None:
            raise ValueError("Хат табылмады.")
        student, owner, payload = row
        if owner != teacher:
            raise PermissionError("Бұл хат басқа оқытушыға жіберілген.")
        body = dm._unseal(student, f"message:{message_id}", payload)
        if reply != body.get("reply"):
            body.update({"reply": reply, "replied_at": _now() if reply else None})
        db.execute("UPDATE teacher_messages SET status = ?, updated_at = ?, payload = ? WHERE id = ?",
                   (status, _now(), dm._seal(student, f"message:{message_id}", body), int(message_id)))


def inbox_counts():
    if dm.current_role() != "teacher":
        return {"new": 0, "request": 0, "complaint": 0}
    teacher = dm._require_user()
    with _db() as db:
        new, requests, complaints = db.execute(
            "SELECT COALESCE(SUM(status = 'new'), 0), COALESCE(SUM(kind = 'request'), 0), "
            "COALESCE(SUM(kind = 'complaint'), 0) FROM teacher_messages WHERE teacher_id = ?", (teacher,)).fetchone()
    return {"new": new, "request": requests, "complaint": complaints}


# ------------------------------------------------------------------ ПӘНДІК ОЛИМПИАДА
def olympiad_state(starts_on, ends_on, today=None):
    today = (today or date.today()).isoformat()
    if today < starts_on:
        return "upcoming"
    return "active" if today <= ends_on else "finished"


def _build_questions(subject, count, rng):
    pool = bank.questions_for(subject)
    count = min(count, len(pool))
    questions = []
    for text, options, answer in rng.sample(pool, count):
        order = list(range(len(options)))
        rng.shuffle(order)
        questions.append({"q": text, "options": [options[i] for i in order], "answer": order.index(answer)})
    return questions


def _insert_olympiad(db, created_by, title, subject, starts, ends, duration, questions):
    olympiad_id = db.execute("INSERT INTO olympiads (created_by, starts_on, ends_on, duration_min, created_at, payload) "
                             "VALUES (?, ?, ?, ?, ?, '')", (created_by, starts.isoformat(), ends.isoformat(),
                                                             int(duration), _now())).lastrowid
    db.execute("UPDATE olympiads SET payload = ? WHERE id = ?", (dm._seal("class", f"olympiad:{olympiad_id}", {
        "title": title, "subject": subject, "questions": questions}), olympiad_id))
    return olympiad_id


def _olympiad(db, olympiad_id):
    row = db.execute("SELECT id, created_by, starts_on, ends_on, duration_min, payload FROM olympiads WHERE id = ?",
                     (int(olympiad_id),)).fetchone()
    if row is None:
        raise ValueError("Олимпиада табылмады.")
    oid, created_by, starts, ends, duration, payload = row
    body = dm._unseal("class", f"olympiad:{oid}", payload)
    return {**body, "id": oid, "created_by": created_by, "starts_on": starts, "ends_on": ends,
            "duration": duration, "state": olympiad_state(starts, ends)}


def create_olympiad(title, subject, starts_on, ends_on, duration_min, question_count, seed=None):
    teacher = dm._require_teacher()
    title = _text(title, "Олимпиада атауы", 3, 120)
    subject = _text(subject, "Пән", 2, 120)
    starts, ends = parse_ddmmyyyy(str(starts_on).strip()), parse_ddmmyyyy(str(ends_on).strip())
    if ends < starts:
        raise ValueError("Аяқталу күні басталу күнінен кейін болсын.")
    if ends < date.today():
        raise ValueError("Аяқталу күні өтіп кеткен.")
    try:
        duration, count = int(duration_min), int(question_count)
    except (TypeError, ValueError) as error:
        raise ValueError("Уақыт пен сұрақ санын сан түрінде енгізіңіз.") from error
    if not 5 <= duration <= 120:
        raise ValueError("Олимпиада уақыты 5–120 минут болсын.")
    if not 5 <= count <= 16:
        raise ValueError("Сұрақ саны 5–16 аралығында болсын.")
    questions = _build_questions(subject, count, random.Random(seed))
    with _db() as db, db:
        return _insert_olympiad(db, teacher, title, subject, starts, ends, duration, questions)


def add_olympiad_question(olympiad_id, question, options, answer_index):
    dm._require_teacher()
    question = _text(question, "Сұрақ", 5, 300)
    options = [_text(option, f"{index + 1}-нұсқа", 1, 120) for index, option in enumerate(options)]
    if len(options) != 4 or len({o.casefold() for o in options}) != 4:
        raise ValueError("Төрт түрлі жауап нұсқасын жазыңыз.")
    if int(answer_index) not in range(4):
        raise ValueError("Дұрыс жауапты белгілеңіз.")
    with _db() as db, db:
        olympiad = _olympiad(db, olympiad_id)
        if db.execute("SELECT 1 FROM olympiad_results WHERE olympiad_id = ?", (olympiad["id"],)).fetchone():
            raise ValueError("Қатысушылар нәтиже тапсырған олимпиадаға сұрақ қосуға болмайды.")
        if len(olympiad["questions"]) >= 25:
            raise ValueError("Бір олимпиадада ең көбі 25 сұрақ.")
        olympiad["questions"].append({"q": question, "options": options, "answer": int(answer_index)})
        db.execute("UPDATE olympiads SET payload = ? WHERE id = ?", (dm._seal("class", f"olympiad:{olympiad['id']}", {
            "title": olympiad["title"], "subject": olympiad["subject"], "questions": olympiad["questions"]}),
            olympiad["id"]))
    return len(olympiad["questions"])


def delete_olympiad(olympiad_id):
    dm._require_teacher()
    with _db() as db, db:
        db.execute("DELETE FROM olympiads WHERE id = ?", (int(olympiad_id),))


def _results(db, olympiad_id):
    rows = db.execute("SELECT student_id, score, seconds, submitted_at FROM olympiad_results r JOIN users u "
                      "ON u.id = r.student_id WHERE olympiad_id = ?", (olympiad_id,)).fetchall()
    board = [{"student_id": sid, "name": _name(db, sid), "group": _member_group(db, sid) or "—",
              "score": score, "seconds": seconds, "submitted_at": stamp} for sid, score, seconds, stamp in rows]
    board.sort(key=lambda r: (-r["score"], r["seconds"], r["name"].casefold()))
    for place, row in enumerate(board, start=1):
        row["place"], row["medal"] = place, MEDALS.get(place, "")
    return board


def list_olympiads():
    me, role = _actor()
    order = {"active": 0, "upcoming": 1, "finished": 2}
    with _db() as db:
        ids = [oid for (oid,) in db.execute("SELECT id FROM olympiads")]
        result = []
        for oid in ids:
            olympiad = _olympiad(db, oid)
            board = _results(db, oid)
            mine = next((r for r in board if r["student_id"] == me), None)
            result.append({key: olympiad[key] for key in ("id", "title", "subject", "starts_on", "ends_on",
                                                          "duration", "state")} | {
                "count": len(olympiad["questions"]), "participants": len(board), "my_result": mine,
                "leader": board[0] if board else None, "state_label": OLYMPIAD_STATES[olympiad["state"]],
                "author": _name(db, olympiad["created_by"]) if olympiad["created_by"] else "Әдістемелік бірлестік"})
    def sort_key(item):  # жүріп жатқан → жақында → аяқталған (жаңасы жоғарыда)
        if item["state"] == "finished":
            return 2, -date.fromisoformat(item["ends_on"]).toordinal()
        return order[item["state"]], date.fromisoformat(item["starts_on"]).toordinal()
    return sorted(result, key=sort_key)


def olympiad_paper(olympiad_id):
    """Студентке арналған сұрақтар (дұрыс жауапсыз)."""
    me = _require_student()
    with _db() as db:
        olympiad = _olympiad(db, olympiad_id)
        done = db.execute("SELECT 1 FROM olympiad_results WHERE olympiad_id = ? AND student_id = ?",
                          (olympiad["id"], me)).fetchone()
    if olympiad["state"] != "active":
        raise ValueError("Олимпиада қазір белсенді емес.")
    if done:
        raise ValueError("Сіз бұл олимпиадаға қатысып болдыңыз — бір рет қана тапсырылады.")
    return {"id": olympiad["id"], "title": olympiad["title"], "subject": olympiad["subject"],
            "duration": olympiad["duration"],
            "questions": [{"q": q["q"], "options": list(q["options"])} for q in olympiad["questions"]]}


def submit_olympiad(olympiad_id, answers, seconds):
    """answers: {сұрақ индексі: таңдалған нұсқа индексі}. Нәтиже мен орын қайтарылады."""
    me = _require_student()
    with _db() as db, db:
        olympiad = _olympiad(db, olympiad_id)
        if olympiad["state"] == "upcoming":
            raise ValueError("Олимпиада әлі басталған жоқ.")
        if db.execute("SELECT 1 FROM olympiad_results WHERE olympiad_id = ? AND student_id = ?",
                      (olympiad["id"], me)).fetchone():
            raise ValueError("Жауаптар бұрын тапсырылған.")
        chosen = {int(k): int(v) for k, v in (answers or {}).items() if v is not None}
        questions = olympiad["questions"]
        correct = sum(1 for index, q in enumerate(questions) if chosen.get(index) == q["answer"])
        score = round(correct / len(questions) * 100, 1) if questions else 0.0
        seconds = max(0, min(int(seconds), olympiad["duration"] * 60 + 30))
        db.execute("INSERT INTO olympiad_results (olympiad_id, student_id, score, seconds, submitted_at, payload) "
                   "VALUES (?, ?, ?, ?, ?, ?)", (olympiad["id"], me, score, seconds, _now(), dm._seal(
                       me, f"olympiad:{olympiad['id']}:result",
                       {"answers": {str(k): v for k, v in chosen.items()}, "correct": correct,
                        "total": len(questions)})))
        board = _results(db, olympiad["id"])
    place = next(r["place"] for r in board if r["student_id"] == me)
    return {"score": score, "correct": correct, "total": len(questions), "seconds": seconds, "place": place,
            "participants": len(board)}


def leaderboard(olympiad_id):
    with _db() as db:
        olympiad = _olympiad(db, olympiad_id)
        board = _results(db, olympiad["id"])
    groups = {}
    for group in GROUPS:
        scores = [r["score"] for r in board if r["group"] == group]
        groups[group] = {"average": round(sum(scores) / len(scores), 1) if scores else None, "count": len(scores)}
    return {"olympiad": {k: olympiad[k] for k in ("id", "title", "subject", "state", "starts_on", "ends_on",
                                                  "duration")} | {"count": len(olympiad["questions"])},
            "board": board, "groups": groups}


def olympiad_review(olympiad_id):
    """Өз жауаптарын дұрыс жауаптармен салыстыру — олимпиада аяқталғаннан кейін (оқытушыға — әрқашан)."""
    me, role = _actor()
    with _db() as db:
        olympiad = _olympiad(db, olympiad_id)
        row = db.execute("SELECT payload FROM olympiad_results WHERE olympiad_id = ? AND student_id = ?",
                         (olympiad["id"], me)).fetchone()
    if role != "teacher" and olympiad["state"] != "finished":
        raise ValueError("Дұрыс жауаптар олимпиада аяқталғаннан кейін ашылады.")
    answers = dm._unseal(me, f"olympiad:{olympiad['id']}:result", row[0])["answers"] if row else {}
    return [{**q, "chosen": answers.get(str(index))} for index, q in enumerate(olympiad["questions"])]


def _seed_olympiads(db, student_ids):
    """Үлгі олимпиадалар: біреуі жүріп жатыр, біреуі аяқталған (жеңімпаздарымен), біреуі жақында."""
    from utils import academics as ac

    rng = random.Random(2026)
    subjects = ac.schedule_subjects()

    def pick(key, fallback):
        return next((s for s in subjects if bank.bank_key(s) == key), fallback)

    today = date.today()
    plans = (
        ("🐍 Python бойынша пәндік олимпиада", pick("python", "Python тілінде бағдарламалау"),
         today - timedelta(days=2), today + timedelta(days=5), 20, 10, 7),
        ("🧩 ОББ олимпиадасы: кластар мен объектілер", pick("oop", "Объектіге бағытталған бағдарламалау"),
         today - timedelta(days=14), today - timedelta(days=7), 25, 10, 10),
        ("🌐 Веб бағдарламалау олимпиадасы", pick("web", "Веб бағдарламалау"),
         today + timedelta(days=3), today + timedelta(days=10), 20, 10, 0),
    )
    for title, subject, starts, ends, duration, count, participants in plans:
        questions = _build_questions(subject, count, rng)
        olympiad_id = _insert_olympiad(db, None, title, subject, starts, ends, duration, questions)
        for student in student_ids[:participants]:
            skill = rng.uniform(.45, .97)
            chosen = {i: q["answer"] if rng.random() < skill else (q["answer"] + 1) % 4
                      for i, q in enumerate(questions)}
            correct = sum(chosen[i] == q["answer"] for i, q in enumerate(questions))
            db.execute("INSERT INTO olympiad_results (olympiad_id, student_id, score, seconds, submitted_at, payload) "
                       "VALUES (?, ?, ?, ?, ?, ?)", (olympiad_id, student, round(correct / count * 100, 1),
                                                     rng.randint(duration * 20, duration * 55),
                                                     datetime.combine(min(ends, today), datetime.min.time()).isoformat(),
                                                     dm._seal(student, f"olympiad:{olympiad_id}:result",
                                                              {"answers": {str(k): v for k, v in chosen.items()},
                                                               "correct": correct, "total": count})))

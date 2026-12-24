"""Small local repository shared by the desktop and web versions."""

from __future__ import annotations

import sqlite3
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

TZ = timezone(timedelta(hours=5))
PROJECTS = {
    "Qadam Platform": {"color": "#8ECF65", "initials": "QP", "description": "Үлкен платформаның алғашқы нұсқасы", "owner": "Сіз"},
    "Design System": {"color": "#B8A3E8", "initials": "DS", "description": "Бірізді дизайн және компоненттер", "owner": "Сіз"},
    "Mobile App": {"color": "#EDBA76", "initials": "MA", "description": "Кез келген экранға ыңғайлы өнім", "owner": "Сіз"},
}
STATUSES = {"todo": "Жоспарда", "doing": "Орындалуда", "done": "Аяқталды"}
PRIORITIES = {"high": "Жоғары", "medium": "Орташа", "low": "Төмен"}


def today() -> date:
    return datetime.now(TZ).date()


class Store:
    def __init__(self, path: Path | str | None = None):
        self.path = Path(path) if path else Path(__file__).parent / "data" / "workspace.sqlite3"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY, title TEXT NOT NULL, project TEXT NOT NULL,
                    status TEXT NOT NULL, priority TEXT NOT NULL, due_date TEXT NOT NULL,
                    notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
                    completed_at TEXT
                );
                CREATE TABLE IF NOT EXISTS activity (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            """)
            if not db.execute("SELECT 1 FROM settings WHERE key = 'initialized'").fetchone():
                self.seed(db)
                db.execute("INSERT INTO settings VALUES ('initialized', '1')")

    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        return db

    def seed(self, db):
        examples = [
            ("Платформаның құрылымын жоспарлау", "Qadam Platform", "done", "high", -3),
            ("Басты беттің дизайнын жасау", "Design System", "doing", "high", 0),
            ("Тіркелу модулін дайындау", "Qadam Platform", "doing", "high", 1),
            ("Компоненттер кітапханасын жинау", "Design System", "todo", "medium", 2),
            ("Мобильді навигацияны жобалау", "Mobile App", "todo", "medium", 3),
            ("Дерекқор схемасын тексеру", "Qadam Platform", "done", "medium", -2),
            ("Қараңғы тақырыпты дайындау", "Design System", "done", "low", -1),
            ("Алғашқы прототипті сынау", "Mobile App", "todo", "high", 5),
        ]
        for index, (title, project, status, priority, offset) in enumerate(examples):
            stamp = datetime.now(TZ) - timedelta(days=6 - index % 6)
            db.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?)", (
                uuid4().hex, title, project, status, priority,
                (today() + timedelta(days=offset)).isoformat(), "", stamp.isoformat(),
                stamp.isoformat() if status == "done" else None,
            ))
        self.record(db, "Жұмыс кеңістігі дайын", "3 жоба және 8 демо тапсырма қосылды")

    @staticmethod
    def record(db, title, detail):
        db.execute("INSERT INTO activity(title,detail,created_at) VALUES (?,?,?)", (
            title, detail, datetime.now(TZ).isoformat(),
        ))

    def tasks(self):
        with self.connect() as db:
            return [dict(row) for row in db.execute("SELECT * FROM tasks ORDER BY created_at DESC, rowid DESC")]

    def activities(self, limit=5):
        with self.connect() as db:
            return [dict(row) for row in db.execute("SELECT * FROM activity ORDER BY id DESC LIMIT ?", (limit,))]

    def save_task(self, title, project, status, priority, due_date, notes="", task_id=None):
        title = title.strip()
        if not title or len(title) > 120:
            raise ValueError("Атауы 1–120 таңбадан тұруы керек")
        if project not in PROJECTS or status not in STATUSES or priority not in PRIORITIES:
            raise ValueError("Жоба, күй немесе басымдық дұрыс таңдалмаған")
        try:
            date.fromisoformat(due_date)
        except (ValueError, TypeError):
            raise ValueError("Мерзімді ЖЖЖЖ-АА-КК түрінде жазыңыз") from None
        stamp = datetime.now(TZ).isoformat()
        with self.connect() as db:
            if task_id:
                previous = db.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
                if not previous:
                    raise ValueError("Тапсырма табылмады")
                completed = (previous["completed_at"] or stamp) if status == "done" else None
                db.execute("UPDATE tasks SET title=?,project=?,status=?,priority=?,due_date=?,notes=?,completed_at=? WHERE id=?", (
                    title, project, status, priority, due_date, notes.strip(), completed, task_id,
                ))
                self.record(db, "Тапсырма жаңартылды", title)
            else:
                task_id = uuid4().hex
                db.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?)", (
                    task_id, title, project, status, priority, due_date, notes.strip(), stamp,
                    stamp if status == "done" else None,
                ))
                self.record(db, "Жаңа тапсырма", title)
        return task_id

    def set_status(self, task_id, status):
        if status not in STATUSES:
            raise ValueError("Белгісіз күй")
        with self.connect() as db:
            task = db.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
            if not task:
                raise ValueError("Тапсырма табылмады")
            if task["status"] == status:
                return
            stamp = datetime.now(TZ).isoformat() if status == "done" else None
            db.execute("UPDATE tasks SET status=?,completed_at=? WHERE id=?", (status, stamp, task_id))
            self.record(db, STATUSES[status], task["title"])

    def delete_task(self, task_id):
        with self.connect() as db:
            task = db.execute("SELECT title FROM tasks WHERE id=?", (task_id,)).fetchone()
            if task:
                db.execute("DELETE FROM tasks WHERE id=?", (task_id,))
                self.record(db, "Тапсырма жойылды", task["title"])

    def get_setting(self, key, fallback=""):
        with self.connect() as db:
            row = db.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
            return row[0] if row else fallback

    def set_setting(self, key, value):
        with self.connect() as db:
            db.execute("INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))

    def metrics(self):
        tasks = self.tasks()
        done = sum(t["status"] == "done" for t in tasks)
        return {"total": len(tasks), "done": done,
                "active": sum(t["status"] != "done" for t in tasks),
                "overdue": sum(t["status"] != "done" and t["due_date"] < today().isoformat() for t in tasks),
                "progress": round(100 * done / len(tasks)) if tasks else 0}

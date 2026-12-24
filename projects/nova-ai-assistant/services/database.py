import json
import sqlite3
import threading
from datetime import datetime

class Database:
    def __init__(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.lock = threading.RLock()
        with self.lock, self.conn:
            self.conn.executescript("""
                CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, role TEXT NOT NULL, text TEXT NOT NULL, time TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
                CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, text TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS reminders(id INTEGER PRIMARY KEY, title TEXT NOT NULL, due TEXT NOT NULL, notified INTEGER NOT NULL DEFAULT 0);
            """)
            cols = {r[1] for r in self.conn.execute("PRAGMA table_info(messages)")}
            if "cards" not in cols:  # NOVA 2.0: interactive cards are stored with the reply
                self.conn.execute("ALTER TABLE messages ADD COLUMN cards TEXT")

    def query(self, sql, params=()):
        with self.lock:
            return [dict(r) for r in self.conn.execute(sql, params).fetchall()]

    def write(self, sql, params=()):
        with self.lock, self.conn:
            cur = self.conn.execute(sql, params)
            return cur.lastrowid

    def messages(self):
        rows = self.query("SELECT role,text,time,cards FROM messages ORDER BY id DESC LIMIT 100")[::-1]
        for row in rows:
            try:
                row["cards"] = json.loads(row["cards"]) if row["cards"] else []
            except ValueError:
                row["cards"] = []
        return rows

    def add_message(self, role, text, cards=None):
        blob = json.dumps(cards, ensure_ascii=False) if cards else None
        if blob and len(blob) > 200_000:
            blob = None
        return self.write("INSERT INTO messages(role,text,time,cards) VALUES(?,?,?,?)",
                          (role, text, datetime.now().strftime("%H:%M"), blob))

    def clear_messages(self):
        self.write("DELETE FROM messages")

    def tasks(self):
        return self.query("SELECT id,title FROM tasks WHERE done=0 ORDER BY id DESC")

    def add_task(self, title):
        title = title.strip()[:200]
        if not title:
            raise ValueError("Пустая задача")
        ident = self.write("INSERT INTO tasks(title) VALUES(?)", (title,))
        return {"id":ident,"title":title}

    def complete_task(self, ident):
        self.write("UPDATE tasks SET done=1 WHERE id=?", (ident,))
        return {"ok":True}

    def notes(self):
        return self.query("SELECT id,text FROM notes ORDER BY id DESC")

    def add_note(self, text):
        text = text.strip()[:500]
        if not text:
            raise ValueError("Пустая заметка")
        ident = self.write("INSERT INTO notes(text) VALUES(?)", (text,))
        return {"id":ident,"text":text}

    def delete_note(self, ident):
        self.write("DELETE FROM notes WHERE id=?", (ident,))
        return {"ok":True}

    def add_reminder(self, title, due):
        ident = self.write("INSERT INTO reminders(title,due) VALUES(?,?)", (title[:200],due))
        return {"id":ident,"title":title,"due":due}

    def reminders(self):
        return self.query("SELECT id,title,due FROM reminders WHERE notified=0 ORDER BY due")

    def claim_due_reminders(self, now):
        with self.lock, self.conn:
            rows = [dict(r) for r in self.conn.execute("SELECT id,title,due FROM reminders WHERE notified=0 AND due<=? ORDER BY due", (now,)).fetchall()]
            if rows:
                self.conn.executemany("UPDATE reminders SET notified=1 WHERE id=?", [(r['id'],) for r in rows])
            return rows

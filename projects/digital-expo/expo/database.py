"""SQLite деректер қорымен жұмыс: жобалар, бағалар, баптаулар."""
from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass, field
from datetime import datetime

from .config import DB_PATH, DEFAULT_ADMIN_PIN

SCHEMA = """
CREATE TABLE IF NOT EXISTS projects (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    slug         TEXT UNIQUE,
    title        TEXT NOT NULL CHECK(length(trim(title)) > 0),
    direction    TEXT NOT NULL,
    authors      TEXT NOT NULL,
    goal         TEXT NOT NULL,
    description  TEXT NOT NULL,
    technologies TEXT NOT NULL,
    images       TEXT NOT NULL DEFAULT '[]',
    video        TEXT DEFAULT '',
    result       TEXT NOT NULL,
    url          TEXT DEFAULT '',
    local_path   TEXT DEFAULT '',
    launch_path  TEXT DEFAULT '',
    apk_path     TEXT DEFAULT '',
    favorite     INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ratings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    score       INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5),
    created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"""

FIELDS = ("slug", "title", "direction", "authors", "goal", "description", "technologies",
          "images", "video", "result", "url", "local_path", "launch_path", "apk_path",
          "run_cmd", "run_url", "logo")

# кейін қосылған бағандар: ескі expo.db файлы да жаңарады
MIGRATIONS = {"run_cmd": "TEXT DEFAULT ''", "run_url": "TEXT DEFAULT ''", "logo": "TEXT DEFAULT ''"}


@dataclass
class Project:
    id: int | None = None
    slug: str | None = None
    title: str = ""
    direction: str = "programming"
    authors: str = ""
    goal: str = ""
    description: str = ""
    technologies: str = ""
    images: list[str] = field(default_factory=list)
    video: str = ""
    result: str = ""
    url: str = ""
    local_path: str = ""
    launch_path: str = ""
    apk_path: str = ""
    run_cmd: str = ""      # мысалы: npm run dev -- --port 5181  (local_path ішінде орындалады)
    run_url: str = ""      # сервер дайын болғанда браузерде ашылатын мекенжай
    logo: str = ""
    favorite: bool = False
    created_at: str = ""
    avg_rating: float = 0.0
    rating_count: int = 0

    @property
    def tech_list(self) -> list[str]:
        return [t.strip() for t in self.technologies.split(",") if t.strip()]

    @property
    def cover(self) -> str:
        return self.images[0] if self.images else ""


class Database:
    def __init__(self, path=DB_PATH):
        self.conn = sqlite3.connect(str(path))
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.conn.executescript(SCHEMA)
        cols = {r[1] for r in self.conn.execute("PRAGMA table_info(projects)")}
        for col, decl in MIGRATIONS.items():
            if col not in cols:
                self.conn.execute(f"ALTER TABLE projects ADD COLUMN {col} {decl}")
        self.conn.execute("INSERT OR IGNORE INTO settings(key, value) VALUES('admin_pin', ?)",
                          (DEFAULT_ADMIN_PIN,))
        self.conn.commit()

    # ---------- көмекші ----------
    @staticmethod
    def _row_to_project(row: sqlite3.Row) -> Project:
        d = dict(row)
        d["images"] = json.loads(d.get("images") or "[]")
        d["favorite"] = bool(d.get("favorite"))
        d["avg_rating"] = round(d.get("avg_rating") or 0.0, 2)
        d["rating_count"] = d.get("rating_count") or 0
        return Project(**d)

    _SELECT = """
        SELECT p.*, AVG(r.score) AS avg_rating, COUNT(r.id) AS rating_count
        FROM projects p LEFT JOIN ratings r ON r.project_id = p.id
    """

    # ---------- оқу ----------
    def count(self) -> int:
        return self.conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]

    def id_by_slug(self, slug: str) -> int | None:
        row = self.conn.execute("SELECT id FROM projects WHERE slug = ?", (slug,)).fetchone()
        return row[0] if row else None

    def get(self, project_id: int) -> Project | None:
        row = self.conn.execute(self._SELECT + " WHERE p.id = ? GROUP BY p.id",
                                (project_id,)).fetchone()
        return self._row_to_project(row) if row else None

    def search(self, text: str = "", direction: str | None = None,
               favorites_only: bool = False, sort: str = "new") -> list[Project]:
        where, args = [], []
        text = (text or "").strip().lower()
        if direction:
            where.append("p.direction = ?")
            args.append(direction)
        if favorites_only:
            where.append("p.favorite = 1")
        sql = self._SELECT
        if where:
            sql += " WHERE " + " AND ".join(where)
        sql += " GROUP BY p.id"
        order = {
            "new": "p.created_at DESC, p.id DESC",
            "rating": "avg_rating IS NULL, avg_rating DESC, rating_count DESC",
            "title": "p.title COLLATE NOCASE ASC",
        }.get(sort, "p.id DESC")
        sql += " ORDER BY " + order
        projects = [self._row_to_project(r) for r in self.conn.execute(sql, args)]
        if text:
            # SQLite LOWER() кириллицаны кішірейтпейді, сондықтан Python-да сүземіз
            from .config import direction_name
            projects = [p for p in projects
                        if text in p.title.lower() or text in p.authors.lower()
                        or text in direction_name(p.direction).lower()
                        or text in p.technologies.lower()]
        return projects

    def stats(self) -> dict:
        c = self.conn
        total = c.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        dirs = c.execute("SELECT COUNT(DISTINCT direction) FROM projects").fetchone()[0]
        votes = c.execute("SELECT COUNT(*) FROM ratings").fetchone()[0]
        avg = c.execute("SELECT AVG(score) FROM ratings").fetchone()[0] or 0
        per_dir = dict(c.execute("SELECT direction, COUNT(*) FROM projects GROUP BY direction").fetchall())
        favs = c.execute("SELECT COUNT(*) FROM projects WHERE favorite = 1").fetchone()[0]
        return {"total": total, "directions": dirs, "votes": votes, "avg": round(avg, 2),
                "per_dir": per_dir, "favorites": favs}

    # ---------- жазу ----------
    def add(self, p: Project) -> int:
        data = self._data(p)
        data["created_at"] = p.created_at or datetime.now().isoformat(timespec="seconds")
        cols = ", ".join(data)
        marks = ", ".join("?" for _ in data)
        cur = self.conn.execute(f"INSERT INTO projects({cols}) VALUES({marks})", list(data.values()))
        self.conn.commit()
        return cur.lastrowid

    def update(self, p: Project) -> None:
        data = self._data(p)
        data.pop("slug")
        sets = ", ".join(f"{k} = ?" for k in data)
        self.conn.execute(f"UPDATE projects SET {sets} WHERE id = ?", [*data.values(), p.id])
        self.conn.commit()

    def delete(self, project_id: int) -> None:
        self.conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        self.conn.commit()

    def set_favorite(self, project_id: int, value: bool) -> None:
        self.conn.execute("UPDATE projects SET favorite = ? WHERE id = ?", (int(value), project_id))
        self.conn.commit()

    def rate(self, project_id: int, score: int) -> tuple[float, int]:
        if not 1 <= int(score) <= 5:
            raise ValueError("Баға 1 мен 5 аралығында болуы керек")
        self.conn.execute("INSERT INTO ratings(project_id, score, created_at) VALUES(?, ?, ?)",
                          (project_id, int(score), datetime.now().isoformat(timespec="seconds")))
        self.conn.commit()
        avg, cnt = self.conn.execute(
            "SELECT AVG(score), COUNT(*) FROM ratings WHERE project_id = ?", (project_id,)).fetchone()
        return round(avg or 0, 2), cnt

    def rating_breakdown(self, project_id: int) -> dict[int, int]:
        rows = self.conn.execute(
            "SELECT score, COUNT(*) FROM ratings WHERE project_id = ? GROUP BY score", (project_id,))
        d = {i: 0 for i in range(1, 6)}
        d.update(dict(rows.fetchall()))
        return d

    def get_setting(self, key: str, default: str = "") -> str:
        row = self.conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        return row[0] if row else default

    def set_setting(self, key: str, value: str) -> None:
        self.conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES(?, ?)", (key, value))
        self.conn.commit()

    @staticmethod
    def _data(p: Project) -> dict:
        d = {k: getattr(p, k) for k in FIELDS}
        d["images"] = json.dumps(p.images, ensure_ascii=False)
        for k, v in d.items():
            if isinstance(v, str):
                d[k] = v.strip()
        return d

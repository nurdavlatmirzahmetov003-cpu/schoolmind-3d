"""SQLite Database Layer for SchoolMind v12.0:
- Authentication & Role Accounts (Admin, Teacher, Parent, and 10 Classroom Students)
- 3 Physical Role RFID Cards (Оқушы, Мұғалім, Ата-ана)
- Smart Classroom QR + Cryptographic Digital Signature (`.ecp` ЭЦҚ) Attendance System
- Real-Time Parent Notifications & Event Logs
"""
from __future__ import annotations

import hashlib
import hmac
import json
import pathlib
import re
import secrets
import sqlite3
import threading
import time
from typing import Any, Optional

from werkzeug.security import check_password_hash, generate_password_hash

ECP_SIGNING_SECRET = b"SchoolMind-KZ-EDS-Authority-2026-HMAC-Key"
VALID_USER_ROLES = ("admin", "teacher", "parent", "student")

TEN_STUDENTS_ROSTER: list[tuple[str, str, str, str, str]] = [
    # (username, full_name, parent_name, iin_mock, seat_label)
    ("student1", "Әлихан Болатұлы", "Болат Ермекұлы", "000000000001", "1-парта · Сол"),
    ("student2", "Аяулым Серікқызы", "Серік Төлегенұлы", "000000000002", "1-парта · Оң"),
    ("student3", "Ерасыл Қайратұлы", "Қайрат Нұржанұлы", "000000000003", "2-парта · Сол"),
    ("student4", "Кәусар Нұрланқызы", "Әсел Мұратқызы", "000000000004", "2-парта · Оң"),
    ("student5", "Санжар Талғатұлы", "Талғат Оразұлы", "000000000005", "3-парта · Сол"),
    ("student6", "Іңкәр Дәуренқызы", "Дәурен Сәбитұлы", "000000000006", "3-парта · Оң"),
    ("student7", "Нұрсұлтан Әділұлы", "Әділ Бекзатұлы", "000000000007", "4-парта · Сол"),
    ("student8", "Мәдина Асқарқызы", "Гүлжан Асқарқызы", "000000000008", "4-парта · Оң"),
    ("student9", "Диас Маратұлы", "Марат Есенұлы", "000000000009", "5-парта · Сол"),
    ("student10", "Аружан Бақытқызы", "Бақытжан Қанатұлы", "000000000010", "5-парта · Оң"),
]


class SchoolMindDB:
    """Thread-safe SQLite storage for users, RFID roles, Face ID, Smart Classroom QR/ЭЦҚ, and Parent Alerts."""

    def __init__(self, db_path: pathlib.Path) -> None:
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()
        self._seed_defaults()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._lock, self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    full_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'student',
                    created_at TEXT NOT NULL,
                    last_login TEXT
                );

                CREATE TABLE IF NOT EXISTS rfid_cards (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    uid TEXT NOT NULL UNIQUE,
                    name_kk TEXT NOT NULL,
                    name_ascii TEXT NOT NULL,
                    role_kk TEXT NOT NULL DEFAULT 'Оқушы',
                    grade TEXT NOT NULL DEFAULT '10-А',
                    authorized INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS face_profiles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    person_key TEXT NOT NULL UNIQUE,
                    name_kk TEXT NOT NULL,
                    role_kk TEXT NOT NULL DEFAULT 'Тұрғын / Оқушы',
                    gender TEXT NOT NULL DEFAULT 'm',
                    photo_path TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS event_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source TEXT NOT NULL,
                    event_type TEXT NOT NULL,
                    title TEXT NOT NULL,
                    detail TEXT NOT NULL DEFAULT '',
                    level TEXT NOT NULL DEFAULT 'info',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS system_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS class_students (
                    student_no INTEGER PRIMARY KEY,
                    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                    full_name TEXT NOT NULL,
                    grade TEXT NOT NULL DEFAULT '10-А',
                    seat_label TEXT NOT NULL,
                    parent_name TEXT NOT NULL,
                    parent_username TEXT NOT NULL DEFAULT 'parent',
                    iin_mock TEXT NOT NULL,
                    cert_serial TEXT NOT NULL UNIQUE,
                    ecp_pin TEXT NOT NULL DEFAULT '1234',
                    ecp_secret TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS class_sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    subject_kk TEXT NOT NULL,
                    room_kk TEXT NOT NULL,
                    grade_kk TEXT NOT NULL,
                    teacher_name TEXT NOT NULL,
                    qr_token TEXT NOT NULL UNIQUE,
                    is_active INTEGER NOT NULL DEFAULT 1,
                    started_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS class_attendance (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id INTEGER NOT NULL,
                    student_no INTEGER NOT NULL,
                    method TEXT NOT NULL,
                    signature_hash TEXT NOT NULL,
                    checked_at TEXT NOT NULL,
                    UNIQUE(session_id, student_no)
                );

                CREATE TABLE IF NOT EXISTS parent_notifications (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    student_no INTEGER NOT NULL,
                    student_name TEXT NOT NULL,
                    parent_name TEXT NOT NULL,
                    subject_kk TEXT NOT NULL,
                    method TEXT NOT NULL,
                    message_kk TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.commit()

    def _seed_defaults(self) -> None:
        now_str = time.strftime("%Y-%m-%d %H:%M:%S")
        time_short = time.strftime("%H:%M")
        with self._lock, self._connect() as conn:
            # 1) Seed Master Admin, Teacher, and Parent dedicated accounts
            core_accounts = [
                ("admin", "Нұрдәулет Мырзахметов (Бас Админ)", "admin123", "admin"),
                ("teacher", "Гүлнар Сейітқызы (Информатика мұғалімі)", "ustaz123", "teacher"),
                ("parent", "Болат Ермекұлы (Ата-ана кабинеті)", "ata123", "parent"),
            ]
            named_accounts = conn.execute(
                "SELECT 1 FROM system_settings WHERE key='classroom_named_accounts_v1'"
            ).fetchone()
            for uname, fname, pwd, urole in (() if named_accounts else core_accounts):
                conn.execute(
                    """
                    INSERT OR IGNORE INTO users (username, full_name, password_hash, role, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (uname, fname, generate_password_hash(pwd), urole, now_str),
                )

            # 2) Seed the 10 Fictional Classroom Students (`student1`..`student10` / `oqu123`) + ЭЦҚ certificates
            for idx, (uname, fname, pname, iin_mock, seat) in enumerate(TEN_STUDENTS_ROSTER, start=1):
                if not named_accounts:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO users (username, full_name, password_hash, role, created_at)
                        VALUES (?, ?, ?, 'student', ?)
                        """,
                        (uname, f"{fname} (10-А оқушысы)", generate_password_hash("oqu123"), now_str),
                    )
                cert_serial = f"ECP-KZ-10A-{idx:03d}"
                det_secret = hashlib.sha256(f"schoolmind-ecp-{uname}-{iin_mock}".encode("utf-8")).hexdigest()[:32]
                conn.execute(
                    """
                    INSERT OR IGNORE INTO class_students
                    (student_no, username, full_name, grade, seat_label, parent_name, parent_username, iin_mock, cert_serial, ecp_pin, ecp_secret)
                    VALUES (?, ?, ?, '10-А', ?, ?, 'parent', ?, ?, '1234', ?)
                    """,
                    (idx, uname, fname, seat, pname, iin_mock, cert_serial, det_secret),
                )

            # 3) Seed the three physical RFID cards with role labels.
            mig = conn.execute(
                "SELECT value FROM system_settings WHERE key = 'rfid_roles_v12_migrated'"
            ).fetchone()
            role_cards = [
                ("44 12 4E 7B", "Оқушы", "OQUSHY", "Оқушы", "Жалпы мектеп", 1),
                ("24 C5 4D 7B", "Мұғалім", "MUGALIM", "Мұғалім", "Ұстаздар құрамы", 1),
                ("5B 40 AC 55", "Ата-ана", "ATA-ANA", "Ата-ана", "Ата-аналар", 1),
            ]
            if not mig:
                for uid, n_kk, n_asc, role_kk, grade, auth in role_cards:
                    conn.execute(
                        """
                        INSERT INTO rfid_cards (uid, name_kk, name_ascii, role_kk, grade, authorized, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        ON CONFLICT(uid) DO UPDATE SET
                            name_kk = excluded.name_kk,
                            name_ascii = excluded.name_ascii,
                            role_kk = excluded.role_kk,
                            grade = excluded.grade,
                            authorized = excluded.authorized
                        """,
                        (uid, n_kk, n_asc, role_kk, grade, auth, now_str),
                    )
                conn.execute(
                    "INSERT OR REPLACE INTO system_settings (key, value) VALUES ('rfid_roles_v12_migrated', 'true')"
                )
            else:
                for uid, n_kk, n_asc, role_kk, grade, auth in role_cards:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO rfid_cards (uid, name_kk, name_ascii, role_kk, grade, authorized, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                        """,
                        (uid, n_kk, n_asc, role_kk, grade, auth, now_str),
                    )

            for uid, name_kk, name_ascii, role_kk, _, _ in role_cards:
                conn.execute(
                    """
                    UPDATE rfid_cards SET name_kk = ?, name_ascii = ?
                    WHERE uid = ? AND role_kk = ? AND name_kk = ? AND name_ascii = ?
                    """,
                    (name_kk, name_ascii, uid, role_kk, f"{role_kk} картасы", f"{name_ascii} KARTA"),
                )

            # 4) Ensure an active Smart Classroom lesson session exists (Default: Информатика · 102-кабинет)
            active_sess = conn.execute(
                "SELECT id FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if not active_sess:
                token = "SM10A-" + secrets.token_urlsafe(9)
                conn.execute(
                    """
                    INSERT INTO class_sessions (subject_kk, room_kk, grade_kk, teacher_name, qr_token, is_active, started_at)
                    VALUES ('Информатика', '102 · Информатика және Python зертханасы', '10-А сыныбы', 'Гүлнар Сейітқызы', ?, 1, ?)
                    """,
                    (token, time_short),
                )

            # 5) Default settings
            default_settings = {
                "tts_voice": "Leda",
                "auto_voice_events": "false",
                "garage_protocol": "firmata",
                "school_port": "",
                "garage_port": "",
            }
            for k, v in default_settings.items():
                conn.execute(
                    "INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)",
                    (k, v),
                )
            conn.commit()

    # ---------------- Authentication & User Management ----------------

    def install_named_classroom_accounts(self, accounts: list[dict[str, Any]]) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if conn.execute("SELECT 1 FROM system_settings WHERE key='classroom_named_accounts_v1'").fetchone():
                return
            now = time.strftime("%Y-%m-%d %H:%M:%S")
            for account in accounts:
                username = account["username"]
                student_no = account["student_no"]
                role = account["role"]
                data = (username, account["full_name"], generate_password_hash(account["password"]))
                legacy = f"student{student_no}" if role == "student" else (
                    None if role == "parent" and student_no != 1 else role
                )
                account_update = conn.execute(
                    "UPDATE users SET username=?, full_name=?, password_hash=? WHERE username=? AND role=?",
                    (*data, legacy, role),
                )
                if account_update.rowcount == 0:
                    conn.execute(
                        "INSERT INTO users (username, full_name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                        (*data, role, now),
                    )
                if role == "student":
                    conn.execute("UPDATE class_students SET username=? WHERE student_no=?", (username, student_no))
                elif role == "parent":
                    conn.execute("UPDATE class_students SET parent_username=? WHERE student_no=?", (username, student_no))
            conn.execute("INSERT INTO system_settings (key, value) VALUES ('classroom_named_accounts_v1', 'true')")

    def authenticate(self, username: str, password: str) -> Optional[dict[str, Any]]:
        username = (username or "").strip()
        if not username or not password:
            return None
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE username = ? COLLATE NOCASE", (username,)
            ).fetchone()
            if not row:
                return None
            if not check_password_hash(row["password_hash"], password):
                return None
            now_str = time.strftime("%Y-%m-%d %H:%M:%S")
            conn.execute("UPDATE users SET last_login = ? WHERE id = ?", (now_str, row["id"]))
            conn.commit()
            user_dict = {
                "id": row["id"],
                "username": row["username"],
                "full_name": row["full_name"],
                "role": row["role"],
                "last_login": now_str,
            }
            st = conn.execute(
                "SELECT student_no, cert_serial, grade, parent_name FROM class_students WHERE username = ? COLLATE NOCASE",
                (row["username"],),
            ).fetchone()
            if st:
                user_dict["student_no"] = st["student_no"]
                user_dict["cert_serial"] = st["cert_serial"]
                user_dict["grade"] = st["grade"]
                user_dict["parent_name"] = st["parent_name"]
            return user_dict

    def get_user_by_id(self, user_id: int) -> Optional[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT id, username, full_name, role, created_at, last_login FROM users WHERE id = ?",
                (int(user_id),),
            ).fetchone()
            if not row:
                return None
            user_dict = dict(row)
            st = conn.execute(
                "SELECT student_no, cert_serial, grade, parent_name FROM class_students WHERE username = ? COLLATE NOCASE",
                (user_dict["username"],),
            ).fetchone()
            if st:
                user_dict["student_no"] = st["student_no"]
                user_dict["cert_serial"] = st["cert_serial"]
                user_dict["grade"] = st["grade"]
                user_dict["parent_name"] = st["parent_name"]
            return user_dict

    def register_user(
        self,
        username: str,
        full_name: str,
        password: str,
        role: str = "student",
    ) -> tuple[bool, str, Optional[dict[str, Any]]]:
        username = (username or "").strip()
        full_name = (full_name or "").strip()
        role = role if role in VALID_USER_ROLES else "student"
        if len(username) < 3 or not re.match(r"^[A-Za-z0-9_.\-]+$", username):
            return False, "Логин кемінде 3 таңбадан (латын әріптері/сандар) тұруы керек", None
        if len(full_name) < 2:
            return False, "Аты-жөніңізді толық енгізіңіз", None
        if len(password or "") < 4:
            return False, "Құпиясөз кемінде 4 таңбадан тұруы керек", None

        now_str = time.strftime("%Y-%m-%d %H:%M:%S")
        with self._lock, self._connect() as conn:
            exists = conn.execute(
                "SELECT id FROM users WHERE username = ? COLLATE NOCASE", (username,)
            ).fetchone()
            if exists:
                return False, "Бұл логин бос емес, басқа логин таңдаңыз", None
            cur = conn.execute(
                """
                INSERT INTO users (username, full_name, password_hash, role, created_at, last_login)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (username, full_name, generate_password_hash(password), role, now_str, now_str),
            )
            conn.commit()
            user = {
                "id": cur.lastrowid,
                "username": username,
                "full_name": full_name,
                "role": role,
                "last_login": now_str,
            }
            return True, "Тіркелу сәтті аяқталды", user

    def update_password(self, user_id: int, new_password: str) -> tuple[bool, str]:
        if len(new_password or "") < 4:
            return False, "Жаңа құпиясөз кемінде 4 таңба болуы тиіс"
        with self._lock, self._connect() as conn:
            conn.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (generate_password_hash(new_password), int(user_id)),
            )
            conn.commit()
        return True, "Құпиясөз жаңартылды"

    def list_users(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT id, username, full_name, role, created_at, last_login FROM users ORDER BY id ASC"
            ).fetchall()
            return [dict(r) for r in rows]

    def set_user_role(self, user_id: int, role: str) -> bool:
        if role not in VALID_USER_ROLES:
            return False
        with self._lock, self._connect() as conn:
            conn.execute("UPDATE users SET role = ? WHERE id = ?", (role, int(user_id)))
            conn.commit()
        return True

    def delete_user(self, user_id: int, acting_admin_id: int) -> tuple[bool, str]:
        if int(user_id) == int(acting_admin_id):
            return False, "Өзіңіздің белсенді Админ аккаунтыңызды өшіре алмайсыз"
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM users WHERE id = ?", (int(user_id),))
            conn.commit()
        return True, "Пайдаланушы өшірілді"

    # ---------------- Smart Classroom: 10 Students, Teacher QR & Cryptographic ЭЦҚ ----------------

    def _compute_ecp_hmac(self, cert_serial: str, username: str, iin_mock: str, ecp_secret: str) -> str:
        msg = f"{cert_serial}|{username.lower()}|{iin_mock}|{ecp_secret}".encode("utf-8")
        return hmac.new(ECP_SIGNING_SECRET, msg, hashlib.sha256).hexdigest()

    def build_student_ecp_file(self, student_no: int) -> Optional[tuple[str, dict[str, Any]]]:
        """Generate a cryptographically signed `.ecp` digital signature key file for a student (1..10)."""
        with self._lock, self._connect() as conn:
            st = conn.execute(
                "SELECT * FROM class_students WHERE student_no = ?", (int(student_no),)
            ).fetchone()
            if not st:
                return None
            sig = self._compute_ecp_hmac(
                st["cert_serial"], st["username"], st["iin_mock"], st["ecp_secret"]
            )
            pub_fp = hashlib.sha256(sig.encode("utf-8")).hexdigest()[:20].upper()
            payload = {
                "standard": "SchoolMind-EDS-KZ-v12",
                "cert_serial": st["cert_serial"],
                "student_no": st["student_no"],
                "username": st["username"],
                "full_name": st["full_name"],
                "grade": st["grade"],
                "iin_mock": st["iin_mock"],
                "parent_name": st["parent_name"],
                "issued_by": "SchoolMind Ұлттық Мектеп ЭЦҚ Орталығы",
                "pin_hint": "1234",
                "public_fingerprint": pub_fp,
                "signature_hmac": sig,
            }
            filename = f"{st['username']}_{st['cert_serial']}.ecp"
            return filename, payload

    def get_classroom_state(self) -> dict[str, Any]:
        with self._lock, self._connect() as conn:
            sess = conn.execute(
                "SELECT * FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if not sess:
                token = "SM10A-" + secrets.token_urlsafe(9)
                conn.execute(
                    """
                    INSERT INTO class_sessions (subject_kk, room_kk, grade_kk, teacher_name, qr_token, is_active, started_at)
                    VALUES ('Информатика', '102 · Информатика зертханасы', '10-А сыныбы', 'Гүлнар Сейітқызы', ?, 1, ?)
                    """,
                    (token, time.strftime("%H:%M")),
                )
                conn.commit()
                sess = conn.execute(
                    "SELECT * FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
                ).fetchone()

            att_rows = conn.execute(
                "SELECT * FROM class_attendance WHERE session_id = ?", (sess["id"],)
            ).fetchall()
            att_map = {r["student_no"]: dict(r) for r in att_rows}

            st_rows = conn.execute(
                "SELECT student_no, username, full_name, grade, seat_label, parent_name, parent_username, iin_mock, cert_serial FROM class_students ORDER BY student_no ASC"
            ).fetchall()

            students_out: list[dict[str, Any]] = []
            present_count = 0
            for st in st_rows:
                sno = st["student_no"]
                att = att_map.get(sno)
                is_present = att is not None
                if is_present:
                    present_count += 1
                students_out.append(
                    {
                        "student_no": sno,
                        "username": st["username"],
                        "parent_username": st["parent_username"],
                        "ecp_pin_demo": "1234",
                        "full_name": st["full_name"],
                        "grade": st["grade"],
                        "seat_label": st["seat_label"],
                        "parent_name": st["parent_name"],
                        "iin_mock": st["iin_mock"],
                        "cert_serial": st["cert_serial"],
                        "present": is_present,
                        "method": att["method"] if att else None,
                        "checked_at": att["checked_at"] if att else None,
                        "signature_hash": att["signature_hash"] if att else None,
                    }
                )

            notifs = conn.execute(
                "SELECT * FROM parent_notifications ORDER BY id DESC LIMIT 25"
            ).fetchall()

            return {
                "session": dict(sess),
                "total_students": len(students_out),
                "present_count": present_count,
                "absent_count": max(0, len(students_out) - present_count),
                "students": students_out,
                "parent_notifications": [dict(n) for n in notifs],
            }

    def start_or_update_lesson(
        self,
        subject_kk: str = "Информатика",
        room_kk: str = "102 · Информатика зертханасы",
        teacher_name: str = "Гүлнар Сейітқызы",
        reset_attendance: bool = False,
    ) -> dict[str, Any]:
        subject_kk = (subject_kk or "Информатика").strip()
        room_kk = (room_kk or "102-кабинет").strip()
        teacher_name = (teacher_name or "Гүлнар Сейітқызы").strip()
        new_token = "SM10A-" + secrets.token_urlsafe(9)
        now_hm = time.strftime("%H:%M")

        with self._lock, self._connect() as conn:
            sess = conn.execute(
                "SELECT * FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if reset_attendance or not sess:
                conn.execute("UPDATE class_sessions SET is_active = 0")
                conn.execute(
                    """
                    INSERT INTO class_sessions (subject_kk, room_kk, grade_kk, teacher_name, qr_token, is_active, started_at)
                    VALUES (?, ?, '10-А сыныбы', ?, ?, 1, ?)
                    """,
                    (subject_kk, room_kk, teacher_name, new_token, now_hm),
                )
            else:
                conn.execute(
                    """
                    UPDATE class_sessions
                    SET subject_kk = ?, room_kk = ?, teacher_name = ?, qr_token = ?
                    WHERE id = ?
                    """,
                    (subject_kk, room_kk, teacher_name, new_token, sess["id"]),
                )
            conn.commit()
        return self.get_classroom_state()

    def reset_classroom_attendance(self) -> dict[str, Any]:
        state = self.get_classroom_state()["session"]
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM parent_notifications")
            conn.commit()
        return self.start_or_update_lesson(
            state["subject_kk"], state["room_kk"], state["teacher_name"], reset_attendance=True,
        )

    def update_teacher_attendance(
        self, session_token: str, student_no: int, action: str, message: str = "",
    ) -> bool:
        """Update the current lesson or send a scoped message to the student's parent."""
        if action not in {"present", "absent", "notify"} or (action == "notify" and not message):
            return False
        now = time.strftime("%H:%M:%S")
        method = "Мұғалім белгіледі"
        with self._lock, self._connect() as conn:
            lesson = conn.execute(
                "SELECT * FROM class_sessions WHERE qr_token = ? AND is_active = 1", (session_token,),
            ).fetchone()
            student = conn.execute(
                "SELECT * FROM class_students WHERE student_no = ?", (student_no,),
            ).fetchone()
            if not lesson or not student:
                return False
            if action == "present":
                changed = conn.execute(
                    "INSERT OR IGNORE INTO class_attendance "
                    "(session_id, student_no, method, signature_hash, checked_at) VALUES (?, ?, ?, ?, ?)",
                    (lesson["id"], student_no, method, "teacher", now),
                ).rowcount
                message = f"{student['full_name']} «{lesson['subject_kk']}» сабағында."
            elif action == "absent":
                changed = conn.execute(
                    "DELETE FROM class_attendance WHERE session_id = ? AND student_no = ?",
                    (lesson["id"], student_no),
                ).rowcount
                message = f"{student['full_name']} «{lesson['subject_kk']}» сабағында жоқ деп белгіленді."
            else:
                changed = True
                method = "Мұғалімнің хабарламасы"
            if changed:
                conn.execute(
                    "INSERT INTO parent_notifications "
                    "(student_no, student_name, parent_name, subject_kk, method, message_kk, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (student_no, student["full_name"], student["parent_name"], lesson["subject_kk"], method, message, now),
                )
            conn.commit()
        return True

    def checkin_student_qr(
        self,
        student_no: int,
        qr_token: str,
        *,
        synced_lesson_id: int | None = None,
    ) -> tuple[bool, str, Optional[dict[str, Any]]]:
        """Verify Teacher's live QR session token and mark student present + notify parent."""
        qr_token = (qr_token or "").strip()
        with self._lock, self._connect() as conn:
            if synced_lesson_id is None:
                sess = conn.execute(
                    "SELECT * FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
                ).fetchone()
            else:
                sess = conn.execute("SELECT * FROM class_sessions WHERE id = ?", (synced_lesson_id,)).fetchone()
            if not sess:
                return False, "Белсенді сабақ сессиясы табылмады", None
            if synced_lesson_id is None and qr_token != sess["qr_token"]:
                return False, "QR-код ескірген немесе жарамсыз! Мұғалім панеліндегі жаңа QR-кодты сканерлеңіз.", None

            st = conn.execute(
                "SELECT * FROM class_students WHERE student_no = ?", (int(student_no),)
            ).fetchone()
            if not st:
                return False, "Оқушы тізімнен табылмады", None

            ts = time.strftime("%H:%M:%S")
            sig_hash = hashlib.sha256(
                f"QR|{sess['qr_token']}|{st['cert_serial']}|{ts}".encode("utf-8")
            ).hexdigest()[:16].upper()
            method_label = "📱 QR-код (Телефон)"
            already_present = conn.execute(
                "SELECT 1 FROM class_attendance WHERE session_id = ? AND student_no = ?",
                (sess["id"], st["student_no"]),
            ).fetchone()
            if already_present:
                return True, "Бұл оқушы осы сабаққа тіркелген.", None

            conn.execute(
                """
                INSERT INTO class_attendance (session_id, student_no, method, signature_hash, checked_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(session_id, student_no) DO UPDATE SET
                    method = excluded.method,
                    signature_hash = excluded.signature_hash,
                    checked_at = excluded.checked_at
                """,
                (sess["id"], st["student_no"], method_label, sig_hash, ts),
            )
            parent_msg = (
                f"Құрметті {st['parent_name']}! Балаңыз {st['full_name']} мектепте, "
                f"{sess['subject_kk']} сабағында отыр ({method_label}, сағат {ts})."
            )
            conn.execute(
                """
                INSERT INTO parent_notifications
                (student_no, student_name, parent_name, subject_kk, method, message_kk, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (st["student_no"], st["full_name"], st["parent_name"], sess["subject_kk"], method_label, parent_msg, ts),
            )
            conn.commit()
            event_info = {
                "student_no": st["student_no"],
                "student_name": st["full_name"],
                "parent_name": st["parent_name"],
                "subject_kk": sess["subject_kk"],
                "room_kk": sess["room_kk"],
                "method": method_label,
                "signature_hash": sig_hash,
                "checked_at": ts,
                "parent_message": parent_msg,
            }
            return True, f"{st['full_name']} сабаққа QR-код арқылы сәтті тіркелді!", event_info

    def checkin_student_ecp(
        self,
        ecp_data: dict[str, Any],
        pin_code: str = "1234",
        expected_student_no: Optional[int] = None,
    ) -> tuple[bool, str, Optional[dict[str, Any]]]:
        """Verify cryptographic HMAC-SHA256 `.ecp` Digital Signature file + PIN and mark student present."""
        if not isinstance(ecp_data, dict):
            return False, "ЭЦҚ (.ecp) файл форматы қате", None

        cert_serial = str(ecp_data.get("cert_serial") or "").strip()
        provided_hmac = str(ecp_data.get("signature_hmac") or "").strip()
        if not cert_serial or not provided_hmac:
            return False, "ЭЦҚ файлында цифрлық сертификат немесе қолтаңба жоқ", None

        with self._lock, self._connect() as conn:
            st = conn.execute(
                "SELECT * FROM class_students WHERE cert_serial = ?", (cert_serial,)
            ).fetchone()
            if not st:
                return False, f"Белгісіз ЭЦҚ сертификаты: {cert_serial}", None

            if expected_student_no is not None and int(expected_student_no) != int(st["student_no"]):
                return False, f"Бұл ЭЦҚ кілті басқа оқушыға ({st['full_name']}) тиесілі!", None

            if (pin_code or "").strip() and (pin_code or "").strip() != st["ecp_pin"]:
                return False, "ЭЦҚ PIN-коды қате (демо PIN: 1234)", None

            expected_hmac = self._compute_ecp_hmac(
                st["cert_serial"], st["username"], st["iin_mock"], st["ecp_secret"]
            )
            if not hmac.compare_digest(provided_hmac, expected_hmac):
                return False, "ЭЦҚ криптографиялық қолтаңбасы жарамсыз (файл өзгертілген)!", None

            sess = conn.execute(
                "SELECT * FROM class_sessions WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
            ).fetchone()
            if not sess:
                return False, "Белсенді сабақ табылмады", None

            ts = time.strftime("%H:%M:%S")
            sig_hash = provided_hmac[:16].upper()
            method_label = "🔐 ЭЦҚ кілт (.ecp)"

            conn.execute(
                """
                INSERT INTO class_attendance (session_id, student_no, method, signature_hash, checked_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(session_id, student_no) DO UPDATE SET
                    method = excluded.method,
                    signature_hash = excluded.signature_hash,
                    checked_at = excluded.checked_at
                """,
                (sess["id"], st["student_no"], method_label, sig_hash, ts),
            )
            parent_msg = (
                f"Құрметті {st['parent_name']}! Балаңыз {st['full_name']} мектепте, "
                f"{sess['subject_kk']} сабағында отыр ({method_label} қолтаңбасымен расталды, сағат {ts})."
            )
            conn.execute(
                """
                INSERT INTO parent_notifications
                (student_no, student_name, parent_name, subject_kk, method, message_kk, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (st["student_no"], st["full_name"], st["parent_name"], sess["subject_kk"], method_label, parent_msg, ts),
            )
            conn.commit()
            event_info = {
                "student_no": st["student_no"],
                "student_name": st["full_name"],
                "parent_name": st["parent_name"],
                "subject_kk": sess["subject_kk"],
                "room_kk": sess["room_kk"],
                "method": method_label,
                "signature_hash": sig_hash,
                "checked_at": ts,
                "parent_message": parent_msg,
            }
            return True, f"{st['full_name']} жеке ЭЦҚ кілтімен ({cert_serial}) сәтті расталды!", event_info

    # ---------------- RFID Card Registry ----------------

    @staticmethod
    def normalize_uid(uid: str) -> str:
        cleaned = re.sub(r"[^0-9A-Fa-f]", "", (uid or "")).upper()
        if len(cleaned) >= 8 and len(cleaned) % 2 == 0:
            return " ".join(cleaned[i : i + 2] for i in range(0, len(cleaned), 2))
        return " ".join((uid or "").strip().upper().split())

    def resolve_rfid(self, uid: str, fallback_student: str = "") -> Optional[dict[str, Any]]:
        norm = self.normalize_uid(uid)
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM rfid_cards WHERE uid = ?", (norm,)).fetchone()
            if row:
                d = dict(row)
                d["authorized"] = bool(d["authorized"])
                return d
        return None

    def list_rfid_cards(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM rfid_cards ORDER BY id ASC").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["authorized"] = bool(d["authorized"])
                out.append(d)
            return out

    def upsert_rfid_card(
        self,
        uid: str,
        name_kk: str,
        role_kk: str = "Оқушы",
        grade: str = "10-А",
        authorized: bool = True,
    ) -> tuple[bool, str]:
        norm_uid = self.normalize_uid(uid)
        name_kk = (name_kk or "").strip()
        if len(norm_uid) < 5:
            return False, "RFID UID кодын дұрыс енгізіңіз (мысалы: 44 12 4E 7B)"
        if not name_kk:
            return False, "Карта атауын немесе иесін енгізіңіз"

        tr_map = str.maketrans(
            {
                "Ә": "A", "ә": "a", "І": "I", "і": "i", "Ң": "N", "ң": "n",
                "Ғ": "G", "ғ": "g", "Ү": "U", "ү": "u", "Ұ": "U", "ұ": "u",
                "Қ": "Q", "қ": "q", "Ө": "O", "ө": "o", "Һ": "H", "һ": "h",
                "А": "A", "а": "a", "Б": "B", "б": "b", "В": "V", "в": "v",
                "Г": "G", "г": "g", "Д": "D", "д": "d", "Е": "E", "е": "e",
                "Ж": "Zh", "ж": "zh", "З": "Z", "з": "z", "И": "I", "и": "i",
                "Й": "Y", "й": "y", "К": "K", "к": "k", "Л": "L", "л": "l",
                "М": "M", "м": "m", "Н": "N", "н": "n", "О": "O", "о": "o",
                "П": "P", "п": "p", "Р": "R", "р": "r", "С": "S", "с": "s",
                "Т": "T", "т": "t", "У": "U", "у": "u", "Ф": "F", "ф": "f",
                "Х": "Kh", "х": "kh", "Ц": "Ts", "ц": "ts", "Ч": "Ch", "ч": "ch",
                "Ш": "Sh", "ш": "sh", "Ы": "Y", "ы": "y", "Э": "E", "э": "e",
                "Ю": "Yu", "ю": "yu", "Я": "Ya", "я": "ya",
            }
        )
        name_ascii = re.sub(r"[^A-Za-z0-9 _\-]", "", name_kk.translate(tr_map)).strip() or "KARTA"
        now_str = time.strftime("%Y-%m-%d %H:%M:%S")
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO rfid_cards (uid, name_kk, name_ascii, role_kk, grade, authorized, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(uid) DO UPDATE SET
                    name_kk = excluded.name_kk,
                    name_ascii = excluded.name_ascii,
                    role_kk = excluded.role_kk,
                    grade = excluded.grade,
                    authorized = excluded.authorized
                """,
                (norm_uid, name_kk, name_ascii[:16], role_kk.strip() or "Оқушы", grade.strip() or "—", int(authorized), now_str),
            )
            conn.commit()
        return True, f"RFID карта сақталды: {name_kk} ({norm_uid})"

    def delete_rfid_card(self, card_id: int) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM rfid_cards WHERE id = ?", (int(card_id),))
            conn.commit()

    # ---------------- Face ID Registry ----------------

    def list_faces(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT * FROM face_profiles ORDER BY id ASC").fetchall()
            return [dict(r) for r in rows]

    def upsert_face(
        self,
        person_key: str,
        name_kk: str,
        role_kk: str,
        gender: str,
        photo_path: str,
    ) -> dict[str, Any]:
        now_str = time.strftime("%Y-%m-%d %H:%M:%S")
        gender = "f" if gender == "f" else "m"
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO face_profiles (person_key, name_kk, role_kk, gender, photo_path, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(person_key) DO UPDATE SET
                    name_kk = excluded.name_kk,
                    role_kk = excluded.role_kk,
                    gender = excluded.gender,
                    photo_path = excluded.photo_path
                """,
                (person_key, name_kk, role_kk, gender, photo_path, now_str),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM face_profiles WHERE person_key = ?", (person_key,)).fetchone()
            return dict(row)

    def delete_face(self, face_id: int) -> Optional[str]:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT photo_path FROM face_profiles WHERE id = ?", (int(face_id),)).fetchone()
            conn.execute("DELETE FROM face_profiles WHERE id = ?", (int(face_id),))
            conn.commit()
            return row["photo_path"] if row else None

    # ---------------- Event Logs & Settings ----------------

    def add_log(
        self,
        source: str,
        event_type: str,
        title: str,
        detail: str = "",
        level: str = "info",
    ) -> None:
        now_str = time.strftime("%H:%M:%S")
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO event_logs (source, event_type, title, detail, level, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (source, event_type, title[:180], detail[:400], level, now_str),
            )
            conn.execute(
                "DELETE FROM event_logs WHERE id NOT IN (SELECT id FROM event_logs ORDER BY id DESC LIMIT 500)"
            )
            conn.commit()

    def list_logs(self, limit: int = 40) -> list[dict[str, Any]]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM event_logs ORDER BY id DESC LIMIT ?", (int(limit),)
            ).fetchall()
            return [dict(r) for r in rows]

    def clear_logs(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("DELETE FROM event_logs")
            conn.commit()

    def get_settings(self) -> dict[str, str]:
        with self._lock, self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM system_settings").fetchall()
            return {r["key"]: r["value"] for r in rows}

    def set_setting(self, key: str, value: str) -> None:
        with self._lock, self._connect() as conn:
            conn.execute(
                """
                INSERT INTO system_settings (key, value) VALUES (?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value
                """,
                (str(key), str(value)),
            )
            conn.commit()

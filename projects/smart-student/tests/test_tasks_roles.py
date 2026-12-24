"""10-апта (tasks кестесі, басымдық, мерзімдер, жоспар) және 11-апта (users, рөлдер, оқытушы) тексерістері."""

import json
import sqlite3
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from utils import data_manager as dm
from utils import task_board as tb
from utils import vault

TODAY = date(2026, 10, 28)


def task(task_id, deadline=None, priority="Орташа", completed=False, **extra):
    return {"id": task_id, "title": f"Тапсырма {task_id}", "subject": "Python", "priority": priority,
            "deadline": deadline.isoformat() if deadline else "—", "completed": completed, **extra}


class TaskBoardTests(unittest.TestCase):
    def test_priority_values_and_legacy_alias(self):
        self.assertEqual(tb.PRIORITIES, ("Жоғары", "Орташа", "Төмен"))
        self.assertEqual(tb.normalize_priority("Орта"), "Орташа")
        self.assertEqual(tb.normalize_priority("high"), "Жоғары")
        self.assertEqual(tb.normalize_priority("бірдеңе"), "Орташа")

    def test_strict_ddmmyyyy_validation(self):
        self.assertEqual(tb.parse_ddmmyyyy("05.01.2026"), date(2026, 1, 5))
        for bad in ("5.1.2026", "2026-01-05", "05/01/2026", "05.01.26", "31.02.2026", "", "abc"):
            with self.assertRaises(ValueError, msg=bad):
                tb.parse_ddmmyyyy(bad)

    def test_high_priority_first_then_nearest_deadline(self):
        tasks = [task(1, TODAY + timedelta(days=1), "Төмен"),
                 task(2, TODAY + timedelta(days=5), "Жоғары"),
                 task(3, TODAY + timedelta(days=2), "Жоғары"),
                 task(4, None, "Орташа")]
        self.assertEqual([t["id"] for t in tb.sort_by_priority(tasks)], [3, 2, 4, 1])

    def test_states_today_tomorrow_overdue_week(self):
        cases = {-3: "overdue", 0: "today", 1: "tomorrow", 4: "week", 7: "week", 8: "later"}
        for offset, expected in cases.items():
            self.assertEqual(tb.task_state(task(1, TODAY + timedelta(days=offset)), TODAY), expected)
        self.assertEqual(tb.task_state(task(1), TODAY), "undated")
        self.assertEqual(tb.task_state(task(1, TODAY - timedelta(days=9), completed=True), TODAY), "done")

    def test_sections_put_overdue_apart(self):
        tasks = [task(1, TODAY - timedelta(days=2), "Төмен"), task(2, TODAY, "Жоғары"),
                 task(3, TODAY - timedelta(days=1), completed=True, completed_at=TODAY.isoformat())]
        sections = tb.split_sections(tasks, TODAY)
        self.assertEqual([t["id"] for t in sections["overdue"]], [1])
        self.assertEqual([t["id"] for t in sections["active"]], [2])
        self.assertEqual([t["id"] for t in sections["done"]], [3])

    def test_today_and_weekly_plan(self):
        tasks = [task(1, TODAY, "Төмен"), task(2, TODAY, "Жоғары"),
                 task(3, TODAY, completed=True, completed_at=TODAY.isoformat()),
                 task(4, TODAY + timedelta(days=1)), task(5, TODAY + timedelta(days=7)),
                 task(6, TODAY + timedelta(days=8)), task(7, TODAY - timedelta(days=1))]
        plan = tb.build_plan(tasks, TODAY)
        self.assertEqual([t["id"] for t in plan["today"]], [2, 1])           # жоғары басымдық бірінші
        self.assertEqual([t["id"] for t in plan["overdue"]], [7])
        self.assertEqual([t["id"] for t in plan["tomorrow"]], [4])
        self.assertEqual(len(plan["week"]), 7)
        self.assertEqual(plan["week"][0]["date"], TODAY + timedelta(days=1))
        self.assertEqual(plan["week"][-1]["date"], TODAY + timedelta(days=7))
        self.assertEqual(plan["week_total"], 2)                              # 8-күн аптаға кірмейді
        self.assertEqual((plan["today_finished"], plan["today_planned"]), (1, 3))


class DatabaseCase(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_dir, self.old_db = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm._key_cache.clear()
        dm.set_current_user(None)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.old_dir, self.old_db
        dm._key_cache.clear()
        self.temp.cleanup()

    def columns(self, table):
        with sqlite3.connect(dm.DB_PATH) as db:
            return {row[1] for row in db.execute(f"PRAGMA table_info({table})")}


class TasksTableTests(DatabaseCase):
    def test_tasks_table_has_priority_column_with_allowed_values_only(self):
        user = dm.register_user("Айгерім Сапарова", "a@example.com", "secret1")
        self.assertTrue({"priority", "deadline", "completed", "assigned_by", "payload"}
                        <= self.columns("tasks"))
        with sqlite3.connect(dm.DB_PATH) as db, self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO tasks (user_id, id, priority, payload) VALUES (?, 99, 'Шұғыл', 'x')",
                       (user,))

    def test_add_normalizes_priority_and_sql_orders_high_first(self):
        user = dm.register_user("Айгерім", "a@example.com", "secret1")
        dm.set_current_user(user)
        dm.add_task("Төмен жұмыс", "Python", (TODAY + timedelta(days=1)).isoformat(), "Төмен")
        dm.add_task("Ескі мән", "Python", (TODAY + timedelta(days=3)).isoformat(), "Орта")
        dm.add_task("Шұғыл жұмыс", "Python", (TODAY + timedelta(days=6)).isoformat(), "Жоғары")
        self.assertEqual([t["priority"] for t in dm.load_tasks()], ["Төмен", "Орташа", "Жоғары"])
        self.assertEqual([t["title"] for t in dm.load_tasks_by_priority()],
                         ["Шұғыл жұмыс", "Ескі мән", "Төмен жұмыс"])

    def test_due_today_and_overdue_queries_use_the_table(self):
        user = dm.register_user("Айгерім", "a@example.com", "secret1")
        dm.set_current_user(user)
        today = date.today()
        dm.add_task("Бүгін", "Python", today.isoformat(), "Орташа")
        dm.add_task("Кеше", "Python", (today - timedelta(days=1)).isoformat(), "Жоғары")
        dm.add_task("Бүгін орындалған", "Python", today.isoformat(), "Жоғары", completed=True)
        self.assertEqual([t["title"] for t in dm.tasks_due_on()], ["Бүгін"])
        self.assertEqual([t["title"] for t in dm.overdue_tasks()], ["Кеше"])

    def test_task_content_is_encrypted_in_the_table(self):
        user = dm.register_user("Айгерім", "a@example.com", "secret1")
        dm.set_current_user(user)
        dm.add_task("Құпия тақырып", "Құпия пән", "—", "Жоғары", note="құпия ескертпе")
        raw = dm.DB_PATH.read_bytes()
        for secret in ("Құпия тақырып", "Құпия пән", "құпия ескертпе", "Айгерім"):
            self.assertNotIn(secret.encode(), raw)
        self.assertEqual(dm.load_tasks()[0]["note"], "құпия ескертпе")

    def test_legacy_task_documents_are_migrated_once_with_backup(self):
        user = dm.register_user("Ескі", "old@example.com", "secret1")
        legacy = [task(1, TODAY, "Орта"), task(2, None, "Жоғары", completed=True,
                                                completed_at=TODAY.isoformat())]
        with sqlite3.connect(dm.DB_PATH) as db:
            db.execute("DELETE FROM tasks")
            db.execute("INSERT INTO user_documents (user_id, kind, payload) VALUES (?, 'tasks', ?)",
                       (user, dm._seal(user, "tasks", legacy)))
        self.assertEqual(dm.migrate_task_documents(), 2)
        self.assertEqual(dm.migrate_task_documents(), 0)
        backups = list((dm.DATA_DIR / "backups").glob("smartstudent-before-tasks-table-*.db"))
        self.assertEqual(len(backups), 1)
        dm.set_current_user(user)
        tasks = dm.load_tasks()
        self.assertEqual([t["priority"] for t in tasks], ["Орташа", "Жоғары"])
        self.assertEqual(tasks[1]["deadline"], "—")
        self.assertTrue(tasks[1]["completed"])


class RolesTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        self.student = dm.register_user("Айгерім Сапарова", "aigerim@example.com", "secret1")
        self.other = dm.register_user("Ерлан Бектұров", "erlan@example.com", "secret2")
        self.teacher = dm.register_user("Әлиева Айгүл", "aliyeva@example.com", "secret3", role="teacher")

    def test_users_table_columns_and_encrypted_fullname(self):
        self.assertTrue({"id", "fullname", "email", "password_hash", "role"} <= self.columns("users"))
        with sqlite3.connect(dm.DB_PATH) as db:
            role, fullname = db.execute("SELECT role, fullname FROM users WHERE id = ?",
                                        (self.teacher,)).fetchone()
        self.assertEqual(role, "teacher")
        self.assertTrue(fullname.startswith(vault.PREFIX))
        dm.set_current_user(self.teacher)
        self.assertEqual(dm.current_fullname(), "Әлиева Айгүл")
        self.assertEqual(dm.ROLE_LABELS[dm.current_role()], "Оқытушы")

    def test_registration_validation_and_duplicate_email(self):
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "AIGERIM@example.com", "secret9")    # бір email екі рет
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "aigerim@example.com", "secret9", role="teacher")
        with self.assertRaises(ValueError):
            dm.register_user("", "x@example.com", "secret9")
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "қате-пошта", "secret9")
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "y@example.com", "123")

    def test_login_checks_database_and_role(self):
        self.assertEqual(dm.authenticate_user("aigerim@example.com", "secret1"), self.student)
        self.assertIsNone(dm.authenticate_user("aigerim@example.com", "wrong"))
        self.assertIsNone(dm.authenticate_user("aliyeva@example.com", "secret3"))   # рөлі сай емес
        self.assertEqual(dm.authenticate_user("aliyeva@example.com", "secret3", role="teacher"),
                         self.teacher)
        with sqlite3.connect(dm.DB_PATH) as db:
            self.assertIsNotNone(db.execute("SELECT last_login_at FROM users WHERE id = ?",
                                            (self.teacher,)).fetchone()[0])

    def test_student_sees_only_own_tasks_and_cannot_use_teacher_tools(self):
        dm.set_current_user(self.other)
        dm.add_task("Ерланның жұмысы", "Python", "—", "Жоғары")
        dm.set_current_user(self.student)
        dm.add_task("Айгерімнің жұмысы", "Python", "—", "Төмен")
        self.assertEqual([t["title"] for t in dm.load_tasks()], ["Айгерімнің жұмысы"])
        for call in (lambda: dm.search_students(), lambda: dm.student_tasks(self.other),
                     lambda: dm.assign_task(self.other, "x", "Python", "", "Жоғары"),
                     lambda: dm.teacher_overview()):
            with self.assertRaises(PermissionError):
                call()

    def test_teacher_assigns_edits_reassigns_and_deletes(self):
        dm.set_current_user(self.teacher)
        due = (date.today() + timedelta(days=2)).strftime("%d.%m.%Y")
        created = dm.assign_task(self.student, "SQL сұраныстары", "Мәліметтер қоры", due, "Жоғары",
                                 "JOIN қолданыңыз")
        with self.assertRaises(ValueError):
            dm.assign_task(self.student, "", "Python", due, "Жоғары")             # бос атау
        with self.assertRaises(ValueError):
            dm.assign_task(self.student, "x", "Python", "2026-10-30", "Жоғары")   # формат қате
        with self.assertRaises(ValueError):
            dm.assign_task(self.student, "x", "Python", due, "Шұғыл")              # басымдық қате

        dm.set_current_user(self.student)
        mine = dm.load_tasks()
        self.assertEqual(mine[0]["assigned_by_name"], "Әлиева Айгүл")
        with self.assertRaises(ValueError):                                     # студент өзгерте алмайды
            dm.update_task(created["id"], title="өзгерттім")
        with self.assertRaises(ValueError):
            dm.delete_task(created["id"])
        dm.complete_task(created["id"])                                         # бірақ орындай алады
        self.assertTrue(dm.load_tasks()[0]["completed"])

        dm.set_current_user(self.teacher)
        dm.update_assigned_task(self.student, created["id"], "SQL JOIN", "Мәліметтер қоры", due,
                                "Орташа")
        self.assertEqual(dm.student_tasks(self.student)[0]["title"], "SQL JOIN")
        moved = dm.update_assigned_task(self.student, created["id"], "SQL JOIN", "Мәліметтер қоры",
                                        due, "Орташа", new_student_id=self.other)
        self.assertEqual(moved["user_id"], self.other)
        self.assertEqual(dm.student_tasks(self.student), [])
        self.assertEqual(dm.student_tasks(self.other)[0]["title"], "SQL JOIN")
        self.assertFalse(dm.student_tasks(self.other)[0]["completed"])          # жаңа студентке — жаңадан
        self.assertEqual(dm.teacher_overview()["assigned"], 1)
        dm.delete_assigned_task(self.other, moved["id"])
        self.assertEqual(dm.student_tasks(self.other), [])

    def test_teacher_cannot_edit_students_own_tasks(self):
        dm.set_current_user(self.student)
        own = dm.add_task("Өз жұмысым", "Python", "—", "Төмен")
        dm.set_current_user(self.teacher)
        with self.assertRaises(PermissionError):
            dm.update_assigned_task(self.student, own["id"], "x", "Python", "", "Жоғары")
        with self.assertRaises(PermissionError):
            dm.delete_assigned_task(self.student, own["id"])

    def test_teacher_searches_students_by_name_case_insensitively(self):
        dm.set_current_user(self.teacher)
        self.assertEqual([s["name"] for s in dm.search_students()],
                         ["Айгерім Сапарова", "Ерлан Бектұров"])
        self.assertEqual([s["name"] for s in dm.search_students("айгерім")], ["Айгерім Сапарова"])
        self.assertEqual([s["name"] for s in dm.search_students("БЕКТҰР")], ["Ерлан Бектұров"])
        self.assertEqual(dm.search_students("жоқ адам"), [])
        dm.assign_task(self.student, "Кешіккен", "Python",
                       (date.today() - timedelta(days=1)).strftime("%d.%m.%Y"), "Жоғары")
        found = dm.search_students("Айгерім")[0]
        self.assertEqual((found["total"], found["overdue"]), (1, 1))

    def test_logout_ends_session(self):
        dm.set_current_user(self.student)
        dm.set_current_user(None)
        with self.assertRaises(RuntimeError):
            dm.load_tasks()

    def test_readable_export_has_no_fullname_or_task_titles_leak_into_db(self):
        dm.set_current_user(self.teacher)
        dm.assign_task(self.student, "Құпия тапсырма", "Python", "", "Жоғары")
        raw = dm.DB_PATH.read_bytes()
        for secret in ("Айгерім", "Әлиева", "Құпия тапсырма"):
            self.assertNotIn(secret.encode(), raw)
        exported = json.loads((dm.DATA_DIR / "student.json").read_text(encoding="utf-8"))
        self.assertNotIn("Құпия тапсырма", json.dumps(exported, ensure_ascii=False))


if __name__ == "__main__":
    unittest.main()

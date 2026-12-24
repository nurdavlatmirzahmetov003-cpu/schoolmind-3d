"""Аккаунттар мен жеке оқу мәліметтеріне арналған интеграциялық тексеріс."""

import json
import tempfile
import unittest
from pathlib import Path

from utils import data_manager as dm


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_dir, self.old_db = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm.set_current_user(None)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.old_dir, self.old_db
        self.temp.cleanup()

    def test_registration_login_and_isolation(self):
        first = dm.register_user("Бірінші студент", "FIRST@example.com", "secret1")
        self.assertEqual(dm.authenticate_user("first@EXAMPLE.com", "secret1"), first)
        self.assertIsNone(dm.authenticate_user("first@example.com", "wrong"))
        with self.assertRaises(ValueError):
            dm.register_user("Тағы біреу", "first@example.com", "secret2")
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "bad-email", "secret2")
        with self.assertRaises(ValueError):
            dm.register_user("Біреу", "a@example.com", "short")

        dm.set_current_user(first)
        dm.add_task("Жеке жұмыс", "Python", "2026-10-01", "Орта")
        student = dm.load_student()
        student["scores"]["Python"] = 9.5
        dm.save_student(student)

        second = dm.register_user("Екінші студент", "second@example.com", "secret2")
        dm.set_current_user(second)
        self.assertEqual(dm.load_tasks(), [])
        self.assertEqual(dm.load_student()["scores"], {})
        dm.add_task("Өз жұмысы", "Math", "—", "Төмен")

        dm.set_current_user(first)
        self.assertEqual(dm.load_tasks()[0]["title"], "Жеке жұмыс")
        self.assertEqual(dm.load_student()["scores"]["Python"], 9.5)
        dm.change_password("secret1", "newsecret")
        self.assertIsNone(dm.authenticate_user("first@example.com", "secret1"))
        self.assertEqual(dm.authenticate_user("first@example.com", "newsecret"), first)
        dm.set_current_user(None)
        with self.assertRaises(RuntimeError):
            dm.load_tasks()

    def test_first_account_imports_existing_json_only_once(self):
        (dm.DATA_DIR / "student.json").write_text(
            json.dumps({"name": "Ескі", "group": "A1", "major": "IT", "xp": 40,
                        "scores": {"Python": 8.0}}), encoding="utf-8")
        (dm.DATA_DIR / "tasks.json").write_text(
            json.dumps([{"id": 7, "title": "Ескі жұмыс", "completed": False}]),
            encoding="utf-8")
        first = dm.register_user("Жаңа ат", "first@example.com", "secret1")
        dm.set_current_user(first)
        self.assertEqual(dm.load_student()["name"], "Жаңа ат")
        self.assertEqual(dm.load_student()["xp"], 40)
        self.assertEqual(dm.load_student()["scores"]["Python"], 80)
        self.assertEqual(dm.load_tasks()[0]["id"], 7)
        second = dm.register_user("Екінші", "second@example.com", "secret2")
        dm.set_current_user(second)
        self.assertEqual(dm.load_tasks(), [])
        self.assertEqual(dm.load_student()["xp"], 0)

    def test_demo_has_sample_data_and_resets_without_touching_real_account(self):
        real = dm.register_user("Нақты студент", "real@example.com", "secret1")
        demo = dm.prepare_demo_user()
        dm.set_current_user(demo)
        self.assertTrue(dm.is_demo_user())
        self.assertTrue(70 <= dm.calculate_average_score() <= 100)
        self.assertTrue(all(70 <= value <= 100 for value in dm.load_student()["scores"].values()))
        self.assertEqual(sum(len(day) for day in dm.load_lessons()["days"].values()), 21)
        demo_count = len(dm.load_tasks())
        self.assertGreater(demo_count, 20)
        dm.add_task("Уақытша", "Демо", "—", "Төмен")
        self.assertEqual(len(dm.load_tasks()), demo_count + 1)
        self.assertEqual(dm.prepare_demo_user(), demo)
        self.assertEqual(len(dm.load_tasks()), demo_count)
        self.assertIsNone(dm.authenticate_user(dm.DEMO_EMAIL, "anything"))
        dm.set_current_user(real)
        self.assertFalse(dm.is_demo_user())
        self.assertEqual(dm.load_tasks(), [])

    def test_readable_student_json_tracks_accounts_and_changes(self):
        first = dm.register_user("Бірінші", "first@example.com", "secret1")
        dm.register_user("Екінші", "second@example.com", "secret2")
        dm.set_current_user(first)
        student = dm.load_student()
        student["group"] = "IT-2"
        dm.save_student(student)
        lessons = dm.load_lessons()
        lessons["days"]["Дүйсенбі"].append(
            {"time": "09:00", "end": "10:00", "subject": "Python", "room": "101"})
        dm.save_lessons(lessons)

        raw = (dm.DATA_DIR / "student.json").read_text(encoding="utf-8")
        exported = json.loads(raw)
        self.assertEqual(len(exported["students"]), 2)
        self.assertEqual(exported["students"][0]["email"], "first@example.com")
        self.assertEqual(exported["students"][0]["group"], "IT-2")
        self.assertNotIn("profiles", exported)       # толық құжаттар JSON-ға жазылмайды
        self.assertNotIn("Дүйсенбі", raw)             # кесте тек шифрланған дерекқорда
        self.assertNotIn("secret1", raw)
        self.assertNotIn("password_hash", raw)


if __name__ == "__main__":
    unittest.main()

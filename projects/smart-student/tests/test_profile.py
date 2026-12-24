"""«Студент туралы» беті: жеке профиль, PIN-код және құпиялылық."""

import json
import sqlite3
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

from utils import data_manager as dm
from utils.profile import (PROFILE_SECTIONS, compute_age, field_keys, iin_is_valid, mask_value,
                           sample_profile, surname_forms, validate_profile)


class ProfileSchemaTests(unittest.TestCase):
    def test_sample_profile_fills_every_field_and_is_stable(self):
        student = {"name": "Айдана Сапар", "group": "IT-2 2309", "major": "Information Technology"}
        profile = sample_profile(7, student, "a@example.com")
        for key in field_keys(editable_only=True):
            self.assertIn(key, profile, key)
            self.assertTrue(str(profile[key]).strip(), f"{key} бос")
        self.assertEqual(profile["first_name"], "Айдана")
        self.assertEqual(profile["last_name"], "Сапар")
        self.assertTrue(profile["is_sample"])
        self.assertEqual(profile, sample_profile(7, student, "a@example.com"))  # тұрақты
        self.assertNotEqual(profile["iin"], sample_profile(8, student, "a@example.com")["iin"])

    def test_sample_iin_is_valid_and_matches_birth_date(self):
        for user_id in range(1, 40):
            profile = sample_profile(user_id, {"name": "А Б"}, "x@example.com")
            self.assertTrue(iin_is_valid(profile["iin"]), profile["iin"])
            born = date.fromisoformat(profile["birth_date"])
            self.assertTrue(profile["iin"].startswith(f"{born:%y%m%d}"))
            self.assertIn(profile["iin"][6], "56")  # 2000-жылдар
        self.assertFalse(iin_is_valid("123456789012"))
        self.assertFalse(iin_is_valid("12345"))

    def test_age_and_masking(self):
        self.assertEqual(compute_age("2005-04-12", date(2026, 4, 11)), 20)
        self.assertEqual(compute_age("2005-04-12", date(2026, 4, 12)), 21)
        self.assertIsNone(compute_age("қате"))
        self.assertEqual(mask_value("050412512345"), "•••• 2345")
        self.assertEqual(mask_value(""), "—")

    def test_validation(self):
        clean, errors = validate_profile({
            "last_name": "", "first_name": "Аян", "birth_date": "12.04.2005",
            "iin": "0504 1251 2345", "phone": "+7 705 555 01 23", "gender": "Ер"})
        self.assertEqual(clean["birth_date"], "2005-04-12")
        self.assertEqual(clean["iin"], "050412512345")
        self.assertEqual(list(errors), ["last_name"])
        _, errors = validate_profile({"last_name": "А", "first_name": "Б",
                                      "iin": "123", "phone": "12", "gender": "???",
                                      "birth_date": "99.99.2005"})
        self.assertEqual(set(errors), {"iin", "phone", "gender", "birth_date"})
        _, errors = validate_profile({"last_name": "А", "first_name": "Б",
                                      "birth_date": "01.01.2999"})
        self.assertIn("birth_date", errors)

    def test_parent_surnames_follow_gender_forms(self):
        self.assertEqual(surname_forms("Сапарова"), ("Сапаров", "Сапарова"))
        self.assertEqual(surname_forms("Омаров"), ("Омаров", "Омарова"))
        self.assertEqual(surname_forms("Myrza"), ("Myrza", "Myrza"))
        profile = sample_profile(3, {"name": "Айдана Сапарова"}, "x@example.com")
        self.assertTrue(profile["father_name"].endswith("Сапаров"))
        self.assertTrue(profile["mother_name"].endswith("Сапарова"))

    def test_every_section_has_unique_keys(self):
        keys = list(field_keys())
        self.assertEqual(len(keys), len(set(keys)))
        self.assertEqual({s["column"] for s in PROFILE_SECTIONS}, {0, 1})


class PinTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_dir, self.old_db = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm.set_current_user(None)
        self.user = dm.register_user("Дана Қайрат", "dana@example.com", "secret1")
        dm.set_current_user(self.user)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.old_dir, self.old_db
        self.temp.cleanup()

    def test_pin_setup_requires_password_and_rejects_weak_codes(self):
        self.assertFalse(dm.has_pin())
        with self.assertRaises(ValueError):
            dm.set_pin("4827")                      # құпиясөзсіз
        with self.assertRaises(ValueError):
            dm.set_pin("4827", "wrong-password")
        for weak in ("1111", "1234", "0000", "4321"):
            with self.assertRaises(ValueError):
                dm.set_pin(weak, "secret1")
        for bad in ("12", "12345", "abcd", ""):
            with self.assertRaises(ValueError):
                dm.set_pin(bad, "secret1")
        dm.set_pin("4827", "secret1")
        self.assertTrue(dm.has_pin())
        self.assertTrue(dm.verify_pin("4827"))
        self.assertFalse(dm.verify_pin("4828"))

    def test_pin_is_hashed_not_stored_in_plain_text(self):
        dm.set_pin("4827", "secret1")
        with sqlite3.connect(dm.DB_PATH) as db:
            salt, digest = db.execute("SELECT pin_salt, pin_hash FROM users WHERE id = ?",
                                      (self.user,)).fetchone()
        self.assertEqual(len(salt), 16)
        self.assertNotIn(b"4827", digest)

    def test_lockout_after_five_failures_and_persistence(self):
        dm.set_pin("4827", "secret1")
        for _ in range(4):
            self.assertFalse(dm.verify_pin("0001"))
        self.assertEqual(dm.pin_status()["attempts_left"], 1)
        with self.assertRaises(dm.PinLockedError) as caught:
            dm.verify_pin("0002")
        self.assertGreaterEqual(caught.exception.seconds, 29)
        # бұғат кезінде дұрыс PIN де өтпейді
        with self.assertRaises(dm.PinLockedError):
            dm.verify_pin("4827")
        self.assertGreater(dm.pin_status()["locked_for"], 0)
        # уақыт өткен соң дұрыс PIN қайта жұмыс істейді және санағыш нөлденеді
        with patch("utils.data_manager.time.time", return_value=dm.time.time() + 31):
            self.assertTrue(dm.verify_pin("4827"))
        self.assertEqual(dm.pin_status()["failed"], 0)

    def test_profile_is_created_lazily_and_updates_student(self):
        self.assertIsNone(dm._load_document("profile"))
        profile = dm.load_profile()
        self.assertTrue(profile["is_sample"])
        self.assertEqual(profile["first_name"], "Дана")
        updated = dm.update_profile({"first_name": "Дәнеш", "last_name": "Қайратов",
                                     "group": "IT-3 2401", "phone": "+7 701 555 01 11"})
        self.assertFalse(updated["is_sample"])
        self.assertEqual(dm.load_student()["name"], "Дәнеш Қайратов")
        self.assertEqual(dm.load_student()["group"], "IT-3 2401")
        self.assertEqual(dm.load_lessons()["group"], "IT-3 2401")

    def test_profiles_are_isolated_and_hidden_from_readable_exports(self):
        mine = dm.load_profile()
        other = dm.register_user("Өмір Бек", "omir@example.com", "secret2")
        dm.set_current_user(other)
        self.assertNotEqual(dm.load_profile()["iin"], mine["iin"])
        dm.set_current_user(self.user)
        dm.add_task("Жұмыс", "Python", "—", "Орта")

        exported = (dm.DATA_DIR / "student.json").read_text(encoding="utf-8")
        self.assertNotIn(mine["iin"], exported)
        self.assertNotIn(mine["id_number"], exported)
        self.assertNotIn(mine["phone"], exported)
        self.assertNotIn("pin_hash", exported)
        self.assertNotIn("profiles", json.loads(exported))
        self.assertNotIn(mine["iin"], dm.export_students_csv().read_text(encoding="utf-8-sig"))
        self.assertEqual(len(dm.list_students()), 2)  # студенттер тізімі бұрынғыдай

    def test_demo_has_fixed_pin_and_sample_profile(self):
        demo = dm.prepare_demo_user()
        dm.set_current_user(demo)
        self.assertTrue(dm.has_pin())
        self.assertTrue(dm.verify_pin(dm.DEMO_PIN))
        self.assertTrue(dm.load_profile()["is_sample"])
        dm.set_pin("4827")  # демода құпиясөз керек емес
        self.assertTrue(dm.verify_pin("4827"))
        dm.prepare_demo_user()  # қайта кіргенде PIN 1234-ке қайтады
        self.assertTrue(dm.verify_pin(dm.DEMO_PIN))


if __name__ == "__main__":
    unittest.main()

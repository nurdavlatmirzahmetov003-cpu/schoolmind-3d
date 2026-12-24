"""Дерекқорды шифрлау (AES-256-GCM): құпиялылық, тұтастық, көшіру, кілт жоғалуы."""

import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from utils import data_manager as dm
from utils import vault


class VaultPrimitiveTests(unittest.TestCase):
    def test_roundtrip_and_randomised_ciphertext(self):
        key = vault.AESGCM.generate_key(bit_length=256)
        first = vault.encrypt(key, "Құпия мәтін", "1:student")
        second = vault.encrypt(key, "Құпия мәтін", "1:student")
        self.assertTrue(first.startswith(vault.PREFIX))
        self.assertNotEqual(first, second)                      # әр жолы жаңа nonce
        self.assertNotIn("Құпия", first)
        self.assertEqual(vault.decrypt(key, first, "1:student"), "Құпия мәтін")

    def test_tamper_wrong_context_and_wrong_key_are_rejected(self):
        key = vault.AESGCM.generate_key(bit_length=256)
        token = vault.encrypt(key, "деректер", "1:student")
        flipped = token[:-3] + ("AAA" if not token.endswith("AAA") else "BBB")
        with self.assertRaises(vault.VaultError):
            vault.decrypt(key, flipped, "1:student")            # өзгертілген жазба
        with self.assertRaises(vault.VaultError):
            vault.decrypt(key, token, "2:student")              # басқа студенттің жолы
        with self.assertRaises(vault.VaultError):
            vault.decrypt(key, token, "1:tasks")                # басқа құжат түрі
        with self.assertRaises(vault.VaultError):
            vault.decrypt(vault.AESGCM.generate_key(bit_length=256), token, "1:student")


class EncryptedStorageTests(unittest.TestCase):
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

    def rows(self):
        with sqlite3.connect(dm.DB_PATH) as db:
            return db.execute("SELECT user_id, kind, payload FROM user_documents").fetchall()

    def test_every_document_is_encrypted_and_plaintext_is_absent_from_file(self):
        user = dm.register_user("Айгерім Сапарова", "aigerim@example.com", "secret1")
        dm.set_current_user(user)
        dm.add_task("Құпия тапсырма атауы", "Python", "—", "Орта")
        student = dm.load_student()
        student["scores"] = {"Секретті пән": 91}
        dm.save_student(student)
        dm.load_profile()

        rows = self.rows()
        self.assertEqual({kind for _, kind, _ in rows},
                         {"student", "lessons", "achievements", "settings", "profile"})
        self.assertTrue(all(payload.startswith(vault.PREFIX) for _, _, payload in rows))
        with sqlite3.connect(dm.DB_PATH) as db:  # тапсырмалар жеке кестеде, мазмұны шифрланған
            task_rows = db.execute("SELECT payload FROM tasks").fetchall()
        self.assertEqual(len(task_rows), 1)
        self.assertTrue(task_rows[0][0].startswith(vault.PREFIX))
        raw = dm.DB_PATH.read_bytes()
        for secret in ("Құпия тапсырма атауы".encode(), "Секретті пән".encode(),
                       "Айгерім".encode(), "Сапарова".encode()):
            self.assertNotIn(secret, raw)
        self.assertEqual(dm.load_tasks()[0]["title"], "Құпия тапсырма атауы")   # ал қолданбада оқылады
        self.assertEqual(dm.load_student()["scores"]["Секретті пән"], 91)

    def test_tampered_row_and_swapped_row_fail_to_open(self):
        first = dm.register_user("Бірінші", "first@example.com", "secret1")
        second = dm.register_user("Екінші", "second@example.com", "secret2")
        payload = next(p for uid, kind, p in self.rows() if uid == first and kind == "student")
        with sqlite3.connect(dm.DB_PATH) as db:                 # біреу жолды көшіріп қойды
            db.execute("UPDATE user_documents SET payload = ? WHERE user_id = ? AND kind = 'student'",
                       (payload, second))
        dm.set_current_user(second)
        with self.assertRaises(vault.VaultError):
            dm.load_student()
        dm.set_current_user(first)
        self.assertEqual(dm.load_student()["name"], "Бірінші")

    def test_legacy_plaintext_database_is_migrated_with_backup(self):
        user = dm.register_user("Ескі студент", "old@example.com", "secret1")
        with sqlite3.connect(dm.DB_PATH) as db:                 # ескі нұсқаны модельдейміз
            db.execute("UPDATE user_documents SET payload = ? WHERE user_id = ? AND kind = 'student'",
                       (json.dumps({"name": "Ескі студент", "xp": 40, "scores": {"Math": 90},
                                    "score_scale": 100}, ensure_ascii=False), user))
        self.assertIn("Ескі студент".encode(), dm.DB_PATH.read_bytes())

        migrated = dm.encrypt_plaintext_documents()
        self.assertEqual(migrated, 1)
        self.assertEqual(dm.encrypt_plaintext_documents(), 0)   # қайта шақырғанда ештеңе істемейді
        self.assertNotIn("Ескі студент".encode(), dm.DB_PATH.read_bytes())
        self.assertEqual(len(list((dm.DATA_DIR / "backups").glob("smartstudent-before-encryption-*.db"))), 1)
        dm.set_current_user(user)
        self.assertEqual(dm.load_student()["xp"], 40)

    def test_missing_key_never_creates_a_new_one_over_encrypted_data(self):
        user = dm.register_user("Дана", "dana@example.com", "secret1")
        (dm.DATA_DIR / vault.KEY_FILE).unlink()
        dm._key_cache.clear()
        dm.set_current_user(user)
        with self.assertRaises(vault.VaultError):
            dm.load_student()
        self.assertFalse((dm.DATA_DIR / vault.KEY_FILE).exists())   # жаңа кілт жасалмады

    def test_overview_reports_encryption_status(self):
        dm.register_user("Бір", "one@example.com", "secret1")
        dm.prepare_demo_user()
        info = dm.database_overview()
        self.assertEqual(info["students"], 1)
        self.assertEqual(info["users"], 2)
        self.assertEqual(info["encrypted"], info["documents"])
        self.assertGreater(info["documents"], 0)
        self.assertEqual(info["cipher"], "AES-256-GCM")
        self.assertTrue(info["key_exists"])
        self.assertIn("user_documents", info["tables"])
        dm.set_current_user(dm.list_students()[0]["user_id"])
        cipher, readable = dm.encrypted_sample()
        self.assertTrue(cipher.startswith(vault.PREFIX))
        self.assertIn("Бір", readable)


if __name__ == "__main__":
    unittest.main()

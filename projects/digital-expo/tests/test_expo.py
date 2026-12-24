"""Деректер қоры мен форма тексерісінің тесттері:  python -m unittest discover tests"""
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtWidgets import QApplication, QMessageBox  # noqa: E402

from expo.database import Database, Project  # noqa: E402
from expo.dialogs import ProjectForm  # noqa: E402

app = QApplication.instance() or QApplication([])


def sample(**kw):
    d = dict(slug=None, title="Ақылды көпір", direction="robotics", authors="Тест Студент · ИНФ-31",
             goal="Көпірдегі жүктемені бақылау", description="Датчиктер көпірдің жағдайын өлшеп отырады",
             technologies="Arduino, датчиктер", result="Жұмыс істейтін макет", images=["media/x.jpg"])
    d.update(kw)
    return Project(**d)


class DatabaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Database(Path(self.tmp.name) / "t.db")

    def tearDown(self):
        self.db.conn.close()
        self.tmp.cleanup()

    def test_crud(self):
        pid = self.db.add(sample())
        self.assertEqual(self.db.count(), 1)
        p = self.db.get(pid)
        p.title = "Ақылды көпір 2.0"
        self.db.update(p)
        self.assertEqual(self.db.get(pid).title, "Ақылды көпір 2.0")
        self.db.delete(pid)
        self.assertIsNone(self.db.get(pid))

    def test_rating_average_and_cascade(self):
        pid = self.db.add(sample())
        for s in (5, 4, 3):
            avg, cnt = self.db.rate(pid, s)
        self.assertEqual((avg, cnt), (4.0, 3))
        self.assertEqual(self.db.get(pid).avg_rating, 4.0)
        with self.assertRaises(ValueError):
            self.db.rate(pid, 6)
        self.db.delete(pid)
        self.assertEqual(self.db.conn.execute("SELECT COUNT(*) FROM ratings").fetchone()[0], 0)

    def test_search_cyrillic_and_filters(self):
        self.db.add(sample(slug="a", title="Ақылды көпір"))
        self.db.add(sample(slug="b", title="SEZIM AI", direction="ai", authors="Нұрдәулет"))
        self.assertEqual(len(self.db.search("АҚЫЛДЫ")), 1)          # кириллица, регистрге тәуелсіз
        self.assertEqual(len(self.db.search("нұрдәулет")), 1)        # автор бойынша
        self.assertEqual(len(self.db.search("робототехника")), 1)    # бағыт атауы бойынша
        self.assertEqual(len(self.db.search(direction="ai")), 1)
        pid = self.db.search("sezim")[0].id
        self.db.set_favorite(pid, True)
        self.assertEqual([p.id for p in self.db.search(favorites_only=True)], [pid])


class FormValidationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Database(Path(self.tmp.name) / "t.db")
        QMessageBox.warning = staticmethod(lambda *a, **k: None)

    def tearDown(self):
        self.db.conn.close()
        self.tmp.cleanup()

    def test_empty_form_reports_errors(self):
        f = ProjectForm(self.db)
        errs = f._validate()
        self.assertGreaterEqual(len(errs), 8)
        self.assertTrue(f.title.property("error"))
        f._save()
        self.assertEqual(self.db.count(), 0)

    def test_bad_url_and_path(self):
        f = ProjectForm(self.db)
        f.url.setText("site.kz")
        f.apk_path.setText(r"Z:\no\such.apk")
        errs = " ".join(f._validate())
        self.assertIn("http", errs)
        self.assertIn("APK", errs)


if __name__ == "__main__":
    unittest.main()

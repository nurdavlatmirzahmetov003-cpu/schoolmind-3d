"""Platonus үлгісіндегі бағалау журналы: түс шкаласы, АБ 1/АБ 2, рейтинг, емтихан, қорытынды."""

import tempfile
import unittest
from datetime import date
from pathlib import Path

from utils import data_manager as dm
from utils import academics as ac

TODAY = date(2026, 10, 28)


class GradeBandTests(unittest.TestCase):
    def test_colour_bands_follow_platonus_scale(self):
        cases = {100: "green", 90: "green", 89.99: "orange", 80: "orange", 79.5: "blue", 70: "blue",
                 69: "yellow", 60: "yellow", 59.9: "red", 0: "red"}
        for score, key in cases.items():
            self.assertEqual(ac.grade_band(score)[0], key, score)
        self.assertEqual(ac.grade_band(None), ("none", "—"))

    def test_semester_bounds(self):
        self.assertEqual(ac.semester_bounds(TODAY),
                         (date(2026, 9, 1), date(2026, 10, 20), date(2026, 12, 15)))
        self.assertEqual(ac.semester_bounds(date(2027, 1, 10))[0], date(2026, 9, 1))
        self.assertEqual(ac.semester_bounds(date(2027, 3, 1))[0], date(2027, 1, 20))


class SubjectJournalTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = (dm.DATA_DIR, dm.DB_PATH)
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm.set_current_user(None)
        self.student = dm.register_user("Оқушы Әли", "student@example.com", "secret1")
        self.teacher = dm.register_user("Мұғалім Құралай", "teacher@example.com", "secret2", role="teacher")
        dm.set_current_user(self.student)
        lessons = dm.load_lessons()
        lessons["days"] = {day: [] for day in lessons["days"]}
        lessons["days"]["Дүйсенбі"] = [{"subject": "Python", "time": "09:00", "end": "10:00"}]
        dm.save_lessons(lessons)
        ac.ensure_practicals()
        self.tasks = sorted(dm.load_tasks(), key=lambda t: t["practice_number"])
        dm.set_current_user(self.teacher)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.original
        self.temp.cleanup()

    def grade(self, index, score, day):
        return ac.grade_practical(self.student, self.tasks[index]["id"], score, day)

    def python_row(self):
        journal = ac.subject_journal(self.student, today=TODAY)
        return journal, next(row for row in journal["subjects"] if row["subject"] == "Python")

    def test_empty_subject_has_no_scores(self):
        _, row = self.python_row()
        self.assertEqual((row["current"], row["ab1"], row["ab2"], row["rating"], row["exam"], row["final"]),
                         (None,) * 6)
        self.assertIsNone(row["admitted"])
        self.assertEqual((row["graded"], row["practicals"]), (0, 3))

    def test_midterms_rating_exam_and_final(self):
        self.grade(0, 90, "05.09.2026")
        self.grade(1, 80, "10.10.2026")
        self.grade(2, 70, "25.10.2026")
        journal, row = self.python_row()
        self.assertEqual(row["ab1"], 85)
        self.assertEqual(row["ab2"], 70)
        self.assertEqual(row["current"], 80)
        self.assertEqual(row["rating"], 77.5)
        self.assertTrue(row["admitted"])
        self.assertEqual(row["teachers"], ["Мұғалім Құралай"])
        self.assertEqual(journal["overall"], 80)
        self.assertEqual([g["score"] for g in journal["grades"]], [70, 80, 90])

        ac.set_exam_score(self.student, "Python", 90, "27.10.2026")
        _, row = self.python_row()
        self.assertEqual(row["exam"], 90)
        self.assertEqual(row["final"], 82.5)

    def test_low_rating_is_not_admitted(self):
        self.grade(0, 40, "05.09.2026")
        _, row = self.python_row()
        self.assertEqual(row["rating"], 40)
        self.assertFalse(row["admitted"])

    def test_grades_outside_semester_are_not_in_current_average(self):
        self.grade(0, 50, "15.05.2026")
        self.grade(1, 95, "01.10.2026")
        _, row = self.python_row()
        self.assertEqual(row["current"], 95)
        self.assertEqual(row["graded"], 2)

    def test_exam_is_teacher_only_and_validated(self):
        for bad in (101, -1, "abc"):
            with self.assertRaises(ValueError):
                ac.set_exam_score(self.student, "Python", bad)
        with self.assertRaises(ValueError):
            ac.set_exam_score(self.student, "Барлығы", 80)
        with self.assertRaises(ValueError):
            ac.set_exam_score(self.student, "Python", 80, "01.01.2999")
        dm.set_current_user(self.student)
        with self.assertRaises(PermissionError):
            ac.set_exam_score(self.student, "Python", 100)


if __name__ == "__main__":
    unittest.main()

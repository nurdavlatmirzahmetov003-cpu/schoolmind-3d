"""2-нұсқа мүмкіндіктері: тапсырма менеджері, GPA, студенттер базасы, экспорт."""

import json
import tempfile
import unittest
from pathlib import Path

from utils import data_manager as dm
from utils.helpers import format_short_date, letter_grade, score_level


class GradeScaleTests(unittest.TestCase):
    def test_letter_grades_follow_credit_scale(self):
        self.assertEqual(letter_grade(100)["letter"], "A")
        self.assertEqual(letter_grade(92)["letter"], "A-")
        self.assertEqual(letter_grade(85)["gpa"], 3.33)
        self.assertEqual(letter_grade(70)["letter"], "C+")
        self.assertEqual(letter_grade(49.9)["traditional"], "Қанағаттанарлықсыз")

    def test_score_colors_match_assignment(self):
        self.assertEqual(score_level(80), "success")
        self.assertEqual(score_level(79), "warning")
        self.assertEqual(score_level(60), "warning")
        self.assertEqual(score_level(59), "danger")

    def test_short_date(self):
        self.assertEqual(format_short_date("2026-09-25"), "25.09.2026")
        self.assertEqual(format_short_date("—"), "—")


class FeatureTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_dir, self.old_db = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm.set_current_user(None)
        self.user = dm.register_user("Айгерім Сапар", "aigerim@example.com", "secret1")
        dm.set_current_user(self.user)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.old_dir, self.old_db
        self.temp.cleanup()

    def test_task_manager_add_update_complete(self):
        task = dm.add_task("Зертханалық", "Python", "2026-09-25", "Орта", note="ескерту")
        self.assertEqual(task["note"], "ескерту")
        self.assertIn("created_at", task)
        updated = dm.update_task(task["id"], title="Жаңа атау", completed=True, note="")
        self.assertEqual(updated["title"], "Жаңа атау")
        self.assertIn("completed_at", updated)
        self.assertNotIn("note", updated)
        dm.complete_task(task["id"], completed=False)
        self.assertNotIn("completed_at", dm.load_tasks()[0])
        self.assertIsNone(dm.update_task(999, title="жоқ"))
        with self.assertRaises(ValueError):
            dm.update_task(task["id"], password="x")

    def test_sample_tasks_and_scores(self):
        self.assertEqual(dm.add_sample_tasks(), 5)
        self.assertEqual(len(dm.load_tasks()), 5)
        dm.seed_sample_scores()
        scores = dm.load_student()["scores"]
        self.assertEqual(scores, {"Python": 85, "Мәліметтер базасы": 70, "Робототехника": 92})
        self.assertEqual(dm.calculate_average_score(), 82.3)
        self.assertEqual(dm.calculate_gpa(), round((3.33 + 2.33 + 3.67) / 3, 2))

    def test_new_achievements_are_merged_and_unlocked(self):
        ids = {item["id"] for item in dm.load_achievements()}
        self.assertTrue({"focus_master", "gpa_star"} <= ids)
        dm.record_focus_session(25)
        self.assertEqual(dm.load_student()["xp"], dm.XP_PER_FOCUS)
        self.assertIn("Фокус шебері", dm.check_achievements())

    def test_students_list_and_readable_export(self):
        dm.seed_sample_scores()
        other = dm.register_user("Ерлан Б", "erlan@example.com", "secret2")
        dm.prepare_demo_user()
        students = dm.list_students()
        self.assertEqual([s["user_id"] for s in students], [self.user, other])
        self.assertEqual(students[0]["average"], 82.3)
        self.assertEqual(len(dm.list_students(include_demo=True)), 3)
        self.assertEqual(dm.platform_stats()["students"], 2)

        exported = json.loads((dm.DATA_DIR / "student.json").read_text(encoding="utf-8"))
        self.assertEqual(exported["students_count"], 2)
        self.assertEqual(exported["students"][0]["name"], "Айгерім Сапар")
        self.assertNotIn("password", json.dumps(exported["students"]))

        csv_text = dm.export_students_csv().read_text(encoding="utf-8-sig")
        self.assertIn("Айгерім Сапар", csv_text)
        transcript = dm.export_transcript_csv().read_text(encoding="utf-8-sig")
        self.assertIn("Робототехника;92;A-", transcript)

    def test_remembered_email(self):
        self.assertEqual(dm.load_remembered_email(), "")
        dm.save_remembered_email("aigerim@example.com")
        self.assertEqual(dm.load_remembered_email(), "aigerim@example.com")
        dm.save_remembered_email(None)
        self.assertEqual(dm.load_remembered_email(), "")


if __name__ == "__main__":
    unittest.main()

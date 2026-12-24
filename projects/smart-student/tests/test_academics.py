"""Local role permissions, grade propagation, statistics and chart/report regressions."""

import tempfile
import unittest
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path

from utils import data_manager as dm
from utils import academics as ac
from utils.academic_charts import GRADE_CHARTS, TASK_CHARTS, figure_png
from utils.academic_report import export_weekly_report


class AcademicTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.original=(dm.DATA_DIR,dm.DB_PATH)
        dm.DATA_DIR=Path(self.temp.name)
        dm.DB_PATH=dm.DATA_DIR/"smartstudent.db"
        dm.set_current_user(None)
        self.student=dm.register_user("Оқушы Әли","student@example.com","secret1")
        self.teacher=dm.register_user("Мұғалім Құралай","teacher@example.com","secret2",role="teacher")
        dm.set_current_user(self.student)
        lessons=dm.load_lessons()
        lessons["days"]["Дүйсенбі"]=[{"subject":"Python","time":"09:00","end":"10:00"}]
        dm.save_lessons(lessons)
        ac.ensure_practicals()
        self.task=dm.load_tasks()[0]

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR,dm.DB_PATH=self.original
        self.temp.cleanup()

    def test_roles_login_roster_and_no_elevation(self):
        self.assertEqual(dm.authenticate_user("teacher@example.com","secret2",role="teacher"),self.teacher)
        self.assertIsNone(dm.authenticate_user("teacher@example.com","secret2"))
        self.assertIsNone(dm.authenticate_user("student@example.com","secret1",role="teacher"))
        self.assertEqual([s["user_id"] for s in dm.list_students()],[self.student])
        with self.assertRaises(PermissionError):
            ac.grade_practical(self.student,self.task["id"],80)
        other=dm.register_user("Екінші","other@example.com","secret3")
        with self.assertRaises(PermissionError):
            ac.student_bundle(other)
        with self.assertRaises(ValueError):
            dm.register_user("x","x@example.com","secret3",role="admin")

    def test_catalogue_is_idempotent_and_uses_student_schedule(self):
        self.assertEqual({t["subject"] for t in dm.load_tasks()},{"Python"})
        self.assertEqual(len(dm.load_tasks()),3)
        self.assertEqual(ac.ensure_practicals(),0)
        self.assertTrue(all(t["instructions"] and t["rubric"] for t in dm.load_tasks()))

    def test_teacher_grade_appears_in_student_and_replaces_once(self):
        dm.set_current_user(self.teacher)
        first=ac.grade_practical(self.student,self.task["id"],82.5,feedback="Жақсы жұмыс")
        second=ac.grade_practical(self.student,self.task["id"],91,feedback="Түзетілді")
        self.assertEqual(first["id"],second["id"])
        with closing(dm._connect()) as db:
            payload=db.execute("SELECT payload FROM user_documents WHERE user_id=? AND kind='assessment'",(self.student,)).fetchone()[0]
        self.assertTrue(dm.vault.is_encrypted(payload))
        self.assertNotIn("Түзетілді",payload)
        dm.set_current_user(self.student)
        snapshot=ac.weekly_snapshot()
        self.assertEqual(snapshot["summary"]["n"],1)
        self.assertEqual(snapshot["summary"]["mean"],91)
        self.assertEqual(dm.load_student()["scores"]["Python"],91)
        self.assertEqual(snapshot["grades"][0]["teacher_id"],self.teacher)
        self.assertTrue(dm.load_tasks()[0]["completed"])
        self.assertEqual(dm.get_daily_goal_progress()[0],1)
        with self.assertRaises(ValueError):
            dm.delete_task(self.task["id"])
        with self.assertRaises(ValueError):
            dm.update_task(self.task["id"],subject="Math")
        with self.assertRaises(ValueError):
            dm.complete_task(self.task["id"],False)

    def test_invalid_grades_and_dates_leave_account_unchanged(self):
        dm.set_current_user(self.teacher)
        for score in (-1,101,"nan","inf"):
            with self.assertRaises(ValueError):
                ac.grade_practical(self.student,self.task["id"],score)
        with self.assertRaises(ValueError):
            ac.grade_practical(self.student,self.task["id"],70,(date.today()+timedelta(days=1)).isoformat())
        with self.assertRaises(ValueError):
            ac.grade_practical(self.student,9999,70)
        self.assertEqual(ac.weekly_snapshot(self.student)["summary"]["n"],0)

    def test_week_boundaries_and_ungraded_days_are_missing(self):
        dm.set_current_user(self.teacher)
        monday=ac.week_start()-timedelta(days=7)
        ac.grade_practical(self.student,self.task["id"],70,monday.isoformat())
        tasks=ac.student_bundle(self.student)["tasks"]
        ac.grade_practical(self.student,tasks[1]["id"],90,(monday+timedelta(days=2)).isoformat())
        report=ac.weekly_snapshot(self.student,monday)
        self.assertEqual(report["summary"]["mean"],80)
        self.assertIsNone(report["daily"][1]["mean"])
        self.assertEqual(report["daily"][2]["change"],20)
        self.assertEqual(sum(report["categories"]),2)
        self.assertEqual(ac.weekly_snapshot(self.student)["summary"]["n"],0)

    def test_demo_random_range_subjects_and_completion_dates(self):
        demo=dm.prepare_demo_user()
        dm.set_current_user(demo)
        bundle=ac.student_bundle()
        grades=bundle["assessment"]["grades"]
        self.assertGreater(len(grades),15)
        self.assertTrue(all(70<=g["score"]<=100 for g in grades))
        self.assertEqual(set(dm.load_student()["scores"]),set(ac.schedule_subjects(dm.load_lessons())))
        self.assertTrue(all(t.get("instructions") for t in dm.load_tasks()))
        summary=ac.task_summary(dm.load_tasks())
        self.assertEqual(summary["completed"],len(grades))
        self.assertEqual(summary["completed"]+summary["pending"]+summary["overdue"],summary["total"])
        self.assertGreater(summary["overdue"],0)
        self.assertGreater(sum(n for _,n in summary["last_seven"]),0)
        with self.assertRaises(ValueError):
            ac.seed_demo_assessments(self.student,dm.load_lessons())

    def test_all_eight_figures_and_weekly_pdf(self):
        from pypdf import PdfReader
        demo=dm.prepare_demo_user()
        dm.set_current_user(demo)
        snapshot=ac.weekly_snapshot(start=ac.week_start()-timedelta(days=7))
        for kind in list(GRADE_CHARTS)+list(TASK_CHARTS):
            stream=figure_png(snapshot,kind)
            self.assertTrue(stream.read(8).startswith(b"\x89PNG"))
            stream.close()
        path=export_weekly_report(Path(self.temp.name)/"weekly.pdf",snapshot)
        pdf=PdfReader(path)
        text="\n".join(p.extract_text() for p in pdf.pages)
        self.assertIn("Апталық баға есебі",text)
        self.assertIn("Бағалау журналы",text)
        self.assertIn("Медиана",text)
        self.assertGreaterEqual(len(pdf.pages),6)
        self.assertEqual(sum(len(p.images) for p in pdf.pages),8)


class MathTests(unittest.TestCase):
    def test_population_math_with_repeated_and_single_values(self):
        summary=ac.describe([70,80,80,90])
        self.assertEqual(summary["mean"],80)
        self.assertEqual(summary["median"],80)
        self.assertEqual(summary["modes"],[80])
        self.assertEqual(summary["variance"],50)
        self.assertAlmostEqual(summary["std"],50**.5)
        self.assertEqual(ac.describe([90])["std"],0)
        self.assertEqual(ac.describe([70,80])["modes"],[])
        self.assertIsNone(ac.describe([])["mean"])

    def test_disjoint_statuses_and_undated_completion(self):
        today=date(2026,10,21)
        tasks=[{"subject":"P","completed":True},
               {"subject":"P","deadline":"2026-10-20","completed":False},
               {"subject":"P","deadline":"2026-10-21","completed":False}]
        summary=ac.task_summary(tasks,today)
        self.assertEqual((summary["completed"],summary["overdue"],summary["pending"]),(1,1,1))
        self.assertEqual(summary["undated_completed"],1)
        self.assertAlmostEqual(summary["percent"],100/3)


if __name__=="__main__":
    unittest.main()

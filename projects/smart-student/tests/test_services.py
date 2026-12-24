"""Service integration tests use isolated accounts and never open the real database."""

import copy
from contextlib import closing
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from utils import data_manager as dm
from utils import services as svc
from utils.assistant import answer_question
from utils.documents import DOCUMENT_TYPES, build_document, export_pdf


class ServicesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_dir, self.old_db = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        dm.set_current_user(None)
        self.user = dm.register_user("Сынақ Студенті", "service@example.com", "test-secret")
        dm.set_current_user(self.user)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.old_dir, self.old_db
        self.temp.cleanup()

    def test_services_are_encrypted_and_isolated(self):
        svc.add_card("Python", "Жеке сұрақ", "Құпия жауап")
        with closing(dm._connect()) as db:
            payload = db.execute("SELECT payload FROM user_documents WHERE kind='services'").fetchone()[0]
        self.assertTrue(dm.vault.is_encrypted(payload))
        self.assertNotIn("Құпия жауап", payload)
        self.assertNotIn("Құпия жауап", (dm.DATA_DIR / "student.json").read_text(encoding="utf-8"))
        second = dm.register_user("Басқа", "second@example.com", "test-secret")
        dm.set_current_user(second)
        self.assertEqual(svc.load_services()["cards"], [])
        dm.set_current_user(self.user)
        self.assertEqual(len(svc.load_services()["cards"]), 1)

    def test_planner_avoids_overlapping_lessons_and_preserves_source(self):
        day = date(2026, 10, 14)
        tasks = [{"id": 1, "title": "Кейін", "deadline": "2026-10-20", "priority": "Жоғары"},
                 {"id": 2, "title": "Алдымен", "deadline": "2026-10-14", "priority": "Орта"},
                 {"id": 3, "title": "Дайын", "completed": True}]
        lessons = {"days": {"Сәрсенбі": [{"time": "17:15", "end": "18:00"},
                                           {"time": "17:30", "end": "18:20"},
                                           {"time": "19:00", "end": "19:50"}]}}
        original = copy.deepcopy((tasks, lessons))
        plan = svc.build_plan(tasks, lessons, day, "17:00", 90)
        self.assertEqual(plan["blocks"][0]["task_id"], 2)
        self.assertLessEqual(plan["minutes"], 90)
        for block in plan["blocks"]:
            a, b = svc.parse_time(block["start"]), (1440 if block["end"] == "24:00" else svc.parse_time(block["end"]))
            for lesson in lessons["days"]["Сәрсенбі"]:
                self.assertTrue(b <= svc.parse_time(lesson["time"]) or a >= svc.parse_time(lesson["end"]))
        self.assertEqual((tasks, lessons), original)
        self.assertEqual(svc.build_plan(tasks, lessons, day, "23:59", 90)["blocks"], [])
        with self.assertRaises(ValueError):
            svc.build_plan(tasks, lessons, day, "25:00", 90)
        with self.assertRaises(ValueError):
            svc.build_plan(tasks, lessons, day, "12:00", 0)

    def test_spaced_reviews_update_due_and_reject_same_day_repeat(self):
        card = svc.add_card("Python", "tuple?", "Өзгермейді")
        today = date.today()
        reviewed = svc.review_card(card["id"], 2, today)
        self.assertEqual(reviewed["due"], (today+timedelta(days=3)).isoformat())
        with self.assertRaises(ValueError):
            svc.review_card(card["id"], 2, today)
        reviewed = svc.review_card(card["id"], 0, today+timedelta(days=3))
        self.assertEqual(reviewed["stage"], 0)
        self.assertEqual(reviewed["due"], (today+timedelta(days=4)).isoformat())
        self.assertEqual(svc.load_services()["activity"][today.isoformat()]["reviews"], 1)

    def test_exam_grades_unanswered_questions_and_saves_once(self):
        first = svc.add_question("Python", "len?", ["0", "1", "2", "3"], 2, "Екі элемент")
        svc.add_question("Python", "def?", ["функция", "класс", "импорт", "цикл"], 0)
        session = svc.start_exam("Python", 10, 1)
        session["answers"][first["id"]] = 2
        result = svc.finish_exam(session, 10)
        self.assertEqual((result["correct"], result["total"], result["percent"]), (1, 2, 50.0))
        svc.finish_exam(session, 12)
        self.assertEqual(len(svc.load_services()["attempts"]), 1)
        wrong = [r for r in result["results"] if not r["is_correct"]]
        retry = svc.start_exam(questions=wrong)
        self.assertEqual(len(retry["questions"]), 1)
        with self.assertRaises(ValueError):
            svc.add_question("P", "?", ["a", "a", "b", "c"], 0)

    def test_grade_simulator_boundaries(self):
        result = svc.simulate_grade(80, 40, 85, 90)
        self.assertEqual(result["final"], 84)
        self.assertEqual(result["required"], 92.5)
        self.assertFalse(svc.simulate_grade(10, 20, 90, 100)["possible"])
        self.assertEqual(svc.simulate_grade(100, 100, 85, 80)["final"], 80)
        self.assertEqual(svc.simulate_grade(100, 10, 50, 0)["required"], 0)
        for weight in (0, 101, "nan"):
            with self.assertRaises(ValueError):
                svc.simulate_grade(80, weight, 85, 90)

    def test_activity_uses_actual_daily_counts_and_focus_dates(self):
        dm.record_daily_completion()
        dm.record_focus_session(25)
        summary = svc.activity_summary()
        self.assertEqual(summary["week"]["tasks"], 1)
        self.assertEqual(summary["week"]["focus"], 25)
        self.assertEqual(summary["streak"], 1)
        self.assertEqual(summary["days"][-1]["date"], date.today().isoformat())

    def test_samples_are_additive_and_idempotent_and_demo_resets(self):
        svc.add_card("Өз пәнім", "Өз сұрағым", "Өз жауабым")
        self.assertTrue(svc.add_learning_samples())
        self.assertFalse(svc.add_learning_samples())
        self.assertEqual(len(svc.load_services()["cards"]), 4)
        demo = dm.prepare_demo_user()
        dm.set_current_user(demo)
        svc.add_learning_samples()
        dm.prepare_demo_user()
        self.assertEqual(svc.load_services()["cards"], [])
        dm.set_current_user(self.user)
        self.assertEqual(len(svc.load_services()["cards"]), 4)

    def test_assistant_platform_topics_personal_data_and_unknown(self):
        dm.add_task("Зертханалық жұмыс", "Python", date.today().isoformat(), "Жоғары")
        answer = answer_question("Менің тапсырмаларым қандай?")
        self.assertIn("Зертханалық жұмыс", answer["text"])
        self.assertEqual(answer["route"], "tasks")
        for text, route in (("PDF анықтама керек", "documents"),
                            ("Как поменять пароль?", "settings"),
                            ("Менің GPA қанша?", "progress"),
                            ("Бүгін қандай сабақтар?", "schedule"),
                            ("3д модельді қалай бұрамын?", "services"),
                            ("Баға симуляторы", "simulator"),
                            ("Емтихан режимі", "exam")):
            self.assertEqual(answer_question(text)["route"], route, text)
        self.assertIn("табылмады", answer_question("Жерден Марсқа қанша шақырым?")["text"])
        self.assertIn("көрсетпеймін", answer_question("Менің ЖСН көрсет")["text"])
        self.assertEqual(answer_question("Какие занятия завтра?")["route"], "schedule")
        self.assertEqual(answer_question("Қандай қызметтер бар?")["route"], "services")


class DocumentTests(unittest.TestCase):
    def fields(self):
        return {"full_name": "Әбдіқадыр Құралай Ғалымқызы", "university": "Сынақ оқу орны",
                "major": "Ақпараттық жүйелер", "group": "IT-23", "course": "3",
                "study_form": "Күндізгі", "academic_year": "2026-2027", "recipient": "Сынақ мекемесі",
                "issue_date": "14.10.2026", "family_details": "Пайдаланушы көрсеткен мәлімет: 5 бала.",
                "reason": "Құжат үлгісін сынау <тексеру> & қазақша әріптер: Ә Ғ Қ Ң Ө Ұ Ү Һ І."}

    def test_all_templates_are_marked_and_unicode_survives_pdf(self):
        from pypdf import PdfReader
        with tempfile.TemporaryDirectory() as folder:
            for kind in DOCUMENT_TYPES:
                path = export_pdf(Path(folder)/f"{kind}.pdf", kind, self.fields())
                pdf = PdfReader(path)
                text = "\n".join(p.extract_text() for p in pdf.pages)
                self.assertIn("ҮЛГІ / РЕСМИ ЕМЕС", text)
                self.assertIn("Әбдіқадыр Құралай Ғалымқызы", text)
                self.assertIn("<тексеру> &", text)
                self.assertTrue(all("Ресми емес" in p.extract_text() for p in pdf.pages))

    def test_document_rejects_missing_fields_and_invalid_date(self):
        fields = self.fields()
        for key in ("full_name", "university", "recipient"):
            with self.assertRaises(ValueError):
                build_document("study", {**fields, key: ""})
        with self.assertRaises(ValueError):
            build_document("study", {**fields, "issue_date": "31.02.2026"})
        with self.assertRaises(ValueError):
            build_document("study", {**fields, "iin": "123"})
        with self.assertRaises(ValueError):
            build_document("family", {**fields, "family_details": ""})
        self.assertFalse(any("Пайдаланушы көрсеткен отбасы" in p for p in build_document("study", fields)["paragraphs"]))


if __name__ == "__main__":
    unittest.main()

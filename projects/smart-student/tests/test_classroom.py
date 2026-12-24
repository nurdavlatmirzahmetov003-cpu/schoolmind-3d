"""Сынып ортасы: материалдар (шифрланған файлдар), байланыс/арыз, сынып бұрышы, пәндік олимпиада."""

import sqlite3
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from utils import classroom as cr
from utils import data_manager as dm

TODAY = date.today()


def ddmm(day):
    return day.strftime("%d.%m.%Y")


class ClassroomTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # 10 үлгі студентті тіркеу баяу (PBKDF2), сондықтан дерекқор бір рет дайындалып, көшіріліп отырады
        cls.template = tempfile.TemporaryDirectory()
        original = dm.DATA_DIR, dm.DB_PATH
        try:
            dm.DATA_DIR = Path(cls.template.name)
            dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
            dm.set_current_user(None)
            cls.student = dm.register_user("Оқушы Әли", "student@example.com", "secret1")
            cls.teacher = dm.register_user("Мұғалім Құралай", "teacher@example.com", "secret2", role="teacher")
            cls.added = cr.ensure_classroom()
        finally:
            dm.DATA_DIR, dm.DB_PATH = original

    @classmethod
    def tearDownClass(cls):
        cls.template.cleanup()

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = dm.DATA_DIR, dm.DB_PATH
        dm.DATA_DIR = Path(self.temp.name)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        source = Path(self.template.name)
        with sqlite3.connect(source / "smartstudent.db") as src, sqlite3.connect(dm.DB_PATH) as dst:
            src.backup(dst)
        (dm.DATA_DIR / "vault.key").write_bytes((source / "vault.key").read_bytes())
        dm.set_current_user(None)

    def tearDown(self):
        dm.set_current_user(None)
        dm.DATA_DIR, dm.DB_PATH = self.original
        self.temp.cleanup()

    def login(self, user_id):
        dm.set_current_user(user_id)

    def member(self, name):
        return next(m for m in cr.class_roster()["members"] if m["name"] == name)

    # ---------------------------------------------------------------- сынып бұрышы
    def test_seed_creates_ten_students_in_two_groups_once(self):
        self.assertEqual(self.added, 10)
        self.assertEqual(cr.ensure_classroom(), 0)
        self.login(self.teacher)
        roster = cr.class_roster()
        self.assertEqual(len(roster["members"]), 11)
        self.assertEqual({g: len(m) for g, m in roster["groups"].items()}, {"А": 6, "Б": 5})
        for group in cr.GROUPS:
            duties = [m["duty"] for m in roster["groups"][group]]
            self.assertEqual(duties.count("Староста"), 1)
            self.assertIn("Спорт секторы", duties)
            self.assertIn("Тазалық секторы", duties)
            self.assertEqual(roster["groups"][group][0]["duty"], "Староста")

    def test_contacts_hidden_from_regular_student(self):
        self.login(self.student)
        roster = cr.class_roster()
        self.assertFalse(roster["can_edit"])
        self.assertTrue(all(m["phone"] == "" and m["email"] == "" for m in roster["members"]))
        self.login(self.teacher)
        self.assertTrue(cr.class_roster()["can_edit"])
        self.assertTrue(self.member("Аружан Сейітқали")["phone"])

    def test_member_details_are_encrypted(self):
        with sqlite3.connect(dm.DB_PATH) as db:
            payloads = [row[0] for row in db.execute("SELECT payload FROM class_members")]
            raw = db.execute("SELECT group_concat(payload) FROM class_members").fetchone()[0]
        self.assertTrue(all(p.startswith("enc1:") for p in payloads))
        self.assertNotIn("Шахмат", raw)

    def test_teacher_edits_member_and_starosta_is_unique(self):
        self.login(self.teacher)
        dana = self.member("Дана Төлеген")
        result = cr.update_member(dana["user_id"], "Дана Төлегенқызы", "А", "Староста", "+7 701 111 22 33",
                                  "21.11.2008", "Экология", "Жаңа староста")
        self.assertEqual(result["demoted"], ["Аружан Сейітқали"])
        self.assertEqual(self.member("Дана Төлегенқызы")["duty"], "Староста")
        self.assertEqual(self.member("Аружан Сейітқали")["duty"], "Оқушы")
        self.login(dana["user_id"])
        self.assertEqual(dm.load_student()["name"], "Дана Төлегенқызы")

    def test_starosta_can_edit_regular_student_cannot(self):
        self.login(self.teacher)
        alikhan = self.member("Әлихан Бекжанов")
        madina = self.member("Мадина Серікқызы")
        self.login(alikhan["user_id"])
        cr.update_member(madina["user_id"], madina["name"], "А", "Спорт секторы")
        self.login(self.student)
        with self.assertRaises(PermissionError):
            cr.update_member(madina["user_id"], madina["name"], "Б", "Оқушы")

    def test_member_validation(self):
        self.login(self.teacher)
        target = self.member("Ерасыл Мұратұлы")["user_id"]
        for args in (("Ер", "А", "Оқушы"), ("Ерасыл", "В", "Оқушы"), ("Ерасыл", "А", "Президент")):
            with self.assertRaises(ValueError):
                cr.update_member(target, *args)
        with self.assertRaises(ValueError):
            cr.update_member(target, "Ерасыл", "А", "Оқушы", phone="abc")
        with self.assertRaises(ValueError):
            cr.update_member(target, "Ерасыл", "А", "Оқушы", birthday=ddmm(TODAY + timedelta(days=1)))

    # ---------------------------------------------------------------- материалдар
    def test_material_with_files_is_encrypted_and_group_scoped(self):
        pdf = Path(self.temp.name) / "Блок-схема.pdf"
        pdf.write_bytes(b"%PDF-1.4 secret flowchart task")
        image = Path(self.temp.name) / "scheme.png"
        image.write_bytes(b"\x89PNG fake image bytes")
        self.login(self.teacher)
        everyone = cr.publish_material("Цикл блок-схемасы", "Python", cr.MATERIAL_KINDS[1],
                                       "Блок-схеманы кодқа айналдырыңыз", ddmm(TODAY + timedelta(days=3)),
                                       "all", [pdf, image])
        only_b = cr.publish_material("Б тобына тапсырма", "Python", cr.MATERIAL_KINDS[0], "Тек Б тобы",
                                     audience="Б")
        with sqlite3.connect(dm.DB_PATH) as db:
            blobs = b"".join(bytes(row[0]) for row in db.execute("SELECT content FROM material_files"))
            names = " ".join(row[0] for row in db.execute("SELECT name FROM material_files"))
            payload = " ".join(row[0] for row in db.execute("SELECT payload FROM class_materials"))
        self.assertNotIn(b"secret flowchart", blobs)
        self.assertNotIn("Блок-схема", names)
        self.assertNotIn("Цикл", payload)

        self.login(self.student)  # Оқушы Әли — А тобында
        visible = cr.list_materials()
        self.assertEqual([m["id"] for m in visible], [everyone])
        self.assertEqual([f["name"] for f in visible[0]["files"]], ["Блок-схема.pdf", "scheme.png"])
        self.assertTrue(visible[0]["files"][1]["is_image"])
        name, data = cr.material_file(visible[0]["files"][0]["id"])
        self.assertEqual((name, data), ("Блок-схема.pdf", b"%PDF-1.4 secret flowchart task"))
        self.assertEqual(len(cr.unseen_materials()), 1)
        cr.mark_materials_seen([everyone])
        self.assertEqual(cr.unseen_materials(), [])

        self.login(self.teacher)
        b_student = self.member("Мадина Серікқызы")["user_id"]
        b_file = None
        self.login(b_student)
        self.assertEqual({m["id"] for m in cr.list_materials()}, {everyone, only_b})
        self.login(self.teacher)
        teacher_view = {m["id"]: m for m in cr.list_materials()}
        self.assertEqual(teacher_view[everyone]["views"], 1)
        self.assertEqual(teacher_view[everyone]["audience_total"], 11)
        self.assertIsNone(b_file)

    def test_material_permissions_and_validation(self):
        self.login(self.student)
        with self.assertRaises(PermissionError):
            cr.publish_material("Тапсырма", "Python", cr.MATERIAL_KINDS[0], "Мәтін")
        self.login(self.teacher)
        with self.assertRaises(ValueError):
            cr.publish_material("Тапсырма", "Python", cr.MATERIAL_KINDS[0])  # файл да, сипаттама да жоқ
        bad = Path(self.temp.name) / "virus.exe"
        bad.write_bytes(b"MZ")
        with self.assertRaises(ValueError):
            cr.publish_material("Тапсырма", "Python", cr.MATERIAL_KINDS[0], files=[bad])
        material = cr.publish_material("Тапсырма", "Python", cr.MATERIAL_KINDS[0], "Мәтін")
        other = dm.register_user("Екінші мұғалім", "t2@example.com", "secret3", role="teacher")
        self.login(other)
        with self.assertRaises(PermissionError):
            cr.delete_material(material)
        self.login(self.teacher)
        cr.delete_material(material)
        self.assertEqual(cr.list_materials(), [])

    # ---------------------------------------------------------------- байланыс және арыз
    def test_request_reply_flow(self):
        self.login(self.student)
        teacher = cr.list_teachers()[0]
        self.assertEqual(teacher["name"], "Мұғалім Құралай")
        message = cr.send_message(teacher["user_id"], "request", cr.REQUEST_CATEGORIES[1],
                                  "Ауырып қалдым, тапсырма мерзімін ұзартуға бола ма?", title="Мерзімді ұзарту")
        self.login(self.teacher)
        inbox = cr.teacher_inbox()
        self.assertEqual(inbox[0]["student_name"], "Оқушы Әли")
        self.assertEqual(cr.inbox_counts(), {"new": 1, "request": 1, "complaint": 0})
        cr.answer_message(message, "Иә, жұмаға дейін ұзартамын.", "resolved")
        self.login(self.student)
        mine = cr.my_messages()[0]
        self.assertEqual((mine["status"], mine["reply"]), ("resolved", "Иә, жұмаға дейін ұзартамын."))
        with sqlite3.connect(dm.DB_PATH) as db:
            raw = db.execute("SELECT payload FROM teacher_messages").fetchone()[0]
        self.assertNotIn("Ауырып", raw)

    def test_anonymous_complaint_hides_student(self):
        self.login(self.student)
        teacher = cr.list_teachers()[0]["user_id"]
        cr.send_message(teacher, "complaint", cr.COMPLAINT_REASONS[0],
                        "Рекурсия тақырыбы түсініксіз болды, мысал көбірек керек.", subject="Python",
                        anonymous=True)
        self.login(self.teacher)
        item = cr.teacher_inbox()[0]
        self.assertEqual((item["student_name"], item["group"]), ("Аноним студент", ""))
        self.assertNotIn("student_id", item)

    def test_message_validation_and_roles(self):
        self.login(self.student)
        teacher = cr.list_teachers()[0]["user_id"]
        with self.assertRaises(ValueError):
            cr.send_message(teacher, "complaint", cr.COMPLAINT_REASONS[0], "қысқа", subject="Python")
        with self.assertRaises(ValueError):
            cr.send_message(teacher, "complaint", cr.COMPLAINT_REASONS[0], "Түсініксіз болды, көмек керек")
        with self.assertRaises(ValueError):
            cr.send_message(self.student, "request", cr.REQUEST_CATEGORIES[0], "Өтініш мәтіні ұзын", title="Өтініш")
        self.login(self.teacher)
        with self.assertRaises(PermissionError):
            cr.send_message(teacher, "request", cr.REQUEST_CATEGORIES[0], "Өтініш мәтіні ұзын", title="Өтініш")

    # ---------------------------------------------------------------- олимпиада
    def test_seeded_olympiads_have_three_states(self):
        self.login(self.student)
        states = [o["state"] for o in cr.list_olympiads()]
        self.assertEqual(states, ["active", "upcoming", "finished"])
        finished = cr.list_olympiads()[2]
        board = cr.leaderboard(finished["id"])
        self.assertEqual(len(board["board"]), 10)
        self.assertEqual([r["medal"] for r in board["board"][:3]], ["🥇", "🥈", "🥉"])
        scores = [(r["score"], -r["seconds"]) for r in board["board"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertIsNotNone(board["groups"]["А"]["average"])

    def test_student_takes_olympiad_once_and_gets_place(self):
        self.login(self.student)
        active = cr.list_olympiads()[0]
        paper = cr.olympiad_paper(active["id"])
        self.assertNotIn("answer", paper["questions"][0])
        with self.assertRaises(ValueError):
            cr.olympiad_review(active["id"])  # дұрыс жауаптар аяқталғаннан кейін ғана
        self.login(self.teacher)
        key = [q["answer"] for q in cr.olympiad_review(active["id"])]
        self.login(self.student)
        result = cr.submit_olympiad(active["id"], dict(enumerate(key)), 125)
        self.assertEqual((result["score"], result["correct"], result["place"]), (100.0, len(key), 1))
        self.assertEqual(result["participants"], 8)
        with self.assertRaises(ValueError):
            cr.olympiad_paper(active["id"])
        with self.assertRaises(ValueError):
            cr.submit_olympiad(active["id"], {}, 10)
        self.assertEqual(cr.list_olympiads()[0]["my_result"]["place"], 1)

    def test_teacher_creates_olympiad_and_adds_question(self):
        self.login(self.teacher)
        olympiad = cr.create_olympiad("Блок-схема олимпиадасы", "Python тілінде бағдарламалау", ddmm(TODAY),
                                      ddmm(TODAY + timedelta(days=2)), 15, 8, seed=1)
        total = cr.add_olympiad_question(olympiad, "Ромб нені білдіреді?", ["Шарт", "Цикл соңы", "Енгізу", "Басы"], 0)
        self.assertEqual(total, 9)
        self.login(self.student)
        paper = cr.olympiad_paper(olympiad)
        self.assertEqual(len(paper["questions"]), 9)
        self.assertEqual(paper["questions"][-1]["options"][0], "Шарт")
        cr.submit_olympiad(olympiad, {8: 0}, 60)
        self.login(self.teacher)
        with self.assertRaises(ValueError):
            cr.add_olympiad_question(olympiad, "Тағы сұрақ бар ма?", ["a", "b", "c", "d"], 1)
        with self.assertRaises(ValueError):
            cr.create_olympiad("Ескі", "Python", ddmm(TODAY - timedelta(days=5)), ddmm(TODAY - timedelta(days=1)),
                               15, 8)
        self.login(self.student)
        with self.assertRaises(PermissionError):
            cr.create_olympiad("Менің", "Python", ddmm(TODAY), ddmm(TODAY), 15, 8)

    def test_question_banks_cover_schedule_subjects(self):
        from utils import olympiad_bank as bank
        self.assertEqual(bank.bank_key("Мобильді жүйелерді модельдеу (MATLAB / Simulink&Arduino)"), "modelling")
        self.assertEqual(bank.bank_key("Мобильді қосымшалар ойлап табу"), "mobile")
        self.assertEqual(bank.bank_key("Білім беруді сандықтандыру"), "digital")
        for questions in bank.BANKS.values():
            for text, options, answer in questions:
                self.assertEqual(len(options), 4, text)
                self.assertEqual(len(set(options)), 4, text)
                self.assertIn(answer, range(4))


if __name__ == "__main__":
    unittest.main()

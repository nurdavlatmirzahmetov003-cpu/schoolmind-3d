"""Subject practicals, teacher workspace and embedded mathematical analytics."""

from datetime import date, timedelta
import tkinter as tk
from tkinter import filedialog, messagebox

from utils import academics as ac
from utils import data_manager as dm
from utils.academic_charts import GRADE_CHARTS, TASK_CHARTS, CHART_NOTES, create_figure
from utils.academic_report import export_weekly_report
from utils.design import ctk
from utils.helpers import format_short_date, letter_grade, parse_deadline

FONT = "Segoe UI"
# Бағалау журналының түстері: 90+ жасыл, 80–89 қызғылт сары, 70–79 көк, 60–69 сары, <60 қызыл
GRADE_HEX = {"green": "#16A34A", "orange": "#F97316", "blue": "#3B82F6", "yellow": "#EAB308",
             "red": "#EF4444"}
GRADE_TEXT = {**GRADE_HEX, "yellow": "#CA8A04"}   # сары мәтін ақ фонда да оқылсын
GRADE_LEGEND = (("90–100", "green"), ("80–89", "orange"), ("70–79", "blue"), ("60–69", "yellow"),
                ("0–59", "red"))
QUICK_SCORES = (100, 95, 90, 85, 80, 75, 70, 65, 60, 50)


class AcademicMixin:
    def _init_academic(self):
        self._academic_canvases = []
        self._academic_dialog = None
        self._academic_week = ac.week_start()
        self._academic_subject = "Барлығы"
        self._analytics_student_id = None
        self._teacher_student_id = None
        self._teacher_subject = "Барлығы"
        self._teacher_task_id = None
        self._teacher_items, self._teacher_grades, self._teacher_rows = {}, {}, {}
        self._journal_page = None
        self._journal_scroll = None
        self._task_subject_open = None

    def _leave_academic(self):
        for canvas in getattr(self,"_academic_canvases",[]):
            widget = canvas.get_tk_widget()
            for attr in ("_idle_draw_id","_event_loop_id"):
                job = getattr(canvas,attr,None)
                if job:
                    try:
                        widget.after_cancel(job)
                    except Exception:
                        pass
                    setattr(canvas,attr,None)
            canvas.figure.clear()
        self._academic_canvases = []
        dialog = getattr(self,"_academic_dialog",None)
        if dialog is not None and dialog.winfo_exists():
            dialog.destroy()
        self._academic_dialog = None

    def academic_nav_pages(self, original):
        if ac.account_role() == "teacher":
            return [("teacher_tasks","📋 Тапсырмалар"),("teacher","🧾 Бағалау журналы"),
                    ("students","👥 Студенттер"),("analytics","📈 Статистика"),
                    ("services","✨ Қызметтер"),("schedule","📅 Ақылды кесте"),("settings","⚙ Баптаулар")]
        return original

    def show_practical_subjects_page(self):
        if ac.account_role() == "teacher":
            self.show_teacher_page()
            return
        ac.ensure_practicals()
        page = self._service_page("Пәндер және практикалар", "Пәнді ашып, сол пәннің практикалық жұмыстарын орында.")
        tasks = dm.load_tasks()
        subjects = sorted(set(ac.schedule_subjects(dm.load_lessons())) | {t.get("subject") or "Жалпы" for t in tasks})
        row = self._s_actions(page)
        self._s_button(row,"📈 Статистика",lambda:self.switch_page("analytics"))
        self._s_button(row,"Барлық тапсырма",lambda:self.open_subject_tasks("Барлығы"),secondary=True)
        for subject in subjects:
            items = [t for t in tasks if (t.get("subject") or "Жалпы")==subject]
            done = sum(bool(t.get("completed")) for t in items)
            card = self._s_card(page)
            self._s_label(card,subject,18,True,padx=20,pady=(18,6))
            self._s_label(card,f"{len(items)} тапсырма · {done} орындалды · {len(items)-done} қалды",
                          12,color="secondary",padx=20)
            bar = ctk.CTkProgressBar(card,progress_color=self.color("primary"))
            bar.set(done/len(items) if items else 0)
            bar.pack(fill="x",padx=20,pady=10)
            self._s_button(self._s_actions(card),"Практикаларды ашу →",lambda s=subject:self.open_subject_tasks(s))

    def open_subject_tasks(self, subject=None):
        self._task_subject_open = subject
        self.task_filter, self.task_search = "Барлығы", ""
        self.selected_task_id = None
        self.switch_page("tasks")

    def subject_tasks(self):
        tasks=dm.load_tasks()
        if self._task_subject_open not in (None,"Барлығы"):
            tasks=[t for t in tasks if t.get("subject")==self._task_subject_open]
        return tasks

    def task_detail_button(self, parent, task):
        if not task.get("academic_practical"):
            return
        grades = (dm._load_document("assessment") or {}).get("grades",[])
        grade = next((g for g in grades if g["task_id"]==task["id"]),None)
        caption = "📖 Практиканы ашу" + (f" · {grade['score']:g}/100" if grade else "")
        ctk.CTkButton(parent,text=caption,height=29,width=190,
                      fg_color=self.color("light_blue"),text_color=self.color("primary"),
                      hover_color=self.color("hover"),command=lambda:self.show_practical_detail(task)).pack(anchor="w",pady=(8,3))

    def show_practical_detail(self, task):
        dialog = ctk.CTkToplevel(self)
        self._academic_dialog = dialog
        dialog.title("Практикалық жұмыс")
        dialog.geometry("700x640")
        dialog.transient(self)
        frame = ctk.CTkScrollableFrame(dialog,fg_color=self.color("bg"))
        frame.pack(fill="both",expand=True)
        self._s_label(frame,task["subject"],14,True,color="primary",pady=(20,4))
        self._s_label(frame,task["title"],22,True)
        self._s_label(frame,"Мерзім: "+format_short_date(task.get("deadline","—")),12,color="secondary")
        self._s_label(frame,task.get("instructions") or "Практикалық жұмысты орындап, мұғалімге көрсетіңіз.",15,pady=(18,12))
        self._s_label(frame,task.get("rubric",""),13,color="secondary")
        grades = (dm._load_document("assessment") or {}).get("grades",[])
        grade = next((g for g in grades if g["task_id"]==task["id"]),None)
        if grade:
            self._s_label(frame,f"Баға: {grade['score']:g}/100",25,True,color="success",pady=(20,5))
            self._s_label(frame,f"{grade['teacher_name']} · {format_short_date(grade['assessed_on'])}",12,color="secondary")
            self._s_label(frame,grade.get("feedback") or "Пікір берілмеген.",14)
        else:
            self._s_label(frame,"Әзірге мұғалім бағасы жоқ.",14,color="warning",pady=(20,5))
        self._s_button(self._s_actions(frame),"Жабу",dialog.destroy,secondary=True)

    # ---------------- TEACHER: БАҒАЛАУ ЖУРНАЛЫ ----------------
    def grade_text_color(self, score):
        key, _ = ac.grade_band(score)
        return GRADE_TEXT.get(key, self.color("secondary"))

    def grade_chip(self, parent, score, suffix=""):
        key, label = ac.grade_band(score)
        if key == "none":
            return self.make_chip(parent, "Баға қойылмаған", self.color("track"), self.color("secondary"))
        text = f"{score:g}{suffix}"
        return self.make_chip(parent, text, GRADE_HEX[key], "#3B2A00" if key == "yellow" else "#FFFFFF")

    @staticmethod
    def _fmt_score(value):
        return "—" if value is None else f"{value:.2f}"

    def _responsive_grid(self, container, widgets, steps):
        """Карточкаларды енге қарай бағандарға бөледі: steps = ((ең аз ені, баған саны), ...)."""
        widest = max(columns for _, columns in steps)

        def layout(_event=None):
            try:
                width = container.winfo_width() / container._get_widget_scaling()
            except tk.TclError:
                return
            columns = next(c for minimum, c in steps if width >= minimum)
            if getattr(container, "_columns", None) == columns:
                return
            container._columns = columns
            for column in range(widest):
                container.grid_columnconfigure(column, weight=1 if column < columns else 0,
                                               uniform="cards" if column < columns else "")
            for index, widget in enumerate(widgets):
                widget.grid(row=index // columns, column=index % columns, sticky="nsew", padx=6, pady=6)
        container.bind("<Configure>", layout, add="+")
        layout()

    def _grade_ring(self, parent, score, size=118):
        """Орташа бағаның анимациялы сақинасы: доғаның түсі бағаға сай."""
        scale = parent._get_widget_scaling()
        side, width = int(size * scale), max(6, int(9 * scale))
        canvas = tk.Canvas(parent, width=side, height=side, highlightthickness=0, bd=0,
                           background=self.color("card"))
        canvas.create_oval(width, width, side - width, side - width, outline=self.color("track"),
                           width=width)
        if score is None:
            canvas.create_text(side / 2, side / 2, text="—", fill=self.color("secondary"),
                               font=(FONT, 20, "bold"))
            return canvas
        key, _ = ac.grade_band(score)
        arc = canvas.create_arc(width, width, side - width, side - width, start=90, extent=0,
                                style=tk.ARC, outline=GRADE_HEX[key], width=width)
        text = canvas.create_text(side / 2, side / 2, text="0", fill=GRADE_TEXT[key],
                                  font=(FONT, 19, "bold"))

        def step(t):
            canvas.itemconfigure(arc, extent=-359.9 * min(score, 100) / 100 * t)
            canvas.itemconfigure(text, text=f"{score * t:.1f}")
        self.animate(28, 20, step)
        return canvas

    def show_teacher_page(self):
        if ac.account_role() != "teacher":
            self._s_error("Бұл бөлім оқытушыға арналған.")
            self.switch_page("home")
            return
        roster = dm.list_students(include_demo=True)
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)
        self._journal_page = page
        self._journal_hero(page)
        if not roster:
            self.empty_note(page, "👥", "Әзірге студент жоқ",
                            "Студент аккаунтын тіркеңіз немесе демо нұсқамен бір рет кіріп шығыңыз.")
            return
        if self._teacher_student_id not in {s["user_id"] for s in roster}:
            self._teacher_student_id = roster[0]["user_id"]
        journal = ac.subject_journal(self._teacher_student_id)
        practicals = [t for t in ac.student_bundle(self._teacher_student_id)["tasks"]
                      if t.get("academic_practical")]
        subjects = [row["subject"] for row in journal["subjects"]]
        if self._teacher_subject not in ["Барлығы", *subjects]:
            self._teacher_subject = "Барлығы"

        self.section_header(page, "👥", "1. Студентті таңдаңыз",
                            "Студентті бассаңыз — оның барлық пәні мен бағасы ашылады", "primary", len(roster))
        self._journal_students(page, roster)

        start, middle, end = journal["semester"]
        self.section_header(
            page, "📊", f"2. Пәндер бойынша үлгерім · {journal['student']['name']}",
            f"Семестр {start:%d.%m.%Y} — {end:%d.%m.%Y} · АБ 1: 1–7 апта · АБ 2: 8–15 апта · "
            "Қорытынды = 0.6 × Рейтинг + 0.4 × Емтихан · пәнді бассаңыз — тек сол пәннің жұмыстары",
            "primary", len(subjects))
        self._journal_subjects(page, journal)

        title = "Барлық пәндер" if self._teacher_subject == "Барлығы" else self._teacher_subject
        anchor = ctk.CTkFrame(page, fg_color="transparent", height=1)
        anchor.pack(fill="x")
        self.section_header(page, "✍", f"3. Баға қою · {title}",
                            "Жұмысты таңдап, балл қойыңыз — түсі мен әріптік бағасы бірден көрінеді", "success")
        self._journal_grading(page, journal, practicals)

        self.section_header(page, "📒", "4. Бағалау журналы", "Соңғы қойылған бағалар — жаңасы жоғарыда",
                            "primary", len(journal["grades"]))
        self._journal_table(page, journal["grades"][:40])
        ctk.CTkFrame(page, fg_color="transparent", height=18).pack()
        saved, self._journal_scroll = self._journal_scroll, None

        def restore():
            if not page.winfo_exists():
                return
            if saved == "grading":
                page.update_idletasks()
                target = max(0.0, (anchor.winfo_y() - 10) / max(page.winfo_height(), 1))
            else:
                target = saved
            if target:
                page._parent_canvas.yview_moveto(target)
        self.after(120, restore)

    def _remember_journal_scroll(self):
        page = getattr(self, "_journal_page", None)
        try:
            self._journal_scroll = page._parent_canvas.yview()[0] if page and page.winfo_exists() else None
        except tk.TclError:
            self._journal_scroll = None

    def _journal_hero(self, page):
        hero = ctk.CTkFrame(page, fg_color="#181D42", corner_radius=24, border_width=0)
        hero.pack(fill="x", padx=25, pady=(20, 4))
        hero.grid_columnconfigure(0, weight=1)
        text = ctk.CTkFrame(hero, fg_color="transparent")
        text.grid(row=0, column=0, sticky="w", padx=26, pady=(22, 10))
        ctk.CTkLabel(text, text="🧾 Бағалау журналы", font=(FONT, 28, "bold"),
                     text_color="#FFFFFF").pack(anchor="w")
        ctk.CTkLabel(text, text=f"{dm.current_fullname()} · Студент → пән → практикалық жұмыс → баға",
                     font=(FONT, 14), text_color="#C9C3FF").pack(anchor="w", pady=(2, 0))
        legend = ctk.CTkFrame(hero, fg_color="transparent")
        legend.grid(row=1, column=0, columnspan=2, sticky="w", padx=24, pady=(0, 22))
        ctk.CTkLabel(legend, text="Түс шкаласы:", font=(FONT, 12, "bold"),
                     text_color="#C9C3FF").pack(side="left", padx=(2, 8))
        for caption, key in GRADE_LEGEND:
            self.make_chip(legend, caption, GRADE_HEX[key],
                           "#3B2A00" if key == "yellow" else "#FFFFFF").pack(side="left", padx=3)
        ctk.CTkButton(hero, text="📈 Студент есебі", width=160, height=40, fg_color="#2A3170",
                      hover_color="#353D85", text_color="#FFFFFF",
                      command=lambda: self.open_student_analytics(self._teacher_student_id)).grid(
            row=0, column=1, padx=24)

    def _journal_students(self, page, roster):
        grid = ctk.CTkFrame(page, fg_color="transparent")
        grid.pack(fill="x", padx=19)
        cards = []
        for student in roster:
            overall = ac.subject_journal(student["user_id"])["overall"]
            selected = student["user_id"] == self._teacher_student_id
            card = ctk.CTkFrame(grid, fg_color=self.color("light_blue" if selected else "card"),
                                corner_radius=18, border_width=2,
                                border_color=self.color("primary") if selected else self.color("border"))
            card.grid_columnconfigure(1, weight=1)
            self.make_avatar(card, student["name"], size=46,
                             fg_color=self.color("primary") if selected else self.color("track"),
                             text_color="#FFFFFF" if selected else self.color("primary")).grid(
                row=0, column=0, rowspan=2, padx=(14, 10), pady=14)
            ctk.CTkLabel(card, text=student["name"], font=(FONT, 14, "bold"), anchor="w",
                         text_color=self.color("text")).grid(row=0, column=1, sticky="sw", pady=(14, 0))
            key, label = ac.grade_band(overall)
            ctk.CTkLabel(card, text=f"{label} · {student['tasks_done']}/{student['tasks_total']} жұмыс",
                         font=(FONT, 11), anchor="w", text_color=self.color("secondary")).grid(
                row=1, column=1, sticky="nw", pady=(0, 14))
            ctk.CTkLabel(card, text=self._fmt_score(overall), font=(FONT, 22, "bold"),
                         text_color=self.grade_text_color(overall)).grid(row=0, column=2, rowspan=2, padx=16)
            self.bind_click(card, lambda sid=student["user_id"]: self._select_teacher_student(sid))
            cards.append(card)
        self._responsive_grid(grid, cards, ((1250, 4), (900, 3), (560, 2), (0, 1)))

    def _journal_subjects(self, page, journal):
        bar = ctk.CTkFrame(page, fg_color="transparent")
        bar.pack(fill="x", padx=25, pady=(0, 4))
        everything = self._teacher_subject == "Барлығы"
        ctk.CTkButton(bar, text="📚 Барлық пәндер", width=150, height=32,
                      fg_color=self.color("primary") if everything else self.color("light_blue"),
                      text_color="#FFFFFF" if everything else self.color("primary"),
                      hover_color=self.color("primary_dark") if everything else self.color("hover"),
                      command=lambda: self._select_teacher_subject("Барлығы")).pack(side="left")
        if journal["overall"] is not None:
            ctk.CTkLabel(bar, text="Семестрдегі жалпы орташа:", font=(FONT, 13),
                         text_color=self.color("secondary")).pack(side="left", padx=(16, 6))
            self.grade_chip(bar, journal["overall"]).pack(side="left")
        grid = ctk.CTkFrame(page, fg_color="transparent")
        grid.pack(fill="x", padx=19)
        cards = [self._journal_subject_card(grid, row) for row in journal["subjects"]]
        self._responsive_grid(grid, cards, ((1000, 3), (680, 2), (0, 1)))

    def _journal_subject_card(self, parent, row):
        selected = row["subject"] == self._teacher_subject
        dark = ctk.get_appearance_mode() == "Dark"
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18, border_width=2,
                            border_color=self.color("primary") if selected else self.color("border"))
        head = ctk.CTkFrame(card, fg_color=("#2A3150" if dark else "#8E9FA8") if not selected
                            else self.color("primary"), corner_radius=16, border_width=0)
        head.pack(fill="x", padx=3, pady=(3, 0))
        title = ctk.CTkLabel(head, text=row["subject"], font=(FONT, 16, "bold"), text_color="#FFFFFF",
                             justify="center", wraplength=300)
        title.pack(fill="x", padx=14, pady=14)
        self.auto_wrap(title, head, pad=30)
        teachers = ", ".join(row["teachers"]) if row["teachers"] else "Оқытушы әлі баға қоймаған"
        teacher = ctk.CTkLabel(card, text=teachers, font=(FONT, 12), justify="center", wraplength=300,
                               text_color=self.color("text"))
        teacher.pack(fill="x", padx=12, pady=(8, 0))
        self.auto_wrap(teacher, card, pad=30)
        key, label = ac.grade_band(row["current"])
        if key != "none":
            self._grade_ring(card, row["current"]).pack(pady=(10, 2))
            self.make_chip(card, label, GRADE_HEX[key], "#3B2A00" if key == "yellow" else "#FFFFFF").pack()
        else:
            ctk.CTkLabel(card, text="📭  Бұл семестрде баға әлі жоқ", font=(FONT, 13),
                         fg_color=self.color("bg"), corner_radius=12, height=40,
                         text_color=self.color("secondary")).pack(fill="x", padx=14, pady=(10, 0))

        metrics = ctk.CTkFrame(card, fg_color="transparent")
        metrics.pack(fill="x", padx=10, pady=(10, 4))
        metrics.grid_columnconfigure((0, 1, 2), weight=1, uniform="metric")
        if row["exam"] is not None:
            exam_text, exam_color = self._fmt_score(row["exam"]), self.grade_text_color(row["exam"])
        elif row["admitted"] is False:
            exam_text, exam_color = "жіберілмеген", GRADE_TEXT["red"]
        elif row["admitted"]:
            exam_text, exam_color = "жіберілді", GRADE_TEXT["green"]
        else:
            exam_text, exam_color = "—", self.color("secondary")
        cells = ((self._fmt_score(row["current"]), "Орт.ағым.", self.grade_text_color(row["current"])),
                 (self._fmt_score(row["ab1"]), "АБ 1", self.grade_text_color(row["ab1"])),
                 (self._fmt_score(row["ab2"]), "АБ 2", self.grade_text_color(row["ab2"])),
                 (self._fmt_score(row["rating"]), "Рейтинг", self.grade_text_color(row["rating"])),
                 (exam_text, "Емт.", exam_color),
                 (self._fmt_score(row["final"]), "Қорытынды", self.grade_text_color(row["final"])))
        for index, (value, caption, color) in enumerate(cells):
            cell = ctk.CTkFrame(metrics, fg_color=self.color("bg"), corner_radius=12)
            cell.grid(row=index // 3, column=index % 3, sticky="nsew", padx=3, pady=3)
            ctk.CTkLabel(cell, text=value, font=(FONT, 20 if len(value) <= 6 else 13, "bold"),
                         text_color=color).pack(pady=(10, 0))
            ctk.CTkLabel(cell, text=caption, font=(FONT, 11),
                         text_color=self.color("secondary")).pack(pady=(0, 9))
        progress = row["graded"] / row["practicals"] if row["practicals"] else 0
        footer = ctk.CTkFrame(card, fg_color="transparent")
        footer.pack(fill="x", padx=14, pady=(4, 14))
        ctk.CTkLabel(footer, text=f"Бағаланды: {row['graded']}/{row['practicals']} практика",
                     font=(FONT, 11), text_color=self.color("secondary")).pack(anchor="w")
        bar = ctk.CTkProgressBar(footer, height=8, fg_color=self.color("track"),
                                 progress_color=GRADE_HEX.get(key, self.color("primary")))
        bar.pack(fill="x", pady=(4, 0))
        self.fill_bar(bar, min(progress, 1.0))
        self.bind_click(card, lambda subject=row["subject"]: self._select_teacher_subject(subject))
        return card

    def _journal_grading(self, page, journal, practicals):
        subject = self._teacher_subject
        items = [t for t in practicals if subject == "Барлығы" or t["subject"] == subject]
        grades = {g["task_id"]: g for g in journal["grades"]}
        actions = ctk.CTkFrame(page, fg_color="transparent")
        actions.pack(fill="x", padx=25, pady=(0, 6))
        ctk.CTkButton(actions, text="➕ Кестеден практика қосу", width=210, height=36,
                      fg_color=self.color("light_blue"), text_color=self.color("primary"),
                      hover_color=self.color("hover"), command=self._teacher_add_practicals).pack(side="left")
        if not items:
            self.empty_note(page, "📝", "Бұл пәнде практикалық жұмыс жоқ",
                            "«➕ Кестеден практика қосу» батырмасымен кестедегі пәндерге жұмыс қосыңыз.")
            return
        items.sort(key=lambda t: (t["id"] in grades, t.get("deadline", ""), t["id"]))
        if self._teacher_task_id not in {t["id"] for t in items}:
            self._teacher_task_id = items[0]["id"]
        self._teacher_items = {t["id"]: t for t in items}
        self._teacher_grades = grades

        body = ctk.CTkFrame(page, fg_color="transparent")
        body.pack(fill="x", padx=19)
        left = ctk.CTkFrame(body, fg_color=self.color("card"), corner_radius=20)
        right = ctk.CTkFrame(body, fg_color="transparent")
        graded = sum(t["id"] in grades for t in items)
        ctk.CTkLabel(left, text=f"📋 Жұмыстар · {graded}/{len(items)} бағаланды", font=(FONT, 15, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=16, pady=(14, 6))
        self._teacher_rows = {}
        limit = 8 if subject == "Барлығы" else 80
        for task in items[:limit]:
            self._teacher_rows[task["id"]] = self._journal_work_row(left, task, grades.get(task["id"]))
        if len(items) > limit:
            ctk.CTkLabel(left, text=f"＋ тағы {len(items) - limit} жұмыс · толық тізім үшін жоғарыдан пәнді таңдаңыз",
                         font=(FONT, 12), wraplength=360, justify="left",
                         text_color=self.color("secondary")).pack(anchor="w", padx=16, pady=(6, 0))
        ctk.CTkFrame(left, fg_color="transparent", height=8).pack()
        self._journal_form(right)

        def layout(_event=None):
            try:
                wide = body.winfo_width() / body._get_widget_scaling() >= 1050
            except tk.TclError:
                return
            if getattr(body, "_wide", None) == wide:
                return
            body._wide = wide
            body.grid_columnconfigure(0, weight=2 if wide else 1, uniform="grading" if wide else "")
            body.grid_columnconfigure(1, weight=3 if wide else 0, uniform="grading" if wide else "")
            left.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
            right.grid(row=0 if wide else 1, column=1 if wide else 0, sticky="nsew", padx=6, pady=6)
        body.bind("<Configure>", layout, add="+")
        layout()
        self._select_practical(self._teacher_task_id)

    def _journal_work_row(self, parent, task, grade):
        row = ctk.CTkFrame(parent, fg_color=self.color("bg"), corner_radius=14, border_width=2,
                           border_color=self.color("bg"))
        row.pack(fill="x", padx=12, pady=3)
        row.grid_columnconfigure(0, weight=1)
        title = ctk.CTkLabel(row, text=task["title"], font=(FONT, 13, "bold"), anchor="w", justify="left",
                             wraplength=300, text_color=self.color("text"))
        title.grid(row=0, column=0, sticky="ew", padx=(12, 6), pady=(10, 0))
        self.auto_wrap(title, row, pad=150)
        meta = ctk.CTkLabel(row, text=f"{task['subject']} · мерзімі {format_short_date(task.get('deadline', '—'))}",
                            font=(FONT, 11), anchor="w", justify="left", wraplength=300,
                            text_color=self.color("secondary"))
        meta.grid(row=1, column=0, sticky="ew", padx=(12, 6), pady=(0, 10))
        self.auto_wrap(meta, row, pad=150)
        self.grade_chip(row, grade["score"] if grade else None, "/100" if grade else "").grid(
            row=0, column=1, rowspan=2, padx=12)
        self.bind_click(row, lambda tid=task["id"]: self._select_practical(tid))
        return row

    def _journal_form(self, column):
        form = ctk.CTkFrame(column, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=self.color("light_blue"))
        form.pack(fill="x")
        self._teacher_form_title = ctk.CTkLabel(form, text="", font=(FONT, 19, "bold"), anchor="w",
                                                justify="left", text_color=self.color("text"))
        self._teacher_form_title.pack(fill="x", padx=20, pady=(18, 0))
        self.auto_wrap(self._teacher_form_title, form, pad=40)
        self._teacher_form_meta = ctk.CTkLabel(form, text="", font=(FONT, 12), anchor="w",
                                               text_color=self.color("secondary"))
        self._teacher_form_meta.pack(fill="x", padx=20)
        rubric_box = ctk.CTkFrame(form, fg_color=self.color("bg"), corner_radius=14)
        rubric_box.pack(fill="x", padx=18, pady=(10, 6))
        self._teacher_rubric = ctk.CTkLabel(rubric_box, text="", font=(FONT, 12), anchor="w",
                                            justify="left", text_color=self.color("secondary"))
        self._teacher_rubric.pack(fill="x", padx=14, pady=10)
        self.auto_wrap(self._teacher_rubric, rubric_box, pad=28)

        preview = ctk.CTkFrame(form, fg_color="transparent")
        preview.pack(fill="x", padx=20, pady=(8, 0))
        self._teacher_preview = ctk.CTkLabel(preview, text="—", font=(FONT, 46, "bold"),
                                             text_color=self.color("secondary"))
        self._teacher_preview.pack(side="left")
        info = ctk.CTkFrame(preview, fg_color="transparent")
        info.pack(side="left", padx=14)
        ctk.CTkLabel(info, text="/ 100 балл", font=(FONT, 14),
                     text_color=self.color("secondary")).pack(anchor="w")
        self._teacher_band = ctk.CTkLabel(info, text="Балл енгізіңіз", font=(FONT, 15, "bold"),
                                          text_color=self.color("secondary"))
        self._teacher_band.pack(anchor="w")

        ctk.CTkLabel(form, text="Баға, 0–100 балл", font=(FONT, 12, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w", padx=20, pady=(10, 2))
        self._teacher_score = ctk.CTkEntry(form, height=48, font=(FONT, 20, "bold"),
                                           placeholder_text="Мысалы: 92.5", fg_color=self.color("bg"),
                                           border_color=self.color("track"), text_color=self.color("text"))
        self._teacher_score.pack(fill="x", padx=18)
        self._teacher_score.bind("<KeyRelease>", lambda _e: self._update_grade_preview(), add="+")
        quick = ctk.CTkFrame(form, fg_color="transparent")
        quick.pack(fill="x", padx=16, pady=(8, 0))
        for value in QUICK_SCORES:
            key, _ = ac.grade_band(value)
            ctk.CTkButton(quick, text=str(value), width=48, height=34, fg_color=GRADE_HEX[key],
                          hover_color=GRADE_HEX[key], font=(FONT, 13, "bold"),
                          text_color="#3B2A00" if key == "yellow" else "#FFFFFF",
                          command=lambda v=value: self._quick_score(v)).pack(side="left", padx=2, pady=2)

        dates = ctk.CTkFrame(form, fg_color="transparent")
        dates.pack(fill="x", padx=18, pady=(12, 0))
        ctk.CTkLabel(dates, text="Бағалау күні (ДД.АА.ЖЖЖЖ)", font=(FONT, 12, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w")
        self._teacher_date = ctk.CTkEntry(dates, height=40, font=(FONT, 15), fg_color=self.color("bg"),
                                          border_color=self.color("track"), text_color=self.color("text"))
        self._teacher_date.pack(fill="x")
        hint = ctk.CTkLabel(dates, text="", font=(FONT, 11), anchor="w",
                            text_color=self.color("secondary"))
        hint.pack(fill="x")
        self._teacher_date_check = self.bind_date_validation(self._teacher_date, hint)
        ctk.CTkLabel(form, text="Оқытушы пікірі", font=(FONT, 12, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w", padx=20, pady=(10, 2))
        self._teacher_feedback = ctk.CTkTextbox(form, height=90, font=(FONT, 14), wrap="word",
                                                fg_color=self.color("bg"), text_color=self.color("text"),
                                                border_width=1, border_color=self.color("track"))
        self._teacher_feedback.pack(fill="x", padx=18)
        ctk.CTkButton(form, text="✓  Бағаны сақтау", height=48, font=(FONT, 16, "bold"),
                      command=self._save_teacher_grade).pack(fill="x", padx=18, pady=(14, 20))
        self._journal_exam_card(column)

    def _journal_exam_card(self, column):
        subject = self._teacher_subject
        card = ctk.CTkFrame(column, fg_color=self.color("card_blue"), corner_radius=20)
        card.pack(fill="x", pady=(12, 0))
        ctk.CTkLabel(card, text="🎓 Емтихан бағасы", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=20, pady=(16, 2))
        if subject == "Барлығы":
            ctk.CTkLabel(card, text="Емтихан қою үшін жоғарыдағы пән карточкаларының бірін таңдаңыз.",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(anchor="w", padx=20,
                                                                                    pady=(0, 16))
            return
        ctk.CTkLabel(card, text=f"{subject} · Қорытынды = 0.6 × Рейтинг + 0.4 × Емтихан",
                     font=(FONT, 12), text_color=self.color("secondary"), wraplength=520,
                     justify="left").pack(anchor="w", padx=20)
        line = ctk.CTkFrame(card, fg_color="transparent")
        line.pack(fill="x", padx=18, pady=(8, 16))
        score = ctk.CTkEntry(line, width=140, height=40, font=(FONT, 16, "bold"), placeholder_text="0–100",
                             fg_color=self.color("card"), border_color=self.color("track"),
                             text_color=self.color("text"))
        score.pack(side="left")
        day = ctk.CTkEntry(line, width=150, height=40, font=(FONT, 14), fg_color=self.color("card"),
                           border_color=self.color("track"), text_color=self.color("text"))
        day.insert(0, date.today().strftime("%d.%m.%Y"))
        day.pack(side="left", padx=8)

        def save():
            try:
                record = ac.set_exam_score(self._teacher_student_id, subject,
                                           score.get().replace(",", "."), day.get())
            except (ValueError, PermissionError) as error:
                self._s_error(error)
                return
            self._remember_journal_scroll()
            self.refresh_dashboard()
            self.show_toast(f"🎓 Емтихан: {record['score']:g}/100 сақталды")
        ctk.CTkButton(line, text="Емтиханды сақтау", width=160, height=40, command=save).pack(side="left")

    def _select_practical(self, task_id):
        """Жұмысты таңдағанда форма бетті қайта салмай жаңарады (айналдыру орны сақталады)."""
        task = self._teacher_items.get(task_id)
        if task is None:
            return
        self._teacher_task_id = task_id
        for tid, row in self._teacher_rows.items():
            try:
                row.configure(fg_color=self.color("light_blue" if tid == task_id else "bg"),
                              border_color=self.color("primary") if tid == task_id else self.color("bg"))
            except tk.TclError:
                pass
        grade = self._teacher_grades.get(task_id)
        self._teacher_form_title.configure(text=task["title"])
        self._teacher_form_meta.configure(
            text=f"📘 {task['subject']} · мерзімі {format_short_date(task.get('deadline', '—'))}" +
                 (f" · соңғы баға {grade['teacher_name']}" if grade else " · әзірге бағаланбаған"))
        self._teacher_rubric.configure(text=(task.get("instructions", "") + "\n\n" +
                                             task.get("rubric", "")).strip() or "Критерий көрсетілмеген.")
        self._teacher_score.delete(0, "end")
        self._teacher_feedback.delete("1.0", "end")
        self._teacher_date.delete(0, "end")
        self._teacher_date.insert(0, format_short_date(grade["assessed_on"]) if grade
                                  else date.today().strftime("%d.%m.%Y"))
        if grade:
            self._teacher_score.insert(0, f"{grade['score']:g}")
            self._teacher_feedback.insert("1.0", grade.get("feedback", ""))
        self._teacher_date_check()
        self._update_grade_preview()

    def _quick_score(self, value):
        self._teacher_score.delete(0, "end")
        self._teacher_score.insert(0, str(value))
        self._update_grade_preview()

    def _update_grade_preview(self):
        text = self._teacher_score.get().strip().replace(",", ".")
        try:
            score = float(text)
            valid = 0 <= score <= 100
        except ValueError:
            score, valid = None, False
        if not text:
            self._teacher_preview.configure(text="—", text_color=self.color("secondary"))
            self._teacher_band.configure(text="Балл енгізіңіз", text_color=self.color("secondary"))
            self._teacher_score.configure(border_color=self.color("track"))
            return
        if not valid:
            self._teacher_preview.configure(text="?", text_color=GRADE_TEXT["red"])
            self._teacher_band.configure(text="⚠ 0–100 аралығындағы сан", text_color=GRADE_TEXT["red"])
            self._teacher_score.configure(border_color=GRADE_HEX["red"])
            return
        key, label = ac.grade_band(score)
        grade = letter_grade(score)
        self._teacher_preview.configure(text=f"{score:g}", text_color=GRADE_TEXT[key])
        self._teacher_band.configure(text=f"{label} · {grade['letter']} · {grade['traditional']}",
                                     text_color=GRADE_TEXT[key])
        self._teacher_score.configure(border_color=GRADE_HEX[key])

    def _journal_table(self, page, grades):
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20)
        card.pack(fill="x", padx=25, pady=(0, 6))
        if not grades:
            ctk.CTkLabel(card, text="Әзірге баға қойылмаған.", font=(FONT, 13),
                         text_color=self.color("secondary")).pack(pady=20)
            return
        table = ctk.CTkFrame(card, fg_color="transparent")
        table.pack(fill="x", padx=10, pady=10)
        headers = ("Күні", "Пән", "Жұмыс", "Баға", "Оқытушы", "Пікір")
        for column, weight in enumerate((0, 2, 3, 0, 1, 3)):
            table.grid_columnconfigure(column, weight=weight)
        for column, caption in enumerate(headers):
            head = ctk.CTkFrame(table, fg_color=self.color("light_blue"), corner_radius=0, border_width=0)
            head.grid(row=0, column=column, sticky="nsew")
            ctk.CTkLabel(head, text=caption, font=(FONT, 13, "bold"), anchor="w", height=38,
                         text_color=self.color("primary")).pack(fill="x", padx=10)
        for index, grade in enumerate(grades, start=1):
            stripe = self.color("bg") if index % 2 == 0 else self.color("card")
            values = (format_short_date(grade["assessed_on"]), grade["subject"], grade["task_title"],
                      None, grade.get("teacher_name", "—"), grade.get("feedback") or "—")
            for column, value in enumerate(values):
                cell = ctk.CTkFrame(table, fg_color=stripe, corner_radius=0, border_width=0)
                cell.grid(row=index, column=column, sticky="nsew")
                if column == 3:
                    self.grade_chip(cell, grade["score"]).pack(padx=10, pady=8)
                    continue
                ctk.CTkLabel(cell, text=value, font=(FONT, 12, "bold" if column == 0 else "normal"),
                             anchor="w", justify="left", wraplength=230 if column in (1, 2, 5) else 140,
                             text_color=self.color("text" if column in (0, 2) else "secondary")).pack(
                    fill="x", padx=10, pady=8)

    def _select_teacher_student(self, student_id):
        self._teacher_student_id = student_id
        self._teacher_subject = "Барлығы"
        self._teacher_task_id = None
        self._remember_journal_scroll()
        self.refresh_dashboard()

    def _select_teacher_subject(self, subject):
        self._teacher_subject = subject
        self._teacher_task_id = None
        self._journal_scroll = "grading"
        self.refresh_dashboard()

    def _teacher_add_practicals(self):
        added = ac.ensure_practicals(self._teacher_student_id)
        self.refresh_dashboard()
        self.show_toast(f"✓ {added} практикалық жұмыс қосылды")

    def _save_teacher_grade(self):
        try:
            if self._teacher_task_id is None:
                raise ValueError("Алдымен практикалық жұмысты таңдаңыз.")
            record = ac.grade_practical(self._teacher_student_id, self._teacher_task_id,
                                        self._teacher_score.get().replace(",", "."), self._teacher_date.get(),
                                        self._input_value(self._teacher_feedback))
            self._remember_journal_scroll()
            self.refresh_dashboard()
            key, label = ac.grade_band(record["score"])
            self.show_toast(f"✓ {record['score']:g}/100 · {label} — студент статистикасында көрінеді")
        except (ValueError, TypeError, PermissionError) as error:
            self._s_error(error)

    # ---------------- ANALYTICS ----------------
    def open_student_analytics(self,student_id):
        self._analytics_student_id=student_id
        self._academic_subject="Барлығы"
        self.switch_page("analytics")

    def show_analytics_page(self):
        teacher=ac.account_role()=="teacher"
        if not teacher:
            self._analytics_student_id=dm.current_user_id()
        elif self._analytics_student_id is None:
            roster=dm.list_students(include_demo=True)
            self._analytics_student_id=roster[0]["user_id"] if roster else None
        page=self._service_page("📈 Статистика", "Барлық нәтижелер бір бөлімде: бағалар, графиктер, практикалар және апталық есеп.")
        if self._analytics_student_id is None:
            self._s_label(page,"Есеп үшін алдымен оқушы таңдаңыз.",16)
            return
        controls=self._s_card(page)
        if teacher:
            roster=dm.list_students(include_demo=True)
            mapping={f"{s['name']} · #{s['user_id']}":s["user_id"] for s in roster}
            selected=next((k for k,v in mapping.items() if v==self._analytics_student_id),next(iter(mapping)))
            widget=self._s_entry(controls,"Оқушы",selected,values=list(mapping))
            widget.configure(state="readonly",command=lambda label:self.open_student_analytics(mapping[label]))
        bundle=ac.student_bundle(self._analytics_student_id)
        subjects=["Барлығы"]+sorted(set(ac.schedule_subjects(bundle.get("lessons"))) |
                                   {g["subject"] for g in bundle["assessment"]["grades"]} |
                                   {t.get("subject") or "Жалпы" for t in bundle["tasks"]})
        if self._academic_subject not in subjects:
            self._academic_subject="Барлығы"
        self._week_entry=self._s_entry(controls,"Аптаға кіретін кез келген күн (КК.АА.ЖЖЖЖ)",self._academic_week.strftime("%d.%m.%Y"))
        self._analytics_subject_widget=self._s_entry(controls,"Пән",self._academic_subject,values=subjects)
        self._analytics_subject_widget.configure(state="readonly")
        row=self._s_actions(controls)
        self._s_button(row,"↻ Жаңарту",self._refresh_analytics)
        self._s_button(row,"‹ Алдыңғы апта",lambda:self._move_analytics_week(-1),secondary=True)
        self._s_button(row,"PDF есеп ↓",self._export_academic_pdf,secondary=True)
        snapshot=ac.weekly_snapshot(self._analytics_student_id,self._academic_week,self._academic_subject)
        self._academic_snapshot=snapshot
        self._s_label(page,snapshot["student"]["name"]+" · "+format_short_date(snapshot["start"])+" — "+format_short_date(snapshot["end"]),
                      19,True)
        summary=snapshot["summary"]
        def n(value):
            return "—" if value is None else f"{value:.2f}"
        tile=self._s_card(page,"light_blue")
        self._s_label(tile,f"Апталық орташа: {n(summary['mean'])} / 100",25,True,padx=20,pady=(18,8))
        self._s_label(tile,f"{summary['n']} баға · Медиана {n(summary['median'])} · Станд. ауытқу {n(summary['std'])}",
                      13,padx=20)
        change="Салыстыру үшін екі аптада да баға болуы керек." if summary["change"] is None else f"Алдыңғы аптадан өзгеріс: {summary['change']:+.2f} балл"
        self._s_label(tile,change,12,color="secondary",padx=20,pady=(4,18))
        self._s_label(page,"Бағалар · барлық 5 график",21,True,pady=(12,10))
        for kind in GRADE_CHARTS:
            holder=self._s_card(page)
            self._embed_academic_chart(holder,snapshot,kind)
            self._s_label(holder,CHART_NOTES[kind],11,color="secondary",padx=18,pady=(0,15))
        task=snapshot["task_summary"]
        task_block=self._s_card(page,"card_mint")
        self._s_label(task_block,"Тапсырмалар статистикасы",21,True,padx=20,pady=(18,8))
        self._s_label(task_block,f"Барлығы {task['total']} · Орындалған {task['completed']} · "
                      f"Қалған {task['pending']} · Мерзімі өткен {task['overdue']}",14,True,padx=20)
        progress=ctk.CTkProgressBar(task_block,progress_color=self.color("success"))
        progress.set(task["percent"]/100)
        progress.pack(fill="x",padx=20,pady=12)
        self._s_label(task_block,f"Орындалуы: {task['percent']:.1f}% · Орындалмаған барлығы: {task['incomplete']}",
                      12,color="secondary",padx=20,pady=(0,18))
        for kind in TASK_CHARTS:
            holder=self._s_card(page)
            self._embed_academic_chart(holder,snapshot,kind)
            self._s_label(holder,CHART_NOTES[kind],11,color="secondary",padx=18,pady=(0,15))
        journal=self._s_card(page)
        self._s_label(journal,"Бағалау журналы · барлық нәтижелер",20,True,padx=18,pady=(18,8))
        if not snapshot["grades"]:
            self._s_label(journal,"Бұл аптаға баға қойылмаған.",13,padx=12)
        for grade in sorted(snapshot["grades"],key=lambda g:g["assessed_on"],reverse=True):
            self._s_label(journal,f"{format_short_date(grade['assessed_on'])} · {grade['score']:g}/100 · {grade['subject']}\n"
                          f"{grade['task_title']}\n{grade['teacher_name']}: {grade.get('feedback') or 'Пікір жоқ'}",
                          12,padx=12,pady=(8,12))
        detail=self._s_card(page)
        self._s_label(detail,"Математикалық қорытынды",18,True,padx=18,pady=(15,6))
        modes=summary["modes"]
        mode="Баға жоқ" if modes is None else (", ".join(f"{v:g}" for v in modes) if modes else "Қайталанатын баға жоқ")
        self._s_label(detail,f"Мода: {mode}\nДисперсия (N): {n(summary['variance'])}\n"
                      f"Минимум: {n(summary['min'])} · Максимум: {n(summary['max'])} · Ауқым: {n(summary['range'])}",
                      13,padx=18)
        for s,mean in snapshot["subject_means"].items():
            self._s_label(detail,f"{s}: {mean:.2f}",12,color="secondary",padx=18)
        self._s_label(detail,"Әр практикалық жұмыс тең салмақпен есептеледі. Бағасыз күндер нөл емес. "
                      "Бұл академиялық баға қоюдың университет ережесін алмастырмайды.",11,color="secondary",padx=18,pady=(8,15))
        bottom=self._s_actions(page)
        self._s_button(bottom,"Барлық есепті PDF ↓",self._export_academic_pdf)

    def _embed_academic_chart(self,holder,snapshot,kind):
        from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
        fig=create_figure(snapshot,kind,dark=ctk.get_appearance_mode()=="Dark")
        canvas=FigureCanvasTkAgg(fig,master=holder)
        widget=canvas.get_tk_widget()
        # CTk restores focus asynchronously after a Windows title-bar theme change.
        # That callback may run after a chart has been replaced.
        def safe_focus():
            try:
                if widget.winfo_exists():
                    widget.tk.call("focus",widget._w)
            except tk.TclError:
                pass
        widget.focus=widget.focus_set=safe_focus
        widget.configure(height=410)
        widget.pack(fill="x",expand=True,padx=5,pady=5)
        canvas.draw()
        self._academic_canvases.append(canvas)

    def _refresh_analytics(self):
        day=parse_deadline(self._week_entry.get())
        if day is None:
            self._s_error("Күнді КК.АА.ЖЖЖЖ форматында енгізіңіз.")
            return
        self._academic_week=ac.week_start(day)
        self._academic_subject=self._analytics_subject_widget.get()
        self.refresh_dashboard()

    def _move_analytics_week(self,amount):
        self._academic_week += timedelta(weeks=amount)
        self._academic_subject=self._analytics_subject_widget.get()
        self.refresh_dashboard()

    def _export_academic_pdf(self):
        try:
            day=parse_deadline(self._week_entry.get())
            if day is None:
                raise ValueError("Апта күнін дұрыс енгізіңіз.")
            snapshot=ac.weekly_snapshot(self._analytics_student_id,day,self._analytics_subject_widget.get())
            path=filedialog.asksaveasfilename(parent=self,title="Апталық есепті PDF сақтау",defaultextension=".pdf",
                filetypes=[("PDF есеп","*.pdf")],initialfile=f"weekly-{snapshot['user_id']}-{snapshot['start']}.pdf")
            if not path:
                return
            self.configure(cursor="watch")
            self.update_idletasks()
            try:
                result=export_weekly_report(path,snapshot)
            finally:
                self.configure(cursor="")
            messagebox.showinfo("PDF есеп дайын",f"Барлық графиктер мен бағалау журналы сақталды:\n{result}",parent=self)
        except (ValueError,PermissionError,OSError,ImportError) as error:
            self._s_error(error)

"""Additive service screens; the existing application pages remain independent."""

import os
import time
import tkinter as tk
from datetime import date, timedelta
from tkinter import filedialog, messagebox

from utils import data_manager as dm
from utils import services as svc
from utils.assistant import answer_question
from utils.design import ctk
from utils.documents import DOCUMENT_TYPES, DOCUMENT_NOTES, FIELD_LABELS, build_document, export_pdf, preview_text
from utils.helpers import format_short_date, letter_grade, parse_deadline
from utils.models3d import StudyModels3D

FONT = "Segoe UI"
SERVICE_ROUTES = {"services", "planner", "cards", "simulator", "exam", "activity", "assistant", "documents"}
SERVICE_CARDS = (
    ("analytics", "▥", "Статистика", "Барлық нәтижелер бір бөлімде: 5 график, тапсырмалар, математикалық есеп және PDF.", "АНАЛИТИКА + PDF", "#5188CE"),
    ("assistant", "✦", "Smart көмекші", "Платформа туралы сұра. Өз кестең мен тапсырмаларыңды біл.", "ОФЛАЙН ЧАТ", "#7662EA"),
    ("documents", "▤", "Құжаттар", "Анықтама және өтініш үлгілерін дайындап, PDF сақта.", "6 PDF ҮЛГІСІ", "#19A78F"),
    ("planner", "◷", "Ақылды жоспар", "Бос уақыт, дедлайн және сабақтарыңа сай оқу жоспары.", "КҮНІҢДІ РЕТТЕ", "#4F83D8"),
    ("cards", "▱", "Ұмытпа!", "Қайталау карточкалары: қиын сұраққа көбірек көңіл бөл.", "ЕСТЕ САҚТА", "#D48B45"),
    ("simulator", "◎", "Баға симуляторы", "Мақсатыңа жету үшін емтиханнан қанша балл қажет?", "НӘТИЖЕНІ БОЛЖА", "#C065A3"),
    ("exam", "✓", "Емтихан режимі", "Уақытпен сынақ тапсыр. Қателеріңнен қайта дайындал.", "ӨЗІҢДІ ТЕКСЕР", "#7864D8"),
    ("activity", "▦", "Оқу ізім", "12 аптаның белсенділік картасы және апталық есеп.", "ӨСУІҢДІ КӨР", "#209EAD"),
)


class ServicesMixin:
    def _init_services(self):
        if getattr(self, "_exam_job", None) is not None:
            self.after_cancel(self._exam_job)
        self._exam_session = None
        self._exam_result = None
        self._exam_job = None
        self._chat_history = []
        self._document_draft = {}
        self._document_kind = "study"
        self._document_inputs = {}
        self._document_preview_spec = None
        self._service_dialog = None
        self._plan_preview = None
        self._card_filter = "Барлығы"
        self._card_revealed = False
        self._card_form_open = False
        self._question_form_open = False
        self._model_paused = False

    def _leave_services(self):
        if getattr(self, "active_page", "") == "documents":
            for key, widget in self._document_inputs.items():
                if widget.winfo_exists():
                    self._document_draft[key] = self._input_value(widget)
            # Sensitive document fields are cleared when leaving this service.
            self._document_draft.pop("iin", None)
            self._document_preview_spec = None
            self._document_inputs = {}
        if self._service_dialog is not None:
            if self._service_dialog.winfo_exists():
                self._service_dialog.destroy()
            self._service_dialog = None

    def _service_page(self, title, subtitle):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)
        top = ctk.CTkFrame(page, fg_color="transparent")
        top.pack(fill="x", padx=24, pady=(18, 6))
        ctk.CTkButton(top, text="‹  Қызметтер", width=125, height=32,
                      fg_color=self.color("light_blue"), text_color=self.color("primary"),
                      hover_color=self.color("hover"),
                      command=lambda: self.switch_page("services")).pack(side="left")
        ctk.CTkButton(top, text="✦  Көмекші", width=120, height=32,
                      fg_color="transparent", text_color=self.color("primary"),
                      command=lambda: self.switch_page("assistant")).pack(side="right")
        self._s_label(page, title, 26, True, pady=(8, 2))
        self._s_label(page, subtitle, 13, color="secondary", pady=(0, 16))
        return page

    def _s_label(self, parent, text, size=13, bold=False, color="text", padx=24, pady=(4, 4)):
        label = ctk.CTkLabel(parent, text=text, font=(FONT, size, "bold" if bold else "normal"),
                             text_color=self.color(color), anchor="w", justify="left", wraplength=600)
        label.pack(fill="x", padx=padx, pady=pady)
        self.auto_wrap(label, parent, pad=padx*2)
        return label

    def _s_card(self, parent, color="card"):
        card = ctk.CTkFrame(parent, corner_radius=20, fg_color=self.color(color))
        card.pack(fill="x", padx=24, pady=(0, 14))
        return card

    def _s_entry(self, parent, label, value="", values=None, multiline=False):
        self._s_label(parent, label, 12, color="secondary", padx=18, pady=(10, 3))
        if multiline:
            widget = ctk.CTkTextbox(parent, height=82, font=(FONT, 13), wrap="word",
                                    fg_color=self.color("bg"), text_color=self.color("text"),
                                    border_width=1, border_color=self.color("track"))
            widget.insert("1.0", str(value))
        elif values is not None:
            widget = ctk.CTkComboBox(parent, values=values, font=(FONT, 13))
            widget.set(str(value or values[0]))
        else:
            widget = ctk.CTkEntry(parent, font=(FONT, 13))
            widget.insert(0, str(value))
        widget.pack(fill="x", padx=18, pady=(0, 3))
        return widget

    @staticmethod
    def _input_value(widget):
        return widget.get("1.0", "end-1c").strip() if isinstance(widget, ctk.CTkTextbox) else widget.get().strip()

    def _s_actions(self, parent):
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=18, pady=(12, 16))
        return row

    def _s_button(self, parent, text, command, secondary=False, side="left"):
        button = ctk.CTkButton(parent, text=text, height=38, width=145, command=command,
                               fg_color=self.color("light_blue") if secondary else self.color("primary"),
                               hover_color=self.color("hover") if secondary else self.color("primary_dark"),
                               text_color=self.color("primary") if secondary else "#FFFFFF")
        button.pack(side=side, padx=(0, 8), pady=3)
        return button

    def _s_error(self, error):
        messagebox.showerror("Smart Student", str(error), parent=self)

    def create_services_teaser(self, parent):
        card = ctk.CTkFrame(parent, fg_color=self.color("light_blue"), corner_radius=16)
        card.pack(fill="x", padx=25, pady=(12, 0))
        card.grid_columnconfigure(0, weight=1)
        label = ctk.CTkLabel(card, text="✦  Жоспар, көмекші және PDF құжаттар", font=(FONT, 14, "bold"),
                             text_color=self.color("primary"), justify="left", anchor="w", wraplength=360)
        label.grid(row=0, column=0, sticky="ew", padx=18, pady=14)
        ctk.CTkButton(card, text="Қызметтер →", width=140, height=36,
                      command=lambda: self.switch_page("services")).grid(row=0, column=1, padx=16, pady=10)

    def show_services_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)
        self._s_label(page, "Қызметтер", 28, True, pady=(24, 2))
        self._s_label(page, "Оқуыңа көмектесетін шағын әлем", 14, color="secondary", pady=(0, 18))
        hero = ctk.CTkFrame(page, fg_color="#181D42", corner_radius=24, border_width=0)
        hero.pack(fill="x", padx=24, pady=(0, 20))
        hero.grid_columnconfigure(0, weight=1)
        text = ctk.CTkFrame(hero, fg_color="transparent")
        text.grid(row=0, column=0, sticky="nsew", padx=(24, 0), pady=24)
        for caption, size, color in (("SMART STUDENT LAB", 11, "#B7AEFA"),
                                     ("Үйрен. Жоспарла.\nӨзіңді дамыт.", 27, "#FFFFFF"),
                                     (f"{len(SERVICE_CARDS)} қызмет. Бір кеңістік.\nКүн сайын бір қадам алға.", 13, "#BDC6E4")):
            label = ctk.CTkLabel(text, text=caption, font=(FONT, size, "bold" if size != 13 else "normal"),
                                 text_color=color, anchor="w", justify="left", wraplength=300)
            label.pack(fill="x", pady=(0, 12))
            self.auto_wrap(label, text, pad=0)
        model = StudyModels3D(hero)
        model.grid(row=0, column=1, sticky="nsew", padx=(0, 8), pady=8)
        if self._model_paused:
            model.toggle()
        control = ctk.CTkButton(text, text="▶  Анимация" if self._model_paused else "Ⅱ  Анимация",
                                width=145, height=30, fg_color="#30365D", hover_color="#404873")
        def toggle():
            self._model_paused = not model.toggle()
            control.configure(text="▶  Анимация" if self._model_paused else "Ⅱ  Анимация")
        control.configure(command=toggle)
        control.pack(anchor="w")
        ctk.CTkLabel(hero, text="3D көріністі тышқанмен бұра аласыз", font=(FONT, 10),
                     text_color="#A7B0D1").grid(row=1, column=0, columnspan=2, pady=(0, 10))
        data = svc.load_services()
        due = sum(c["due"] <= date.today().isoformat() for c in data["cards"])
        self._s_label(page, f"Бүгін қайталауға {due} карточка  ·  Сұрақ қорында {len(data['questions'])} сұрақ",
                      12, color="secondary", pady=(0, 12))
        grid = ctk.CTkFrame(page, fg_color="transparent")
        grid.pack(fill="x", padx=18)
        grid.grid_columnconfigure((0, 1), weight=1, uniform="service")
        for i, (route, icon, title, description, badge, accent) in enumerate(SERVICE_CARDS):
            card = ctk.CTkFrame(grid, corner_radius=20, fg_color=self.color("card"))
            card.grid(row=i//2, column=i%2, padx=6, pady=6, sticky="nsew")
            ctk.CTkLabel(card, text=f"{icon}   {badge}", font=(FONT, 11, "bold"),
                         text_color=accent, anchor="w").pack(fill="x", padx=20, pady=(18, 5))
            self._s_label(card, title, 18, True, padx=20)
            self._s_label(card, description, 12, color="secondary", padx=20, pady=(2, 12))
            ctk.CTkButton(card, text="Ашу  →", fg_color=accent, height=35, width=108,
                          command=lambda p=route: self.switch_page(p)).pack(anchor="w", padx=20, pady=(0, 18))
        self._s_label(page, "Бастап көру үшін 3 карточка мен 5 Python сұрағын қосуға болады.",
                      12, color="secondary", pady=(18, 4))
        row = self._s_actions(page)
        self._s_button(row, "＋ Үлгі материалдар", self._add_service_samples, secondary=True)

    def _add_service_samples(self):
        added = svc.add_learning_samples()
        self.refresh_dashboard()
        self.show_toast("✓ 3 карточка және 5 сұрақ қосылды" if added else "Үлгілер бұрын қосылған")

    # -------------------------- PLANNER --------------------------
    def show_planner_page(self):
        page = self._service_page("Ақылды жоспар", "Сабақтарыңмен қабаттаспайтын оқу блоктарын құрастыр.")
        form = self._s_card(page)
        self._plan_date = self._s_entry(form, "Күні (КК.АА.ЖЖЖЖ)", date.today().strftime("%d.%m.%Y"))
        self._plan_start = self._s_entry(form, "Қай уақыттан бастап? (СС:ММ)", "17:00")
        self._plan_budget = self._s_entry(form, "Таза оқу уақыты, минут (5-480)", "90")
        self._s_label(form, "Бір тапсырмаға шамамен 45 минут. Блок 25 минутқа дейін, арасында 5 минут үзіліс.",
                      12, color="secondary", padx=18)
        row = self._s_actions(form)
        self._s_button(row, "✦ Жоспар құру", self._generate_plan)
        self._s_button(row, "Ертеңге құру", lambda: self._generate_plan(tomorrow=True), secondary=True)
        self._plan_output = ctk.CTkFrame(page, fg_color="transparent")
        self._plan_output.pack(fill="x")
        plan = self._plan_preview or svc.load_services()["plan"]
        if plan:
            self._render_plan(plan)

    def _generate_plan(self, tomorrow=False):
        try:
            if tomorrow:
                self._plan_date.delete(0, "end")
                self._plan_date.insert(0, (date.today()+timedelta(days=1)).strftime("%d.%m.%Y"))
            day = parse_deadline(self._plan_date.get())
            if day is None:
                raise ValueError("Күнді КК.АА.ЖЖЖЖ форматында енгізіңіз.")
            plan = svc.build_plan(dm.load_tasks(), dm.load_lessons(), day,
                                  self._plan_start.get(), int(self._plan_budget.get()))
            self._plan_preview = plan
            self._render_plan(plan)
        except (ValueError, TypeError) as error:
            self._s_error(error)

    def _render_plan(self, plan):
        for w in self._plan_output.winfo_children():
            w.destroy()
        card = self._s_card(self._plan_output)
        self._s_label(card, f"{format_short_date(plan['date'])} · {plan['minutes']} минут оқу", 19, True, padx=18)
        if not plan["blocks"]:
            self._s_label(card, "Жоспарға кіретін блок табылмады. Белсенді тапсырмалар мен бос уақытты тексеріңіз.",
                          color="secondary", padx=18)
        for block in plan["blocks"]:
            row = ctk.CTkFrame(card, corner_radius=12, fg_color=self.color("bg"))
            row.pack(fill="x", padx=18, pady=5)
            self._s_label(row, f"{block['start']} → {block['end']}   ·   {block['minutes']} мин", 13, True, padx=14)
            self._s_label(row, f"{block['title']}  /  {block['subject']}", 13, padx=14)
            ctk.CTkButton(row, text="▶ Фокус", width=110, height=28,
                          command=lambda m=block["minutes"]: self._plan_focus(m)).pack(anchor="w", padx=14, pady=(2, 10))
        self._s_label(card, f"Толық жоспарланбаған тапсырмалар: {plan['unfinished']}. "
                      "Жоспар тапсырманың орындалған белгісін өзгертпейді.", 12, color="secondary", padx=18)
        row = self._s_actions(card)
        self._s_button(row, "✓ Жоспарды сақтау", lambda: self._save_plan(plan))

    def _save_plan(self, plan):
        data = svc.load_services()
        data["plan"] = plan
        svc.save_services(data)
        self.show_toast("✓ Жоспар аккаунтыңызға сақталды")

    def _plan_focus(self, minutes):
        if self.focus_running:
            self.show_toast("Фокус таймері қазір жүріп тұр")
            return
        self.focus_minutes = minutes
        self.focus_left = minutes * 60
        self.switch_page("home")
        self.toggle_focus()

    # -------------------------- FLASHCARDS --------------------------
    def show_cards_page(self):
        page = self._service_page("Ұмытпа!", "Аз-аздан қайтала. Білгеніңді ұзақ есте сақта.")
        data = svc.load_services()
        controls = self._s_card(page)
        subjects = ["Барлығы"] + sorted({c["subject"] for c in data["cards"]})
        self._cards_filter_widget = self._s_entry(controls, "Пән сүзгісі", self._card_filter, values=subjects)
        self._cards_filter_widget.configure(command=self._filter_cards, state="readonly")
        row = self._s_actions(controls)
        self._s_button(row, "＋ Карточка қосу", self._toggle_card_form)
        if self._card_form_open:
            form = self._s_card(page)
            self._cf_subject = self._s_entry(form, "Пән", "", values=self.known_subjects() or ["Python"])
            self._cf_question = self._s_entry(form, "Сұрақ", multiline=True)
            self._cf_answer = self._s_entry(form, "Жауап", multiline=True)
            self._s_button(self._s_actions(form), "Сақтау", self._add_card)
        cards = [c for c in data["cards"] if self._card_filter == "Барлығы" or c["subject"] == self._card_filter]
        due = sorted([c for c in cards if c["due"] <= date.today().isoformat()], key=lambda c: c["due"])
        if due:
            current = due[0]
            card = self._s_card(page, "light_blue")
            self._s_label(card, f"Бүгінге {len(due)} карточка · {current['subject']}", 12, color="primary", padx=20)
            self._s_label(card, current["question"], 21, True, padx=20, pady=(16, 12))
            if self._card_revealed:
                self._s_label(card, current["answer"], 16, padx=20, pady=(0, 14))
                row = self._s_actions(card)
                for grade, title in ((0, "Білмедім"), (1, "Қиналдым"), (2, "Білдім ✓")):
                    self._s_button(row, title, lambda g=grade, cid=current["id"]: self._rate_card(cid, g), secondary=grade != 2)
            else:
                self._s_button(self._s_actions(card), "Жауапты ашу", self._reveal_card)
        else:
            card = self._s_card(page, "card_mint")
            self._s_label(card, "✓ Бүгінгі қайталау аяқталды" if cards else "Алғашқы карточкаңды қос", 20, True, padx=20)
            self._s_label(card, "Келесі қайталау күні төменде көрсетілген." if cards else
                          "Пән, сұрақ және жауап енгіз. Немесе Қызметтердегі үлгі материалдарды қос.",
                          color="secondary", padx=20, pady=(4, 18))
        self._s_label(page, f"Карточкалар жинағы · {len(cards)}", 18, True)
        for c in sorted(cards, key=lambda c: c["due"]):
            card = self._s_card(page)
            self._s_label(card, c["question"], 14, True, padx=18)
            self._s_label(card, f"{c['subject']} · Келесі қайталау: {format_short_date(c['due'])} · "
                          f"Қайталанды: {c.get('reviews', 0)}", 12, color="secondary", padx=18)
            self._s_button(self._s_actions(card), "Жою", lambda cid=c["id"]: self._delete_learning_item("cards", cid), secondary=True)

    def _filter_cards(self, value):
        self._card_filter, self._card_revealed = value, False
        self.refresh_dashboard()

    def _toggle_card_form(self):
        self._card_form_open = not self._card_form_open
        self.refresh_dashboard()

    def _add_card(self):
        try:
            svc.add_card(self._cf_subject.get(), self._input_value(self._cf_question), self._input_value(self._cf_answer))
            self._card_form_open, self._card_revealed = False, False
            self._card_filter = "Барлығы"
            self.refresh_dashboard()
            self.show_toast("✓ Карточка қосылды")
        except ValueError as error:
            self._s_error(error)

    def _reveal_card(self):
        self._card_revealed = True
        self.refresh_dashboard()

    def _rate_card(self, card_id, grade):
        try:
            card = svc.review_card(card_id, grade)
            self._card_revealed = False
            self.refresh_dashboard()
            self.show_toast("Келесі қайталау: " + format_short_date(card["due"]))
        except ValueError as error:
            self._s_error(error)

    def _delete_learning_item(self, collection, item_id):
        if messagebox.askyesno("Материалды жою", "Бұл материалды жоясыз ба?", parent=self):
            svc.delete_item(collection, item_id)
            self._card_revealed = False
            self.refresh_dashboard()

    # -------------------------- GRADE SIMULATOR --------------------------
    def show_simulator_page(self):
        page = self._service_page("Баға симуляторы", "Емтихан нәтижесі қорытынды бағаңа қалай әсер етеді?")
        card = self._s_card(page)
        self._sim_current = self._s_entry(card, "Ағымдағы балл (емтихансыз, 0-100)", "80")
        self._sim_weight = self._s_entry(card, "Емтиханның қорытынды бағадағы салмағы (%)", "40")
        self._sim_target = self._s_entry(card, "Мақсатты қорытынды балл", "85")
        self._s_label(card, "Емтихан балын өзгертіп көр", 14, True, padx=18, pady=(20, 8))
        self._sim_slider = ctk.CTkSlider(card, from_=0, to=100, number_of_steps=100,
                                        command=lambda _v: self._calculate_simulation())
        self._sim_slider.set(90)
        self._sim_slider.pack(fill="x", padx=22, pady=8)
        self._sim_result_label = self._s_label(card, "", 22, True, padx=18, pady=(10, 8))
        self._sim_need_label = self._s_label(card, "", 14, padx=18)
        self._s_button(self._s_actions(card), "Есептеу", lambda: self._calculate_simulation(show_error=True))
        self._s_label(page, "Формула: ағымдағы балл × (1 − емтихан салмағы) + емтихан баллы × салмақ. "
                      "Салмақты оқу орныңның ережесіне сай таңда. Бұл есеп нақты бағаларыңды өзгертпейді.",
                      12, color="secondary")
        self._calculate_simulation()

    def _calculate_simulation(self, show_error=False):
        try:
            exam = self._sim_slider.get()
            result = svc.simulate_grade(self._sim_current.get().replace(",", "."),
                                        self._sim_weight.get().replace(",", "."),
                                        self._sim_target.get().replace(",", "."), exam)
            grade = letter_grade(result["final"])["letter"]
            self._sim_result_label.configure(text=f"Емтихан: {exam:.0f} → Қорытынды: {result['final']:.2f} · {grade}")
            text = f"Мақсатқа жету үшін емтиханнан кемінде {result['required']:.2f} балл қажет."
            if not result["possible"]:
                text = "Бұл салмақ пен ағымдағы баллда мақсатқа жету мүмкін емес: емтиханнан 100-ден артық балл қажет."
            self._sim_need_label.configure(text=text, text_color=self.color("success" if result["possible"] else "warning"))
        except (ValueError, TypeError) as error:
            self._sim_result_label.configure(text="Есептеу үшін өрістерді дұрыс толтырыңыз")
            self._sim_need_label.configure(text="")
            if show_error:
                self._s_error(error)

    # -------------------------- EXAMS --------------------------
    def show_exam_page(self):
        page = self._service_page("Емтихан режимі", "Өз сұрақтарыңмен дайындал. Нәтижеңді талда.")
        if self._exam_session is not None:
            self._render_exam_session(page)
            return
        if self._exam_result is not None:
            self._render_exam_result(page, self._exam_result)
            return
        data = svc.load_services()
        card = self._s_card(page)
        subjects = ["Барлығы"] + sorted({q["subject"] for q in data["questions"]})
        self._exam_subject = self._s_entry(card, "Пән", "Барлығы", values=subjects)
        self._exam_subject.configure(state="readonly")
        self._exam_count = self._s_entry(card, "Сұрақ саны (қорда аз болса, барлығы алынады)", "10")
        self._exam_minutes = self._s_entry(card, "Уақыт, минут", "10")
        row = self._s_actions(card)
        self._s_button(row, "▶ Сынақты бастау", self._begin_exam)
        self._s_button(row, "＋ Сұрақ қосу", self._toggle_question_form, secondary=True)
        if data["attempts"]:
            self._s_button(self._s_actions(card), "Соңғы нәтиже", lambda: self._show_exam_result(data["attempts"][-1]), secondary=True)
        if self._question_form_open:
            form = self._s_card(page)
            self._q_subject = self._s_entry(form, "Пән", "Python", values=self.known_subjects() or ["Python"])
            self._q_question = self._s_entry(form, "Сұрақ", multiline=True)
            self._q_options = [self._s_entry(form, f"{letter}. Жауап нұсқасы") for letter in "ABCD"]
            self._q_correct = self._s_entry(form, "Дұрыс жауап", "A", values=list("ABCD"))
            self._q_correct.configure(state="readonly")
            self._q_explanation = self._s_entry(form, "Түсіндірме (міндетті емес)", multiline=True)
            self._s_button(self._s_actions(form), "Сұрақты сақтау", self._save_question)
        self._s_label(page, f"Сұрақтар қоры · {len(data['questions'])}", 18, True)
        if not data["questions"]:
            self._s_label(page, "Сұрақ қос немесе Қызметтердегі үлгі материалдарды пайдалан.", color="secondary")
        for q in data["questions"]:
            card = self._s_card(page)
            self._s_label(card, q["question"], 14, True, padx=18)
            self._s_label(card, f"{q['subject']} · Дұрыс жауап: {q['options'][q['correct']]}",
                          12, color="secondary", padx=18)
            self._s_button(self._s_actions(card), "Жою", lambda qid=q["id"]: self._delete_learning_item("questions", qid), secondary=True)
        if data["attempts"]:
            self._s_label(page, "Сынақтар тарихы", 18, True)
            for attempt in reversed(data["attempts"][-8:]):
                card = self._s_card(page)
                self._s_label(card, f"{format_short_date(attempt['date'])} · {attempt['subject']} · "
                              f"{attempt['correct']}/{attempt['total']} ({attempt['percent']}%)", 14, True, padx=18)
                self._s_button(self._s_actions(card), "Нәтижені ашу", lambda a=attempt: self._show_exam_result(a), secondary=True)

    def _toggle_question_form(self):
        self._question_form_open = not self._question_form_open
        self.refresh_dashboard()

    def _save_question(self):
        try:
            svc.add_question(self._q_subject.get(), self._input_value(self._q_question),
                              [o.get() for o in self._q_options], "ABCD".index(self._q_correct.get()),
                              self._input_value(self._q_explanation))
            self._question_form_open = False
            self.refresh_dashboard()
            self.show_toast("✓ Сұрақ қосылды")
        except ValueError as error:
            self._s_error(error)

    def _begin_exam(self, retry=None):
        try:
            if retry is not None:
                session = svc.start_exam(count=len(retry), minutes=max(1, len(retry)*2), questions=retry)
            else:
                session = svc.start_exam(self._exam_subject.get(), int(self._exam_count.get()), int(self._exam_minutes.get()))
            session["deadline"] = time.monotonic() + session["seconds"]
            self._exam_session, self._exam_result = session, None
            self.refresh_dashboard()
        except (ValueError, TypeError) as error:
            self._s_error(error)

    def _render_exam_session(self, page):
        session = self._exam_session
        if time.monotonic() >= session["deadline"]:
            self._finish_exam()
            return
        q = session["questions"][session["index"]]
        card = self._s_card(page)
        self._exam_timer_label = self._s_label(card, "", 18, True, color="primary", padx=20)
        self._s_label(card, f"Сұрақ {session['index']+1} / {len(session['questions'])} · {q['subject']}",
                      12, color="secondary", padx=20)
        self._s_label(card, q["question"], 21, True, padx=20, pady=(16, 12))
        self._exam_choice = tk.IntVar(value=session["answers"].get(q["id"], -1))
        for i, option in enumerate(q["options"]):
            option_row = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=12)
            option_row.pack(fill="x", padx=20, pady=5)
            ctk.CTkRadioButton(option_row, text="", width=26, variable=self._exam_choice, value=i,
                               command=lambda qid=q["id"]: self._store_exam_answer(qid)).pack(side="left", padx=(12, 0))
            label = ctk.CTkLabel(option_row, text=f"{'ABCD'[i]}. {option}", anchor="w", justify="left",
                                 text_color=self.color("text"), font=(FONT, 13), wraplength=450, cursor="hand2")
            label.pack(side="left", fill="x", expand=True, padx=(4, 14), pady=12)
            self.auto_wrap(label, option_row, pad=70)
            def choose(_event, value=i, qid=q["id"]):
                self._exam_choice.set(value)
                self._store_exam_answer(qid)
            label.bind("<Button-1>", choose)
        row = self._s_actions(card)
        if session["index"] > 0:
            self._s_button(row, "‹ Алдыңғы", lambda: self._move_exam(-1), secondary=True)
        if session["index"] < len(session["questions"])-1:
            self._s_button(row, "Келесі ›", lambda: self._move_exam(1))
        self._s_button(self._s_actions(card), "✓ Сынақты аяқтау", self._ask_finish_exam, secondary=True)
        self._s_label(page, "Жауап берілмеген сұрақ қате ретінде есептеледі. "
                      "Басқа бетке өтсең де уақыт жүре береді; бағдарламаны жапсаң, аяқталмаған сынақ сақталмайды.",
                      12, color="secondary")
        self._exam_tick()

    def _store_exam_answer(self, qid):
        if self._exam_session is not None:
            if time.monotonic() >= self._exam_session["deadline"]:
                self._finish_exam()
                return
            self._exam_session["answers"][qid] = self._exam_choice.get()

    def _move_exam(self, delta):
        self._exam_session["index"] += delta
        self.refresh_dashboard()

    def _exam_tick(self):
        if self._exam_job is not None:
            self.after_cancel(self._exam_job)
        self._exam_job = None
        if self._exam_session is None:
            return
        seconds = max(0, int(self._exam_session["deadline"] - time.monotonic() + .999))
        if self.active_page == "exam" and self._exam_timer_label.winfo_exists():
            self._exam_timer_label.configure(text=f"◷  {seconds//60:02d}:{seconds%60:02d}")
        if seconds <= 0:
            self._finish_exam()
        else:
            self._exam_job = self.after(250, self._exam_tick)

    def _ask_finish_exam(self):
        if messagebox.askyesno("Сынақты аяқтау", "Жауаптарды тексеріп, сынақты аяқтайсыз ба?", parent=self):
            self._finish_exam()

    def _finish_exam(self):
        session = self._exam_session
        if session is None:
            return
        self._exam_result = svc.finish_exam(session, session["seconds"] - max(0, session["deadline"]-time.monotonic()))
        self._exam_session = None
        if self._exam_job is not None:
            self.after_cancel(self._exam_job)
            self._exam_job = None
        if self.active_page == "exam":
            self.refresh_dashboard()
        else:
            self.show_toast("✓ Сынақ уақыты аяқталды. Нәтиже «Емтихан» бөлімінде сақталды")

    def _show_exam_result(self, attempt):
        self._exam_result = attempt
        self.refresh_dashboard()

    def _render_exam_result(self, page, attempt):
        card = self._s_card(page, "light_blue")
        self._s_label(card, f"{attempt['percent']}%  ·  {attempt['correct']} / {attempt['total']}", 30, True, padx=20, pady=(20, 8))
        self._s_label(card, f"{format_short_date(attempt['date'])} · {attempt['subject']}", 13, color="secondary", padx=20)
        wrong = [q for q in attempt["results"] if not q["is_correct"]]
        row = self._s_actions(card)
        self._s_button(row, "Жаңа сынақ", self._reset_exam_result)
        if wrong:
            self._s_button(row, "Қателерді қайталау", lambda: self._begin_exam(retry=wrong), secondary=True)
        for q in attempt["results"]:
            result = self._s_card(page)
            self._s_label(result, ("✓ " if q["is_correct"] else "✕ ") + q["question"], 16, True,
                          color="success" if q["is_correct"] else "danger", padx=18)
            chosen = q["chosen"]
            self._s_label(result, "Сенің жауабың: " + (q["options"][chosen] if chosen is not None else "Жауап берілмеді"),
                          13, padx=18)
            self._s_label(result, "Дұрыс жауап: " + q["options"][q["correct"]], 13, color="success", padx=18)
            if q.get("explanation"):
                self._s_label(result, q["explanation"], 12, color="secondary", padx=18, pady=(4, 16))

    def _reset_exam_result(self):
        self._exam_result = None
        self.refresh_dashboard()

    # -------------------------- ACTIVITY --------------------------
    def show_activity_page(self):
        page = self._service_page("Оқу ізім", "Кішкентай қадамдарың үлкен суретке айналады.")
        summary = svc.activity_summary()
        week = summary["week"]
        card = self._s_card(page)
        self._s_label(card, "Соңғы 12 апта", 20, True, padx=20, pady=(18, 8))
        canvas = tk.Canvas(card, height=178, bg=self.color("card"), highlightthickness=0)
        canvas.pack(fill="x", padx=18, pady=8)
        detail = self._s_label(card, "Күнді басып, сол күннің есебін көр.", 12, color="secondary", padx=20, pady=(0, 16))
        shades = [self.color("track"), "#C4BAF7", "#9C88ED", "#7960DB", "#5540B8"]
        def paint(_event=None):
            canvas.delete("all")
            size, gap, left = min(28, max(15, (canvas.winfo_width()-62)//12-4)), 4, 38
            for row, label in ((0,"Дс"),(2,"Ср"),(4,"Жм"),(6,"Жс")):
                canvas.create_text(14, 24+row*20, text=label, fill=self.color("secondary"), font=(FONT, 9))
            for i, d in enumerate(summary["days"]):
                col, row = divmod(i, 7)
                x, y = left+col*(size+gap), 15+row*20
                tag = "day_"+str(i)
                canvas.create_rectangle(x,y,x+size,y+15,fill=shades[d["level"]],outline="",tags=tag)
                canvas.tag_bind(tag, "<Button-1>", lambda _e, item=d: detail.configure(
                    text=f"{format_short_date(item['date'])} · {item['tasks']} тапсырма · {item['focus']} мин фокус · "
                         f"{item['reviews']} қайталау · {item['exams']} сынақ"))
            canvas.create_text(left, 166, text="Аз  ░ ▒ ▓ █  Көп", fill=self.color("secondary"), font=(FONT, 9), anchor="w")
        canvas.bind("<Configure>", paint)
        self._s_label(page, f"Осы апта · {summary['streak']} күндік белсенділік сериясы", 20, True)
        card = self._s_card(page, "card_mint")
        self._s_label(card, f"{week['tasks']} тапсырма  ·  {week['focus']} минут фокус", 19, True, padx=20, pady=(18, 8))
        self._s_label(card, f"{week['reviews']} карточка қайталанды  ·  {week['exams']} сынақ аяқталды", 14, padx=20)
        self._s_label(card, f"Мерзімі өткен белсенді тапсырма: {week['overdue']}", 13, color="warning", padx=20)
        self._s_label(card, "Ұсыныс: алдымен мерзімі өткен тапсырмаларды жоспарға қос." if week["overdue"] else
                      "Ұсыныс: осы қарқынды сақтап, жаңа тақырыпты қысқа қайталаудан баста.", 13, padx=20, pady=(8, 18))
        goal = self._s_card(page)
        self._weekly_goal = self._s_entry(goal, "Апталық фокус мақсаты, минут (15-3000)", str(week["goal"]))
        bar = ctk.CTkProgressBar(goal, progress_color=self.color("primary"))
        bar.set(min(1, week["focus"] / max(1, week["goal"])))
        bar.pack(fill="x", padx=20, pady=(14, 6))
        self._s_label(goal, f"{week['focus']} / {week['goal']} минут", 12, color="secondary", padx=20)
        self._s_button(self._s_actions(goal), "Мақсатты сақтау", self._save_weekly_goal)
        self._s_label(page, "Фокус минуттары күн бойынша осы жаңартудан бастап жиналады. "
                      "Тапсырма саны бұрыннан сақталған күндік көрсеткіштен алынады.", 12, color="secondary")

    def _save_weekly_goal(self):
        try:
            value = int(self._weekly_goal.get())
            if not 15 <= value <= 3000:
                raise ValueError("Мақсат 15-3000 минут аралығында болсын.")
            data = svc.load_services()
            data["weekly_goal"] = value
            svc.save_services(data)
            self.refresh_dashboard()
            self.show_toast("✓ Апталық мақсат сақталды")
        except ValueError as error:
            self._s_error(error)

    # -------------------------- ASSISTANT --------------------------
    def show_assistant_page(self):
        page = ctk.CTkFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True, padx=24, pady=20)
        self._s_label(page, "✦ Smart көмекші", 26, True, padx=0)
        self._s_label(page, "Платформа нұсқаулығы + өз оқу деректерің · Интернетсіз жұмыс істейді", 12, color="secondary", padx=0)
        top = self._s_actions(page)
        self._s_button(top, "‹ Қызметтер", lambda: self.switch_page("services"), secondary=True)
        self._s_button(top, "Чатты тазалау", self._clear_chat, secondary=True)
        self._chat_scroll = ctk.CTkScrollableFrame(page, fg_color=self.color("bg"), corner_radius=18)
        self._chat_scroll.pack(fill="both", expand=True, pady=(0, 8))
        if not self._chat_history:
            self._chat_bubble("assistant", "Сәлем! Мен Smart Student көмекшісімін.\n\n"
                              "Тапсырма, сабақ, GPA, жаңа қызметтер және PDF туралы сұра. "
                              "Қазақша немесе орысша жаза аласың.\nМысалы: «Менің жақын тапсырмаларым қандай?»")
        else:
            for item in self._chat_history:
                self._chat_bubble(item["role"], item["text"], item.get("route"), item.get("source"))
        quick = ctk.CTkFrame(page, fg_color="transparent")
        quick.pack(fill="x", pady=4)
        for i, (caption, question) in enumerate((("Бүгінгі сабақ", "Бүгін қандай сабақтар бар?"),
                                                 ("Менің GPA", "Менің GPA қанша?"),
                                                 ("PDF анықтама", "PDF анықтама қалай дайындаймын?"))):
            quick.grid_columnconfigure(i, weight=1)
            ctk.CTkButton(quick, text=caption, height=30, width=120,
                          fg_color=self.color("light_blue"), text_color=self.color("primary"),
                          hover_color=self.color("hover"),
                          command=lambda q=question: self._send_chat(q)).grid(row=0,column=i,sticky="ew",padx=3)
        input_row = ctk.CTkFrame(page, fg_color="transparent")
        input_row.pack(fill="x", pady=(6, 0))
        self._chat_entry = ctk.CTkEntry(input_row, placeholder_text="Smart Student туралы сұрағыңды жаз…", height=44)
        self._chat_entry.pack(side="left", fill="x", expand=True, padx=(0, 8))
        self._chat_entry.bind("<Return>", lambda _e: self._send_chat())
        ctk.CTkButton(input_row, text="Жіберу ↑", width=115, height=44, command=self._send_chat).pack(side="right")
        self._s_label(page, "Офлайн анықтамалық көмекші. Жауап таппаса, ашық айтады. Чат аккаунттан шыққанда тазарады.",
                      10, color="secondary", padx=0, pady=(8, 0))

    def _chat_bubble(self, role, text, route=None, source=None):
        bubble = ctk.CTkFrame(self._chat_scroll, corner_radius=16,
                              fg_color=self.color("light_blue") if role == "user" else self.color("card"))
        bubble.pack(fill="x", padx=(64, 8) if role == "user" else (8, 50), pady=7)
        self._s_label(bubble, "Сен" if role == "user" else "✦ Smart көмекші", 11, True, color="primary", padx=16, pady=(10, 2))
        self._s_label(bubble, text, 13, padx=16, pady=(2, 12))
        if source:
            self._s_label(bubble, source, 10, color="secondary", padx=16, pady=(0, 8))
        if route:
            ctk.CTkButton(bubble, text="Бөлімді ашу →", height=29, width=135,
                          fg_color=self.color("light_blue"), text_color=self.color("primary"),
                          hover_color=self.color("hover"),
                          command=lambda p=route: self.switch_page(p)).pack(anchor="w", padx=16, pady=(0, 12))

    def _send_chat(self, question=None):
        question = question if question is not None else self._chat_entry.get().strip()
        if not question:
            return
        if len(question) > 2000:
            self.show_toast("Сұрақ 2000 таңбадан аспасын")
            return
        self._chat_entry.delete(0, "end")
        answer = answer_question(question)
        user, assistant = {"role": "user", "text": question}, {"role": "assistant", **answer}
        self._chat_history.extend((user, assistant))
        self._chat_history = self._chat_history[-60:]
        self._chat_bubble("user", question)
        self._chat_bubble("assistant", answer["text"], answer["route"], answer["source"])
        self._chat_scroll.update_idletasks()
        self._chat_scroll._parent_canvas.yview_moveto(1)

    def _clear_chat(self):
        self._chat_history = []
        self.refresh_dashboard()

    # -------------------------- PDF DOCUMENTS --------------------------
    def show_documents_page(self):
        page = self._service_page("Құжаттар", "Деректерді толтыр. Алдын ала қара. PDF ретінде сақта.")
        note = self._s_card(page, "card_peach")
        self._s_label(note, "Үлгі құжаттар · Ресми емес", 17, True, color="warning", padx=18, pady=(14, 6))
        self._s_label(note, "Оқу туралы анықтама және өтініш жобалары. Ресми анықтаманы оқу орны береді. "
                      "PDF-те үлгі белгісі бар, қол мен мөр жасалмайды.", 12, padx=18, pady=(0, 14))
        form = self._s_card(page)
        self._doc_type_widget = self._s_entry(form, "Құжат түрі", DOCUMENT_TYPES[self._document_kind], values=list(DOCUMENT_TYPES.values()))
        self._doc_type_widget.configure(state="readonly", command=self._change_document_kind)
        self._s_label(form, DOCUMENT_NOTES[self._document_kind], 12, color="secondary", padx=18)
        self._s_button(self._s_actions(form), "PIN арқылы профильден алу", self._import_document_profile, secondary=True)
        student = dm.load_student()
        today = date.today()
        start_year = today.year if today.month >= 9 else today.year-1
        defaults = {"full_name": student.get("name", ""), "group": student.get("group", ""),
                    "major": student.get("major", ""), "study_form": "Күндізгі",
                    "academic_year": f"{start_year}-{start_year+1}", "issue_date": today.strftime("%d.%m.%Y")}
        self._document_inputs = {}
        fields_grid = ctk.CTkFrame(form, fg_color="transparent")
        fields_grid.pack(fill="x", padx=4)
        fields_grid.grid_columnconfigure((0, 1), weight=1, uniform="document_fields")
        field_index = 0
        for key, label in FIELD_LABELS.items():
            if key == "family_details" and self._document_kind != "family":
                continue
            if key == "reason" and self._document_kind in ("study", "military"):
                label = "Қосымша мәлімет (міндетті емес)"
            elif key == "reason" and self._document_kind == "dorm":
                label = "Өтініш негізі (міндетті емес)"
            multiline = key in ("family_details", "reason")
            holder = ctk.CTkFrame(fields_grid, fg_color="transparent")
            if multiline:
                row = (field_index+1)//2
                holder.grid(row=row, column=0, columnspan=2, sticky="nsew")
                field_index = (row+1)*2
            else:
                holder.grid(row=field_index//2, column=field_index%2, sticky="nsew")
                field_index += 1
            self._document_inputs[key] = self._s_entry(holder, label,
                self._document_draft.get(key, defaults.get(key, "")),
                values=["Күндізгі", "Сырттай", "Қашықтан"] if key == "study_form" else None,
                multiline=multiline)
        row = self._s_actions(form)
        self._s_button(row, "Алдын ала қарау", self._preview_document, secondary=True)
        self._s_button(row, "↓ PDF сақтау", self._save_document_pdf)
        self._s_button(self._s_actions(form), "Өрістерді тазалау", self._clear_document_fields, secondary=True)
        preview_card = self._s_card(page)
        self._s_label(preview_card, "Құжаттың алдын ала көрінісі", 18, True, padx=18, pady=(16, 8))
        self._doc_preview = ctk.CTkTextbox(preview_card, height=380, wrap="word", font=(FONT, 13),
                                          fg_color=self.color("bg"), text_color=self.color("text"))
        self._doc_preview.pack(fill="x", padx=18, pady=(0, 18))
        self._doc_preview.insert("1.0", "Өрістерді толтырып, «Алдын ала қарау» батырмасын басыңыз.")
        self._doc_preview.configure(state="disabled")
        self._s_label(page, "Бұл формадағы деректер дерекқорға жазылмайды. ЖСН беттен шыққанда тазарады. "
                      "Сақтаған PDF-ті өзіңіз таңдаған папкадан табасыз.", 12, color="secondary")

    def _document_values(self):
        return {key: self._input_value(w) for key, w in self._document_inputs.items()}

    def _change_document_kind(self, label):
        self._document_kind = next(k for k, v in DOCUMENT_TYPES.items() if v == label)
        self.refresh_dashboard()

    def _preview_document(self):
        try:
            spec = build_document(self._document_kind, self._document_values())
            self._document_preview_spec = spec
            self._doc_preview.configure(state="normal")
            self._doc_preview.delete("1.0", "end")
            self._doc_preview.insert("1.0", preview_text(spec))
            self._doc_preview.configure(state="disabled")
            self.show_toast("✓ Алдын ала көрініс дайын")
            return spec
        except ValueError as error:
            self._s_error(error)
            return None

    def _save_document_pdf(self):
        spec = self._preview_document()
        if spec is None:
            return
        filename = filedialog.asksaveasfilename(parent=self, title="PDF құжат үлгісін сақтау",
                                                defaultextension=".pdf", filetypes=[("PDF құжат", "*.pdf")],
                                                initialfile=f"smartstudent-{self._document_kind}-{date.today().isoformat()}.pdf")
        if not filename:
            return
        try:
            path = export_pdf(filename, self._document_kind, self._document_values())
            self.show_toast("✓ PDF сақталды")
            if messagebox.askyesno("PDF дайын", f"Құжат сақталды:\n{path}\n\nҚазір ашасыз ба?", parent=self):
                os.startfile(path)
        except (OSError, ValueError, RuntimeError, ImportError) as error:
            self._s_error(error)

    def _clear_document_fields(self):
        for widget in self._document_inputs.values():
            if isinstance(widget, ctk.CTkTextbox):
                widget.delete("1.0", "end")
            elif isinstance(widget, ctk.CTkComboBox):
                widget.set("")
            else:
                widget.delete(0, "end")
        self._document_draft = {}
        self._doc_preview.configure(state="normal")
        self._doc_preview.delete("1.0", "end")
        self._doc_preview.configure(state="disabled")

    def _import_document_profile(self):
        if not dm.pin_status()["has_pin"]:
            self.show_toast("Алдымен «Студент туралы» бетінде PIN орнатыңыз")
            return
        dialog = ctk.CTkToplevel(self)
        self._service_dialog = dialog
        dialog.title("Профильден алу · PIN")
        dialog.geometry("420x260")
        dialog.resizable(False, False)
        dialog.transient(self)
        self._s_label(dialog, "Қорғалған профильді ашу", 18, True, pady=(20, 8))
        pin = self._s_entry(dialog, "4 таңбалы PIN")
        pin.configure(show="•")
        status = self._s_label(dialog, "PIN тек осы импорт үшін тексеріледі.", 12, color="secondary")
        def unlock():
            try:
                if not dm.verify_pin(pin.get()):
                    pin.delete(0, "end")
                    status.configure(text="PIN қате. Қайта енгізіңіз.", text_color=self.color("danger"))
                    return
                profile = dm.load_profile()
                if profile.get("is_sample"):
                    raise ValueError("Профильде үлгі деректер бар. Алдымен «Студент туралы» бетінде өз мәліметтеріңізді сақтаңыз.")
                values = {key: profile.get(key, "") for key in ("university", "major", "group", "course", "study_form", "iin")}
                values["full_name"] = " ".join(profile.get(k, "") for k in ("last_name", "first_name", "patronymic")).strip()
                for key, value in values.items():
                    widget = self._document_inputs[key]
                    if isinstance(widget, ctk.CTkComboBox):
                        widget.set(str(value))
                    else:
                        widget.delete(0, "end")
                        widget.insert(0, str(value))
                dialog.destroy()
                self._service_dialog = None
                self.show_toast("✓ Мәліметтер алынды. PDF алдында тексеріңіз")
            except (ValueError, dm.PinLockedError) as error:
                status.configure(text=str(error), text_color=self.color("danger"))
        self._s_button(self._s_actions(dialog), "Ашу", unlock)
        pin.bind("<Return>", lambda _e: unlock())
        dialog.update_idletasks()
        pin.focus_set()

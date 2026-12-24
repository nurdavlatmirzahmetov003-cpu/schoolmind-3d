"""10–11 апта интерфейсі: «Бүгінгі жоспар», «Апталық жоспар», оқытушының тапсырма орталығы, сессия.

Бұл миксин SmartStudentApp-қа қосылады және оның көмекшілерін қолданады:
color, make_chip, make_avatar, count_up, fill_bar, animate, auto_wrap, show_toast, bind_click.
"""

import math
import tkinter as tk
from datetime import datetime, timedelta
from tkinter import messagebox

from utils import academics as ac
from utils import data_manager as dm
from utils import task_board as tb
from utils.design import ctk
from utils.helpers import format_date_kazakh, format_short_date

FONT = "Segoe UI"


class TaskFlowMixin:
    # ------------------------------------------------------------------ күй және таймерлер
    def _init_taskflow(self):
        self._flow_jobs = []
        self._pulse_items = []
        self._pulse_on = False
        self._today_clock = None
        self._tt_student_id = None
        self._tt_search = ""
        self._tt_editing = None          # (student_id, task_id)
        self._tt_list_frame = None
        self._tt_count_label = None

    def _flow_after(self, delay, callback, *args):
        job = self.after(delay, callback, *args)
        self._flow_jobs.append(job)
        return job

    def _cancel_taskflow(self):
        for job in getattr(self, "_flow_jobs", []):
            try:
                self.after_cancel(job)
            except (tk.TclError, ValueError):
                pass
        self._flow_jobs = []
        self._pulse_items = []
        self._today_clock = None

    # ------------------------------------------------------------------ анимациялар
    def start_pulse(self, widget, first, second, key="fg_color"):
        """Белгіні екі түс арасында «соғатын» етеді (мысалы, «1 күн қалды»)."""
        self._pulse_items.append((widget, first, second, key))
        if len(self._pulse_items) == 1:
            self._flow_after(650, self._pulse_tick)

    def _pulse_tick(self):
        self._pulse_on = not self._pulse_on
        alive = []
        for widget, first, second, key in self._pulse_items:
            try:
                if widget.winfo_exists():
                    widget.configure(**{key: second if self._pulse_on else first})
                    alive.append((widget, first, second, key))
            except tk.TclError:
                pass
        self._pulse_items = alive
        if alive:
            self._flow_after(650, self._pulse_tick)

    def stagger_pack(self, items, delay=45):
        """Карточкаларды бірінен соң бірі пайда болатындай орналастырады.

        Кеш орналастырылған виджет pack тізімінің соңына түседі, сондықтан карточкалар
        әрқашан өз бөліміне арналған контейнердің (list_holder) ішінде жасалады.
        """
        for index, (widget, options) in enumerate(items):
            self._flow_after(30 + index * delay, self._safe_pack, widget, options)

    def list_holder(self, page):
        """Бөлім карточкаларына арналған орын: беттегі реті бірден бекітіледі."""
        holder = ctk.CTkFrame(page, fg_color="transparent")
        holder.pack(fill="x", padx=25)
        return holder

    @staticmethod
    def _safe_pack(widget, options):
        try:
            if widget.winfo_exists():
                widget.pack(**options)
        except tk.TclError:
            pass

    # ------------------------------------------------------------------ ортақ белгілер
    def priority_chip(self, parent, priority):
        priority = tb.normalize_priority(priority)
        icon, color = tb.PRIORITY_STYLE[priority]
        return self.make_chip(parent, f"{icon} {priority}", self.color(color), "#FFFFFF")

    def deadline_chip(self, parent, task, pulse=True):
        """Мерзім белгісі: кешікті / бүгін / 1 күн қалды (соғады) / апта / кейін."""
        state = tb.task_state(task)
        left = tb.days_left(task)
        due = format_short_date(task.get("deadline")) if tb.due_date(task) else ""
        if state == "done":
            text = "✅ Орындалды" + (f" {format_short_date(task['completed_at'])}"
                                     if task.get("completed_at") else "")
            return self.make_chip(parent, text, self.color("success"), "#FFFFFF")
        styles = {
            "overdue": (f"⛔ {abs(left or 0)} күн кешікті • {due}", "danger"),
            "today": (f"📌 Бүгін бітеді • {due}", "danger"),
            "tomorrow": (f"⏰ 1 күн қалды! • {due}", "warning"),
            "week": (f"📅 {due} • {left} күн", "primary"),
            "later": (f"📅 {due} • {left} күн", "secondary"),
            "undated": ("Мерзім жоқ", "secondary"),
        }
        text, color = styles[state]
        chip = self.make_chip(parent, text, self.color(color), "#FFFFFF")
        if pulse and state == "tomorrow":
            self.start_pulse(chip, self.color("warning"), self.color("danger"))
        return chip

    def teacher_chip(self, parent, task):
        if task.get("assigned_by") is None:
            return None
        return self.make_chip(parent, f"👨‍🏫 {task.get('assigned_by_name', 'Оқытушы')}",
                              self.color("light_blue"), self.color("primary"))

    def section_header(self, parent, icon, title, subtitle, tone="primary", count=None):
        bar = ctk.CTkFrame(parent, fg_color="transparent")
        bar.pack(fill="x", padx=25, pady=(18, 6))
        ctk.CTkFrame(bar, width=6, height=34, corner_radius=3,
                     fg_color=self.color(tone)).pack(side="left", padx=(0, 12))
        box = ctk.CTkFrame(bar, fg_color="transparent")
        box.pack(side="left", fill="x", expand=True)
        line = ctk.CTkFrame(box, fg_color="transparent")
        line.pack(anchor="w")
        ctk.CTkLabel(line, text=f"{icon}  {title}", font=(FONT, 18, "bold"),
                     text_color=self.color("danger" if tone == "danger" else "text")).pack(side="left")
        if count is not None:
            self.make_chip(line, str(count), self.color(tone), "#FFFFFF").pack(side="left", padx=10)
        if subtitle:
            ctk.CTkLabel(box, text=subtitle, font=(FONT, 12), anchor="w",
                         text_color=self.color("secondary")).pack(anchor="w")
        return bar

    def flow_task_card(self, parent, task, *, tone=None, show_check=True, actions=None):
        """Жинақы тапсырма карточкасы: басымдық жолағы, белгілер, атауы, орындау белгісі."""
        state = tb.task_state(task)
        tone = tone or ("danger" if state == "overdue" else None)
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=16, border_width=2,
                            border_color=self.color(tone) if tone else self.color("card"))
        card.grid_columnconfigure(2, weight=1)
        _, stripe = tb.PRIORITY_STYLE[tb.normalize_priority(task.get("priority"))]
        ctk.CTkFrame(card, width=6, height=10, corner_radius=3,
                     fg_color=self.color("track" if task.get("completed") else stripe)).grid(
            row=0, column=0, sticky="ns", padx=(8, 0), pady=12)
        if show_check:
            done = ctk.BooleanVar(value=bool(task.get("completed")))
            ctk.CTkCheckBox(card, text="", variable=done, width=28, checkbox_width=26,
                            checkbox_height=26, corner_radius=8, fg_color=self.color("success"),
                            hover_color="#16A34A",
                            command=lambda: self.on_toggle_done(task["id"], done.get())).grid(
                row=0, column=1, padx=(12, 4))
        body = ctk.CTkFrame(card, fg_color="transparent")
        body.grid(row=0, column=2, sticky="ew", padx=(8, 8), pady=10)
        chips = ctk.CTkFrame(body, fg_color="transparent")
        chips.pack(fill="x")
        self.priority_chip(chips, task.get("priority")).pack(side="left")
        self.make_chip(chips, f"📘 {task.get('subject') or 'Жалпы'}", self.color("light_blue"),
                       self.color("primary")).pack(side="left", padx=6)
        self.deadline_chip(chips, task).pack(side="left")
        teacher = self.teacher_chip(chips, task)
        if teacher is not None:
            teacher.pack(side="left", padx=6)
        title = ctk.CTkLabel(body, text=("✓ " if task.get("completed") else "") + task.get("title", ""),
                             font=(FONT, 15, "bold"), anchor="w", justify="left", wraplength=520,
                             text_color=self.color("secondary" if task.get("completed") else "text"))
        title.pack(fill="x", pady=(6, 0))
        self.auto_wrap(title, body, pad=10)
        if task.get("note"):
            ctk.CTkLabel(body, text=f"📝 {task['note']}", font=(FONT, 11), anchor="w",
                         text_color=self.color("secondary")).pack(fill="x")
        if actions:
            box = ctk.CTkFrame(card, fg_color="transparent")
            box.grid(row=0, column=3, padx=(4, 14))
            for text, command, style in actions:
                ctk.CTkButton(box, text=text, width=40 if len(text) <= 2 else 110, height=32,
                              fg_color=self.color("danger") if style == "danger" else self.color("light_blue"),
                              hover_color="#DC2626" if style == "danger" else self.color("hover"),
                              text_color="#FFFFFF" if style == "danger" else self.color("primary"),
                              command=command).pack(side="left", padx=3)
        return card

    def empty_note(self, parent, icon, title, text):
        box = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18)
        box.pack(fill="x", padx=25, pady=6)
        ctk.CTkLabel(box, text=icon, font=(FONT, 30)).pack(pady=(18, 0))
        ctk.CTkLabel(box, text=title, font=(FONT, 15, "bold"), text_color=self.color("text")).pack()
        ctk.CTkLabel(box, text=text, font=(FONT, 12), text_color=self.color("secondary")).pack(pady=(2, 18))
        return box

    def stat_tiles(self, parent, items):
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=19, pady=(12, 0))
        row.grid_columnconfigure(tuple(range(len(items))), weight=1, uniform="flow_tiles")
        for column, (icon, title, value, bg, color) in enumerate(items):
            tile = ctk.CTkFrame(row, fg_color=self.color(bg), corner_radius=18,
                                border_width=2 if color == "danger" and value else 0,
                                border_color=self.color("danger") if color == "danger" and value
                                else self.color(bg))
            tile.grid(row=0, column=column, sticky="nsew", padx=6, pady=4)
            ctk.CTkLabel(tile, text=icon, font=(FONT, 24)).pack(anchor="w", padx=18, pady=(14, 0))
            number = ctk.CTkLabel(tile, text="0", font=(FONT, 30, "bold"), text_color=self.color(color))
            number.pack(anchor="w", padx=18)
            self.count_up(number, value, steps=16)
            ctk.CTkLabel(tile, text=title, font=(FONT, 12), text_color=self.color("secondary")).pack(
                anchor="w", padx=18, pady=(0, 14))
        return row

    # ------------------------------------------------------------------ сессия
    def confirm_sign_out(self):
        """Жүйеден шығу: растаудан кейін сессия толық аяқталады."""
        name = dm.current_fullname()
        if messagebox.askyesno("Жүйеден шығу", f"{name}, сессияны аяқтап, жүйеден шығасыз ба?",
                               parent=self):
            self.sign_out()
            self.show_toast("👋 Сессия аяқталды. Қайта кездескенше!")

    # ------------------------------------------------------------------ 10-апта: Бүгінгі жоспар
    def show_today_page(self):
        if dm.current_role() == "teacher":
            self.switch_page("teacher_tasks")
            return
        plan = tb.build_plan(dm.load_tasks())
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        self._today_hero(page, plan)
        self.stat_tiles(page, (
            ("📌", "Бүгін бітуі керек", len(plan["today"]), "card_blue", "primary"),
            ("⛔", "Кешіктірілген", len(plan["overdue"]), "card_peach", "danger"),
            ("⏰", "Ертең бітеді (1 күн)", len(plan["tomorrow"]), "card_peach", "warning"),
            ("🗓", "Келесі 7 күнде", plan["week_total"], "card_mint", "success"),
        ))

        if plan["overdue"]:
            self.section_header(page, "⛔", "Кешіктірілген тапсырмалар",
                                "Мерзімі өтіп кетті — алдымен осыларды аяқта", "danger",
                                len(plan["overdue"]))
            holder = self.list_holder(page)
            self.stagger_pack([(self.flow_task_card(holder, t, tone="danger"),
                                {"fill": "x", "pady": 4}) for t in plan["overdue"]])

        self.section_header(page, "📌", "Бүгін орындалуы тиіс",
                            "Жоғары басымдықтағылар — тізімнің басында", "primary", len(plan["today"]))
        if plan["today"]:
            holder = self.list_holder(page)
            self.stagger_pack([(self.flow_task_card(holder, t), {"fill": "x", "pady": 4})
                               for t in plan["today"]])
        else:
            self.empty_note(page, "🎉", "Бүгінге тапсырма жоқ",
                            "Апталық жоспарға көз салып, алдағы жұмысты бастап қойыңыз.")
        if plan["done_today"]:
            self.section_header(page, "✅", "Бүгін орындалды", "", "success", len(plan["done_today"]))
            for task in plan["done_today"][:6]:
                self.flow_task_card(page, task, show_check=True).pack(fill="x", padx=25, pady=3)

        self.section_header(page, "🗓", "Апталық жоспар",
                            "Келесі жеті күнде аяқталатын тапсырмалар — күн бойынша", "success",
                            plan["week_total"])
        self._week_board(page, plan["week"])
        ctk.CTkFrame(page, fg_color="transparent", height=20).pack()

    def _today_hero(self, page, plan):
        hero = ctk.CTkFrame(page, fg_color=self.color("primary"), corner_radius=24, border_width=0)
        hero.pack(fill="x", padx=25, pady=(20, 4))
        hero.grid_columnconfigure(0, weight=1)
        text = ctk.CTkFrame(hero, fg_color="transparent")
        text.grid(row=0, column=0, sticky="w", padx=26, pady=22)
        ctk.CTkLabel(text, text="📌 Бүгінгі жоспар", font=(FONT, 26, "bold"),
                     text_color="#FFFFFF").pack(anchor="w")
        ctk.CTkLabel(text, text=format_date_kazakh(plan["date"]), font=(FONT, 14),
                     text_color="#E4E0FF").pack(anchor="w")
        clock = ctk.CTkLabel(text, text="", font=(FONT, 30, "bold"), text_color="#FFFFFF")
        clock.pack(anchor="w", pady=(6, 2))
        self._today_clock = clock
        self._today_clock_tick()
        left = len(plan["today"])
        message = (f"Бүгін {left} тапсырма күтіп тұр — бастайық! 🚀" if left else
                   "Бүгінгі жоспар бос — апталық жоспарды қарап шық ✨")
        if plan["overdue"]:
            message += f"\n⛔ {len(plan['overdue'])} тапсырманың мерзімі өтіп кетті"
        ctk.CTkLabel(text, text=message, font=(FONT, 13), text_color="#FFFFFF", justify="left",
                     anchor="w").pack(anchor="w")
        self._progress_ring(hero, plan["today_progress"], plan["today_finished"], plan["today_planned"]
                            ).grid(row=0, column=1, padx=28, pady=18)

    def _today_clock_tick(self):
        clock = self._today_clock
        try:
            if clock is None or not clock.winfo_exists():
                return
            clock.configure(text=datetime.now().strftime("%H:%M:%S"))
        except tk.TclError:
            return
        self._flow_after(1000, self._today_clock_tick)

    def _progress_ring(self, parent, progress, finished, planned):
        """Бүгінгі орындалу пайызын көрсететін анимациялы сақина."""
        scale = parent._get_widget_scaling()
        size = int(150 * scale)
        width = max(8, int(12 * scale))
        canvas = tk.Canvas(parent, width=size, height=size, highlightthickness=0, bd=0,
                           background=self.color("primary"))
        pad = width
        canvas.create_oval(pad, pad, size - pad, size - pad, outline=self.color("primary_dark"),
                           width=width)
        arc = canvas.create_arc(pad, pad, size - pad, size - pad, start=90, extent=0, style=tk.ARC,
                                outline="#FFFFFF", width=width)
        label = canvas.create_text(size / 2, size / 2 - 8 * scale, text="0%", fill="#FFFFFF",
                                   font=(FONT, int(22), "bold"))
        canvas.create_text(size / 2, size / 2 + 18 * scale,
                           text=f"{finished}/{planned} орындалды" if planned else "жоспар бос",
                           fill="#E4E0FF", font=(FONT, 9))

        def step(t):
            canvas.itemconfigure(arc, extent=-359.9 * progress * t)
            canvas.itemconfigure(label, text=f"{round(progress * 100 * t)}%")
        self.animate(32, 22, step)
        return canvas

    def _week_board(self, page, week):
        """Келесі 7 күн: әр күн — жеке карточка; енге қарай 7, 4 немесе 2 бағанға бөлінеді."""
        board = ctk.CTkFrame(page, fg_color="transparent")
        board.pack(fill="x", padx=19, pady=(4, 0))
        cards = []
        for day in week:
            tomorrow = day["offset"] == 1
            card = ctk.CTkFrame(board, fg_color=self.color("card"), corner_radius=18, border_width=2,
                                border_color=self.color("warning") if tomorrow and day["tasks"]
                                else self.color("card"))
            top = ctk.CTkFrame(card, fg_color="transparent")
            top.pack(fill="x", padx=14, pady=(12, 4))
            ctk.CTkLabel(top, text=day["weekday"], font=(FONT, 14, "bold"),
                         text_color=self.color("text")).pack(side="left")
            self.make_chip(top, str(len(day["tasks"])),
                           self.color("primary" if day["tasks"] else "track"),
                           "#FFFFFF" if day["tasks"] else self.color("secondary")).pack(side="right")
            relative = "Ертең" if tomorrow else f"{day['offset']} күннен кейін"
            ctk.CTkLabel(card, text=f"{day['date']:%d.%m} • {relative}", font=(FONT, 11),
                         text_color=self.color("secondary")).pack(anchor="w", padx=14)
            if tomorrow and day["tasks"]:
                badge = self.make_chip(card, "⏰ 1 күн қалды!", self.color("warning"), "#FFFFFF")
                badge.pack(anchor="w", padx=14, pady=(6, 0))
                self.start_pulse(badge, self.color("warning"), self.color("danger"))
            if not day["tasks"]:
                ctk.CTkLabel(card, text="Бос күн ✨", font=(FONT, 12),
                             text_color=self.color("secondary")).pack(anchor="w", padx=14, pady=(10, 14))
            for task in day["tasks"]:
                _, color = tb.PRIORITY_STYLE[tb.normalize_priority(task.get("priority"))]
                item = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=12)
                item.pack(fill="x", padx=10, pady=(8, 0))
                line = ctk.CTkFrame(item, fg_color="transparent")
                line.pack(fill="x", padx=10, pady=(8, 0))
                ctk.CTkLabel(line, text="●", font=(FONT, 13), text_color=self.color(color)).pack(side="left")
                ctk.CTkLabel(line, text=task.get("priority"), font=(FONT, 10, "bold"),
                             text_color=self.color(color)).pack(side="left", padx=4)
                title = ctk.CTkLabel(item, text=task.get("title", ""), font=(FONT, 12, "bold"),
                                     anchor="w", justify="left", wraplength=180,
                                     text_color=self.color("text"))
                title.pack(fill="x", padx=10)
                self.auto_wrap(title, item, pad=20)
                subject = ctk.CTkLabel(item, text=task.get("subject") or "Жалпы", font=(FONT, 10),
                                       anchor="w", justify="left", wraplength=180,
                                       text_color=self.color("secondary"))
                subject.pack(fill="x", padx=10, pady=(0, 8))
                self.auto_wrap(subject, item, pad=20)
            if day["tasks"]:
                ctk.CTkFrame(card, fg_color="transparent", height=10).pack()
            cards.append(card)

        def layout(event=None):
            try:
                width = board.winfo_width() / board._get_widget_scaling()
            except tk.TclError:
                return
            columns = 7 if width >= 1180 else 4 if width >= 700 else 2
            if getattr(board, "_columns", None) == columns:
                return
            board._columns = columns
            for column in range(7):
                board.grid_columnconfigure(column, weight=1 if column < columns else 0,
                                           uniform="week" if column < columns else "")
            for index, card in enumerate(cards):
                card.grid(row=index // columns, column=index % columns, sticky="nsew", padx=6, pady=6)
        board.bind("<Configure>", layout, add="+")
        layout()

    # ------------------------------------------------------------------ 11-апта: оқытушы орталығы
    def show_teacher_tasks_page(self):
        if dm.current_role() != "teacher":
            self.show_toast("Бұл бөлім тек оқытушыға арналған")
            self.switch_page("home")
            return
        roster = dm.search_students("")
        ids = [s["user_id"] for s in roster]
        if self._tt_student_id not in ids:
            self._tt_student_id = ids[0] if ids else None
        overview = dm.teacher_overview()
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)
        self._teacher_hero(page)
        self.stat_tiles(page, (
            ("👥", "Студенттер", overview["students"], "card_blue", "primary"),
            ("📤", "Сіз тағайындаған", overview["assigned"], "card_mint", "primary"),
            ("✅", "Орындалды", overview["completed"], "card_mint", "success"),
            ("⛔", "Кешіктірілген", overview["overdue"], "card_peach", "danger"),
        ))
        if not roster:
            self.empty_note(page, "👥", "Әзірге студент жоқ",
                            "Студент аккаунтын тіркеңіз немесе демо нұсқамен бір рет кіріп шығыңыз.")
            return

        body = ctk.CTkFrame(page, fg_color="transparent")
        body.pack(fill="x", padx=19, pady=(14, 20))
        left = ctk.CTkFrame(body, fg_color=self.color("card"), corner_radius=20)
        right = ctk.CTkFrame(body, fg_color="transparent")
        self._teacher_student_list(left)
        self._teacher_workspace(right, roster)

        def layout(event=None):
            try:
                wide = body.winfo_width() / body._get_widget_scaling() >= 1050
            except tk.TclError:
                return
            if getattr(body, "_wide", None) == wide:
                return
            body._wide = wide
            body.grid_columnconfigure(0, weight=2 if wide else 1, uniform="tt" if wide else "")
            body.grid_columnconfigure(1, weight=3 if wide else 0, uniform="tt" if wide else "")
            left.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
            right.grid(row=0 if wide else 1, column=1 if wide else 0, sticky="nsew", padx=6, pady=6)
        body.bind("<Configure>", layout, add="+")
        layout()

    def _teacher_hero(self, page):
        hero = ctk.CTkFrame(page, fg_color="#181D42", corner_radius=24, border_width=0)
        hero.pack(fill="x", padx=25, pady=(20, 4))
        hero.grid_columnconfigure(1, weight=1)
        name = dm.current_fullname()
        self.make_avatar(hero, name, size=72, fg_color="#7C6CF7").grid(
            row=0, column=0, rowspan=2, padx=(24, 16), pady=20)
        ctk.CTkLabel(hero, text="📋 Тапсырма тағайындау орталығы", font=(FONT, 24, "bold"),
                     text_color="#FFFFFF", anchor="w").grid(row=0, column=1, sticky="sw", pady=(22, 0))
        line = ctk.CTkFrame(hero, fg_color="transparent")
        line.grid(row=1, column=1, sticky="nw", pady=(4, 22))
        ctk.CTkLabel(line, text=name, font=(FONT, 14), text_color="#C9C3FF").pack(side="left")
        self.make_chip(line, f"👨‍🏫 {dm.ROLE_LABELS['teacher']}", "#7C6CF7", "#FFFFFF").pack(
            side="left", padx=10)
        ctk.CTkButton(hero, text="↪  Жүйеден шығу", width=150, height=40, fg_color="#2A3170",
                      hover_color="#353D85", text_color="#FFFFFF",
                      command=self.confirm_sign_out).grid(row=0, column=2, rowspan=2, padx=24)

    def _teacher_student_list(self, panel):
        ctk.CTkLabel(panel, text="👥 Студенттер", font=(FONT, 17, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=18, pady=(16, 6))
        search = ctk.CTkEntry(panel, placeholder_text="🔍 Студентті аты бойынша іздеу...", height=38,
                              fg_color=self.color("bg"), border_color=self.color("track"),
                              text_color=self.color("text"))
        search.pack(fill="x", padx=16)
        if self._tt_search:
            search.insert(0, self._tt_search)

        def on_search(_event=None):
            self._tt_search = search.get().strip()
            self._render_teacher_students()
        search.bind("<KeyRelease>", on_search)
        self._tt_count_label = ctk.CTkLabel(panel, text="", font=(FONT, 11),
                                            text_color=self.color("secondary"))
        self._tt_count_label.pack(anchor="w", padx=18, pady=(6, 0))
        self._tt_list_frame = ctk.CTkFrame(panel, fg_color="transparent")
        self._tt_list_frame.pack(fill="x", padx=10, pady=(4, 14))
        self._render_teacher_students()

    def _render_teacher_students(self):
        frame = self._tt_list_frame
        if frame is None or not frame.winfo_exists():
            return
        for child in frame.winfo_children():
            child.destroy()
        found = dm.search_students(self._tt_search)
        self._tt_count_label.configure(
            text=f"Табылды: {len(found)} студент" + (f" · «{self._tt_search}»" if self._tt_search else ""))
        if not found:
            ctk.CTkLabel(frame, text="🔍 Мұндай атпен студент табылмады", font=(FONT, 12),
                         text_color=self.color("secondary")).pack(pady=18)
            return
        items = []
        for student in found:
            selected = student["user_id"] == self._tt_student_id
            card = ctk.CTkFrame(frame, fg_color=self.color("light_blue" if selected else "bg"),
                                corner_radius=16, border_width=2,
                                border_color=self.color("primary") if selected else self.color("bg"))
            card.grid_columnconfigure(1, weight=1)
            self.make_avatar(card, student["name"], size=42,
                             fg_color=self.color("primary") if selected else self.color("track"),
                             text_color="#FFFFFF" if selected else self.color("primary")).grid(
                row=0, column=0, rowspan=3, padx=(12, 10), pady=12)
            ctk.CTkLabel(card, text=student["name"] + ("  · демо" if student["is_demo"] else ""),
                         font=(FONT, 14, "bold"), anchor="w",
                         text_color=self.color("text")).grid(row=0, column=1, sticky="sw", pady=(12, 0))
            meta = " · ".join(part for part in (student["group"], student["email"]) if part)
            ctk.CTkLabel(card, text=meta, font=(FONT, 11), anchor="w",
                         text_color=self.color("secondary")).grid(row=1, column=1, sticky="w")
            line = ctk.CTkFrame(card, fg_color="transparent")
            line.grid(row=2, column=1, sticky="ew", pady=(4, 12), padx=(0, 12))
            bar = ctk.CTkProgressBar(line, height=8, fg_color=self.color("track"),
                                     progress_color=self.color("success"))
            bar.pack(side="left", fill="x", expand=True)
            self.fill_bar(bar, student["done"] / student["total"] if student["total"] else 0)
            ctk.CTkLabel(line, text=f"{student['done']}/{student['total']}", font=(FONT, 11, "bold"),
                         text_color=self.color("text")).pack(side="left", padx=8)
            if student["overdue"]:
                self.make_chip(line, f"⛔ {student['overdue']}", self.color("danger"), "#FFFFFF").pack(side="left")
            if student["today"]:
                self.make_chip(line, f"📌 {student['today']}", self.color("primary"), "#FFFFFF").pack(
                    side="left", padx=(4, 0))
            self.bind_click(card, lambda sid=student["user_id"]: self._select_tt_student(sid))
            items.append((card, {"fill": "x", "pady": 4}))
        self.stagger_pack(items, delay=35)

    def _select_tt_student(self, student_id):
        self._tt_student_id = student_id
        self._tt_editing = None
        self.refresh_dashboard()

    def _teacher_workspace(self, column, roster):
        student = next((s for s in roster if s["user_id"] == self._tt_student_id), roster[0])
        tasks = dm.student_tasks(student["user_id"])
        editing = None
        if self._tt_editing and self._tt_editing[0] == student["user_id"]:
            editing = next((t for t in tasks if t["id"] == self._tt_editing[1]), None)

        head = ctk.CTkFrame(column, fg_color=self.color("card"), corner_radius=20)
        head.pack(fill="x", pady=(0, 10))
        head.grid_columnconfigure(1, weight=1)
        self.make_avatar(head, student["name"], size=56).grid(row=0, column=0, rowspan=2,
                                                              padx=(18, 12), pady=16)
        ctk.CTkLabel(head, text=student["name"], font=(FONT, 19, "bold"), anchor="w",
                     text_color=self.color("text")).grid(row=0, column=1, sticky="sw", pady=(16, 0))
        last = student["last_login_at"]
        seen = (f"Соңғы кіру: {format_short_date(last[:10])} {last[11:16]}" if last
                else "Әлі жүйеге кірмеген")
        ctk.CTkLabel(head, text=f"{student['email']} · {seen}", font=(FONT, 12), anchor="w",
                     text_color=self.color("secondary")).grid(row=1, column=1, sticky="nw", pady=(0, 16))
        self.make_chip(head, f"🎓 {dm.ROLE_LABELS['student']}", self.color("light_blue"),
                       self.color("primary")).grid(row=0, column=2, rowspan=2, padx=18)

        self._teacher_task_form(column, student, roster, editing)

        sections = tb.split_sections(tasks)
        ctk.CTkLabel(column, text=f"📋 {student['name']} — тапсырмалары ({len(tasks)})",
                     font=(FONT, 17, "bold"), text_color=self.color("text")).pack(anchor="w", pady=(14, 4))
        if not tasks:
            ctk.CTkLabel(column, text="Әзірге тапсырма жоқ. Жоғарыдағы формамен тағайындаңыз.",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(anchor="w")
        groups = (("⛔ Кешіктірілген", "overdue", "danger"), ("📌 Белсенді", "active", "primary"),
                  ("✅ Орындалған", "done", "success"))
        for title, key, tone in groups:
            if not sections[key]:
                continue
            line = ctk.CTkFrame(column, fg_color="transparent")
            line.pack(fill="x", pady=(10, 2))
            ctk.CTkLabel(line, text=title, font=(FONT, 14, "bold"),
                         text_color=self.color(tone if tone == "danger" else "text")).pack(side="left")
            self.make_chip(line, str(len(sections[key])), self.color(tone), "#FFFFFF").pack(side="left", padx=8)
            for task in sections[key]:
                actions = None
                if task.get("assigned_by") is not None:
                    actions = [("✏", lambda t=task: self._edit_tt_task(student["user_id"], t["id"]), "soft"),
                               ("🗑", lambda t=task: self._delete_tt_task(student["user_id"], t), "danger")]
                card = self.flow_task_card(column, task, show_check=False, actions=actions,
                                           tone="danger" if key == "overdue" else None)
                if task.get("assigned_by") is None:
                    ctk.CTkLabel(card, text="Студенттің өз жоспары · тек көру", font=(FONT, 10),
                                 text_color=self.color("secondary")).grid(row=1, column=2, sticky="w",
                                                                         padx=8, pady=(0, 8))
                card.pack(fill="x", pady=4)

    def _teacher_task_form(self, column, student, roster, editing):
        form = ctk.CTkFrame(column, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=self.color("warning" if editing else "light_blue"))
        form.pack(fill="x")
        form.grid_columnconfigure((0, 1), weight=1, uniform="ttform")
        ctk.CTkLabel(form, text="✏ Тапсырманы өзгерту / басқа студентке ауыстыру" if editing
                     else "📤 Жаңа тапсырма тағайындау", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).grid(row=0, column=0, columnspan=2, sticky="w",
                                                         padx=18, pady=(16, 6))

        def label(text, row, column):
            ctk.CTkLabel(form, text=text, font=(FONT, 11), text_color=self.color("secondary")).grid(
                row=row, column=column, sticky="w", padx=18 if column == 0 else (6, 18))

        def entry(row, column, placeholder, value=""):
            widget = ctk.CTkEntry(form, height=36, placeholder_text=placeholder,
                                  fg_color=self.color("bg"), border_color=self.color("track"),
                                  text_color=self.color("text"))
            widget.grid(row=row, column=column, sticky="ew",
                        padx=(18, 6) if column == 0 else (6, 18), pady=(0, 8))
            if value:
                widget.insert(0, value)
            return widget

        label("Тапсырма атауы *", 1, 0)
        label("Пән", 1, 1)
        title = entry(2, 0, "Мысалы: SQL JOIN сұраныстары", editing.get("title", "") if editing else "")
        subjects = sorted({*ac.schedule_subjects(), "Жалпы",
                           *(t.get("subject", "") for t in dm.student_tasks(student["user_id"]))} - {""})
        subject = ctk.CTkComboBox(form, values=subjects, height=36, fg_color=self.color("bg"),
                                  border_color=self.color("track"), button_color=self.color("primary"),
                                  text_color=self.color("text"), dropdown_fg_color=self.color("card"),
                                  dropdown_text_color=self.color("text"))
        subject.set(editing.get("subject", "Жалпы") if editing else "Жалпы")
        subject.grid(row=2, column=1, sticky="ew", padx=(6, 18), pady=(0, 8))

        label("Мерзім (ДД.АА.ЖЖЖЖ)", 3, 0)
        label("Басымдық", 3, 1)
        due_value = format_short_date(editing["deadline"]) if editing and tb.due_date(editing) else ""
        deadline = entry(4, 0, (datetime.now().date() + timedelta(days=7)).strftime("%d.%m.%Y"),
                         due_value)
        check_deadline = self.bind_date_validation(deadline)
        priority = ctk.CTkComboBox(form, values=list(tb.PRIORITIES), height=36, state="readonly",
                                   fg_color=self.color("bg"), border_color=self.color("track"),
                                   button_color=self.color("primary"), text_color=self.color("text"),
                                   dropdown_fg_color=self.color("card"), dropdown_text_color=self.color("text"))
        priority.set(tb.normalize_priority(editing.get("priority")) if editing else tb.DEFAULT_PRIORITY)
        priority.grid(row=4, column=1, sticky="ew", padx=(6, 18), pady=(0, 8))

        quick = ctk.CTkFrame(form, fg_color="transparent")
        quick.grid(row=5, column=0, columnspan=2, sticky="w", padx=14)
        for text, days in (("Бүгін", 0), ("Ертең", 1), ("+3 күн", 3), ("+7 күн", 7)):
            ctk.CTkButton(quick, text=text, width=70, height=28, fg_color=self.color("light_blue"),
                          text_color=self.color("primary"), hover_color=self.color("hover"),
                          command=lambda d=days: (deadline.delete(0, "end"), deadline.insert(
                              0, (datetime.now().date() + timedelta(days=d)).strftime("%d.%m.%Y")),
                              check_deadline())).pack(side="left", padx=4)

        label("Ескертпе", 6, 0)
        label("Қай студентке", 6, 1)
        note = entry(7, 0, "Қосымша нұсқау (міндетті емес)", editing.get("note", "") if editing else "")
        mapping = {f"{s['name']} · #{s['user_id']}": s["user_id"] for s in roster}
        target = ctk.CTkComboBox(form, values=list(mapping), height=36, state="readonly",
                                 fg_color=self.color("bg"), border_color=self.color("track"),
                                 button_color=self.color("primary"), text_color=self.color("text"),
                                 dropdown_fg_color=self.color("card"), dropdown_text_color=self.color("text"))
        target.set(next(k for k, v in mapping.items() if v == student["user_id"]))
        target.grid(row=7, column=1, sticky="ew", padx=(6, 18), pady=(0, 8))

        error = ctk.CTkLabel(form, text="", font=(FONT, 12, "bold"), text_color=self.color("danger"))
        error.grid(row=8, column=0, columnspan=2, sticky="w", padx=18)
        buttons = ctk.CTkFrame(form, fg_color="transparent")
        buttons.grid(row=9, column=0, columnspan=2, sticky="e", padx=18, pady=(4, 16))

        def save():
            try:
                if editing:
                    result = dm.update_assigned_task(student["user_id"], editing["id"], title.get(),
                                                     subject.get(), deadline.get(), priority.get(),
                                                     note.get(), new_student_id=mapping[target.get()])
                    moved = result["user_id"] != student["user_id"]
                    message = "🔁 Тапсырма басқа студентке ауыстырылды" if moved else "💾 Өзгеріс сақталды"
                else:
                    dm.assign_task(mapping[target.get()], title.get(), subject.get(), deadline.get(),
                                   priority.get(), note.get())
                    message = "📤 Тапсырма студентке тағайындалды"
            except (ValueError, PermissionError) as problem:
                error.configure(text=f"⚠ {problem}")
                return
            self._tt_editing = None
            self._tt_student_id = mapping[target.get()]
            self.refresh_dashboard()
            self.show_toast(message)

        if editing:
            ctk.CTkButton(buttons, text="Болдырмау", width=110, height=38, fg_color="transparent",
                          border_width=2, border_color=self.color("track"),
                          text_color=self.color("secondary"), hover_color=self.color("hover"),
                          command=lambda: (setattr(self, "_tt_editing", None), self.refresh_dashboard())
                          ).pack(side="left", padx=(0, 8))
        ctk.CTkButton(buttons, text="💾 Сақтау" if editing else "📤 Тағайындау", width=150, height=38,
                      command=save).pack(side="left")

    def _edit_tt_task(self, student_id, task_id):
        self._tt_editing = (student_id, task_id)
        self.refresh_dashboard()

    def _delete_tt_task(self, student_id, task):
        if not messagebox.askyesno("Тапсырманы жою", f"«{task.get('title')}» тапсырмасын жоясыз ба?",
                                   parent=self):
            return
        try:
            dm.delete_assigned_task(student_id, task["id"])
        except (ValueError, PermissionError) as problem:
            messagebox.showerror("Smart Student", str(problem), parent=self)
            return
        self.refresh_dashboard()
        self.show_toast("🗑 Тапсырма жойылды")

    # ------------------------------------------------------------------ ДД.АА.ЖЖЖЖ тексеру
    def bind_date_validation(self, entry, hint=None):
        """Енгізу кезінде мерзімді тексереді: дұрыс — жасыл, қате — қызыл жиек."""
        def check(_event=None):
            value = entry.get().strip()
            try:
                if not value:
                    color, text = self.color("track"), "Формат: ДД.АА.ЖЖЖЖ"
                else:
                    day = tb.parse_ddmmyyyy(value)
                    left = (day - datetime.now().date()).days
                    when = ("бүгін" if left == 0 else "ертең" if left == 1 else
                            f"{abs(left)} күн бұрын" if left < 0 else f"{left} күннен кейін")
                    color, text = self.color("success"), f"✓ {format_date_kazakh(day)} · {when}"
            except ValueError as problem:
                color, text = self.color("danger"), (f"⚠ {problem}" if len(value) >= 10
                                                     else "Формат: ДД.АА.ЖЖЖЖ")
            try:
                entry.configure(border_color=color)
                if hint is not None:
                    hint.configure(text=text, text_color=color if color != self.color("track")
                                   else self.color("secondary"))
            except tk.TclError:
                pass
        entry.bind("<KeyRelease>", check, add="+")
        self._flow_after(10, check)
        return check

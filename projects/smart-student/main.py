"""
Smart Student — студенттерге арналған desktop оқу платформасы.

Технологиялар: Python 3.10 + CustomTkinter + SQLite
Іске қосу:     python main.py
Деректер:      data/smartstudent.db файлына сақталады
"""

import os
import re
import sys
import time
import tkinter as tk
from datetime import date, datetime
from pathlib import Path

# әрқашан жоба папкасынан жұмыс істеу (деректер әрқашан дұрыс жерде сақталсын үшін)
PROJECT_ROOT = Path(__file__).resolve().parent
os.chdir(PROJECT_ROOT)
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import tkinter.messagebox as messagebox

# ctk — customtkinter-дің стильденген нұсқасы (utils/design.py): дөңгелек батырмалар,
# заманауи шрифттер, жұмсақ жиектер. Барлық шақырулар бұрынғыдай ctk.CTk... арқылы.
from utils.design import body_family as design_body
from utils.design import ctk, use_palette
from utils.design import heading_family as design_heading

from customtkinter.windows.widgets.core_widget_classes import CTkBaseClass
from customtkinter.windows.widgets.scaling import ScalingTracker

from utils.data_manager import (
    DEMO_PIN,
    PIN_LENGTH,
    XP_PER_FOCUS,
    XP_PER_TASK,
    PinLockedError,
    VaultError,
    database_overview,
    encrypted_sample,
    add_sample_tasks,
    add_task,
    add_xp,
    calculate_average_score,
    calculate_gpa,
    change_password,
    check_achievements,
    complete_task,
    current_user_email,
    current_user_id,
    delete_task,
    ensure_data_files,
    authenticate_user,
    export_students_csv,
    export_transcript_csv,
    get_active_tasks,
    get_completed_tasks,
    get_daily_goal_progress,
    get_lessons_for_today,
    get_level_info,
    is_demo_user,
    list_students,
    load_achievements,
    load_profile,
    load_lessons,
    load_remembered_email,
    load_settings,
    load_student,
    load_tasks,
    pin_status,
    platform_stats,
    record_daily_completion,
    record_focus_session,
    register_user,
    save_remembered_email,
    save_settings,
    save_lessons,
    save_student,
    seed_sample_scores,
    set_current_user,
    set_pin,
    update_profile,
    update_task,
    verify_pin,
)
from utils.profile import (
    COMPUTED_KINDS,
    MASKED_KINDS,
    PROFILE_SECTIONS,
    compute_age,
    display_value,
    mask_value,
    validate_profile,
)
from utils.helpers import (
    KZ_WEEKDAYS,
    days_until,
    deadline_status,
    first_name,
    format_date_kazakh,
    format_short_date,
    get_schedule_overview,
    greeting_by_time,
    hhmm_to_minutes,
    initials,
    letter_grade,
    now_minutes,
    random_motivation,
    score_level,
    score_verdict,
)
from utils.data_manager import prepare_demo_user
from utils.visuals import LoginScene, ease_out, paint_rounded_gradient
from utils.services_ui import ServicesMixin, SERVICE_ROUTES
from utils.academic_ui import AcademicMixin
from utils.taskflow_ui import TaskFlowMixin
from utils.classroom_ui import ClassroomMixin
from utils import classroom as cr
from utils import academics as ac
from utils import data_manager as dm
from utils import task_board as tb

# --------------------------- ДИЗАЙН ПАЛИТРАСЫ ---------------------------

LIGHT_COLORS = {
    "bg": "#F5F5FB",
    "sidebar": "#FFFFFF",
    "card": "#FFFFFF",
    "card_blue": "#EEF3FF",
    "card_peach": "#FFF3EC",
    "card_mint": "#EAFAF3",
    "primary": "#6655E8",
    "primary_dark": "#5241D3",
    "light_blue": "#EEEBFF",
    "hover": "#F0EEFC",
    "text": "#191E35",
    "secondary": "#6A7090",
    "success": "#12A57A",
    "warning": "#E8930C",
    "danger": "#EF4444",
    "track": "#E5E6F2",
    "border": "#EAE9F5",
}

DARK_COLORS = {
    "bg": "#0C1020",
    "sidebar": "#11172A",
    "card": "#161D32",
    "card_blue": "#172347",
    "card_peach": "#2B2031",
    "card_mint": "#11302A",
    "primary": "#7C6CF7",
    "primary_dark": "#6B59EF",
    "light_blue": "#252A52",
    "hover": "#1E2640",
    "text": "#EEF0F8",
    "secondary": "#98A1BC",
    "success": "#22C58B",
    "warning": "#F5A524",
    "danger": "#F05252",
    "track": "#2A3150",
    "border": "#232A44",
}

PALETTES = {"light": LIGHT_COLORS, "dark": DARK_COLORS}

FONT = "Segoe UI"

NAV_PAGES = [
    ("home", "🏠  Басты бет"),
    ("tasks", "📝  Тапсырмалар"),
    ("today", "📌  Бүгінгі жоспар"),
    ("schedule", "📅 Ақылды кесте"),
    ("progress", "📊  Үлгерім"),
    ("analytics", "📈 Статистика"),
    ("achievements", "🏆  Жетістіктер"),
    ("services", "✨  Қызметтер"),
    ("profile", "🪪  Студент туралы"),
    ("settings", "⚙   Баптаулар"),
]
# «Студенттер» беті (басқалардың статистикасы) тек оқытушы мәзірінде — 11-апта, 6-шарт

FILTERS = ["Барлығы", "Белсенді", "Аяқталған"]
TASK_SORTS = ["🔥 Басымдық", "📅 Мерзім", "🕒 Қосылу реті", "🔤 Атауы"]
PROGRESS_TABS = ("📊 Үлгерім", "📜 Транскрипт", "🎛 Баптаулар")
STUDENT_SORTS = ("⭐ Балл", "⚡ XP", "🔤 Аты")
AUTOLOCK_SECONDS = 180  # «Студент туралы» беті әрекетсіздіктен кейін өздігінен бұғатталады
FOCUS_PRESETS = {"25 мин": 25, "15 мин": 15, "5 мин": 5}

# кіру беті әрқашан ашық түсте
AUTH_CARD = "#FBFAFF"
AUTH_TEXT = "#273050"
AUTH_MUTED = "#6D7294"
AUTH_PRIMARY = "#6A59D8"


def set_ui_scaling(value):
    """ctk.set_widget_scaling-тің қауіпсіз нұсқасы.

    CustomTkinter 5.2-де жойылған OptionMenu/ComboBox-тың DropdownMenu-і масштаб
    тізімінде қалып қояды да, масштаб өзгергенде TclError шығарады. Сондықтан
    алдымен жойылған виджеттердің callback-терін тізімнен алып тастаймыз.
    """
    for callbacks in ScalingTracker.window_widgets_dict.values():
        alive = []
        for callback in callbacks:
            widget = getattr(callback, "__self__", None)
            try:
                if widget is None or widget.winfo_exists():
                    alive.append(callback)
            except tk.TclError:
                pass
        callbacks[:] = alive
    ctk.set_widget_scaling(value)


class SmartStudentApp(ClassroomMixin, TaskFlowMixin, AcademicMixin, ServicesMixin, ctk.CTk):
    """Программаның негізгі терезесі және барлық беттерді басқаратын класс."""

    def __init__(self):
        super().__init__()
        use_palette(self.color)
        ensure_data_files()
        ctk.set_appearance_mode("Light")

        self.title("Smart Student — Студент мәліметтерін басқару жүйесі")
        self.geometry("1000x680")
        self.minsize(880, 600)
        self.center_window(1000, 680)

        # --- программаның күйі (state) ---
        self.active_page = "home"
        self.start_work_clicked = False
        self.motivation = random_motivation()
        self.task_filter = "Барлығы"
        self.task_search = ""
        self.task_sort = TASK_SORTS[0]
        self.task_form_visible = False
        self.editing_task_id = None
        self.selected_task_id = None
        self.task_cards = {}
        self.schedule_day = None
        self._schedule_after_id = None
        self.schedule_status_label = None
        self.schedule_clock_label = None
        self.schedule_live_label = None
        self._schedule_state = None
        self._schedule_today = None
        self._schedule_checked_minute = None
        self.progress_tab = PROGRESS_TABS[0]
        self.progress_edit_mode = False
        self.score_rows = {}
        self.student_sort = STUDENT_SORTS[0]
        self.student_search = ""
        self.students_include_demo = False
        # фокус таймер беттер ауысқанда да жүре береді
        self.focus_minutes = 25
        self.focus_left = 25 * 60
        self.focus_running = False
        self._focus_job = None
        self.focus_label = None
        self.focus_bar = None
        self.focus_button = None
        self.toast_label = None
        self.toast_after_id = None
        self.nav_buttons = {}
        self.sidebar_collapsed = False
        self.auth_mode = "login"
        self.auth_role = "student"
        self._auth_jobs = []
        # «Студент туралы» беті: PIN-мен қорғалған сессия күйі
        self.security_cipher_visible = False
        self.profile_unlocked = False
        self.profile_edit = False
        self.profile_reveal = set()
        self.profile_inputs = {}
        self.profile_deadline = 0.0
        self.profile_lock_label = None
        self._profile_timer = None
        self._pin_buffer = None
        self._pin_busy = False
        self._pin_dots, self._pin_keys = [], []
        self._pin_message = None
        self._pin_card = None
        self._pin_lock_job = None
        self._pin_locked_until = 0.0
        self.bind("<Key>", self._on_key_event, add="+")
        self.bind("<Motion>", self._touch_profile, add="+")
        self.bind("<Button-1>", self._touch_profile, add="+")
        self._init_services()
        self._init_academic()
        self._init_taskflow()
        self._init_classroom()
        self.show_auth_view()

    # ------------------- ТІРКЕЛУ ЖӘНЕ КІРУ -------------------

    def _auth_after(self, delay, callback, *args):
        """Кіру бетінің анимация таймерлері — бет ауысқанда бірге тоқтатылады."""
        job = self.after(delay, callback, *args)
        self._auth_jobs.append(job)
        return job

    def _cancel_auth_jobs(self):
        for job in self._auth_jobs:
            try:
                self.after_cancel(job)
            except (tk.TclError, ValueError):
                pass
        self._auth_jobs = []

    def show_auth_view(self, mode=None):
        if mode in ("teacher_login", "teacher_register", "student_login"):
            self.auth_role = "teacher" if mode.startswith("teacher") else "student"
            mode = "register" if mode.endswith("register") else "login"
        if mode:
            self.auth_mode = mode
        self._cancel_auth_jobs()
        for widget in self.winfo_children():
            widget.destroy()
        self.configure(fg_color=self.color("bg"))
        register = self.auth_mode == "register"

        try:
            stats = platform_stats()
        except VaultError:
            stats = {"students": 0, "completed_tasks": 0}
        self.auth_backdrop = LoginScene(
            self, stats_text=f"👥 {stats['students']} студент   •   "
                             f"✅ {stats['completed_tasks']} орындалған тапсырма")
        self.auth_backdrop.place(relx=0, rely=0, relwidth=1, relheight=1)

        card = ctk.CTkFrame(self, fg_color=AUTH_CARD, bg_color=AUTH_CARD, corner_radius=0,
                            border_width=0)
        self.auth_card = card
        card.place(relx=-.4, rely=.53, anchor="center")
        self.auth_backdrop.attach_card(card)

        ctk.CTkLabel(card, text="Smart Student", font=(FONT, 25, "bold"),
                     text_color=AUTH_PRIMARY).pack(pady=(4, 0))
        teacher = self.auth_role == "teacher"
        heading = ("👨‍🏫 Оқытушы ретінде тіркелу" if register else "👨‍🏫 Оқытушы кабинетіне кіру") if teacher else ("✨ Жаңа профиль құру" if register else "👋 Қайта қош келдің!")
        ctk.CTkLabel(card, text=heading, font=(FONT, 18, "bold"),
                     text_color=AUTH_TEXT).pack(pady=(0, 1))
        self.auth_subtitle = ctk.CTkLabel(card, text="", font=(FONT, 12),
                                          text_color=AUTH_MUTED, height=20)
        self.auth_subtitle.pack(pady=(0, 6))
        subtitle = "Бірнеше секундта тіркеліп, оқуды баста 🚀" if register \
            else "Бүгін не үйренеміз? Жоспарыңды жалғастыр 📚"
        self._typewriter(self.auth_subtitle, subtitle)

        def field(label, placeholder, icon, tint, secret=False):
            ctk.CTkLabel(card, text=label.upper(), font=(FONT, 10, "bold"),
                         text_color=AUTH_MUTED).pack(anchor="w", padx=36, pady=(0, 1))
            shell = ctk.CTkFrame(card, width=356, height=42, corner_radius=14,
                                 fg_color="#F1F1FC", border_width=1,
                                 border_color="#D8D7EC")
            shell.pack(padx=36, pady=(0, 5))
            shell.pack_propagate(False)
            ctk.CTkLabel(shell, text=icon, width=34, height=32, corner_radius=10,
                         fg_color=tint, text_color="#5346B4",
                         font=(FONT, 15)).pack(side="left", padx=(5, 0), pady=4)
            entry = ctk.CTkEntry(shell, width=290, height=32,
                                 placeholder_text=placeholder, show="•" if secret else None,
                                 fg_color="transparent", border_width=0,
                                 text_color=AUTH_TEXT, placeholder_text_color="#8B8DA8",
                                 font=(FONT, 13))
            entry.pack(side="left", fill="x", expand=True, padx=(5, 5))
            entry.bind("<FocusIn>", lambda _event, box=shell:
                       box.configure(border_color="#7565DC", border_width=2))
            entry.bind("<FocusOut>", lambda _event, box=shell:
                       box.configure(border_color="#D8D7EC", border_width=1))
            entry.shell = shell
            return entry

        self.auth_name = field("Аты-жөні", "Аты-жөніңіз", "👤", "#E7E1FF") if register else None
        self.auth_email = field("Электрондық пошта", "name@example.com", "📧", "#DDF0FF")
        self.auth_password = field("Құпиясөз", "Кемінде 6 таңба", "🔒", "#FBE2EC", secret=True)
        self.auth_confirm = field("Құпиясөзді қайталау", "Құпиясөзді қайта енгізіңіз",
                                  "🔁", "#E7E1FF", secret=True) if register else None

        self.auth_strength_bar = None
        if register:
            strength_row = ctk.CTkFrame(card, fg_color="transparent")
            strength_row.pack(fill="x", padx=36, pady=(0, 4))
            self.auth_strength_bar = ctk.CTkProgressBar(strength_row, height=6, width=230,
                                                        fg_color="#E4E2F3",
                                                        progress_color="#D7D6EC")
            self.auth_strength_bar.set(0)
            self.auth_strength_bar.pack(side="left", pady=4)
            self.auth_strength_label = ctk.CTkLabel(strength_row, text="Құпиясөз күші",
                                                    font=(FONT, 11), text_color=AUTH_MUTED)
            self.auth_strength_label.pack(side="right")
            self.auth_password.bind("<KeyRelease>", self.update_password_strength)

        options = ctk.CTkFrame(card, fg_color="transparent")
        options.pack(fill="x", padx=36, pady=(2, 0))
        self.show_password_var = ctk.BooleanVar(value=False)
        ctk.CTkSwitch(options, text="Құпиясөзді көрсету", variable=self.show_password_var,
                      command=self.toggle_auth_password, font=(FONT, 12),
                      text_color="#626B89", progress_color=AUTH_PRIMARY,
                      fg_color="#D7D6EC", button_color="#FFFFFF",
                      button_hover_color="#F1EDFF").pack(side="left")
        self.remember_var = ctk.BooleanVar(value=False)
        if not register:
            remembered = load_remembered_email()
            self.remember_var.set(bool(remembered))
            if remembered:
                self.auth_email.insert(0, remembered)
            ctk.CTkCheckBox(options, text="Есте сақтау", variable=self.remember_var,
                            font=(FONT, 12), text_color="#626B89", checkbox_width=18,
                            checkbox_height=18, corner_radius=6, border_width=2,
                            fg_color=AUTH_PRIMARY, hover_color="#5443BF",
                            border_color="#B9B4DD").pack(side="right")

        self.auth_error = ctk.CTkLabel(card, text="", text_color=self.color("danger"),
                                       font=(FONT, 11, "bold"), wraplength=350, height=18)
        self.auth_error.pack(pady=(3, 0))
        self.auth_submit_button = ctk.CTkButton(
            card, text="🎉  Тіркелу" if register else "🚀  Кіру", width=356, height=44,
            corner_radius=14, font=(FONT, 15, "bold"), fg_color=AUTH_PRIMARY,
            hover_color="#5443BF", command=self.submit_auth)
        self.auth_submit_button.pack(pady=(3, 4))

        links = ctk.CTkFrame(card, fg_color="transparent")
        links.pack(fill="x", padx=30)
        ctk.CTkButton(links, text="🧹 Тазарту", width=110, height=30,
                      fg_color="transparent", text_color=AUTH_MUTED, font=(FONT, 12),
                      hover_color="#ECE8FB", command=self.clear_auth_form).pack(side="left")
        ctk.CTkButton(links,
                      text="Аккаунтыңыз бар ма? Кіру →" if register else "Жаңа профиль құру →",
                      width=200, height=30, fg_color="transparent", text_color=AUTH_PRIMARY,
                      hover_color="#ECE8FB", font=(FONT, 12, "bold"),
                      command=lambda: self.show_auth_view(
                          "login" if register else "register")).pack(side="right")
        if not register and not teacher:
            ctk.CTkButton(card, text="✨  Демо нұсқамен кіру", width=356, height=36,
                          corner_radius=12, fg_color="#E8E3FF", text_color="#5545B9",
                          hover_color="#D9D0FA", font=(FONT, 12, "bold"),
                          command=self.enter_demo).pack(pady=(4, 0))
        ctk.CTkButton(card, text="🎓 Студент болып кіру →" if teacher else "👨‍🏫 Оқытушы болып тіркелу және кіру",
                      width=356,height=32,fg_color="transparent",text_color=AUTH_PRIMARY,
                      hover_color="#ECE8FB",font=(FONT,12,"bold"),
                      command=lambda:self.show_auth_view("student_login" if teacher else "teacher_login")).pack(pady=(3,0))
        ctk.CTkLabel(card, text="🔐 Құпиясөз PBKDF2-SHA256 арқылы қорғалған",
                     font=(FONT, 10), text_color="#9A9DB8").pack(pady=(4, 2))

        self.bind("<Return>", self.submit_auth)
        first_entry = self.auth_name or (self.auth_password if self.auth_email.get()
                                         else self.auth_email)
        first_entry.focus_set()
        self._slide_card_in()

    def _slide_card_in(self, step=0, steps=24):
        """Карточка сол жақтан жұмсақ «ұшып» кіреді."""
        try:
            relx = -.4 + (.31 + .4) * ease_out(step / steps)
            self.auth_card.place_configure(relx=relx)
        except tk.TclError:
            return
        if step < steps:
            self._auth_after(14, self._slide_card_in, step + 1, steps)

    def _shake_card(self, step=0):
        """Қате кезінде карточка аздап «шайқалады»."""
        offsets = (14, -14, 10, -10, 6, -6, 3, -3, 0)
        try:
            self.auth_card.place_configure(x=offsets[step])
        except tk.TclError:
            return
        if step < len(offsets) - 1:
            self._auth_after(28, self._shake_card, step + 1)

    def _typewriter(self, label, text, index=0):
        try:
            label.configure(text=text[:index] + ("▍" if index < len(text) else ""))
        except tk.TclError:
            return
        if index < len(text):
            self._auth_after(32, self._typewriter, label, text, index + 1)

    def update_password_strength(self, _event=None):
        password = self.auth_password.get()
        score = sum((
            len(password) >= 6, len(password) >= 10,
            bool(re.search(r"\d", password)),
            bool(re.search(r"[A-ZА-ЯӘҒҚҢӨҰҮҺІ]", password)),
            bool(re.search(r"[^\w\s]", password)),
        ))
        levels = (("Құпиясөз күші", "#D7D6EC"), ("😟 Әлсіз", "#EF4444"),
                  ("😟 Әлсіз", "#EF4444"), ("🙂 Орташа", "#F59E0B"),
                  ("💪 Күшті", "#22A06B"), ("🛡 Өте күшті", "#16A34A"))
        text, color = levels[score if password else 0]
        self.auth_strength_bar.configure(progress_color=color)
        self.auth_strength_bar.set(score / 5)
        self.auth_strength_label.configure(text=text, text_color=color if password else AUTH_MUTED)

    def toggle_auth_password(self):
        symbol = "" if self.show_password_var.get() else "•"
        self.auth_password.configure(show=symbol)
        if self.auth_confirm is not None:
            self.auth_confirm.configure(show=symbol)

    def clear_auth_form(self):
        for entry in (self.auth_name, self.auth_email, self.auth_password, self.auth_confirm):
            if entry is not None:
                entry.delete(0, "end")
        self.auth_error.configure(text="")
        if self.auth_strength_bar is not None:
            self.update_password_strength()

    def submit_auth(self, _event=None):
        email = self.auth_email.get().strip()
        password = self.auth_password.get()
        try:
            if self.auth_mode == "register":
                if password != self.auth_confirm.get():
                    raise ValueError("Құпиясөздер сәйкес келмейді.")
                user_id = register_user(self.auth_name.get(), email, password, role=self.auth_role)
            else:
                if not email or not password:
                    raise ValueError("Электрондық пошта мен құпиясөзді енгізіңіз.")
                user_id = authenticate_user(email, password, role=self.auth_role)
                if user_id is None:
                    raise ValueError("Электрондық пошта немесе құпиясөз қате.")
        except ValueError as error:
            self.auth_error.configure(text=f"⚠ {error}")
            self._shake_card()
            return

        try:  # шифрлау кілті жоқ болса, түсінікті хабарлама көрсетіледі
            set_current_user(user_id)
            load_student()
        except VaultError as error:
            set_current_user(None)
            self.auth_error.configure(text=f"⚠ {error}")
            self._shake_card()
            return
        if self.auth_mode == "login":
            save_remembered_email(email.lower() if self.remember_var.get() else None)
        self._celebrate_and_enter(user_id, "Қош келдің! 🎉" if self.auth_mode == "login"
                                  else "Тіркелу сәтті! 🎉")

    def _celebrate_and_enter(self, user_id, message):
        """Сәтті кіргенде конфетти ойнатып, содан кейін платформаны ашады."""
        self.unbind("<Return>")
        self.auth_submit_button.configure(state="disabled", text="⏳ Жүктелуде...")
        self.auth_error.configure(text="✅ Сәтті!", text_color=self.color("success"))
        self.auth_backdrop.celebrate(message)
        self._auth_after(750, self.enter_account, user_id)

    def enter_demo(self):
        try:
            demo_id = prepare_demo_user()
        except VaultError as error:
            self.auth_error.configure(text=f"⚠ {error}")
            return
        self._celebrate_and_enter(demo_id, "Демо режим ✨")

    def enter_account(self, user_id):
        self._cancel_auth_jobs()
        self.unbind("<Return>")
        self._leave_academic()
        set_current_user(user_id)
        self._init_academic()
        settings = load_settings()
        ctk.set_appearance_mode(settings.get("theme", "Light"))
        set_ui_scaling(self.clamp_scale(settings.get("ui_scale", 1.0)))
        self.active_page = "teacher_tasks" if ac.account_role() == "teacher" else "home"
        self._init_classroom()
        cr.ensure_classroom()
        self.lock_profile()
        self.selected_task_id = None
        self.editing_task_id = None
        self.task_form_visible = False
        self.state("zoomed")
        self.rebuild_ui()
        unlocked = check_achievements()
        if unlocked:
            self.after(1200, lambda: self.show_toast(f"🏆 Жаңа жетістік: {unlocked[0]}!"))
        fresh = cr.unseen_materials()
        if fresh:
            self.after(2600, lambda: self.show_toast(f"📬 Оқытушыдан {len(fresh)} жаңа материал келді"))

    def sign_out(self):
        self._classroom_sign_out()
        self._cancel_taskflow()
        self._init_taskflow()
        self._leave_academic()
        self._init_academic()
        self._leave_services()
        self._init_services()
        self._cancel_schedule_timer()
        self.lock_profile()
        self._pin_buffer = None
        self.stop_focus(reset=True)
        if self.toast_after_id is not None:
            self.after_cancel(self.toast_after_id)
            self.toast_after_id = None
        set_current_user(None)
        ctk.set_appearance_mode("Light")
        set_ui_scaling(1.0)
        self.auth_mode = "login"
        self.auth_role = "student"
        self.state("normal")
        self.center_window(1000, 680)
        self.show_auth_view()

    # ------------------- ЖАЛПЫ КӨМЕКШІ МЕТОДТАР -------------------

    def color(self, key):
        """Ағымдағы тақырыпқа (light/dark) сәйкес түс қайтарады."""
        mode = ctk.get_appearance_mode().lower()
        return PALETTES.get(mode, PALETTES["light"]).get(key, "#FFFFFF")

    def center_window(self, width, height):
        """Терезені экран ортасына орналастырады."""
        x = (self.winfo_screenwidth() - width) // 2
        y = (self.winfo_screenheight() - height) // 3
        self.geometry(f"{width}x{height}+{x}+{y}")

    def clear_content(self):
        for widget in self.content_frame.winfo_children():
            widget.destroy()

    def switch_page(self, page_name):
        """Программаны қайта ашпай, негізгі content аймағын ауыстырады."""
        self._cancel_taskflow()
        self._leave_services()
        self._leave_academic()
        self._cancel_schedule_timer()
        self._cancel_profile_timer()
        self._pin_buffer = None
        if page_name != "profile":
            self.lock_profile()  # беттен шыққанда жеке деректер қайта бұғатталады
        self.active_page = page_name
        self.update_nav_buttons()
        self.clear_content()
        pages = {
            "home": self.show_home_page,
            "tasks": self.show_tasks_page,
            "schedule": self.show_schedule_page,
            "progress": self.show_progress_page,
            "achievements": self.show_achievements_page,
            "profile": self.show_profile_page,
            "students": self.show_students_page,
            "settings": self.show_settings_page,
            "services": self.show_services_page,
            "planner": self.show_planner_page,
            "cards": self.show_cards_page,
            "simulator": self.show_simulator_page,
            "exam": self.show_exam_page,
            "activity": self.show_activity_page,
            "assistant": self.show_assistant_page,
            "documents": self.show_documents_page,
            "teacher": self.show_teacher_page,
            "analytics": self.show_analytics_page,
            "today": self.show_today_page,
            "teacher_tasks": self.show_teacher_tasks_page,
            "materials": self.show_materials_page,
            "contact": self.show_contact_page,
            "inbox": self.show_inbox_page,
            "classroom": self.show_classroom_page,
            "olympiad": self.show_olympiad_page,
        }
        pages[page_name]()

    def refresh_dashboard(self):
        """Деректер өзгергенде ағымдағы бетті жаңартады."""
        self.switch_page(self.active_page)

    # ------------------- АНИМАЦИЯ КӨМЕКШІЛЕРІ -------------------

    def animate(self, steps, interval, step_fn, done_fn=None):
        """step_fn(t) функциясын 0→1 бойынша шақырады; виджет жойылса тоқтайды."""
        def run(index):
            try:
                step_fn(ease_out(index / steps))
            except (tk.TclError, AttributeError):
                return
            if index < steps:
                self.after(interval, run, index + 1)
            elif done_fn is not None:
                done_fn()
        self.after(interval, run, 1)

    def count_up(self, label, target, fmt="{:.0f}", steps=20):
        """Сан 0-ден мақсатқа дейін «санап» шығады."""
        label.configure(text=fmt.format(0))
        self.animate(steps, 22, lambda t: label.configure(text=fmt.format(target * t)))

    def fill_bar(self, bar, target, steps=24):
        """ProgressBar 0-ден мәніне дейін біртіндеп толады."""
        target = max(0.0, min(1.0, target))
        bar.set(0)
        self.animate(steps, 18, lambda t: bar.set(target * t))

    def bind_click(self, widget, command):
        """CTk виджеті мен оның CTk ұрпақтарына басу оқиғасын байлайды (батырмалардан басқа)."""
        if isinstance(widget, (ctk.CTkButton, ctk.CTkCheckBox, ctk.CTkEntry,
                               ctk.CTkSwitch, ctk.CTkSlider, ctk.CTkOptionMenu)):
            return
        widget.bind("<Button-1>", lambda _event: command(), add="+")
        for child in widget.winfo_children():
            if isinstance(child, CTkBaseClass):
                self.bind_click(child, command)

    def make_avatar(self, parent, name, size=44, fg_color=None, text_color="#FFFFFF"):
        """Дөңгелек аватар: бас әріптер шеңбердің ортасында."""
        circle = ctk.CTkFrame(parent, width=size, height=size, corner_radius=size // 2,
                              fg_color=fg_color or self.color("primary"))
        ctk.CTkLabel(circle, text=initials(name), fg_color="transparent", text_color=text_color,
                     font=(FONT, max(11, size // 3), "bold")).place(
                         relx=.5, rely=.5, anchor="center")
        return circle

    def auto_wrap(self, label, container, pad=36):
        """Контейнер енімен бірге мәтін тасымалдауын (wraplength) жаңартады."""
        def on_resize(event):
            try:
                scale = label._get_widget_scaling()
                label.configure(wraplength=max(int(event.width / scale) - pad, 60))
            except tk.TclError:
                pass
        container.bind("<Configure>", on_resize, add="+")

    @staticmethod
    def clamp_scale(value):
        try:
            return max(.8, min(1.3, float(value)))
        except (TypeError, ValueError):
            return 1.0

    def show_toast(self, message):
        """Экран төменінен сырғып шығып, бірнеше секундтан кейін жоғалатын хабарлама."""
        if self.toast_label is not None and self.toast_label.winfo_exists():
            self.toast_label.destroy()
        if self.toast_after_id is not None:
            self.after_cancel(self.toast_after_id)

        label = ctk.CTkLabel(
            self,
            text=f"   {message}   ",
            font=(FONT, 13, "bold"),
            fg_color=self.color("primary"),
            text_color="#FFFFFF",
            corner_radius=20,
            height=42,
        )
        self.toast_label = label
        label.place(relx=0.5, rely=1.08, anchor="s")
        self.animate(12, 16, lambda t: label.place_configure(rely=1.08 - .14 * t))
        self.toast_after_id = self.after(3200, self._hide_toast)

    def _hide_toast(self):
        if self.toast_label is not None and self.toast_label.winfo_exists():
            self.toast_label.destroy()
        self.toast_label = None
        self.toast_after_id = None

    # ------------------- ОҢ ЖАҚ ЖИНАЛАТЫН МӘЗІР -------------------

    def create_sidebar(self):
        collapsed = self.sidebar_collapsed
        sidebar = ctk.CTkFrame(self, width=68 if collapsed else 238,
                               corner_radius=0, fg_color=self.color("sidebar"))
        self.sidebar = sidebar
        sidebar.grid(row=0, column=1, sticky="ns")
        sidebar.grid_propagate(False)
        # мәзір мен контентті бөлетін жіңішке сызық
        tk.Frame(sidebar, width=1, background=self.color("border")).place(
            x=0, y=0, relheight=1)
        sidebar.grid_rowconfigure(2, weight=1)

        ctk.CTkButton(sidebar, text="☰" if collapsed else "›  Жинау",
                      font=(FONT, 17 if collapsed else 13, "bold"),
                      width=42 if collapsed else 174, height=38,
                      fg_color=self.color("light_blue"), text_color=self.color("text"),
                      hover_color=self.color("hover"), command=self.toggle_sidebar).grid(
                          row=0, column=0, padx=9, pady=(14, 7))

        ctk.CTkLabel(
            sidebar,
            text="🎓" if collapsed else "🎓 Smart Student",
            font=(FONT, 19 if collapsed else 17, "bold"),
            text_color=self.color("primary"),
        ).grid(row=1, column=0, pady=(6, 14))

        nav_frame = ctk.CTkScrollableFrame(sidebar, fg_color="transparent",
                                          width=48 if collapsed else 216, height=360)
        nav_frame.grid(row=2, column=0, sticky="nsew", padx=2)
        nav_frame.grid_columnconfigure(0, weight=1)

        self.nav_buttons = {}
        for key, label in self.classroom_nav_pages(self.academic_nav_pages(NAV_PAGES)):
            icon, caption = label.split(maxsplit=1)
            button = ctk.CTkButton(
                nav_frame,
                text=icon if collapsed else f"{icon}   {caption}",
                font=(FONT, 18 if collapsed else 14),
                anchor="center" if collapsed else "w",
                width=46 if collapsed else 210,
                height=42,
                corner_radius=10,
                fg_color="transparent",
                text_color=self.color("text"),
                hover_color=self.color("hover"),  # міндетті шарт: hover_color
                command=lambda page=key: self.switch_page(page),
            )
            button.grid(row=len(self.nav_buttons), column=0, sticky="ew",
                        padx=8 if collapsed else 12, pady=2)
            self.nav_buttons[key] = button

        if collapsed:
            self.make_avatar(sidebar, load_student().get("name"), size=40).grid(
                row=4, column=0, pady=(0, 10))
        else:
            self.create_profile_card(sidebar)
        ctk.CTkButton(sidebar, text="↪" if collapsed else "↪  Шығу",
                      width=44 if collapsed else 190, fg_color="transparent",
                      text_color=self.color("secondary"), hover_color=self.color("hover"),
                      command=self.confirm_sign_out).grid(row=5, column=0, sticky="ew",
                                                   padx=9 if collapsed else 14, pady=(0, 14))

    def toggle_sidebar(self):
        self.sidebar_collapsed = not self.sidebar_collapsed
        self.sidebar.destroy()
        self.create_sidebar()
        self.update_nav_buttons()

    def create_profile_card(self, sidebar):
        """Sidebar төменгі mini profile карточкасы."""
        student = load_student()
        card = ctk.CTkFrame(sidebar, fg_color=self.color("card"), corner_radius=16)
        card.grid(row=4, column=0, sticky="ew", padx=14, pady=14)

        # аватар: аты-жөннің бас әріптері
        self.make_avatar(card, student.get("name"), size=56).pack(pady=(14, 4))
        ctk.CTkLabel(
            card,
            text=student.get("name", "Студент"),
            font=(FONT, 13, "bold"), wraplength=175,
            text_color=self.color("text"),
        ).pack()
        ctk.CTkLabel(
            card,
            text=student.get("group", ""),
            font=(FONT, 11), wraplength=175,
            text_color=self.color("secondary"),
        ).pack(pady=(0, 4))
        role = dm.current_role()
        self.make_chip(card, ("👨‍🏫 " if role == "teacher" else "🎓 ") + dm.ROLE_LABELS[role],
                       self.color("primary"), "#FFFFFF").pack(pady=(0, 6))
        info = get_level_info()
        if role == "student":
            self.make_chip(card, f"⭐ Level {info['level']} • {info['xp']} XP",
                           self.color("light_blue"), self.color("primary")).pack(pady=(0, 12))
        if is_demo_user():
            ctk.CTkLabel(card, text="✨ Демо режим", text_color=self.color("primary"),
                         font=(FONT, 11, "bold")).pack(pady=(0, 10))

    def update_nav_buttons(self):
        """Белсенді беттің батырмасын түспен ерекшелейді."""
        for key, button in self.nav_buttons.items():
            if key == self.active_page or (key == "services" and self.active_page in SERVICE_ROUTES):
                button.configure(
                    fg_color=self.color("light_blue"),
                    text_color="#FFFFFF" if ctk.get_appearance_mode() == "Dark"
                    else self.color("primary"),
                    font=(FONT, 14, "bold"),
                )
            else:
                button.configure(
                    fg_color="transparent",
                    text_color=self.color("text"),
                    font=(FONT, 14),
                )

    # ------------------- БАСТЫ БЕТ -------------------

    def draw_home_banner(self, banner):
        """Басты бетке тыныш, ашық түсті градиент тақырып салады."""
        width, height = banner.winfo_width(), banner.winfo_height()
        dark = ctk.get_appearance_mode().lower() == "dark"
        stops = ("#2A2D5C", "#33306A", "#1F4552") if dark else (
            "#E2E9FF", "#ECE3FF", "#DCF5F0")
        banner.delete("banner_art")
        paint_rounded_gradient(banner, width, height, stops, radius=20,
                               background=self.color("bg"))
        # безендіру шеңберлері баннердің ішінде ғана (оң жақ бұрыштан шықпайды)
        banner.create_oval(width-140, 10, width-40, 110, fill="#D3CBF6" if not dark else "#3B3F7A",
                           outline="", tags="banner_art")
        banner.create_oval(width-95, 30, width-25, 100, fill="#BFEBE3" if not dark else "#2F5E66",
                           outline="", tags="banner_art")
        banner.create_text(26, 30, text="✨  Білімге бір қадам жақын",
                           fill="#3F3594" if not dark else "#EEE9FF",
                           font=(design_heading(), 16, "bold"), anchor="w", tags="banner_art")
        banner.create_text(26, 60, text="Бүгінгі жоспарыңды реттеп, өз қарқыныңмен алға жылжы.",
                           fill="#5F6A8E" if not dark else "#B8C5D9",
                           font=(design_body(), 11), anchor="w", tags="banner_art")

    def show_home_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        banner = tk.Canvas(page, height=88, highlightthickness=0, bd=0,
                           background=self.color("bg"))
        banner.pack(fill="x", padx=25, pady=(18, 0))
        banner.bind("<Configure>", lambda event: self.draw_home_banner(banner))

        self.create_services_teaser(page)
        self.create_classroom_teaser(page)

        student = load_student()
        today_lessons = sorted(get_lessons_for_today(), key=lambda item: str(item.get("time", "")))
        lesson_count = len(today_lessons)
        pending_count = len(get_active_tasks())
        average = calculate_average_score()

        # --- қош келдіңіз + шағын XP карточкасы ---
        header = ctk.CTkFrame(page, fg_color="transparent")
        header.pack(fill="x", padx=25, pady=(22, 8))
        header.grid_columnconfigure(0, weight=1)

        greeting_box = ctk.CTkFrame(header, fg_color="transparent")
        greeting_box.grid(row=0, column=0, sticky="w")
        ctk.CTkLabel(
            greeting_box,
            text=f"{greeting_by_time()}, {first_name(student.get('name'))}! 👋",
            font=(FONT, 26, "bold"),
            text_color=self.color("text"),
            anchor="w",
        ).pack(anchor="w")
        ctk.CTkLabel(
            greeting_box,
            text=format_date_kazakh(),  # дата Python datetime-тен автоматты алынады
            font=(FONT, 14),
            text_color=self.color("secondary"),
            anchor="w",
        ).pack(anchor="w")

        self.create_xp_card(header)

        # --- 3 негізгі статистика карточкасы ---
        cards_row = ctk.CTkFrame(page, fg_color="transparent")
        cards_row.pack(fill="x", padx=25, pady=(10, 4))
        for index in range(3):
            cards_row.grid_columnconfigure(index, weight=1, uniform="stat")

        lesson_subtitle = f"Бүгін {lesson_count} сабақ бар" if lesson_count else "Бүгін демалыс 😴"
        self.create_stat_card(cards_row, 0, "📚", "Бүгінгі сабақтар",
                              str(lesson_count), lesson_subtitle, number=lesson_count)
        self.create_stat_card(cards_row, 1, "📝", "Орындалмаған тапсырмалар",
                              str(pending_count), f"{pending_count} тапсырма күтіп тұр",
                              number=pending_count)
        grade = letter_grade(average)["letter"] if average else "—"
        self.create_stat_card(cards_row, 2, "⭐", "Орташа балл",
                              f"{average}", f"GPA {calculate_gpa():.2f} • {grade}" +
                              (" · үлгі баға" if student.get("scores_are_sample") else ""),
                              number=average, fmt="{:.1f}")

        # --- «Жұмысты бастау» бөлімі ---
        cta = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        cta.pack(fill="x", padx=25, pady=(12, 4))
        cta.grid_columnconfigure(0, weight=1)

        cta_text = "Керемет! Бүгінгі тапсырмаларды бастайық 🚀" if self.start_work_clicked \
            else "Бүгін жаңа мақсатқа дайынсың ба?"
        self.cta_label = ctk.CTkLabel(
            cta, text=cta_text, font=(FONT, 16, "bold"), text_color=self.color("text"),
        )
        self.cta_label.grid(row=0, column=0, padx=20, pady=14, sticky="w")

        button_text = "📝 Тапсырмаларға өту" if self.start_work_clicked else "🚀 Жұмысты бастау"
        self.cta_button = ctk.CTkButton(
            cta,
            text=button_text,
            font=(FONT, 15, "bold"),
            width=210,
            height=46,
            corner_radius=14,
            fg_color=self.color("primary"),
            hover_color=self.color("primary_dark"),
            command=self.on_start_work,
        )
        self.cta_button.grid(row=0, column=1, padx=20, pady=14)

        # --- жақын дедлайндар + фокус таймер ---
        tools_row = ctk.CTkFrame(page, fg_color="transparent")
        tools_row.pack(fill="x", padx=25, pady=(12, 4))
        tools_row.grid_columnconfigure((0, 1), weight=1, uniform="tools")
        self.create_deadlines_card(tools_row)
        self.create_focus_card(tools_row)

        # --- күндік мақсат + мотивация ---
        info_row = ctk.CTkFrame(page, fg_color="transparent")
        info_row.pack(fill="x", padx=25, pady=(12, 4))
        info_row.grid_columnconfigure((0, 1), weight=1, uniform="info")

        done, goal = get_daily_goal_progress()
        goal_card = ctk.CTkFrame(info_row, fg_color=self.color("card"), corner_radius=18)
        goal_card.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
        ctk.CTkLabel(
            goal_card, text="🎯 Күндік мақсат",
            font=(FONT, 15, "bold"), text_color=self.color("text"),
        ).pack(padx=18, pady=(14, 2), anchor="w")
        bar = ctk.CTkProgressBar(goal_card, height=10,
                                 fg_color=self.color("track"),
                                 progress_color=self.color("success"))
        self.fill_bar(bar, min(done / goal, 1.0) if goal else 0)
        bar.pack(fill="x", padx=18, pady=6)
        if done > 0:
            goal_text = f"Бүгін {goal} тапсырманың {done}-еуі орындалды"
        else:
            goal_text = f"Бүгінгі {goal} тапсырманың ешқайсысы орындалмады"
        ctk.CTkLabel(
            goal_card, text=goal_text, font=(FONT, 12), text_color=self.color("secondary"),
        ).pack(padx=18, pady=(0, 14), anchor="w")

        motivation_card = ctk.CTkFrame(info_row, fg_color=self.color("light_blue"), corner_radius=18)
        motivation_card.grid(row=0, column=1, sticky="nsew", padx=6, pady=6)
        ctk.CTkLabel(
            motivation_card, text="💡 Күннің мотивациясы",
            font=(FONT, 15, "bold"), text_color=self.color("primary"),
        ).pack(padx=18, pady=(14, 2), anchor="w")
        ctk.CTkLabel(
            motivation_card,
            text=f"«{self.motivation}»",
            font=(FONT, 13),
            text_color=self.color("text"),
            wraplength=260,
            justify="left",
        ).pack(padx=18, pady=(0, 14), anchor="w")

        # --- бүгінгі жоспар (кестеден: бүгінгі күннің сабақтары) ---
        ctk.CTkLabel(
            page, text="📅 Бүгінгі жоспар",
            font=(FONT, 18, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=25, pady=(16, 6))

        if not today_lessons:
            rest_row = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=12)
            rest_row.pack(fill="x", padx=25, pady=4)
            ctk.CTkLabel(
                rest_row, text="😴 Бүгін сабақ жоқ — демалыс күні!",
                font=(FONT, 13), text_color=self.color("secondary"),
            ).pack(padx=14, pady=12)
        else:
            for lesson in today_lessons:
                row = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=12)
                row.pack(fill="x", padx=25, pady=4)
                time_range = lesson.get("time", "")
                if lesson.get("end"):
                    time_range += f"–{lesson['end']}"
                ctk.CTkLabel(
                    row,
                    text=time_range,
                    font=(FONT, 11, "bold"),
                    fg_color=self.color("light_blue"),
                    text_color=self.color("primary"),
                    corner_radius=8,
                    padx=10,
                    pady=4,
                ).pack(side="left", padx=12, pady=10)
                ctk.CTkLabel(
                    row, text=lesson.get("subject", ""),
                    font=(FONT, 13, "bold"), text_color=self.color("text"),
                ).pack(side="left", padx=4)
                details = " • ".join(
                    part for part in [
                        lesson.get("kind", ""),
                        lesson.get("subgroup", ""),
                        f"ауд. {lesson['room']}" if lesson.get("room") else "",
                    ]
                    if part
                )
                if details:
                    ctk.CTkLabel(
                        row, text=details, font=(FONT, 11),
                        text_color=self.color("secondary"),
                    ).pack(side="right", padx=12)

    def create_xp_card(self, parent):
        """Басты беттегі шағын XP/Level карточкасы."""
        info = get_level_info()
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=16)
        card.grid(row=0, column=1, sticky="e")

        ctk.CTkLabel(
            card, text=f"⭐ Level {info['level']}",
            font=(FONT, 14, "bold"), text_color=self.color("primary"),
        ).pack(padx=18, pady=(12, 2), anchor="w")
        bar = ctk.CTkProgressBar(card, width=150, height=10,
                                 fg_color=self.color("track"),
                                 progress_color=self.color("primary"))
        self.fill_bar(bar, info["progress"])
        bar.pack(padx=18)
        ctk.CTkLabel(
            card, text=f"{info['xp']} / {info['next']} XP",
            font=(FONT, 11), text_color=self.color("secondary"),
        ).pack(padx=18, pady=(2, 12), anchor="w")

    def create_stat_card(self, parent, column, icon, title, value, subtitle,
                         number=None, fmt="{:.0f}"):
        card_colors = ("card_blue", "card_peach", "card_mint")
        card = ctk.CTkFrame(parent, fg_color=self.color(card_colors[column]), corner_radius=18)
        card.grid(row=0, column=column, sticky="nsew", padx=6, pady=6)

        ctk.CTkLabel(card, text=icon, font=(FONT, 26)).pack(pady=(16, 2))
        ctk.CTkLabel(
            card, text=title, font=(FONT, 13), text_color=self.color("secondary"),
            wraplength=180,
        ).pack()
        value_label = ctk.CTkLabel(
            card, text=value, font=(FONT, 28, "bold"), text_color=self.color("primary"),
        )
        value_label.pack(pady=(2, 0))
        if number is not None:
            self.count_up(value_label, number, fmt)
        ctk.CTkLabel(
            card, text=subtitle, font=(FONT, 11), text_color=self.color("secondary"),
        ).pack(pady=(0, 16))

    def create_deadlines_card(self, parent):
        """Ең жақын 4 белсенді тапсырманың мерзімі."""
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18)
        card.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
        top = ctk.CTkFrame(card, fg_color="transparent")
        top.pack(fill="x", padx=18, pady=(14, 6))
        ctk.CTkLabel(top, text="⏰ Жақын дедлайндар", font=(FONT, 15, "bold"),
                     text_color=self.color("text")).pack(side="left")
        ctk.CTkButton(top, text="Барлығы →", width=90, height=26, font=(FONT, 12),
                      fg_color="transparent", text_color=self.color("primary"),
                      hover_color=self.color("hover"),
                      command=lambda: self.switch_page("tasks")).pack(side="right")

        dated = [(days_until(task.get("deadline", "")), task) for task in get_active_tasks()]
        upcoming = sorted((pair for pair in dated if pair[0] is not None),
                          key=lambda pair: pair[0])[:4]
        if not upcoming:
            ctk.CTkLabel(card, text="🎉 Жақын дедлайн жоқ — демала аласың!",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(
                             padx=18, pady=(4, 16), anchor="w")
            return
        for _days, task in upcoming:
            row = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=10)
            row.pack(fill="x", padx=14, pady=3)
            text, color_key = deadline_status(task["deadline"])
            dot_color = self.color("primary" if color_key == "secondary" else color_key)
            ctk.CTkLabel(row, text="●", font=(FONT, 14), text_color=dot_color).pack(
                side="left", padx=(10, 6))
            ctk.CTkLabel(row, text=task.get("title", ""), font=(FONT, 12, "bold"),
                         text_color=self.color("text"), anchor="w").pack(
                             side="left", fill="x", expand=True, pady=7)
            self.make_chip(row, text, self.color(color_key), "#FFFFFF").pack(
                side="right", padx=8)
        ctk.CTkFrame(card, fg_color="transparent", height=8).pack()

    # ------------------- 🍅 ФОКУС ТАЙМЕР (Pomodoro) -------------------

    def create_focus_card(self, parent):
        """Беттер ауысқанда да тоқтамайтын Pomodoro таймері."""
        dark = ctk.get_appearance_mode() == "Dark"
        card = ctk.CTkFrame(parent, fg_color=self.color("card_peach"), corner_radius=18)
        card.grid(row=0, column=1, sticky="nsew", padx=6, pady=6)
        top = ctk.CTkFrame(card, fg_color="transparent")
        top.pack(fill="x", padx=18, pady=(14, 0))
        ctk.CTkLabel(top, text="🍅 Фокус таймер", font=(FONT, 15, "bold"),
                     text_color=self.color("text")).pack(side="left")
        presets = ctk.CTkSegmentedButton(
            top, values=list(FOCUS_PRESETS), font=(FONT, 11), height=26,
            fg_color=self.color("light_blue"),
            selected_color=self.color("primary") if dark else "#C9BAF5",
            selected_hover_color=self.color("primary_dark") if dark else "#BAA8EE",
            unselected_color=self.color("light_blue"),
            unselected_hover_color=self.color("hover"),
            text_color=self.color("text"), command=self.on_focus_preset)
        presets.set(f"{self.focus_minutes} мин")
        presets.pack(side="right")

        self.focus_label = ctk.CTkLabel(card, text=self._focus_text(), font=(FONT, 38, "bold"),
                                        text_color=self.color("primary"))
        self.focus_label.pack(pady=(4, 0))
        self.focus_bar = ctk.CTkProgressBar(card, height=8, fg_color=self.color("track"),
                                            progress_color=self.color("warning"))
        self.focus_bar.pack(fill="x", padx=24, pady=(2, 8))
        self.focus_bar.set(self._focus_progress())
        buttons = ctk.CTkFrame(card, fg_color="transparent")
        buttons.pack(pady=(0, 6))
        self.focus_button = ctk.CTkButton(
            buttons, text="⏸ Үзіліс" if self.focus_running else "▶ Бастау", width=120,
            height=34, corner_radius=10, font=(FONT, 13, "bold"),
            fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
            command=self.toggle_focus)
        self.focus_button.pack(side="left", padx=4)
        ctk.CTkButton(buttons, text="↺ Қайта", width=90, height=34, corner_radius=10,
                      font=(FONT, 13), fg_color="transparent", border_width=2,
                      border_color=self.color("track"), text_color=self.color("secondary"),
                      hover_color=self.color("hover"),
                      command=lambda: self.stop_focus(reset=True)).pack(side="left", padx=4)
        sessions = load_settings().get("focus_sessions", 0)
        ctk.CTkLabel(card, text=f"Аяқталған сессия: {sessions}  •  әрқайсысы +{XP_PER_FOCUS} XP",
                     font=(FONT, 11), text_color=self.color("secondary")).pack(pady=(0, 12))

    def _focus_text(self):
        minutes, seconds = divmod(max(self.focus_left, 0), 60)
        return f"{minutes:02d}:{seconds:02d}"

    def _focus_progress(self):
        total = self.focus_minutes * 60
        return 1 - self.focus_left / total if total else 0

    def _update_focus_widgets(self):
        try:
            if self.focus_label is not None and self.focus_label.winfo_exists():
                self.focus_label.configure(text=self._focus_text())
                self.focus_bar.set(self._focus_progress())
                self.focus_button.configure(
                    text="⏸ Үзіліс" if self.focus_running else "▶ Бастау")
        except tk.TclError:
            pass

    def on_focus_preset(self, value):
        if self.focus_running:
            self.show_toast("⏳ Алдымен таймерді тоқтатыңыз")
            return
        self.focus_minutes = FOCUS_PRESETS.get(value, 25)
        self.focus_left = self.focus_minutes * 60
        self._update_focus_widgets()

    def toggle_focus(self):
        if self.focus_running:
            self.stop_focus()
            self.show_toast("⏸ Фокус кідіртілді")
            return
        self.focus_running = True
        self._update_focus_widgets()
        self.show_toast(f"🍅 {self.focus_minutes} минут фокус басталды! Телефонды қой 📵")
        self._focus_job = self.after(1000, self._focus_tick)

    def stop_focus(self, reset=False):
        self.focus_running = False
        if self._focus_job is not None:
            try:
                self.after_cancel(self._focus_job)
            except (tk.TclError, ValueError):
                pass
            self._focus_job = None
        if reset:
            self.focus_left = self.focus_minutes * 60
        self._update_focus_widgets()

    def _focus_tick(self):
        self._focus_job = None
        if not self.focus_running:
            return
        self.focus_left -= 1
        if self.focus_left <= 0:
            self.focus_running = False
            self.focus_left = self.focus_minutes * 60
            self._update_focus_widgets()
            if current_user_id() is not None:
                record_focus_session(self.focus_minutes)
                unlocked = check_achievements()
                self.bell()
                self.show_toast(f"🎉 Фокус сессиясы аяқталды! +{XP_PER_FOCUS} XP" +
                                (f" • 🏆 {unlocked[0]}" if unlocked else ""))
            return
        self._update_focus_widgets()
        self._focus_job = self.after(1000, self._focus_tick)

    def on_start_work(self):
        """Бірінші басқанда label мәтіні өзгереді, екіншісінде тапсырмаларға өтеді."""
        if not self.start_work_clicked:
            self.start_work_clicked = True
            self.cta_label.configure(text="Керемет! Бүгінгі тапсырмаларды бастайық 🚀")
            self.cta_button.configure(text="📝 Тапсырмаларға өту")
            self.show_toast("🚀 Жұмыс басталды! Жақсы нәтиже тілейміз!")
        else:
            self.switch_page("tasks")

    # ------------------- ТАПСЫРМАЛАР БЕТІ (3-апта: тапсырмалар менеджері) -------------------

    def show_tasks_page(self):
        if self._task_subject_open is None:
            self.show_practical_subjects_page()
            return
        page = ctk.CTkFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        header = ctk.CTkFrame(page, fg_color="transparent")
        header.pack(fill="x", padx=25, pady=(20, 4))
        header.grid_columnconfigure(0, weight=1)

        title_box = ctk.CTkFrame(header, fg_color="transparent")
        title_box.grid(row=0, column=0, sticky="w")
        ctk.CTkButton(title_box,text="‹ Пәндер",width=100,height=28,fg_color=self.color("light_blue"),
                      text_color=self.color("primary"),command=lambda:self.open_subject_tasks(None)).pack(anchor="w")
        ctk.CTkLabel(title_box,text=self._task_subject_open,font=(FONT,12),wraplength=330,
                     text_color=self.color("secondary")).pack(anchor="w")
        ctk.CTkLabel(
            title_box, text="📝 Тапсырмалар",
            font=(FONT, 24, "bold"), text_color=self.color("text"), anchor="w",
        ).pack(anchor="w")
        ctk.CTkLabel(
            title_box, text=self.tasks_percent_text(),
            font=(FONT, 13), text_color=self.color("secondary"), anchor="w",
        ).pack(anchor="w")

        actions = ctk.CTkFrame(header, fg_color="transparent")
        actions.grid(row=1, column=0, columnspan=2, sticky="w", pady=(8,0))
        ctk.CTkButton(
            actions, text="🧪 5 сынақ тапсырмасы", font=(FONT, 13), width=170, height=42,
            corner_radius=12, fg_color="transparent", border_width=2,
            border_color=self.color("track"), text_color=self.color("secondary"),
            hover_color=self.color("hover"), command=self.on_add_sample_tasks,
        ).pack(side="left", padx=(0, 8))
        self.delete_selected_button = ctk.CTkButton(
            actions, text="🗑 Жою", font=(FONT, 13, "bold"), width=100, height=42,
            corner_radius=12, fg_color=self.color("danger"), hover_color="#DC2626",
            text_color_disabled="#FFFFFF", command=self.on_delete_selected_task,
        )
        self.delete_selected_button.pack(side="left", padx=(0, 8))
        ctk.CTkButton(
            actions,
            text="✖ Жабу" if self.task_form_visible else "+ Жаңа тапсырма",
            font=(FONT, 14, "bold"),
            width=170,
            height=42,
            corner_radius=12,
            fg_color=self.color("primary"),
            hover_color=self.color("primary_dark"),
            command=self.on_toggle_task_form,
        ).pack(side="left")

        self.create_task_counters(page)

        if self.task_form_visible:
            self.create_task_form(page)

        # --- фильтр + сұрыптау + іздеу ---
        filter_row = ctk.CTkFrame(page, fg_color="transparent")
        filter_row.pack(fill="x", padx=25, pady=(8, 6))

        self.filter_buttons = {}
        for index, name in enumerate(FILTERS):
            button = ctk.CTkButton(
                filter_row,
                text=name,
                font=(FONT, 13),
                width=96,
                height=34,
                corner_radius=10,
                fg_color="transparent",
                text_color=self.color("secondary"),
                hover_color=self.color("hover"),
                command=lambda value=name: self.on_filter_change(value),
            )
            button.grid(row=0, column=index, padx=(0, 4))
            self.filter_buttons[name] = button
        self.update_filter_buttons()

        filter_row.grid_columnconfigure(3, weight=1)
        sort_menu = ctk.CTkOptionMenu(
            filter_row, values=TASK_SORTS, width=160, height=34, font=(FONT, 12),
            dynamic_resizing=False, fg_color=self.color("light_blue"),
            button_color=self.color("primary"), button_hover_color=self.color("primary_dark"),
            text_color=self.color("text"), command=self.on_sort_change,
        )
        sort_menu.set(self.task_sort)
        sort_menu.grid(row=0, column=4, sticky="e", padx=(0, 8))
        self.search_entry = ctk.CTkEntry(
            filter_row,
            placeholder_text="🔍 Тапсырманы іздеу...",
            width=200,
            height=34,
            font=(FONT, 13),
            fg_color=self.color("card"),
            text_color=self.color("text"),
            border_color=self.color("track"),
        )
        self.search_entry.grid(row=0, column=5, sticky="e")
        if self.task_search:
            self.search_entry.insert(0, self.task_search)
        self.search_entry.bind("<KeyRelease>", self.on_search_change)

        ctk.CTkLabel(page, text="💡 Карточканы басып таңдаңыз → «🗑 Жою». "
                               "Белгі қойсаңыз — тапсырма орындалды деп саналады.",
                     font=(FONT, 11), text_color=self.color("secondary")).pack(
                         anchor="w", padx=27)

        self.task_list_frame = ctk.CTkScrollableFrame(page, fg_color="transparent")
        self.task_list_frame.pack(fill="both", expand=True, padx=25, pady=(0, 18))

        self.render_task_list()

    def create_task_counters(self, page):
        """«Барлығы», «Орындалды», «Қалды» есептегіштері — басқанда сүзгі ауысады."""
        tasks = self.subject_tasks()
        total = len(tasks)
        done = sum(1 for task in tasks if task.get("completed"))
        left = total - done

        row = ctk.CTkFrame(page, fg_color="transparent")
        row.pack(fill="x", padx=19, pady=(10, 0))
        row.grid_columnconfigure((0, 1, 2), weight=1, uniform="counter")
        counters = (
            ("📋", "Барлығы", total, "card_blue", "primary", "Барлығы"),
            ("✅", "Орындалды", done, "card_mint", "success", "Аяқталған"),
            ("⏳", "Қалды", left, "card_peach", "warning", "Белсенді"),
        )
        for column, (icon, title, value, bg_key, color_key, filter_name) in enumerate(counters):
            active = self.task_filter == filter_name
            card = ctk.CTkFrame(row, fg_color=self.color(bg_key), corner_radius=16,
                                border_width=2,
                                border_color=self.color(color_key) if active
                                else self.color(bg_key))
            card.grid(row=0, column=column, sticky="nsew", padx=6, pady=4)
            card.grid_columnconfigure(1, weight=1)
            ctk.CTkLabel(card, text=icon, font=(FONT, 26)).grid(
                row=0, column=0, rowspan=2, padx=(16, 10), pady=12)
            ctk.CTkLabel(card, text=title, font=(FONT, 12), anchor="w",
                         text_color=self.color("secondary")).grid(
                             row=0, column=1, sticky="sw", pady=(12, 0))
            number = ctk.CTkLabel(card, text=str(value), font=(FONT, 24, "bold"), anchor="w",
                                  text_color=self.color(color_key))
            number.grid(row=1, column=1, sticky="nw", pady=(0, 10))
            self.count_up(number, value, steps=14)
            self.bind_click(card, lambda name=filter_name: self.on_filter_change(name))

        progress_row = ctk.CTkFrame(page, fg_color="transparent")
        progress_row.pack(fill="x", padx=25, pady=(6, 2))
        percent = round(done / total * 100) if total else 0
        ctk.CTkLabel(progress_row, text=f"🎯 Жалпы прогресс: {percent}%", font=(FONT, 12, "bold"),
                     text_color=self.color("text")).pack(side="left")
        bar = ctk.CTkProgressBar(progress_row, height=10, fg_color=self.color("track"),
                                 progress_color=self.color("success"))
        bar.pack(side="left", fill="x", expand=True, padx=(12, 0))
        self.fill_bar(bar, done / total if total else 0)

    def tasks_percent_text(self):
        """Аяқталған тапсырмалар пайызы."""
        tasks = self.subject_tasks()
        total = len(tasks)
        done = sum(bool(t.get("completed")) for t in tasks)
        percent = round(done / total * 100) if total else 0
        return f"Аяқталды: {done}/{total} ({percent}%)"

    def update_filter_buttons(self):
        for name, button in self.filter_buttons.items():
            if name == self.task_filter:
                button.configure(fg_color=self.color("primary"), text_color="#FFFFFF")
            else:
                button.configure(fg_color="transparent", text_color=self.color("secondary"))

    def on_filter_change(self, value):
        self.task_filter = value
        self.refresh_dashboard()

    def on_sort_change(self, value):
        self.task_sort = value
        self.render_task_list()

    def on_search_change(self, _event):
        self.task_search = self.search_entry.get().strip().lower()
        self.render_task_list()

    def on_toggle_task_form(self):
        self.task_form_visible = not self.task_form_visible
        if not self.task_form_visible:
            self.editing_task_id = None
        self.refresh_dashboard()

    def known_subjects(self):
        """CTkComboBox үшін пәндер: бағалар, кесте және бұрынғы тапсырмалар."""
        subjects = set(load_student().get("scores", {}))
        for lessons in load_lessons().get("days", {}).values():
            subjects.update(lesson.get("subject", "") for lesson in lessons)
        subjects.update(task.get("subject", "") for task in load_tasks())
        subjects.update(("Python", "Мәліметтер базасы", "Робототехника", "Жалпы"))
        return sorted(subject for subject in subjects if subject and subject != "—")

    def create_task_form(self, page):
        editing = next((task for task in load_tasks()
                        if task.get("id") == self.editing_task_id), None)
        form = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=16,
                            border_width=2, border_color=self.color("light_blue"))
        form.pack(fill="x", padx=25, pady=(8, 2))

        form.grid_columnconfigure(0, weight=3)  # атау өрісі ұзынырақ
        for column in range(1, 5):
            form.grid_columnconfigure(column, weight=1)

        ctk.CTkLabel(
            form, text="✏ Тапсырманы өңдеу" if editing else "➕ Жаңа тапсырма",
            font=(FONT, 15, "bold"), text_color=self.color("text"),
        ).grid(row=0, column=0, columnspan=5, sticky="w", padx=18, pady=(14, 4))

        labels = ["Атауы *", "Пән", "Мерзім (ДД.АА.ЖЖЖЖ)", "Басымдық", "Статус"]
        for column, text in enumerate(labels):
            ctk.CTkLabel(
                form, text=text, font=(FONT, 11), text_color=self.color("secondary"),
            ).grid(row=1, column=column, sticky="w", padx=(18 if column == 0 else 0, 8),
                   pady=(0, 2))

        self.form_title = ctk.CTkEntry(
            form, height=34, font=(FONT, 13), placeholder_text="Мысалы: Python зертханалық жұмыс",
            fg_color=self.color("bg"), border_color=self.color("track"),
            text_color=self.color("text"),
        )
        self.form_title.grid(row=2, column=0, sticky="ew", padx=(18, 8))
        self.form_title.bind("<KeyRelease>", lambda _event: self.form_title.configure(
            border_color=self.color("track")))

        self.form_subject = ctk.CTkComboBox(
            form, values=self.known_subjects(), height=34, font=(FONT, 13),
            dropdown_font=(FONT, 12), fg_color=self.color("bg"),
            border_color=self.color("track"), button_color=self.color("primary"),
            button_hover_color=self.color("primary_dark"), text_color=self.color("text"),
            dropdown_fg_color=self.color("card"), dropdown_text_color=self.color("text"),
            dropdown_hover_color=self.color("hover"),
        )
        self.form_subject.set(self._task_subject_open if self._task_subject_open not in (None,"Барлығы") else "")
        self.form_subject.grid(row=2, column=1, sticky="ew", padx=(0, 8))

        self.form_deadline = ctk.CTkEntry(
            form, height=34, font=(FONT, 13),
            placeholder_text=date.fromordinal(date.today().toordinal() + 7).strftime("%d.%m.%Y"),
            fg_color=self.color("bg"), border_color=self.color("track"),
            text_color=self.color("text"),
        )
        self.form_deadline.grid(row=2, column=2, sticky="ew", padx=(0, 8))

        # 10-апта: басымдықты таңдайтын CTkComboBox (тек тізімдегі үш мән)
        self.form_priority = ctk.CTkComboBox(
            form, values=list(tb.PRIORITIES), width=130, height=34, state="readonly",
            font=(FONT, 13), fg_color=self.color("bg"), border_color=self.color("track"),
            button_color=self.color("primary"), button_hover_color=self.color("primary_dark"),
            text_color=self.color("text"), dropdown_fg_color=self.color("card"),
            dropdown_text_color=self.color("text"), dropdown_hover_color=self.color("hover"),
        )
        self.form_priority.set(tb.DEFAULT_PRIORITY)
        self.form_priority.grid(row=2, column=3, sticky="ew", padx=(0, 8))

        self.form_status = ctk.CTkOptionMenu(
            form, values=["Орындалуда", "Аяқталды"], width=120, height=34,
            font=(FONT, 13), dynamic_resizing=False,
            fg_color=self.color("light_blue"), button_color=self.color("primary"),
            button_hover_color=self.color("primary_dark"), text_color=self.color("text"),
        )
        self.form_status.set("Орындалуда")
        self.form_status.grid(row=2, column=4, sticky="ew", padx=(0, 18))

        # --- ескертпе + жылдам мерзім ---
        self.form_note = ctk.CTkEntry(
            form, height=32, font=(FONT, 12), placeholder_text="📝 Ескертпе (міндетті емес)",
            fg_color=self.color("bg"), border_color=self.color("track"),
            text_color=self.color("text"),
        )
        self.form_note.grid(row=3, column=0, columnspan=2, sticky="ew", padx=(18, 8),
                            pady=(10, 0))
        quick = ctk.CTkFrame(form, fg_color="transparent")
        quick.grid(row=3, column=2, columnspan=3, sticky="w", pady=(10, 0))
        ctk.CTkLabel(quick, text="⚡", font=(FONT, 13),
                     text_color=self.color("warning")).pack(side="left", padx=(0, 4))
        for text, days in (("Бүгін", 0), ("Ертең", 1), ("+3 күн", 3), ("+7 күн", 7)):
            ctk.CTkButton(quick, text=text, width=64, height=28, corner_radius=8,
                          font=(FONT, 11), fg_color=self.color("light_blue"),
                          text_color=self.color("primary"), hover_color=self.color("hover"),
                          command=lambda value=days: self.set_quick_deadline(value)).pack(
                              side="left", padx=2)

        self.form_deadline_hint = ctk.CTkLabel(form, text="Формат: ДД.АА.ЖЖЖЖ", font=(FONT, 11),
                                               text_color=self.color("secondary"))
        self.form_deadline_hint.grid(row=4, column=0, columnspan=5, sticky="w", padx=18, pady=(6, 0))
        if editing:
            self.form_title.insert(0, editing.get("title", ""))
            self.form_subject.set(editing.get("subject", ""))
            if editing.get("deadline") not in (None, "", "—"):
                self.form_deadline.insert(0, format_short_date(editing["deadline"]))
            self.form_priority.set(tb.normalize_priority(editing.get("priority")))
            self.form_status.set("Аяқталды" if editing.get("completed") else "Орындалуда")
            if editing.get("note"):
                self.form_note.insert(0, editing["note"])

        self.check_form_deadline = self.bind_date_validation(self.form_deadline,
                                                             self.form_deadline_hint)
        bottom = ctk.CTkFrame(form, fg_color="transparent")
        bottom.grid(row=5, column=0, columnspan=5, sticky="ew", padx=18, pady=(10, 14))
        self.form_error = ctk.CTkLabel(bottom, text="", font=(FONT, 12, "bold"),
                                       text_color=self.color("danger"))
        self.form_error.pack(side="left")

        ctk.CTkButton(
            bottom, text="Болдырмау", font=(FONT, 13), width=110, height=36,
            corner_radius=10, fg_color="transparent", border_width=2,
            border_color=self.color("track"), text_color=self.color("secondary"),
            hover_color=self.color("hover"),
            command=self.on_toggle_task_form,
        ).pack(side="right", padx=(10, 0))
        ctk.CTkButton(
            bottom, text="💾 Сақтау" if editing else "➕ Тапсырма қосу",
            font=(FONT, 13, "bold"), width=160, height=36,
            corner_radius=10, fg_color=self.color("primary"),
            hover_color=self.color("primary_dark"),
            command=self.on_save_task,
        ).pack(side="right")
        self.form_title.focus_set()

    def set_quick_deadline(self, days):
        moment = date.fromordinal(date.today().toordinal() + days)
        self.form_deadline.delete(0, "end")
        self.form_deadline.insert(0, moment.strftime("%d.%m.%Y"))
        self.check_form_deadline()

    def on_save_task(self):
        """Форма мәндерін тексеріп, дерекқорға сақтайды (қосу немесе өңдеу)."""
        title = self.form_title.get().strip()
        subject = self.form_subject.get().strip() or "Жалпы"
        deadline = self.form_deadline.get().strip()
        priority = self.form_priority.get()
        completed = self.form_status.get() == "Аяқталды"
        note = self.form_note.get().strip()

        if not title:
            # бос тапсырмаға тыйым: өріс қызылмен белгіленіп, ескерту шығады
            self.form_title.configure(border_color=self.color("danger"))
            self.form_error.configure(text="⚠ Бос тапсырманы қосуға болмайды!")
            self.form_title.focus_set()
            messagebox.showwarning("Smart Student", "Тапсырма атауын енгізіңіз — "
                                                    "бос тапсырма қосуға болмайды.")
            return
        try:  # 10-апта: мерзім тек ДД.АА.ЖЖЖЖ форматында қабылданады
            parsed_date = tb.parse_ddmmyyyy(deadline) if deadline else None
        except ValueError as problem:
            self.form_deadline.configure(border_color=self.color("danger"))
            self.form_error.configure(text="⚠ Мерзімді түзетіңіз")   # толық себебі өріс астында
            messagebox.showwarning("Smart Student", str(problem))
            return
        if priority not in tb.PRIORITIES:
            self.form_error.configure(text="⚠ Басымдықты тізімнен таңдаңыз")
            return
        deadline_value = parsed_date.isoformat() if parsed_date else "—"

        if self.editing_task_id is not None:
            previous = next((task for task in load_tasks()
                             if task.get("id") == self.editing_task_id), {})
            update_task(self.editing_task_id, title=title, subject=subject,
                        deadline=deadline_value, priority=priority, completed=completed,
                        note=note)
            if completed and not previous.get("completed"):
                add_xp(XP_PER_TASK)
                record_daily_completion()
                check_achievements()
            self.show_toast("💾 Тапсырма жаңартылды")
        else:
            add_task(title, subject, deadline_value, priority, completed=completed, note=note)
            self.show_toast("✅ Тапсырма сәтті қосылды")
        self.task_form_visible = False
        self.editing_task_id = None
        self.refresh_dashboard()

    def on_edit_task(self, task_id):
        if ac.task_is_graded(task_id):
            self.show_toast("Бағаланған практика мұғалім журналында сақталады")
            return
        task = next((t for t in load_tasks() if t.get("id") == task_id), {})
        if task.get("assigned_by") is not None:
            self.show_toast("👨‍🏫 Бұл тапсырманы оқытушы тағайындаған — оны тек оқытушы өзгертеді")
            return
        self.editing_task_id = task_id
        self.task_form_visible = True
        self.refresh_dashboard()

    def on_add_sample_tasks(self):
        count = add_sample_tasks()
        self.task_filter = "Барлығы"
        self.task_search = ""
        self.show_toast(f"🧪 {count} сынақ тапсырмасы қосылды — бағдарламаны тексеріңіз!")
        self.refresh_dashboard()

    def filtered_tasks(self):
        tasks = load_tasks()
        if self._task_subject_open not in (None, "Барлығы"):
            tasks = [t for t in tasks if t.get("subject") == self._task_subject_open]
        if self.task_filter == "Белсенді":
            tasks = [t for t in tasks if not t.get("completed")]
        elif self.task_filter == "Аяқталған":
            tasks = [t for t in tasks if t.get("completed")]
        if self.task_search:
            tasks = [
                t for t in tasks
                if self.task_search in t.get("title", "").lower()
                or self.task_search in t.get("subject", "").lower()
                or self.task_search in t.get("note", "").lower()
            ]
        if self.task_sort == "📅 Мерзім":
            tasks.sort(key=lambda t: (days_until(t.get("deadline", "")) is None,
                                      days_until(t.get("deadline", "")) or 0))
        elif self.task_sort == "🔥 Басымдық":
            tasks = tb.sort_by_priority(tasks)
        elif self.task_sort == "🔤 Атауы":
            tasks.sort(key=lambda t: t.get("title", "").lower())
        return tasks

    def render_task_list(self):
        """Фильтр, іздеу және сұрыптау бойынша тапсырмалар карточкаларын салады."""
        for widget in self.task_list_frame.winfo_children():
            widget.destroy()
        self.task_cards = {}

        tasks = self.filtered_tasks()
        if self.selected_task_id not in {task.get("id") for task in load_tasks()}:
            self.selected_task_id = None
        if not tasks:
            self.create_empty_state()
        # 10-апта: кешіктірілген тапсырмалар жеке, қызыл бөлімде — тізімнің ең басында
        sections = tb.split_sections(tasks)
        if self.task_sort != "🔥 Басымдық":   # басқа сұрыптауда бөлім ішіндегі ретті сақтаймыз
            order = {id(task): index for index, task in enumerate(tasks)}
            for key in sections:
                sections[key].sort(key=lambda t: order[id(t)])
        groups = (("⛔", "Кешіктірілген тапсырмалар", "overdue", "danger"),
                  ("📋", "Белсенді тапсырмалар", "active", "primary"),
                  ("✅", "Орындалған", "done", "success"))
        for icon, title, key, tone in groups:
            if not sections[key]:
                continue
            if sections["overdue"] or key != "active":
                self.task_section_title(icon, title, len(sections[key]), tone)
            for task in sections[key]:
                self.create_task_card(task)
        self.update_task_selection()

    def task_section_title(self, icon, title, count, tone):
        bar = ctk.CTkFrame(self.task_list_frame, fg_color=self.color("card_peach") if tone == "danger"
                           else "transparent", corner_radius=12)
        bar.pack(fill="x", pady=(10, 2))
        ctk.CTkLabel(bar, text=f"{icon}  {title}", font=(FONT, 15, "bold"),
                     text_color=self.color("danger" if tone == "danger" else "text")).pack(
                         side="left", padx=12, pady=6)
        chip = self.make_chip(bar, str(count), self.color(tone), "#FFFFFF")
        chip.pack(side="left")
        if tone == "danger":
            ctk.CTkLabel(bar, text="Мерзімі өтіп кетті — алдымен осыларды аяқтаңыз", font=(FONT, 11),
                         text_color=self.color("danger")).pack(side="left", padx=12)
            self.start_pulse(chip, self.color("danger"), self.color("warning"))

    def create_empty_state(self):
        """Тапсырма жоқ кездегі әдемі хабарлама."""
        box = ctk.CTkFrame(self.task_list_frame, fg_color=self.color("card"), corner_radius=18)
        box.pack(fill="x", pady=20)
        if self.task_search or self.task_filter != "Барлығы":
            ctk.CTkLabel(box, text="🔍", font=(FONT, 34)).pack(pady=(24, 2))
            ctk.CTkLabel(
                box, text="Ештеңе табылмады",
                font=(FONT, 16, "bold"), text_color=self.color("text"),
            ).pack()
            ctk.CTkLabel(
                box, text="Іздеу немесе фильтр шарттарын өзгертіп көріңіз.",
                font=(FONT, 12), text_color=self.color("secondary"),
            ).pack(pady=(2, 24))
        else:
            ctk.CTkLabel(box, text="🗒", font=(FONT, 34)).pack(pady=(24, 2))
            ctk.CTkLabel(
                box, text="Тапсырма тізімі бос",
                font=(FONT, 16, "bold"), text_color=self.color("text"),
            ).pack()
            ctk.CTkLabel(
                box, text="«+ Жаңа тапсырма» арқылы қосыңыз немесе сынақ тапсырмаларын жүктеңіз.",
                font=(FONT, 12), text_color=self.color("secondary"),
            ).pack(pady=(2, 10))
            ctk.CTkButton(box, text="🧪 5 сынақ тапсырмасын қосу", width=230, height=36,
                          corner_radius=10, fg_color=self.color("primary"),
                          hover_color=self.color("primary_dark"),
                          command=self.on_add_sample_tasks).pack(pady=(0, 24))

    def make_chip(self, parent, text, fg_color, text_color):
        """Шағын badge (пән, приоритет, deadline үшін)."""
        return ctk.CTkLabel(
            parent, text=text, font=(FONT, 11, "bold"),
            fg_color=fg_color, text_color=text_color,
            corner_radius=11, padx=10, pady=3,
        )

    def create_task_card(self, task):
        completed = task.get("completed", False)
        task_id = task["id"]
        overdue = tb.task_state(task) == "overdue"
        card = ctk.CTkFrame(self.task_list_frame, fg_color=self.color("card"), corner_radius=15,
                            border_width=2,
                            border_color=self.color("danger") if overdue else self.color("card"))
        card.pack(fill="x", pady=5)
        card.grid_columnconfigure(2, weight=1)
        card._base_border = self.color("danger") if overdue else self.color("card")
        self.task_cards[task_id] = card

        priority = tb.normalize_priority(task.get("priority"))
        priority_color = tb.PRIORITY_STYLE[priority][1]
        # сол жақтағы түрлі түсті жолақ — приоритет белгісі
        ctk.CTkFrame(card, width=6, height=10, corner_radius=3,
                     fg_color=self.color("track" if completed else priority_color)).grid(
            row=0, column=0, sticky="ns", padx=(8, 0), pady=12)

        done_var = ctk.BooleanVar(value=completed)
        ctk.CTkCheckBox(
            card, text="", variable=done_var, width=28, checkbox_width=26, checkbox_height=26,
            corner_radius=8, border_width=2, fg_color=self.color("success"),
            hover_color="#16A34A", border_color=self.color("secondary"),
            command=lambda: self.on_toggle_done(task_id, done_var.get()),
        ).grid(row=0, column=1, padx=(12, 6))

        body = ctk.CTkFrame(card, fg_color="transparent")
        body.grid(row=0, column=2, sticky="ew", pady=10)

        # 1-жол: пән, приоритет және deadline badge-тері
        badges = ctk.CTkFrame(body, fg_color="transparent")
        badges.pack(fill="x")
        self.make_chip(badges, "📘 Практика" if task.get("academic_practical") else f"📘 {task.get('subject', '—')}",
                       self.color("light_blue"), self.color("primary")).pack(side="left")
        self.priority_chip(badges, priority).pack(side="left", padx=6)
        self.deadline_chip(badges, task).pack(side="left")   # «1 күн қалды» белгісі соғып тұрады
        teacher = self.teacher_chip(badges, task)
        if teacher is not None:
            teacher.pack(side="left", padx=6)

        # 2-жол: тапсырма атауы
        title_text = ("✓ " if completed else "") + task.get("title", "")
        title_label = ctk.CTkLabel(
            body, text=title_text, font=(FONT, 15, "bold"),wraplength=430,justify="left",
            text_color=self.color("secondary" if completed else "text"), anchor="w",
        )
        title_label.pack(fill="x",pady=(5,0))
        self.auto_wrap(title_label,body,pad=10)
        self.task_detail_button(body,task)
        meta = []
        if task.get("note"):
            meta.append(task["note"])
        if task.get("created_at"):
            meta.append(f"🕒 Қосылды: {format_short_date(task['created_at'])}")
        status_text = "● Аяқталды" if completed else "● Орындалуда"
        ctk.CTkLabel(
            body, text="   ".join([status_text] + meta), font=(FONT, 11),
            text_color=self.color("success" if completed else "warning"), anchor="w",
        ).pack(fill="x")

        buttons = ctk.CTkFrame(card, fg_color="transparent")
        buttons.grid(row=0, column=3, padx=(6, 14))
        if task.get("assigned_by") is not None:   # оқытушы тағайындаған: студент тек орындайды
            ctk.CTkLabel(buttons, text="🔒 Оқытушыдан", font=(FONT, 11),
                         text_color=self.color("secondary")).pack(side="left")
            self.bind_click(card, lambda: self.on_select_task(task_id))
            return
        ctk.CTkButton(
            buttons, text="✏", width=36, height=32, corner_radius=8, font=(FONT, 14),
            fg_color=self.color("light_blue"), text_color=self.color("primary"),
            hover_color=self.color("hover"),
            command=lambda: self.on_edit_task(task_id),
        ).pack(side="left", padx=(0, 6))
        ctk.CTkButton(
            buttons, text="🗑 Өшіру", width=90, height=32, corner_radius=8,
            font=(FONT, 12), fg_color=self.color("danger"), hover_color="#DC2626",
            command=lambda: self.on_delete_task(task_id),
        ).pack(side="left")

        self.bind_click(card, lambda: self.on_select_task(task_id))

    def on_select_task(self, task_id):
        self.selected_task_id = None if self.selected_task_id == task_id else task_id
        self.update_task_selection()

    def update_task_selection(self):
        """Таңдалған карточканың жиегін бояп, «Жою» батырмасын қосады/өшіреді."""
        for task_id, card in self.task_cards.items():
            card.configure(border_color=self.color("primary") if task_id == self.selected_task_id
                           else getattr(card, "_base_border", self.color("card")))
        button = getattr(self, "delete_selected_button", None)
        if button is not None and button.winfo_exists():
            if self.selected_task_id is None:
                button.configure(state="disabled", fg_color=self.color("track"))
            else:
                button.configure(state="normal", fg_color=self.color("danger"))

    def on_delete_selected_task(self):
        if self.selected_task_id is None:
            messagebox.showinfo("Smart Student", "Алдымен тізімнен тапсырманы таңдаңыз.")
            return
        self.on_delete_task(self.selected_task_id)

    def on_toggle_done(self, task_id, done):
        if done:
            self.on_complete_task(task_id)
        else:
            self.on_restore_task(task_id)

    def on_complete_task(self, task_id):
        """Тапсырманы аяқтап, XP, күндік мақсат және жетістіктерді жаңартады."""
        old_level = get_level_info()["level"]
        complete_task(task_id)
        add_xp(XP_PER_TASK)
        record_daily_completion()
        new_level = get_level_info()["level"]
        unlocked = check_achievements()

        if new_level > old_level:
            self.show_toast(f"🎉 Жаңа деңгей: Level {new_level}! (+{XP_PER_TASK} XP)")
        elif unlocked:
            self.show_toast(f"🏆 Жаңа жетістік ашылды: {unlocked[0]}")
        else:
            self.show_toast(f"✅ Тапсырма аяқталды! +{XP_PER_TASK} XP")

        self.refresh_dashboard()

    def on_restore_task(self, task_id):
        if ac.task_is_graded(task_id):
            self.show_toast("Бағаланған практиканың күйі мұғалім бағасымен сақталады")
            self.refresh_dashboard()
            return
        complete_task(task_id, completed=False)
        self.show_toast("↩ Тапсырма қайтарылды")
        self.refresh_dashboard()

    def on_delete_task(self, task_id):
        if ac.task_is_graded(task_id):
            self.show_toast("Бағаланған практиканы жоюға болмайды")
            return
        task = next((t for t in load_tasks() if t.get("id") == task_id), {})
        if task.get("assigned_by") is not None:
            self.show_toast("👨‍🏫 Оқытушы тағайындаған тапсырманы тек оқытушы жоя алады")
            return
        if messagebox.askyesno("Тапсырманы өшіру", "Бұл тапсырманы шынымен өшіргіңіз келеді ме?"):
            delete_task(task_id)
            if self.selected_task_id == task_id:
                self.selected_task_id = None
            if self.editing_task_id == task_id:
                self.editing_task_id = None
                self.task_form_visible = False
            self.show_toast("🗑 Тапсырма өшірілді")
            self.refresh_dashboard()

    # ------------------- АҚЫЛДЫ КЕСТЕ БЕТІ -------------------

    def show_schedule_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        schedule_data = load_lessons()
        days = schedule_data.get("days", {})
        today_name = KZ_WEEKDAYS[date.today().weekday()]
        self._schedule_today = date.today()
        self._schedule_state = self._current_schedule_state()
        self._schedule_checked_minute = datetime.now().strftime("%Y-%m-%d %H:%M")

        if self.schedule_day not in days:
            self.schedule_day = today_name  # ашылғанда әрқашан бүгінгі күн

        ctk.CTkLabel(
            page, text="🧠 Ақылды кесте",
            font=(FONT, 24, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=25, pady=(20, 2))
        ctk.CTkLabel(
            page, text=schedule_data.get("group", ""),
            font=(FONT, 13), text_color=self.color("secondary"),
        ).pack(anchor="w", padx=25)

        # --- нақты уақыт: күн, сағат және жүріп тұрған сабақ ---
        running_today, _ = get_schedule_overview(days.get(today_name, []))
        status_card = ctk.CTkFrame(
            page, fg_color=self.color("success") if running_today else self.color("primary"),
            corner_radius=18)
        status_card.pack(fill="x", padx=25, pady=(14, 8))
        status_card.grid_columnconfigure(0, weight=1)

        self.schedule_status_label = ctk.CTkLabel(
            status_card,
            text=self._schedule_status_text(),
            font=(FONT, 14, "bold"),
            text_color="#FFFFFF",
            wraplength=520,
            justify="left",
        )
        self.schedule_status_label.grid(row=0, column=0, sticky="w", padx=22, pady=16)

        self.schedule_clock_label = ctk.CTkLabel(
            status_card, text=self._schedule_clock_text(), font=(FONT, 13, "bold"),
            text_color="#FFFFFF")
        self.schedule_clock_label.grid(row=1, column=0, sticky="w", padx=22, pady=(0, 14))
        self.schedule_live_label = ctk.CTkLabel(
            status_card, text="● LIVE", font=(FONT, 12, "bold"), text_color="#FFFFFF")
        self.schedule_live_label.grid(row=1, column=1, padx=22, pady=(0, 14))

        today_lessons_count = len(days.get(today_name, []))
        today_count_text = f"{today_lessons_count} сабақ" if today_lessons_count else "демалыс 😴"
        ctk.CTkLabel(
            status_card, text=f"📍 {today_name}\n{today_count_text}",
            font=(FONT, 12, "bold"), text_color="#FFFFFF", justify="center",
        ).grid(row=0, column=1, padx=22, pady=16)

        # --- апта күндерінің беттері (tabs) ---
        tabs = ctk.CTkFrame(page, fg_color="transparent")
        tabs.pack(fill="x", padx=25, pady=(8, 4))
        for index in range(len(KZ_WEEKDAYS)):
            tabs.grid_columnconfigure(index, weight=1, uniform="days")

        self.schedule_tab_buttons = {}
        for index, day_name in enumerate(KZ_WEEKDAYS):
            if day_name == today_name and day_name == self.schedule_day:
                tab_fg, tab_tc, tab_hover = self.color("success"), "#FFFFFF", self.color("success")
            elif day_name == self.schedule_day:
                tab_fg, tab_tc, tab_hover = self.color("primary"), "#FFFFFF", self.color("primary_dark")
            elif day_name == today_name:
                tab_fg, tab_tc, tab_hover = self.color("card_mint"), self.color("success"), self.color("hover")
            else:
                tab_fg, tab_tc, tab_hover = "transparent", self.color("secondary"), self.color("hover")
            button = ctk.CTkButton(
                tabs, text=day_name, font=(FONT, 12), height=32, corner_radius=10,
                fg_color=tab_fg, text_color=tab_tc, hover_color=tab_hover,
                command=lambda value=day_name: self.on_schedule_day_change(value),
            )
            button.grid(row=0, column=index, sticky="ew", padx=2)
            self.schedule_tab_buttons[day_name] = button

        lesson_form = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=14)
        lesson_form.pack(fill="x", padx=25, pady=(8, 4))
        ctk.CTkLabel(lesson_form, text="Сабақ қосу", font=(FONT, 14, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=14, pady=(10, 4))
        lesson_fields = ctk.CTkFrame(lesson_form, fg_color="transparent")
        lesson_fields.pack(fill="x", padx=14)
        self.lesson_subject = ctk.CTkEntry(lesson_fields, placeholder_text="Пән атауы", width=210)
        self.lesson_subject.pack(side="left", padx=(0, 5))
        self.lesson_start = ctk.CTkEntry(lesson_fields, placeholder_text="Басы 09:00", width=100)
        self.lesson_start.pack(side="left", padx=5)
        self.lesson_end = ctk.CTkEntry(lesson_fields, placeholder_text="Соңы 10:00", width=100)
        self.lesson_end.pack(side="left", padx=5)
        self.lesson_room = ctk.CTkEntry(lesson_fields, placeholder_text="Аудитория", width=110)
        self.lesson_room.pack(side="left", padx=5)
        ctk.CTkButton(lesson_form, text="+ Таңдалған күнге қосу", width=180,
                      command=self.on_add_lesson).pack(anchor="w", padx=14, pady=10)

        # --- таңдалған күннің сабақтары ---
        selected_items = sorted(
            enumerate(days.get(self.schedule_day, [])),
            key=lambda pair: str(pair[1].get("time", "")),
        )
        selected_lessons = [lesson for _, lesson in selected_items]
        is_today = self.schedule_day == today_name
        if is_today:
            running, upcoming = get_schedule_overview(selected_lessons)
        else:
            running, upcoming = None, None

        day_header = ctk.CTkFrame(page, fg_color="transparent")
        day_header.pack(fill="x", padx=25, pady=(12, 4))
        ctk.CTkLabel(
            day_header, text=self.schedule_day,
            font=(FONT, 18, "bold"), text_color=self.color("text"),
        ).pack(side="left")
        if is_today:
            self.make_chip(day_header, "● БҮГІН", self.color("success"), "#FFFFFF").pack(side="left", padx=8)
        self.make_chip(day_header, f"{len(selected_lessons)} сабақ",
                       self.color("light_blue"), self.color("primary")).pack(side="left")

        if not selected_lessons:
            empty_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=16)
            empty_card.pack(fill="x", padx=25, pady=8)
            ctk.CTkLabel(empty_card, text="😴", font=(FONT, 30)).pack(pady=(20, 2))
            ctk.CTkLabel(
                empty_card, text="Бұл күні сабақ жоқ — демалыс!",
                font=(FONT, 14, "bold"), text_color=self.color("secondary"),
            ).pack(pady=(0, 20))
        else:
            for index, lesson in selected_items:
                self.create_schedule_lesson_card(page, lesson, index, is_today, running, upcoming)

        # сағат әр секундта, сабақ күйі уақыт шекарасында жаңарады
        self._schedule_after_id = self.after(1000, self._schedule_tick)

    def create_schedule_lesson_card(self, parent, lesson, lesson_index, is_today, running, upcoming):
        """Сабақ карточкасы: қазір/келесі/өтті статус ақылды түспен ерекшеленеді."""
        start = lesson.get("time", "")
        end = lesson.get("end", "")

        status = "future"
        if is_today:
            current = now_minutes()
            start_m = hhmm_to_minutes(start)
            end_m = hhmm_to_minutes(end)
            if end_m is None:
                end_m = start_m + 50 if start_m is not None else None
            if start_m is not None and end_m is not None:
                if start_m <= current < end_m:
                    status = "now"
                elif current >= end_m:
                    status = "past"
        if status == "future" and upcoming is lesson:
            status = "next"

        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=14)
        if status == "now":
            card.configure(border_width=2, border_color=self.color("success"))
        elif status == "next":
            card.configure(border_width=2, border_color=self.color("warning"))
        card.pack(fill="x", padx=25, pady=4)
        card.grid_columnconfigure(1, weight=1)

        faded = status == "past"
        time_fg = self.color("success") if status == "now" else self.color("light_blue")
        time_tc = "#FFFFFF" if status == "now" else self.color("primary")
        self.make_chip(card, f"{start}–{end}", time_fg, time_tc).grid(
            row=0, column=0, rowspan=2, sticky="w", padx=14, pady=12)

        ctk.CTkLabel(
            card, text=lesson.get("subject", ""),
            font=(FONT, 14, "bold"),
            text_color=self.color("secondary" if faded else "text"),
            anchor="w",
        ).grid(row=0, column=1, sticky="ew", padx=(0, 8), pady=(12, 0))

        chips_box = ctk.CTkFrame(card, fg_color="transparent")
        chips_box.grid(row=1, column=1, sticky="w", pady=(2, 12))

        kind = lesson.get("kind", "")
        if kind:
            self.make_chip(chips_box, kind, self.color("light_blue"), self.color("primary")).pack(side="left")
        subgroup = lesson.get("subgroup", "")
        if subgroup:
            self.make_chip(chips_box, subgroup, self.color("track"), self.color("secondary")).pack(side="left", padx=4)
        if status == "now":
            self.make_chip(chips_box, "● Қазір жүріп тұр", self.color("success"), "#FFFFFF").pack(side="left", padx=4)
        elif status == "next":
            self.make_chip(chips_box, "⏭ Келесі сабақ", self.color("warning"), "#FFFFFF").pack(side="left", padx=4)
        elif status == "past":
            self.make_chip(chips_box, "✓ Өтті", self.color("track"), self.color("secondary")).pack(side="left", padx=4)

        room = lesson.get("room", "")
        if room:
            self.make_chip(card, f"ауд. {room}", self.color("track"),
                           self.color("secondary" if faded else "text")).grid(
                row=0, column=2, rowspan=2, sticky="e", padx=14, pady=12)
        ctk.CTkButton(card, text="Өшіру", width=60, height=26,
                      fg_color=self.color("danger"), hover_color="#DC2626",
                      command=lambda day=self.schedule_day, index=lesson_index:
                      self.on_delete_lesson(day, index)).grid(
                          row=0, column=3, rowspan=2, padx=(0, 12))

    def on_add_lesson(self):
        subject = self.lesson_subject.get().strip()
        start = self.lesson_start.get().strip()
        end = self.lesson_end.get().strip()
        room = self.lesson_room.get().strip()
        time_pattern = r"(?:[01]\d|2[0-3]):[0-5]\d"
        if not subject or not re.fullmatch(time_pattern, start) or not re.fullmatch(time_pattern, end):
            messagebox.showwarning("Smart Student", "Пән атауын және уақытты HH:MM форматында енгізіңіз.")
            return
        if hhmm_to_minutes(end) <= hhmm_to_minutes(start):
            messagebox.showwarning("Smart Student", "Аяқталу уақыты басталу уақытынан кейін болуы керек.")
            return
        lessons = load_lessons()
        lessons["days"].setdefault(self.schedule_day, []).append(
            {"time": start, "end": end, "subject": subject, "kind": "", "subgroup": "", "room": room})
        save_lessons(lessons)
        self.refresh_dashboard()
        self.show_toast("✅ Сабақ қосылды")

    def on_delete_lesson(self, day, index):
        if not messagebox.askyesno("Сабақты өшіру", "Бұл сабақты өшіресіз бе?"):
            return
        lessons = load_lessons()
        day_lessons = lessons.get("days", {}).get(day, [])
        if 0 <= index < len(day_lessons):
            day_lessons.pop(index)
            save_lessons(lessons)
            self.refresh_dashboard()
            self.show_toast("✅ Сабақ өшірілді")

    def _schedule_status_text(self):
        """Статус карточкасының мәтіні: қазір / келесі сабақ / аяқталды / демалыс."""
        lessons = get_lessons_for_today()
        if not lessons:
            return "😴 Бүгін сабақ жоқ — демалыс күні!"
        running, upcoming = get_schedule_overview(lessons)
        if running is not None:
            return (f"● Қазір жүріп тұр: {running.get('subject', '')} "
                    f"({running.get('time', '')}–{running.get('end', '')})")
        if upcoming is not None:
            left_minutes = hhmm_to_minutes(upcoming.get("time", "")) - now_minutes()
            return (f"⏭ Келесі сабақ: {upcoming.get('subject', '')} — сағат "
                    f"{upcoming.get('time', '')}, басталуына {left_minutes} минут қалды")
        return "✅ Бүгінгі сабақтар толық аяқталды! Керемет жұмыс!"

    @staticmethod
    def _schedule_clock_text():
        return datetime.now().strftime("%d.%m.%Y  •  %H:%M:%S")

    @staticmethod
    def _current_schedule_state():
        today = date.today()
        running, upcoming = get_schedule_overview(get_lessons_for_today())
        def identity(lesson):
            return (lesson.get("time"), lesson.get("subject")) if lesson else None
        return today.isoformat(), identity(running), identity(upcoming)

    def on_schedule_day_change(self, day_name):
        self.schedule_day = day_name
        self.refresh_dashboard()

    def _schedule_tick(self):
        """Сағатты жаңартып, сабақ басталғанда/біткенде карточкаларды қайта салады."""
        self._schedule_after_id = None
        if self.active_page != "schedule" or self.schedule_clock_label is None:
            return
        try:
            if not self.schedule_clock_label.winfo_exists():
                return
            now = datetime.now()
            self.schedule_clock_label.configure(text=self._schedule_clock_text())
            self.schedule_live_label.configure(
                text_color="#FFFFFF" if now.second % 2 == 0 else "#CBFFE6")
            minute = now.strftime("%Y-%m-%d %H:%M")
            if minute != self._schedule_checked_minute:
                self._schedule_checked_minute = minute
                state = self._current_schedule_state()
                if date.today() != self._schedule_today:
                    self.schedule_day = KZ_WEEKDAYS[date.today().weekday()]
                    self.switch_page("schedule")
                    return
                if state != self._schedule_state:
                    self.switch_page("schedule")
                    return
                self.schedule_status_label.configure(text=self._schedule_status_text())
        except Exception:
            return
        self._schedule_after_id = self.after(1000, self._schedule_tick)

    def _cancel_schedule_timer(self):
        if getattr(self, "_schedule_after_id", None) is not None:
            try:
                self.after_cancel(self._schedule_after_id)
            except Exception:
                pass
            self._schedule_after_id = None

    # ------------------- ҮЛГЕРІМ БЕТІ (4-апта: үлгерім панелі және баптау) -------------------

    def show_progress_page(self):
        page = ctk.CTkFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        ctk.CTkLabel(
            page, text="📊 Менің үлгерімім",
            font=(FONT, 24, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=25, pady=(20, 0))
        ctk.CTkLabel(
            page, text="Пәндер бойынша балдар (100 балдық жүйе), транскрипт және интерфейс баптаулары",
            font=(FONT, 13), text_color=self.color("secondary"),
        ).pack(anchor="w", padx=25)

        light = ctk.get_appearance_mode() != "Dark"
        tabview = ctk.CTkTabview(
            page, fg_color=self.color("bg"), corner_radius=18, border_width=0,
            segmented_button_fg_color=self.color("light_blue"),
            segmented_button_selected_color="#C9BAF5" if light else self.color("primary"),
            segmented_button_selected_hover_color="#BAA8EE" if light
            else self.color("primary_dark"),
            segmented_button_unselected_color=self.color("light_blue"),
            segmented_button_unselected_hover_color=self.color("hover"),
            text_color=self.color("text"), command=lambda: self.on_progress_tab_change(tabview),
        )
        tabview.pack(fill="both", expand=True, padx=19, pady=(6, 12))
        tabview._segmented_button.configure(font=(FONT, 13, "bold"), height=36)
        for name in PROGRESS_TABS:
            tabview.add(name)
        self.build_scores_tab(tabview.tab(PROGRESS_TABS[0]))
        self.build_transcript_tab(tabview.tab(PROGRESS_TABS[1]))
        self.build_preferences_tab(tabview.tab(PROGRESS_TABS[2]))
        tabview.set(self.progress_tab if self.progress_tab in PROGRESS_TABS else PROGRESS_TABS[0])

    def on_progress_tab_change(self, tabview):
        self.progress_tab = tabview.get()

    # --- «Үлгерім» қойындысы ---

    def build_scores_tab(self, tab):
        scroll = ctk.CTkScrollableFrame(tab, fg_color="transparent")
        scroll.pack(fill="both", expand=True)
        student = load_student()
        scores = student.get("scores", {})
        self.score_rows = {}

        if student.get("scores_are_sample"):
            ctk.CTkLabel(scroll, text="ℹ Үлгі бағалар — өз бағаларыңызды осы беттен өзгерте аласыз",
                         font=(FONT, 11), text_color=self.color("warning")).pack(
                             anchor="w", padx=6, pady=(0, 4))

        if not scores:
            empty = ctk.CTkFrame(scroll, fg_color=self.color("card"), corner_radius=18)
            empty.pack(fill="x", padx=6, pady=10)
            ctk.CTkLabel(empty, text="📭", font=(FONT, 36)).pack(pady=(24, 2))
            ctk.CTkLabel(empty, text="Әзірге бағалар жоқ", font=(FONT, 16, "bold"),
                         text_color=self.color("text")).pack()
            ctk.CTkLabel(empty, text="Төмендегі формамен пән қосыңыз немесе үлгі пәндерді жүктеңіз:\n"
                                     "Python — 85, Мәліметтер базасы — 70, Робототехника — 92",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(pady=(2, 10))
            ctk.CTkButton(empty, text="🧪 Үлгі пәндерді қосу", width=200, height=36,
                          corner_radius=10, fg_color=self.color("primary"),
                          hover_color=self.color("primary_dark"),
                          command=self.on_seed_scores).pack(pady=(0, 24))

        # --- жоғарғы қорытынды карточкалар ---
        summary = ctk.CTkFrame(scroll, fg_color="transparent")
        summary.pack(fill="x")
        summary.grid_columnconfigure((0, 1, 2), weight=1, uniform="summary")

        avg_card = ctk.CTkFrame(summary, fg_color=self.color("card"), corner_radius=18)
        avg_card.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
        ctk.CTkLabel(avg_card, text="🎯 Орташа көрсеткіш", font=(FONT, 13, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w", padx=18, pady=(14, 0))
        self.progress_avg_label = ctk.CTkLabel(avg_card, text="0", font=(FONT, 34, "bold"))
        self.progress_avg_label.pack(anchor="w", padx=18)
        self.progress_avg_bar = ctk.CTkProgressBar(avg_card, height=10,
                                                   fg_color=self.color("track"))
        self.progress_avg_bar.pack(fill="x", padx=18, pady=(2, 6))
        self.progress_verdict_label = ctk.CTkLabel(avg_card, text="", font=(FONT, 12, "bold"),
                                                   wraplength=200, justify="left")
        self.progress_verdict_label.pack(anchor="w", padx=18, pady=(0, 14))
        self.auto_wrap(self.progress_verdict_label, avg_card)

        gpa_card = ctk.CTkFrame(summary, fg_color=self.color("card_blue"), corner_radius=18)
        gpa_card.grid(row=0, column=1, sticky="nsew", padx=6, pady=6)
        ctk.CTkLabel(gpa_card, text="🎓 GPA (4.0 шкала)", font=(FONT, 13, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w", padx=18, pady=(14, 0))
        self.progress_gpa_label = ctk.CTkLabel(gpa_card, text="0.00", font=(FONT, 34, "bold"),
                                               text_color=self.color("primary"))
        self.progress_gpa_label.pack(anchor="w", padx=18)
        self.progress_letter_label = ctk.CTkLabel(gpa_card, text="", font=(FONT, 12),
                                                  text_color=self.color("secondary"),
                                                  justify="left")
        self.progress_letter_label.pack(anchor="w", padx=18, pady=(0, 14))
        self.auto_wrap(self.progress_letter_label, gpa_card)

        best_card = ctk.CTkFrame(summary, fg_color=self.color("card_mint"), corner_radius=18)
        best_card.grid(row=0, column=2, sticky="nsew", padx=6, pady=6)
        ctk.CTkLabel(best_card, text="🏆 Үздік пән", font=(FONT, 13, "bold"),
                     text_color=self.color("secondary")).pack(anchor="w", padx=18, pady=(14, 0))
        self.progress_best_label = ctk.CTkLabel(best_card, text="", font=(FONT, 15, "bold"),
                                                text_color=self.color("success"),
                                                wraplength=200, justify="left")
        self.progress_best_label.pack(anchor="w", padx=18, pady=(4, 0))
        self.progress_worst_label = ctk.CTkLabel(best_card, text="", font=(FONT, 12),
                                                 text_color=self.color("secondary"),
                                                 wraplength=200, justify="left")
        self.progress_worst_label.pack(anchor="w", padx=18, pady=(2, 14))
        self.auto_wrap(self.progress_best_label, best_card)
        self.auto_wrap(self.progress_worst_label, best_card)

        self.update_progress_summary(animate=True)

        # --- баға қосу/өзгерту формасы ---
        score_form = ctk.CTkFrame(scroll, fg_color=self.color("card"), corner_radius=14)
        score_form.pack(fill="x", padx=6, pady=8)
        top = ctk.CTkFrame(score_form, fg_color="transparent")
        top.pack(fill="x", padx=16, pady=(10, 5))
        ctk.CTkLabel(top, text="➕ Пән бағасын қосу немесе өзгерту",
                     font=(FONT, 14, "bold"), text_color=self.color("text")).pack(side="left")
        self.progress_edit_var = ctk.BooleanVar(value=self.progress_edit_mode)
        ctk.CTkSwitch(top, text="🎚 Слайдермен өңдеу", variable=self.progress_edit_var,
                      font=(FONT, 12), text_color=self.color("secondary"),
                      progress_color=self.color("primary"),
                      command=self.on_toggle_progress_edit).pack(side="right")
        score_fields = ctk.CTkFrame(score_form, fg_color="transparent")
        score_fields.pack(fill="x", padx=16, pady=(0, 12))
        self.score_subject = ctk.CTkComboBox(
            score_fields, values=self.known_subjects(), width=280, height=34, font=(FONT, 13),
            dropdown_font=(FONT, 12), fg_color=self.color("bg"),
            border_color=self.color("track"), button_color=self.color("primary"),
            button_hover_color=self.color("primary_dark"), text_color=self.color("text"),
            dropdown_fg_color=self.color("card"), dropdown_text_color=self.color("text"),
            dropdown_hover_color=self.color("hover"))
        self.score_subject.set("")
        self.score_subject.pack(side="left", padx=(0, 8))
        self.score_value = ctk.CTkEntry(score_fields, placeholder_text="Балл 0–100", width=120,
                                        height=34, fg_color=self.color("bg"),
                                        border_color=self.color("track"),
                                        text_color=self.color("text"))
        self.score_value.pack(side="left", padx=(0, 8))
        ctk.CTkButton(score_fields, text="💾 Сақтау", width=110, height=34,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=self.on_save_score).pack(side="left")

        # --- пәндер тізімі (ProgressBar + қажет болса Slider) ---
        for subject, score in scores.items():
            self.create_score_row(scroll, subject, score)

    def create_score_row(self, parent, subject, score):
        row = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=14)
        row.pack(fill="x", padx=6, pady=4)
        row.grid_columnconfigure(1, weight=1)

        level = score_level(score)
        name_box = ctk.CTkFrame(row, fg_color="transparent")
        name_box.grid(row=0, column=0, sticky="w", padx=16, pady=10)
        ctk.CTkLabel(name_box, text=subject, font=(FONT, 14, "bold"), anchor="w",
                     text_color=self.color("text"), wraplength=330, justify="left").pack(anchor="w")
        grade = letter_grade(score)
        letter_chip = self.make_chip(name_box, f"{grade['letter']} • {grade['traditional']}",
                                     self.color(level), "#FFFFFF")
        letter_chip.pack(anchor="w", pady=(3, 0))

        bar = ctk.CTkProgressBar(row, height=12, fg_color=self.color("track"),
                                 progress_color=self.color(level))
        bar.grid(row=0, column=1, sticky="ew", padx=10)
        self.fill_bar(bar, min(score / 100, 1.0))

        column = 2
        if self.progress_edit_mode and not ac.graded_subject(subject):
            slider = ctk.CTkSlider(row, from_=0, to=100, number_of_steps=100, width=170,
                                   button_color=self.color("primary"),
                                   button_hover_color=self.color("primary_dark"),
                                   progress_color=self.color("light_blue"),
                                   fg_color=self.color("track"),
                                   command=lambda value, name=subject: self.on_score_slide(name, value))
            slider.set(score)
            slider.grid(row=0, column=column, padx=(0, 8))
            slider.bind("<ButtonRelease-1>",
                        lambda _event, name=subject: self.on_score_release(name))
            column += 1

        value_label = ctk.CTkLabel(row, text=f"{score:g} / 100", font=(FONT, 13, "bold"),
                                   width=80, text_color=self.color(level))
        value_label.grid(row=0, column=column, sticky="e", padx=8)
        ctk.CTkButton(row, text="🗑", width=36, height=30,
                      fg_color=self.color("danger"), hover_color="#DC2626",
                      command=lambda name=subject: self.on_delete_score(name)).grid(
                          row=0, column=column + 1, padx=(0, 12))
        self.score_rows[subject] = {"bar": bar, "label": value_label, "chip": letter_chip,
                                    "value": score}

    def update_progress_summary(self, animate=False):
        """Орташа балл, GPA және үздік пән карточкаларын жаңартады (түсі балға қарай)."""
        scores = load_student().get("scores", {})
        average = calculate_average_score()
        level = score_level(average) if scores else "secondary"
        color = self.color(level)
        self.progress_avg_label.configure(text_color=color)
        self.progress_avg_bar.configure(progress_color=color)
        if animate:
            self.count_up(self.progress_avg_label, average, "{:.1f}")
            self.fill_bar(self.progress_avg_bar, average / 100)
        else:
            self.progress_avg_label.configure(text=f"{average:.1f}")
            self.progress_avg_bar.set(average / 100)
        self.progress_verdict_label.configure(
            text=score_verdict(average) if scores else "Бағалар әлі енгізілмеген",
            text_color=color)

        gpa = calculate_gpa()
        grade = letter_grade(average)
        if animate:
            self.count_up(self.progress_gpa_label, gpa, "{:.2f}")
        else:
            self.progress_gpa_label.configure(text=f"{gpa:.2f}")
        self.progress_letter_label.configure(
            text=f"Әріптік баға: {grade['letter']} • {grade['traditional']}\n"
                 f"{len(scores)} пән бойынша" if scores else "Пән жоқ")

        if scores:
            best = max(scores.items(), key=lambda item: item[1])
            worst = min(scores.items(), key=lambda item: item[1])
            self.progress_best_label.configure(text=f"{best[0]} — {best[1]:g}")
            self.progress_worst_label.configure(text=f"📉 Назар аудар: {worst[0]} — {worst[1]:g}")
        else:
            self.progress_best_label.configure(text="—")
            self.progress_worst_label.configure(text="")

    def on_score_slide(self, subject, value):
        """Слайдер жылжығанда жолақ, балл және әріптік баға бірден өзгереді."""
        row = self.score_rows.get(subject)
        if not row:
            return
        value = int(round(value))
        row["value"] = value
        level = score_level(value)
        grade = letter_grade(value)
        row["bar"].configure(progress_color=self.color(level))
        row["bar"].set(value / 100)
        row["label"].configure(text=f"{value} / 100", text_color=self.color(level))
        row["chip"].configure(text=f"{grade['letter']} • {grade['traditional']}",
                              fg_color=self.color(level))

    def on_score_release(self, subject):
        if ac.graded_subject(subject):
            self.show_toast("Мұғалім қойған баға журналдан есептеледі")
            self.refresh_dashboard()
            return
        row = self.score_rows.get(subject)
        if not row:
            return
        student = load_student()
        if student.get("scores", {}).get(subject) == row["value"]:
            return
        student.setdefault("scores", {})[subject] = row["value"]
        save_student(student)
        check_achievements()
        self.update_progress_summary()
        self.show_toast(f"💾 {subject}: {row['value']} балл")

    def on_toggle_progress_edit(self):
        self.progress_edit_mode = self.progress_edit_var.get()
        self.progress_tab = PROGRESS_TABS[0]
        self.refresh_dashboard()

    def on_seed_scores(self):
        seed_sample_scores()
        check_achievements()
        self.progress_tab = PROGRESS_TABS[0]
        self.refresh_dashboard()
        self.show_toast("🧪 Үлгі пәндер қосылды: Python 85, Мәліметтер базасы 70, Робототехника 92")

    # --- «Транскрипт» қойындысы ---

    def build_transcript_tab(self, tab):
        student = load_student()
        scores = student.get("scores", {})
        top = ctk.CTkFrame(tab, fg_color="transparent")
        top.pack(fill="x", padx=6, pady=(0, 6))
        ctk.CTkLabel(top, text=f"📜 {student.get('name', 'Студент')}  •  {student.get('group', '')}",
                     font=(FONT, 14, "bold"), text_color=self.color("text")).pack(side="left")
        ctk.CTkButton(top, text="📤 CSV экспорт", width=140, height=32,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=self.on_export_transcript).pack(side="right")

        table = ctk.CTkScrollableFrame(tab, fg_color=self.color("card"), corner_radius=16)
        table.pack(fill="both", expand=True, padx=6, pady=(0, 6))
        widths = (40, 0, 80, 80, 70, 170)
        for column, weight in enumerate((0, 1, 0, 0, 0, 0)):
            table.grid_columnconfigure(column, weight=weight, minsize=widths[column])

        headers = ("№", "Пән", "Балл", "Әріптік", "GPA", "Дәстүрлі баға")
        for column, text in enumerate(headers):
            ctk.CTkLabel(table, text=text, font=(FONT, 12, "bold"), anchor="w",
                         fg_color=self.color("light_blue"), text_color=self.color("primary"),
                         corner_radius=0, height=34).grid(row=0, column=column, sticky="ew")

        if not scores:
            ctk.CTkLabel(table, text="Транскрипт бос — алдымен «Үлгерім» қойындысында баға қосыңыз.",
                         font=(FONT, 12), text_color=self.color("secondary")).grid(
                             row=1, column=0, columnspan=6, pady=24)
            return

        for index, (subject, score) in enumerate(scores.items(), start=1):
            grade = letter_grade(score)
            stripe = self.color("bg") if index % 2 == 0 else self.color("card")
            level = self.color(score_level(score))
            values = (str(index), subject, f"{score:g}", grade["letter"], f"{grade['gpa']:.2f}",
                      grade["traditional"])
            for column, text in enumerate(values):
                ctk.CTkLabel(table, text=text, anchor="w", fg_color=stripe, corner_radius=0,
                             font=(FONT, 12, "bold" if column in (2, 3) else "normal"),
                             text_color=level if column in (2, 3) else self.color("text"),
                             wraplength=300 if column == 1 else 0, justify="left",
                             height=32).grid(row=index, column=column, sticky="nsew")

        footer_row = len(scores) + 1
        average = calculate_average_score()
        footer = (f"Барлығы: {len(scores)} пән", f"Орташа: {average:g}",
                  f"GPA: {calculate_gpa():.2f}", letter_grade(average)["letter"])
        footer_box = ctk.CTkFrame(table, fg_color=self.color("primary"), corner_radius=10)
        footer_box.grid(row=footer_row, column=0, columnspan=6, sticky="ew", pady=(8, 4))
        for text in footer:
            ctk.CTkLabel(footer_box, text=text, font=(FONT, 13, "bold"),
                         text_color="#FFFFFF").pack(side="left", padx=16, pady=8)

    def on_export_transcript(self):
        try:
            path = export_transcript_csv()
        except OSError as error:
            messagebox.showerror("Smart Student", f"Файл сақталмады: {error}")
            return
        self.show_toast(f"📤 Транскрипт сақталды: data/exports/{path.name}")

    # --- «Баптаулар» қойындысы ---

    def build_preferences_tab(self, tab):
        scroll = ctk.CTkScrollableFrame(tab, fg_color="transparent")
        scroll.pack(fill="both", expand=True)
        card = ctk.CTkFrame(scroll, fg_color=self.color("card"), corner_radius=18)
        card.pack(fill="x", padx=6, pady=(0, 8))
        self.build_preference_controls(card, include_theme=True)

        hint = ctk.CTkFrame(scroll, fg_color=self.color("card_blue"), corner_radius=16)
        hint.pack(fill="x", padx=6, pady=8)
        ctk.CTkLabel(hint, text="✨ Таңдаған режим мен масштаб барлық беттерге қолданылады",
                     font=(FONT, 13, "bold"), text_color=self.color("text")).pack(
                         anchor="w", padx=18, pady=(14, 2))
        ctk.CTkLabel(hint, text="Баптаулар аккаунтыңызға сақталады — келесі кіргенде де сақталып тұрады.",
                     font=(FONT, 12), text_color=self.color("secondary")).pack(
                         anchor="w", padx=18, pady=(0, 14))

    def build_preference_controls(self, card, include_theme=True):
        """CTkSwitch (Light/Dark), масштаб пен күндік мақсатқа арналған CTkSlider-лер."""
        settings = load_settings()
        dark = ctk.get_appearance_mode() == "Dark"

        def row(icon_title, description):
            frame = ctk.CTkFrame(card, fg_color="transparent")
            frame.pack(fill="x", padx=20, pady=(14, 4))
            text_box = ctk.CTkFrame(frame, fg_color="transparent")
            text_box.pack(side="left")
            ctk.CTkLabel(text_box, text=icon_title, font=(FONT, 14, "bold"),
                         text_color=self.color("text")).pack(anchor="w")
            ctk.CTkLabel(text_box, text=description, font=(FONT, 11),
                         text_color=self.color("secondary")).pack(anchor="w")
            return frame

        if include_theme:
            theme_row = row("🌙 Қараңғы режим", "Light ↔ Dark — барлық беттерге бірден қолданылады")
            self.theme_switch_var = ctk.BooleanVar(value=dark)
            ctk.CTkSwitch(theme_row, text="Dark" if dark else "Light",
                          variable=self.theme_switch_var, font=(FONT, 13, "bold"),
                          text_color=self.color("text"), progress_color=self.color("primary"),
                          switch_width=52, switch_height=26,
                          command=self.on_theme_switch).pack(side="right")

        scale_row = row("🔍 Интерфейс масштабы", "Слайдерді жылжытып, жіберген сәтте қолданылады")
        current_scale = int(round(self.clamp_scale(settings.get("ui_scale", 1.0)) * 100))
        self.scale_value_label = ctk.CTkLabel(scale_row, text=f"{current_scale}%", width=60,
                                              font=(FONT, 14, "bold"),
                                              text_color=self.color("primary"))
        self.scale_value_label.pack(side="right")
        self.scale_slider = ctk.CTkSlider(
            scale_row, from_=80, to=130, number_of_steps=10, width=240,
            button_color=self.color("primary"), button_hover_color=self.color("primary_dark"),
            progress_color=self.color("primary"), fg_color=self.color("track"),
            command=lambda value: self.scale_value_label.configure(text=f"{int(round(value))}%"))
        self.scale_slider.set(current_scale)
        self.scale_slider.pack(side="right", padx=10)
        self.scale_slider.bind("<ButtonRelease-1>", lambda _event: self.on_scale_release())

        goal_row = row("🎯 Күндік мақсат", "Күніне неше тапсырма орындауды жоспарлайсыз?")
        goal = int(settings.get("daily_goal", 3))
        self.goal_value_label = ctk.CTkLabel(goal_row, text=f"{goal} тапсырма", width=90,
                                             font=(FONT, 14, "bold"),
                                             text_color=self.color("success"))
        self.goal_value_label.pack(side="right")
        self.goal_slider = ctk.CTkSlider(
            goal_row, from_=1, to=10, number_of_steps=9, width=240,
            button_color=self.color("success"), button_hover_color="#16A34A",
            progress_color=self.color("success"), fg_color=self.color("track"),
            command=lambda value: self.goal_value_label.configure(
                text=f"{int(round(value))} тапсырма"))
        self.goal_slider.set(goal)
        self.goal_slider.pack(side="right", padx=10)
        self.goal_slider.bind("<ButtonRelease-1>", lambda _event: self.on_goal_release())

        ctk.CTkButton(card, text="↺ Әдепкі баптаулар", width=170, height=34,
                      fg_color="transparent", border_width=2, border_color=self.color("track"),
                      text_color=self.color("secondary"), hover_color=self.color("hover"),
                      command=self.on_reset_preferences).pack(anchor="w", padx=20, pady=(14, 16))

    def apply_theme(self, theme, message=None):
        """Тақырыпты сақтап, бүкіл интерфейсті сол тақырыппен қайта салады."""
        settings = load_settings()
        settings["theme"] = theme
        save_settings(settings)
        ctk.set_appearance_mode(theme)
        self.rebuild_ui()
        if message:
            self.show_toast(message)

    def on_theme_switch(self):
        dark = self.theme_switch_var.get()
        self.progress_tab = PROGRESS_TABS[2]
        self.apply_theme("Dark" if dark else "Light",
                         "🌙 Қараңғы режим қосылды" if dark else "☀️ Жарық режим қосылды")

    def on_scale_release(self):
        scale = self.clamp_scale(round(self.scale_slider.get()) / 100)
        settings = load_settings()
        if abs(settings.get("ui_scale", 1.0) - scale) < .001:
            return
        settings["ui_scale"] = scale
        save_settings(settings)
        set_ui_scaling(scale)
        self.show_toast(f"🔍 Масштаб: {int(round(scale * 100))}%")

    def on_goal_release(self):
        goal = int(round(self.goal_slider.get()))
        settings = load_settings()
        if settings.get("daily_goal") == goal:
            return
        settings["daily_goal"] = goal
        save_settings(settings)
        self.show_toast(f"🎯 Күндік мақсат: {goal} тапсырма")

    def on_reset_preferences(self):
        settings = load_settings()
        settings.update({"ui_scale": 1.0, "daily_goal": 3})
        save_settings(settings)
        set_ui_scaling(1.0)
        self.apply_theme("Light", "↺ Баптаулар әдепкі күйге қайтарылды")

    def on_save_score(self):
        subject = self.score_subject.get().strip()
        if ac.graded_subject(subject):
            self.show_toast("Бұл пәннің бағасын мұғалім өзгертеді")
            return
        try:
            score = float(self.score_value.get().strip().replace(",", "."))
        except ValueError:
            score = -1
        if not subject or not 0 <= score <= 100:
            messagebox.showwarning("Smart Student", "Пән атауын және 0–100 аралығындағы балды енгізіңіз.")
            return
        student = load_student()
        student.setdefault("scores", {})[subject] = round(score, 2)
        save_student(student)
        check_achievements()
        self.progress_tab = PROGRESS_TABS[0]
        self.refresh_dashboard()
        self.show_toast("✅ Баға сақталды")

    def on_delete_score(self, subject):
        if ac.graded_subject(subject):
            self.show_toast("Мұғалім бағасын өшіруге болмайды")
            return
        if not messagebox.askyesno("Бағаны өшіру", f"{subject} бағасын өшіресіз бе?"):
            return
        student = load_student()
        student.setdefault("scores", {}).pop(subject, None)
        save_student(student)
        self.progress_tab = PROGRESS_TABS[0]
        self.refresh_dashboard()
        self.show_toast("✅ Баға өшірілді")

    # ------------------- ЖЕТІСТІКТЕР БЕТІ -------------------

    def show_achievements_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        info = get_level_info()

        # --- студент деңгейі (Level + XP) ---
        level_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        level_card.pack(fill="x", padx=25, pady=(22, 8))
        level_card.grid_columnconfigure(0, weight=1)

        level_box = ctk.CTkFrame(level_card, fg_color="transparent")
        level_box.grid(row=0, column=0, sticky="w", padx=22, pady=16)
        ctk.CTkLabel(
            level_box, text=f"🏅 Level {info['level']}",
            font=(FONT, 24, "bold"), text_color=self.color("primary"),
        ).pack(anchor="w")
        ctk.CTkLabel(
            level_box, text=f"Келесі деңгейге {info['next'] - info['xp']} XP қалды",
            font=(FONT, 12), text_color=self.color("secondary"),
        ).pack(anchor="w")

        level_bar = ctk.CTkProgressBar(level_card, width=300, height=12,
                                       fg_color=self.color("track"),
                                       progress_color=self.color("primary"))
        level_bar.set(info["progress"])
        level_bar.grid(row=0, column=1, padx=22, pady=16)
        ctk.CTkLabel(
            level_card, text=f"{info['xp']} / {info['next']}\nXP",
            font=(FONT, 12, "bold"), text_color=self.color("secondary"), justify="center",
        ).grid(row=0, column=2, padx=(0, 22))

        # --- жетістіктер торы (2 баған) ---
        ctk.CTkLabel(
            page, text="Жетістіктер коллекциясы",
            font=(FONT, 17, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=25, pady=(10, 4))

        grid = ctk.CTkFrame(page, fg_color="transparent")
        grid.pack(fill="x", padx=19, pady=(4, 22))
        grid.grid_columnconfigure((0, 1), weight=1, uniform="ach")

        for index, achievement in enumerate(load_achievements()):
            self.create_achievement_card(grid, index // 2, index % 2, achievement)

    def create_achievement_card(self, parent, row, column, achievement):
        unlocked = achievement.get("unlocked", False)
        card = ctk.CTkFrame(
            parent,
            fg_color=self.color("card") if unlocked else self.color("sidebar"),
            corner_radius=16,
            border_width=2,
            border_color=self.color("success") if unlocked else self.color("track"),
        )
        card.grid(row=row, column=column, sticky="nsew", padx=6, pady=6)

        icon = achievement.get("icon", "🏅") if unlocked else "🔒"
        ctk.CTkLabel(card, text=icon, font=(FONT, 26)).pack(pady=(14, 2))
        ctk.CTkLabel(
            card, text=achievement.get("title", ""), font=(FONT, 14, "bold"),
            text_color=self.color("text" if unlocked else "secondary"),
        ).pack()
        ctk.CTkLabel(
            card, text=achievement.get("description", ""),
            font=(FONT, 11), text_color=self.color("secondary"), wraplength=280,
        ).pack(padx=14)

        if unlocked:
            unlocked_at = achievement.get("unlocked_at", "")
            text = f"✓ Ашылды: {unlocked_at}" if unlocked_at else "✓ Ашылды"
            ctk.CTkLabel(
                card, text=text, font=(FONT, 11, "bold"), text_color=self.color("success"),
            ).pack(pady=(6, 14))
        else:
            ctk.CTkLabel(
                card, text="Әлі ашылмаған", font=(FONT, 11), text_color=self.color("secondary"),
            ).pack(pady=(6, 14))

    # ------------------- СТУДЕНТТЕР БЕТІ (негізгі дерекқор) -------------------

    def show_students_page(self):
        if dm.current_role() != "teacher":  # студент тек өз деректерін көреді
            self.show_toast("🔒 Басқа студенттердің деректерін тек оқытушы көреді")
            self.switch_page("home")
            return
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        header = ctk.CTkFrame(page, fg_color="transparent")
        header.pack(fill="x", padx=25, pady=(20, 4))
        header.grid_columnconfigure(0, weight=1)
        title_box = ctk.CTkFrame(header, fg_color="transparent")
        title_box.grid(row=0, column=0, sticky="w")
        ctk.CTkLabel(title_box, text="👥 Студенттер базасы", font=(FONT, 24, "bold"),
                     text_color=self.color("text")).pack(anchor="w")
        ctk.CTkLabel(title_box, text="Негізгі дерекқордағы студенттер және рейтинг",
                     font=(FONT, 13), text_color=self.color("secondary")).pack(anchor="w")
        buttons = ctk.CTkFrame(header, fg_color="transparent")
        buttons.grid(row=0, column=1, sticky="e")
        ctk.CTkButton(buttons, text="📄 student.json", width=130, height=38,
                      fg_color="transparent", border_width=2, border_color=self.color("track"),
                      text_color=self.color("secondary"), hover_color=self.color("hover"),
                      command=self.open_student_json).pack(side="left", padx=(0, 8))
        ctk.CTkButton(buttons, text="📤 CSV экспорт", width=130, height=38,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=self.on_export_students).pack(side="left")

        # --- жалпы статистика ---
        stats = platform_stats()
        stats_row = ctk.CTkFrame(page, fg_color="transparent")
        stats_row.pack(fill="x", padx=19, pady=(10, 4))
        stats_row.grid_columnconfigure((0, 1, 2, 3), weight=1, uniform="dbstat")
        tiles = (
            ("👥", "Студенттер", stats["students"], "{:.0f}", "card_blue"),
            ("⭐", "Жалпы орташа балл", stats["average"], "{:.1f}", "card_mint"),
            ("✅", "Орындалған тапсырма", stats["completed_tasks"], "{:.0f}", "card_peach"),
            ("🗄", "Дерекқор өлшемі, KB", stats["db_size_kb"], "{:.1f}", "card"),
        )
        for column, (icon, title, value, fmt, bg_key) in enumerate(tiles):
            tile = ctk.CTkFrame(stats_row, fg_color=self.color(bg_key), corner_radius=16)
            tile.grid(row=0, column=column, sticky="nsew", padx=6, pady=4)
            ctk.CTkLabel(tile, text=icon, font=(FONT, 22)).pack(pady=(12, 0))
            number = ctk.CTkLabel(tile, text="0", font=(FONT, 22, "bold"),
                                  text_color=self.color("primary"))
            number.pack()
            self.count_up(number, value, fmt)
            ctk.CTkLabel(tile, text=title, font=(FONT, 11),
                         text_color=self.color("secondary")).pack(pady=(0, 12))

        # --- топ-3 (подиум) ---
        ranked = list_students()
        if ranked:
            ctk.CTkLabel(page, text="🏆 Үздік студенттер", font=(FONT, 17, "bold"),
                         text_color=self.color("text")).pack(anchor="w", padx=25, pady=(12, 4))
            podium = ctk.CTkFrame(page, fg_color="transparent")
            podium.pack(fill="x", padx=19)
            podium.grid_columnconfigure((0, 1, 2), weight=1, uniform="podium")
            medals = (("🥇", "#F5B83D"), ("🥈", "#A9B4C6"), ("🥉", "#D08B5B"))
            for place, student in enumerate(ranked[:3]):
                medal, medal_color = medals[place]
                tile = ctk.CTkFrame(podium, fg_color=self.color("card"), corner_radius=18,
                                    border_width=2, border_color=medal_color)
                tile.grid(row=0, column=place, sticky="nsew", padx=6, pady=4)
                ctk.CTkLabel(tile, text=medal, font=(FONT, 30)).pack(pady=(12, 0))
                ctk.CTkLabel(tile, text=student["name"], font=(FONT, 14, "bold"),
                             text_color=self.color("text"), wraplength=220).pack()
                ctk.CTkLabel(tile, text=f"⭐ {student['average']:g}  •  🎓 GPA {student['gpa']:.2f}  "
                                        f"•  ⚡ {student['xp']} XP",
                             font=(FONT, 11), text_color=self.color("secondary")).pack(pady=(0, 12))
                self.bind_click(tile, lambda item=student: self.show_student_profile(item))

        # --- іздеу және сұрыптау ---
        toolbar = ctk.CTkFrame(page, fg_color="transparent")
        toolbar.pack(fill="x", padx=25, pady=(14, 6))
        self.student_search_entry = ctk.CTkEntry(
            toolbar, placeholder_text="🔍 Аты, пошта немесе топ бойынша іздеу...", width=320,
            height=34, font=(FONT, 13), fg_color=self.color("card"),
            text_color=self.color("text"), border_color=self.color("track"))
        self.student_search_entry.pack(side="left")
        if self.student_search:
            self.student_search_entry.insert(0, self.student_search)
        self.student_search_entry.bind("<KeyRelease>", self.on_student_search)
        light = ctk.get_appearance_mode() != "Dark"
        sort_buttons = ctk.CTkSegmentedButton(
            toolbar, values=list(STUDENT_SORTS), height=34, font=(FONT, 12),
            fg_color=self.color("light_blue"),
            selected_color="#C9BAF5" if light else self.color("primary"),
            selected_hover_color="#BAA8EE" if light else self.color("primary_dark"),
            unselected_color=self.color("light_blue"),
            unselected_hover_color=self.color("hover"), text_color=self.color("text"),
            command=self.on_student_sort)
        sort_buttons.set(self.student_sort)
        sort_buttons.pack(side="left", padx=12)
        self.students_demo_var = ctk.BooleanVar(value=self.students_include_demo)
        ctk.CTkSwitch(toolbar, text="Демо көрсету", variable=self.students_demo_var,
                      font=(FONT, 12), text_color=self.color("secondary"),
                      progress_color=self.color("primary"),
                      command=self.on_toggle_students_demo).pack(side="right")

        self.students_list_frame = ctk.CTkFrame(page, fg_color="transparent")
        self.students_list_frame.pack(fill="x", padx=25, pady=(0, 20))
        self.render_students_list()

    def render_students_list(self):
        for widget in self.students_list_frame.winfo_children():
            widget.destroy()
        students = list_students(self.students_include_demo)
        ranks = {student["user_id"]: place for place, student in enumerate(students, start=1)}
        query = self.student_search
        if query:
            students = [s for s in students
                        if query in s["name"].lower() or query in s["email"].lower()
                        or query in s["group"].lower()]
        if self.student_sort == "⚡ XP":
            students.sort(key=lambda s: -s["xp"])
        elif self.student_sort == "🔤 Аты":
            students.sort(key=lambda s: s["name"].lower())

        if not students:
            box = ctk.CTkFrame(self.students_list_frame, fg_color=self.color("card"),
                               corner_radius=16)
            box.pack(fill="x", pady=8)
            ctk.CTkLabel(box, text="🔍 Студент табылмады", font=(FONT, 15, "bold"),
                         text_color=self.color("secondary")).pack(pady=24)
            return

        me = current_user_id()
        for student in students:
            self.create_student_row(student, ranks[student["user_id"]],
                                    student["user_id"] == me)

    def create_student_row(self, student, rank, is_me):
        row = ctk.CTkFrame(self.students_list_frame, fg_color=self.color("card"),
                           corner_radius=14, border_width=2,
                           border_color=self.color("primary") if is_me else self.color("card"))
        row.pack(fill="x", pady=4)
        row.grid_columnconfigure(2, weight=1)

        medal = {1: "🥇", 2: "🥈", 3: "🥉"}.get(rank, f"#{rank}")
        ctk.CTkLabel(row, text=medal, width=46, font=(FONT, 20 if rank <= 3 else 14, "bold"),
                     text_color=self.color("secondary")).grid(row=0, column=0, rowspan=3,
                                                               padx=(12, 4), pady=10)
        self.make_avatar(row, student["name"], size=46,
                         fg_color=self.color("primary" if is_me else "light_blue"),
                         text_color="#FFFFFF" if is_me else self.color("primary")).grid(
            row=0, column=1, rowspan=3, padx=8)

        name_box = ctk.CTkFrame(row, fg_color="transparent")
        name_box.grid(row=0, column=2, sticky="w", pady=(10, 0))
        ctk.CTkLabel(name_box, text=student["name"], font=(FONT, 14, "bold"),
                     text_color=self.color("text")).pack(side="left")
        if is_me:
            self.make_chip(name_box, "Сіз", self.color("primary"), "#FFFFFF").pack(
                side="left", padx=6)
        if student["is_demo"]:
            self.make_chip(name_box, "Демо", self.color("warning"), "#FFFFFF").pack(
                side="left", padx=6)
        details = "  •  ".join(part for part in (f"📧 {student['email']}",
                                                 f"👥 {student['group']}" if student["group"] else "")
                               if part)
        ctk.CTkLabel(row, text=details, font=(FONT, 11), anchor="w",
                     text_color=self.color("secondary")).grid(row=2, column=2, sticky="w",
                                                              pady=(0, 10))

        stats = ctk.CTkFrame(row, fg_color="transparent")
        stats.grid(row=1, column=2, sticky="w", pady=4)
        level = score_level(student["average"]) if student["subjects"] else "secondary"
        self.make_chip(stats, f"⭐ {student['average']:g}", self.color(level), "#FFFFFF").pack(
            side="left", padx=3)
        self.make_chip(stats, f"🎓 {student['gpa']:.2f}", self.color("light_blue"),
                       self.color("primary")).pack(side="left", padx=3)
        self.make_chip(stats, f"⚡ Lv {student['level']} • {student['xp']} XP",
                       self.color("light_blue"), self.color("primary")).pack(side="left", padx=3)
        self.make_chip(stats, f"✅ {student['tasks_done']}/{student['tasks_total']}",
                       self.color("track"), self.color("text")).pack(side="left", padx=3)
        ctk.CTkButton(row, text="👁 Профиль", width=96, height=32, corner_radius=8,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=lambda: self.show_student_profile(student)).grid(
                          row=0, column=3, rowspan=3, padx=(4, 14))

    def show_student_profile(self, student):
        """Студенттің жалпы профилі (баға тізімінсіз — тек қорытынды көрсеткіштер)."""
        window = ctk.CTkToplevel(self)
        window.title(f"Профиль — {student['name']}")
        window.geometry("420x520")
        window.resizable(False, False)
        window.configure(fg_color=self.color("bg"))
        window.transient(self)
        window.after(120, window.lift)
        window.after(150, window.focus_force)

        self.make_avatar(window, student["name"], size=84).pack(pady=(24, 8))
        ctk.CTkLabel(window, text=student["name"], font=(FONT, 19, "bold"),
                     text_color=self.color("text")).pack()
        ctk.CTkLabel(window, text=student["email"], font=(FONT, 12),
                     text_color=self.color("secondary")).pack()
        info = ctk.CTkFrame(window, fg_color=self.color("card"), corner_radius=16)
        info.pack(fill="x", padx=24, pady=16)
        rows = (
            ("👥 Тобы", student["group"] or "—"),
            ("💼 Мамандығы", student["major"] or "—"),
            ("⭐ Орташа балл", f"{student['average']:g} ({letter_grade(student['average'])['letter']})"
             if student["subjects"] else "—"),
            ("🎓 GPA", f"{student['gpa']:.2f}"),
            ("📚 Пәндер саны", str(student["subjects"])),
            ("⚡ Деңгей / XP", f"Level {student['level']} • {student['xp']} XP"),
            ("✅ Тапсырмалар", f"{student['tasks_done']} / {student['tasks_total']}"),
            ("🏆 Жетістіктер", str(student["achievements"])),
            ("📅 Тіркелген", str(student["created_at"] or "—")[:10]),
        )
        for title, value in rows:
            line = ctk.CTkFrame(info, fg_color="transparent")
            line.pack(fill="x", padx=16, pady=3)
            ctk.CTkLabel(line, text=title, font=(FONT, 12),
                         text_color=self.color("secondary")).pack(side="left")
            ctk.CTkLabel(line, text=value, font=(FONT, 12, "bold"), wraplength=220,
                         text_color=self.color("text")).pack(side="right")
        ctk.CTkButton(window, text="Жабу", width=140, fg_color=self.color("primary"),
                      hover_color=self.color("primary_dark"),
                      command=window.destroy).pack(pady=(0, 18))

    def on_student_search(self, _event):
        self.student_search = self.student_search_entry.get().strip().lower()
        self.render_students_list()

    def on_student_sort(self, value):
        self.student_sort = value
        self.render_students_list()

    def on_toggle_students_demo(self):
        self.students_include_demo = self.students_demo_var.get()
        self.render_students_list()

    def on_export_students(self):
        try:
            path = export_students_csv(self.students_include_demo)
        except OSError as error:
            messagebox.showerror("Smart Student", f"Файл сақталмады: {error}")
            return
        self.show_toast(f"📤 Тізім сақталды: data/exports/{path.name}")

    # ------------------- СТУДЕНТ ТУРАЛЫ (PIN-мен қорғалған бет) -------------------

    def show_profile_page(self):
        if not self.profile_unlocked:
            self.show_profile_lock()
            return
        self._pin_buffer = None
        profile = load_profile()
        student = load_student()
        self.profile_inputs = {}

        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        # --- тақырып және әрекеттер ---
        header = ctk.CTkFrame(page, fg_color="transparent")
        header.pack(fill="x", padx=25, pady=(20, 2))
        header.grid_columnconfigure(0, weight=1)
        title_box = ctk.CTkFrame(header, fg_color="transparent")
        title_box.grid(row=0, column=0, sticky="w")
        title_row = ctk.CTkFrame(title_box, fg_color="transparent")
        title_row.pack(anchor="w")
        ctk.CTkLabel(title_row, text="🪪 Студент туралы", font=(FONT, 24, "bold"),
                     text_color=self.color("text")).pack(side="left")
        self.profile_lock_label = self.make_chip(title_row, "🔓 Авто-бұғат 3:00",
                                                 self.color("card_mint"), self.color("success"))
        self.profile_lock_label.pack(side="left", padx=14)
        ctk.CTkLabel(title_box, text="Жеке деректер • құжаттар • отбасы • оқу • үлгерім",
                     font=(FONT, 13), text_color=self.color("secondary")).pack(anchor="w")

        actions = ctk.CTkFrame(header, fg_color="transparent")
        actions.grid(row=0, column=1, sticky="e")
        if self.profile_edit:
            ctk.CTkButton(actions, text="Болдырмау", width=110, height=40, fg_color="transparent",
                          border_width=2, border_color=self.color("track"),
                          text_color=self.color("secondary"), hover_color=self.color("hover"),
                          command=self.on_cancel_profile_edit).pack(side="left", padx=(0, 8))
            ctk.CTkButton(actions, text="💾 Сақтау", width=130, height=40,
                          fg_color=self.color("success"), hover_color="#0E8A66",
                          command=self.on_save_profile).pack(side="left")
        else:
            ctk.CTkButton(actions, text="🔑 PIN", width=84, height=40, fg_color="transparent",
                          border_width=2, border_color=self.color("track"),
                          text_color=self.color("secondary"), hover_color=self.color("hover"),
                          command=self.open_pin_dialog).pack(side="left", padx=(0, 8))
            ctk.CTkButton(actions, text="🔒 Бұғаттау", width=120, height=40, fg_color="transparent",
                          border_width=2, border_color=self.color("track"),
                          text_color=self.color("secondary"), hover_color=self.color("hover"),
                          command=self.on_lock_profile).pack(side="left", padx=(0, 8))
            ctk.CTkButton(actions, text="✏ Өңдеу", width=120, height=40,
                          fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                          command=self.on_edit_profile).pack(side="left")

        if profile.get("is_sample"):
            note = ctk.CTkFrame(page, fg_color=self.color("card_peach"), corner_radius=14)
            note.pack(fill="x", padx=25, pady=(10, 0))
            ctk.CTkLabel(note, text="ℹ Бұл — үлгі деректер. «✏ Өңдеу» арқылы өз мәліметтеріңізбен "
                                    "ауыстырыңыз; сақтағаннан кейін белгі жоғалады.",
                         font=(FONT, 12), text_color=self.color("warning")).pack(
                             anchor="w", padx=16, pady=10)

        self.build_profile_hero(page, profile, student)
        self.build_profile_academic(page, student)

        columns = ctk.CTkFrame(page, fg_color="transparent")
        columns.pack(fill="x", padx=19, pady=(0, 22))
        columns.grid_columnconfigure((0, 1), weight=1, uniform="profile_columns")
        holders = []
        for index in range(2):
            holder = ctk.CTkFrame(columns, fg_color="transparent")
            holder.grid(row=0, column=index, sticky="new")
            holders.append(holder)
        for section in PROFILE_SECTIONS:
            self.build_profile_section(holders[section["column"]], section, profile)

        self._cancel_profile_timer()
        self._profile_timer = self.after(1000, self._profile_tick)

    def build_profile_hero(self, page, profile, student):
        """Күлгін «жеке куәлік» картасы: аватар, толық аты, негізгі белгілер және көрсеткіштер."""
        full_name = " ".join(part for part in (profile.get("last_name"), profile.get("first_name"),
                                               profile.get("patronymic")) if part) \
            or student.get("name", "Студент")
        hero = ctk.CTkFrame(page, fg_color=self.color("primary"), corner_radius=24,
                            border_width=0)
        hero.pack(fill="x", padx=25, pady=(12, 8))
        hero.grid_columnconfigure(1, weight=1)

        self.make_avatar(hero, f"{profile.get('first_name', '')} {profile.get('last_name', '')}",
                         size=96, fg_color="#FFFFFF", text_color=self.color("primary")).grid(
                             row=0, column=0, rowspan=2, padx=(26, 20), pady=22)
        info = ctk.CTkFrame(hero, fg_color="transparent")
        info.grid(row=0, column=1, sticky="sw", pady=(22, 0))
        name_label = ctk.CTkLabel(info, text=full_name, font=(FONT, 22, "bold"),
                                  text_color="#FFFFFF", anchor="w", justify="left",
                                  wraplength=520)
        name_label.pack(anchor="w")
        course = profile.get("course", "")
        subtitle = "  •  ".join(part for part in (profile.get("major"), profile.get("group"),
                                                    course) if part)
        subtitle_label = ctk.CTkLabel(info, text=subtitle or "—", font=(FONT, 13),
                                      text_color="#E4E0FF", anchor="w", justify="left",
                                      wraplength=520)
        subtitle_label.pack(anchor="w", pady=(2, 0))

        chips = ctk.CTkFrame(hero, fg_color="transparent")
        chips.grid(row=1, column=1, sticky="new", pady=(8, 22))
        age = compute_age(profile.get("birth_date"))
        gender_icon = {"Ер": "👨", "Әйел": "👩"}.get(profile.get("gender"), "🧑")
        for texts in ((f"{gender_icon} {profile.get('gender', '—')}",
                       f"🎂 {age} жас" if age is not None else "🎂 —",
                       f"📍 {profile.get('city', '—')}"),
                      (f"🌍 {profile.get('citizenship', '—')}",
                       f"🪪 {profile.get('student_card', '—')}")):
            chip_row = ctk.CTkFrame(chips, fg_color="transparent")
            chip_row.pack(anchor="w", pady=2)
            for text in texts:
                self.make_chip(chip_row, text, "#FFFFFF", self.color("primary")).pack(
                    side="left", padx=(0, 6))

        stats = ctk.CTkFrame(hero, fg_color="transparent")
        stats.grid(row=0, column=2, rowspan=2, padx=(10, 24), pady=18)
        level = get_level_info()
        average = calculate_average_score()
        for index, (value, caption) in enumerate((
                (f"{average:g}", "⭐ Орташа балл"), (f"{calculate_gpa():.2f}", "🎓 GPA"),
                (f"Lv {level['level']}", "⚡ Деңгей"))):
            tile = ctk.CTkFrame(stats, fg_color=self.color("primary_dark"), corner_radius=16,
                                border_width=0)
            tile.grid(row=0, column=index, padx=5)
            ctk.CTkLabel(tile, text=value, font=(FONT, 20, "bold"),
                         text_color="#FFFFFF").pack(padx=18, pady=(12, 0))
            ctk.CTkLabel(tile, text=caption, font=(FONT, 11),
                         text_color="#D9D4FF").pack(padx=14, pady=(0, 12))

        def adapt(event):
            """Тар терезеде көрсеткіштер астына түседі, ат оқылатындай орын қалады."""
            try:
                scale = hero._get_widget_scaling()
                narrow = event.width / scale < 960
                if narrow == getattr(hero, "_narrow", None):
                    return
                hero._narrow = narrow
                if narrow:
                    stats.grid_configure(row=2, column=0, columnspan=3, rowspan=1, sticky="w",
                                         padx=26, pady=(0, 20))
                else:
                    stats.grid_configure(row=0, column=2, columnspan=1, rowspan=2, sticky="",
                                         padx=(10, 24), pady=18)
                wrap = max(int(event.width / scale) - (190 if narrow else 590), 160)
                name_label.configure(wraplength=wrap)
                subtitle_label.configure(wraplength=wrap)
            except tk.TclError:
                pass
        hero.bind("<Configure>", adapt, add="+")


    def build_profile_academic(self, page, student):
        """Жалпы үлгерім мен сабақтардың қысқаша есебі (дерекқордан нақты уақытта есептеледі)."""
        scores = student.get("scores", {})
        average = calculate_average_score()
        tasks = load_tasks()
        done = sum(1 for task in tasks if task.get("completed"))
        days = load_lessons().get("days", {})
        total_lessons = sum(len(day) for day in days.values())
        subjects = {lesson.get("subject", "") for day in days.values() for lesson in day}

        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20)
        card.pack(fill="x", padx=25, pady=(0, 8))
        top = ctk.CTkFrame(card, fg_color="transparent")
        top.pack(fill="x", padx=20, pady=(16, 6))
        ctk.CTkLabel(top, text="📈 Жалпы үлгерім және сабақтар", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(side="left")
        ctk.CTkButton(top, text="Транскрипт →", width=130, height=32, fg_color="transparent",
                      text_color=self.color("primary"), hover_color=self.color("hover"),
                      command=lambda: self.switch_page("progress")).pack(side="right")

        tiles = ctk.CTkFrame(card, fg_color="transparent")
        tiles.pack(fill="x", padx=14)
        tiles.grid_columnconfigure((0, 1, 2, 3), weight=1, uniform="academic")
        grade = letter_grade(average)
        level_key = score_level(average) if scores else "secondary"
        percent = round(done / len(tasks) * 100) if tasks else 0
        for column, (icon, title, value, caption, color_key, bg_key) in enumerate((
                ("⭐", "Орташа балл", f"{average:g}", score_verdict(average) if scores
                 else "Баға жоқ", level_key, "card_mint"),
                ("🎓", "GPA (4.0)", f"{calculate_gpa():.2f}",
                 f"{grade['letter']} • {grade['traditional']}" if scores else "—", "primary",
                 "card_blue"),
                ("✅", "Тапсырмалар", f"{done}/{len(tasks)}", f"{percent}% орындалды", "success",
                 "card_mint"),
                ("📚", "Сабақ / апта", str(total_lessons), f"{len(subjects)} пән", "warning",
                 "card_peach"))):
            tile = ctk.CTkFrame(tiles, fg_color=self.color(bg_key), corner_radius=16)
            tile.grid(row=0, column=column, sticky="nsew", padx=6, pady=4)
            ctk.CTkLabel(tile, text=f"{icon} {title}", font=(FONT, 12),
                         text_color=self.color("secondary")).pack(anchor="w", padx=16, pady=(12, 0))
            ctk.CTkLabel(tile, text=value, font=(FONT, 26, "bold"),
                         text_color=self.color(color_key)).pack(anchor="w", padx=16)
            caption_label = ctk.CTkLabel(tile, text=caption, font=(FONT, 11),
                                         text_color=self.color("secondary"), justify="left",
                                         wraplength=160)
            caption_label.pack(anchor="w", padx=16, pady=(0, 12))
            self.auto_wrap(caption_label, tile, pad=32)

        lower = ctk.CTkFrame(card, fg_color="transparent")
        lower.pack(fill="x", padx=20, pady=(8, 16))
        lower.grid_columnconfigure(0, weight=3, uniform="academic_lower")
        lower.grid_columnconfigure(1, weight=2, uniform="academic_lower")

        best = ctk.CTkFrame(lower, fg_color="transparent")
        best.grid(row=0, column=0, sticky="new", padx=(0, 16))
        ctk.CTkLabel(best, text="🏆 Үздік пәндер", font=(FONT, 13, "bold"),
                     text_color=self.color("text")).pack(anchor="w", pady=(0, 4))
        ranked = sorted(scores.items(), key=lambda item: -item[1])[:5]
        if not ranked:
            ctk.CTkLabel(best, text="Бағалар енгізілмеген.", font=(FONT, 12),
                         text_color=self.color("secondary")).pack(anchor="w")
        for subject, score in ranked:
            line = ctk.CTkFrame(best, fg_color="transparent")
            line.pack(fill="x", pady=2)
            line.grid_columnconfigure(1, weight=1)
            name = ctk.CTkLabel(line, text=subject, font=(FONT, 12), anchor="w", width=230,
                                text_color=self.color("text"), wraplength=230, justify="left")
            name.grid(row=0, column=0, sticky="w")
            bar = ctk.CTkProgressBar(line, height=9, fg_color=self.color("track"),
                                     progress_color=self.color(score_level(score)))
            bar.grid(row=0, column=1, sticky="ew", padx=10)
            self.fill_bar(bar, score / 100)
            ctk.CTkLabel(line, text=f"{score:g}", font=(FONT, 12, "bold"), width=40,
                         text_color=self.color(score_level(score))).grid(row=0, column=2)

        week = ctk.CTkFrame(lower, fg_color="transparent")
        week.grid(row=0, column=1, sticky="new")
        ctk.CTkLabel(week, text="📅 Апталық жүктеме", font=(FONT, 13, "bold"),
                     text_color=self.color("text")).pack(anchor="w", pady=(0, 6))
        chips = ctk.CTkFrame(week, fg_color="transparent")
        chips.pack(anchor="w")
        for names in (KZ_WEEKDAYS[:4], KZ_WEEKDAYS[4:]):
            chip_row = ctk.CTkFrame(chips, fg_color="transparent")
            chip_row.pack(anchor="w", pady=2)
            for day_name in names:
                count = len(days.get(day_name, []))
                self.make_chip(chip_row, f"{day_name[:2]} {count}",
                               self.color("light_blue" if count else "track"),
                               self.color("primary" if count else "secondary")).pack(
                                   side="left", padx=(0, 6))

    def build_profile_section(self, parent, section, profile):
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=20)
        card.pack(fill="x", padx=6, pady=6)
        head = ctk.CTkFrame(card, fg_color="transparent")
        head.pack(fill="x", padx=18, pady=(16, 6))
        ctk.CTkLabel(head, text=section["icon"], width=40, height=40, corner_radius=12,
                     fg_color=self.color("light_blue"), font=(FONT, 18)).pack(side="left")
        ctk.CTkLabel(head, text=section["title"], font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(side="left", padx=12)

        fields = section["fields"]
        for index, (key, label, kind, choices) in enumerate(fields):
            self.build_profile_row(card, key, label, kind, choices, profile)
            if index < len(fields) - 1:
                tk.Frame(card, height=1, background=self.color("border")).pack(
                    fill="x", padx=18)
        ctk.CTkFrame(card, fg_color="transparent", height=8).pack()

    def build_profile_row(self, card, key, label, kind, choices, profile):
        row = ctk.CTkFrame(card, fg_color="transparent")
        row.pack(fill="x", padx=18, pady=5)
        row.grid_columnconfigure(1, weight=1)
        ctk.CTkLabel(row, text=label, font=(FONT, 12), text_color=self.color("secondary"),
                     width=150, anchor="w", justify="left", wraplength=150).grid(
                         row=0, column=0, sticky="nw", padx=(0, 10), pady=(4, 0))
        value = profile.get(key, "")

        if kind in COMPUTED_KINDS:
            age = compute_age(profile.get("birth_date"))
            text = (f"{age} жас" if age is not None else "—") if kind == "age" \
                else current_user_email()
            ctk.CTkLabel(row, text=text, font=(FONT, 13, "bold"), anchor="w",
                         text_color=self.color("text")).grid(row=0, column=1, sticky="w",
                                                            pady=(4, 0))
            return

        if self.profile_edit:
            if kind == "choice":
                widget = ctk.CTkOptionMenu(
                    row, values=list(choices), height=32, dynamic_resizing=False, anchor="w",
                    fg_color=self.color("light_blue"), button_color=self.color("primary"),
                    button_hover_color=self.color("primary_dark"), text_color=self.color("text"))
                widget.set(value or choices[0])
            else:
                widget = ctk.CTkEntry(
                    row, height=32, font=(FONT, 13), fg_color=self.color("bg"),
                    border_color=self.color("track"), text_color=self.color("text"),
                    placeholder_text="12.04.2005" if kind == "date" else None)
                shown = format_short_date(value) if kind == "date" and value else value
                if shown:
                    widget.insert(0, shown)
            widget.grid(row=0, column=1, sticky="ew")
            self.profile_inputs[key] = widget
            return

        masked = kind in MASKED_KINDS and key not in self.profile_reveal
        text = mask_value(value) if masked else display_value(kind, value)
        value_label = ctk.CTkLabel(row, text=text, font=(FONT, 13, "bold"), anchor="w",
                                   justify="left", text_color=self.color("text"), wraplength=240)
        value_label.grid(row=0, column=1, sticky="w", pady=(4, 0))
        self.auto_wrap(value_label, row, pad=200)
        if kind in MASKED_KINDS and value:
            ctk.CTkButton(row, text="🙈" if not masked else "👁", width=34, height=28,
                          fg_color="transparent", hover_color=self.color("hover"),
                          text_color=self.color("secondary"),
                          command=lambda: self.on_toggle_reveal(key)).grid(
                              row=0, column=2, padx=(6, 0))

    def on_toggle_reveal(self, key):
        self.profile_reveal.symmetric_difference_update({key})
        self.refresh_dashboard()

    def on_edit_profile(self):
        self.profile_edit = True
        self.refresh_dashboard()

    def on_cancel_profile_edit(self):
        self.profile_edit = False
        self.refresh_dashboard()

    def on_save_profile(self):
        raw = {}
        for key, widget in self.profile_inputs.items():
            raw[key] = widget.get()
        clean, errors = validate_profile(raw)
        for key, widget in self.profile_inputs.items():
            if isinstance(widget, ctk.CTkEntry):
                widget.configure(border_color=self.color("danger" if key in errors else "track"))
        if errors:
            messagebox.showwarning("Smart Student", "\n".join(errors.values()))
            return
        update_profile(clean)
        self.profile_edit = False
        self.profile_reveal = set()
        self.rebuild_ui()  # аты/тобы өзгерсе, бүйір мәзірдегі профиль де жаңарады
        self.show_toast("✅ Жеке деректер сақталды")

    def on_lock_profile(self):
        self.lock_profile()
        self.switch_page("profile")

    # --- қауіпсіздік: PIN бұғаты, авто-бұғат ---

    def lock_profile(self):
        self.profile_unlocked = False
        self.profile_edit = False
        self.profile_reveal = set()
        self._cancel_profile_timer()

    def _cancel_profile_timer(self):
        if self._profile_timer is not None:
            try:
                self.after_cancel(self._profile_timer)
            except (tk.TclError, ValueError):
                pass
            self._profile_timer = None
        if self._pin_lock_job is not None:
            try:
                self.after_cancel(self._pin_lock_job)
            except (tk.TclError, ValueError):
                pass
            self._pin_lock_job = None

    def _touch_profile(self, _event=None):
        """Белсенділік болса, авто-бұғат санағышы қайта басталады."""
        if self.profile_unlocked and self.active_page == "profile":
            self.profile_deadline = time.monotonic() + AUTOLOCK_SECONDS

    def _profile_tick(self):
        self._profile_timer = None
        if self.active_page != "profile" or not self.profile_unlocked:
            return
        left = int(self.profile_deadline - time.monotonic())
        if left <= 0:
            self.lock_profile()
            self.switch_page("profile")
            self.show_toast("🔒 Қауіпсіздік үшін бет автоматты түрде бұғатталды")
            return
        try:
            if self.profile_lock_label is not None and self.profile_lock_label.winfo_exists():
                warn = left <= 30
                self.profile_lock_label.configure(
                    text=f"{'⏳' if warn else '🔓'} Авто-бұғат {left // 60}:{left % 60:02d}",
                    fg_color=self.color("card_peach" if warn else "card_mint"),
                    text_color=self.color("warning" if warn else "success"))
        except tk.TclError:
            return
        self._profile_timer = self.after(1000, self._profile_tick)

    def _on_key_event(self, event):
        self._touch_profile()
        if self._pin_buffer is None or self.active_page != "profile":
            return
        if event.char and event.char.isdigit():
            self._pin_press(event.char)
        elif event.keysym == "BackSpace":
            self._pin_press("⌫")
        elif event.keysym in ("Delete", "Escape"):
            self._pin_press("C")

    def show_profile_lock(self):
        """PIN енгізу экраны: нүктелер + цифр пернетақтасы."""
        status = pin_status()
        self._pin_buffer = ""
        self._pin_busy = False
        self._pin_locked_until = 0.0
        self._pin_dots, self._pin_keys = [], []
        self._pin_message = None

        holder = ctk.CTkFrame(self.content_frame, fg_color="transparent")
        holder.pack(fill="both", expand=True)
        card = ctk.CTkFrame(holder, fg_color=self.color("card"), corner_radius=28)
        card.place(relx=.5, rely=.47, anchor="center")
        self._pin_card = card

        badge = ctk.CTkFrame(card, width=72, height=72, corner_radius=36,
                             fg_color=self.color("light_blue"))
        badge.pack(padx=70, pady=(24, 8))
        ctk.CTkLabel(badge, text="🔐", font=(FONT, 30), fg_color="transparent").place(
            relx=.5, rely=.5, anchor="center")
        ctk.CTkLabel(card, text="Қорғалған бөлім", font=(FONT, 22, "bold"),
                     text_color=self.color("text")).pack()

        if not status["has_pin"]:
            self._pin_buffer = None  # пернетақта өшірулі: әуелі PIN орнату керек
            intro = ctk.CTkLabel(
                card, text="Бұл бетте жеке деректеріңіз сақталады: ЖСН, мекенжай, құжаттар, "
                           "отбасы.\nҚорғау үшін алдымен өзіңіздің PIN-кодыңызды орнатыңыз.",
                font=(FONT, 12), text_color=self.color("secondary"), justify="center",
                wraplength=330)
            intro.pack(padx=34, pady=(6, 16))
            ctk.CTkButton(card, text="🔑  PIN-код орнату", width=260, height=46,
                          font=(FONT, 14, "bold"), fg_color=self.color("primary"),
                          hover_color=self.color("primary_dark"),
                          command=lambda: self.open_pin_dialog(self.unlock_profile)).pack(
                              pady=(0, 30))
            return

        ctk.CTkLabel(card, text=f"Жеке деректерді көру үшін {PIN_LENGTH} таңбалы PIN енгізіңіз",
                     font=(FONT, 12), text_color=self.color("secondary"),
                     wraplength=300).pack(padx=34, pady=(4, 12))
        dots = ctk.CTkFrame(card, fg_color="transparent")
        dots.pack()
        for _ in range(PIN_LENGTH):
            dot = ctk.CTkLabel(dots, text="○", font=(FONT, 26), width=34,
                               text_color=self.color("secondary"))
            dot.pack(side="left", padx=4)
            self._pin_dots.append(dot)
        self._pin_message = ctk.CTkLabel(card, text=" ", font=(FONT, 12, "bold"), height=22,
                                         text_color=self.color("danger"), wraplength=300)
        self._pin_message.pack(pady=(6, 2))

        pad = ctk.CTkFrame(card, fg_color="transparent")
        pad.pack(padx=40, pady=(2, 8))
        for index, key in enumerate("123456789C0⌫"):
            button = ctk.CTkButton(
                pad, text=key, width=68, height=48, corner_radius=24,
                font=(FONT, 18, "bold"),
                fg_color=self.color("light_blue") if key.isdigit() else "transparent",
                text_color=self.color("text") if key.isdigit() else self.color("secondary"),
                hover_color=self.color("hover"),
                command=lambda value=key: self._pin_press(value))
            button.grid(row=index // 3, column=index % 3, padx=7, pady=4)
            self._pin_keys.append(button)

        ctk.CTkButton(card, text="PIN-ді ұмыттым / өзгерту", height=30, width=220,
                      fg_color="transparent", text_color=self.color("primary"),
                      hover_color=self.color("hover"), font=(FONT, 12),
                      command=lambda: self.open_pin_dialog(self.unlock_profile)).pack()
        footer = "🔐 PIN хэштелген түрде сақталады • 5 қатеден кейін уақытша бұғатталады"
        if is_demo_user():
            footer = f"✨ Демо режим: PIN — {DEMO_PIN}"
        ctk.CTkLabel(card, text=footer, font=(FONT, 11), text_color=self.color("secondary"),
                     wraplength=320).pack(padx=30, pady=(6, 20))

        if status["locked_for"] > 0:
            self._pin_lock_countdown(time.monotonic() + status["locked_for"])

    def _update_pin_dots(self):
        for index, dot in enumerate(self._pin_dots):
            filled = index < len(self._pin_buffer)
            dot.configure(text="●" if filled else "○",
                          text_color=self.color("primary" if filled else "secondary"))

    def _pin_say(self, text, ok=False):
        try:
            if self._pin_message is not None and self._pin_message.winfo_exists():
                self._pin_message.configure(
                    text=text or " ", text_color=self.color("success" if ok else "danger"))
        except tk.TclError:
            pass

    def _pin_press(self, key):
        if self._pin_buffer is None or self._pin_busy or not self._pin_dots:
            return
        if time.monotonic() < self._pin_locked_until:
            return  # бұғат кезінде пернетақтадан да енгізуге болмайды
        if key == "C":
            self._pin_buffer = ""
        elif key == "⌫":
            self._pin_buffer = self._pin_buffer[:-1]
        elif key.isdigit() and len(self._pin_buffer) < PIN_LENGTH:
            self._pin_buffer += key
        self._pin_say("")
        self._update_pin_dots()
        if len(self._pin_buffer) == PIN_LENGTH:
            self._pin_busy = True
            self.after(140, self._submit_pin)

    def _submit_pin(self):
        if self._pin_buffer is None:
            return
        pin, self._pin_buffer = self._pin_buffer, ""
        try:
            ok = verify_pin(pin)
        except PinLockedError as error:
            self._pin_busy = False
            self._update_pin_dots()
            self._pin_shake()
            self._pin_lock_countdown(time.monotonic() + error.seconds)
            return
        self._pin_busy = False
        if ok:
            self.unlock_profile()
            return
        self._update_pin_dots()
        self._pin_shake()
        left = pin_status()["attempts_left"]
        self._pin_say(f"❌ PIN қате. Қалған әрекет: {left}")

    def _pin_lock_countdown(self, until):
        """Көп қате енгізілсе, пернетақта уақытша өшіріліп, санақ көрсетіледі."""
        if self._pin_buffer is None:
            return
        if self._pin_lock_job is not None:
            try:
                self.after_cancel(self._pin_lock_job)
            except (tk.TclError, ValueError):
                pass
            self._pin_lock_job = None
        self._pin_locked_until = until
        left = int(until - time.monotonic()) + 1
        locked = left > 0 and until - time.monotonic() > 0
        for button in self._pin_keys:
            try:
                button.configure(state="disabled" if locked else "normal")
            except tk.TclError:
                return
        if not locked:
            self._pin_say("")
            return
        self._pin_say(f"⏳ Көп қате. {left} секундтан кейін қайталаңыз")
        self._pin_lock_job = self.after(500, self._pin_lock_countdown, until)

    def _pin_shake(self, step=0):
        offsets = (14, -14, 10, -10, 6, -6, 3, -3, 0)
        try:
            self._pin_card.place_configure(x=offsets[step])
        except (tk.TclError, AttributeError):
            return
        if step < len(offsets) - 1:
            self.after(28, self._pin_shake, step + 1)

    def unlock_profile(self):
        self.profile_unlocked = True
        self._pin_buffer = None
        self.profile_deadline = time.monotonic() + AUTOLOCK_SECONDS
        self.switch_page("profile")
        self.show_toast("🔓 Қолжетімділік ашылды")

    def open_pin_dialog(self, on_success=None):
        """PIN орнату/өзгерту: нақты аккаунтта қосымша аккаунт құпиясөзі сұралады."""
        demo = is_demo_user()
        window = ctk.CTkToplevel(self)
        window.title("PIN-код")
        window.geometry(f"400x{400 if demo else 480}")
        window.resizable(False, False)
        window.configure(fg_color=self.color("bg"))
        window.transient(self)
        window.after(150, lambda: (window.lift(), window.focus_force(), window.grab_set()))

        ctk.CTkLabel(window, text="🔑 PIN-код орнату", font=(FONT, 20, "bold"),
                     text_color=self.color("text")).pack(pady=(24, 4))
        ctk.CTkLabel(window, text=f"PIN дәл {PIN_LENGTH} саннан тұрады (1111, 1234 сияқты оңай "
                                  "кодтарға болмайды)." + ("" if demo else
                     "\nҚауіпсіздік үшін аккаунт құпиясөзі сұралады."),
                     font=(FONT, 12), text_color=self.color("secondary"), wraplength=330,
                     justify="center").pack(padx=24)

        def field(label, secret=True, digits=False):
            ctk.CTkLabel(window, text=label, font=(FONT, 11, "bold"),
                         text_color=self.color("secondary")).pack(anchor="w", padx=36,
                                                                  pady=(14, 2))
            entry = ctk.CTkEntry(window, height=40, width=328, show="•" if secret else None,
                                 fg_color=self.color("card"), text_color=self.color("text"),
                                 border_color=self.color("track"))
            entry.pack()
            if digits:
                def clean(_event, box=entry):
                    value = "".join(ch for ch in box.get() if ch.isdigit())[:PIN_LENGTH]
                    if value != box.get():
                        box.delete(0, "end")
                        box.insert(0, value)
                entry.bind("<KeyRelease>", clean)
            return entry

        password = None if demo else field("Аккаунт құпиясөзі")
        new_pin = field("Жаңа PIN", digits=True)
        repeat = field("PIN-ді қайталаңыз", digits=True)
        error = ctk.CTkLabel(window, text="", font=(FONT, 12, "bold"),
                             text_color=self.color("danger"), wraplength=330)
        error.pack(pady=(10, 0))

        def submit(_event=None):
            if new_pin.get() != repeat.get():
                error.configure(text="⚠ PIN-дер сәйкес келмейді.")
                return
            try:
                set_pin(new_pin.get(), password.get() if password is not None else None)
            except ValueError as problem:
                error.configure(text=f"⚠ {problem}")
                return
            window.destroy()
            self.show_toast("🔑 PIN-код сақталды")
            if on_success is not None:
                on_success()

        ctk.CTkButton(window, text="💾 Сақтау", width=328, height=44, font=(FONT, 14, "bold"),
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=submit).pack(pady=(10, 0))
        window.bind("<Return>", submit)

    # ------------------- БАПТАУЛАР БЕТІ -------------------

    def show_settings_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)

        ctk.CTkLabel(
            page, text="⚙ Баптаулар",
            font=(FONT, 24, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=25, pady=(20, 4))

        student = load_student()
        settings = load_settings()

        # --- профиль ---
        profile_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        profile_card.pack(fill="x", padx=25, pady=(12, 8))

        ctk.CTkLabel(
            profile_card, text="Профиль",
            font=(FONT, 16, "bold"), text_color=self.color("text"),
        ).pack(anchor="w", padx=20, pady=(16, 8))

        self.settings_name_entry = self.create_settings_field(profile_card, "Аты-жөні", student.get("name", ""))
        self.settings_group_entry = self.create_settings_field(profile_card, "Тобы", student.get("group", ""))
        self.settings_major_entry = self.create_settings_field(profile_card, "Мамандығы", student.get("major", ""))
        account_text = "Демо режим — өзгерістер келесі демо кіруде жаңарады" if is_demo_user() \
            else f"Аккаунт: {current_user_email()}"
        ctk.CTkLabel(profile_card, text=account_text,
                     font=(FONT, 12), text_color=self.color("secondary")).pack(
                         anchor="w", padx=20, pady=(5, 15))

        # --- тақырып: таңдау бірден сақталып, қолданылады ---
        theme_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        theme_card.pack(fill="x", padx=25, pady=8)
        theme_row = ctk.CTkFrame(theme_card, fg_color="transparent")
        theme_row.pack(fill="x", padx=20, pady=16)
        ctk.CTkLabel(
            theme_row, text="Тақырып", font=(FONT, 13), text_color=self.color("secondary"),
        ).pack(side="left")

        self.theme_option = ctk.CTkSegmentedButton(
            theme_row, values=["Light", "Dark", "System"], width=285, height=36,
            font=(FONT, 12), fg_color=self.color("light_blue"),
            selected_color="#C9BAF5" if ctk.get_appearance_mode() == "Light"
            else self.color("primary"),
            selected_hover_color="#BAA8EE" if ctk.get_appearance_mode() == "Light"
            else self.color("primary_dark"),
            unselected_color=self.color("light_blue"),
            unselected_hover_color=self.color("hover"),
            text_color=self.color("text"), command=self.on_theme_change,
        )
        self.theme_option.set(settings.get("theme", "Light"))
        self.theme_option.pack(side="right")

        # --- интерфейс: масштаб және күндік мақсат (слайдерлер) ---
        interface_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        interface_card.pack(fill="x", padx=25, pady=8)
        ctk.CTkLabel(interface_card, text="🎨 Интерфейс", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=20, pady=(16, 0))
        self.build_preference_controls(interface_card, include_theme=False)

        ctk.CTkButton(
            page, text="💾 Сақтау", font=(FONT, 15, "bold"), width=200, height=46,
            corner_radius=14, fg_color=self.color("primary"),
            hover_color=self.color("primary_dark"),
            command=self.on_save_settings,
        ).pack(anchor="w", padx=25, pady=(16, 8))

        data_card = ctk.CTkFrame(page, fg_color=self.color("card_blue"), corner_radius=16)
        data_card.pack(fill="x", padx=25, pady=(8, 12))
        ctk.CTkLabel(data_card, text="📄 Оқылатын деректер файлы (студенттер тізімі де бар)",
                     font=(FONT, 15, "bold"), text_color=self.color("text")).pack(
                         anchor="w", padx=20, pady=(14, 3))
        ctk.CTkLabel(data_card, text="student.json: студенттердің қысқаша тізімі (пошта, топ, орташа балл, XP). "
                                     "Бағалар мен жеке деректер онда жоқ — олар дерекқорда шифрланған.",
                     font=(FONT, 12), text_color=self.color("secondary"), wraplength=900,
                     justify="left").pack(anchor="w", padx=20)
        ctk.CTkButton(data_card, text="Файлды ашу", width=150,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=self.open_student_json).pack(anchor="w", padx=20, pady=(10, 15))

        self.build_security_card(page)

        if is_demo_user():
            return

        password_card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        password_card.pack(fill="x", padx=25, pady=(8, 20))
        ctk.CTkLabel(password_card, text="Құпиясөзді өзгерту", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(anchor="w", padx=20, pady=(16, 8))
        self.current_password_entry = self.create_settings_field(
            password_card, "Қазіргі", "", secret=True)
        self.new_password_entry = self.create_settings_field(
            password_card, "Жаңа", "", secret=True)
        self.repeat_password_entry = self.create_settings_field(
            password_card, "Қайталау", "", secret=True)
        self.settings_show_password = ctk.BooleanVar(value=False)
        ctk.CTkCheckBox(password_card, text="Құпиясөзді көрсету",
                        variable=self.settings_show_password,
                        command=self.toggle_settings_password).pack(anchor="w", padx=20, pady=8)
        ctk.CTkButton(password_card, text="Құпиясөзді жаңарту", width=200,
                      command=self.on_change_password).pack(anchor="w", padx=20, pady=(4, 16))

    def build_security_card(self, page):
        """Дерекқордың бары, шифрланғаны және қорғау тәсілдері туралы көрнекі есеп."""
        info = database_overview()
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18)
        card.pack(fill="x", padx=25, pady=(8, 12))

        head = ctk.CTkFrame(card, fg_color="transparent")
        head.pack(fill="x", padx=20, pady=(16, 2))
        ctk.CTkLabel(head, text="🛡 Деректер қоры және қауіпсіздік", font=(FONT, 16, "bold"),
                     text_color=self.color("text")).pack(side="left")
        all_encrypted = info["documents"] and info["encrypted"] == info["documents"]
        self.make_chip(head, f"🔐 {info['cipher']}",
                       self.color("card_mint" if all_encrypted else "card_peach"),
                       self.color("success" if all_encrypted else "warning")).pack(
                           side="left", padx=12)
        ctk.CTkLabel(card, text="Студенттердің барлық деректері (профиль, бағалар, тапсырмалар, кесте) "
                                "SQLite дерекқорында шифрланып сақталады.",
                     font=(FONT, 12), text_color=self.color("secondary"), wraplength=900,
                     justify="left").pack(anchor="w", padx=20, pady=(0, 8))

        tiles = ctk.CTkFrame(card, fg_color="transparent")
        tiles.pack(fill="x", padx=14)
        tiles.grid_columnconfigure((0, 1, 2), weight=1, uniform="security")
        items = (
            ("🗄", "Дерекқор файлы", f"{info['db_name']} • {info['db_size_kb']:g} KB", "card_blue"),
            ("👥", "Тіркелген студенттер", f"{info['students']} аккаунт", "card_mint"),
            ("📄", "Сақталған құжаттар", f"{info['documents']} жазба • {len(info['tables'])} кесте",
             "card_peach"),
            ("🔐", "Шифрланған жазбалар", f"{info['encrypted']} / {info['documents']}", "card_mint"),
            ("🔑", "Құпиясөз және PIN", f"PBKDF2-SHA256 • {info['pins']} PIN хэштелген", "card_blue"),
            ("💾", "Резервтік көшірмелер", f"{info['backups']} файл • кілт: {info['key_file']}",
             "card_peach"),
        )
        for index, (icon, title, value, bg_key) in enumerate(items):
            tile = ctk.CTkFrame(tiles, fg_color=self.color(bg_key), corner_radius=14)
            tile.grid(row=index // 3, column=index % 3, sticky="nsew", padx=6, pady=5)
            ctk.CTkLabel(tile, text=f"{icon} {title}", font=(FONT, 12),
                         text_color=self.color("secondary")).pack(anchor="w", padx=14, pady=(10, 0))
            value_label = ctk.CTkLabel(tile, text=value, font=(FONT, 13, "bold"), anchor="w",
                                       justify="left", text_color=self.color("text"),
                                       wraplength=240)
            value_label.pack(anchor="w", padx=14, pady=(0, 10))
            self.auto_wrap(value_label, tile, pad=28)

        toggle_text = "🙈 Жасыру" if self.security_cipher_visible else "👁 Шифрланған жазбаны көрсету"
        ctk.CTkButton(card, text=toggle_text, width=260, height=36,
                      fg_color=self.color("primary"), hover_color=self.color("primary_dark"),
                      command=self.on_toggle_cipher).pack(anchor="w", padx=20, pady=(8, 8))

        if self.security_cipher_visible:
            cipher, readable = encrypted_sample()
            boxes = ctk.CTkFrame(card, fg_color="transparent")
            boxes.pack(fill="x", padx=14, pady=(0, 6))
            boxes.grid_columnconfigure((0, 1), weight=1, uniform="cipher")
            for column, (title, body, color_key) in enumerate((
                    ("🗄 Дерекқорда (шифрланған)", f"{cipher[:150]}…\n[{len(cipher)} таңба]", "danger"),
                    ("🖥 Қолданбада (ашылған)", readable, "success"))):
                box = ctk.CTkFrame(boxes, fg_color=self.color("bg"), corner_radius=14)
                box.grid(row=0, column=column, sticky="nsew", padx=6)
                ctk.CTkLabel(box, text=title, font=(FONT, 12, "bold"),
                             text_color=self.color(color_key)).pack(anchor="w", padx=14,
                                                                    pady=(10, 2))
                code = ctk.CTkLabel(box, text=body, font=("Consolas", 11), anchor="nw",
                                    justify="left", text_color=self.color("text"),
                                    wraplength=380)
                code.pack(anchor="w", padx=14, pady=(0, 12))
                self.auto_wrap(code, box, pad=28)

        ctk.CTkLabel(card, text="Кілт data/vault.key файлында: оны дерекқордан бөлек резервтеңіз — "
                                "кілтсіз деректерді ашу мүмкін емес.",
                     font=(FONT, 11), text_color=self.color("secondary"), wraplength=900,
                     justify="left").pack(anchor="w", padx=20, pady=(2, 16))

    def on_toggle_cipher(self):
        self.security_cipher_visible = not self.security_cipher_visible
        self.refresh_dashboard()

    def create_settings_field(self, parent, label_text, value, secret=False):
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=20, pady=5)
        ctk.CTkLabel(
            row, text=label_text, font=(FONT, 13),
            text_color=self.color("secondary"), width=110, anchor="w",
        ).pack(side="left")
        entry = ctk.CTkEntry(
            row, width=300, height=36, font=(FONT, 13),
            fg_color=self.color("bg"), border_color=self.color("track"),
            show="*" if secret else None,
        )
        entry.pack(side="left", padx=10)
        entry.insert(0, value)
        return entry

    def open_student_json(self):
        path = PROJECT_ROOT / "data" / "student.json"
        try:
            os.startfile(str(path))
        except OSError as error:
            messagebox.showerror("Smart Student", f"Файл ашылмады: {error}")

    def toggle_settings_password(self):
        symbol = "" if self.settings_show_password.get() else "*"
        for entry in (self.current_password_entry, self.new_password_entry,
                      self.repeat_password_entry):
            entry.configure(show=symbol)

    def on_change_password(self):
        if self.new_password_entry.get() != self.repeat_password_entry.get():
            messagebox.showwarning("Smart Student", "Жаңа құпиясөздер сәйкес келмейді.")
            return
        try:
            change_password(self.current_password_entry.get(), self.new_password_entry.get())
        except ValueError as error:
            messagebox.showwarning("Smart Student", str(error))
            return
        for entry in (self.current_password_entry, self.new_password_entry,
                      self.repeat_password_entry):
            entry.delete(0, "end")
        self.show_toast("✅ Құпиясөз өзгертілді")

    def on_theme_change(self, theme):
        """Тақырыпты таңдаған сәтте сақтап, интерфейсті қайта салады."""
        pending_profile = (
            self.settings_name_entry.get(), self.settings_group_entry.get(),
            self.settings_major_entry.get(),
        )
        settings = load_settings()
        settings["theme"] = theme
        save_settings(settings)
        ctk.set_appearance_mode(theme)
        self.rebuild_ui()
        for entry, value in zip((self.settings_name_entry, self.settings_group_entry,
                                 self.settings_major_entry), pending_profile):
            entry.delete(0, "end")
            entry.insert(0, value)

    def on_save_settings(self):
        """Профильді SQLite-ке сақтап, тақырыпты қолданады."""
        name = self.settings_name_entry.get().strip()
        group = self.settings_group_entry.get().strip()
        major = self.settings_major_entry.get().strip()
        theme = self.theme_option.get()

        if not name:
            messagebox.showwarning("Smart Student", "Аты-жөнді енгізіңіз")
            return

        student = load_student()
        student["name"] = name
        student["group"] = group
        student["major"] = major
        save_student(student)

        lessons = load_lessons()
        lessons["group"] = group
        save_lessons(lessons)

        settings = load_settings()
        settings["theme"] = theme
        save_settings(settings)

        ctk.set_appearance_mode(theme)
        self.rebuild_ui()
        self.show_toast("✅ Өзгерістер сақталды")

    def rebuild_ui(self):
        """Тақырып немесе профиль өзгергенде бүкіл интерфейсті қайта салады."""
        self._leave_academic()
        for widget in self.winfo_children():
            widget.destroy()
        self.configure(fg_color=self.color("bg"))
        self.toast_label = None
        self.toast_after_id = None

        self.create_sidebar()
        self.content_frame = ctk.CTkFrame(self, fg_color="transparent")
        self.content_frame.grid(row=0, column=0, sticky="nsew")
        self.grid_rowconfigure(0, weight=1)
        self.grid_columnconfigure(0, weight=1)
        self.grid_columnconfigure(1, weight=0)
        self.switch_page(self.active_page)


if __name__ == "__main__":
    app = SmartStudentApp()
    app.mainloop()

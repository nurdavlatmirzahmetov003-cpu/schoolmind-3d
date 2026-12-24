"""Сынып ортасының беттері: оқу материалдары, оқытушымен байланыс, өтініштер, сынып бұрышы, олимпиада.

Деректер utils/classroom.py арқылы оқылады/жазылады (бәрі шифрланған). Бұл модуль тек интерфейс.
"""

import atexit
import os
import re
import shutil
import tempfile
import time
import tkinter as tk
from datetime import date, datetime, timedelta
from io import BytesIO
from pathlib import Path
from tkinter import filedialog, messagebox

from PIL import Image, UnidentifiedImageError

from utils import academics as ac
from utils import classroom as cr
from utils import data_manager as dm
from utils.academic_ui import GRADE_HEX, GRADE_TEXT
from utils.design import ctk
from utils.helpers import format_short_date

FONT = "Segoe UI"
HERO = "#181D42"
HERO_TEXT = "#C9C3FF"
GROUP_COLORS = {"А": "#6655E8", "Б": "#0E9F8E"}
GROUP_TINTS = {"А": ("#EEEBFF", "#252A52"), "Б": ("#E3F7F3", "#11302A")}
KIND_COLORS = dict(zip(cr.MATERIAL_KINDS, ("#EF4444", "#3B82F6", "#F97316", "#16A34A")))
STATUS_COLORS = {"new": "#6655E8", "progress": "#E8930C", "resolved": "#12A57A"}
DUTY_COLORS = {"Староста": ("#EAB308", "#3B2A00"), "Староста орынбасары": ("#F59E0B", "#3B2A00"),
               "Спорт секторы": ("#3B82F6", "#FFFFFF"), "Тазалық секторы": ("#16A34A", "#FFFFFF"),
               "Оқу секторы": ("#8B5CF6", "#FFFFFF"), "Мәдени сектор": ("#EC4899", "#FFFFFF")}
STATE_COLORS = {"active": "#EF4444", "upcoming": "#6655E8", "finished": "#12A57A"}
PODIUM = {1: ("#F5C542", 128), 2: ("#B8C0D0", 96), 3: ("#D9965B", 74)}
FILE_ICONS = {".pdf": "📕", ".docx": "📘", ".pptx": "📙", ".xlsx": "📗", ".txt": "📄", ".py": "🐍"}
INBOX_FILTERS = ("Барлығы", "🆕 Жаңа", "✉ Өтініштер", "⚠ Арыз-шағым", "✅ Шешілді")


def _size(size):
    return f"{size / 1024 / 1024:.1f} МБ" if size >= 1024 * 1024 else f"{max(1, size // 1024)} КБ"


def _stamp(value):
    try:
        return datetime.fromisoformat(value).strftime("%d.%m.%Y %H:%M")
    except (TypeError, ValueError):
        return str(value or "—")


def _clock(seconds):
    seconds = max(0, int(seconds))
    return f"{seconds // 60:02d}:{seconds % 60:02d}"


class ClassroomMixin:
    def _init_classroom(self):
        self._class_edit_id = None
        self._material_filter = "Барлығы"
        self._material_files = []
        self._material_images = []          # CTkImage сілтемелері сақталмаса, суреттер жоғалады
        self._inbox_filter = INBOX_FILTERS[0]
        self._olymp_session = None
        self._olymp_view = None             # ("board"|"review"|"result", мән)
        self._olymp_question_for = None
        self._classroom_tmp = None

    def _classroom_sign_out(self):
        """Олимпиада жүріп жатқанда шықса — белгіленген жауаптар тапсырылады."""
        session = getattr(self, "_olymp_session", None)
        if session:
            try:
                cr.submit_olympiad(session["paper"]["id"], session["answers"],
                                   time.monotonic() - session["started"])
            except (ValueError, PermissionError, RuntimeError):
                pass
        self._init_classroom()

    def classroom_nav_pages(self, pages):
        if dm.current_role() == "teacher":
            extra = {"teacher": [("materials", "📎 Материалдар"), ("inbox", "📨 Өтініштер")],
                     "students": [("classroom", "🏫 Сынып бұрышы"), ("olympiad", "🥇 Олимпиада")]}
        else:
            extra = {"today": [("materials", "📎 Материалдар")],
                     "analytics": [("olympiad", "🥇 Олимпиада"), ("classroom", "🏫 Сынып бұрышы"),
                                   ("contact", "💬 Байланыс")]}
        result = []
        for key, label in pages:
            result.append((key, label))
            result.extend(extra.get(key, []))
        return result

    # ------------------------------------------------------------------ ортақ блоктар
    def _cr_page(self):
        page = ctk.CTkScrollableFrame(self.content_frame, fg_color="transparent")
        page.pack(fill="both", expand=True)
        return page

    def _cr_hero(self, page, title, subtitle, chips=(), action=None):
        hero = ctk.CTkFrame(page, fg_color=HERO, corner_radius=24, border_width=0)
        hero.pack(fill="x", padx=25, pady=(20, 4))
        hero.grid_columnconfigure(0, weight=1)
        ctk.CTkLabel(hero, text=title, font=(FONT, 28, "bold"), text_color="#FFFFFF", anchor="w").grid(
            row=0, column=0, sticky="w", padx=26, pady=(22, 0))
        sub = ctk.CTkLabel(hero, text=subtitle, font=(FONT, 14), text_color=HERO_TEXT, anchor="w",
                           justify="left", wraplength=700)
        sub.grid(row=1, column=0, sticky="ew", padx=26, pady=(2, 18 if not chips else 8))
        self.auto_wrap(sub, hero, pad=260)
        if chips:
            line = ctk.CTkFrame(hero, fg_color="transparent")
            line.grid(row=2, column=0, sticky="w", padx=24, pady=(0, 20))
            for text, color in chips:
                self.make_chip(line, text, color, "#3B2A00" if color in ("#EAB308", "#F5C542") else "#FFFFFF").pack(
                    side="left", padx=3)
        if action:
            text, command = action
            ctk.CTkButton(hero, text=text, width=170, height=40, fg_color="#2A3170", hover_color="#353D85",
                          text_color="#FFFFFF", command=command).grid(row=0, column=1, rowspan=3, padx=24)
        return hero

    def _two_columns(self, page, threshold=1000, weights=(1, 1)):
        body = ctk.CTkFrame(page, fg_color="transparent")
        body.pack(fill="x", padx=19)
        left = ctk.CTkFrame(body, fg_color="transparent")
        right = ctk.CTkFrame(body, fg_color="transparent")

        def layout(_event=None):
            try:
                wide = body.winfo_width() / body._get_widget_scaling() >= threshold
            except tk.TclError:
                return
            if getattr(body, "_wide", None) == wide:
                return
            body._wide = wide
            body.grid_columnconfigure(0, weight=weights[0] if wide else 1, uniform="cols" if wide else "")
            body.grid_columnconfigure(1, weight=weights[1] if wide else 0, uniform="cols" if wide else "")
            left.grid(row=0, column=0, sticky="nsew", padx=6, pady=6)
            right.grid(row=0 if wide else 1, column=1 if wide else 0, sticky="nsew", padx=6, pady=6)
        body.bind("<Configure>", layout, add="+")
        layout()
        return left, right

    def _cr_field(self, parent, label, row, column, widget, columnspan=1):
        box = ctk.CTkFrame(parent, fg_color="transparent")
        box.grid(row=row, column=column, columnspan=columnspan, sticky="ew", padx=6, pady=5)
        ctk.CTkLabel(box, text=label, font=(FONT, 12, "bold"), anchor="w",
                     text_color=self.color("secondary")).pack(fill="x")
        widget(box).pack(fill="x")
        return box

    def _cr_entry(self, parent, placeholder="", value="", height=40):
        entry = ctk.CTkEntry(parent, height=height, font=(FONT, 14), placeholder_text=placeholder,
                             fg_color=self.color("bg"), border_color=self.color("track"),
                             text_color=self.color("text"))
        if value:
            entry.insert(0, value)
        return entry

    def _cr_combo(self, parent, values, value=None):
        values = list(values) or ["—"]
        combo = ctk.CTkComboBox(parent, values=values, height=40, font=(FONT, 14), state="readonly",
                                dropdown_font=(FONT, 13))
        combo.set(value if value in values else values[0])
        return combo

    def _cr_text(self, parent, height=110, value=""):
        box = ctk.CTkTextbox(parent, height=height, font=(FONT, 14), wrap="word", fg_color=self.color("bg"),
                             text_color=self.color("text"), border_width=1, border_color=self.color("track"))
        if value:
            box.insert("1.0", value)
        return box

    def _counter(self, textbox, label, limit=2000):
        def update(_event=None):
            count = len(textbox.get("1.0", "end-1c"))
            label.configure(text=f"{count}/{limit}", text_color=self.color("danger") if count > limit
                            else self.color("secondary"))
        textbox.bind("<KeyRelease>", update, add="+")
        update()

    def _subject_options(self):
        return ac.schedule_subjects() or ["Жалпы"]

    # ------------------------------------------------------------------ ОҚУ МАТЕРИАЛДАРЫ
    def show_materials_page(self):
        cr.ensure_classroom()
        teacher = dm.current_role() == "teacher"
        materials = cr.list_materials()
        self._material_images = []
        page = self._cr_page()
        if teacher:
            self._cr_hero(page, "📎 Оқу материалдары",
                          "PDF тапсырмаларды, блок-схема суреттері мен фотоларды жүктеңіз — студенттер "
                          "өз панеліне кіргенде бірден көреді.",
                          chips=[(kind, KIND_COLORS[kind]) for kind in cr.MATERIAL_KINDS])
            self.stat_tiles(page, (
                ("📚", "Материалдар", len(materials), "card_blue", "primary"),
                ("📎", "Файлдар", sum(len(m["files"]) for m in materials), "card_mint", "success"),
                ("👁", "Студенттер ашқан", sum(m["views"] for m in materials), "card_peach", "warning")))
            self.section_header(page, "➕", "Жаңа материал жүктеу",
                                "Пәнді, түрін және кімге арналғанын таңдаңыз · файлдар шифрланып сақталады",
                                "success")
            self._material_form(page)
            items = materials
            self.section_header(page, "🗂", "Жарияланған материалдар", "Жаңасы жоғарыда · кім ашқанын көресіз",
                                "primary", len(items))
        else:
            fresh = [m for m in materials if not m["seen"]]
            self._cr_hero(page, "📎 Оқу материалдары",
                          "Оқытушы жүктеген тапсырмалар, блок-схемалар, суреттер мен дәріс материалдары.",
                          chips=[(f"✨ {len(fresh)} жаңа", "#EF4444")] if fresh else ())
            self.stat_tiles(page, (
                ("📬", "Жаңа материал", len(fresh), "card_peach", "danger"),
                ("📚", "Барлық материал", len(materials), "card_blue", "primary"),
                ("🔷", "Блок-схема тапсырма", sum(m["kind"] == cr.MATERIAL_KINDS[1] for m in materials),
                 "card_mint", "success")))
            subjects = sorted({m["subject"] for m in materials})
            if self._material_filter not in ["Барлығы", *subjects]:
                self._material_filter = "Барлығы"
            bar = ctk.CTkFrame(page, fg_color="transparent")
            bar.pack(fill="x", padx=25, pady=(14, 0))
            for subject in ["Барлығы", *subjects]:
                active = subject == self._material_filter
                ctk.CTkButton(bar, text=subject if subject != "Барлығы" else "📚 Барлығы", height=32,
                              width=60, font=(FONT, 12, "bold"),
                              fg_color=self.color("primary") if active else self.color("light_blue"),
                              text_color="#FFFFFF" if active else self.color("primary"),
                              hover_color=self.color("primary_dark") if active else self.color("hover"),
                              command=lambda s=subject: self._filter_materials(s)).pack(side="left", padx=3, pady=3)
            items = [m for m in materials if self._material_filter in ("Барлығы", m["subject"])]
            self.section_header(page, "📚", "Оқытушыдан келген материалдар",
                                "Суретті бассаңыз — үлкейтіп ашылады · PDF «Ашу» батырмасымен көрінеді",
                                "primary", len(items))
            if fresh:
                cr.mark_materials_seen([m["id"] for m in fresh])
        if not items:
            self.empty_note(page, "📭", "Әзірге материал жоқ",
                            "Жоғарыдағы форма арқылы жүктеңіз." if teacher
                            else "Оқытушы материал жүктегенде осы жерде және басты бетте пайда болады.")
        holder = self.list_holder(page)
        self.stagger_pack([(self._material_card(holder, m, teacher), {"fill": "x", "pady": 7}) for m in items])
        ctk.CTkFrame(page, fg_color="transparent", height=16).pack()

    def _filter_materials(self, subject):
        self._material_filter = subject
        self.refresh_dashboard()

    def _material_form(self, page):
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=self.color("light_blue"))
        card.pack(fill="x", padx=25, pady=(0, 6))
        grid = ctk.CTkFrame(card, fg_color="transparent")
        grid.pack(fill="x", padx=14, pady=(14, 0))
        grid.grid_columnconfigure((0, 1, 2), weight=1, uniform="material_form")
        widgets = {}

        def keep(name, factory):
            def build(parent):
                widgets[name] = factory(parent)
                return widgets[name]
            return build
        self._cr_field(grid, "Пән", 0, 0, keep("subject", lambda p: self._cr_combo(p, self._subject_options())))
        self._cr_field(grid, "Материал түрі", 0, 1, keep("kind", lambda p: self._cr_combo(p, cr.MATERIAL_KINDS)))
        self._cr_field(grid, "Кімге", 0, 2, keep("audience", lambda p: self._cr_combo(p, cr.AUDIENCES.values())))
        self._cr_field(grid, "Тақырыбы", 1, 0, keep("title", lambda p: self._cr_entry(
            p, "Мысалы: Цикл алгоритмінің блок-схемасын кодқа айналдыру")), columnspan=2)
        deadline = self._cr_field(grid, "Орындау мерзімі (міндетті емес)", 1, 2, keep(
            "deadline", lambda p: self._cr_entry(p, "ДД.АА.ЖЖЖЖ")))
        hint = ctk.CTkLabel(deadline, text="", font=(FONT, 11), anchor="w", text_color=self.color("secondary"))
        hint.pack(fill="x")
        self.bind_date_validation(widgets["deadline"], hint)
        self._cr_field(grid, "Тапсырма сипаттамасы / нұсқаулық", 2, 0, keep(
            "description", lambda p: self._cr_text(p, 100)), columnspan=3)
        self._material_widgets = widgets

        files = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=16)
        files.pack(fill="x", padx=20, pady=(8, 0))
        top = ctk.CTkFrame(files, fg_color="transparent")
        top.pack(fill="x", padx=12, pady=(12, 4))
        ctk.CTkButton(top, text="📁  Файл тіркеу", width=170, height=38, command=self._pick_material_files).pack(
            side="left")
        ctk.CTkLabel(top, text=f"PDF, PNG/JPG блок-схема, DOCX, PPTX · ең көбі {cr.MAX_FILES} файл · әрқайсысы 15 МБ-қа дейін",
                     font=(FONT, 12), text_color=self.color("secondary"), wraplength=520, justify="left").pack(
            side="left", padx=12)
        self._material_files_box = ctk.CTkFrame(files, fg_color="transparent")
        self._material_files_box.pack(fill="x", padx=12, pady=(0, 12))
        self._render_material_files()
        ctk.CTkButton(card, text="🚀  Студенттерге жариялау", height=48, font=(FONT, 16, "bold"),
                      command=self._publish_material).pack(fill="x", padx=20, pady=(12, 18))

    def _pick_material_files(self):
        allowed = " ".join(f"*{suffix}" for suffix in sorted(cr.ALLOWED_FILES))
        paths = filedialog.askopenfilenames(parent=self, title="Материал файлдарын таңдаңыз", filetypes=[
            ("PDF және суреттер", "*.pdf *.png *.jpg *.jpeg *.gif *.bmp *.webp"),
            ("Құжаттар", "*.docx *.pptx *.xlsx *.txt *.py"), ("Барлық рұқсат етілген", allowed)])
        for path in paths:
            if path not in self._material_files:
                self._material_files.append(path)
        if len(self._material_files) > cr.MAX_FILES:
            self._material_files = self._material_files[:cr.MAX_FILES]
            self.show_toast(f"⚠ Ең көбі {cr.MAX_FILES} файл тіркеледі")
        self._render_material_files()

    def _render_material_files(self):
        box = self._material_files_box
        for child in box.winfo_children():
            child.destroy()
        if not self._material_files:
            ctk.CTkLabel(box, text="Файл таңдалмаған — тек мәтіндік тапсырма да жариялауға болады.",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(anchor="w")
            return
        for path in self._material_files:
            item = Path(path)
            row = ctk.CTkFrame(box, fg_color=self.color("card"), corner_radius=12)
            row.pack(fill="x", pady=2)
            size = _size(item.stat().st_size) if item.exists() else "табылмады"
            icon = "🖼" if item.suffix.lower() in cr.IMAGE_FILES else FILE_ICONS.get(item.suffix.lower(), "📄")
            ctk.CTkLabel(row, text=f"{icon}  {item.name}", font=(FONT, 13, "bold"), anchor="w",
                         text_color=self.color("text")).pack(side="left", padx=12, pady=8)
            ctk.CTkLabel(row, text=size, font=(FONT, 12), text_color=self.color("secondary")).pack(side="left")
            ctk.CTkButton(row, text="✕", width=34, height=30, fg_color="transparent",
                          text_color=self.color("danger"), hover_color=self.color("hover"),
                          command=lambda p=path: self._remove_material_file(p)).pack(side="right", padx=8)

    def _remove_material_file(self, path):
        self._material_files.remove(path)
        self._render_material_files()

    def _publish_material(self):
        w = self._material_widgets
        audience = {label: key for key, label in cr.AUDIENCES.items()}[w["audience"].get()]
        try:
            cr.publish_material(w["title"].get(), w["subject"].get(), w["kind"].get(),
                                self._input_value(w["description"]), w["deadline"].get(), audience,
                                self._material_files)
        except (ValueError, PermissionError, OSError) as error:
            self._s_error(error)
            return
        self._material_files = []
        self.refresh_dashboard()
        self.show_toast("🚀 Материал жарияланды — студенттер панелінде көрінеді")

    def _material_card(self, parent, material, teacher):
        accent = KIND_COLORS.get(material["kind"], self.color("primary"))
        fresh = not teacher and not material["seen"]
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18, border_width=2,
                            border_color=accent if fresh else self.color("border"))
        card.grid_columnconfigure(1, weight=1)
        ctk.CTkFrame(card, width=6, fg_color=accent, corner_radius=3).grid(row=0, column=0, rowspan=6,
                                                                          sticky="ns", padx=(12, 0), pady=16)
        chips = ctk.CTkFrame(card, fg_color="transparent")
        chips.grid(row=0, column=1, sticky="ew", padx=16, pady=(16, 0))
        self.make_chip(chips, material["kind"], accent, "#FFFFFF").pack(side="left")
        self.make_chip(chips, "📘 " + material["subject"], self.color("light_blue"), self.color("primary")).pack(
            side="left", padx=6)
        if material["audience"] != "all":
            self.make_chip(chips, "👥 " + material["audience_label"], GROUP_COLORS[material["audience"]],
                           "#FFFFFF").pack(side="left")
        if fresh:
            badge = self.make_chip(chips, "✨ ЖАҢА", self.color("danger"), "#FFFFFF")
            badge.pack(side="left", padx=6)
            self.start_pulse(badge, self.color("danger"), self.color("warning"))
        if material.get("deadline"):
            left = (date.fromisoformat(material["deadline"]) - date.today()).days
            when = "өтіп кетті" if left < 0 else "бүгін" if left == 0 else f"{left} күн қалды"
            tone = "danger" if left <= 0 else "warning" if left <= 2 else "success"
            self.make_chip(chips, f"⏰ {format_short_date(material['deadline'])} · {when}", self.color(tone),
                           "#FFFFFF").pack(side="right")
        title = ctk.CTkLabel(card, text=material["title"], font=(FONT, 18, "bold"), anchor="w", justify="left",
                             wraplength=700, text_color=self.color("text"))
        title.grid(row=1, column=1, sticky="ew", padx=16, pady=(8, 0))
        self.auto_wrap(title, card, pad=60)
        ctk.CTkLabel(card, text=f"👨‍🏫 {material['teacher_name']}  ·  🕒 {_stamp(material['created_at'])}  ·  "
                                f"👥 {material['audience_label']}", font=(FONT, 12), anchor="w",
                     text_color=self.color("secondary")).grid(row=2, column=1, sticky="ew", padx=16)
        if material.get("description"):
            box = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=14)
            box.grid(row=3, column=1, sticky="ew", padx=16, pady=(10, 0))
            text = ctk.CTkLabel(box, text=material["description"], font=(FONT, 14), anchor="w", justify="left",
                                wraplength=700, text_color=self.color("text"))
            text.pack(fill="x", padx=14, pady=10)
            self.auto_wrap(text, box, pad=48)
        if material["files"]:
            self._material_files_view(card, material).grid(row=4, column=1, sticky="ew", padx=16, pady=(10, 0))
        footer = ctk.CTkFrame(card, fg_color="transparent")
        footer.grid(row=5, column=1, sticky="ew", padx=16, pady=(10, 16))
        if teacher:
            total = max(material["audience_total"], 1)
            ctk.CTkLabel(footer, text=f"👁 {material['views']}/{material['audience_total']} студент ашты",
                         font=(FONT, 12, "bold"), text_color=self.color("secondary")).pack(side="left")
            bar = ctk.CTkProgressBar(footer, width=180, height=8, fg_color=self.color("track"),
                                     progress_color=self.color("success"))
            bar.pack(side="left", padx=12)
            self.fill_bar(bar, material["views"] / total)
            if material["mine"]:
                ctk.CTkButton(footer, text="🗑  Өшіру", width=110, height=32, fg_color="transparent",
                              border_width=1, border_color=self.color("danger"), text_color=self.color("danger"),
                              hover_color=self.color("hover"),
                              command=lambda m=material: self._delete_material(m)).pack(side="right")
        else:
            ctk.CTkLabel(footer, text=f"📎 {len(material['files'])} файл" if material["files"] else "📝 Мәтіндік тапсырма",
                         font=(FONT, 12), text_color=self.color("secondary")).pack(side="left")
        return card

    def _material_files_view(self, card, material):
        box = ctk.CTkFrame(card, fg_color="transparent")
        images = [f for f in material["files"] if f["is_image"]]
        others = [f for f in material["files"] if not f["is_image"]]
        if images:
            gallery = ctk.CTkFrame(box, fg_color="transparent")
            gallery.pack(fill="x")
            for index, file in enumerate(images):
                self._thumbnail(gallery, file).grid(row=index // 3, column=index % 3, padx=(0, 10), pady=4,
                                                    sticky="w")
        for file in others:
            row = ctk.CTkFrame(box, fg_color=self.color("bg"), corner_radius=12)
            row.pack(fill="x", pady=3)
            icon = FILE_ICONS.get(Path(file["name"]).suffix.lower(), "📄")
            ctk.CTkLabel(row, text=f"{icon}  {file['name']}", font=(FONT, 14, "bold"), anchor="w",
                         text_color=self.color("text")).pack(side="left", padx=12, pady=10)
            ctk.CTkLabel(row, text=_size(file["size"]), font=(FONT, 12),
                         text_color=self.color("secondary")).pack(side="left")
            ctk.CTkButton(row, text="💾 Сақтау", width=100, height=32, fg_color=self.color("light_blue"),
                          text_color=self.color("primary"), hover_color=self.color("hover"),
                          command=lambda f=file: self._save_material_file(f["id"])).pack(side="right", padx=(4, 10))
            ctk.CTkButton(row, text="📖 Ашу", width=90, height=32,
                          command=lambda f=file: self._open_material_file(f["id"])).pack(side="right")
        return box

    def _thumbnail(self, parent, file):
        frame = ctk.CTkFrame(parent, fg_color=self.color("bg"), corner_radius=14)
        try:
            name, data = cr.material_file(file["id"])
            image = Image.open(BytesIO(data))
            image.load()
        except (OSError, UnidentifiedImageError, ValueError, PermissionError):
            ctk.CTkLabel(frame, text=f"🖼  {file['name']}\nсурет ашылмады", font=(FONT, 12),
                         text_color=self.color("secondary")).pack(padx=14, pady=14)
            return frame
        preview = image.copy()
        preview.thumbnail((280, 190))
        picture = ctk.CTkImage(light_image=preview, dark_image=preview, size=preview.size)
        self._material_images.append(picture)
        ctk.CTkLabel(frame, image=picture, text="").pack(padx=8, pady=(8, 4))
        ctk.CTkLabel(frame, text=f"🔍 {name}", font=(FONT, 11), text_color=self.color("secondary")).pack(
            pady=(0, 8))
        self.bind_click(frame, lambda: self._open_image(name, data))
        return frame

    def _open_image(self, name, data):
        image = Image.open(BytesIO(data))
        image.load()
        window = ctk.CTkToplevel(self)
        window.title(f"Smart Student — {name}")
        window.configure(fg_color=self.color("bg"))
        view = image.copy()
        view.thumbnail((int(self.winfo_screenwidth() * .78), int(self.winfo_screenheight() * .72)))
        picture = ctk.CTkImage(light_image=view, dark_image=view, size=view.size)
        window._picture = picture
        ctk.CTkLabel(window, image=picture, text="").pack(padx=14, pady=(14, 8))
        bar = ctk.CTkFrame(window, fg_color="transparent")
        bar.pack(pady=(0, 14))
        ctk.CTkButton(bar, text="💾 Сақтау", width=120,
                      command=lambda: self._save_bytes(name, data, window)).pack(side="left", padx=6)
        ctk.CTkButton(bar, text="Жабу", width=100, fg_color=self.color("light_blue"), text_color=self.color("primary"),
                      hover_color=self.color("hover"), command=window.destroy).pack(side="left", padx=6)
        window.transient(self)
        window.after(120, window.lift)
        window.after(140, window.focus_force)

    def _open_material_file(self, file_id):
        try:
            name, data = cr.material_file(file_id)
        except (ValueError, PermissionError) as error:
            self._s_error(error)
            return
        if not self._classroom_tmp or not Path(self._classroom_tmp).exists():
            self._classroom_tmp = tempfile.mkdtemp(prefix="smartstudent-")
            atexit.register(shutil.rmtree, self._classroom_tmp, True)
        safe = re.sub(r'[\\/:*?"<>|]', "_", name)
        path = Path(self._classroom_tmp) / f"{file_id}-{safe}"
        path.write_bytes(data)
        try:
            os.startfile(path)  # Windows: PDF файлы әдепкі бағдарламада ашылады
        except (OSError, AttributeError) as error:
            self._s_error(f"Файл ашылмады: {error}")

    def _save_material_file(self, file_id):
        try:
            name, data = cr.material_file(file_id)
        except (ValueError, PermissionError) as error:
            self._s_error(error)
            return
        self._save_bytes(name, data, self)

    def _save_bytes(self, name, data, parent):
        target = filedialog.asksaveasfilename(parent=parent, initialfile=name,
                                              defaultextension=Path(name).suffix)
        if target:
            Path(target).write_bytes(data)
            self.show_toast(f"💾 Сақталды: {Path(target).name}")

    def _delete_material(self, material):
        if not messagebox.askyesno("Smart Student", f"«{material['title']}» материалын өшіру керек пе?", parent=self):
            return
        try:
            cr.delete_material(material["id"])
        except (ValueError, PermissionError) as error:
            self._s_error(error)
            return
        self.refresh_dashboard()
        self.show_toast("🗑 Материал өшірілді")

    def create_classroom_teaser(self, parent):
        """Студенттің басты бетінде: оқытушының жаңа материалдары және жүріп жатқан олимпиада."""
        if dm.current_role() != "student":
            return
        cr.ensure_classroom()
        fresh = cr.unseen_materials()
        live = [o for o in cr.list_olympiads() if o["state"] == "active" and not o["my_result"]]
        if fresh:
            card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18, border_width=2,
                                border_color=self.color("danger"))
            card.pack(fill="x", padx=25, pady=(12, 0))
            card.grid_columnconfigure(1, weight=1)
            ctk.CTkLabel(card, text="📬", font=(FONT, 30)).grid(row=0, column=0, rowspan=2, padx=(18, 8), pady=14)
            ctk.CTkLabel(card, text=f"Оқытушыдан {len(fresh)} жаңа материал", font=(FONT, 16, "bold"), anchor="w",
                         text_color=self.color("text")).grid(row=0, column=1, sticky="sw", pady=(14, 0))
            names = " · ".join(f"{m['kind'].split()[0]} {m['title']}" for m in fresh[:2])
            ctk.CTkLabel(card, text=names + (" …" if len(fresh) > 2 else ""), font=(FONT, 12), anchor="w",
                         text_color=self.color("secondary")).grid(row=1, column=1, sticky="nw", pady=(0, 14))
            ctk.CTkButton(card, text="Ашу →", width=110, height=38,
                          command=lambda: self.switch_page("materials")).grid(row=0, column=2, rowspan=2, padx=18)
        if live:
            olympiad = live[0]
            card = ctk.CTkFrame(parent, fg_color=HERO, corner_radius=18, border_width=0)
            card.pack(fill="x", padx=25, pady=(12, 0))
            card.grid_columnconfigure(1, weight=1)
            ctk.CTkLabel(card, text="🥇", font=(FONT, 30)).grid(row=0, column=0, rowspan=2, padx=(18, 8), pady=14)
            ctk.CTkLabel(card, text=f"Олимпиада жүріп жатыр: {olympiad['title']}", font=(FONT, 16, "bold"),
                         anchor="w", text_color="#FFFFFF").grid(row=0, column=1, sticky="sw", pady=(14, 0))
            ctk.CTkLabel(card, text=f"{olympiad['subject']} · {format_short_date(olympiad['ends_on'])} дейін · "
                                    f"{olympiad['participants']} қатысушы", font=(FONT, 12), anchor="w",
                         text_color=HERO_TEXT).grid(row=1, column=1, sticky="nw", pady=(0, 14))
            ctk.CTkButton(card, text="Қатысу →", width=120, height=38, fg_color="#F5C542", hover_color="#EAB308",
                          text_color="#3B2A00", command=lambda: self.switch_page("olympiad")).grid(
                row=0, column=2, rowspan=2, padx=18)

    # ------------------------------------------------------------------ ОҚЫТУШЫМЕН БАЙЛАНЫС (студент)
    def show_contact_page(self):
        if dm.current_role() == "teacher":
            self.active_page = "inbox"
            self.update_nav_buttons()
            self.show_inbox_page()
            return
        teachers = cr.list_teachers()
        messages = cr.my_messages()
        page = self._cr_page()
        self._cr_hero(page, "💬 Оқытушымен байланыс",
                      "Өтінішіңді, жеке мәселеңді немесе сабақ туралы пікіріңді оқытушыға жаз. "
                      "Хаттар шифрланып сақталады, жауабы осы бетте шығады.")
        self.stat_tiles(page, (
            ("✉", "Жіберілген хат", len(messages), "card_blue", "primary"),
            ("⏳", "Жауап күтуде", sum(not m["reply"] and m["status"] != "resolved" for m in messages),
             "card_peach", "warning"),
            ("✅", "Шешілді", sum(m["status"] == "resolved" for m in messages), "card_mint", "success")))
        if teachers:
            self._contact_teachers = {self._teacher_label(t, teachers): t["user_id"] for t in teachers}
            left, right = self._two_columns(page, threshold=1000)
            self._contact_request_card(left)
            self._contact_complaint_card(right)
        else:
            self.empty_note(page, "👨‍🏫", "Оқытушы аккаунты әлі тіркелмеген",
                            "Оқытушы тіркелгеннен кейін оған хат жазуға болады.")
        self.section_header(page, "📜", "Менің хаттарым", "Күйі мен оқытушының жауабы", "primary", len(messages))
        if not messages:
            self.empty_note(page, "📭", "Хат жоқ", "Жоғарыдағы формалар арқылы алғашқы хатыңды жаз.")
        holder = self.list_holder(page)
        self.stagger_pack([(self._message_card(holder, m, False), {"fill": "x", "pady": 6}) for m in messages])
        ctk.CTkFrame(page, fg_color="transparent", height=16).pack()

    @staticmethod
    def _teacher_label(teacher, teachers):
        same = [t for t in teachers if t["name"] == teacher["name"]]
        return teacher["name"] if len(same) == 1 else f"{teacher['name']} (#{teacher['user_id']})"

    def _contact_card(self, column, accent, icon, title, subtitle):
        card = ctk.CTkFrame(column, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=accent)
        card.pack(fill="both", expand=True)
        head = ctk.CTkFrame(card, fg_color=accent, corner_radius=18)
        head.pack(fill="x", padx=3, pady=(3, 0))
        ctk.CTkLabel(head, text=f"{icon}  {title}", font=(FONT, 18, "bold"), text_color="#FFFFFF",
                     anchor="w").pack(fill="x", padx=18, pady=(14, 0))
        sub = ctk.CTkLabel(head, text=subtitle, font=(FONT, 12), text_color="#F3F1FF", anchor="w",
                           justify="left", wraplength=420)
        sub.pack(fill="x", padx=18, pady=(0, 14))
        self.auto_wrap(sub, head, pad=64)
        body = ctk.CTkFrame(card, fg_color="transparent")
        body.pack(fill="x", padx=12, pady=(8, 14))
        body.grid_columnconfigure((0, 1), weight=1, uniform="contact")
        return body

    def _contact_request_card(self, column):
        body = self._contact_card(column, self.color("primary"), "✉", "Өтініш және жеке мәселе",
                                  "Мерзімді ұзарту, қосымша кеңес, денсаулық, құжат — кез келген жеке сұрақ.")
        w = {}
        self._cr_field(body, "Оқытушы", 0, 0, lambda p: w.setdefault("teacher", self._cr_combo(
            p, self._contact_teachers)))
        self._cr_field(body, "Санаты", 0, 1, lambda p: w.setdefault("category", self._cr_combo(
            p, cr.REQUEST_CATEGORIES)))
        self._cr_field(body, "Тақырыбы", 1, 0, lambda p: w.setdefault("title", self._cr_entry(
            p, "Мысалы: Практика мерзімін ұзарту")), columnspan=2)
        box = self._cr_field(body, "Хат мәтіні", 2, 0, lambda p: w.setdefault("text", self._cr_text(p, 130)),
                             columnspan=2)
        counter = ctk.CTkLabel(box, text="", font=(FONT, 11), anchor="e")
        counter.pack(fill="x")
        self._counter(w["text"], counter)
        ctk.CTkButton(body, text="📨  Оқытушыға жіберу", height=46, font=(FONT, 15, "bold"),
                      command=lambda: self._send_contact("request", w)).grid(
            row=3, column=0, columnspan=2, sticky="ew", padx=6, pady=(8, 0))

    def _contact_complaint_card(self, column):
        body = self._contact_card(column, "#E5484D", "⚠", "Сабақ бойынша арыз-шағым",
                                  "«Сабағыңыз түсініксіз болды» — пікіріңді ашық немесе аноним түрде жеткіз. "
                                  "Оқытушы қосымша түсіндіріп, жауап береді.")
        w = {}
        self._cr_field(body, "Оқытушы", 0, 0, lambda p: w.setdefault("teacher", self._cr_combo(
            p, self._contact_teachers)))
        self._cr_field(body, "Пән", 0, 1, lambda p: w.setdefault("subject", self._cr_combo(
            p, self._subject_options())))
        self._cr_field(body, "Себебі", 1, 0, lambda p: w.setdefault("category", self._cr_combo(
            p, cr.COMPLAINT_REASONS)), columnspan=2)
        box = self._cr_field(body, "Нақты не түсініксіз болды?", 2, 0, lambda p: w.setdefault(
            "text", self._cr_text(p, 130)), columnspan=2)
        counter = ctk.CTkLabel(box, text="", font=(FONT, 11), anchor="e")
        counter.pack(fill="x")
        self._counter(w["text"], counter)
        w["anonymous"] = tk.BooleanVar(value=False)
        ctk.CTkCheckBox(body, text="🕶  Атымды жасыру (аноним арыз)", variable=w["anonymous"], font=(FONT, 13),
                        text_color=self.color("text")).grid(row=3, column=0, columnspan=2, sticky="w", padx=8,
                                                            pady=(6, 0))
        ctk.CTkButton(body, text="⚠  Арыз жіберу", height=46, font=(FONT, 15, "bold"), fg_color="#E5484D",
                      hover_color="#C93A3F", command=lambda: self._send_contact("complaint", w)).grid(
            row=4, column=0, columnspan=2, sticky="ew", padx=6, pady=(8, 0))

    def _send_contact(self, kind, w):
        try:
            cr.send_message(self._contact_teachers[w["teacher"].get()], kind, w["category"].get(),
                            self._input_value(w["text"]),
                            subject=w["subject"].get() if "subject" in w else "",
                            title=w["title"].get() if "title" in w else "",
                            anonymous=w["anonymous"].get() if "anonymous" in w else False)
        except (ValueError, PermissionError, KeyError) as error:
            self._s_error(error)
            return
        self.refresh_dashboard()
        self.show_toast("📨 Хат оқытушыға жіберілді" if kind == "request" else "⚠ Арыз оқытушыға жеткізілді")

    def _message_card(self, parent, message, teacher):
        complaint = message["kind"] == "complaint"
        accent = "#E5484D" if complaint else self.color("primary")
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18, border_width=2,
                            border_color=STATUS_COLORS["new"] if teacher and message["status"] == "new"
                            else self.color("border"))
        card.grid_columnconfigure(1, weight=1)
        ctk.CTkFrame(card, width=6, fg_color=accent, corner_radius=3).grid(row=0, column=0, rowspan=5, sticky="ns",
                                                                          padx=(12, 0), pady=16)
        chips = ctk.CTkFrame(card, fg_color="transparent")
        chips.grid(row=0, column=1, sticky="ew", padx=16, pady=(16, 0))
        self.make_chip(chips, "⚠ Арыз-шағым" if complaint else "✉ Өтініш", accent, "#FFFFFF").pack(side="left")
        if not complaint:
            self.make_chip(chips, message["category"], self.color("light_blue"), self.color("primary")).pack(
                side="left", padx=6)
        if message.get("subject"):
            self.make_chip(chips, "📘 " + message["subject"], self.color("light_blue"), self.color("primary")).pack(
                side="left", padx=6 if complaint else 0)
        if message.get("anonymous"):
            self.make_chip(chips, "🕶 Аноним", "#475569", "#FFFFFF").pack(side="left", padx=6)
        status = self.make_chip(chips, message["status_label"], STATUS_COLORS[message["status"]], "#FFFFFF")
        status.pack(side="right")
        title = ctk.CTkLabel(card, text=message["title"], font=(FONT, 17, "bold"), anchor="w", justify="left",
                             wraplength=700, text_color=self.color("text"))
        title.grid(row=1, column=1, sticky="ew", padx=16, pady=(8, 0))
        self.auto_wrap(title, card, pad=60)
        if teacher:
            who = message["student_name"] + (f" · {message['group']} тобы" if message["group"] else "")
            meta = f"👤 {who}  ·  🕒 {_stamp(message['created_at'])}"
        else:
            meta = f"👨‍🏫 {message['teacher_name']}  ·  🕒 {_stamp(message['created_at'])}"
        ctk.CTkLabel(card, text=meta, font=(FONT, 12), anchor="w", text_color=self.color("secondary")).grid(
            row=2, column=1, sticky="ew", padx=16)
        box = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=14)
        box.grid(row=3, column=1, sticky="ew", padx=16, pady=(10, 0))
        text = ctk.CTkLabel(box, text=message["text"], font=(FONT, 14), anchor="w", justify="left", wraplength=700,
                            text_color=self.color("text"))
        text.pack(fill="x", padx=14, pady=10)
        self.auto_wrap(text, box, pad=48)
        bottom = ctk.CTkFrame(card, fg_color="transparent")
        bottom.grid(row=4, column=1, sticky="ew", padx=16, pady=(10, 16))
        if teacher:
            self._reply_form(bottom, message)
        elif message.get("reply"):
            reply = ctk.CTkFrame(bottom, fg_color=self.color("card_mint"), corner_radius=14, border_width=1,
                                 border_color=self.color("success"))
            reply.pack(fill="x")
            ctk.CTkLabel(reply, text=f"💬 Оқытушы жауабы · {_stamp(message.get('replied_at'))}",
                         font=(FONT, 12, "bold"), anchor="w", text_color=self.color("success")).pack(
                fill="x", padx=14, pady=(10, 0))
            answer = ctk.CTkLabel(reply, text=message["reply"], font=(FONT, 14), anchor="w", justify="left",
                                  wraplength=700, text_color=self.color("text"))
            answer.pack(fill="x", padx=14, pady=(2, 10))
            self.auto_wrap(answer, reply, pad=48)
        else:
            ctk.CTkLabel(bottom, text="⏳ Оқытушының жауабын күтуде…", font=(FONT, 12), anchor="w",
                         text_color=self.color("secondary")).pack(fill="x")
        return card

    def _reply_form(self, parent, message):
        ctk.CTkLabel(parent, text="Жауабыңыз", font=(FONT, 12, "bold"), anchor="w",
                     text_color=self.color("secondary")).pack(fill="x")
        reply = self._cr_text(parent, 80, message.get("reply", ""))
        reply.pack(fill="x")
        line = ctk.CTkFrame(parent, fg_color="transparent")
        line.pack(fill="x", pady=(8, 0))
        status = self._cr_combo(line, cr.STATUSES.values(), cr.STATUSES[message["status"]])
        status.configure(width=190)
        status.pack(side="left")

        def save():
            key = {label: k for k, label in cr.STATUSES.items()}[status.get()]
            try:
                cr.answer_message(message["id"], self._input_value(reply), key)
            except (ValueError, PermissionError) as error:
                self._s_error(error)
                return
            self.refresh_dashboard()
            self.show_toast("💬 Жауап сақталды — студент өз бетінде көреді")
        ctk.CTkButton(line, text="💬  Жауап беру", width=160, height=40, command=save).pack(side="left", padx=10)

    # ------------------------------------------------------------------ ӨТІНІШТЕР (оқытушы)
    def show_inbox_page(self):
        if dm.current_role() != "teacher":
            self.active_page = "contact"
            self.update_nav_buttons()
            self.show_contact_page()
            return
        items = cr.teacher_inbox()
        page = self._cr_page()
        new = sum(m["status"] == "new" for m in items)
        self._cr_hero(page, "📨 Студенттердің өтініштері",
                      "Жеке мәселелер, өтініштер және «сабақ түсініксіз болды» деген арыз-шағымдар. "
                      "Жауап жазып, күйін өзгертіңіз — студент бірден көреді.",
                      chips=[(f"🆕 {new} жаңа хат", "#EF4444")] if new else ())
        self.stat_tiles(page, (
            ("🆕", "Жаңа", new, "card_peach", "danger"),
            ("✉", "Өтініштер", sum(m["kind"] == "request" for m in items), "card_blue", "primary"),
            ("⚠", "Арыз-шағым", sum(m["kind"] == "complaint" for m in items), "card_peach", "warning"),
            ("✅", "Шешілді", sum(m["status"] == "resolved" for m in items), "card_mint", "success")))
        bar = ctk.CTkFrame(page, fg_color="transparent")
        bar.pack(fill="x", padx=25, pady=(16, 0))
        selector = ctk.CTkSegmentedButton(bar, values=list(INBOX_FILTERS), height=36, font=(FONT, 13, "bold"),
                                          command=self._filter_inbox)
        selector.set(self._inbox_filter)
        selector.pack(side="left")
        tests = {"Барлығы": lambda m: True, "🆕 Жаңа": lambda m: m["status"] == "new",
                 "✉ Өтініштер": lambda m: m["kind"] == "request", "⚠ Арыз-шағым": lambda m: m["kind"] == "complaint",
                 "✅ Шешілді": lambda m: m["status"] == "resolved"}
        shown = [m for m in items if tests[self._inbox_filter](m)]
        self.section_header(page, "📬", "Хаттар", "Жаңасы жоғарыда", "primary", len(shown))
        if not shown:
            self.empty_note(page, "📭", "Хат жоқ", "Студенттер «💬 Байланыс» бетінен жазғанда осы жерде көрінеді.")
        holder = self.list_holder(page)
        self.stagger_pack([(self._message_card(holder, m, True), {"fill": "x", "pady": 6}) for m in shown])
        ctk.CTkFrame(page, fg_color="transparent", height=16).pack()

    def _filter_inbox(self, value):
        self._inbox_filter = value
        self.refresh_dashboard()

    # ------------------------------------------------------------------ СЫНЫП БҰРЫШЫ
    def show_classroom_page(self):
        cr.ensure_classroom()
        data = cr.class_roster()
        members = data["members"]
        page = self._cr_page()
        counts = {g: len(data["groups"][g]) for g in cr.GROUPS}
        self._cr_hero(page, "🏫 Сынып бұрышы",
                      f"{len(members)} оқушы · екі топ · сынып активі. " +
                      ("Сіз мүшелерді өзгерте аласыз — ✏ батырмасын басыңыз." if data["can_edit"]
                       else "Өзгертуді оқытушы мен староста жасайды."),
                      chips=[(f"🅰 А тобы · {counts['А']}", GROUP_COLORS["А"]),
                             (f"🅱 Б тобы · {counts['Б']}", GROUP_COLORS["Б"]),
                             ("👑 Староста", "#EAB308"), ("⚽ Спорт", "#3B82F6"), ("🧹 Тазалық", "#16A34A")])
        editing = next((m for m in members if m["user_id"] == self._class_edit_id), None)
        if editing and data["can_edit"]:
            self.section_header(page, "✏", f"Өзгерту · {editing['name']}",
                                "Староста мен орынбасары әр топта біреу ғана: жаңасын қойсаңыз, бұрынғысы «Оқушы» болады",
                                "warning")
            self._member_editor(page, editing)
        self.section_header(page, "⭐", "Сынып активі", "Әр топтың жауаптылары", "warning")
        grid = ctk.CTkFrame(page, fg_color="transparent")
        grid.pack(fill="x", padx=19)
        cards = [self._duty_card(grid, duty, [m for m in members if m["duty"] == duty])
                 for duty in cr.DUTIES if duty != "Оқушы" and any(m["duty"] == duty for m in members)]
        if cards:
            self._responsive_grid(grid, cards, ((1150, 3), (720, 2), (0, 1)))
        self.section_header(page, "👥", "Топтар", "А тобы мен Б тобының құрамы", "primary", len(members))
        left, right = self._two_columns(page, threshold=900)
        for column, group in ((left, "А"), (right, "Б")):
            self._group_panel(column, group, data["groups"][group], data["can_edit"])
        ctk.CTkFrame(page, fg_color="transparent", height=16).pack()

    def _duty_card(self, parent, duty, people):
        fill, ink = DUTY_COLORS.get(duty, (self.color("primary"), "#FFFFFF"))
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=18, border_width=2, border_color=fill)
        head = ctk.CTkFrame(card, fg_color=fill, corner_radius=16)
        head.pack(fill="x", padx=3, pady=(3, 6))
        ctk.CTkLabel(head, text=f"{cr.DUTY_ICONS.get(duty, '🎓')}  {duty}", font=(FONT, 16, "bold"),
                     text_color=ink).pack(padx=14, pady=10)
        for person in people:
            line = ctk.CTkFrame(card, fg_color="transparent")
            line.pack(fill="x", padx=14, pady=3)
            self.make_avatar(line, person["name"], size=34, fg_color=GROUP_COLORS[person["group"]]).pack(side="left")
            ctk.CTkLabel(line, text=person["name"], font=(FONT, 14, "bold"), anchor="w",
                         text_color=self.color("text")).pack(side="left", padx=10)
            self.make_chip(line, f"{person['group']} тобы", GROUP_COLORS[person["group"]], "#FFFFFF").pack(side="right")
        ctk.CTkFrame(card, fg_color="transparent", height=8).pack()
        return card

    def _group_panel(self, column, group, people, can_edit):
        dark = ctk.get_appearance_mode() == "Dark"
        panel = ctk.CTkFrame(column, fg_color=GROUP_TINTS[group][1 if dark else 0], corner_radius=22)
        panel.pack(fill="both", expand=True)
        head = ctk.CTkFrame(panel, fg_color=GROUP_COLORS[group], corner_radius=20)
        head.pack(fill="x", padx=3, pady=(3, 8))
        ctk.CTkLabel(head, text=f"{'🅰' if group == 'А' else '🅱'}  {group} тобы", font=(FONT, 22, "bold"),
                     text_color="#FFFFFF").pack(side="left", padx=18, pady=14)
        self.make_chip(head, f"{len(people)} оқушы", "#FFFFFF", GROUP_COLORS[group]).pack(side="right", padx=18)
        for person in people:
            self._member_row(panel, person, can_edit)
        ctk.CTkFrame(panel, fg_color="transparent", height=8).pack()

    def _member_row(self, panel, person, can_edit):
        row = ctk.CTkFrame(panel, fg_color=self.color("card"), corner_radius=16, border_width=2,
                           border_color=GROUP_COLORS[person["group"]] if person["is_me"] else self.color("card"))
        row.pack(fill="x", padx=10, pady=4)
        row.grid_columnconfigure(1, weight=1)
        self.make_avatar(row, person["name"], size=46, fg_color=GROUP_COLORS[person["group"]]).grid(
            row=0, column=0, rowspan=3, padx=(12, 10), pady=12)
        line = ctk.CTkFrame(row, fg_color="transparent")
        line.grid(row=0, column=1, sticky="ew", pady=(12, 0))
        ctk.CTkLabel(line, text=person["name"], font=(FONT, 15, "bold"), anchor="w",
                     text_color=self.color("text")).pack(side="left")
        if person["is_me"]:
            self.make_chip(line, "Сіз", self.color("primary"), "#FFFFFF").pack(side="left", padx=6)
        fill, ink = DUTY_COLORS.get(person["duty"], (self.color("track"), self.color("secondary")))
        self.make_chip(line, f"{person['icon']} {person['duty']}", fill, ink).pack(side="left", padx=6)
        facts = [f"🎂 {person['birthday']}" if person["birthday"] else "",
                 f"⭐ {person['hobby']}" if person["hobby"] else ""]
        ctk.CTkLabel(row, text="   ".join(f for f in facts if f) or "—", font=(FONT, 12), anchor="w",
                     text_color=self.color("secondary")).grid(row=1, column=1, sticky="ew")
        if can_edit:
            contact = "   ".join(f for f in (f"📞 {person['phone']}" if person["phone"] else "",
                                             f"✉ {person['email']}") if f)
            ctk.CTkLabel(row, text=contact, font=(FONT, 12), anchor="w", text_color=self.color("secondary")).grid(
                row=2, column=1, sticky="ew", pady=(0, 12))
            ctk.CTkButton(row, text="✏", width=40, height=36, font=(FONT, 15), fg_color=self.color("light_blue"),
                          text_color=self.color("primary"), hover_color=self.color("hover"),
                          command=lambda uid=person["user_id"]: self._edit_member(uid)).grid(
                row=0, column=2, rowspan=3, padx=12)
        else:
            ctk.CTkFrame(row, fg_color="transparent", height=6).grid(row=2, column=1)

    def _edit_member(self, user_id):
        self._class_edit_id = user_id
        self.refresh_dashboard()

    def _member_editor(self, page, person):
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=self.color("warning"))
        card.pack(fill="x", padx=25, pady=(0, 6))
        grid = ctk.CTkFrame(card, fg_color="transparent")
        grid.pack(fill="x", padx=14, pady=(14, 0))
        grid.grid_columnconfigure((0, 1, 2), weight=1, uniform="member_form")
        w = {}
        self._cr_field(grid, "Аты-жөні", 0, 0, lambda p: w.setdefault("name", self._cr_entry(p, value=person["name"])),
                       columnspan=2)

        def group_picker(parent):
            picker = ctk.CTkSegmentedButton(parent, values=["А", "Б"], height=40, font=(FONT, 14, "bold"))
            picker.set(person["group"])
            w["group"] = picker
            return picker
        self._cr_field(grid, "Тобы", 0, 2, group_picker)
        self._cr_field(grid, "Сыныптағы міндеті", 1, 0, lambda p: w.setdefault("duty", self._cr_combo(
            p, cr.DUTIES, person["duty"])))
        self._cr_field(grid, "Телефон", 1, 1, lambda p: w.setdefault("phone", self._cr_entry(
            p, "+7 700 123 45 67", person["phone"])))
        birthday = self._cr_field(grid, "Туған күні", 1, 2, lambda p: w.setdefault("birthday", self._cr_entry(
            p, "ДД.АА.ЖЖЖЖ", person["birthday"])))
        hint = ctk.CTkLabel(birthday, text="", font=(FONT, 11), anchor="w")
        hint.pack(fill="x")
        self.bind_date_validation(w["birthday"], hint)
        self._cr_field(grid, "Қызығушылығы / үйірмесі", 2, 0, lambda p: w.setdefault("hobby", self._cr_entry(
            p, "Мысалы: Шахмат, робототехника", person["hobby"])), columnspan=2)
        self._cr_field(grid, "Ескертпе (тек оқытушы мен старостаға көрінеді)", 2, 2, lambda p: w.setdefault(
            "note", self._cr_entry(p, "", person["note"])))
        actions = ctk.CTkFrame(card, fg_color="transparent")
        actions.pack(fill="x", padx=20, pady=(12, 18))

        def save():
            try:
                result = cr.update_member(person["user_id"], w["name"].get(), w["group"].get(), w["duty"].get(),
                                          w["phone"].get(), w["birthday"].get(), w["hobby"].get(), w["note"].get())
            except (ValueError, PermissionError) as error:
                self._s_error(error)
                return
            self._class_edit_id = None
            self.refresh_dashboard()
            extra = f" · {', '.join(result['demoted'])} енді «Оқушы»" if result["demoted"] else ""
            self.show_toast(f"✓ Сақталды{extra}")
        ctk.CTkButton(actions, text="✓  Сақтау", width=170, height=44, font=(FONT, 15, "bold"),
                      command=save).pack(side="left")
        ctk.CTkButton(actions, text="Болдырмау", width=130, height=44, fg_color=self.color("light_blue"),
                      text_color=self.color("primary"), hover_color=self.color("hover"),
                      command=lambda: self._edit_member(None)).pack(side="left", padx=10)

    # ------------------------------------------------------------------ ПӘНДІК ОЛИМПИАДА
    def show_olympiad_page(self):
        cr.ensure_classroom()
        if self._olymp_session:
            self._olymp_render_session()
            return
        page = self._cr_page()
        view = self._olymp_view
        if view and view[0] == "result":
            self._olymp_render_result(page, view[1])
        elif view and view[0] == "board":
            self._olymp_render_board(page, view[1])
        elif view and view[0] == "review":
            self._olymp_render_review(page, view[1])
        else:
            self._olymp_render_list(page)
        ctk.CTkFrame(page, fg_color="transparent", height=16).pack()

    def _olymp_go(self, view=None):
        self._olymp_view = view
        self.refresh_dashboard()

    def _olymp_back(self, page):
        ctk.CTkButton(page, text="‹  Барлық олимпиадалар", width=200, height=34, fg_color=self.color("light_blue"),
                      text_color=self.color("primary"), hover_color=self.color("hover"),
                      command=lambda: self._olymp_go(None)).pack(anchor="w", padx=25, pady=(18, 0))

    def _olymp_render_list(self, page):
        teacher = dm.current_role() == "teacher"
        items = cr.list_olympiads()
        self._cr_hero(page, "🥇 Пәндік олимпиада",
                      "Пәндер бойынша білім жарысы: уақытқа сұрақтарға жауап бер, рейтингте көтеріл, медаль жина! "
                      "Тең балл болса — тезірек тапсырған жоғары тұрады.",
                      chips=[("🥇 1-орын", "#F5C542"), ("🥈 2-орын", "#8C96AB"), ("🥉 3-орын", "#C77D3E")])
        states = {s: [o for o in items if o["state"] == s] for s in ("active", "upcoming", "finished")}
        medals = sum(1 for o in items if o["my_result"] and o["my_result"]["place"] <= 3)
        self.stat_tiles(page, (
            ("🔥", "Жүріп жатыр", len(states["active"]), "card_peach", "danger"),
            ("⏳", "Жақында", len(states["upcoming"]), "card_blue", "primary"),
            ("🏁", "Аяқталған", len(states["finished"]), "card_mint", "success"),
            ("👥", "Қатысулар", sum(o["participants"] for o in items), "card_blue", "primary") if teacher
            else ("🏅", "Менің жүлделерім", medals, "card_peach", "warning")))
        if teacher:
            self.section_header(page, "➕", "Жаңа олимпиада", "Сұрақтар пәннің банкінен алынады; кейін өз сұрағыңызды қоса аласыз",
                                "success")
            self._olymp_form(page)
        titles = {"active": ("🔥", "Жүріп жатқан олимпиадалар", "danger"),
                  "upcoming": ("⏳", "Жақында басталады", "primary"),
                  "finished": ("🏁", "Аяқталған олимпиадалар", "success")}
        for state, group in states.items():
            if not group:
                continue
            icon, title, tone = titles[state]
            self.section_header(page, icon, title, cr.OLYMPIAD_STATES[state], tone, len(group))
            grid = ctk.CTkFrame(page, fg_color="transparent")
            grid.pack(fill="x", padx=19)
            self._responsive_grid(grid, [self._olymp_card(grid, o, teacher) for o in group],
                                  ((1000, min(2, len(group))), (0, 1)))
        if not items:
            self.empty_note(page, "🥇", "Олимпиада әлі жоқ", "Оқытушы олимпиада жариялағанда осы жерде пайда болады.")

    def _olymp_form(self, page):
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20, border_width=2,
                            border_color=self.color("light_blue"))
        card.pack(fill="x", padx=25, pady=(0, 6))
        grid = ctk.CTkFrame(card, fg_color="transparent")
        grid.pack(fill="x", padx=14, pady=(14, 0))
        grid.grid_columnconfigure((0, 1, 2), weight=1, uniform="olymp_form")
        w = {}
        subjects = self._subject_options()
        self._cr_field(grid, "Атауы", 0, 0, lambda p: w.setdefault("title", self._cr_entry(
            p, "Мысалы: Python бойынша қысқы олимпиада")), columnspan=2)
        self._cr_field(grid, "Пән", 0, 2, lambda p: w.setdefault("subject", self._cr_combo(p, subjects)))
        today = date.today()
        self._cr_field(grid, "Басталуы", 1, 0, lambda p: w.setdefault("starts", self._cr_entry(
            p, "ДД.АА.ЖЖЖЖ", today.strftime("%d.%m.%Y"))))
        self._cr_field(grid, "Аяқталуы", 1, 1, lambda p: w.setdefault("ends", self._cr_entry(
            p, "ДД.АА.ЖЖЖЖ", (today + timedelta(days=7)).strftime("%d.%m.%Y"))))
        line = ctk.CTkFrame(grid, fg_color="transparent")
        line.grid(row=1, column=2, sticky="ew")
        line.grid_columnconfigure((0, 1), weight=1)
        self._cr_field(line, "Уақыты, мин", 0, 0, lambda p: w.setdefault("duration", self._cr_combo(
            p, ["10", "15", "20", "25", "30", "45", "60"], "20")))
        self._cr_field(line, "Сұрақ саны", 0, 1, lambda p: w.setdefault("count", self._cr_combo(
            p, [str(n) for n in range(5, 17)], "10")))
        for key in ("starts", "ends"):
            self.bind_date_validation(w[key])

        def publish():
            try:
                cr.create_olympiad(w["title"].get(), w["subject"].get(), w["starts"].get(), w["ends"].get(),
                                   w["duration"].get(), w["count"].get())
            except (ValueError, PermissionError) as error:
                self._s_error(error)
                return
            self.refresh_dashboard()
            self.show_toast("🏁 Олимпиада жарияланды — студенттер қатыса алады")
        ctk.CTkButton(card, text="🏁  Олимпиаданы жариялау", height=46, font=(FONT, 15, "bold"),
                      command=publish).pack(fill="x", padx=20, pady=(12, 18))

    def _olymp_card(self, parent, olympiad, teacher):
        color = STATE_COLORS[olympiad["state"]]
        card = ctk.CTkFrame(parent, fg_color=self.color("card"), corner_radius=20, border_width=2, border_color=color)
        head = ctk.CTkFrame(card, fg_color=color, corner_radius=18)
        head.pack(fill="x", padx=3, pady=(3, 0))
        head.grid_columnconfigure(0, weight=1)
        title = ctk.CTkLabel(head, text=olympiad["title"], font=(FONT, 17, "bold"), text_color="#FFFFFF",
                             anchor="w", justify="left", wraplength=360)
        title.grid(row=0, column=0, sticky="ew", padx=16, pady=14)
        self.auto_wrap(title, head, pad=170)
        self.make_chip(head, olympiad["state_label"], "#FFFFFF", color).grid(row=0, column=1, padx=14)
        body = ctk.CTkFrame(card, fg_color="transparent")
        body.pack(fill="x", padx=16, pady=(10, 0))
        self.make_chip(body, "📘 " + olympiad["subject"], self.color("light_blue"), self.color("primary")).pack(
            anchor="w")
        facts = (f"📅 {format_short_date(olympiad['starts_on'])} — {format_short_date(olympiad['ends_on'])}",
                 f"⏱ {olympiad['duration']} мин", f"❓ {olympiad['count']} сұрақ",
                 f"👥 {olympiad['participants']} қатысушы")
        info = ctk.CTkFrame(body, fg_color="transparent")
        info.pack(fill="x", pady=(8, 0))
        info.grid_columnconfigure((0, 1), weight=1)
        for index, fact in enumerate(facts):
            ctk.CTkLabel(info, text=fact, font=(FONT, 13), anchor="w", text_color=self.color("text")).grid(
                row=index // 2, column=index % 2, sticky="w", pady=1)
        ctk.CTkLabel(body, text=f"✍ {olympiad['author']}", font=(FONT, 11), anchor="w",
                     text_color=self.color("secondary")).pack(fill="x", pady=(4, 0))
        leader = olympiad["leader"]
        if leader:
            box = ctk.CTkFrame(body, fg_color=self.color("bg"), corner_radius=12)
            box.pack(fill="x", pady=(8, 0))
            ctk.CTkLabel(box, text=f"👑 Көшбасшы: {leader['name']} · {leader['score']:g} балл",
                         font=(FONT, 13, "bold"), anchor="w", text_color=self.color("text")).pack(
                fill="x", padx=12, pady=8)
        mine = olympiad["my_result"]
        if mine:
            key, _ = ac.grade_band(mine["score"])
            self.make_chip(body, f"Сіздің нәтижеңіз: {mine['score']:g} балл · {mine['medal'] or '🏅'} "
                                 f"{mine['place']}-орын", GRADE_HEX[key],
                           "#3B2A00" if key == "yellow" else "#FFFFFF").pack(anchor="w", pady=(8, 0))
        actions = ctk.CTkFrame(card, fg_color="transparent")
        actions.pack(fill="x", padx=16, pady=(12, 16))
        if not teacher and olympiad["state"] == "active" and not mine:
            ctk.CTkButton(actions, text="🚀  Қатысу", width=150, height=42, font=(FONT, 15, "bold"),
                          fg_color="#F5C542", hover_color="#EAB308", text_color="#3B2A00",
                          command=lambda o=olympiad: self._olymp_start(o["id"])).pack(side="left", padx=(0, 8))
        if olympiad["participants"]:
            ctk.CTkButton(actions, text="🏆 Рейтинг", width=120, height=42,
                          fg_color=self.color("light_blue"), text_color=self.color("primary"),
                          hover_color=self.color("hover"),
                          command=lambda o=olympiad: self._olymp_go(("board", o["id"]))).pack(side="left", padx=(0, 8))
        if (teacher or (mine and olympiad["state"] == "finished")):
            ctk.CTkButton(actions, text="📖 Жауаптар", width=120, height=42, fg_color=self.color("light_blue"),
                          text_color=self.color("primary"), hover_color=self.color("hover"),
                          command=lambda o=olympiad: self._olymp_go(("review", o["id"]))).pack(side="left")
        if teacher:
            ctk.CTkButton(actions, text="🗑", width=42, height=42, fg_color="transparent", border_width=1,
                          border_color=self.color("danger"), text_color=self.color("danger"),
                          hover_color=self.color("hover"),
                          command=lambda o=olympiad: self._olymp_delete(o)).pack(side="right")
            if not olympiad["participants"]:
                ctk.CTkButton(actions, text="➕ Сұрақ", width=110, height=42,
                              command=lambda o=olympiad: self._toggle_question_editor(o["id"])).pack(
                    side="right", padx=8)
                if self._olymp_question_for == olympiad["id"]:
                    self._question_editor(card, olympiad)
        return card

    def _toggle_question_editor(self, olympiad_id):
        self._olymp_question_for = None if self._olymp_question_for == olympiad_id else olympiad_id
        self.refresh_dashboard()

    def _question_editor(self, card, olympiad):
        box = ctk.CTkFrame(card, fg_color=self.color("bg"), corner_radius=16)
        box.pack(fill="x", padx=16, pady=(0, 16))
        ctk.CTkLabel(box, text=f"➕ Өз сұрағыңыз · қазір {olympiad['count']} сұрақ", font=(FONT, 14, "bold"),
                     anchor="w", text_color=self.color("text")).pack(fill="x", padx=14, pady=(12, 4))
        question = self._cr_entry(box, "Сұрақ мәтіні: мысалы, блок-схемадағы ромб нені білдіреді?")
        question.pack(fill="x", padx=14)
        correct = tk.IntVar(value=0)
        options = []
        for index in range(4):
            line = ctk.CTkFrame(box, fg_color="transparent")
            line.pack(fill="x", padx=14, pady=2)
            ctk.CTkRadioButton(line, text="", width=24, variable=correct, value=index).pack(side="left")
            entry = self._cr_entry(line, f"{index + 1}-нұсқа" + (" (дұрыс жауапты сол жақтан белгілеңіз)"
                                                                 if index == 0 else ""), height=36)
            entry.pack(side="left", fill="x", expand=True)
            options.append(entry)

        def save():
            try:
                total = cr.add_olympiad_question(olympiad["id"], question.get(), [o.get() for o in options],
                                                 correct.get())
            except (ValueError, PermissionError) as error:
                self._s_error(error)
                return
            self._olymp_question_for = None
            self.refresh_dashboard()
            self.show_toast(f"➕ Сұрақ қосылды · барлығы {total}")
        ctk.CTkButton(box, text="✓ Сұрақты қосу", height=40, command=save).pack(fill="x", padx=14, pady=(8, 14))

    def _olymp_delete(self, olympiad):
        if not messagebox.askyesno("Smart Student", f"«{olympiad['title']}» олимпиадасын нәтижелерімен бірге өшіру керек пе?",
                                   parent=self):
            return
        cr.delete_olympiad(olympiad["id"])
        self.refresh_dashboard()
        self.show_toast("🗑 Олимпиада өшірілді")

    def _olymp_start(self, olympiad_id):
        try:
            paper = cr.olympiad_paper(olympiad_id)
        except (ValueError, PermissionError) as error:
            self._s_error(error)
            return
        if not messagebox.askyesno(
                "Пәндік олимпиада",
                f"«{paper['title']}» басталады.\n\n⏱ Уақыты: {paper['duration']} минут\n❓ Сұрақ: "
                f"{len(paper['questions'])}\n\nОлимпиаданы бір рет қана тапсыруға болады. Бастаймыз ба?", parent=self):
            return
        self._olymp_session = {"paper": paper, "started": time.monotonic(), "answers": {}}
        self.refresh_dashboard()

    def _olymp_render_session(self):
        session = self._olymp_session
        paper = session["paper"]
        header = ctk.CTkFrame(self.content_frame, fg_color=HERO, corner_radius=0, border_width=0)
        header.pack(fill="x")
        header.grid_columnconfigure(0, weight=1)
        ctk.CTkLabel(header, text=f"🥇 {paper['title']}", font=(FONT, 20, "bold"), text_color="#FFFFFF",
                     anchor="w").grid(row=0, column=0, sticky="w", padx=26, pady=(16, 0))
        self._olymp_progress = ctk.CTkLabel(header, text="", font=(FONT, 13), text_color=HERO_TEXT, anchor="w")
        self._olymp_progress.grid(row=1, column=0, sticky="w", padx=26)
        self._olymp_bar = ctk.CTkProgressBar(header, height=8, fg_color="#2A3170", progress_color="#F5C542")
        self._olymp_bar.grid(row=2, column=0, sticky="ew", padx=26, pady=(6, 16))
        self._olymp_timer = ctk.CTkLabel(header, text="--:--", font=(FONT, 34, "bold"), text_color="#F5C542")
        self._olymp_timer.grid(row=0, column=1, rowspan=3, padx=20)
        ctk.CTkButton(header, text="✅ Тапсыру", width=140, height=44, font=(FONT, 15, "bold"),
                      fg_color="#16A34A", hover_color="#12833C",
                      command=self._olymp_submit).grid(row=0, column=2, rowspan=3, padx=(0, 24))
        page = self._cr_page()
        for index, question in enumerate(paper["questions"]):
            card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18, border_width=2,
                                border_color=self.color("border"))
            card.pack(fill="x", padx=25, pady=(16 if index == 0 else 6, 6))
            top = ctk.CTkFrame(card, fg_color="transparent")
            top.pack(fill="x", padx=18, pady=(14, 0))
            self.make_chip(top, f"Сұрақ {index + 1}/{len(paper['questions'])}", self.color("primary"),
                           "#FFFFFF").pack(side="left")
            text = ctk.CTkLabel(card, text=question["q"], font=(FONT, 17, "bold"), anchor="w", justify="left",
                                wraplength=800, text_color=self.color("text"))
            text.pack(fill="x", padx=18, pady=(8, 6))
            self.auto_wrap(text, card, pad=64)
            variable = tk.IntVar(value=session["answers"].get(index, -1))
            for value, option in enumerate(question["options"]):
                ctk.CTkRadioButton(card, text=option, variable=variable, value=value, font=(FONT, 15),
                                   text_color=self.color("text"),
                                   command=lambda i=index, v=variable, c=card: self._olymp_answer(i, v, c)).pack(
                    anchor="w", padx=26, pady=5)
            ctk.CTkFrame(card, fg_color="transparent", height=8).pack()
            if index in session["answers"]:
                card.configure(border_color=self.color("success"))
        ctk.CTkButton(page, text="✅  Жауаптарды тапсыру", height=52, font=(FONT, 17, "bold"), fg_color="#16A34A",
                      hover_color="#12833C", command=self._olymp_submit).pack(fill="x", padx=25, pady=(12, 24))
        self._olymp_update_progress()
        self._olymp_tick()

    def _olymp_answer(self, index, variable, card):
        self._olymp_session["answers"][index] = variable.get()
        card.configure(border_color=self.color("success"))
        self._olymp_update_progress()

    def _olymp_update_progress(self):
        session = self._olymp_session
        total = len(session["paper"]["questions"])
        done = len(session["answers"])
        try:
            self._olymp_progress.configure(text=f"{session['paper']['subject']} · жауап берілді: {done}/{total}")
            self._olymp_bar.set(done / total if total else 0)
        except tk.TclError:
            pass

    def _olymp_tick(self):
        session = self._olymp_session
        if not session:
            return
        left = session["paper"]["duration"] * 60 - (time.monotonic() - session["started"])
        if left <= 0:
            self._olymp_submit(auto=True)
            return
        try:
            self._olymp_timer.configure(text=f"⏱ {_clock(left)}",
                                        text_color="#EF4444" if left < 60 else "#F5C542")
        except tk.TclError:
            return
        self._flow_after(500, self._olymp_tick)

    def _olymp_submit(self, auto=False):
        session = self._olymp_session
        if not session:
            return
        total = len(session["paper"]["questions"])
        missing = total - len(session["answers"])
        if not auto and not messagebox.askyesno(
                "Пәндік олимпиада", (f"{missing} сұраққа жауап берілмеді.\n" if missing else "") +
                "Жауаптарды тапсырамыз ба? Кейін өзгерту мүмкін емес.", parent=self):
            return
        try:
            result = cr.submit_olympiad(session["paper"]["id"], session["answers"],
                                        time.monotonic() - session["started"])
        except (ValueError, PermissionError) as error:
            self._olymp_session = None
            self._s_error(error)
            self._olymp_go(None)
            return
        self._olymp_session = None
        self._olymp_view = ("result", {**result, "id": session["paper"]["id"], "title": session["paper"]["title"]})
        self.refresh_dashboard()
        if auto:
            self.show_toast("⏰ Уақыт бітті — жауаптар автоматты түрде тапсырылды")

    def _olymp_render_result(self, page, result):
        self._olymp_back(page)
        key, label = ac.grade_band(result["score"])
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=24, border_width=3,
                            border_color=GRADE_HEX[key])
        card.pack(fill="x", padx=25, pady=(14, 6))
        medal = cr.MEDALS.get(result["place"], "🎉")
        ctk.CTkLabel(card, text=medal, font=(FONT, 64)).pack(pady=(22, 0))
        headline = ("Құттықтаймыз! Жүлделі орын 🎉" if result["place"] <= 3 else
                    "Жарайсың! Жақсы нәтиже" if result["score"] >= 70 else "Жауаптарыңыз қабылданды")
        ctk.CTkLabel(card, text=headline, font=(FONT, 22, "bold"),
                     text_color=self.color("text")).pack()
        ctk.CTkLabel(card, text=result["title"], font=(FONT, 14), text_color=self.color("secondary")).pack(pady=(2, 8))
        score = ctk.CTkLabel(card, text="0", font=(FONT, 64, "bold"), text_color=GRADE_TEXT[key])
        score.pack()
        self.count_up(score, result["score"], fmt="{:.1f}", steps=28)
        ctk.CTkLabel(card, text=f"балл · {label}", font=(FONT, 15, "bold"), text_color=GRADE_TEXT[key]).pack()
        facts = ctk.CTkFrame(card, fg_color="transparent")
        facts.pack(pady=(16, 8))
        for icon, value, caption in (("🏅", f"{result['place']}-орын", f"{result['participants']} қатысушы ішінде"),
                                     ("✅", f"{result['correct']}/{result['total']}", "дұрыс жауап"),
                                     ("⏱", _clock(result["seconds"]), "жұмсалған уақыт")):
            tile = ctk.CTkFrame(facts, fg_color=self.color("bg"), corner_radius=16, width=170)
            tile.pack(side="left", padx=8)
            ctk.CTkLabel(tile, text=f"{icon} {value}", font=(FONT, 20, "bold"), text_color=self.color("text")).pack(
                padx=22, pady=(14, 0))
            ctk.CTkLabel(tile, text=caption, font=(FONT, 12), text_color=self.color("secondary")).pack(
                padx=22, pady=(0, 14))
        ctk.CTkButton(card, text="🏆  Рейтингті көру", width=220, height=46, font=(FONT, 15, "bold"),
                      command=lambda: self._olymp_go(("board", result["id"]))).pack(pady=(10, 26))

    def _olymp_render_board(self, page, olympiad_id):
        self._olymp_back(page)
        data = cr.leaderboard(olympiad_id)
        olympiad, board = data["olympiad"], data["board"]
        me = dm.current_user_id()
        self._cr_hero(page, f"🏆 {olympiad['title']}",
                      f"{olympiad['subject']} · {format_short_date(olympiad['starts_on'])} — "
                      f"{format_short_date(olympiad['ends_on'])} · {olympiad['count']} сұрақ · {len(board)} қатысушы",
                      chips=[(cr.OLYMPIAD_STATES[olympiad["state"]], STATE_COLORS[olympiad["state"]])])
        if not board:
            self.empty_note(page, "🏆", "Әзірге қатысушы жоқ", "Алғашқы болып қатысып, көшбасшы бол!")
            return
        self.section_header(page, "🏅", "Жүлдегерлер", "Балл бойынша, тең болса — уақыт бойынша", "warning")
        podium = ctk.CTkFrame(page, fg_color="transparent")
        podium.pack(fill="x", padx=25)
        podium.grid_columnconfigure((0, 1, 2), weight=1, uniform="podium")
        for column, place in enumerate((2, 1, 3)):
            if place > len(board):
                continue
            winner = board[place - 1]
            color, height = PODIUM[place]
            spot = ctk.CTkFrame(podium, fg_color="transparent")
            spot.grid(row=0, column=column, sticky="s", padx=8)
            ctk.CTkLabel(spot, text=winner["medal"], font=(FONT, 44 if place == 1 else 36)).pack()
            self.make_avatar(spot, winner["name"], size=58 if place == 1 else 50,
                             fg_color=GROUP_COLORS.get(winner["group"], self.color("primary"))).pack(pady=4)
            ctk.CTkLabel(spot, text=winner["name"], font=(FONT, 15, "bold"), text_color=self.color("text")).pack()
            key, _ = ac.grade_band(winner["score"])
            self.make_chip(spot, f"{winner['score']:g} балл · ⏱ {_clock(winner['seconds'])}", GRADE_HEX[key],
                           "#3B2A00" if key == "yellow" else "#FFFFFF").pack(pady=(4, 6))
            block = ctk.CTkFrame(spot, fg_color=color, corner_radius=14, height=height, width=200)
            block.pack(fill="x")
            block.pack_propagate(False)
            ctk.CTkLabel(block, text=str(place), font=(FONT, 40, "bold"), text_color="#FFFFFF").place(
                relx=.5, rely=.5, anchor="center")
        self._group_battle(page, data["groups"])
        self.section_header(page, "📋", "Толық рейтинг", "Сіздің жолыңыз белгіленген", "primary", len(board))
        table = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20)
        table.pack(fill="x", padx=25, pady=(0, 6))
        inner = ctk.CTkFrame(table, fg_color="transparent")
        inner.pack(fill="x", padx=10, pady=10)
        for column, weight in enumerate((0, 3, 1, 1, 1)):
            inner.grid_columnconfigure(column, weight=weight)
        for column, caption in enumerate(("Орын", "Студент", "Тобы", "Балл", "Уақыт")):
            head = ctk.CTkFrame(inner, fg_color=self.color("light_blue"), corner_radius=0)
            head.grid(row=0, column=column, sticky="nsew")
            ctk.CTkLabel(head, text=caption, font=(FONT, 13, "bold"), anchor="w", height=38,
                         text_color=self.color("primary")).pack(fill="x", padx=12)
        for index, row in enumerate(board, start=1):
            mine = row["student_id"] == me
            fill = self.color("card_peach") if mine else (self.color("bg") if index % 2 == 0 else self.color("card"))
            key, _ = ac.grade_band(row["score"])
            values = (f"{row['medal']} {row['place']}" if row["medal"] else str(row["place"]),
                      row["name"] + ("  · Сіз" if mine else ""), None, None, _clock(row["seconds"]))
            for column, value in enumerate(values):
                cell = ctk.CTkFrame(inner, fg_color=fill, corner_radius=0)
                cell.grid(row=index, column=column, sticky="nsew")
                if column == 2:
                    self.make_chip(cell, f"{row['group']} тобы", GROUP_COLORS.get(row["group"], "#64748B"),
                                   "#FFFFFF").pack(anchor="w", padx=12, pady=8)
                elif column == 3:
                    self.make_chip(cell, f"{row['score']:g}", GRADE_HEX[key],
                                   "#3B2A00" if key == "yellow" else "#FFFFFF").pack(anchor="w", padx=12, pady=8)
                else:
                    ctk.CTkLabel(cell, text=value, font=(FONT, 14, "bold" if mine or column == 0 else "normal"),
                                 anchor="w", text_color=self.color("text")).pack(fill="x", padx=12, pady=8)
        if olympiad["state"] == "finished" or dm.current_role() == "teacher":
            if dm.current_role() == "teacher" or any(r["student_id"] == me for r in board):
                ctk.CTkButton(page, text="📖  Жауаптарды талдау", height=44, width=230,
                              command=lambda: self._olymp_go(("review", olympiad_id))).pack(anchor="w", padx=25,
                                                                                            pady=(10, 0))

    def _group_battle(self, page, groups):
        if not any(g["count"] for g in groups.values()):
            return
        self.section_header(page, "⚔", "Топтар жарысы", "Әр топтың орташа балы", "primary")
        card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=20)
        card.pack(fill="x", padx=25, pady=(0, 6))
        best = max((g["average"] or 0) for g in groups.values())
        for group, info in groups.items():
            line = ctk.CTkFrame(card, fg_color="transparent")
            line.pack(fill="x", padx=20, pady=(14, 4))
            line.grid_columnconfigure(1, weight=1)
            crown = " 👑" if info["average"] and info["average"] == best else ""
            ctk.CTkLabel(line, text=f"{'🅰' if group == 'А' else '🅱'} {group} тобы{crown}", font=(FONT, 15, "bold"),
                         width=140, anchor="w", text_color=self.color("text")).grid(row=0, column=0, sticky="w")
            bar = ctk.CTkProgressBar(line, height=16, fg_color=self.color("track"), progress_color=GROUP_COLORS[group])
            bar.grid(row=0, column=1, sticky="ew", padx=12)
            self.fill_bar(bar, (info["average"] or 0) / 100)
            ctk.CTkLabel(line, text=f"{info['average']:g} балл · {info['count']} қатысушы" if info["average"] is not None
                         else "қатысқан жоқ", font=(FONT, 13, "bold"), width=190, anchor="e",
                         text_color=self.color("text")).grid(row=0, column=2, sticky="e")
        ctk.CTkFrame(card, fg_color="transparent", height=10).pack()

    def _olymp_render_review(self, page, olympiad_id):
        self._olymp_back(page)
        try:
            questions = cr.olympiad_review(olympiad_id)
        except (ValueError, PermissionError) as error:
            self.empty_note(page, "🔒", "Жауаптар әлі жабық", str(error))
            return
        teacher = dm.current_role() == "teacher"
        right = sum(q["chosen"] == q["answer"] for q in questions)
        self.section_header(page, "📖", "Жауаптарды талдау",
                            "Дұрыс жауап жасылмен белгіленген" if teacher
                            else f"Сіз {right}/{len(questions)} сұраққа дұрыс жауап бердіңіз", "success", len(questions))
        for index, question in enumerate(questions, start=1):
            ok = question["chosen"] == question["answer"]
            card = ctk.CTkFrame(page, fg_color=self.color("card"), corner_radius=18, border_width=2,
                                border_color=self.color("border") if teacher else
                                (self.color("success") if ok else self.color("danger")))
            card.pack(fill="x", padx=25, pady=6)
            text = ctk.CTkLabel(card, text=f"{index}. {question['q']}", font=(FONT, 16, "bold"), anchor="w",
                                justify="left", wraplength=800, text_color=self.color("text"))
            text.pack(fill="x", padx=18, pady=(14, 6))
            self.auto_wrap(text, card, pad=64)
            for value, option in enumerate(question["options"]):
                if value == question["answer"]:
                    mark, color = "✅", self.color("success")
                elif value == question["chosen"]:
                    mark, color = "❌", self.color("danger")
                else:
                    mark, color = "▫", self.color("secondary")
                ctk.CTkLabel(card, text=f"{mark}  {option}", font=(FONT, 14, "bold" if mark != "▫" else "normal"),
                             anchor="w", text_color=color).pack(fill="x", padx=26, pady=2)
            if not teacher and question["chosen"] is None:
                ctk.CTkLabel(card, text="Жауап берілмеген", font=(FONT, 12), anchor="w",
                             text_color=self.color("warning")).pack(fill="x", padx=26)
            ctk.CTkFrame(card, fg_color="transparent", height=8).pack()

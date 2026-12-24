"""Qadam Desk: a real Python/Flet workspace, desktop and browser."""

from __future__ import annotations

import argparse
import logging
import os
from datetime import date, datetime, timedelta

import flet as ft

from store import PRIORITIES, PROJECTS, STATUSES, Store, today

ACCENT = "#B4EB85"
INK = "#19352A"
MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"]
VIEWS = {
    "overview": ("Шолу", ft.Icons.GRID_VIEW_ROUNDED),
    "tasks": ("Тапсырмалар", ft.Icons.TASK_ALT_ROUNDED),
    "projects": ("Жобалар", ft.Icons.FOLDER_OUTLINED),
    "analytics": ("Аналитика", ft.Icons.INSERT_CHART_OUTLINED_ROUNDED),
}


class Workspace:
    def __init__(self, page: ft.Page):
        self.page = page
        self.store = Store()
        self.view = "overview"
        self.query = ""
        self.status_filter = "all"
        self.project_filter = "all"
        self.board = False
        self.dark = self.store.get_setting("dark") == "1"
        self.page.title = "Qadam Desk · Жұмыс кеңістігі"
        self.page.padding = 0
        self.page.spacing = 0
        self.page.window.width = 1440
        self.page.window.height = 940
        self.page.window.min_width = 420
        self.page.window.min_height = 600
        self.page.on_resize = self.resize
        self.body = ft.Column(spacing=22, scroll=ft.ScrollMode.AUTO, expand=True)
        self.side = ft.Container()
        self.header = ft.Container()
        self.search = ft.TextField(
            hint_text="Тапсырманы іздеу…", prefix_icon=ft.Icons.SEARCH_ROUNDED,
            text_size=13, height=44,
            on_change=self.search_changed, content_padding=ft.Padding.symmetric(horizontal=12, vertical=10),
        )
        self.shell = ft.Row(spacing=0, expand=True, vertical_alignment=ft.CrossAxisAlignment.STRETCH)
        self.page.add(self.shell)
        self.build_shell()

    @property
    def colors(self):
        if self.dark:
            return {"bg": "#0D1713", "surface": "#17251E", "text": "#E9F1EB", "muted": "#9BAB9F", "line": "#2A3B30", "soft": "#22352A"}
        return {"bg": "#F5F7F4", "surface": "#FFFFFF", "text": "#213D30", "muted": "#7A8980", "line": "#E8EDE7", "soft": "#F4F7F1"}

    @property
    def width(self):
        return self.page.width or 1440

    def text(self, value, size=14, color=None, weight=None, **kwargs):
        return ft.Text(str(value), size=size, color=color or self.colors["text"], weight=weight, **kwargs)

    def muted(self, value, size=12, **kwargs):
        return self.text(value, size, self.colors["muted"], **kwargs)

    def tag(self, label, color="#61844D", bg="#EFF7E8"):
        return ft.Container(self.text(label, 10, color, ft.FontWeight.W_600), bgcolor=bg, padding=ft.Padding.symmetric(horizontal=9, vertical=5), border_radius=7)

    def panel(self, content, padding=22, **kwargs):
        return ft.Container(content, bgcolor=self.colors["surface"], padding=padding, border_radius=18, border=ft.Border.all(1, self.colors["line"]), **kwargs)

    def button(self, label, callback, icon=ft.Icons.ADD_ROUNDED, primary=True):
        return ft.Button(
            content=label, icon=icon, on_click=callback,
            height=43,
            style=ft.ButtonStyle(
                bgcolor=ACCENT if primary else self.colors["soft"],
                color=INK if primary else self.colors["text"],
                shape=ft.RoundedRectangleBorder(radius=11),
                padding=ft.Padding.symmetric(horizontal=18),
                elevation=0,
            ),
        )

    def section_title(self, title, subtitle=None, action=None):
        return ft.Row([
            ft.Column([self.text(title, 17, weight=ft.FontWeight.W_600)] + ([self.muted(subtitle)] if subtitle else []), spacing=4, expand=True),
            *([action] if action else []),
        ], alignment=ft.MainAxisAlignment.SPACE_BETWEEN)

    def build_shell(self):
        c = self.colors
        self.page.bgcolor = c["bg"]
        self.page.theme_mode = ft.ThemeMode.DARK if self.dark else ft.ThemeMode.LIGHT
        self.page.theme = ft.Theme(font_family="Segoe UI", color_scheme_seed="#6F9C50")
        compact = self.width < 1150
        mobile = self.width < 700
        self.side.width = 78 if compact else 228
        self.side.bgcolor = "#162B22"
        self.side.padding = ft.Padding.symmetric(horizontal=14, vertical=30)
        self.side.visible = not mobile
        logo = ft.Container(ft.Icon(ft.Icons.LAYERS_ROUNDED, color=INK, size=25), width=43, height=43, bgcolor=ACCENT, border_radius=13, alignment=ft.Alignment.CENTER)
        brand = ft.Row([logo] + ([] if compact else [ft.Column([self.text("qadam", 25, "#FFFFFF", ft.FontWeight.BOLD), self.text("WORKSPACE", 9, "#9FB4A5")], spacing=0)]), spacing=12)
        nav_controls = []
        for key, (label, icon) in VIEWS.items():
            selected = self.view == key
            fg = ACCENT if selected else "#A8BBAE"
            nav_controls.append(ft.Container(
                ft.Row([ft.Icon(icon, size=20, color=fg)] + ([] if compact else [self.text(label, 13, fg, ft.FontWeight.W_600 if selected else None)]), spacing=13),
                bgcolor="#2B4334" if selected else None, padding=14, border_radius=11,
                on_click=lambda e, v=key: self.navigate(v), tooltip=label,
            ))
        sidebar_children = [brand, ft.Container(height=32)]
        if not compact:
            sidebar_children.append(self.text("ЖҰМЫС КЕҢІСТІГІ", 9, "#789382", ft.FontWeight.W_600))
        sidebar_children += nav_controls
        if not compact:
            sidebar_children += [ft.Container(height=24), self.text("ЖОБАЛАР", 9, "#789382", ft.FontWeight.W_600)]
            for project, data in PROJECTS.items():
                sidebar_children.append(ft.Container(ft.Row([ft.Container(width=7, height=7, bgcolor=data["color"], border_radius=4), self.text(project, 12, "#B2C4B7")], spacing=12), padding=ft.Padding.symmetric(vertical=9, horizontal=8), on_click=lambda e, p=project: self.open_project(p)))
        sidebar_children += [ft.Container(expand=True)]
        if not compact and (self.page.height or 900) > 800:
            sidebar_children.append(ft.Container(ft.Column([
                ft.Icon(ft.Icons.AUTO_AWESOME_ROUNDED, color=ACCENT, size=23),
                self.text("Идеядан нәтижеге", 13, "#EAF3E8", ft.FontWeight.W_600),
                self.text("Әр үлкен жоба алғашқы\nқадамнан басталады.", 11, "#9FB4A5"),
            ], spacing=11), bgcolor="#223B2C", border_radius=14, padding=17))
        sidebar_children += [ft.Container(height=14), ft.Container(ft.Row([
            ft.CircleAvatar(content=self.text("С", 13, INK, ft.FontWeight.BOLD), bgcolor=ACCENT, radius=16),
            *([] if compact else [ft.Column([self.text("Сіздің кеңістігіңіз", 12, "#FFFFFF", ft.FontWeight.W_600), self.text("Жеке жұмыс орны", 10, "#92AA99")], spacing=2)]),
        ], spacing=10), padding=4)]
        self.side.content = ft.Column(sidebar_children, spacing=7, expand=True)
        self.search.width = 180 if self.width < 1050 else 265
        self.search.bgcolor = c["surface"]
        self.search.border = ft.OutlineInputBorder(border_radius=12, side=ft.BorderSide(1, c["line"]))
        self.search.color = c["text"]
        d = today()
        heading = ft.Column([self.muted("Жеке кеңістік  /  " + VIEWS[self.view][0], 11), self.text("Жұмыс кеңістігі", 22, weight=ft.FontWeight.W_600)], spacing=5, expand=True)
        theme_button = ft.IconButton(icon=ft.Icons.LIGHT_MODE_OUTLINED if self.dark else ft.Icons.DARK_MODE_OUTLINED, tooltip="Жарық тақырып" if self.dark else "Қараңғы тақырып", icon_color=c["text"], on_click=self.toggle_theme)
        self.header.padding = ft.Padding.only(left=28, right=28, top=22, bottom=20)
        self.header.border = ft.Border(bottom=ft.BorderSide(1, c["line"]))
        self.header.content = ft.Column([
            ft.Row([heading, *([] if mobile else [self.search]), theme_button, ft.CircleAvatar(content=self.text("С", 12, INK, ft.FontWeight.BOLD), bgcolor="#E0EED2", radius=18)], spacing=15),
            *([ft.Row([ft.IconButton(icon=icon, tooltip=label, icon_color=ACCENT if self.view == key else c["muted"], on_click=lambda e, v=key: self.navigate(v)) for key, (label, icon) in VIEWS.items()], alignment=ft.MainAxisAlignment.SPACE_AROUND), self.search] if mobile else []),
        ], spacing=12)
        if mobile:
            self.search.width = None
        main = ft.Column([self.header, ft.Container(self.body, padding=18 if mobile else 28, expand=True)], spacing=0, expand=True)
        self.shell.controls = [self.side, ft.Container(main, expand=True)]
        self.render()

    def resize(self, e):
        self.build_shell()

    def navigate(self, view):
        self.view = view
        self.query = ""
        self.search.value = ""
        self.project_filter = "all"
        self.build_shell()

    def open_project(self, project):
        self.view = "tasks"
        self.project_filter = project
        self.query = ""
        self.search.value = ""
        self.build_shell()

    def search_changed(self, e):
        self.query = e.control.value or ""
        if self.view != "tasks":
            self.view = "tasks"
            self.build_shell()
        else:
            self.render()

    def toggle_theme(self, e):
        self.dark = not self.dark
        self.store.set_setting("dark", "1" if self.dark else "0")
        self.build_shell()

    def notify(self, message):
        self.page.show_dialog(ft.SnackBar(ft.Text(message), bgcolor="#294B35"))

    def progress_ring(self, value, size=108):
        return ft.Stack([
            ft.ProgressRing(value=value / 100, width=size, height=size, stroke_width=9, color=ACCENT, bgcolor="#35553C"),
            ft.Container(ft.Column([self.text(f"{value}%", 27, "#FFFFFF", ft.FontWeight.W_600), self.text("аяқталды", 10, "#B2C7B1")], spacing=0, horizontal_alignment=ft.CrossAxisAlignment.CENTER, alignment=ft.MainAxisAlignment.CENTER), width=size, height=size),
        ], width=size, height=size)

    def hero(self):
        metrics = self.store.metrics()
        d = today()
        left = ft.Column([
            ft.Row([ft.Container(width=6, height=6, border_radius=3, bgcolor=ACCENT), self.text(f"{d.day} {MONTHS[d.month - 1]} {d.year}", 11, "#B7CCB4")], spacing=8),
            self.text("Бір қадам алға.", 31 if self.width > 1000 else 25, "#F2F8EB", ft.FontWeight.W_600),
            self.text("Идеяларыңызды нақты нәтижеге айналдырыңыз.\nБүгінгі жұмыстың бәрі бір жерде.", 12, "#B7CCB4"),
            ft.Container(height=2),
            self.button("Жаңа тапсырма", lambda e: self.task_dialog()),
        ], spacing=11, expand=True)
        return ft.Container(ft.Row([left, *([ft.Column([self.progress_ring(metrics["progress"]), self.text(f"{metrics['done']} / {metrics['total']} тапсырма", 11, "#B7CCB4")], spacing=10, horizontal_alignment=ft.CrossAxisAlignment.CENTER)] if self.width > 800 else [])], spacing=24), bgcolor="#23452F", padding=28, border_radius=20)

    def metric_cards(self):
        m = self.store.metrics()
        values = [("Барлық тапсырма", m["total"], "Жұмыс кеңістігінде", ft.Icons.TASK_ALT_ROUNDED, "#E9F3DF", "#709E4B"),
                  ("Орындалуда", sum(t["status"] == "doing" for t in self.store.tasks()), "Қазір назарда", ft.Icons.BOLT_ROUNDED, "#FFF2DA", "#B78636"),
                  ("Аяқталды", m["done"], f"Жалпы жұмыстың {m['progress']}%-ы", ft.Icons.CHECK_CIRCLE_OUTLINE_ROUNDED, "#E8EEF9", "#6D8CB9"),
                  ("Белсенді жобалар", sum(any(t["project"] == p and t["status"] != "done" for t in self.store.tasks()) for p in PROJECTS), "Идеядан өнімге", ft.Icons.FOLDER_OUTLINED, "#F0E9F8", "#9A7CBD")]
        return ft.ResponsiveRow([
            self.panel(ft.Column([
                ft.Row([self.muted(label, 11), ft.Container(expand=True), ft.Container(ft.Icon(icon, size=18, color=fg), padding=8, bgcolor=bg, border_radius=10)], spacing=4),
                self.text(value, 30, weight=ft.FontWeight.W_600), self.muted(caption, 10),
            ], spacing=7), padding=18, col={"xs": 6, "lg": 3})
            for label, value, caption, icon, bg, fg in values
        ], spacing=14, run_spacing=14)

    def due_label(self, task):
        due = date.fromisoformat(task["due_date"])
        delta = (due - today()).days
        if delta == 0:
            return "Бүгін"
        if delta == 1:
            return "Ертең"
        return f"{due.day} {MONTHS[due.month - 1]}"

    def status_tag(self, status):
        colors = {"todo": ("#7D8792", "#EFF2F5"), "doing": ("#A77F30", "#FCF3DC"), "done": ("#5C8A43", "#ECF6E5")}
        return self.tag(STATUSES[status], *colors[status])

    def task_row(self, task):
        done = task["status"] == "done"
        return ft.Container(ft.Row([
            ft.Checkbox(value=done, on_change=lambda e, t=task: self.change_status(t["id"], "done" if e.control.value else "todo"), active_color="#719E50", check_color="#FFFFFF"),
            ft.Container(ft.Column([
                self.text(task["title"], 12, weight=ft.FontWeight.W_500, max_lines=1, overflow=ft.TextOverflow.ELLIPSIS),
                self.muted(task["project"] + "  ·  " + self.due_label(task), 10),
            ], spacing=5), expand=True, on_click=lambda e, t=task: self.task_dialog(t), tooltip="Тапсырманы өңдеу"),
            *([self.status_tag(task["status"])] if self.width > 950 else []),
            ft.IconButton(icon=ft.Icons.EDIT_OUTLINED, icon_size=17, icon_color=self.colors["muted"], tooltip="Өңдеу", on_click=lambda e, t=task: self.task_dialog(t)),
        ], spacing=4), padding=ft.Padding.symmetric(vertical=8), border=ft.Border(bottom=ft.BorderSide(1, self.colors["line"])))

    def empty(self):
        return ft.Container(ft.Column([
            ft.Icon(ft.Icons.CHECKLIST_ROUNDED, size=40, color=self.colors["muted"]),
            self.text("Тапсырма табылмады", 17, weight=ft.FontWeight.W_600),
            self.muted("Іздеуді өзгертіңіз немесе жаңа тапсырма қосыңыз."),
            self.button("Тапсырма қосу", lambda e: self.task_dialog()),
        ], horizontal_alignment=ft.CrossAxisAlignment.CENTER, spacing=15), alignment=ft.Alignment.CENTER, padding=32)

    def activity_panel(self):
        rows = []
        for item in self.store.activities(4):
            time = datetime.fromisoformat(item["created_at"])
            rows.append(ft.Row([
                ft.Container(ft.Icon(ft.Icons.CHECK_ROUNDED, size=15, color="#759959"), bgcolor=self.colors["soft"], padding=7, border_radius=9),
                ft.Column([self.text(item["title"], 11, weight=ft.FontWeight.W_600), self.muted(item["detail"], 10, max_lines=2, overflow=ft.TextOverflow.ELLIPSIS), self.muted(time.strftime("%d.%m · %H:%M"), 9)], spacing=5, expand=True),
            ], vertical_alignment=ft.CrossAxisAlignment.START, spacing=10))
        return self.panel(ft.Column([self.section_title("Соңғы әрекеттер"), ft.Container(height=2), *rows], spacing=19))

    def weekly_chart(self):
        tasks = self.store.tasks()
        days = [today() - timedelta(days=6 - i) for i in range(7)]
        values = [sum(bool(t["completed_at"]) and t["completed_at"][:10] == d.isoformat() for t in tasks) for d in days]
        peak = max(max(values), 1)
        names = ["Дс", "Сс", "Ср", "Бс", "Жм", "Сб", "Жс"]
        bars = []
        for d, count in zip(days, values):
            bars.append(ft.Column([
                self.muted(str(count), 10),
                ft.Container(height=105, alignment=ft.Alignment.BOTTOM_CENTER, content=ft.Container(height=max(5, 85 * count / peak), width=26, bgcolor=ACCENT if d == today() else ("#3E5C41" if self.dark else "#DDE9D3"), border_radius=7)),
                self.muted(names[d.weekday()], 10),
            ], spacing=6, horizontal_alignment=ft.CrossAxisAlignment.CENTER, expand=True))
        return self.panel(ft.Column([
            self.section_title("Апталық нәтиже", "Соңғы 7 күнде аяқталған тапсырмалар"),
            ft.Row(bars, alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
        ], spacing=15))

    def project_card(self, name):
        project = PROJECTS[name]
        tasks = [t for t in self.store.tasks() if t["project"] == name]
        done = sum(t["status"] == "done" for t in tasks)
        ratio = done / len(tasks) if tasks else 0
        return self.panel(ft.Column([
            ft.Row([ft.Container(self.text(project["initials"], 13, INK, ft.FontWeight.W_600), bgcolor=project["color"], border_radius=11, padding=12), ft.Container(expand=True), ft.Icon(ft.Icons.ARROW_OUTWARD_ROUNDED, size=17, color=self.colors["muted"])]),
            self.text(name, 15, weight=ft.FontWeight.W_600),
            self.muted(project["description"], 11),
            ft.Container(height=3),
            ft.Row([self.muted(f"{done}/{len(tasks)} тапсырма", 10), ft.Container(expand=True), self.text(f"{round(ratio * 100)}%", 11, weight=ft.FontWeight.W_600)]),
            ft.ProgressBar(value=ratio, height=5, color=project["color"], bgcolor=self.colors["soft"], border_radius=4),
        ], spacing=12), padding=18, col={"xs": 12, "md": 6, "xl": 4}, on_click=lambda e: self.open_project(name), tooltip="Жобаның тапсырмаларын ашу")

    def dashboard(self):
        active = sorted((t for t in self.store.tasks() if t["status"] != "done"), key=lambda t: t["due_date"])[:4]
        work = self.panel(ft.Column([
            self.section_title("Назардағы тапсырмалар", f"{len(active)} жақын міндет", ft.TextButton("Барлығын көру", on_click=lambda e: self.navigate("tasks"))),
            *([self.task_row(t) for t in active] if active else [self.empty()]),
        ], spacing=3))
        return [self.hero(), self.metric_cards(), ft.ResponsiveRow([
            ft.Column([work], col={"xs": 12, "xl": 8}),
            ft.Column([self.activity_panel()], col={"xs": 12, "xl": 4}),
        ], spacing=18, run_spacing=18), self.section_title("Сіздің жобаларыңыз", "Үш бағыт. Бір ортақ мақсат."), ft.ResponsiveRow([self.project_card(name) for name in PROJECTS], spacing=14, run_spacing=14)]

    def filtered_tasks(self):
        return [t for t in self.store.tasks()
                if (not self.query or self.query.casefold() in (t["title"] + " " + t["notes"] + " " + t["project"]).casefold())
                and (self.status_filter == "all" or t["status"] == self.status_filter)
                and (self.project_filter == "all" or t["project"] == self.project_filter)]

    def filter_changed(self, e, kind):
        setattr(self, kind, e.control.value)
        self.render()

    def task_board_card(self, task):
        priority_color = {"high": "#BB795E", "medium": "#B39952", "low": "#7B9B71"}[task["priority"]]
        return self.panel(ft.Column([
            ft.Row([self.tag(PRIORITIES[task["priority"]], priority_color, self.colors["soft"]), ft.Container(expand=True), ft.IconButton(icon=ft.Icons.EDIT_OUTLINED, icon_size=16, tooltip="Өңдеу", on_click=lambda e: self.task_dialog(task))], spacing=0),
            self.text(task["title"], 13, weight=ft.FontWeight.W_600),
            self.muted(task["project"], 10),
            ft.Row([ft.Icon(ft.Icons.CALENDAR_TODAY_OUTLINED, size=12, color=self.colors["muted"]), self.muted(self.due_label(task), 10), ft.Container(expand=True), ft.IconButton(icon=ft.Icons.REPLAY_ROUNDED if task["status"] == "done" else ft.Icons.ARROW_FORWARD_ROUNDED, icon_size=16, tooltip="Жоспарға қайтару" if task["status"] == "done" else "Келесі күйге өткізу", on_click=lambda e: self.cycle_status(task))], spacing=5),
        ], spacing=10), padding=14)

    def tasks_view(self):
        tasks = self.filtered_tasks()
        status = ft.Dropdown(label="Күйі", value=self.status_filter, options=[ft.DropdownOption("all", "Барлық күй")] + [ft.DropdownOption(k, v) for k, v in STATUSES.items()], width=180, text_size=12, dense=True, on_select=lambda e: self.filter_changed(e, "status_filter"))
        project = ft.Dropdown(label="Жоба", value=self.project_filter, options=[ft.DropdownOption("all", "Барлық жоба")] + [ft.DropdownOption(k, k) for k in PROJECTS], width=200, text_size=12, dense=True, on_select=lambda e: self.filter_changed(e, "project_filter"))
        controls = [self.section_title("Тапсырмалар", f"{len(tasks)} тапсырма табылды", self.button("Жаңа тапсырма", lambda e: self.task_dialog())),
                    ft.Row([status, project, ft.IconButton(icon=ft.Icons.VIEW_LIST_OUTLINED if self.board else ft.Icons.VIEW_KANBAN_OUTLINED, tooltip="Тізімге ауысу" if self.board else "Kanban көрінісі", on_click=self.toggle_board)], wrap=True, spacing=10)]
        if not tasks:
            return controls + [self.panel(self.empty())]
        if not self.board:
            return controls + [self.panel(ft.Column([self.task_row(t) for t in tasks], spacing=0))]
        columns = []
        for key, label in STATUSES.items():
            selected = [t for t in tasks if t["status"] == key]
            columns.append(ft.Container(ft.Column([
                ft.Row([self.status_tag(key), self.muted(str(len(selected)), 11)], alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
                *[self.task_board_card(t) for t in selected],
            ], spacing=12), padding=12, bgcolor=self.colors["soft"], border_radius=16, col={"xs": 12, "md": 4}))
        return controls + [ft.ResponsiveRow(columns, spacing=14, run_spacing=14)]

    def toggle_board(self, e):
        self.board = not self.board
        self.render()

    def cycle_status(self, task):
        statuses = list(STATUSES)
        self.change_status(task["id"], statuses[(statuses.index(task["status"]) + 1) % 3])

    def change_status(self, task_id, status):
        self.store.set_status(task_id, status)
        self.render()
        self.notify("Тапсырма: " + STATUSES[status].lower())

    def analytics_view(self):
        tasks = self.store.tasks()
        m = self.store.metrics()
        status_rows = []
        for key, name in STATUSES.items():
            count = sum(t["status"] == key for t in tasks)
            status_rows += [ft.Row([self.text(name, 12), ft.Container(expand=True), self.text(count, 13, weight=ft.FontWeight.W_600)]), ft.ProgressBar(value=count / max(1, len(tasks)), color={"todo": "#9DAFC3", "doing": "#E8C479", "done": ACCENT}[key], bgcolor=self.colors["soft"], height=8, border_radius=5), ft.Container(height=8)]
        return [self.section_title("Жұмыс нәтижелері", "Көрсеткіштер сіздің тапсырмаларыңыздан есептеледі."), self.metric_cards(), ft.ResponsiveRow([
            ft.Column([self.weekly_chart()], col={"xs": 12, "lg": 8}),
            ft.Column([self.panel(ft.Column([self.section_title("Тапсырма күйлері"), *status_rows], spacing=15))], col={"xs": 12, "lg": 4}),
        ], spacing=18, run_spacing=18), self.panel(ft.Row([ft.Icon(ft.Icons.INSIGHTS_ROUNDED, color="#83AB5A", size=32), ft.Column([self.text(f"{m['progress']}% жұмыс аяқталды", 18, weight=ft.FontWeight.W_600), self.muted(f"Белсенді: {m['active']}  ·  Мерзімі өткен: {m['overdue']}")], spacing=6)], spacing=18)), self.activity_panel()]

    def render(self):
        if self.view == "overview":
            controls = self.dashboard()
        elif self.view == "tasks":
            controls = self.tasks_view()
        elif self.view == "projects":
            controls = [self.section_title("Жобалар", "Карточканы басып, жобаның тапсырмаларын ашыңыз."), ft.ResponsiveRow([self.project_card(name) for name in PROJECTS], spacing=16, run_spacing=16), self.panel(ft.Row([ft.Icon(ft.Icons.LIGHTBULB_OUTLINE_ROUNDED, color="#91B86B", size=28), ft.Column([self.text("Үлкен идеяны шағын қадамдарға бөліңіз", 15, weight=ft.FontWeight.W_600), self.muted("Әр жобаға тапсырма қосып, орындалуын бақылаңыз.", 12)], spacing=6, expand=True)], spacing=15))]
        else:
            controls = self.analytics_view()
        controls.append(ft.Row([self.muted("qadam desk", 10), ft.Container(expand=True), ft.Container(width=5, height=5, border_radius=3, bgcolor="#83AC60"), self.muted("Өзгерістер автоматты сақталады", 10)], spacing=7))
        self.body.controls = controls
        self.page.update()

    def task_dialog(self, task=None):
        task = task or {}
        title = ft.TextField(label="Тапсырма атауы", value=task.get("title", ""), autofocus=True, max_length=120, text_size=14, width=460)
        project = ft.Dropdown(label="Жоба", value=task.get("project", self.project_filter if self.project_filter in PROJECTS else next(iter(PROJECTS))), options=[ft.DropdownOption(p, p) for p in PROJECTS], text_size=13, width=460)
        status = ft.Dropdown(label="Күйі", value=task.get("status", "todo"), options=[ft.DropdownOption(k, v) for k, v in STATUSES.items()], expand=True, text_size=13)
        priority = ft.Dropdown(label="Басымдық", value=task.get("priority", "medium"), options=[ft.DropdownOption(k, v) for k, v in PRIORITIES.items()], expand=True, text_size=13)
        due = ft.TextField(label="Мерзімі", hint_text="ЖЖЖЖ-АА-КК", value=task.get("due_date", today().isoformat()), prefix_icon=ft.Icons.CALENDAR_TODAY_OUTLINED, text_size=13, width=460)
        notes = ft.TextField(label="Ескертпе", value=task.get("notes", ""), multiline=True, min_lines=2, max_lines=3, text_size=13, width=460)
        error = ft.Text("", color="#BD6851", size=12, visible=False)
        def close(e=None):
            self.page.pop_dialog()
        def save(e):
            try:
                self.store.save_task(title.value or "", project.value, status.value, priority.value, due.value, notes.value or "", task.get("id"))
            except ValueError as exc:
                error.value = str(exc)
                error.visible = True
                self.page.update()
                return
            close()
            self.render()
            self.notify("Тапсырма сақталды")
        def delete(e):
            close()
            def confirm(event):
                self.store.delete_task(task["id"])
                self.page.pop_dialog()
                self.render()
                self.notify("Тапсырма жойылды")
            self.page.show_dialog(ft.AlertDialog(title=self.text("Тапсырманы жою?", 20), content=self.text(task["title"], 14), actions=[ft.TextButton("Бас тарту", on_click=lambda e: self.page.pop_dialog()), ft.TextButton("Жою", on_click=confirm)]))
        actions = ([ft.TextButton("Жою", icon=ft.Icons.DELETE_OUTLINE_ROUNDED, on_click=delete)] if task else []) + [ft.TextButton("Бас тарту", on_click=close), self.button("Сақтау", save, ft.Icons.CHECK_ROUNDED)]
        dialog = ft.AlertDialog(
            modal=True, title=self.text("Тапсырманы өңдеу" if task else "Жаңа тапсырма", 21, weight=ft.FontWeight.W_600),
            content=ft.Container(ft.Column([title, project, ft.Row([status, priority]), due, notes, error], spacing=16, tight=True, scroll=ft.ScrollMode.AUTO), width=460, height=min(465, max(260, (self.page.height or 900) - 240))),
            actions=actions, bgcolor=self.colors["surface"], shape=ft.RoundedRectangleBorder(radius=20),
        )
        self.page.show_dialog(dialog)


def main(page: ft.Page):
    Workspace(page)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Qadam Desk — Python/Flet workspace")
    parser.add_argument("--web", action="store_true", help="Run in browser instead of desktop")
    parser.add_argument("--port", type=int, default=8555)
    parser.add_argument("--no-open", action="store_true", help="Start the web server without opening another browser")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if args.web:
        if args.no_open:
            os.environ["FLET_FORCE_WEB_SERVER"] = "true"
        ft.run(main, view=ft.AppView.WEB_BROWSER, host="127.0.0.1", port=args.port, no_cdn=True)
    else:
        ft.run(main)

"""Exercise persistence, validation and every Flet view without touching demo data."""

from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

from store import Store, today
from main import Workspace


class PreviewPage:
    def __init__(self):
        self.width = 1440
        self.height = 900
        self.window = SimpleNamespace()
        self.dialogs = []

    def add(self, control):
        self.root = control

    def update(self):
        pass

    def show_dialog(self, dialog):
        self.dialogs.append(dialog)

    def pop_dialog(self):
        self.dialogs.pop()


with TemporaryDirectory() as temp:
    store = Store(Path(temp) / "test.sqlite3")
    assert store.metrics()["total"] == 8
    task_id = store.save_task("Сақтауды тексеру", "Qadam Platform", "todo", "high", today().isoformat())
    assert Store(store.path).metrics()["total"] == 9
    store.set_status(task_id, "done")
    assert store.metrics()["done"] == 4
    completed = next(t for t in store.tasks() if t["id"] == task_id)["completed_at"]
    store.save_task("Өңделген тапсырма", "Mobile App", "done", "low", today().isoformat(), task_id=task_id)
    assert next(t for t in store.tasks() if t["id"] == task_id)["completed_at"] == completed
    try:
        store.save_task(" ", "Qadam Platform", "todo", "high", today().isoformat())
        raise AssertionError("Empty title accepted")
    except ValueError:
        pass
    try:
        store.save_task("Invalid date", "Qadam Platform", "todo", "high", "2026-02-30")
        raise AssertionError("Invalid date accepted")
    except ValueError:
        pass
    store.delete_task(task_id)
    assert store.metrics()["total"] == 8
    store.set_setting("dark", "1")
    assert Store(store.path).get_setting("dark") == "1"
    page = PreviewPage()
    with patch("main.Store", return_value=store):
        app = Workspace(page)
        for width in (1440, 1000, 620, 420):
            page.width = width
            for dark in (False, True):
                app.dark = dark
                for view in ("overview", "tasks", "projects", "analytics"):
                    app.view = view
                    app.build_shell()
                app.board = True
                app.view = "tasks"
                app.render()
        app.task_dialog()
        app.task_dialog(store.tasks()[0])
    for task in store.tasks():
        store.delete_task(task["id"])
    assert Store(store.path).tasks() == [], "Empty workspace was reseeded"
    assert store.metrics()["progress"] == 0
    print("PASS: persistence, CRUD, validation, metrics, themes, responsive views and dialogs")

"""Opt-in UI verification/preview with an isolated temporary demo database.

python tests/preview_services.py --check
python tests/preview_services.py --page services
"""

import argparse
import sys
import tempfile
import time
import traceback
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from utils import data_manager as dm
from utils import services as svc
from utils.design import ctk
from utils.documents import DOCUMENT_TYPES
from main import SmartStudentApp, set_ui_scaling


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--page", default="services")
    args = parser.parse_args()
    original_dir, original_db = dm.DATA_DIR, dm.DB_PATH
    with tempfile.TemporaryDirectory() as directory:
        dm.DATA_DIR = Path(directory)
        dm.DB_PATH = dm.DATA_DIR / "smartstudent.db"
        app = None
        try:
            app = SmartStudentApp()
            app.protocol("WM_DELETE_WINDOW", app.quit)
            errors = []
            def capture(exc, value, tb):
                errors.append("".join(traceback.format_exception(exc, value, tb)))
            app.report_callback_exception = capture
            app.enter_account(dm.prepare_demo_user())
            svc.add_learning_samples()
            if args.check:
                app.state("normal")
                for theme in ("Light", "Dark"):
                    ctk.set_appearance_mode(theme)
                    for scale in (.8, 1.0, 1.3):
                        set_ui_scaling(scale)
                        app.geometry("1100x760+50+40")
                        app.rebuild_ui()
                        for route in ("home", "tasks", "schedule", "progress", "achievements",
                                      "profile", "students", "settings", "services", "planner",
                                      "cards", "simulator", "exam", "activity", "assistant", "documents"):
                            app.switch_page(route)
                            app.update()
                set_ui_scaling(1)
                app.switch_page("planner")
                app._generate_plan()
                assert app._plan_preview["blocks"]
                app._save_plan(app._plan_preview)
                app.switch_page("cards")
                app._reveal_card()
                app.update()
                app._rate_card(svc.load_services()["cards"][0]["id"], 2)
                app.switch_page("exam")
                app._begin_exam()
                app.update()
                session = app._exam_session
                first = session["questions"][0]
                app._exam_choice.set(first["correct"])
                app._store_exam_answer(first["id"])
                app._move_exam(1)
                app.update()
                app.switch_page("home")
                app.switch_page("exam")
                app._finish_exam()
                app.update()
                assert app._exam_result["correct"] == 1
                app._reset_exam_result()
                app._begin_exam()
                app._exam_session["deadline"] = time.monotonic()-1
                app.switch_page("home")
                app._exam_tick()
                app.update()
                assert app._exam_session is None and app.active_page == "home"
                assert len(svc.load_services()["attempts"]) == 2
                app.switch_page("assistant")
                app._send_chat("Менің тапсырмаларым қандай?")
                app.update()
                assert "Өз аккаунтыңыздың" in app._chat_history[-1]["source"]
                for kind in DOCUMENT_TYPES:
                    app._document_kind = kind
                    app.switch_page("documents")
                    for key, widget in app._document_inputs.items():
                        value = {"university": "Сынақ оқу орны", "course": "3", "recipient": "Сынақ мекемесі",
                                 "family_details": "Отбасы туралы сынақ мәлімет", "reason": "Сынақ үшін"}.get(key)
                        if value:
                            if isinstance(widget, ctk.CTkTextbox):
                                widget.delete("1.0", "end")
                                widget.insert("1.0", value)
                            else:
                                widget.delete(0, "end")
                                widget.insert(0, value)
                    assert app._preview_document() is not None
                    with patch("utils.services_ui.filedialog.asksaveasfilename", return_value=str(Path(directory)/f"{kind}.pdf")), \
                         patch("utils.services_ui.messagebox.askyesno", return_value=False):
                        app._save_document_pdf()
                    assert (Path(directory)/f"{kind}.pdf").exists()
                    app.update()
                app._document_inputs["iin"].insert(0, "123456789012")
                app.switch_page("services")
                assert "iin" not in app._document_draft
                app.toggle_sidebar()
                app.update()
                app.toggle_sidebar()
                app.update()
                app.sign_out()
                app.update()
                assert not app._chat_history and not app._document_draft and app._exam_session is None
                if errors:
                    raise AssertionError("\n".join(errors))
                print("UI OK: 16 routes, both themes, 80/100/130% scales, learning flows, background exam expiry, six PDF saves, logout isolation.")
            else:
                app.switch_page(args.page)
                app.title("Smart Student - Қызметтерді тексеру")
                app.mainloop()
        finally:
            if app is not None:
                app._leave_services()
                app.stop_focus(reset=True)
                app.destroy()
            dm.set_current_user(None)
            dm.DATA_DIR, dm.DB_PATH = original_dir, original_db


if __name__ == "__main__":
    run()

"""Synthetic GUI verification: no production account or production database is used."""

import argparse
import sys
import tempfile
import traceback
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from main import SmartStudentApp,set_ui_scaling
from utils import data_manager as dm
from utils import academics as ac
from utils.academic_charts import GRADE_CHARTS,TASK_CHARTS
from utils.design import ctk


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    parser.add_argument("--teacher",action="store_true")
    parser.add_argument("--page",default="analytics")
    args=parser.parse_args()
    original=dm.DATA_DIR,dm.DB_PATH
    with tempfile.TemporaryDirectory() as directory:
        dm.DATA_DIR=Path(directory)
        dm.DB_PATH=dm.DATA_DIR/"smartstudent.db"
        student=dm.register_user("Сынақ оқушысы","learner@example.com","secret1")
        teacher=dm.register_user("Сынақ мұғалімі","teacher@example.com","secret2",role="teacher")
        demo=dm.prepare_demo_user()
        app=SmartStudentApp()
        app.protocol("WM_DELETE_WINDOW",app.quit)
        errors=[]
        app.report_callback_exception=lambda a,b,c:errors.append("".join(traceback.format_exception(a,b,c)))
        try:
            if args.check:
                app.show_auth_view("teacher_login")
                app.update()
                assert app.auth_role=="teacher" and app.auth_mode=="login"
                app.show_auth_view("teacher_register")
                app.update()
                assert app.auth_name is not None
                app.enter_account(teacher)
                app._teacher_student_id=student
                app.switch_page("teacher")
                app._teacher_add_practicals()
                app._teacher_score.insert(0,"87.5")
                app._teacher_feedback.insert("1.0","Практика толық орындалды")
                app._save_teacher_grade()
                assert ac.weekly_snapshot(student)["summary"]["mean"]==87.5
                app.open_student_analytics(student)
                app.update()
                app.sign_out()
                app.enter_account(student)
                app.switch_page("analytics")
                app.update()
                assert app._academic_snapshot["summary"]["mean"]==87.5
                app.switch_page("tasks")
                app.open_subject_tasks(ac.schedule_subjects()[0])
                app.update()
                assert all(t["subject"]==ac.schedule_subjects()[0] for t in app.filtered_tasks())
                app.show_practical_detail(app.filtered_tasks()[0])
                app.update()
                app.switch_page("home")
                app.sign_out()
                app.enter_account(demo)
                app._academic_week-=__import__('datetime').timedelta(days=7)
                app.state("normal")
                app.geometry("1100x800+30+30")
                for theme in ("Light","Dark"):
                    ctk.set_appearance_mode(theme)
                    for scale in (1.0,1.3):
                        set_ui_scaling(scale)
                        app.switch_page("analytics")
                        app.update()
                        assert len(app._academic_canvases)==8
                with patch("utils.academic_ui.filedialog.asksaveasfilename",return_value=str(Path(directory)/"weekly-ui.pdf")), \
                     patch("utils.academic_ui.messagebox.showinfo"):
                    app._export_academic_pdf()
                assert (Path(directory)/"weekly-ui.pdf").exists()
                app.sign_out()
                app.update()
                if errors:
                    raise AssertionError("\n".join(errors))
                print("ACADEMIC UI OK: teacher login/register, grade entry, student visibility, subject drilldown, all 8 charts, themes/scales and PDF export.")
            else:
                app.enter_account(teacher if args.teacher else demo)
                if not args.teacher:
                    app._academic_week-=__import__('datetime').timedelta(days=7)
                app.switch_page("teacher" if args.teacher else args.page)
                app.title("Smart Student - Academic Preview")
                app.mainloop()
        finally:
            app._leave_academic()
            app._leave_services()
            app.stop_focus(reset=True)
            app.destroy()
            dm.set_current_user(None)
            dm.DATA_DIR,dm.DB_PATH=original


if __name__=="__main__":
    run()

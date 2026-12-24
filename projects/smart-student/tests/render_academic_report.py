"""Create a shareable demo report using only synthetic temporary account data."""

import sys
import tempfile
from datetime import timedelta
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from utils import data_manager as dm
from utils import academics as ac
from utils.academic_report import export_weekly_report

original=dm.DATA_DIR,dm.DB_PATH
with tempfile.TemporaryDirectory() as folder:
    try:
        dm.DATA_DIR=Path(folder)
        dm.DB_PATH=dm.DATA_DIR/"smartstudent.db"
        dm.set_current_user(dm.prepare_demo_user())
        snapshot=ac.weekly_snapshot(start=ac.week_start()-timedelta(days=7))
        output=Path(__file__).resolve().parents[1]/"output"/"pdf"
        output.mkdir(parents=True,exist_ok=True)
        path=export_weekly_report(output/"weekly-demo-report.pdf",snapshot)
        print(path)
    finally:
        dm.set_current_user(None)
        dm.DATA_DIR,dm.DB_PATH=original

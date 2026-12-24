"""Generate synthetic PDF samples for visual quality review (no real account data)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from utils.documents import DOCUMENT_TYPES, export_pdf

destination = Path(__file__).resolve().parents[1] / "tmp" / "pdfs"
destination.mkdir(parents=True, exist_ok=True)
fields = {"full_name": "Сынақ Студенті Әли Қанатұлы", "university": "Үлгі университеті",
          "major": "Информатика, ақпараттық технологиялар және робототехника", "group": "IT-23",
          "course": "3", "study_form": "Күндізгі", "academic_year": "2026-2027",
          "recipient": "Қабылдаушы мекеме (үлгі)", "issue_date": "14.10.2026",
          "family_details": "Отбасы туралы мәліметті өтініш иесі енгізеді. Бұл мәтін - сынақ үлгісі.",
          "reason": "Оқу платформасының құжат дайындау қызметін тексеру үшін дайындалды. "
                    "Нақты өтініште бұл жолға өз негізіңізді жазыңыз."}
for kind in DOCUMENT_TYPES:
    export_pdf(destination / f"{kind}.pdf", kind, fields)
print(destination)

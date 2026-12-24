"""Clearly marked student document drafts; no official signatures or seals."""

import os
import re
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape

from utils.helpers import parse_deadline

DOCUMENT_TYPES = {
    "study": "Оқу туралы анықтама үлгісі",
    "military": "Әскери органға анықтама үлгісі",
    "family": "Көпбалалы отбасы бойынша өтініш",
    "social": "Әлеуметтік қолдау туралы өтініш",
    "dorm": "Жатақханаға өтініш",
    "scholarship": "Стипендияға өтініш",
}
DOCUMENT_NOTES = {
    "study": "Оқу туралы деректерді дайындауға арналған. Ресми анықтаманы оқу орны рәсімдейді.",
    "military": "Оқу деректерінің жобасы. Әскери міндеттен босатуды немесе кейінге қалдыруды растамайды.",
    "family": "Қолдау сұрауға арналған өтініш. Отбасының мәртебесін растайтын құжаттың орнына жүрмейді.",
    "social": "Өзіңіз көрсеткен негіз бойынша қолдау сұрауға арналған өтініш үлгісі.",
    "dorm": "Жатақханадан орын сұрауға арналған өтініш. Орын берілгенін растамайды.",
    "scholarship": "Стипендия тағайындауды қарастыруға арналған өтініш. Тағайындау туралы шешім емес.",
}
FIELD_LABELS = {
    "full_name": "Аты-жөні", "university": "Оқу орны", "major": "Мамандығы",
    "group": "Тобы", "course": "Курс", "study_form": "Оқу түрі",
    "academic_year": "Оқу жылы", "recipient": "Ұсынылатын мекеме / алушы",
    "issue_date": "Дайындалған күні", "iin": "ЖСН (міндетті емес)",
    "family_details": "Отбасы туралы мәлімет (көпбалалы отбасы үшін)",
    "reason": "Өтініш негізі / қосымша мәлімет",
}


def build_document(kind, fields):
    if kind not in DOCUMENT_TYPES:
        raise ValueError("Құжат түрін таңдаңыз.")
    clean = {key: str(fields.get(key, "")).strip() for key in FIELD_LABELS}
    for key in ("full_name", "university", "major", "group", "course", "study_form",
                "academic_year", "recipient", "issue_date"):
        if not clean[key]:
            raise ValueError(f"«{FIELD_LABELS[key]}» өрісін толтырыңыз.")
    for key, value in clean.items():
        limit = 1500 if key in ("reason", "family_details") else 180
        if len(value) > limit:
            raise ValueError(f"«{FIELD_LABELS[key]}» {limit} таңбадан аспасын.")
    issue_day = parse_deadline(clean["issue_date"])
    if issue_day is None:
        raise ValueError("Күнді КК.АА.ЖЖЖЖ форматында енгізіңіз.")
    clean["issue_date"] = issue_day.strftime("%d.%m.%Y")
    if clean["iin"] and not re.fullmatch(r"\d{12}", clean["iin"]):
        raise ValueError("ЖСН 12 цифрдан тұрсын немесе бос қалдырыңыз.")
    if kind == "family" and not clean["family_details"]:
        raise ValueError("Отбасы туралы мәліметті өзіңіз енгізіңіз.")
    if kind in ("social", "scholarship") and not clean["reason"]:
        raise ValueError("Өтініш негізін енгізіңіз.")
    rows = [(FIELD_LABELS[k], clean[k]) for k in
            ("full_name", "university", "major", "group", "course", "study_form", "academic_year")]
    if clean["iin"]:
        rows.append(("ЖСН", clean["iin"]))
    identity = (f"{clean['full_name']} пайдаланушы енгізген мәліметтер бойынша "
                f"{clean['university']} оқу орнының {clean['major']} мамандығында, "
                f"{clean['course']}-курста, {clean['group']} тобында {clean['study_form'].lower()} "
                f"нысанда оқиды. Оқу жылы: {clean['academic_year']}.")
    paragraphs = []
    if kind in ("study", "military"):
        paragraphs.append(identity)
        paragraphs.append(f"Жоба {clean['recipient']} мекемесіне ұсынуға дайындалды. "
                          "Көрсетілген оқу деректерін оқу орны тексеріп, ресми анықтаманы бөлек рәсімдеуі тиіс.")
    else:
        request = {
            "family": "Көпбалалы отбасы бойынша қолдау көрсету мүмкіндігін қарастыруыңызды сұраймын.",
            "social": "Әлеуметтік қолдау көрсету туралы өтінішімді қарастыруыңызды сұраймын.",
            "dorm": "Жатақханадан орын беру туралы өтінішімді қарастыруыңызды сұраймын.",
            "scholarship": "Стипендия тағайындау мүмкіндігін қарастыруыңызды сұраймын.",
        }[kind]
        paragraphs.extend((f"Кімге: {clean['recipient']}", request))
    if kind == "family" and clean["family_details"]:
        paragraphs.append("Пайдаланушы көрсеткен отбасы мәліметі: " + clean["family_details"])
    if clean["reason"]:
        paragraphs.append("Қосымша мәлімет / негіз: " + clean["reason"])
    paragraphs.append(DOCUMENT_NOTES[kind])
    return {"kind": kind, "title": DOCUMENT_TYPES[kind], "rows": rows,
            "paragraphs": paragraphs, "date": clean["issue_date"],
            "notice": "ҮЛГІ / РЕСМИ ЕМЕС. Пайдаланушы енгізген деректерден дайындалған жоба. "
                      "Мекеменің қолы, мөрі және электрондық қолтаңбасы жоқ."}


def preview_text(spec):
    return "\n\n".join([spec["title"].upper(), spec["notice"],
                           "\n".join(f"{key}: {value}" for key, value in spec["rows"]),
                           *spec["paragraphs"], "Күні: " + spec["date"]])


def _fonts():
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    if "SmartBody" in pdfmetrics.getRegisteredFontNames():
        return
    win_fonts = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
    candidates = [(win_fonts / "arial.ttf", win_fonts / "arialbd.ttf"),
                  (Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
                   Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))]
    for regular, bold in candidates:
        if regular.exists() and bold.exists():
            pdfmetrics.registerFont(TTFont("SmartBody", str(regular)))
            pdfmetrics.registerFont(TTFont("SmartBold", str(bold)))
            return
    raise RuntimeError("Қазақша PDF үшін Arial немесе DejaVu Sans шрифтін орнатыңыз.")


def export_pdf(path, kind, fields):
    """Write atomically only after validation. User chooses the destination in the UI."""
    spec = build_document(kind, fields)
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
    _fonts()
    path = Path(path)
    if path.suffix.lower() != ".pdf":
        path = path.with_suffix(".pdf")
    if not path.parent.is_dir():
        raise ValueError("PDF сақталатын папка табылмады.")
    body = ParagraphStyle("body", fontName="SmartBody", fontSize=10.5, leading=16,
                          textColor=colors.HexColor("#28334A"), spaceAfter=10)
    title = ParagraphStyle("title", parent=body, fontName="SmartBold", fontSize=19,
                           leading=25, alignment=TA_CENTER, spaceAfter=16)
    small = ParagraphStyle("small", parent=body, fontSize=8.5, leading=12)
    key_style = ParagraphStyle("key", parent=small, fontName="SmartBold", spaceAfter=0)

    def p(value, style=body):
        return Paragraph(escape(str(value)).replace("\n", "<br/>"), style)

    story = [p("SMART STUDENT  /  ҚҰЖАТТАР ҚЫЗМЕТІ", small), Spacer(1, 7 * mm),
             p(spec["title"], title), p(spec["notice"], small), Spacer(1, 4 * mm)]
    table = Table([[p(k, key_style), p(v)] for k, v in spec["rows"]],
                  colWidths=[43 * mm, 127 * mm], hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F4F2FC")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LINEBELOW", (0, 0), (-1, -1), .4, colors.HexColor("#DDD8F1")),
    ]))
    story.extend((table, Spacer(1, 6 * mm)))
    story.extend(p(text) for text in spec["paragraphs"])
    story.append(KeepTogether([Spacer(1, 5 * mm), p("Дайындалған күні: " + spec["date"], small),
                              p("Ресми құжат алу үшін оқу орнының жауапты бөліміне жүгініңіз.", small)]))

    def decorate(canvas, doc):
        canvas.saveState()
        canvas.setTitle(spec["title"] + " - ҮЛГІ")
        canvas.setAuthor("Smart Student - пайдаланушы дайындаған жоба")
        canvas.setFillColor(colors.HexColor("#EBE8F4"))
        canvas.setFont("SmartBold", 50)
        canvas.translate(A4[0] / 2, A4[1] / 2)
        canvas.rotate(35)
        canvas.drawCentredString(0, 0, "ҮЛГІ / РЕСМИ ЕМЕС")
        canvas.restoreState()
        canvas.saveState()
        canvas.setStrokeColor(colors.HexColor("#6B58D8"))
        canvas.setLineWidth(2)
        canvas.line(20 * mm, A4[1] - 16 * mm, A4[0] - 20 * mm, A4[1] - 16 * mm)
        canvas.setFont("SmartBody", 8)
        canvas.setFillColor(colors.HexColor("#6A7090"))
        canvas.drawString(20 * mm, 12 * mm, "Smart Student | Құжат жобасы | Ресми емес")
        canvas.drawRightString(A4[0] - 20 * mm, 12 * mm, str(doc.page))
        canvas.restoreState()

    import tempfile
    with tempfile.NamedTemporaryFile(dir=path.parent, suffix=".pdf", delete=False) as temp:
        temporary = Path(temp.name)
    try:
        doc = SimpleDocTemplate(str(temporary), pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm,
                                topMargin=24 * mm, bottomMargin=24 * mm)
        doc.build(story, onFirstPage=decorate, onLaterPages=decorate)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)
    return path

"""Weekly grade report: all five grade plots, three task plots and the actual journal."""

import tempfile
from pathlib import Path
from xml.sax.saxutils import escape

from utils.academic_charts import GRADE_CHARTS, TASK_CHARTS, CHART_NOTES, figure_png
from utils.documents import _fonts


def export_weekly_report(path, snapshot):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image
    _fonts()
    path = Path(path)
    if path.suffix.casefold() != ".pdf":
        path = path.with_suffix(".pdf")
    if not path.parent.is_dir():
        raise ValueError("Сақталатын папка табылмады.")
    styles = {
        "body": ParagraphStyle("body",fontName="SmartBody",fontSize=9.5,leading=14,spaceAfter=8,textColor=colors.HexColor("#28334A")),
        "small": ParagraphStyle("small",fontName="SmartBody",fontSize=8,leading=11,spaceAfter=5,textColor=colors.HexColor("#67718D")),
        "title": ParagraphStyle("title",fontName="SmartBold",fontSize=25,leading=31,spaceAfter=15,textColor=colors.HexColor("#483E8A")),
        "heading": ParagraphStyle("heading",fontName="SmartBold",fontSize=15,leading=20,spaceAfter=10,textColor=colors.HexColor("#28334A")),
    }
    def p(value,style="body"):
        return Paragraph(escape(str(value)).replace("\n","<br/>"),styles[style])
    def number(value):
        return "Баға жоқ" if value is None else f"{value:.2f}"
    def table(rows,widths,header=True):
        obj = Table([[p(cell,"small") for cell in row] for row in rows],colWidths=widths,repeatRows=1 if header else 0,splitInRow=1)
        commands = [("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),8),
                    ("RIGHTPADDING",(0,0),(-1,-1),8),("TOPPADDING",(0,0),(-1,-1),7),
                    ("BOTTOMPADDING",(0,0),(-1,-1),6),
                    ("LINEBELOW",(0,0),(-1,-1),.4,colors.HexColor("#E2DFF1"))]
        if header:
            commands.append(("BACKGROUND",(0,0),(-1,0),colors.HexColor("#EBE7FA")))
        obj.setStyle(TableStyle(commands))
        return obj
    summary, tasks = snapshot["summary"], snapshot["task_summary"]
    story = [p("SMART STUDENT / ОҚУ АНАЛИТИКАСЫ","small"),Spacer(1,6*mm),
             p("Апталық баға есебі","title"),p(snapshot["student"]["name"],"heading"),
             p(f"Апта: {snapshot['start']} - {snapshot['end']} · Пән: {snapshot['subject']}"),
             p(f"Тобы: {snapshot['student'].get('group') or 'Көрсетілмеген'} · Есеп күні: {snapshot['as_of']}","small")]
    if snapshot["student"].get("scores_are_sample"):
        story.append(p("ҮЛГІ ДЕРЕКТЕР: бұл есепте демонстрациялық бағалар болуы мүмкін.","small"))
    story += [Spacer(1,3*mm),table([
        ["Баға саны","Апталық орташа","Медиана","Стандарттық ауытқу"],
        [summary["n"],number(summary["mean"]),number(summary["median"]),number(summary["std"])],
        ["Дисперсия (N)","Минимум / максимум","Ауқым","Алдыңғы аптадан өзгеріс"],
        [number(summary["variance"]),number(summary["min"])+" / "+number(summary["max"]),
         number(summary["range"]),"Салыстыруға баға жоқ" if summary["change"] is None else f"{summary['change']:+.2f} балл"],
    ],[42.5*mm]*4),Spacer(1,4*mm)]
    modes = summary["modes"]
    story.append(p("Мода: "+("Баға жоқ" if modes is None else (", ".join(f"{v:g}" for v in modes) if modes else "Қайталанатын баға жоқ"))))
    story.append(p("Пәндер бойынша апталық орташа","heading"))
    subject_rows = [["Пән","Баға саны","Орташа балл"]]
    for subject,mean in snapshot["subject_means"].items():
        subject_rows.append([subject,sum(g["subject"]==subject for g in snapshot["grades"]),f"{mean:.2f}"])
    if len(subject_rows)==1:
        subject_rows.append(["Бұл аптада баға жоқ","0","—"])
    story += [table(subject_rows,[116*mm,24*mm,30*mm]),Spacer(1,5*mm),p("Тапсырмалар: ағымдағы күй","heading"),
              p(f"Барлығы {tasks['total']}; орындалған {tasks['completed']}; қалған {tasks['pending']}; "
                f"мерзімі өткен {tasks['overdue']}. Орындалуы: {tasks['percent']:.1f}%."),
              p("Баға статистикасы тек таңдалған аптадағы нақты бағалау жазбаларынан есептелді. "
                "Әр практикалық жұмыс тең салмақпен алынады. Дисперсия N санына бөлінеді. "
                "Бағасыз күн нөлге теңестірілмейді. Тапсырма күйі есеп күніне, динамика соңғы 7 күнге қатысты.","small")]
    kinds = list(GRADE_CHARTS)+list(TASK_CHARTS)
    streams = []
    for i,kind in enumerate(kinds):
        if i%2==0:
            story.append(PageBreak())
        stream = figure_png(snapshot,kind)
        streams.append(stream)
        story += [Image(stream,width=170*mm,height=91.4*mm),p(CHART_NOTES[kind],"small"),Spacer(1,5*mm)]
    story += [PageBreak(),p("Бағалау журналы","title")]
    rows = [["Күні / мұғалім","Пән / практикалық жұмыс","Балл / пікір"]]
    for g in sorted(snapshot["grades"],key=lambda g:(g["assessed_on"],g["subject"],g["task_id"])):
        rows.append([g["assessed_on"]+"\n"+g["teacher_name"],g["subject"]+"\n"+g["task_title"],
                     f"{g['score']:g}"+("\n"+g["feedback"] if g.get("feedback") else "")])
    if len(rows)==1:
        rows.append(["—","Таңдалған аптада баға қойылмаған","—"])
    story.append(table(rows,[37*mm,94*mm,39*mm]))
    story.append(p("Бұл оқу платформасының есебі. Оқу орны берген ресми транскрипттің орнына жүрмейді.","small"))
    def decorate(canvas,doc):
        canvas.saveState()
        canvas.setTitle("Smart Student - апталық баға есебі")
        canvas.setAuthor("Smart Student")
        canvas.setStrokeColor(colors.HexColor("#7564DF"))
        canvas.line(20*mm,A4[1]-16*mm,A4[0]-20*mm,A4[1]-16*mm)
        canvas.setFont("SmartBody",8)
        canvas.setFillColor(colors.HexColor("#6A7090"))
        canvas.drawString(20*mm,12*mm,"Smart Student | Апталық оқу есебі | "+snapshot["start"])
        canvas.drawRightString(A4[0]-20*mm,12*mm,str(doc.page))
        canvas.restoreState()
    with tempfile.NamedTemporaryFile(dir=path.parent,suffix=".pdf",delete=False) as temporary:
        temp = Path(temporary.name)
    try:
        doc = SimpleDocTemplate(str(temp),pagesize=A4,leftMargin=20*mm,rightMargin=20*mm,topMargin=24*mm,bottomMargin=22*mm)
        doc.build(story,onFirstPage=decorate,onLaterPages=decorate)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
        for stream in streams:
            stream.close()
    return path

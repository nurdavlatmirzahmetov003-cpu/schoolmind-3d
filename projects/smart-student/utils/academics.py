"""Role-checked practical assessments and reproducible weekly mathematical summaries."""

import math
import random
import statistics
import uuid
from collections import Counter
from contextlib import closing
from datetime import date, datetime, timedelta

from utils import data_manager as dm
from utils.helpers import KZ_WEEKDAYS, parse_deadline

CATEGORIES = ("Үздік (90–100)", "Жақсы (75–89)", "Қанағаттанарлық (50–74)", "Төмен (0–49)")


def account_role(user_id=None):
    user_id = dm._require_user() if user_id is None else user_id
    with closing(dm._connect()) as db:
        row = db.execute("SELECT role FROM users WHERE id=?", (user_id,)).fetchone()
    if row is None:
        raise ValueError("Аккаунт табылмады.")
    return row[0]


def _authorize(student_id=None, teacher_only=False):
    actor = dm._require_user()
    role = account_role(actor)
    if teacher_only and role != "teacher":
        raise PermissionError("Баға қою үшін мұғалім аккаунтымен кіріңіз.")
    target = actor if student_id is None else int(student_id)
    if target != actor and role != "teacher":
        raise PermissionError("Басқа оқушының деректерін ашуға болмайды.")
    if account_role(target) != "student":
        raise ValueError("Оқушы аккаунтын таңдаңыз.")
    return target


def _read_documents(db, user_id):
    result = {kind: dm._unseal(user_id, kind, payload) for kind, payload in db.execute(
        "SELECT kind,payload FROM user_documents WHERE user_id=? AND kind IN ('student','tasks','lessons','assessment','settings')",
        (user_id,))}
    result["tasks"] = dm._read_tasks(db, user_id)  # тапсырмалар жеке «tasks» кестесінде
    result.setdefault("assessment", {"grades": []})
    return result


def _write_documents(db, user_id, documents):
    for kind, payload in documents.items():
        if kind == "tasks":
            dm._write_tasks(db, user_id, payload)
            continue
        db.execute("INSERT INTO user_documents(user_id,kind,payload) VALUES (?,?,?) "
                   "ON CONFLICT(user_id,kind) DO UPDATE SET payload=excluded.payload",
                   (user_id, kind, dm._seal(user_id, kind, payload)))


def school_schedule(lessons=None):
    if lessons and any(lessons.get("days", {}).values()):
        return lessons
    legacy = dm._read_legacy("lessons")
    if isinstance(legacy, dict) and any(legacy.get("days", {}).values()):
        return legacy
    return dm._default_lessons()


def schedule_subjects(lessons=None):
    return sorted({str(l.get("subject", "")).strip() for day in school_schedule(lessons)["days"].values()
                   for l in day if str(l.get("subject", "")).strip()})


def practical_content(subject, number=1):
    key = subject.casefold()
    if "python" in key:
        topic, steps = "Python: деректерді талдау", ["Пән бағаларын тізімге енгізіңіз.",
            "Функциялармен орташа мән, медиана және минимум/максимумды есептеңіз.",
            "Нәтижені кесте түрінде шығарып, шекаралық мәндерді тексеріңіз."]
    elif "объект" in key:
        topic, steps = "Кластар және мұрагерлік", ["Student және Assessment кластарын құрыңыз.",
            "Инкапсуляция мен мұрагерлікті қолданыңыз.", "Объектілерге тест жазып, UML сызбасын түсіндіріңіз."]
    elif "веб" in key or "web" in key:
        topic, steps = "Веб интерфейс және форма", ["Пәнге арналған HTML/CSS бетін құрыңыз.",
            "Форманың өрістерін тексеріп, кішкентай экранға бейімдеңіз.", "Нәтижеге скриншот пен қысқа түсіндірме қосыңыз."]
    elif "модельдеу" in key or "matlab" in key:
        topic, steps = "Жүйені математикалық модельдеу", ["Жүйенің кіріс/шығыс параметрлерін анықтаңыз.",
            "MATLAB/Simulink немесе Python-да модель құрыңыз.", "Екі сценарийді салыстырып, нәтижелерін түсіндіріңіз."]
    elif "мобиль" in key:
        topic, steps = "Мобильді қосымшаның прототипі", ["Екі экран мен олардың арасындағы ауысуды жасаңыз.",
            "Енгізілген деректерді тексеріп, сақтау тәсілін қосыңыз.", "Жұмыс сценарийін сынап, экран суреттерін дайындаңыз."]
    elif "орта" in key or "сандықтан" in key or "цифр" in key:
        topic, steps = "Цифрлық оқу ортасы", ["Пәнге арналған цифрлық оқу материалын дайындаңыз.",
            "Интерактивті тапсырма мен бағалау критерийін құрыңыз.", "Қолжетімділік пен қолдану сценарийін сипаттаңыз."]
    else:
        topic, steps = subject + ": қолданбалы зерттеу", ["Тақырып бойынша шағын практикалық есеп құрыңыз.",
            "Шешу алгоритмін және нәтижелер кестесін дайындаңыз.", "Нәтижені талдап, қорытынды мен пайдаланған құралдарыңызды жазыңыз."]
    return {"title": f"Практика {number} · {topic}",
            "instructions": "\n".join(f"{i+1}. {s}" for i, s in enumerate(steps)) +
                            "\n4. Кодты/жобаны және қысқа есепті мұғалімге көрсетіңіз.",
            "rubric": "Дұрыстық — 40; толықтық — 30; тексеру — 20; түсіндіру — 10 балл."}


def ensure_practicals(student_id=None):
    target = _authorize(student_id)
    with closing(dm._connect()) as db, db:
        bundle = _read_documents(db, target)
        tasks = bundle["tasks"]
        existing = {(t.get("subject"), t.get("practice_number")) for t in tasks if t.get("academic_practical")}
        next_id = max((t["id"] for t in tasks), default=0)+1
        added = 0
        for subject in schedule_subjects(bundle.get("lessons")):
            for number in range(1, 4):
                if (subject, number) in existing:
                    continue
                tasks.append({"id": next_id, "subject": subject, **practical_content(subject, number),
                              "academic_practical": True, "practice_number": number,
                              "deadline": (date.today()+timedelta(days=number*2)).isoformat(),
                              "created_at": date.today().isoformat(), "priority": "Орташа", "completed": False})
                next_id += 1
                added += 1
        if added:
            documents={"tasks":tasks}
            if not any(bundle.get("lessons",{}).get("days",{}).values()):
                documents["lessons"]=school_schedule()
            _write_documents(db, target, documents)
    if added:
        dm.export_student_json()
    return added


def seed_demo_assessments(student_id, lessons, today=None):
    """Only the synthetic demo account is replaced; dates follow its real timetable."""
    today = today or date.today()
    with closing(dm._connect()) as db, db:
        row = db.execute("SELECT is_demo FROM users WHERE id=?", (student_id,)).fetchone()
        if not row or not row[0]:
            raise ValueError("Үлгі бағалар тек демо аккаунтқа жасалады.")
        bundle = _read_documents(db, student_id)
        tasks, grades, daily = [], [], Counter()
        rng = random.Random()
        subjects = schedule_subjects(lessons)
        for offset in range(13, -1, -1):
            day = today-timedelta(days=offset)
            meeting = sorted({l["subject"] for l in lessons.get("days", {}).get(KZ_WEEKDAYS[day.weekday()], [])})
            for subject in meeting:
                task_id = len(tasks)+1
                number = sum(t["subject"] == subject for t in tasks)+1
                tasks.append({"id": task_id, "subject": subject, **practical_content(subject, number),
                              "academic_practical": True, "practice_number": number,
                              "deadline": day.isoformat(), "created_at": (day-timedelta(days=2)).isoformat(),
                              "completed_at": day.isoformat(), "priority": "Орташа", "completed": True})
                grades.append({"id": uuid.uuid4().hex, "task_id": task_id, "subject": subject,
                               "task_title": tasks[-1]["title"], "score": rng.randint(70, 100),
                               "assessed_on": day.isoformat(), "teacher_id": None, "teacher_name": "Демо мұғалім",
                               "feedback": "Үлгі бағалау: практикалық жұмыс тексерілді.", "source": "demo"})
                daily[day.isoformat()] += 1
        for subject in subjects:
            for number, delta in ((20, -2), (21, 2), (22, 5)):
                tasks.append({"id": len(tasks)+1, "subject": subject, **practical_content(subject, number),
                              "academic_practical": True, "practice_number": number,
                              "deadline": (today+timedelta(days=delta)).isoformat(), "created_at": today.isoformat(),
                              "priority": "Жоғары" if delta < 0 else "Орташа", "completed": False})
        student, settings = bundle["student"], bundle["settings"]
        student["scores"] = _subject_means(grades)
        settings["daily_stats"] = dict(daily)
        _write_documents(db, student_id, {"tasks": tasks, "assessment": {"grades": grades},
                                         "student": student, "settings": settings})


def _subject_means(grades):
    subjects = sorted({g["subject"] for g in grades})
    return {s: round(statistics.mean(g["score"] for g in grades if g["subject"] == s), 2) for s in subjects}


def student_bundle(student_id=None):
    target = _authorize(student_id)
    with closing(dm._connect()) as db:
        data = _read_documents(db, target)
    return {**data, "user_id": target}


def grade_practical(student_id, task_id, score, assessed_on=None, feedback=""):
    target = _authorize(student_id, teacher_only=True)
    try:
        score = float(score)
    except (TypeError,ValueError) as error:
        raise ValueError("Бағаны 0-100 аралығындағы санмен енгізіңіз.") from error
    if not math.isfinite(score) or not 0 <= score <= 100:
        raise ValueError("Баға 0-100 аралығындағы сан болсын.")
    day = date.today() if assessed_on is None else parse_deadline(assessed_on)
    if day is None or day > date.today():
        raise ValueError("Бағалау күні дұрыс болсын және болашақ күн болмасын.")
    if len(feedback) > 2000:
        raise ValueError("Пікір 2000 таңбадан аспасын.")
    actor = dm._require_user()
    teacher_name = dm.load_student()["name"]
    with closing(dm._connect()) as db, db:
        bundle = _read_documents(db, target)
        task = next((t for t in bundle["tasks"] if t["id"] == int(task_id)), None)
        if task is None or not task.get("academic_practical"):
            raise ValueError("Практикалық жұмысты таңдаңыз.")
        grades = bundle["assessment"]["grades"]
        previous = next((g for g in grades if g["task_id"] == task["id"]), None)
        record = {"id": previous["id"] if previous else uuid.uuid4().hex, "task_id": task["id"],
                  "subject": task["subject"], "task_title": task["title"], "score": round(score, 2),
                  "assessed_on": day.isoformat(), "teacher_id": actor, "teacher_name": teacher_name,
                  "feedback": feedback.strip(), "source": "teacher", "updated_at": datetime.now().isoformat(timespec="seconds")}
        if previous:
            grades[grades.index(previous)] = record
        else:
            grades.append(record)
        if not task.get("completed"):
            task.update(completed=True, completed_at=day.isoformat())
            daily = bundle["settings"].setdefault("daily_stats", {})
            daily[day.isoformat()] = daily.get(day.isoformat(), 0)+1
        bundle["student"].setdefault("scores", {}).update(_subject_means(grades))
        _write_documents(db, target, {k: bundle[k] for k in ("tasks", "assessment", "student", "settings")})
    dm.export_student_json()
    return record


def graded_subject(subject):
    return any(g["subject"] == subject and g.get("source") == "teacher"
               for g in (dm._load_document("assessment") or {}).get("grades", []))


def task_is_graded(task_id):
    return any(g["task_id"] == task_id for g in (dm._load_document("assessment") or {}).get("grades", []))


def week_start(day=None):
    day = day or date.today()
    return day-timedelta(days=day.weekday())


def describe(values):
    values = [float(v) for v in values]
    if not values:
        return {k: None for k in ("mean", "median", "modes", "variance", "std", "min", "max", "range")} | {"n": 0}
    counts = Counter(values)
    top = max(counts.values())
    return {"n": len(values), "mean": statistics.mean(values), "median": statistics.median(values),
            "modes": sorted(v for v, n in counts.items() if n == top) if top > 1 else [],
            "variance": statistics.pvariance(values), "std": statistics.pstdev(values),
            "min": min(values), "max": max(values), "range": max(values)-min(values)}


def task_summary(tasks, today=None):
    today = today or date.today()
    completed = sum(bool(t.get("completed")) for t in tasks)
    overdue = sum(not t.get("completed") and (parse_deadline(t.get("deadline", "")) or date.max) < today for t in tasks)
    daily = Counter(str(t.get("completed_at", ""))[:10] for t in tasks if t.get("completed"))
    days = [today-timedelta(days=i) for i in range(6, -1, -1)]
    return {"total": len(tasks), "completed": completed, "overdue": overdue,
            "pending": len(tasks)-completed-overdue, "incomplete": len(tasks)-completed,
            "percent": completed / len(tasks)*100 if tasks else 0,
            "by_subject": dict(sorted(Counter(t.get("subject") or "Жалпы" for t in tasks).items())),
            "last_seven": [(d.isoformat(), daily[d.isoformat()]) for d in days],
            "undated_completed": sum(t.get("completed") and not parse_deadline(str(t.get("completed_at", ""))[:10]) for t in tasks)}


def weekly_snapshot(student_id=None, start=None, subject="Барлығы", today=None):
    today = today or date.today()
    start = week_start(start or today)
    end = start+timedelta(days=6)
    bundle = student_bundle(student_id)
    all_grades = [g for g in bundle["assessment"]["grades"] if subject == "Барлығы" or g["subject"] == subject]
    grades = [g for g in all_grades if start.isoformat() <= g["assessed_on"] <= end.isoformat()]
    previous = [g["score"] for g in all_grades if (start-timedelta(days=7)).isoformat() <= g["assessed_on"] < start.isoformat()]
    summary = describe(g["score"] for g in grades)
    summary["previous_mean"] = statistics.mean(previous) if previous else None
    summary["change"] = summary["mean"]-summary["previous_mean"] if grades and previous else None
    categories = [sum(90 <= g["score"] <= 100 for g in grades), sum(75 <= g["score"] < 90 for g in grades),
                  sum(50 <= g["score"] < 75 for g in grades), sum(g["score"] < 50 for g in grades)]
    tasks = [t for t in bundle["tasks"] if subject == "Барлығы" or t.get("subject") == subject]
    daily = []
    last_mean = None
    for i in range(7):
        day = start+timedelta(days=i)
        vals = [g["score"] for g in grades if g["assessed_on"] == day.isoformat()]
        mean = statistics.mean(vals) if vals else None
        daily.append({"date": day.isoformat(), "mean": mean, "n": len(vals),
                      "change": mean-last_mean if mean is not None and last_mean is not None else None})
        if mean is not None:
            last_mean = mean
    return {"user_id": bundle["user_id"], "student": bundle["student"], "start": start.isoformat(),
            "end": end.isoformat(), "subject": subject, "grades": grades, "summary": summary,
            "categories": categories, "daily": daily, "subject_means": _subject_means(grades),
            "tasks": tasks, "task_summary": task_summary(tasks, today), "as_of": today.isoformat()}


# ---------------- БАҒАЛАУ ЖУРНАЛЫ (Platonus үлгісі) ----------------
# Түс шкаласы: 90–100 жасыл, 80–89 қызғылт сары, 70–79 көк, 60–69 сары, 0–59 қызыл.
GRADE_BANDS = ((90, "green", "Үздік"), (80, "orange", "Өте жақсы"), (70, "blue", "Жақсы"),
               (60, "yellow", "Қанағаттанарлық"), (0, "red", "Төмен"))
SEMESTER_WEEKS = 15
MIDTERM_WEEKS = 7      # 1-аралық бақылау: 1–7 апта, 2-аралық бақылау: 8–15 апта
RATING_WEIGHT = 0.6    # қорытынды = 0.6 × рейтинг + 0.4 × емтихан
ADMISSION_MIN = 50     # емтиханға жіберілу шегі


def grade_band(score):
    """(түс кілті, атауы). Баға жоқ болса («none», «—»)."""
    if score is None:
        return "none", "—"
    for minimum, key, label in GRADE_BANDS:
        if score >= minimum:
            return key, label
    return "red", "Төмен"


def semester_bounds(day=None):
    """Ағымдағы семестрдің басы, аралық бақылау шекарасы және соңы."""
    day = day or date.today()
    if day.month >= 9:
        start = date(day.year, 9, 1)
    elif day.month == 1 and day.day < 20:
        start = date(day.year - 1, 9, 1)
    else:
        start = date(day.year, 1, 20)
    return start, start + timedelta(weeks=MIDTERM_WEEKS), start + timedelta(weeks=SEMESTER_WEEKS)


def _mean(values):
    values = list(values)
    return round(statistics.mean(values), 2) if values else None


def subject_journal(student_id=None, today=None):
    """Әр пән бойынша: Орт.ағым, АБ 1, АБ 2, Рейтинг, Емтихан, Қорытынды және оқытушылар."""
    bundle = student_bundle(student_id)
    start, middle, end = semester_bounds(today)
    grades = bundle["assessment"]["grades"]
    exams = bundle["assessment"].get("exams", {})
    practicals = [t for t in bundle["tasks"] if t.get("academic_practical")]
    subjects = sorted(set(schedule_subjects(bundle.get("lessons"))) | {g["subject"] for g in grades}
                      | {t["subject"] for t in practicals})
    term = [g for g in grades if start.isoformat() <= g["assessed_on"] < end.isoformat()]
    rows = []
    for subject in subjects:
        current = [g for g in term if g["subject"] == subject]
        first = _mean(g["score"] for g in current if g["assessed_on"] < middle.isoformat())
        second = _mean(g["score"] for g in current if g["assessed_on"] >= middle.isoformat())
        marks = [value for value in (first, second) if value is not None]
        rating = _mean(marks)
        exam = exams.get(subject)
        exam_score = exam["score"] if exam else None
        final = (round(RATING_WEIGHT * rating + (1 - RATING_WEIGHT) * exam_score, 2)
                 if rating is not None and exam_score is not None else None)
        rows.append({
            "subject": subject, "current": _mean(g["score"] for g in current), "ab1": first,
            "ab2": second, "rating": rating, "exam": exam_score, "final": final,
            "admitted": None if rating is None else rating >= ADMISSION_MIN,
            "teachers": sorted({g["teacher_name"] for g in grades
                                if g["subject"] == subject and g.get("teacher_name")}),
            "graded": len([g for g in grades if g["subject"] == subject]),
            "practicals": len([t for t in practicals if t["subject"] == subject]),
        })
    return {"user_id": bundle["user_id"], "student": bundle["student"], "subjects": rows,
            "semester": (start, middle, end), "overall": _mean(g["score"] for g in term),
            "grades": sorted(grades, key=lambda g: (g["assessed_on"], g.get("updated_at", "")),
                             reverse=True)}


def set_exam_score(student_id, subject, score, assessed_on=None):
    """Оқытушы пән бойынша емтихан бағасын қояды (0–100)."""
    target = _authorize(student_id, teacher_only=True)
    try:
        score = float(score)
    except (TypeError, ValueError) as error:
        raise ValueError("Емтихан бағасын 0–100 аралығындағы санмен енгізіңіз.") from error
    if not math.isfinite(score) or not 0 <= score <= 100:
        raise ValueError("Емтихан бағасы 0–100 аралығында болсын.")
    day = date.today() if assessed_on in (None, "") else parse_deadline(assessed_on)
    if day is None or day > date.today():
        raise ValueError("Емтихан күні дұрыс болсын және болашақ күн болмасын.")
    if subject in (None, "", "Барлығы"):
        raise ValueError("Емтихан үшін пәнді таңдаңыз.")
    teacher_name = dm.load_student()["name"]
    with closing(dm._connect()) as db, db:
        bundle = _read_documents(db, target)
        record = {"score": round(score, 2), "assessed_on": day.isoformat(),
                  "teacher_id": dm._require_user(), "teacher_name": teacher_name}
        bundle["assessment"].setdefault("exams", {})[subject] = record
        _write_documents(db, target, {"assessment": bundle["assessment"]})
    dm.export_student_json()
    return record

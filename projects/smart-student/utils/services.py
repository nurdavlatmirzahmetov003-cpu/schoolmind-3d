"""Independent learning services, stored in the existing encrypted account vault."""

import math
import random
import uuid
from datetime import date, datetime, timedelta

from utils import data_manager as dm
from utils.helpers import KZ_WEEKDAYS, parse_deadline


def load_services():
    saved = dm._load_document("services") or {}
    return {"cards": [], "questions": [], "attempts": [], "activity": {},
            "plan": {}, "weekly_goal": 120, **saved}


def save_services(data):
    dm._save_document("services", data)


def record_activity(data, kind, count=1, today=None):
    key = (today or date.today()).isoformat()
    day = data.setdefault("activity", {}).setdefault(key, {})
    day[kind] = day.get(kind, 0) + count


def parse_time(value):
    try:
        hour, minute = map(int, str(value).strip().split(":"))
        if 0 <= hour < 24 and 0 <= minute < 60:
            return hour * 60 + minute
    except (TypeError, ValueError):
        pass
    raise ValueError("Уақытты 00:00-23:59 аралығында енгізіңіз.")


def time_text(minutes):
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def build_plan(tasks, lessons, day, start="17:00", budget=90):
    """Place study blocks in free intervals; never change source tasks or lessons."""
    start_minute = parse_time(start)
    budget = int(budget)
    if not 5 <= budget <= 480:
        raise ValueError("Оқу уақытын 5-480 минут аралығында енгізіңіз.")
    occupied = []
    for lesson in lessons.get("days", {}).get(KZ_WEEKDAYS[day.weekday()], []):
        try:
            a = parse_time(lesson.get("time"))
            b = parse_time(lesson.get("end")) if lesson.get("end") else min(a + 50, 1440)
        except ValueError:
            continue
        if b > a:
            occupied.append((a, b))
    free = []
    cursor = start_minute
    for a, b in sorted(occupied):
        if b <= cursor:
            continue
        if a > cursor:
            free.append((cursor, a))
        cursor = max(cursor, b)
    if cursor < 1440:
        free.append((cursor, 1440))
    priorities = {"Жоғары": 0, "Орташа": 1, "Төмен": 2}

    def key(task):
        deadline = parse_deadline(task.get("deadline", "")) or date.max
        return deadline, priorities.get(task.get("priority"), 1), task.get("id", 0)

    pending = sorted((t for t in tasks if not t.get("completed")), key=key)
    result, used, index = [], 0, 0
    remaining = {t["id"]: max(5, min(240, int(t.get("estimated_minutes", 45)))) for t in pending}
    for left, right in free:
        while right - left >= 5 and budget - used >= 5 and index < len(pending):
            task = pending[index]
            duration = min(25, right - left, budget - used, remaining[task["id"]])
            if duration < 5:
                break
            result.append({"task_id": task["id"], "title": task["title"],
                           "subject": task.get("subject", ""), "start": time_text(left),
                           "end": time_text(left + duration), "minutes": duration})
            used += duration
            remaining[task["id"]] -= duration
            left += duration + 5
            if remaining[task["id"]] < 5:
                index += 1
    allocated = {t["id"] for t in pending if remaining[t["id"]] < 5}
    return {"date": day.isoformat(), "start": start, "budget": budget,
            "minutes": used, "blocks": result,
            "unfinished": len(pending) - len(allocated)}


def _text(value, label, limit):
    value = str(value).strip()
    if not value:
        raise ValueError(f"«{label}» өрісін толтырыңыз.")
    if len(value) > limit:
        raise ValueError(f"«{label}» {limit} таңбадан аспасын.")
    return value


def add_card(subject, question, answer):
    card = {"id": uuid.uuid4().hex, "subject": _text(subject, "Пән", 100),
            "question": _text(question, "Сұрақ", 1000),
            "answer": _text(answer, "Жауап", 3000), "stage": 0,
            "due": date.today().isoformat(), "reviews": 0}
    data = load_services()
    data["cards"].append(card)
    save_services(data)
    return card


def review_card(card_id, grade, today=None):
    if grade not in (0, 1, 2):
        raise ValueError("Қайталау бағасы дұрыс емес.")
    today = today or date.today()
    data = load_services()
    card = next((c for c in data["cards"] if c["id"] == card_id), None)
    if card is None:
        raise ValueError("Карточка табылмады.")
    if card["due"] > today.isoformat():
        raise ValueError("Бұл карточканы қайталау күні әлі келген жоқ.")
    stage = 0 if grade == 0 else min(5, card.get("stage", 0) + (1 if grade == 2 else 0))
    interval = 1 if grade == 0 else (2 if grade == 1 else (1, 3, 7, 14, 30, 60)[stage])
    card.update(stage=stage, due=(today + timedelta(days=interval)).isoformat(),
                reviews=card.get("reviews", 0) + 1, last_review=today.isoformat())
    record_activity(data, "reviews", today=today)
    save_services(data)
    return card


def delete_item(collection, item_id):
    if collection not in ("cards", "questions"):
        raise ValueError("Белгісіз жинақ.")
    data = load_services()
    data[collection] = [item for item in data[collection] if item["id"] != item_id]
    save_services(data)


def add_question(subject, question, options, correct, explanation=""):
    if len(options) != 4 or correct not in range(4):
        raise ValueError("Төрт жауап пен бір дұрыс жауап қажет.")
    options = [_text(o, "Жауап нұсқасы", 500) for o in options]
    if len(set(o.casefold() for o in options)) != 4:
        raise ValueError("Жауап нұсқалары бір-бірінен бөлек болсын.")
    item = {"id": uuid.uuid4().hex, "subject": _text(subject, "Пән", 100),
            "question": _text(question, "Сұрақ", 1000), "options": options,
            "correct": correct, "explanation": str(explanation).strip()[:3000]}
    data = load_services()
    data["questions"].append(item)
    save_services(data)
    return item


def start_exam(subject="Барлығы", count=10, minutes=10, questions=None):
    if not 1 <= int(count) <= 100 or not 1 <= int(minutes) <= 180:
        raise ValueError("Сұрақ саны 1-100, уақыт 1-180 минут болсын.")
    bank = questions if questions is not None else load_services()["questions"]
    pool = [q for q in bank if subject == "Барлығы" or q["subject"] == subject]
    if not pool:
        raise ValueError("Алдымен осы пәнге сұрақ қосыңыз.")
    return {"id": uuid.uuid4().hex, "questions": random.sample(pool, min(int(count), len(pool))),
            "answers": {}, "index": 0, "seconds": int(minutes) * 60,
            "subject": subject, "started": datetime.now().isoformat(timespec="seconds")}


def finish_exam(session, elapsed=0):
    data = load_services()
    existing = next((a for a in data["attempts"] if a["id"] == session["id"]), None)
    if existing:
        return existing
    results = []
    for q in session["questions"]:
        chosen = session["answers"].get(q["id"])
        results.append({**q, "chosen": chosen, "is_correct": chosen == q["correct"]})
    correct = sum(r["is_correct"] for r in results)
    attempt = {"id": session["id"], "date": date.today().isoformat(),
               "subject": session["subject"], "correct": correct, "total": len(results),
               "percent": round(correct / len(results) * 100, 1), "results": results,
               "seconds": max(0, min(session["seconds"], int(elapsed)))}
    data["attempts"] = (data["attempts"] + [attempt])[-100:]
    record_activity(data, "exams")
    save_services(data)
    return attempt


def simulate_grade(current, weight, target, exam):
    values = tuple(map(float, (current, weight, target, exam)))
    if not all(math.isfinite(v) for v in values):
        raise ValueError("Сандарды дұрыс енгізіңіз.")
    current, weight, target, exam = values
    if not (0 <= current <= 100 and 1 <= weight <= 100 and 0 <= target <= 100 and 0 <= exam <= 100):
        raise ValueError("Балл 0-100, емтихан салмағы 1-100% аралығында болсын.")
    part = weight / 100
    required = (target - current * (1 - part)) / part
    return {"final": round(current * (1 - part) + exam * part, 2),
            "required": max(0, math.ceil((required - 1e-9) * 100) / 100),
            "possible": required <= 100 + 1e-9}


def activity_summary(today=None, weeks=12):
    today = today or date.today()
    data, settings = load_services(), dm.load_settings()
    start = today - timedelta(days=today.weekday(), weeks=weeks - 1)
    days = []
    for i in range((today - start).days + 1):
        day = start + timedelta(days=i)
        key = day.isoformat()
        extra = data["activity"].get(key, {})
        tasks = settings.get("daily_stats", {}).get(key, 0)
        focus = settings.get("focus_daily", {}).get(key, 0)
        reviews, exams = extra.get("reviews", 0), extra.get("exams", 0)
        points = tasks * 2 + focus / 15 + reviews + exams * 2
        days.append({"date": key, "tasks": tasks, "focus": focus, "reviews": reviews,
                     "exams": exams, "level": min(4, math.ceil(points / 3))})
    this_week = [d for d in days if d["date"] >= (today - timedelta(days=today.weekday())).isoformat()]
    totals = {key: sum(d[key] for d in this_week) for key in ("tasks", "focus", "reviews", "exams")}
    totals["overdue"] = sum(1 for t in dm.load_tasks() if not t.get("completed")
                           and (parse_deadline(t.get("deadline", "")) or date.max) < today)
    totals["goal"] = data["weekly_goal"]
    streak = 0
    check = today
    levels = {d["date"]: d["level"] for d in days}
    if not levels.get(check.isoformat()):
        check -= timedelta(days=1)
    while levels.get(check.isoformat(), 0):
        streak += 1
        check -= timedelta(days=1)
    return {"days": days, "week": totals, "streak": streak}


def add_learning_samples():
    """Explicit, idempotent sample button; never replace the user's own content."""
    data = load_services()
    if data.get("samples_added"):
        return False
    for subject, question, answer in (
        ("Python", "Python-да өзгермейтін тізбек қалай аталады?", "tuple - кортеж."),
        ("Деректер қоры", "SQL-де жолдарды сүзетін оператор?", "WHERE."),
        ("Математика", "Тікбұрышты үшбұрыш үшін Пифагор теоремасы?", "a² + b² = c²."),
    ):
        data["cards"].append({"id": uuid.uuid4().hex, "subject": subject, "question": question,
                              "answer": answer, "stage": 0, "reviews": 0,
                              "due": date.today().isoformat()})
    for question, options, correct, explanation in (
        ("Python-да функция қай сөзбен анықталады?", ["def", "class", "return", "import"], 0,
         "def функцияны анықтайды; class класты анықтайды."),
        ("len([2, 4, 6]) нәтижесі қандай?", ["12", "2", "3", "6"], 2,
         "len() тізбектегі элементтер санын қайтарады."),
        ("Қай тип өзгермейді?", ["list", "dict", "set", "tuple"], 3,
         "tuple элементтерін орнында өзгертуге болмайды."),
        ("Екі мәннің теңдігін қай оператор тексереді?", ["=", "==", "!=", ">="], 1,
         "== теңдікті тексереді, = мән тағайындайды."),
        ("range(3) қандай сандарды береді?", ["1, 2, 3", "0, 1, 2", "0, 1, 2, 3", "3"], 1,
         "range жоғарғы шекараны қоспайды, әдепкі басталуы 0."),
    ):
        data["questions"].append({"id": uuid.uuid4().hex, "subject": "Python", "question": question,
                                  "options": options, "correct": correct, "explanation": explanation})
    data["samples_added"] = True
    save_services(data)
    return True

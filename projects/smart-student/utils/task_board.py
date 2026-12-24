"""Тапсырмалардың басымдығы, мерзімі және жоспары (10-апта).

Интерфейске тәуелсіз таза логика:
* басымдық тек «Жоғары», «Орташа», «Төмен» мәндерінің бірі болады;
* мерзім ДД.АА.ЖЖЖЖ форматында қатаң тексеріледі;
* datetime модулі арқылы әр тапсырманың күйі анықталады: кешіктірілген, бүгін, ертең (1 күн қалды),
  осы апта, кейінірек, мерзімсіз;
* «Бүгінгі жоспар» және келесі 7 күнге арналған «Апталық жоспар» құрастырылады.
"""

import re
from datetime import date, datetime, timedelta

from utils.helpers import KZ_WEEKDAYS, parse_deadline

PRIORITIES = ("Жоғары", "Орташа", "Төмен")
DEFAULT_PRIORITY = "Орташа"
PRIORITY_RANK = {name: rank for rank, name in enumerate(PRIORITIES)}
PRIORITY_STYLE = {  # белгі, түс кілті
    "Жоғары": ("🔥", "danger"),
    "Орташа": ("⚡", "warning"),
    "Төмен": ("🌿", "success"),
}
_ALIASES = {
    "жоғары": "Жоғары", "high": "Жоғары", "высокий": "Жоғары",
    "орташа": "Орташа", "орта": "Орташа", "medium": "Орташа", "средний": "Орташа",
    "төмен": "Төмен", "low": "Төмен", "низкий": "Төмен",
}

DATE_PATTERN = re.compile(r"(\d{2})\.(\d{2})\.(\d{4})")
WEEK_DAYS = 7


def today():
    """Бүгінгі күн — datetime модулі арқылы (тесттерде алмастыруға болады)."""
    return datetime.now().date()


def normalize_priority(value):
    """Ескі «Орта» сияқты мәндерді «Орташа»-ға келтіреді; белгісіз мән — «Орташа»."""
    text = str(value or "").strip()
    if text in PRIORITY_RANK:
        return text
    return _ALIASES.get(text.casefold(), DEFAULT_PRIORITY)


def parse_ddmmyyyy(text):
    """Мерзімді ДД.АА.ЖЖЖЖ форматында қатаң тексереді. Қате болса ValueError."""
    value = str(text or "").strip()
    match = DATE_PATTERN.fullmatch(value)
    if not match:
        raise ValueError("Мерзімді ДД.АА.ЖЖЖЖ форматында енгізіңіз (мысалы: 25.09.2026).")
    day, month, year = (int(part) for part in match.groups())
    try:
        return date(year, month, day)
    except ValueError as error:
        raise ValueError(f"«{value}» — мұндай күн жоқ. Күн мен айды тексеріңіз.") from error


def due_date(task):
    """Тапсырманың мерзімі (date) немесе None."""
    value = task.get("deadline")
    if value in (None, "", "—"):
        return None
    return parse_deadline(value)


def task_state(task, on=None):
    """«done», «overdue», «today», «tomorrow», «week», «later» немесе «undated»."""
    if task.get("completed"):
        return "done"
    due = due_date(task)
    if due is None:
        return "undated"
    current = on or today()
    left = (due - current).days
    if left < 0:
        return "overdue"
    if left == 0:
        return "today"
    if left == 1:
        return "tomorrow"
    if left <= WEEK_DAYS:
        return "week"
    return "later"


def days_left(task, on=None):
    due = due_date(task)
    return None if due is None else (due - (on or today())).days


def priority_key(task):
    """Жоғары басымдық бірінші, сосын ең жақын мерзім, сосын қосылу реті."""
    due = due_date(task)
    return (PRIORITY_RANK.get(normalize_priority(task.get("priority")), 1),
            due or date.max, task.get("id", 0))


def sort_by_priority(tasks):
    return sorted(tasks, key=priority_key)


def split_sections(tasks, on=None):
    """Тапсырмалар бетінің бөлімдері: кешіктірілген / белсенді / орындалған (әрқайсысы басымдықпен)."""
    current = on or today()
    overdue = [t for t in tasks if task_state(t, current) == "overdue"]
    done = [t for t in tasks if t.get("completed")]
    active = [t for t in tasks if t not in overdue and t not in done]
    return {"overdue": sort_by_priority(overdue), "active": sort_by_priority(active),
            "done": sorted(done, key=lambda t: str(t.get("completed_at", "")), reverse=True)}


def build_plan(tasks, on=None):
    """«Бүгінгі жоспар» және «Апталық жоспар» (келесі 7 күн) деректері."""
    current = on or today()
    groups = {key: [] for key in ("overdue", "today", "tomorrow", "week", "later", "undated")}
    done_today = []
    for task in tasks:
        state = task_state(task, current)
        if state == "done":
            if str(task.get("completed_at", ""))[:10] == current.isoformat():
                done_today.append(task)
            continue
        groups[state].append(task)
    for key in groups:
        groups[key] = sort_by_priority(groups[key])

    week = []
    for offset in range(1, WEEK_DAYS + 1):
        day = current + timedelta(days=offset)
        items = sort_by_priority([t for t in tasks if not t.get("completed") and due_date(t) == day])
        week.append({"date": day, "weekday": KZ_WEEKDAYS[day.weekday()], "offset": offset,
                     "tasks": items})
    planned_today = len(groups["today"]) + len([t for t in done_today if due_date(t) == current])
    finished_today = len([t for t in done_today if due_date(t) == current])
    return {
        "date": current,
        "overdue": groups["overdue"],
        "today": groups["today"],
        "tomorrow": groups["tomorrow"],
        "done_today": done_today,
        "week": week,
        "week_total": sum(len(day["tasks"]) for day in week),
        "today_progress": finished_today / planned_today if planned_today else 0.0,
        "today_planned": planned_today,
        "today_finished": finished_today,
    }

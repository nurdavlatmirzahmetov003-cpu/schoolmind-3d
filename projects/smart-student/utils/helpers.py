"""Көмекші функциялар: қазақша дата, deadline статусы, мотивация."""

import random
from datetime import date, datetime

KZ_MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
             "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"]
KZ_WEEKDAYS = ["Дүйсенбі", "Сейсенбі", "Сәрсенбі", "Бейсенбі", "Жұма", "Сенбі", "Жексенбі"]

MOTIVATIONS = [
    "Кішкентай қадамдар үлкен нәтижеге жеткізеді.",
    "Бүгінгі еңбегің — ертеңгі табысың.",
    "Оқу — өзіңе жасайтын ең жақсы инвестиция.",
    "Тәртіп — табыстың бірінші шарты.",
    "Қиындық — жаңа білімнің бастауы.",
    "Арманға жету үшін бүгін бірінші қадамды жаса.",
]


def format_date_kazakh(value=None):
    """Датаны қазақша форматтайды: '23 қыркүйек 2026, Сәрсенбі'."""
    day = value or date.today()
    return f"{day.day} {KZ_MONTHS[day.month - 1]} {day.year}, {KZ_WEEKDAYS[day.weekday()]}"


def parse_deadline(value):
    """Иілгіш күн форматтарын қабылдайды: 2026-01-05, 2026.1.5, 5.01.2026, 5/1/26 т.б."""
    text = str(value).strip().replace(",", ".").replace("/", ".")
    text = text.replace("-", ".").replace(" ", ".")
    parts = [part for part in text.split(".") if part]
    if len(parts) != 3:
        return None
    try:
        first, second, third = [int(part) for part in parts]
    except ValueError:
        return None
    if first > 31 and third <= 31:      # жыл басында: 2026.1.5
        year, month, day = first, second, third
    elif third > 31 or third < 100:     # жыл соңында: 5.1.2026 / 5.1.26
        day, month, year = first, second, third
    else:
        return None
    if year < 100:
        year += 2000
    try:
        return date(year, month, day)
    except ValueError:
        return None


def days_until(deadline_str):
    """Deadline-ға дейінгі күн саны; қате формат болса None қайтарады."""
    day = parse_deadline(deadline_str)
    if day is None:
        return None
    return (day - date.today()).days


def deadline_status(deadline_str):
    """Deadline жағдайын (мәтін, түс-кілті) жұбын қайтарады."""
    days = days_until(deadline_str)
    if days is None:
        return ("Мерзім көрсетілмеген", "secondary")
    if days < 0:
        return ("Мерзімі өтті", "danger")
    if days == 0:
        return ("Бүгін!", "danger")
    if days == 1:
        return ("Ертең!", "danger")
    if days <= 3:
        return (f"{days} күн қалды", "warning")
    return (f"{days} күн қалды", "secondary")


def hhmm_to_minutes(text):
    """'08:30' мәтінін минут санына айналдырады (510); қате болса None."""
    try:
        hours, minutes = str(text).strip().split(":")
        return int(hours) * 60 + int(minutes)
    except (ValueError, AttributeError):
        return None


def now_minutes():
    """Ағымдағы уақытты тәулік басынан бастап минуттармен қайтарады."""
    moment = datetime.now()
    return moment.hour * 60 + moment.minute


def get_schedule_overview(lessons):
    """Бүгінгі уақыт бойынша (жүріп тұрған сабақ, келесі сабақ) жұбын қайтарады."""
    current = now_minutes()
    running = None
    upcoming = None
    for lesson in sorted(lessons, key=lambda item: str(item.get("time", ""))):
        start = hhmm_to_minutes(lesson.get("time", ""))
        if start is None:
            continue
        end = hhmm_to_minutes(lesson.get("end", ""))
        if end is None:
            end = start + 50
        if start <= current < end and running is None:
            running = lesson
        if start > current and upcoming is None:
            upcoming = lesson
    return running, upcoming


def first_name(full_name):
    """Толық аты-жөннен тек алғашқы атын қайтарады."""
    parts = (full_name or "").strip().split()
    return parts[0] if parts else "Студент"


def random_motivation():
    return random.choice(MOTIVATIONS)


# --------------------------- БАҒА ШКАЛАСЫ (кредиттік жүйе) ---------------------------

# (төменгі шек, әріптік баға, GPA, дәстүрлі баға) — ҚР кредиттік оқу жүйесі
GRADE_SCALE = (
    (95, "A", 4.0, "Өте жақсы"),
    (90, "A-", 3.67, "Өте жақсы"),
    (85, "B+", 3.33, "Жақсы"),
    (80, "B", 3.0, "Жақсы"),
    (75, "B-", 2.67, "Жақсы"),
    (70, "C+", 2.33, "Қанағаттанарлық"),
    (65, "C", 2.0, "Қанағаттанарлық"),
    (60, "C-", 1.67, "Қанағаттанарлық"),
    (55, "D+", 1.33, "Қанағаттанарлық"),
    (50, "D", 1.0, "Қанағаттанарлық"),
    (0, "F", 0.0, "Қанағаттанарлықсыз"),
)


def letter_grade(score):
    """100 балдық бағаны әріптік бағаға, GPA-ға және дәстүрлі бағаға айналдырады."""
    try:
        value = float(score)
    except (TypeError, ValueError):
        value = 0.0
    for minimum, letter, gpa, traditional in GRADE_SCALE:
        if value >= minimum:
            return {"letter": letter, "gpa": gpa, "traditional": traditional}
    return {"letter": "F", "gpa": 0.0, "traditional": "Қанағаттанарлықсыз"}


def score_level(score):
    """Балл түсінің кілті: 80–100 жасыл, 60–79 сары, 0–59 қызыл."""
    if score >= 80:
        return "success"
    if score >= 60:
        return "warning"
    return "danger"


def score_verdict(score):
    """Орташа балға сәйкес қысқа пікір."""
    if score >= 80:
        return "🟢 Керемет нәтиже! Осы қарқынды сақта"
    if score >= 60:
        return "🟡 Жақсы, бірақ әлі де өсуге болады"
    return "🔴 Көбірек көңіл бөлу керек"


def initials(full_name):
    """Аты-жөннен аватарға арналған бас әріптер: 'Нұрдәулет Мырза' → 'НМ'."""
    parts = (full_name or "").strip().split()
    if not parts:
        return "С"
    return "".join(part[0] for part in parts[:2]).upper()


def greeting_by_time(moment=None):
    """Тәулік уақытына қарай сәлемдесу."""
    hour = (moment or datetime.now()).hour
    if 5 <= hour < 12:
        return "Қайырлы таң ☀️"
    if 12 <= hour < 18:
        return "Қайырлы күн 🌤"
    if 18 <= hour < 23:
        return "Қайырлы кеш 🌙"
    return "Қайырлы түн 🌌"


def format_short_date(value):
    """ISO күнін '25.09.2026' түрінде көрсетеді; қате болса мәтінді өзгертпейді."""
    day = parse_deadline(value) if value else None
    return day.strftime("%d.%m.%Y") if day else str(value or "—")

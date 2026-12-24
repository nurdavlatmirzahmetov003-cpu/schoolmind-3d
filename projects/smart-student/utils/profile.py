"""Студенттің жеке профилі: өріс схемасы, үлгі деректер және тексеру.

Бұл модуль интерфейске тәуелсіз: main.py осы схема бойынша «Студент туралы» бетін салады,
data_manager.py профильді SQLite-ке (PIN-мен қорғалған бөлек құжат ретінде) сақтайды.
"""

import random
import re
from datetime import date

from utils.helpers import format_short_date, parse_deadline

GENDERS = ("Ер", "Әйел")
YES_NO = ("Иә", "Жоқ")
MARITAL = ("Некеде жоқ", "Некеде", "Ажырасқан")
BLOOD_GROUPS = ("I (0) Rh+", "I (0) Rh-", "II (A) Rh+", "II (A) Rh-",
                "III (B) Rh+", "III (B) Rh-", "IV (AB) Rh+", "IV (AB) Rh-")
STUDY_FORMS = ("Күндізгі", "Сырттай", "Қашықтан")
FUNDING = ("Мемлекеттік грант", "Ақылы негізде")
STUDY_LANGUAGES = ("Қазақша", "Орысша", "Ағылшынша")
HEALTH_GROUPS = ("Негізгі", "Дайындық", "Арнайы")

# өріс түрлері: text, date, iin (маскаланады), secret (маскаланады), phone, choice,
# age / email — есептелетін, өңделмейтін өрістер
MASKED_KINDS = ("iin", "secret")
COMPUTED_KINDS = ("age", "email")
REQUIRED = ("last_name", "first_name")

# (кілт, белгі, түрі, таңдау мәндері)
PROFILE_SECTIONS = (
    {"key": "personal", "title": "Жеке деректер", "icon": "🧑", "column": 0, "fields": (
        ("last_name", "Тегі", "text", ()),
        ("first_name", "Аты", "text", ()),
        ("patronymic", "Әкесінің аты", "text", ()),
        ("birth_date", "Туған күні", "date", ()),
        ("age", "Жасы", "age", ()),
        ("gender", "Жынысы", "choice", GENDERS),
        ("iin", "ЖСН (ИИН)", "iin", ()),
        ("nationality", "Ұлты", "text", ()),
        ("citizenship", "Азаматтығы", "text", ()),
        ("birth_place", "Туған жері", "text", ()),
        ("marital", "Отбасылық жағдайы", "choice", MARITAL),
        ("languages", "Білетін тілдері", "text", ()),
    )},
    {"key": "address", "title": "Мекенжай", "icon": "📍", "column": 0, "fields": (
        ("country", "Елі", "text", ()),
        ("region", "Облысы", "text", ()),
        ("city", "Қаласы", "text", ()),
        ("street", "Көше, үй, пәтер", "text", ()),
        ("postal", "Пошта индексі", "text", ()),
        ("reg_address", "Тіркеу мекенжайы", "text", ()),
        ("dorm", "Жатақхана", "text", ()),
    )},
    {"key": "documents", "title": "Құжаттар", "icon": "🪪", "column": 0, "fields": (
        ("id_number", "Жеке куәлік №", "secret", ()),
        ("id_issued", "Берілген күні", "date", ()),
        ("id_expires", "Жарамдылық мерзімі", "date", ()),
        ("id_authority", "Берген орган", "text", ()),
        ("passport_number", "Төлқұжат №", "secret", ()),
        ("student_card", "Студенттік билет №", "text", ()),
    )},
    {"key": "study", "title": "Оқу туралы", "icon": "🎓", "column": 1, "fields": (
        ("university", "Оқу орны", "text", ()),
        ("faculty", "Факультет", "text", ()),
        ("major", "Мамандығы", "text", ()),
        ("group", "Тобы", "text", ()),
        ("course", "Курс", "text", ()),
        ("study_form", "Оқу түрі", "choice", STUDY_FORMS),
        ("funding", "Қаржыландыру", "choice", FUNDING),
        ("study_language", "Оқу тілі", "choice", STUDY_LANGUAGES),
        ("admission_year", "Түскен жылы", "text", ()),
        ("graduation_year", "Бітіру жылы", "text", ()),
        ("scholarship", "Стипендия", "choice", YES_NO),
        ("curator", "Куратор", "text", ()),
    )},
    {"key": "contact", "title": "Байланыс", "icon": "📞", "column": 1, "fields": (
        ("phone", "Телефон", "phone", ()),
        ("email", "Электрондық пошта", "email", ()),
        ("telegram", "Telegram", "text", ()),
        ("emergency_name", "Төтенше байланыс — аты", "text", ()),
        ("emergency_phone", "Төтенше байланыс — телефон", "phone", ()),
    )},
    {"key": "family", "title": "Отбасы", "icon": "👨‍👩‍👧", "column": 1, "fields": (
        ("father_name", "Әкесі", "text", ()),
        ("father_job", "Әкесінің жұмысы", "text", ()),
        ("father_phone", "Әкесінің телефоны", "phone", ()),
        ("mother_name", "Анасы", "text", ()),
        ("mother_job", "Анасының жұмысы", "text", ()),
        ("mother_phone", "Анасының телефоны", "phone", ()),
        ("siblings", "Бауырлары", "text", ()),
        ("family_size", "Отбасы мүшелері", "text", ()),
    )},
    {"key": "health", "title": "Денсаулық", "icon": "🩺", "column": 1, "fields": (
        ("blood", "Қан тобы", "choice", BLOOD_GROUPS),
        ("health_group", "Дене шынықтыру тобы", "choice", HEALTH_GROUPS),
        ("allergies", "Аллергия", "text", ()),
        ("insurance", "Сақтандыру", "text", ()),
        ("medical_note", "Ескертпе", "text", ()),
    )},
)

# ---------------------------------------------------------------------------
# Үлгі деректер: әр студентке тұрақты (user_id бойынша), нақты адамға сәйкес келмейді
# ---------------------------------------------------------------------------

MALE_NAMES = ("Ержан", "Талғат", "Бауыржан", "Серік", "Нұрлан", "Асылбек", "Қайрат",
              "Данияр", "Марат", "Руслан", "Айбек", "Болат")
FEMALE_NAMES = ("Гүлнар", "Айгүл", "Мөлдір", "Динара", "Сәуле", "Ләйла", "Назира",
                "Жанар", "Әсел", "Ботагөз", "Салтанат", "Қарлығаш")
SURNAMES = ("Әбенов", "Ахметова", "Омаров", "Қасымова", "Сейітов", "Нұрғалиева", "Жақсыбеков")
CITIES = (
    ("Астана", "Астана қаласы", "010000"), ("Алматы", "Алматы қаласы", "050000"),
    ("Шымкент", "Шымкент қаласы", "160000"), ("Қарағанды", "Қарағанды облысы", "100000"),
    ("Ақтөбе", "Ақтөбе облысы", "030000"), ("Тараз", "Жамбыл облысы", "080000"),
    ("Павлодар", "Павлодар облысы", "140000"), ("Өскемен", "Шығыс Қазақстан облысы", "070000"),
    ("Атырау", "Атырау облысы", "060000"), ("Қызылорда", "Қызылорда облысы", "120000"),
    ("Қостанай", "Қостанай облысы", "110000"), ("Көкшетау", "Ақмола облысы", "020000"),
)
STREETS = ("Абай даңғылы", "Тәуелсіздік көшесі", "Достық көшесі", "Сәтпаев көшесі",
           "Әл-Фараби даңғылы", "Жеңіс даңғылы", "Қабанбай батыр көшесі")
FATHER_JOBS = ("Инженер", "Мұғалім", "Кәсіпкер", "Дәрігер", "Құрылысшы", "Мемлекеттік қызметкер")
MOTHER_JOBS = ("Мұғалім", "Дәрігер", "Бухгалтер", "Мейірбике", "Сатушы", "Үй шаруасы")
SIBLINGS = ("1 аға, 1 қарындас", "2 іні", "1 апа", "1 қарындас", "1 аға, 1 іні")


def _iin_check_digit(digits):
    """ҚР ЖСН-нің бақылау цифры: екі салмақ тізбегі, mod 11. None — нөмір жарамсыз."""
    total = sum(d * (i + 1) for i, d in enumerate(digits)) % 11
    if total == 10:
        weights = (3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2)
        total = sum(d * w for d, w in zip(digits, weights)) % 11
    return None if total == 10 else total


def make_iin(birth, male, rng):
    """Туған күнге сәйкес, бақылау цифры дұрыс 12 таңбалы үлгі ЖСН жасайды."""
    century_code = {18: 1, 19: 3, 20: 5}[birth.year // 100] + (0 if male else 1)
    prefix = f"{birth:%y%m%d}{century_code}"
    while True:
        base = prefix + "".join(str(rng.randint(0, 9)) for _ in range(4))
        check = _iin_check_digit([int(ch) for ch in base])
        if check is not None:
            return base + str(check)


def iin_is_valid(value):
    text = str(value or "")
    if not re.fullmatch(r"\d{12}", text):
        return False
    return _iin_check_digit([int(ch) for ch in text[:11]]) == int(text[11])


def surname_forms(last):
    """Тектің (ер, әйел) формасы: Сапаров ↔ Сапарова. Басқа тектер өзгермейді."""
    for male, female in (("ов", "ова"), ("ев", "ева"), ("ин", "ина"), ("ын", "ына")):
        if last.endswith(female):
            return last[:-1], last
        if last.endswith(male):
            return last, last + "а"
    return last, last


def _phone(rng):
    return f"+7 {rng.choice(('701', '702', '705', '707', '747', '775'))} 555 0{rng.randint(0, 9)} {rng.randint(10, 99)}"


def sample_profile(user_id, student, email, today=None):
    """Студент үшін толық үлгі профиль жасайды. is_sample=True — өз деректеріңізбен ауыстырыңыз."""
    today = today or date.today()
    rng = random.Random(user_id * 7919 + 13)
    parts = (student.get("name") or "").split()
    first = parts[0] if parts else "Студент"
    last = parts[1] if len(parts) > 1 else rng.choice(SURNAMES)

    male = rng.random() < .5
    birth_year = rng.choice((2005, 2006))
    birth = date(birth_year, rng.randint(1, 12), rng.randint(1, 28))
    city, region, postal = rng.choice(CITIES)
    father_first, mother_first = rng.choice(MALE_NAMES), rng.choice(FEMALE_NAMES)
    patronymic = father_first + ("ұлы" if male else "қызы")
    admission = birth_year + 18
    course = min(4, max(1, today.year - admission + (1 if today.month >= 9 else 0)))
    issued = date(rng.choice((2022, 2023, 2024)), rng.randint(1, 12), rng.randint(1, 28))
    street = f"{rng.choice(STREETS)}, {rng.randint(1, 120)}-үй, {rng.randint(1, 150)}-пәтер"
    in_dorm = rng.random() < .4
    curator_initials = "".join(rng.choice("АБДЕЖКЛМНСТ") + "." for _ in range(2))

    return {
        "is_sample": True,
        "last_name": last, "first_name": first, "patronymic": patronymic,
        "birth_date": birth.isoformat(), "gender": "Ер" if male else "Әйел",
        "iin": make_iin(birth, male, rng),
        "nationality": "Қазақ", "citizenship": "Қазақстан Республикасы",
        "birth_place": f"{city} қаласы", "marital": "Некеде жоқ",
        "languages": "Қазақша, Орысша, Ағылшынша",
        "country": "Қазақстан", "region": region, "city": city, "street": street,
        "postal": postal, "reg_address": f"{city} қаласы, {street}",
        "dorm": f"№{rng.randint(1, 4)} жатақхана, {rng.randint(101, 420)}-бөлме" if in_dorm
        else "Жоқ (отбасымен тұрады)",
        "id_number": "0" + "".join(str(rng.randint(0, 9)) for _ in range(8)),
        "id_issued": issued.isoformat(),
        "id_expires": issued.replace(year=issued.year + 10).isoformat(),
        "id_authority": "ҚР ІІМ",
        "passport_number": "N" + "".join(str(rng.randint(0, 9)) for _ in range(8)),
        "student_card": f"ST-{admission}-{rng.randint(1000, 9999)}",
        "university": "Ақпараттық технологиялар университеті",
        "faculty": "Ақпараттық технологиялар факультеті",
        "major": student.get("major", ""), "group": student.get("group", ""),
        "course": f"{course}-курс", "study_form": "Күндізгі",
        "funding": rng.choice(FUNDING), "study_language": "Қазақша",
        "admission_year": str(admission), "graduation_year": str(admission + 4),
        "scholarship": rng.choice(YES_NO),
        "curator": f"{rng.choice(SURNAMES)} {curator_initials}",
        "phone": _phone(rng), "telegram": f"@student_{user_id}",
        "emergency_name": f"{mother_first} {surname_forms(last)[1]} (анасы)",
        "emergency_phone": _phone(rng),
        "father_name": f"{father_first} {surname_forms(last)[0]}",
        "father_job": rng.choice(FATHER_JOBS), "father_phone": _phone(rng),
        "mother_name": f"{mother_first} {surname_forms(last)[1]}",
        "mother_job": rng.choice(MOTHER_JOBS),
        "mother_phone": _phone(rng),
        "siblings": rng.choice(SIBLINGS), "family_size": f"{rng.randint(3, 6)} адам",
        "blood": rng.choice(BLOOD_GROUPS), "health_group": "Негізгі",
        "allergies": "Жоқ", "insurance": "МӘМС — белсенді",
        "medical_note": "Ерекше шектеу жоқ",
    }


def field_keys(editable_only=False):
    for section in PROFILE_SECTIONS:
        for key, _label, kind, _choices in section["fields"]:
            if editable_only and kind in COMPUTED_KINDS:
                continue
            yield key


def compute_age(birth_iso, today=None):
    """Туған күннен толық жасты есептейді; күн дұрыс болмаса None."""
    born = parse_deadline(birth_iso) if birth_iso else None
    if born is None:
        return None
    today = today or date.today()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def mask_value(text, visible=4):
    text = str(text or "")
    if not text:
        return "—"
    return "•••• " + text[-visible:] if len(text) > visible else "••••"


def display_value(kind, value):
    """Көру режиміндегі мәтін (күн форматталады, бос мән «—»)."""
    if kind == "date":
        return format_short_date(value) if value else "—"
    return str(value) if str(value or "").strip() else "—"


def validate_profile(raw):
    """Форма мәндерін тексеріп, (таза_профиль, қателер) қайтарады.

    raw — {кілт: мәтін}. Күндер ISO-ға, ЖСН/телефон тазаланған түрге келтіріледі.
    """
    clean, errors = {}, {}
    for section in PROFILE_SECTIONS:
        for key, label, kind, choices in section["fields"]:
            if kind in COMPUTED_KINDS or key not in raw:
                continue
            value = str(raw[key]).strip()
            if key in REQUIRED and not value:
                errors[key] = f"«{label}» өрісін толтырыңыз."
            elif kind == "date" and value:
                parsed = parse_deadline(value)
                if parsed is None or parsed > date.today() and key == "birth_date":
                    errors[key] = f"«{label}»: күн форматы қате (мысалы: 12.04.2005)."
                else:
                    value = parsed.isoformat()
            elif kind == "iin" and value:
                value = re.sub(r"\s+", "", value)
                if not re.fullmatch(r"\d{12}", value):
                    errors[key] = "ЖСН 12 саннан тұруы керек."
            elif kind == "phone" and value:
                digits = re.sub(r"\D", "", value)
                if not 10 <= len(digits) <= 12:
                    errors[key] = f"«{label}»: телефон нөмірі қате."
            elif kind == "choice" and value and choices and value not in choices:
                errors[key] = f"«{label}»: тізімнен таңдаңыз."
            clean[key] = value
    return clean, errors

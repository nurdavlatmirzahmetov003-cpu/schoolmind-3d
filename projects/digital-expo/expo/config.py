"""Көрменің жалпы баптаулары: жолдар, атаулар, бағыттар мен түстер."""
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
MEDIA_DIR = BASE_DIR / "media"
DB_PATH = BASE_DIR / "expo.db"

EXPO_TITLE = "DIGITAL EXPO 2026"
EXPO_SUBTITLE = "Студенттік жобалардың цифрлық көрмесі"
EXPO_OWNER = "Нұрдәулет Мирзахметов"
PORTFOLIO_URL = "https://sites.google.com/view/nurikkmyrza/games?authuser=0"
DEFAULT_ADMIN_PIN = "2026"

# key -> (атауы, белгі, негізгі түс, екінші түс)
DIRECTIONS = {
    "robotics": ("Робототехника", "⚙", "#FF8A3D", "#FFC24B"),
    "programming": ("Бағдарламалау", "</>", "#4F8CFF", "#38D6FF"),
    "mobile": ("Мобильді қосымшалар", "✆", "#22D3A0", "#7CF29C"),
    "modeling": ("3D модельдеу", "◆", "#B66DFF", "#FF7AD9"),
    "ai": ("Жасанды интеллект", "✦", "#FF4F8B", "#FF9A62"),
}


def direction_name(key: str) -> str:
    return DIRECTIONS.get(key, (key, "", "", ""))[0]


def direction_colors(key: str):
    d = DIRECTIONS.get(key)
    return (d[2], d[3]) if d else ("#7A86A8", "#A9B4D0")


def direction_key_by_name(name: str) -> str | None:
    for k, v in DIRECTIONS.items():
        if v[0] == name:
            return k
    return None


def resolve_media(path: str) -> Path:
    """media/... түріндегі салыстырмалы жолды толық жолға айналдырады."""
    p = Path(path)
    return p if p.is_absolute() else BASE_DIR / p

"""Деректер қорын seed_data.py ішіндегі жобалармен толтыру және жаңарту."""
from __future__ import annotations

import glob
from datetime import datetime, timedelta
from pathlib import Path

from .config import BASE_DIR, MEDIA_DIR
from .covers import draw_cover, draw_logo, save_logo, save_scaled
from .database import Database, Project
from .seed_data import BY, PROJECTS, SEED_VERSION


def _rel(p: Path) -> str:
    return str(p.relative_to(BASE_DIR)).replace("\\", "/")


def _src(s: str) -> Path:
    p = Path(s)
    return p if p.is_absolute() else BASE_DIR / p


def _expand(sources: list[str]) -> list[Path]:
    out = []
    for s in sources:
        if s.startswith("glob:"):
            out += [Path(x) for x in sorted(glob.glob(s[5:], recursive=True))[:2]]
        else:
            out.append(_src(s))
    return out


def build_media(item: dict, force: bool = False) -> list[str]:
    """media/<slug>/ ішіндегі суреттерді дайындап, салыстырмалы жолдарын қайтарады."""
    folder = MEDIA_DIR / item["slug"]
    existing = sorted(folder.glob("[0-9]*.jpg"))
    if existing and not force:
        return [_rel(p) for p in existing]
    for old in existing:
        old.unlink(missing_ok=True)
    saved = []
    for src in _expand(item.get("sources", [])):
        dst = folder / f"{len(saved) + 1:02d}.jpg"
        if src.exists() and save_scaled(src, dst):
            saved.append(dst)
    if not saved:
        saved.append(draw_cover(item["title"], item["direction"], folder / "01.jpg"))
    return [_rel(p) for p in saved]


def build_logo(item: dict) -> str:
    dst = MEDIA_DIR / item["slug"] / "logo.png"
    src = item.get("logo")
    if not (src and _src(src).exists() and save_logo(_src(src), dst)):
        draw_logo(item["title"], item["direction"], dst)
    return _rel(dst)


def _project(item: dict, created: str, force: bool) -> Project:
    return Project(
        slug=item["slug"], title=item["title"], direction=item["direction"],
        authors=item.get("authors", BY), goal=item["goal"], description=item["description"],
        technologies=item["technologies"], result=item["result"],
        images=build_media(item, force), video=item.get("video", ""),
        url=item.get("url", ""), local_path=item.get("local_path", ""),
        launch_path=item.get("launch_path", ""), apk_path=item.get("apk_path", ""),
        run_cmd=item.get("run", ""), run_url=item.get("run_url", ""), logo=build_logo(item),
        created_at=created,
    )


def seed_if_empty(db: Database) -> int:
    """Бос қорды толтырады; SEED_VERSION жаңа болса, бар жобаларды жаңартады."""
    current = int(db.get_setting("seed_version", "0") or 0)
    if db.count() and current >= SEED_VERSION:
        return 0
    force = current < SEED_VERSION
    start = datetime(2026, 9, 1, 10, 0)
    changed = 0
    for n, item in enumerate(PROJECTS):
        created = (start + timedelta(days=3 * n)).isoformat(timespec="seconds")
        p = _project(item, created, force)
        pid = db.id_by_slug(item["slug"])
        if pid:
            p.id = pid
            db.update(p)          # бағалар мен таңдаулылар сақталады
        else:
            db.add(p)
        changed += 1
    db.set_setting("seed_version", str(SEED_VERSION))
    return changed

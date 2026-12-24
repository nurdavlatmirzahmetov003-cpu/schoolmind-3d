"""Суреті жоқ жобаларға бағыт түсімен мұқаба салу және суреттерді кішірейтіп сақтау."""
from __future__ import annotations

import math
import random
from pathlib import Path

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import (QColor, QFont, QImage, QLinearGradient, QPainter, QPainterPath,
                           QPen, QRadialGradient)

from .config import DIRECTIONS, direction_colors


def draw_cover(title: str, direction: str, out: Path, w: int = 1280, h: int = 720) -> Path:
    c1, c2 = (QColor(c) for c in direction_colors(direction))
    glyph = DIRECTIONS.get(direction, ("", "★"))[1]
    rnd = random.Random(title)

    img = QImage(w, h, QImage.Format_RGB32)
    p = QPainter(img)
    p.setRenderHint(QPainter.Antialiasing)

    bg = QLinearGradient(0, 0, w, h)
    bg.setColorAt(0, QColor("#0A0F24"))
    bg.setColorAt(1, QColor("#161036"))
    p.fillRect(img.rect(), bg)

    for cx, cy, r, col in ((w * .82, h * .2, 520, c1), (w * .1, h * .95, 460, c2)):
        g = QRadialGradient(cx, cy, r)
        cc = QColor(col); cc.setAlpha(150)
        g.setColorAt(0, cc)
        cc.setAlpha(0)
        g.setColorAt(1, cc)
        p.fillRect(img.rect(), g)

    # перспективалық тор
    p.setPen(QPen(QColor(255, 255, 255, 22), 1))
    horizon = h * .62
    for i in range(-14, 15):
        p.drawLine(QPointF(w / 2 + i * 40, horizon), QPointF(w / 2 + i * 190, h))
    y, step = horizon, 6.0
    while y < h:
        p.drawLine(QPointF(0, y), QPointF(w, y))
        y += step
        step *= 1.35

    # толқынды сызықтар
    for k in range(3):
        col = QColor(c1 if k % 2 == 0 else c2); col.setAlpha(110 - k * 25)
        p.setPen(QPen(col, 3 - k * .7))
        wave = QPainterPath()
        ph = rnd.random() * 6
        for x in range(0, w + 10, 10):
            yy = h * .45 + math.sin(x / 140 + ph + k) * (40 + k * 18)
            if x == 0:
                wave.moveTo(x, yy)
            else:
                wave.lineTo(x, yy)
        p.drawPath(wave)

    # жұлдыз нүктелері
    p.setPen(Qt.NoPen)
    for _ in range(90):
        p.setBrush(QColor(255, 255, 255, rnd.randint(40, 160)))
        r = rnd.random() * 2.2
        p.drawEllipse(QPointF(rnd.random() * w, rnd.random() * h * .6), r, r)

    # үлкен белгі
    p.setPen(QColor(255, 255, 255, 40))
    p.setFont(QFont("Segoe UI Symbol", 200, QFont.Black))
    p.drawText(QRectF(w * .45, 0, w * .55, h * .9), Qt.AlignCenter, glyph)

    # атауы
    p.setPen(QColor("#FFFFFF"))
    p.setFont(QFont("Segoe UI", 50, QFont.Bold))
    p.drawText(QRectF(70, h * .5, w - 140, h * .4), Qt.AlignLeft | Qt.AlignTop | Qt.TextWordWrap, title)
    p.setPen(c2)
    f = QFont("Segoe UI", 20, QFont.DemiBold)
    f.setLetterSpacing(QFont.AbsoluteSpacing, 6)
    p.setFont(f)
    p.drawText(QRectF(72, 60, w, 40), Qt.AlignLeft,
               "DIGITAL EXPO · " + DIRECTIONS.get(direction, ("",))[0].upper())
    p.end()

    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out), "JPG", 90)
    return out


def save_logo(src: Path, dst: Path, size: int = 256) -> bool:
    """PNG/JPG/SVG логотипті мөлдір фонды шаршы PNG етіп сақтайды."""
    img = QImage(size, size, QImage.Format_ARGB32)
    img.fill(Qt.transparent)
    p = QPainter(img)
    p.setRenderHint(QPainter.Antialiasing)
    p.setRenderHint(QPainter.SmoothPixmapTransform)
    ok = False
    if src.suffix.lower() == ".svg":
        from PySide6.QtSvg import QSvgRenderer
        r = QSvgRenderer(str(src))
        if r.isValid():
            r.render(p, QRectF(0, 0, size, size))
            ok = True
    else:
        s = QImage(str(src))
        if not s.isNull():
            s = s.scaled(size, size, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            p.drawImage((size - s.width()) // 2, (size - s.height()) // 2, s)
            ok = True
    p.end()
    if ok:
        Path(dst).parent.mkdir(parents=True, exist_ok=True)
        img.save(str(dst), "PNG")
    return ok


def draw_logo(title: str, direction: str, out: Path, size: int = 256) -> Path:
    """Логотипі жоқ жобаға бағыт түсімен бас әріптерден белгі салады."""
    c1, c2 = (QColor(c) for c in direction_colors(direction))
    words = [w for w in title.replace("—", " ").replace("·", " ").split() if w[:1].isalnum()]
    initials = "".join(w[0] for w in words[:2]).upper() or "★"
    img = QImage(size, size, QImage.Format_ARGB32)
    img.fill(Qt.transparent)
    p = QPainter(img)
    p.setRenderHint(QPainter.Antialiasing)
    g = QLinearGradient(0, 0, size, size)
    g.setColorAt(0, c1)
    g.setColorAt(1, c2)
    path = QPainterPath()
    path.addRoundedRect(QRectF(8, 8, size - 16, size - 16), 56, 56)
    p.fillPath(path, g)
    shine = QLinearGradient(0, 0, 0, size)
    shine.setColorAt(0, QColor(255, 255, 255, 70))
    shine.setColorAt(.5, QColor(255, 255, 255, 0))
    p.fillPath(path, shine)
    p.setPen(QColor(255, 255, 255))
    f = QFont("Segoe UI", 10, QFont.Black)
    f.setPixelSize(int(size * (0.40 if len(initials) > 1 else 0.48)))
    p.setFont(f)
    p.drawText(QRectF(0, 0, size, size), Qt.AlignCenter, initials)
    p.end()
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(str(out), "PNG")
    return out


def save_scaled(src: Path, dst: Path, max_w: int = 1400) -> bool:
    img = QImage(str(src))
    if img.isNull():
        return False
    if img.width() > max_w:
        img = img.scaledToWidth(max_w, Qt.SmoothTransformation)
    dst = Path(dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if img.hasAlphaChannel():
        flat = QImage(img.size(), QImage.Format_RGB32)
        flat.fill(QColor("#0B1020"))
        pp = QPainter(flat)
        pp.drawImage(0, 0, img)
        pp.end()
        img = flat
    return img.save(str(dst), "JPG", 88)

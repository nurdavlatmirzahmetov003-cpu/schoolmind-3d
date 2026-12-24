"""Қайта қолданылатын виджеттер: карточка, ағынды орналасу, анимациялар, жұлдыздар."""
from __future__ import annotations

import math
import random

from PySide6.QtCore import (QEasingCurve, QParallelAnimationGroup, QPoint, QPointF, QPropertyAnimation,
                            QRect, QRectF, QSize, Qt, QTimer, QVariantAnimation, Property, Signal)
from PySide6.QtGui import (QColor, QCursor, QFont, QLinearGradient, QPainter, QPainterPath, QPen,
                           QPixmap, QRadialGradient)
from PySide6.QtWidgets import (QFrame, QGraphicsDropShadowEffect, QGraphicsOpacityEffect, QHBoxLayout,
                               QLabel, QLayout, QPushButton, QSizePolicy, QStackedWidget, QVBoxLayout,
                               QWidget)

from .config import DIRECTIONS, direction_colors, direction_name, resolve_media
from .database import Project

# ───────────────────────── суреттер ─────────────────────────
_PIX_CACHE: dict[tuple, QPixmap] = {}


def cover_pixmap(path: str, w: int, h: int, radius: int = 0, top_only: bool = False,
                 dpr: float = 1.0, fit: bool = False) -> QPixmap:
    """Суретті ортасынан қиып (fit=True болса толық сыйдырып), бұрыштарын дөңгелектейді."""
    key = (path, w, h, radius, top_only, dpr, fit)
    if key in _PIX_CACHE:
        return _PIX_CACHE[key]
    W, H = int(w * dpr), int(h * dpr)
    src = QPixmap(str(resolve_media(path))) if path else QPixmap()
    out = QPixmap(W, H)
    out.fill(Qt.transparent)
    p = QPainter(out)
    p.setRenderHint(QPainter.Antialiasing)
    p.setRenderHint(QPainter.SmoothPixmapTransform)
    clip = QPainterPath()
    r = radius * dpr
    if top_only:
        clip.moveTo(0, H)
        clip.lineTo(0, r)
        clip.quadTo(0, 0, r, 0)
        clip.lineTo(W - r, 0)
        clip.quadTo(W, 0, W, r)
        clip.lineTo(W, H)
        clip.closeSubpath()
    else:
        clip.addRoundedRect(QRectF(0, 0, W, H), r, r)
    p.setClipPath(clip)
    if src.isNull():
        g = QLinearGradient(0, 0, W, H)
        g.setColorAt(0, QColor("#1A2246"))
        g.setColorAt(1, QColor("#2B1E57"))
        p.fillRect(0, 0, W, H, g)
    else:
        scaled = src.scaled(W, H, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
        x = (scaled.width() - W) // 2
        y = (scaled.height() - H) // 2
        if fit:
            # фон ретінде күңгірт толық сурет, үстінде — қиылмаған толық сурет
            p.fillRect(0, 0, W, H, QColor("#070A18"))
            p.setOpacity(0.28)
            p.drawPixmap(0, 0, scaled, x, y, W, H)
            p.setOpacity(1.0)
            whole = src.scaled(W, H, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            p.drawPixmap((W - whole.width()) // 2, (H - whole.height()) // 2, whole)
        else:
            p.drawPixmap(0, 0, scaled, x, y, W, H)
    p.end()
    out.setDevicePixelRatio(dpr)
    _PIX_CACHE[key] = out
    return out


def clear_pixmap_cache():
    _PIX_CACHE.clear()


# ───────────────────────── анимация көмекшілері ─────────────────────────
def fade_in(widget: QWidget, delay: int = 0, duration: int = 420, rise: int = 0):
    eff = QGraphicsOpacityEffect(widget)
    eff.setOpacity(0.0)
    widget.setGraphicsEffect(eff)
    anim = QPropertyAnimation(eff, b"opacity", widget)
    anim.setDuration(duration)
    anim.setStartValue(0.0)
    anim.setEndValue(1.0)
    anim.setEasingCurve(QEasingCurve.OutCubic)

    def done():
        if widget.graphicsEffect() is eff:
            widget.setGraphicsEffect(None)
    anim.finished.connect(done)
    QTimer.singleShot(delay, anim.start)
    widget._fade_anim = anim  # GC-ден сақтау


class AnimatedStack(QStackedWidget):
    """Беттер ауысқанда жаңа бет оңнан сырғып, біртіндеп пайда болады."""

    def slide_to(self, index: int):
        if index == self.currentIndex():
            return
        new = self.widget(index)
        direction = 1 if index > self.currentIndex() else -1
        self.setCurrentIndex(index)
        end = QPoint(0, 0)
        start = QPoint(60 * direction, 0)
        new.move(start)
        eff = QGraphicsOpacityEffect(new)
        new.setGraphicsEffect(eff)
        group = QParallelAnimationGroup(self)
        a1 = QPropertyAnimation(new, b"pos")
        a1.setDuration(380)
        a1.setStartValue(start)
        a1.setEndValue(end)
        a1.setEasingCurve(QEasingCurve.OutCubic)
        a2 = QPropertyAnimation(eff, b"opacity")
        a2.setDuration(380)
        a2.setStartValue(0.0)
        a2.setEndValue(1.0)
        group.addAnimation(a1)
        group.addAnimation(a2)
        group.finished.connect(lambda: new.setGraphicsEffect(None))
        group.start(QParallelAnimationGroup.DeleteWhenStopped)


# ───────────────────────── ағынды орналасу ─────────────────────────
class FlowLayout(QLayout):
    """Карточкаларды терезе еніне қарай жолдарға автоматты түрде орналастырады."""

    def __init__(self, parent=None, spacing: int = 22):
        super().__init__(parent)
        self._items = []
        self._space = spacing
        self.setContentsMargins(0, 0, 0, 0)

    def addItem(self, item):
        self._items.append(item)

    def count(self):
        return len(self._items)

    def itemAt(self, i):
        return self._items[i] if 0 <= i < len(self._items) else None

    def takeAt(self, i):
        return self._items.pop(i) if 0 <= i < len(self._items) else None

    def expandingDirections(self):
        return Qt.Orientation(0)

    def hasHeightForWidth(self):
        return True

    def heightForWidth(self, width):
        return self._do_layout(QRect(0, 0, width, 0), True)

    def setGeometry(self, rect):
        super().setGeometry(rect)
        self._do_layout(rect, False)

    def sizeHint(self):
        return self.minimumSize()

    def minimumSize(self):
        s = QSize()
        for it in self._items:
            s = s.expandedTo(it.minimumSize())
        return s

    def _do_layout(self, rect, test):
        if not self._items:
            return 0
        iw = self._items[0].sizeHint().width()
        sp = self._space
        cols = max(1, (rect.width() + sp) // (iw + sp))
        used = cols * iw + (cols - 1) * sp
        x0 = rect.x() + max(0, (rect.width() - used) // 2) if cols > 1 else rect.x()
        x, y, line_h, col = x0, rect.y(), 0, 0
        for it in self._items:
            hint = it.sizeHint()
            if col == cols:
                x, y, col = x0, y + line_h + sp, 0
                line_h = 0
            if not test:
                it.setGeometry(QRect(QPoint(x, y), hint))
            x += hint.width() + sp
            line_h = max(line_h, hint.height())
            col += 1
        return y + line_h - rect.y()


# ───────────────────────── шағын элементтер ─────────────────────────
class Chip(QLabel):
    def __init__(self, text: str, color: str = "#7C6CFF", parent=None, filled: bool = False):
        super().__init__(text, parent)
        c = QColor(color)
        bg = f"rgba({c.red()},{c.green()},{c.blue()},{0.9 if filled else 0.16})"
        fg = "#0A0E1F" if filled else color
        self.setStyleSheet(f"background:{bg}; color:{fg}; border:1px solid rgba({c.red()},{c.green()},"
                           f"{c.blue()},0.45); border-radius:10px; padding:3px 10px; font-size:11px;"
                           f" font-weight:700;")
        self.setSizePolicy(QSizePolicy.Maximum, QSizePolicy.Fixed)


def direction_chip(key: str, filled: bool = False) -> Chip:
    icon = DIRECTIONS.get(key, ("", ""))[1]
    return Chip(f"{icon}  {direction_name(key)}", direction_colors(key)[0], filled=filled)


def rating_text(p: Project) -> str:
    if not p.rating_count:
        return "☆ Әлі бағаланбаған"
    return f"★ {p.avg_rating:.1f}  ·  {p.rating_count} баға"


# ───────────────────────── жоба карточкасы ─────────────────────────
class ProjectCard(QWidget):
    open_requested = Signal(int)
    favorite_toggled = Signal(int, bool)

    W, H, IMG_H = 300, 396, 172

    def __init__(self, project: Project, parent=None):
        super().__init__(parent)
        self.project = project
        self._lift = 0.0
        self.setFixedSize(self.W, self.H)
        self.setCursor(QCursor(Qt.PointingHandCursor))

        self.outer = QVBoxLayout(self)
        self.outer.setContentsMargins(0, 8, 0, 0)
        self.card = QFrame(objectName="Card")
        self.outer.addWidget(self.card)

        c1, _ = direction_colors(project.direction)
        self.shadow = QGraphicsDropShadowEffect(self.card)
        self.shadow.setOffset(0, 6)
        self.shadow.setBlurRadius(18)
        self._glow = QColor(c1)
        self._glow.setAlpha(0)
        self.shadow.setColor(QColor(0, 0, 0, 120))
        self.card.setGraphicsEffect(self.shadow)

        lay = QVBoxLayout(self.card)
        lay.setContentsMargins(0, 0, 0, 14)
        lay.setSpacing(8)

        self.image = QLabel()
        self.image.setFixedSize(self.W - 2, self.IMG_H)
        self.image.setPixmap(cover_pixmap(project.cover, self.W - 2, self.IMG_H, 17, True,
                                          self.devicePixelRatioF()))
        lay.addWidget(self.image)

        self.heart = QPushButton("♥" if project.favorite else "♡", self.image, objectName="Heart")
        self.heart.setCheckable(True)
        self.heart.setChecked(project.favorite)
        self.heart.setFixedSize(34, 34)
        self.heart.move(self.W - 2 - 46, 12)
        self.heart.setToolTip("Таңдаулыларға қосу")
        self.heart.setCursor(QCursor(Qt.PointingHandCursor))
        self.heart.toggled.connect(self._on_heart)

        tags = [t for t, ok in (("WEB", project.url), ("APK", project.apk_path),
                                ("▶ RUN", project.run_cmd or project.launch_path)) if ok]
        if project.logo:
            logo = QLabel(self.image)
            logo.setFixedSize(48, 48)
            logo.setStyleSheet("background: rgba(10,14,31,0.72); border:1px solid rgba(255,255,255,0.25);"
                               "border-radius:14px; padding:4px;")
            logo.setPixmap(cover_pixmap(project.logo, 38, 38, 10, False, self.devicePixelRatioF(), fit=True))
            logo.setAlignment(Qt.AlignCenter)
            logo.move(12, self.IMG_H - 60)
        if tags:
            badge = QLabel("  ·  ".join(tags), self.image)
            badge.setStyleSheet("background:rgba(10,14,31,0.7); color:#7CF2D0; border-radius:8px;"
                                "padding:3px 8px; font-size:10px; font-weight:800; letter-spacing:1px;")
            badge.adjustSize()
            badge.move(12, 14)

        body = QVBoxLayout()
        body.setContentsMargins(16, 2, 16, 0)
        body.setSpacing(7)
        row = QHBoxLayout()
        row.addWidget(direction_chip(project.direction))
        row.addStretch()
        body.addLayout(row)

        title = QLabel(project.title, objectName="CardTitle")
        title.setWordWrap(True)
        title.setMaximumHeight(44)
        body.addWidget(title)
        author = QLabel("👤 " + project.authors, objectName="CardMeta")
        author.setWordWrap(True)
        body.addWidget(author)
        self.rating = QLabel(rating_text(project), objectName="Rating")
        body.addWidget(self.rating)
        techs = " · ".join(project.tech_list[:3])
        tech = QLabel(techs, objectName="CardMeta")
        tech.setStyleSheet("color:#6F7BA6; font-size:11px;")
        body.addWidget(tech)
        body.addStretch()
        btn = QPushButton("Толық көру  →", objectName="Primary")
        btn.setCursor(QCursor(Qt.PointingHandCursor))
        btn.clicked.connect(lambda: self.open_requested.emit(self.project.id))
        body.addWidget(btn)
        lay.addLayout(body, 1)

        self.anim = QPropertyAnimation(self, b"lift", self)
        self.anim.setDuration(220)
        self.anim.setEasingCurve(QEasingCurve.OutCubic)

    # hover кезінде карточка көтеріліп, түсті жарқыл береді
    def get_lift(self):
        return self._lift

    def set_lift(self, v):
        self._lift = v
        m = int(8 * (1 - v))
        self.outer.setContentsMargins(0, m, 0, 8 - m)
        glow = QColor(self._glow)
        glow.setAlpha(int(40 + 130 * v))
        base = QColor(0, 0, 0, 120)
        self.shadow.setColor(glow if v > 0.05 else base)
        self.shadow.setBlurRadius(18 + 26 * v)
        self.shadow.setOffset(0, 6 + 6 * v)

    lift = Property(float, get_lift, set_lift)

    def _animate(self, to):
        self.anim.stop()
        self.anim.setStartValue(self._lift)
        self.anim.setEndValue(to)
        self.anim.start()

    def enterEvent(self, e):
        self.card.setProperty("hover", True)
        self.card.style().polish(self.card)
        self._animate(1.0)
        super().enterEvent(e)

    def leaveEvent(self, e):
        self.card.setProperty("hover", False)
        self.card.style().polish(self.card)
        self._animate(0.0)
        super().leaveEvent(e)

    def mouseReleaseEvent(self, e):
        if e.button() == Qt.LeftButton and self.rect().contains(e.position().toPoint()):
            self.open_requested.emit(self.project.id)
        super().mouseReleaseEvent(e)

    def _on_heart(self, checked):
        self.heart.setText("♥" if checked else "♡")
        self.favorite_toggled.emit(self.project.id, checked)


# ───────────────────────── басты беттің анимациялық баннері ─────────────────────────
class HeroBanner(QFrame):
    """Қозғалатын түсті сәулелер мен ұшқындар салынатын баннер."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setMinimumHeight(300)
        self.t = 0.0
        rnd = random.Random(7)
        self.particles = [(rnd.random(), rnd.random(), rnd.uniform(.6, 2.4), rnd.uniform(.2, 1.0))
                          for _ in range(70)]
        self.timer = QTimer(self)
        self.timer.timeout.connect(self._tick)
        self.timer.start(33)

    def _tick(self):
        if self.isVisible():
            self.t += 0.016
            self.update()

    def paintEvent(self, e):
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        r = QRectF(self.rect()).adjusted(1, 1, -1, -1)
        clip = QPainterPath()
        clip.addRoundedRect(r, 26, 26)
        p.setClipPath(clip)
        g = QLinearGradient(0, 0, r.width(), r.height())
        g.setColorAt(0, QColor("#120F3A"))
        g.setColorAt(1, QColor("#0B1A3A"))
        p.fillRect(r, g)
        w, h = r.width(), r.height()
        blobs = (("#7C6CFF", .78 + .06 * math.sin(self.t), .25 + .1 * math.cos(self.t * .8), .55),
                 ("#38D6FF", .55 + .08 * math.cos(self.t * .7), .95, .45),
                 ("#FF4F8B", .98, .7 + .1 * math.sin(self.t * 1.1), .35))
        for col, fx, fy, fr in blobs:
            c = QColor(col)
            rg = QRadialGradient(w * fx, h * fy, w * fr)
            c.setAlpha(150)
            rg.setColorAt(0, c)
            c.setAlpha(0)
            rg.setColorAt(1, c)
            p.fillRect(r, rg)
        # тор
        p.setPen(QPen(QColor(255, 255, 255, 14), 1))
        off = (self.t * 30) % 40
        x = -off
        while x < w:
            p.drawLine(QPointF(x, 0), QPointF(x, h))
            x += 40
        y = -off
        while y < h:
            p.drawLine(QPointF(0, y), QPointF(w, y))
            y += 40
        # ұшқындар
        p.setPen(Qt.NoPen)
        for px, py, sz, sp in self.particles:
            yy = (py - self.t * sp * .08) % 1.0
            a = int(60 + 120 * (0.5 + 0.5 * math.sin(self.t * 3 * sp + px * 10)))
            p.setBrush(QColor(255, 255, 255, a))
            p.drawEllipse(QPointF(px * w, yy * h), sz, sz)
        p.setClipping(False)
        p.setPen(QPen(QColor(255, 255, 255, 30), 1))
        p.setBrush(Qt.NoBrush)
        p.drawRoundedRect(r, 26, 26)


class CounterLabel(QLabel):
    """Сан нөлден мәніне дейін жылдам өсіп көрсетіледі."""

    def __init__(self, suffix: str = "", decimals: int = 0, parent=None):
        super().__init__("0", parent)
        self.suffix, self.decimals = suffix, decimals
        self.anim = QVariantAnimation(self)
        self.anim.setDuration(1200)
        self.anim.setEasingCurve(QEasingCurve.OutCubic)
        self.anim.valueChanged.connect(self._show)

    def _show(self, v):
        self.setText(f"{float(v):.{self.decimals}f}{self.suffix}")

    def animate_to(self, value: float):
        self.anim.stop()
        self.anim.setStartValue(0.0)
        self.anim.setEndValue(float(value))
        self.anim.start()


class StatTile(QFrame):
    def __init__(self, icon: str, label: str, color: str, decimals: int = 0, parent=None):
        super().__init__(parent, objectName="Panel")
        self.setMinimumHeight(104)
        lay = QHBoxLayout(self)
        lay.setContentsMargins(18, 14, 18, 14)
        ic = QLabel(icon)
        ic.setFixedSize(48, 48)
        ic.setAlignment(Qt.AlignCenter)
        c = QColor(color)
        ic.setStyleSheet(f"background: rgba({c.red()},{c.green()},{c.blue()},0.16); color:{color};"
                         f" border-radius:14px; font-size:22px;")
        lay.addWidget(ic)
        col = QVBoxLayout()
        col.setSpacing(0)
        self.value = CounterLabel(decimals=decimals)
        self.value.setObjectName("StatValue")
        col.addWidget(self.value)
        col.addWidget(QLabel(label, objectName="StatLabel"))
        lay.addLayout(col, 1)


class DirectionTile(QFrame):
    """Бағыт батырмасы: градиент фон, үлкен белгі, жобалар саны, hover жарқылы."""
    clicked = Signal(str)

    def __init__(self, key: str, parent=None):
        super().__init__(parent)
        self.key = key
        self.count = 0
        self._hover = 0.0
        self.setMinimumSize(190, 150)
        self.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Fixed)
        self.setCursor(QCursor(Qt.PointingHandCursor))
        self.anim = QPropertyAnimation(self, b"hover", self)
        self.anim.setDuration(240)
        self.anim.setEasingCurve(QEasingCurve.OutCubic)

    def get_hover(self):
        return self._hover

    def set_hover(self, v):
        self._hover = v
        self.update()

    hover = Property(float, get_hover, set_hover)

    def set_count(self, n):
        self.count = n
        self.update()

    def enterEvent(self, e):
        self.anim.stop(); self.anim.setStartValue(self._hover); self.anim.setEndValue(1.0); self.anim.start()

    def leaveEvent(self, e):
        self.anim.stop(); self.anim.setStartValue(self._hover); self.anim.setEndValue(0.0); self.anim.start()

    def mouseReleaseEvent(self, e):
        if e.button() == Qt.LeftButton:
            self.clicked.emit(self.key)

    def paintEvent(self, e):
        name, icon, c1, c2 = DIRECTIONS[self.key]
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        lift = 6 * self._hover
        r = QRectF(self.rect()).adjusted(2, 8 - lift, -2, -2 - lift)
        path = QPainterPath()
        path.addRoundedRect(r, 20, 20)
        g = QLinearGradient(r.topLeft(), r.bottomRight())
        a, b = QColor(c1), QColor(c2)
        a.setAlpha(int(70 + 110 * self._hover))
        b.setAlpha(int(25 + 60 * self._hover))
        g.setColorAt(0, a)
        g.setColorAt(1, b)
        p.fillPath(path, QColor("#121833"))
        p.fillPath(path, g)
        pen = QColor(c1)
        pen.setAlpha(int(90 + 165 * self._hover))
        p.setPen(QPen(pen, 1.4))
        p.drawPath(path)
        p.setClipPath(path)
        p.setPen(QColor(255, 255, 255, int(40 + 40 * self._hover)))
        p.setFont(QFont("Segoe UI Symbol", 64, QFont.Black))
        p.drawText(QRectF(r.right() - 130, r.top() - 6, 140, r.height()), Qt.AlignCenter, icon)
        p.setClipping(False)
        p.setPen(QColor("white"))
        p.setFont(QFont("Segoe UI", 15, QFont.Bold))
        p.drawText(QRectF(r.left() + 18, r.top() + 18, r.width() - 36, 50),
                   Qt.AlignLeft | Qt.TextWordWrap, name)
        p.setPen(QColor(255, 255, 255, 200))
        p.setFont(QFont("Segoe UI", 11, QFont.DemiBold))
        p.drawText(QRectF(r.left() + 18, r.bottom() - 40, r.width(), 24), Qt.AlignLeft,
                   f"{self.count} жоба   →")


# ───────────────────────── бағалау жұлдыздары ─────────────────────────
class StarRating(QWidget):
    rated = Signal(int)

    def __init__(self, parent=None):
        super().__init__(parent)
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(0)
        self.stars = []
        self.selected = 0
        for i in range(1, 6):
            b = QPushButton("★", objectName="Star")
            b.setCursor(QCursor(Qt.PointingHandCursor))
            b.setToolTip(f"{i} балл")
            b.setFixedSize(40, 44)
            b.installEventFilter(self)
            b.clicked.connect(lambda _=False, v=i: self._click(v))
            lay.addWidget(b)
            self.stars.append(b)
        lay.addStretch()

    def _light(self, n):
        for i, b in enumerate(self.stars, start=1):
            b.setProperty("lit", i <= n)
            b.style().polish(b)

    def eventFilter(self, obj, ev):
        if obj in self.stars:
            if ev.type() == ev.Type.Enter:
                self._light(self.stars.index(obj) + 1)
            elif ev.type() == ev.Type.Leave:
                self._light(self.selected)
        return False

    def _click(self, v):
        self.selected = v
        self._light(v)
        self.rated.emit(v)

    def reset(self):
        self.selected = 0
        self._light(0)


class RatingBars(QWidget):
    """Әр балл бойынша дауыстар үлесін көрсететін шағын гистограмма."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.data = {i: 0 for i in range(1, 6)}
        self.setMinimumHeight(110)

    def set_data(self, d):
        self.data = d
        self.update()

    def paintEvent(self, e):
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        total = max(1, sum(self.data.values()))
        row_h = self.height() / 5
        for idx, score in enumerate(range(5, 0, -1)):
            y = idx * row_h
            p.setPen(QColor("#8E9AC0"))
            p.setFont(QFont("Segoe UI", 9, QFont.Bold))
            p.drawText(QRectF(0, y, 26, row_h), Qt.AlignVCenter | Qt.AlignLeft, f"{score}★")
            track = QRectF(30, y + row_h * .3, self.width() - 66, row_h * .4)
            p.setPen(Qt.NoPen)
            p.setBrush(QColor("#1F2850"))
            p.drawRoundedRect(track, 4, 4)
            frac = self.data.get(score, 0) / total
            if frac:
                fill = QRectF(track.x(), track.y(), track.width() * frac, track.height())
                g = QLinearGradient(fill.topLeft(), fill.topRight())
                g.setColorAt(0, QColor("#FFC94B"))
                g.setColorAt(1, QColor("#FF8A3D"))
                p.setBrush(g)
                p.drawRoundedRect(fill, 4, 4)
            p.setPen(QColor("#8E9AC0"))
            p.drawText(QRectF(self.width() - 32, y, 32, row_h), Qt.AlignVCenter | Qt.AlignRight,
                       str(self.data.get(score, 0)))

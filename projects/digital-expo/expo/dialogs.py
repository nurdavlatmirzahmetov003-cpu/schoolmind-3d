"""Толық ақпарат терезесі және жоба қосу/өзгерту формасы."""
from __future__ import annotations

import os
import re
import subprocess
import time
from pathlib import Path

from PySide6.QtCore import (QEasingCurve, QPropertyAnimation, QRectF, QSize, Qt, QTimer, QUrl,
                            QVariantAnimation, Signal)
from PySide6.QtGui import QColor, QCursor, QDesktopServices, QIcon, QPainter, QPainterPath, QPixmap
from PySide6.QtWidgets import (QComboBox, QDialog, QFileDialog, QFormLayout, QFrame, QGridLayout,
                               QHBoxLayout, QLabel, QLineEdit, QListWidget, QListWidgetItem,
                               QMessageBox, QPlainTextEdit, QProgressBar, QPushButton, QScrollArea,
                               QSizePolicy, QVBoxLayout, QWidget)

from .config import BASE_DIR, DIRECTIONS, MEDIA_DIR, direction_colors, resolve_media
from .covers import save_logo, save_scaled
from .database import Database, Project
from .widgets import (Chip, FlowLayout, RatingBars, StarRating, cover_pixmap, direction_chip,
                      rating_text)


def warn(parent, title, text):
    QMessageBox.warning(parent, title, text)


# ───────────────────────── жобаны ашу әрекеттері ─────────────────────────
def open_url(parent, url: str):
    if not url:
        return
    QDesktopServices.openUrl(QUrl(url))


def open_folder(parent, path: str):
    if path and Path(path).exists():
        os.startfile(path)
    else:
        warn(parent, "Папка табылмады", f"Көрсетілген папка жоқ немесе диск қосылмаған:\n{path}")


def reveal_file(parent, path: str):
    if path and Path(path).exists():
        subprocess.Popen(["explorer", "/select,", str(Path(path))])
    else:
        warn(parent, "Файл табылмады", f"Файл жоқ немесе диск қосылмаған:\n{path}")


def open_file(parent, path: str):
    p = resolve_media(path) if path else None
    if p and p.exists():
        os.startfile(str(p))
    else:
        warn(parent, "Файл табылмады", f"Файл жоқ немесе диск қосылмаған:\n{path}")


def url_alive(url: str, timeout: float = 0.8) -> bool:
    """Жергілікті сервер жауап бере ме — соны тексереді."""
    import urllib.error
    import urllib.request
    try:
        urllib.request.urlopen(url.split("#")[0], timeout=timeout)
        return True
    except urllib.error.HTTPError:
        return True            # сервер бар, тек басқа код қайтарды
    except Exception:
        return False


def start_console(project: Project):
    """Команданы жоба папкасында жаңа консоль терезесінде іске қосады."""
    title = f"title DigitalExpo - {project.slug} & "
    return subprocess.Popen(f"cmd.exe /k {title}{project.run_cmd}", cwd=project.local_path,
                            creationflags=subprocess.CREATE_NEW_CONSOLE)


class RunDialog(QDialog):
    """Серверді іске қосып, ол дайын болғанда сайтты браузерде автоматты ашады."""
    TIMEOUT = 300  # секунд: npm install ұзаққа созылуы мүмкін

    def __init__(self, project: Project, parent=None):
        super().__init__(parent)
        self.p = project
        self.setWindowTitle("Жобаны іске қосу")
        self.setMinimumWidth(620)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(28, 24, 28, 22)
        lay.setSpacing(12)
        t = QLabel(f"▶  {project.title}")
        t.setStyleSheet("font-size:20px; font-weight:800;")
        t.setWordWrap(True)
        lay.addWidget(t)
        lay.addWidget(QLabel("ПАПКА", objectName="SectionHead"))
        lay.addWidget(self._mono(project.local_path))
        lay.addWidget(QLabel("КОМАНДА", objectName="SectionHead"))
        lay.addWidget(self._mono(project.run_cmd))
        self.status = QLabel("Сервер тексерілуде…", objectName="Body")
        self.status.setWordWrap(True)
        lay.addWidget(self.status)
        self.bar = QProgressBar()
        self.bar.setRange(0, 0)
        self.bar.setTextVisible(False)
        self.bar.setFixedHeight(8)
        self.bar.setStyleSheet("QProgressBar { background:#1A2246; border:none; border-radius:4px; }"
                               "QProgressBar::chunk { border-radius:4px; background: qlineargradient("
                               "x1:0,y1:0,x2:1,y2:0, stop:0 #7C6CFF, stop:1 #38D6FF); }")
        lay.addWidget(self.bar)
        row = QHBoxLayout()
        row.addStretch()
        self.open_btn = QPushButton("🌐  Браузерде ашу", objectName="Cyan")
        self.open_btn.clicked.connect(self._open)
        close = QPushButton("Жабу", objectName="Ghost")
        close.clicked.connect(self.reject)
        row.addWidget(self.open_btn)
        row.addWidget(close)
        lay.addLayout(row)

        self.started = time.time()
        self.checking = False
        self.alive = None
        self.timer = QTimer(self)
        self.timer.timeout.connect(self._poll)
        QTimer.singleShot(50, self._first_check)

    @staticmethod
    def _mono(text):
        l = QLabel(text)
        l.setWordWrap(True)
        l.setTextInteractionFlags(Qt.TextSelectableByMouse)
        l.setStyleSheet("font-family:Consolas,'Cascadia Mono',monospace; font-size:12px; color:#7CF2D0;"
                        "background:#0B1020; border:1px solid #28325E; border-radius:10px; padding:8px 12px;")
        return l

    def _check_async(self):
        import threading
        self.checking = True

        def work():
            self.alive = url_alive(self.p.run_url)
            self.checking = False
        threading.Thread(target=work, daemon=True).start()

    def _first_check(self):
        if url_alive(self.p.run_url, 0.5):
            self.status.setText("✔ Сервер бұрыннан қосулы тұр — сайт ашылды.")
            self._open()
            QTimer.singleShot(900, self.accept)
            return
        try:
            start_console(self.p)
        except Exception as e:
            self.bar.setRange(0, 1)
            self.status.setText(f"⚠ Іске қосу мүмкін болмады: {e}")
            return
        self.status.setText("⏳ Сервер іске қосылып жатыр. Жаңа консоль терезесі ашылды — оны жаппаңыз, "
                            "сайт сол терезе ашық тұрғанда жұмыс істейді. Алғаш рет npm install "
                            "бірнеше минутқа созылуы мүмкін.")
        self.timer.start(900)

    def _poll(self):
        if self.alive:
            self.timer.stop()
            self.bar.setRange(0, 1)
            self.bar.setValue(1)
            self.status.setText(f"✔ Дайын! Сайт браузерде ашылды: {self.p.run_url}")
            self._open()
            QTimer.singleShot(1500, self.accept)
            return
        if time.time() - self.started > self.TIMEOUT:
            self.timer.stop()
            self.bar.setRange(0, 1)
            self.status.setText("⚠ Сервер әлі жауап бермеді. Консоль терезесіндегі хабарламаны тексеріңіз "
                                "немесе «Браузерде ашу» батырмасын кейінірек басыңыз.")
            return
        if not self.checking:
            self._check_async()

    def _open(self):
        QDesktopServices.openUrl(QUrl(self.p.run_url))


def run_project(parent, p: Project):
    """«▶ Іске қосу»: команда болса — консольде, болмаса — launch_path файлын ашады."""
    if p.run_cmd:
        if not p.local_path or not Path(p.local_path).exists():
            warn(parent, "Іске қосу мүмкін емес",
                 f"Жоба папкасы табылмады немесе диск қосылмаған:\n{p.local_path}")
            return
        if p.run_url:
            RunDialog(p, parent).exec()
            return
        ans = QMessageBox.question(parent, "Жобаны іске қосу",
                                   f"Мына команда жаңа терезеде орындалады:\n\n{p.run_cmd}\n\nЖалғастырамыз ба?")
        if ans == QMessageBox.Yes:
            start_console(p)
        return
    launch_project(parent, p.launch_path)


def launch_project(parent, path: str):
    p = Path(path)
    if not p.exists():
        warn(parent, "Іске қосу мүмкін емес", f"Іске қосу файлы табылмады:\n{path}")
        return
    ext = p.suffix.lower()
    if ext in (".html", ".htm"):
        QDesktopServices.openUrl(QUrl.fromLocalFile(str(p)))
        return
    ans = QMessageBox.question(parent, "Жобаны іске қосу",
                               f"«{p.name}» файлы жаңа терезеде іске қосылады.\nЖалғастырамыз ба?")
    if ans != QMessageBox.Yes:
        return
    if ext in (".bat", ".cmd"):
        subprocess.Popen(["cmd", "/c", "start", "", str(p)], cwd=str(p.parent))
    elif ext == ".py":
        subprocess.Popen(["cmd", "/c", "start", "", "python", str(p)], cwd=str(p.parent))
    else:
        os.startfile(str(p))


# ───────────────────────── суреттер слайд-шоуы ─────────────────────────
class ImageCarousel(QWidget):
    index_changed = Signal(int)

    def __init__(self, images: list[str], parent=None):
        super().__init__(parent)
        self.images = images or [""]
        self.idx = 0
        self.prev_pix = None
        self.fade = 1.0
        self.setMinimumSize(560, 330)
        self.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Expanding)
        self.anim = QVariantAnimation(self)
        self.anim.setDuration(450)
        self.anim.setStartValue(0.0)
        self.anim.setEndValue(1.0)
        self.anim.setEasingCurve(QEasingCurve.InOutQuad)
        self.anim.valueChanged.connect(self._on_fade)
        self.left = QPushButton("‹", self, objectName="NavArrow")
        self.right = QPushButton("›", self, objectName="NavArrow")
        for b in (self.left, self.right):
            b.setFixedSize(40, 40)
            b.setCursor(QCursor(Qt.PointingHandCursor))
            b.setVisible(len(self.images) > 1)
        self.left.clicked.connect(lambda: self.go(self.idx - 1))
        self.right.clicked.connect(lambda: self.go(self.idx + 1))
        self.auto = QTimer(self)
        self.auto.timeout.connect(lambda: self.go(self.idx + 1))
        if len(self.images) > 1:
            self.auto.start(4500)

    def _pix(self, i):
        return cover_pixmap(self.images[i], self.width(), self.height(), 18, False,
                            self.devicePixelRatioF(), fit=True)

    def go(self, i, user=True):
        if len(self.images) < 2:
            return
        self.prev_pix = self._pix(self.idx)
        self.idx = i % len(self.images)
        self.fade = 0.0
        self.anim.stop()
        self.anim.start()
        self.index_changed.emit(self.idx)
        if user and self.sender() is not self.auto:
            self.auto.start(6000)

    def _on_fade(self, v):
        self.fade = float(v)
        self.update()

    def resizeEvent(self, e):
        y = self.height() // 2 - 20
        self.left.move(14, y)
        self.right.move(self.width() - 54, y)

    def paintEvent(self, e):
        p = QPainter(self)
        p.setRenderHint(QPainter.SmoothPixmapTransform)
        if self.prev_pix is not None and self.fade < 1.0:
            p.drawPixmap(0, 0, self.prev_pix)
            p.setOpacity(self.fade)
        p.drawPixmap(0, 0, self._pix(self.idx))
        p.setOpacity(1.0)
        if len(self.images) > 1:
            p.setRenderHint(QPainter.Antialiasing)
            n = len(self.images)
            x0 = self.width() / 2 - n * 9
            for i in range(n):
                p.setPen(Qt.NoPen)
                p.setBrush(QColor(255, 255, 255, 230 if i == self.idx else 90))
                w = 22 if i == self.idx else 8
                p.drawRoundedRect(QRectF(x0 + i * 18 - (7 if i == self.idx else 0), self.height() - 22, w, 8), 4, 4)


# ───────────────────────── толық ақпарат терезесі ─────────────────────────
class DetailDialog(QDialog):
    changed = Signal()
    edit_requested = Signal(int)
    delete_requested = Signal(int)

    def __init__(self, db: Database, project_id: int, admin: bool, parent=None):
        super().__init__(parent)
        self.db = db
        self.p = db.get(project_id)
        self.setWindowTitle(self.p.title)
        self.resize(1180, 820)
        self.setMinimumSize(980, 640)
        c1, c2 = direction_colors(self.p.direction)

        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        root.addWidget(scroll)
        page = QWidget()
        scroll.setWidget(page)
        lay = QVBoxLayout(page)
        lay.setContentsMargins(34, 28, 34, 30)
        lay.setSpacing(22)

        # ---- жоғарғы бөлік: слайд-шоу + ақпарат ----
        top = QHBoxLayout()
        top.setSpacing(24)
        left = QVBoxLayout()
        self.carousel = ImageCarousel(self.p.images)
        left.addWidget(self.carousel, 1)
        if len(self.p.images) > 1:
            thumbs = QHBoxLayout()
            thumbs.setSpacing(8)
            self.thumb_btns = []
            for i, img in enumerate(self.p.images):
                b = QPushButton(objectName="Thumb")
                b.setCheckable(True)
                b.setChecked(i == 0)
                b.setFixedSize(92, 56)
                b.setIcon(QIcon(cover_pixmap(img, 86, 50, 6)))
                b.setIconSize(QSize(86, 50))
                b.setCursor(QCursor(Qt.PointingHandCursor))
                b.clicked.connect(lambda _=False, k=i: self.carousel.go(k))
                thumbs.addWidget(b)
                self.thumb_btns.append(b)
            thumbs.addStretch()
            left.addLayout(thumbs)
            self.carousel.index_changed.connect(self._sync_thumbs)
        top.addLayout(left, 3)

        info = QFrame(objectName="Panel")
        info.setMinimumWidth(360)
        il = QVBoxLayout(info)
        il.setContentsMargins(24, 22, 24, 22)
        il.setSpacing(10)
        chips = QHBoxLayout()
        chips.addWidget(direction_chip(self.p.direction, filled=True))
        chips.addStretch()
        il.addLayout(chips)
        trow = QHBoxLayout()
        trow.setSpacing(14)
        if self.p.logo:
            logo = QLabel()
            logo.setFixedSize(64, 64)
            logo.setPixmap(cover_pixmap(self.p.logo, 64, 64, 16, False, self.devicePixelRatioF(), fit=True))
            trow.addWidget(logo, 0, Qt.AlignTop)
        title = QLabel(self.p.title)
        title.setWordWrap(True)
        title.setStyleSheet("font-size:24px; font-weight:800;")
        trow.addWidget(title, 1)
        il.addLayout(trow)
        au = QLabel("👤  " + self.p.authors, objectName="CardMeta")
        au.setStyleSheet("font-size:13px; color:#B7C1E2;")
        au.setWordWrap(True)
        il.addWidget(au)
        il.addSpacing(6)

        score_row = QHBoxLayout()
        self.avg_lbl = QLabel()
        self.avg_lbl.setStyleSheet(f"font-size:46px; font-weight:800; color:#FFC94B;")
        score_row.addWidget(self.avg_lbl)
        sc = QVBoxLayout()
        sc.setSpacing(0)
        self.avg_stars = QLabel()
        self.avg_stars.setStyleSheet("font-size:20px; color:#FFC94B;")
        self.cnt_lbl = QLabel(objectName="CardMeta")
        sc.addStretch()
        sc.addWidget(self.avg_stars)
        sc.addWidget(self.cnt_lbl)
        sc.addStretch()
        score_row.addLayout(sc)
        score_row.addStretch()
        il.addLayout(score_row)
        self.bars = RatingBars()
        il.addWidget(self.bars)

        il.addWidget(QLabel("БАҒА БЕРІҢІЗ (1–5)", objectName="SectionHead"))
        self.stars = StarRating()
        self.stars.rated.connect(self._rate)
        il.addWidget(self.stars)
        self.thanks = QLabel("", objectName="CardMeta")
        il.addWidget(self.thanks)
        il.addStretch()
        self.fav_btn = QPushButton()
        self.fav_btn.setCursor(QCursor(Qt.PointingHandCursor))
        self.fav_btn.clicked.connect(self._toggle_fav)
        il.addWidget(self.fav_btn)
        top.addWidget(info, 2)
        lay.addLayout(top)

        # ---- әрекет батырмалары ----
        actions = QHBoxLayout()
        actions.setSpacing(10)

        def act(text, obj, fn, enabled, tip):
            b = QPushButton(text, objectName=obj)
            b.setMinimumHeight(46)
            b.setCursor(QCursor(Qt.PointingHandCursor))
            b.setEnabled(bool(enabled))
            b.setToolTip(tip if enabled else "Бұл жобада жоқ")
            b.clicked.connect(fn)
            actions.addWidget(b)
            return b

        p = self.p
        act("🌐  Сайтты ашу", "Cyan", lambda: open_url(self, p.url), p.url, p.url)
        run_tip = p.run_cmd + (f"\n→ {p.run_url}" if p.run_url else "") if p.run_cmd else p.launch_path
        act("▶  Іске қосу", "Primary", lambda: run_project(self, p), p.run_cmd or p.launch_path, run_tip)
        act("📱  APK файлы", "", lambda: reveal_file(self, p.apk_path), p.apk_path, p.apk_path)
        act("🎬  Видео", "", lambda: open_file(self, p.video), p.video, p.video)
        act("📂  Жоба папкасы", "", lambda: open_folder(self, p.local_path), p.local_path, p.local_path)
        actions.addStretch()
        lay.addLayout(actions)

        # ---- мазмұн бөлімдері ----
        grid = QGridLayout()
        grid.setHorizontalSpacing(18)
        grid.setVerticalSpacing(18)
        grid.addWidget(self._section("🎯", "МАҚСАТЫ", p.goal, c1), 0, 0)
        grid.addWidget(self._section("🏁", "НӘТИЖЕСІ", p.result, c2), 0, 1)
        grid.addWidget(self._section("📝", "СИПАТТАМАСЫ", p.description, "#7C6CFF"), 1, 0, 1, 2)
        grid.addWidget(self._tech_section(), 2, 0, 1, 2)
        lay.addLayout(grid)

        if p.run_cmd:
            f = QFrame(objectName="Panel")
            fl = QVBoxLayout(f)
            fl.setContentsMargins(22, 16, 22, 16)
            fl.addWidget(QLabel("⌨  ЖЕРГІЛІКТІ ІСКЕ ҚОСУ", objectName="SectionHead"))
            cmd = QLabel(f"cd /d \"{p.local_path}\"\n{p.run_cmd}" + (f"\n→ {p.run_url}" if p.run_url else ""))
            cmd.setTextInteractionFlags(Qt.TextSelectableByMouse)
            cmd.setWordWrap(True)
            cmd.setStyleSheet("font-family:Consolas,'Cascadia Mono',monospace; font-size:12px; color:#7CF2D0;")
            fl.addWidget(cmd)
            lay.addWidget(f)

        if p.url or p.local_path:
            links = QLabel()
            links.setTextInteractionFlags(Qt.TextBrowserInteraction)
            links.setOpenExternalLinks(True)
            parts = []
            if p.url:
                parts.append(f'🔗 <a style="color:#38D6FF" href="{p.url}">{p.url}</a>')
            if p.local_path:
                parts.append(f'💾 <span style="color:#8E9AC0">{p.local_path}</span>')
            links.setText("<br>".join(parts))
            links.setWordWrap(True)
            lay.addWidget(links)

        if admin:
            adm = QHBoxLayout()
            adm.addWidget(QLabel("🛠  Әкімші әрекеттері:", objectName="CardMeta"))
            e = QPushButton("✎  Өзгерту")
            e.clicked.connect(lambda: (self.accept(), self.edit_requested.emit(p.id)))
            d = QPushButton("🗑  Жою", objectName="Danger")
            d.clicked.connect(self._delete)
            adm.addWidget(e)
            adm.addWidget(d)
            adm.addStretch()
            lay.addLayout(adm)
        lay.addStretch()

        self._refresh_rating()
        self._refresh_fav()

    # -------- көмекші бөлімдер --------
    def _section(self, icon, head, text, color):
        f = QFrame(objectName="Panel")
        c = QColor(color)
        f.setStyleSheet(f"#Panel {{ border-left: 3px solid {color}; }}")
        l = QVBoxLayout(f)
        l.setContentsMargins(22, 18, 22, 18)
        h = QLabel(f"{icon}  {head}")
        h.setStyleSheet(f"color: rgb({c.red()},{c.green()},{c.blue()}); font-size:12px; font-weight:800;"
                        f" letter-spacing:2px;")
        l.addWidget(h)
        b = QLabel(text, objectName="Body")
        b.setWordWrap(True)
        b.setTextInteractionFlags(Qt.TextSelectableByMouse)
        l.addWidget(b)
        return f

    def _tech_section(self):
        f = QFrame(objectName="Panel")
        l = QVBoxLayout(f)
        l.setContentsMargins(22, 18, 22, 18)
        h = QLabel("🧰  ТЕХНОЛОГИЯЛАР", objectName="SectionHead")
        l.addWidget(h)
        holder = QWidget()
        flow = FlowLayout(holder, spacing=8)
        palette = ["#38D6FF", "#7C6CFF", "#22D3A0", "#FF8A3D", "#FF4F8B", "#B66DFF", "#FFC94B"]
        for i, t in enumerate(self.p.tech_list):
            chip = Chip(t, palette[i % len(palette)])
            chip.setStyleSheet(chip.styleSheet() + "font-size:12px; padding:6px 12px;")
            chip.adjustSize()
            flow.addWidget(chip)
        l.addWidget(holder)
        return f

    def _sync_thumbs(self, i):
        for k, b in enumerate(self.thumb_btns):
            b.setChecked(k == i)

    def _refresh_rating(self):
        p = self.db.get(self.p.id)
        if p.rating_count:
            self.avg_lbl.setText(f"{p.avg_rating:.1f}")
            full = int(round(p.avg_rating))
            self.avg_stars.setText("★" * full + "☆" * (5 - full))
            self.cnt_lbl.setText(f"{p.rating_count} баға · орташа балл")
        else:
            self.avg_lbl.setText("0.0")
            self.avg_stars.setText("☆☆☆☆☆")
            self.cnt_lbl.setText("Әлі ешкім бағаламаған")
        self.bars.set_data(self.db.rating_breakdown(self.p.id))

    def _rate(self, score):
        avg, cnt = self.db.rate(self.p.id, score)
        self.thanks.setText(f"Рақмет! Сіз {score} балл бердіңіз. Жаңа орташа: {avg:.2f}")
        self._refresh_rating()
        QTimer.singleShot(900, self.stars.reset)
        self.changed.emit()

    def _refresh_fav(self):
        fav = self.db.get(self.p.id).favorite
        self.fav_btn.setText("♥  Таңдаулыларда" if fav else "♡  Таңдаулыларға қосу")
        self.fav_btn.setObjectName("Primary" if fav else "")
        self.fav_btn.style().unpolish(self.fav_btn)
        self.fav_btn.style().polish(self.fav_btn)

    def _toggle_fav(self):
        fav = self.db.get(self.p.id).favorite
        self.db.set_favorite(self.p.id, not fav)
        self._refresh_fav()
        self.changed.emit()

    def _delete(self):
        ans = QMessageBox.question(self, "Жобаны жою",
                                   f"«{self.p.title}» жобасын көрмеден біржола жоямыз ба?\n"
                                   "Оның бағалары да өшіріледі.")
        if ans == QMessageBox.Yes:
            self.accept()
            self.delete_requested.emit(self.p.id)

    # -------- ашылу анимациясы --------
    def showEvent(self, e):
        super().showEvent(e)
        self.setWindowOpacity(0.0)
        self._op = QPropertyAnimation(self, b"windowOpacity", self)
        self._op.setDuration(300)
        self._op.setStartValue(0.0)
        self._op.setEndValue(1.0)
        self._op.setEasingCurve(QEasingCurve.OutCubic)
        g = self.geometry()
        self._geo = QPropertyAnimation(self, b"geometry", self)
        self._geo.setDuration(340)
        self._geo.setStartValue(g.adjusted(30, 24, -30, -24))
        self._geo.setEndValue(g)
        self._geo.setEasingCurve(QEasingCurve.OutBack)
        self._op.start()
        self._geo.start()


# ───────────────────────── қосу / өзгерту формасы ─────────────────────────
URL_RE = re.compile(r"^https?://[^\s/$.?#].[^\s]*$", re.I)


class ProjectForm(QDialog):
    def __init__(self, db: Database, project: Project | None = None, parent=None):
        super().__init__(parent)
        self.db = db
        self.project = project
        self.setWindowTitle("Жобаны өзгерту" if project else "Жаңа жоба қосу")
        self.resize(860, 820)
        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        root.addWidget(scroll)
        page = QWidget()
        scroll.setWidget(page)
        lay = QVBoxLayout(page)
        lay.setContentsMargins(30, 26, 30, 26)
        lay.setSpacing(12)

        t = QLabel(self.windowTitle(), objectName="PageTitle")
        lay.addWidget(t)
        lay.addWidget(QLabel("* белгіленген өрістер міндетті. Қате өрістер қызыл түспен белгіленеді.",
                             objectName="PageSub"))

        self.title = QLineEdit(placeholderText="Мысалы: Ақылды көпір")
        self.direction = QComboBox()
        self.direction.addItem("— бағытты таңдаңыз —", None)
        for k, v in DIRECTIONS.items():
            self.direction.addItem(f"{v[1]}  {v[0]}", k)
        self.authors = QLineEdit(placeholderText="Аты-жөні және тобы, бірнеше автор болса үтірмен")
        self.goal = self._text("Жоба қандай мәселені шешеді?")
        self.description = self._text("Жұмыс істеу принципінің қысқаша түсіндірмесі", 110)
        self.technologies = QLineEdit(placeholderText="Python, Arduino, датчиктер… (үтірмен бөліңіз)")
        self.result = self._text("Жобаның дайын нәтижесі немесе демонстрациясы")
        self.url = QLineEdit(placeholderText="https://…  (міндетті емес)")
        self.local_path = self._path_row("Папканы таңдау", folder=True)
        self.launch_path = self._path_row("Файлды таңдау", filt="Іске қосу (*.py *.bat *.cmd *.html *.exe)")
        self.apk_path = self._path_row("APK таңдау", filt="Android (*.apk)")
        self.video = self._path_row("Видео таңдау", filt="Видео (*.mp4 *.webm *.mov *.avi *.mkv)")
        self.logo = self._path_row("Логотип таңдау", filt="Суреттер (*.png *.jpg *.jpeg *.svg *.webp)")
        self.run_cmd = QLineEdit(placeholderText="Мысалы: npm run dev -- --host 127.0.0.1 --port 5181   (міндетті емес)")
        self.run_url = QLineEdit(placeholderText="Мысалы: http://127.0.0.1:5181/   (сервер дайын болғанда ашылады)")

        self.images = QListWidget()
        self.images.setViewMode(QListWidget.IconMode)
        self.images.setIconSize(QSize(150, 90))
        self.images.setFixedHeight(130)
        self.images.setMovement(QListWidget.Static)
        self.images.setSpacing(6)
        self.images.setStyleSheet("QListWidget { background:#121833; border:1px solid #28325E; border-radius:12px; }"
                                  "QListWidget[error=\"true\"] { border:1px solid #FF5470; }")
        img_btns = QHBoxLayout()
        add_img = QPushButton("＋ Сурет қосу")
        add_img.clicked.connect(self._add_images)
        rm_img = QPushButton("− Таңдалғанды алып тастау")
        rm_img.clicked.connect(lambda: [self.images.takeItem(self.images.row(i)) for i in self.images.selectedItems()])
        img_btns.addWidget(add_img)
        img_btns.addWidget(rm_img)
        img_btns.addStretch()

        rows = [("Жоба атауы *", self.title), ("Бағыты *", self.direction), ("Авторлар *", self.authors),
                ("Мақсаты *", self.goal), ("Сипаттамасы *", self.description),
                ("Технологиялар *", self.technologies), ("Нәтижесі *", self.result)]
        for label, w in rows:
            lay.addWidget(QLabel(label, objectName="FieldLabel"))
            lay.addWidget(w)
        lay.addWidget(QLabel("Медиа: кемінде бір сурет *", objectName="FieldLabel"))
        lay.addWidget(self.images)
        lay.addLayout(img_btns)
        lay.addWidget(QLabel("Қосымша видео", objectName="FieldLabel"))
        lay.addWidget(self.video.parentWidget())
        lay.addWidget(QLabel("Сайт сілтемесі", objectName="FieldLabel"))
        lay.addWidget(self.url)
        lay.addWidget(QLabel("Жоба папкасы", objectName="FieldLabel"))
        lay.addWidget(self.local_path.parentWidget())
        lay.addWidget(QLabel("Іске қосу файлы (.py, .bat, .html)", objectName="FieldLabel"))
        lay.addWidget(self.launch_path.parentWidget())
        lay.addWidget(QLabel("APK файлы", objectName="FieldLabel"))
        lay.addWidget(self.apk_path.parentWidget())
        lay.addWidget(QLabel("Логотип", objectName="FieldLabel"))
        lay.addWidget(self.logo.parentWidget())
        lay.addWidget(QLabel("Іске қосу командасы (жоба папкасында жаңа консольде орындалады)", objectName="FieldLabel"))
        lay.addWidget(self.run_cmd)
        lay.addWidget(QLabel("Іске қосылғанда ашылатын локалды сайт", objectName="FieldLabel"))
        lay.addWidget(self.run_url)

        self.error_lbl = QLabel("", objectName="ErrorText")
        self.error_lbl.setWordWrap(True)
        lay.addWidget(self.error_lbl)
        btns = QHBoxLayout()
        btns.addStretch()
        cancel = QPushButton("Болдырмау", objectName="Ghost")
        cancel.clicked.connect(self.reject)
        save = QPushButton("💾  Сақтау", objectName="Primary")
        save.setMinimumWidth(160)
        save.clicked.connect(self._save)
        btns.addWidget(cancel)
        btns.addWidget(save)
        lay.addLayout(btns)

        if project:
            self._load(project)

    # -------- құрастыру көмекшілері --------
    @staticmethod
    def _text(ph, h=74):
        w = QPlainTextEdit()
        w.setPlaceholderText(ph)
        w.setFixedHeight(h)
        return w

    def _path_row(self, btn_text, folder=False, filt=""):
        holder = QWidget()
        h = QHBoxLayout(holder)
        h.setContentsMargins(0, 0, 0, 0)
        edit = QLineEdit(placeholderText="(міндетті емес)")
        b = QPushButton(btn_text)

        def pick():
            if folder:
                d = QFileDialog.getExistingDirectory(self, btn_text, edit.text() or str(Path.home()))
            else:
                d, _ = QFileDialog.getOpenFileName(self, btn_text, edit.text() or str(Path.home()), filt)
            if d:
                edit.setText(os.path.normpath(d))
        b.clicked.connect(pick)
        h.addWidget(edit, 1)
        h.addWidget(b)
        holder.setParent(self)      # ата-анасыз виджетті Python өшіріп жібермеуі үшін
        return edit

    def _add_image_item(self, path: str):
        it = QListWidgetItem(QIcon(cover_pixmap(path, 150, 90, 8)), "")
        it.setData(Qt.UserRole, path)
        it.setToolTip(path)
        self.images.addItem(it)

    def _add_images(self):
        files, _ = QFileDialog.getOpenFileNames(self, "Суреттерді таңдау", str(Path.home()),
                                                "Суреттер (*.png *.jpg *.jpeg *.webp *.bmp)")
        for f in files:
            self._add_image_item(f)

    def _load(self, p: Project):
        self.title.setText(p.title)
        self.direction.setCurrentIndex(max(0, self.direction.findData(p.direction)))
        self.authors.setText(p.authors)
        self.goal.setPlainText(p.goal)
        self.description.setPlainText(p.description)
        self.technologies.setText(p.technologies)
        self.result.setPlainText(p.result)
        self.url.setText(p.url)
        self.local_path.setText(p.local_path)
        self.launch_path.setText(p.launch_path)
        self.apk_path.setText(p.apk_path)
        self.video.setText(p.video)
        self.logo.setText(p.logo)
        self.run_cmd.setText(p.run_cmd)
        self.run_url.setText(p.run_url)
        for img in p.images:
            self._add_image_item(img)

    # -------- тексеру және сақтау --------
    @staticmethod
    def _mark(w, bad):
        w.setProperty("error", bool(bad))
        w.style().unpolish(w)
        w.style().polish(w)

    def _validate(self) -> list[str]:
        errors = []

        def need(w, text, name, min_len=3):
            bad = len(text.strip()) < min_len
            self._mark(w, bad)
            if bad:
                errors.append(f"«{name}» өрісі бос немесе тым қысқа (кемінде {min_len} таңба).")

        need(self.title, self.title.text(), "Жоба атауы")
        bad_dir = self.direction.currentData() is None
        self._mark(self.direction, bad_dir)
        if bad_dir:
            errors.append("Жоба бағытын таңдаңыз.")
        need(self.authors, self.authors.text(), "Авторлар")
        need(self.goal, self.goal.toPlainText(), "Мақсаты", 10)
        need(self.description, self.description.toPlainText(), "Сипаттамасы", 20)
        need(self.technologies, self.technologies.text(), "Технологиялар", 2)
        need(self.result, self.result.toPlainText(), "Нәтижесі", 5)

        if len(self.title.text().strip()) > 90:
            self._mark(self.title, True)
            errors.append("Жоба атауы 90 таңбадан аспауы керек.")

        imgs = [self.images.item(i).data(Qt.UserRole) for i in range(self.images.count())]
        missing = [i for i in imgs if not resolve_media(i).exists()]
        self._mark(self.images, not imgs or missing)
        if not imgs:
            errors.append("Кемінде бір сурет қосыңыз.")
        if missing:
            errors.append("Кейбір суреттер табылмады: " + ", ".join(Path(m).name for m in missing))

        url = self.url.text().strip()
        bad_url = bool(url) and not URL_RE.match(url)
        self._mark(self.url, bad_url)
        if bad_url:
            errors.append("Сайт сілтемесі http:// немесе https:// деп басталуы керек.")
        run_url = self.run_url.text().strip()
        bad_run_url = bool(run_url) and not URL_RE.match(run_url)
        self._mark(self.run_url, bad_run_url)
        if bad_run_url:
            errors.append("Локалды сайт мекенжайы http:// деп басталуы керек (мысалы http://127.0.0.1:5181/).")
        if self.run_cmd.text().strip() and not self.local_path.text().strip():
            self._mark(self.local_path, True)
            errors.append("Іске қосу командасы үшін «Жоба папкасын» көрсетіңіз — команда сол папкада орындалады.")
        for w, name in ((self.local_path, "Жоба папкасы"), (self.launch_path, "Іске қосу файлы"),
                        (self.apk_path, "APK файлы"), (self.video, "Видео"), (self.logo, "Логотип")):
            v = w.text().strip()
            bad = bool(v) and not resolve_media(v).exists()
            self._mark(w, bad)
            if bad:
                errors.append(f"«{name}» жолы табылмады: {v}")
        apk = self.apk_path.text().strip()
        if apk and not apk.lower().endswith(".apk"):
            self._mark(self.apk_path, True)
            errors.append("APK файлының кеңейтімі .apk болуы керек.")
        return errors

    def _store_images(self, slug: str) -> list[str]:
        """Сыртқы суреттерді media/ ішіне көшіріп, салыстырмалы жолдарды қайтарады."""
        out = []
        folder = MEDIA_DIR / slug
        for i in range(self.images.count()):
            src = self.images.item(i).data(Qt.UserRole)
            full = resolve_media(src)
            try:
                rel = full.resolve().relative_to(BASE_DIR)
                out.append(str(rel).replace("\\", "/"))
                continue
            except ValueError:
                pass
            dst = folder / f"u{int(time.time() * 1000) % 10**9}_{i:02d}.jpg"
            if save_scaled(full, dst):
                out.append(str(dst.relative_to(BASE_DIR)).replace("\\", "/"))
        return out

    def _save(self):
        errors = self._validate()
        if errors:
            self.error_lbl.setText("⚠ " + "\n⚠ ".join(errors))
            QMessageBox.warning(self, "Мәлімет толық емес",
                                "Сақтау үшін мына қателерді түзетіңіз:\n\n• " + "\n• ".join(errors))
            return
        p = self.project or Project()
        if not p.slug:
            p.slug = f"user-{int(time.time())}"
        p.title = self.title.text().strip()
        p.direction = self.direction.currentData()
        p.authors = self.authors.text().strip()
        p.goal = self.goal.toPlainText().strip()
        p.description = self.description.toPlainText().strip()
        p.technologies = self.technologies.text().strip()
        p.result = self.result.toPlainText().strip()
        p.url = self.url.text().strip()
        p.local_path = self.local_path.text().strip()
        p.launch_path = self.launch_path.text().strip()
        p.apk_path = self.apk_path.text().strip()
        p.video = self.video.text().strip()
        p.run_cmd = self.run_cmd.text().strip()
        p.run_url = self.run_url.text().strip()
        p.images = self._store_images(p.slug)
        logo = self.logo.text().strip()
        if logo:
            full = resolve_media(logo)
            try:
                p.logo = str(full.resolve().relative_to(BASE_DIR)).replace("\\", "/")
            except ValueError:
                dst = MEDIA_DIR / p.slug / f"logo_{int(time.time())}.png"
                p.logo = str(dst.relative_to(BASE_DIR)).replace("\\", "/") if save_logo(full, dst) else ""
        else:
            p.logo = ""
        if p.id:
            self.db.update(p)
        else:
            p.id = self.db.add(p)
        self.project = p
        self.accept()

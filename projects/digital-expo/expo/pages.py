"""Басты бет және жобалар галереясы беттері."""
from __future__ import annotations

from PySide6.QtCore import Qt, QTimer, QUrl, Signal
from PySide6.QtGui import QCursor, QDesktopServices
from PySide6.QtWidgets import (QComboBox, QGridLayout, QHBoxLayout, QLabel, QLineEdit, QPushButton,
                               QScrollArea, QVBoxLayout, QWidget)

from .config import DIRECTIONS, EXPO_OWNER, EXPO_SUBTITLE, EXPO_TITLE, PORTFOLIO_URL, direction_colors
from .database import Database
from .widgets import (DirectionTile, FlowLayout, HeroBanner, ProjectCard, StatTile, fade_in)


def _scroll_page(parent):
    scroll = QScrollArea(parent)
    scroll.setWidgetResizable(True)
    scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
    inner = QWidget()
    scroll.setWidget(inner)
    return scroll, inner


class HomePage(QWidget):
    open_direction = Signal(str)
    open_all = Signal()
    open_project = Signal(int)
    favorite_toggled = Signal(int, bool)

    def __init__(self, db: Database, parent=None):
        super().__init__(parent)
        self.db = db
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        scroll, inner = _scroll_page(self)
        outer.addWidget(scroll)
        lay = QVBoxLayout(inner)
        lay.setContentsMargins(34, 28, 34, 34)
        lay.setSpacing(26)

        # ---- баннер ----
        self.hero = HeroBanner()
        hl = QVBoxLayout(self.hero)
        hl.setContentsMargins(46, 40, 46, 40)
        hl.setSpacing(10)
        tag = QLabel("●  ТІКЕЛЕЙ КӨРМЕ  ·  2026")
        tag.setStyleSheet("color:#7CF2D0; font-size:12px; font-weight:800; letter-spacing:3px;"
                          "background:rgba(10,14,31,0.45); border:1px solid rgba(124,242,208,0.35);"
                          "border-radius:12px; padding:6px 12px;")
        tag.setMaximumWidth(260)
        hl.addWidget(tag)
        t = QLabel(EXPO_TITLE.replace("2026", "<span style='color:#38D6FF'>2026</span>"))
        t.setTextFormat(Qt.RichText)
        t.setStyleSheet("font-size:52px; font-weight:900; letter-spacing:3px; background:transparent;")
        hl.addWidget(t)
        s = QLabel(f"{EXPO_SUBTITLE}. Робототехника, бағдарламалау, мобильді қосымшалар, 3D модельдеу және "
                   f"жасанды интеллект бағытындағы {EXPO_OWNER} жобалары — суретімен, сипаттамасымен, "
                   f"сілтемесімен және бағалау мүмкіндігімен.")
        s.setWordWrap(True)
        s.setMaximumWidth(760)
        s.setStyleSheet("color:#C9D2F0; font-size:15px; background:transparent;")
        hl.addWidget(s)
        hl.addSpacing(10)
        br = QHBoxLayout()
        go = QPushButton("Көрмені аралау   →", objectName="Primary")
        go.setMinimumHeight(48)
        go.setMinimumWidth(210)
        go.setCursor(QCursor(Qt.PointingHandCursor))
        go.clicked.connect(self.open_all.emit)
        pf = QPushButton("🌐  Менің портфолиом", objectName="Cyan")
        pf.setMinimumHeight(48)
        pf.setCursor(QCursor(Qt.PointingHandCursor))
        pf.clicked.connect(lambda: QDesktopServices.openUrl(QUrl(PORTFOLIO_URL)))
        br.addWidget(go)
        br.addWidget(pf)
        br.addStretch()
        hl.addLayout(br)
        lay.addWidget(self.hero)

        # ---- статистика ----
        stats = QHBoxLayout()
        stats.setSpacing(16)
        self.st_total = StatTile("▦", "Көрмедегі жоба", "#7C6CFF")
        self.st_dirs = StatTile("◈", "Жоба бағыты", "#38D6FF")
        self.st_votes = StatTile("✔", "Берілген баға", "#22D3A0")
        self.st_avg = StatTile("★", "Орташа балл", "#FFC94B", decimals=2)
        for w in (self.st_total, self.st_dirs, self.st_votes, self.st_avg):
            stats.addWidget(w)
        lay.addLayout(stats)

        # ---- бағыттар ----
        lay.addWidget(self._head("БӨЛІМДЕР", "Жоба бағыттары"))
        tiles = QGridLayout()
        tiles.setSpacing(16)
        self.tiles = {}
        for i, k in enumerate(DIRECTIONS):
            tile = DirectionTile(k)
            tile.clicked.connect(self.open_direction.emit)
            tiles.addWidget(tile, 0, i)
            self.tiles[k] = tile
        lay.addLayout(tiles)

        # ---- таңдаулы жобалар ----
        self.feat_head = self._head("КӨРМЕ ТАҢДАУЫ", "Ең жоғары бағаланған жобалар")
        lay.addWidget(self.feat_head)
        self.feat_holder = QWidget()
        self.feat_flow = FlowLayout(self.feat_holder)
        lay.addWidget(self.feat_holder)
        more = QPushButton("Барлық 20 жобаны көру   →", objectName="Ghost")
        more.setCursor(QCursor(Qt.PointingHandCursor))
        more.clicked.connect(self.open_all.emit)
        self.more_btn = more
        lay.addWidget(more, 0, Qt.AlignHCenter)
        lay.addStretch()

    @staticmethod
    def _head(small, big):
        w = QWidget()
        l = QVBoxLayout(w)
        l.setContentsMargins(0, 0, 0, 0)
        l.setSpacing(2)
        l.addWidget(QLabel(small, objectName="SectionHead"))
        l.addWidget(QLabel(big, objectName="SectionTitle"))
        return w

    def refresh(self):
        st = self.db.stats()
        self.st_total.value.animate_to(st["total"])
        self.st_dirs.value.animate_to(st["directions"])
        self.st_votes.value.animate_to(st["votes"])
        self.st_avg.value.animate_to(st["avg"])
        for k, tile in self.tiles.items():
            tile.set_count(st["per_dir"].get(k, 0))
        self.more_btn.setText(f"Барлық {st['total']} жобаны көру   →")

        while self.feat_flow.count():
            it = self.feat_flow.takeAt(0)
            if it.widget():
                it.widget().hide()
                it.widget().deleteLater()
        rated = [p for p in self.db.search(sort="rating") if p.rating_count]
        title = self.feat_head.findChildren(QLabel)[1]
        if rated:
            items = rated[:4]
            title.setText("Ең жоғары бағаланған жобалар")
        else:
            items = self.db.search(sort="new")[:4]
            title.setText("Соңғы қосылған жобалар")
        for i, p in enumerate(items):
            card = ProjectCard(p)
            card.open_requested.connect(self.open_project.emit)
            card.favorite_toggled.connect(self.favorite_toggled.emit)
            self.feat_flow.addWidget(card)
            fade_in(card, 120 + i * 90)


class GalleryPage(QWidget):
    open_project = Signal(int)
    add_requested = Signal()
    favorite_toggled = Signal(int, bool)

    SORTS = [("Жаңалары алдымен", "new"), ("Бағасы бойынша", "rating"), ("Атауы бойынша (А–Я)", "title")]

    def __init__(self, db: Database, title: str, subtitle: str, direction: str | None = None,
                 favorites: bool = False, parent=None):
        super().__init__(parent)
        self.db = db
        self.direction = direction
        self.favorites = favorites
        outer = QVBoxLayout(self)
        outer.setContentsMargins(34, 28, 34, 0)
        outer.setSpacing(16)

        head = QHBoxLayout()
        tcol = QVBoxLayout()
        tcol.setSpacing(2)
        if direction:
            c1, _ = direction_colors(direction)
            small = QLabel(f"{DIRECTIONS[direction][1]}  БӨЛІМ", objectName="SectionHead")
            small.setStyleSheet(f"color:{c1};")
            tcol.addWidget(small)
        tcol.addWidget(QLabel(title, objectName="PageTitle"))
        self.sub = QLabel(subtitle, objectName="PageSub")
        tcol.addWidget(self.sub)
        head.addLayout(tcol, 1)
        self.add_btn = QPushButton("＋  Жаңа жоба", objectName="Primary")
        self.add_btn.setMinimumHeight(44)
        self.add_btn.setCursor(QCursor(Qt.PointingHandCursor))
        self.add_btn.clicked.connect(self.add_requested.emit)
        self.add_btn.setVisible(False)
        head.addWidget(self.add_btn, 0, Qt.AlignBottom)
        outer.addLayout(head)

        bar = QHBoxLayout()
        bar.setSpacing(12)
        self.search = QLineEdit(objectName="Search")
        self.search.setPlaceholderText("🔍  Атауы, авторы, бағыты немесе технологиясы бойынша іздеу…")
        self.search.setClearButtonEnabled(True)
        bar.addWidget(self.search, 1)
        self.dir_combo = QComboBox()
        self.dir_combo.addItem("Барлық бағыттар", None)
        for k, v in DIRECTIONS.items():
            self.dir_combo.addItem(f"{v[1]}  {v[0]}", k)
        self.dir_combo.setMinimumWidth(220)
        self.dir_combo.setVisible(direction is None)
        bar.addWidget(self.dir_combo)
        self.sort = QComboBox()
        for name, key in self.SORTS:
            self.sort.addItem(name, key)
        self.sort.setMinimumWidth(200)
        bar.addWidget(self.sort)
        outer.addLayout(bar)
        self.count_lbl = QLabel("", objectName="PageSub")
        outer.addWidget(self.count_lbl)

        self.scroll, inner = _scroll_page(self)
        outer.addWidget(self.scroll, 1)
        il = QVBoxLayout(inner)
        il.setContentsMargins(0, 0, 0, 30)
        self.holder = QWidget()
        self.flow = FlowLayout(self.holder)
        il.addWidget(self.holder)
        self.empty = QLabel("", objectName="Empty")
        self.empty.setAlignment(Qt.AlignCenter)
        self.empty.setMinimumHeight(260)
        il.addWidget(self.empty)
        il.addStretch()

        self.debounce = QTimer(self)
        self.debounce.setSingleShot(True)
        self.debounce.setInterval(220)
        self.debounce.timeout.connect(self.refresh)
        self.search.textChanged.connect(self.debounce.start)
        self.dir_combo.currentIndexChanged.connect(self.refresh)
        self.sort.currentIndexChanged.connect(self.refresh)

    def set_admin(self, on: bool):
        self.add_btn.setVisible(on and not self.favorites)

    def refresh(self):
        direction = self.direction or self.dir_combo.currentData()
        items = self.db.search(self.search.text(), direction, self.favorites, self.sort.currentData())
        while self.flow.count():
            it = self.flow.takeAt(0)
            if it.widget():
                it.widget().hide()
                it.widget().deleteLater()
        for i, p in enumerate(items):
            card = ProjectCard(p)
            card.open_requested.connect(self.open_project.emit)
            card.favorite_toggled.connect(self._fav)
            self.flow.addWidget(card)
            fade_in(card, min(i * 45, 600))
        q = self.search.text().strip()
        self.count_lbl.setText(f"Табылды: {len(items)} жоба" + (f"  ·  «{q}» бойынша" if q else ""))
        self.empty.setVisible(not items)
        if not items:
            if self.favorites and not q:
                self.empty.setText("♡\n\nТаңдаулыларда әлі жоба жоқ.\nКарточкадағы жүрекшені басып қосыңыз.")
            else:
                self.empty.setText("🔍\n\nЕшқандай жоба табылмады.\nБасқа сөзбен іздеп көріңіз.")
        self.holder.updateGeometry()

    def _fav(self, pid, val):
        self.favorite_toggled.emit(pid, val)
        if self.favorites and not val:
            QTimer.singleShot(250, self.refresh)

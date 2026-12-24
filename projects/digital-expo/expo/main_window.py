"""MainWindow: бүйірлік навигация + QStackedWidget арқылы бөлімдер."""
from __future__ import annotations

from PySide6.QtCore import QEasingCurve, QPropertyAnimation, Qt
from PySide6.QtGui import QCursor, QIcon, QKeySequence, QShortcut
from PySide6.QtWidgets import (QButtonGroup, QFrame, QHBoxLayout, QInputDialog, QLabel, QLineEdit,
                               QMainWindow, QMessageBox, QPushButton, QVBoxLayout, QWidget)

from .config import DIRECTIONS, EXPO_OWNER, EXPO_SUBTITLE, EXPO_TITLE
from .database import Database
from .dialogs import DetailDialog, ProjectForm
from .pages import GalleryPage, HomePage
from .widgets import AnimatedStack, clear_pixmap_cache


class MainWindow(QMainWindow):
    def __init__(self, db: Database):
        super().__init__()
        self.db = db
        self.admin = False
        self.setWindowTitle(f"{EXPO_TITLE} — {EXPO_SUBTITLE}")
        self.resize(1440, 900)
        self.setMinimumSize(1100, 720)

        root = QWidget(objectName="Root")
        self.setCentralWidget(root)
        h = QHBoxLayout(root)
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(0)

        # ---------- бүйірлік мәзір ----------
        side = QFrame(objectName="Sidebar")
        side.setFixedWidth(262)
        sl = QVBoxLayout(side)
        sl.setContentsMargins(16, 24, 16, 18)
        sl.setSpacing(4)
        logo_row = QHBoxLayout()
        badge = QLabel("DX")
        badge.setFixedSize(44, 44)
        badge.setAlignment(Qt.AlignCenter)
        badge.setStyleSheet("background: qlineargradient(x1:0,y1:0,x2:1,y2:1, stop:0 #7C6CFF, stop:1 #38D6FF);"
                            "border-radius:14px; font-weight:900; font-size:16px;")
        logo_row.addWidget(badge)
        col = QVBoxLayout()
        col.setSpacing(0)
        col.addWidget(QLabel("DIGITAL EXPO", objectName="Logo"))
        col.addWidget(QLabel("Студенттік жобалар көрмесі", objectName="LogoSub"))
        logo_row.addLayout(col)
        sl.addLayout(logo_row)
        sl.addSpacing(18)

        self.stack = AnimatedStack()
        self.nav = QButtonGroup(self)
        self.nav.setExclusive(True)
        self.pages = []

        self.home = HomePage(db)
        self.home.open_all.connect(lambda: self.go(1))
        self.home.open_direction.connect(lambda k: self.go(self.dir_index[k]))
        self.home.open_project.connect(self.show_project)
        self.home.favorite_toggled.connect(self.on_favorite)

        sl.addWidget(QLabel("НАВИГАЦИЯ", objectName="NavCaption"))
        self._add_page(self.home, "⌂   Басты бет", sl)
        self.all_page = GalleryPage(db, "Барлық жобалар", "Көрмедегі барлық жұмыстар бір галереяда")
        self._add_page(self.all_page, "▦   Барлық жобалар", sl)

        sl.addWidget(QLabel("БАҒЫТТАР", objectName="NavCaption"))
        self.dir_index = {}
        subtitles = {
            "robotics": "Arduino, CoppeliaSim және ақылды жүйелер",
            "programming": "Веб-платформалар, Python қосымшалары және ойындар",
            "mobile": "Android қосымшалары мен APK файлдары",
            "modeling": "Three.js, 3D сахналар мен виртуалды зертханалар",
            "ai": "Эмоция тану, Face ID және компьютерлік көру",
        }
        for k, (name, icon, *_c) in DIRECTIONS.items():
            page = GalleryPage(db, name, subtitles.get(k, ""), direction=k)
            self.dir_index[k] = self._add_page(page, f"{icon:<3}  {name}", sl)

        sl.addWidget(QLabel("ЖЕКЕ", objectName="NavCaption"))
        self.fav_page = GalleryPage(db, "Таңдаулылар", "Сіз жүрекше басқан жобалар", favorites=True)
        self._add_page(self.fav_page, "♥   Таңдаулылар", sl)
        sl.addStretch()

        self.admin_btn = QPushButton("🔒  Әкімші режимі", objectName="AdminButton")
        self.admin_btn.setCursor(QCursor(Qt.PointingHandCursor))
        self.admin_btn.clicked.connect(self.toggle_admin)
        sl.addWidget(self.admin_btn)
        owner = QLabel(f"© 2026 · {EXPO_OWNER}", objectName="LogoSub")
        owner.setAlignment(Qt.AlignCenter)
        sl.addSpacing(6)
        sl.addWidget(owner)

        h.addWidget(side)
        h.addWidget(self.stack, 1)

        for p in self.pages:
            if isinstance(p, GalleryPage):
                p.open_project.connect(self.show_project)
                p.add_requested.connect(self.add_project)
                p.favorite_toggled.connect(self.on_favorite)

        QShortcut(QKeySequence("Ctrl+F"), self, activated=self._focus_search)
        QShortcut(QKeySequence("Ctrl+N"), self, activated=self.add_project)
        self.nav.buttons()[0].setChecked(True)
        self.home.refresh()

    # ---------- навигация ----------
    def _add_page(self, page, text, layout) -> int:
        idx = self.stack.addWidget(page)
        self.pages.append(page)
        b = QPushButton(text, objectName="NavButton")
        b.setCheckable(True)
        b.setCursor(QCursor(Qt.PointingHandCursor))
        b.clicked.connect(lambda _=False, i=idx: self.go(i))
        self.nav.addButton(b, idx)
        layout.addWidget(b)
        return idx

    def go(self, index: int):
        self.nav.button(index).setChecked(True)
        page = self.pages[index]
        page.refresh()
        self.stack.slide_to(index)

    def refresh_current(self):
        self.pages[self.stack.currentIndex()].refresh()

    def _focus_search(self):
        page = self.pages[self.stack.currentIndex()]
        if not isinstance(page, GalleryPage):
            self.go(1)
            page = self.all_page
        page.search.setFocus()
        page.search.selectAll()

    # ---------- жобалар ----------
    def show_project(self, pid: int):
        if not self.db.get(pid):
            return
        dlg = DetailDialog(self.db, pid, self.admin, self)
        dlg.changed.connect(self.refresh_current)
        dlg.edit_requested.connect(self.edit_project)
        dlg.delete_requested.connect(self.delete_project)
        dlg.exec()

    def on_favorite(self, pid: int, value: bool):
        self.db.set_favorite(pid, value)
        self.statusBar().showMessage("♥ Таңдаулыларға қосылды" if value else "Таңдаулылардан алынды", 2500)

    def _need_admin(self) -> bool:
        if self.admin:
            return True
        QMessageBox.information(self, "Әкімші режимі",
                                "Жоба қосу, өзгерту және жою үшін алдымен «Әкімші режимін» қосыңыз.")
        return False

    def add_project(self):
        if not self._need_admin():
            return
        form = ProjectForm(self.db, None, self)
        if form.exec():
            self.statusBar().showMessage(f"✔ «{form.project.title}» көрмеге қосылды", 4000)
            self.refresh_current()
            self.show_project(form.project.id)

    def edit_project(self, pid: int):
        if not self._need_admin():
            return
        form = ProjectForm(self.db, self.db.get(pid), self)
        if form.exec():
            clear_pixmap_cache()
            self.statusBar().showMessage("✔ Өзгерістер сақталды", 4000)
            self.refresh_current()
            self.show_project(pid)

    def delete_project(self, pid: int):
        p = self.db.get(pid)
        self.db.delete(pid)
        self.statusBar().showMessage(f"🗑 «{p.title}» жобасы жойылды", 4000)
        self.refresh_current()

    # ---------- әкімші ----------
    def toggle_admin(self):
        if self.admin:
            self.admin = False
        else:
            pin, ok = QInputDialog.getText(self, "Әкімші режимі", "PIN-кодты енгізіңіз:",
                                           QLineEdit.Password)
            if not ok:
                return
            if not pin.strip():
                QMessageBox.warning(self, "Бос мәлімет", "PIN-код бос болмауы керек.")
                return
            if pin.strip() != self.db.get_setting("admin_pin"):
                QMessageBox.warning(self, "Қате PIN", "PIN-код қате. Қайта көріңіз.")
                return
            self.admin = True
        self.admin_btn.setText("🔓  Әкімші: қосулы" if self.admin else "🔒  Әкімші режимі")
        self.admin_btn.setProperty("active", self.admin)
        self.admin_btn.style().unpolish(self.admin_btn)
        self.admin_btn.style().polish(self.admin_btn)
        for p in self.pages:
            if isinstance(p, GalleryPage):
                p.set_admin(self.admin)
        self.statusBar().showMessage("Әкімші режимі қосылды: жоба қосу, өзгерту, жою қолжетімді"
                                     if self.admin else "Әкімші режимі өшірілді", 4000)

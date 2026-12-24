"""DIGITAL EXPO 2026 — студенттік жобалардың цифрлық көрмесі (PySide6).

Іске қосу:  python main.py
"""
import sys

from PySide6.QtCore import Qt
from PySide6.QtGui import QFont, QIcon
from PySide6.QtWidgets import QApplication

from expo.database import Database
from expo.main_window import MainWindow
from expo.seeder import seed_if_empty
from expo.theme import QSS


def main():
    QApplication.setHighDpiScaleFactorRoundingPolicy(Qt.HighDpiScaleFactorRoundingPolicy.PassThrough)
    app = QApplication(sys.argv)
    app.setApplicationName("Digital Expo")
    app.setFont(QFont("Segoe UI", 10))
    app.setStyleSheet(QSS)

    db = Database()
    seed_if_empty(db)

    win = MainWindow(db)
    win.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()

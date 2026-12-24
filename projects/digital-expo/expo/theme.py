"""Қараңғы неон стильдегі QSS тақырыбы."""

BG = "#0A0E1F"
SURFACE = "#121833"
SURFACE2 = "#1A2246"
BORDER = "#28325E"
TEXT = "#EAF0FF"
MUTED = "#8E9AC0"
ACCENT = "#7C6CFF"
ACCENT2 = "#38D6FF"
DANGER = "#FF5470"
GOLD = "#FFC94B"

from pathlib import Path
ARROW = (Path(__file__).resolve().parent / "assets" / "arrow.svg").as_posix()

QSS = f"""
* {{
    font-family: "Segoe UI", "Segoe UI Variable", Arial;
    color: {TEXT};
    outline: none;
}}
QMainWindow, QDialog, #Root {{ background: {BG}; }}
QToolTip {{ background: {SURFACE2}; color: {TEXT}; border: 1px solid {BORDER}; padding: 6px; border-radius: 6px; }}

/* ---------- бүйірлік мәзір ---------- */
#Sidebar {{
    background: qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #0F1430, stop:1 #0B0F24);
    border-right: 1px solid {BORDER};
}}
#Logo {{ font-size: 21px; font-weight: 800; letter-spacing: 2px; }}
#LogoSub {{ color: {MUTED}; font-size: 11px; }}
#NavCaption {{ color: #5E6A92; font-size: 10px; font-weight: 700; letter-spacing: 2px; padding: 14px 14px 4px 14px; }}
QPushButton#NavButton {{
    text-align: left; padding: 11px 14px; border-radius: 12px; border: none;
    background: transparent; color: #B7C1E2; font-size: 14px; font-weight: 600;
}}
QPushButton#NavButton:hover {{ background: rgba(124,108,255,0.12); color: white; }}
QPushButton#NavButton:checked {{
    background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 rgba(124,108,255,0.45), stop:1 rgba(56,214,255,0.12));
    color: white;
}}
QPushButton#AdminButton {{
    padding: 10px; border-radius: 12px; border: 1px dashed {BORDER}; background: transparent;
    color: {MUTED}; font-weight: 600;
}}
QPushButton#AdminButton:hover {{ border-color: {ACCENT}; color: white; }}
QPushButton#AdminButton[active="true"] {{ border: 1px solid #22D3A0; color: #22D3A0; background: rgba(34,211,160,0.08); }}

/* ---------- батырмалар ---------- */
QPushButton {{
    background: {SURFACE2}; border: 1px solid {BORDER}; border-radius: 12px;
    padding: 9px 16px; font-weight: 600; font-size: 13px;
}}
QPushButton:hover {{ border-color: {ACCENT}; background: #222B57; }}
QPushButton:pressed {{ background: #161D3E; }}
QPushButton:disabled {{ color: #59628A; border-color: #1F274A; }}
QPushButton#Primary {{
    border: none; color: white;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 {ACCENT}, stop:1 #B66DFF);
}}
QPushButton#Primary:hover {{ background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #8E80FF, stop:1 #C487FF); }}
QPushButton#Cyan {{
    border: none; color: #04121C;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 {ACCENT2}, stop:1 #7CF2D0);
}}
QPushButton#Cyan:hover {{ background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #6FE3FF, stop:1 #A5F7E0); }}
QPushButton#Primary:disabled, QPushButton#Cyan:disabled {{
    background: {SURFACE2}; color: #59628A; border: 1px solid #1F274A;
}}
QPushButton#Danger {{ border: 1px solid rgba(255,84,112,0.5); color: #FF8FA3; background: rgba(255,84,112,0.08); }}
QPushButton#Danger:hover {{ background: rgba(255,84,112,0.2); color: white; }}
QPushButton#Ghost {{ background: transparent; border: 1px solid {BORDER}; }}
QPushButton#Heart {{
    background: rgba(10,14,31,0.55); border: 1px solid rgba(255,255,255,0.15); border-radius: 17px;
    font-size: 16px; padding: 0; color: white;
}}
QPushButton#Heart:checked {{ color: #FF4F8B; border-color: #FF4F8B; background: rgba(255,79,139,0.18); }}
QPushButton#Star {{ background: transparent; border: none; font-size: 30px; padding: 0 2px; color: #3A4470; }}
QPushButton#Star[lit="true"] {{ color: {GOLD}; }}
QPushButton#NavArrow {{
    background: rgba(10,14,31,0.6); border: 1px solid rgba(255,255,255,0.2); border-radius: 20px;
    font-size: 18px; padding: 0;
}}
QPushButton#Thumb {{ border: 2px solid transparent; border-radius: 8px; padding: 0; background: transparent; }}
QPushButton#Thumb:checked {{ border-color: {ACCENT2}; }}

/* ---------- өрістер ---------- */
QLineEdit, QTextEdit, QPlainTextEdit, QComboBox {{
    background: {SURFACE}; border: 1px solid {BORDER}; border-radius: 12px; padding: 9px 12px;
    font-size: 13px; selection-background-color: {ACCENT};
}}
QLineEdit:focus, QTextEdit:focus, QPlainTextEdit:focus, QComboBox:focus {{ border-color: {ACCENT2}; }}
QLineEdit[error="true"], QTextEdit[error="true"], QPlainTextEdit[error="true"], QComboBox[error="true"] {{
    border: 1px solid {DANGER}; background: rgba(255,84,112,0.06);
}}
QLineEdit#Search {{ padding: 11px 16px 11px 16px; font-size: 14px; border-radius: 14px; }}
QComboBox::drop-down {{ border: none; width: 26px; }}
QComboBox::down-arrow {{ image: url("{ARROW}"); width: 12px; height: 8px; margin-right: 12px; }}
QComboBox QAbstractItemView {{ background: {SURFACE2}; border: 1px solid {BORDER}; selection-background-color: {ACCENT};
    padding: 4px; outline: none; }}
QLabel#FieldLabel {{ color: {MUTED}; font-size: 12px; font-weight: 700; }}
QLabel#ErrorText {{ color: #FF8FA3; font-size: 12px; }}

/* ---------- карточкалар мен панельдер ---------- */
#Card {{ background: {SURFACE}; border: 1px solid {BORDER}; border-radius: 18px; }}
#Card[hover="true"] {{ border-color: rgba(124,108,255,0.85); background: #151C3B; }}
#CardTitle {{ font-size: 15px; font-weight: 700; }}
#CardMeta {{ color: {MUTED}; font-size: 12px; }}
#Rating {{ color: {GOLD}; font-size: 12px; font-weight: 700; }}
#Panel {{ background: {SURFACE}; border: 1px solid {BORDER}; border-radius: 18px; }}
#StatValue {{ font-size: 30px; font-weight: 800; }}
#StatLabel {{ color: {MUTED}; font-size: 12px; }}
#PageTitle {{ font-size: 28px; font-weight: 800; }}
#PageSub {{ color: {MUTED}; font-size: 13px; }}
#SectionTitle {{ font-size: 18px; font-weight: 800; }}
#SectionHead {{ color: {ACCENT2}; font-size: 12px; font-weight: 800; letter-spacing: 2px; }}
#Body {{ color: #C9D2F0; font-size: 14px; line-height: 150%; }}
#Empty {{ color: {MUTED}; font-size: 15px; }}

QScrollArea {{ background: transparent; border: none; }}
QScrollArea > QWidget > QWidget {{ background: transparent; }}
QScrollBar:vertical {{ background: transparent; width: 10px; margin: 4px; }}
QScrollBar::handle:vertical {{ background: #2A3463; border-radius: 4px; min-height: 40px; }}
QScrollBar::handle:vertical:hover {{ background: {ACCENT}; }}
QScrollBar::add-line, QScrollBar::sub-line, QScrollBar::add-page, QScrollBar::sub-page {{ height: 0; background: none; }}
QScrollBar:horizontal {{ background: transparent; height: 10px; margin: 4px; }}
QScrollBar::handle:horizontal {{ background: #2A3463; border-radius: 4px; min-width: 40px; }}

QMessageBox {{ background: {SURFACE}; }}
QMessageBox QLabel {{ font-size: 13px; }}
QMessageBox QPushButton {{ min-width: 90px; }}
"""

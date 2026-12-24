"""NAVIKA design tokens and small, reusable CustomTkinter widgets."""
import customtkinter as ctk

BG = '#0B101B'
SIDE = '#0E1522'
PANEL = '#141E2D'
CARD = '#182436'
LINE = '#273449'
TEXT = '#F1F5FB'
MUTED = '#93A4BC'
ACCENT = '#C5F56B'
CYAN = '#6EDDE7'
PURPLE = '#B5A1FF'
ORANGE = '#FFB578'
RED = '#FF7C96'


def font(size=14, weight='normal', family='Segoe UI'):
    return ctk.CTkFont(family=family, size=size, weight=weight)


def label(parent, text='', size=14, color=TEXT, weight='normal', **kw):
    return ctk.CTkLabel(parent, text=text, font=font(size, weight), text_color=color, **kw)


def button(parent, text, command, primary=False, **kw):
    options = dict(height=42, corner_radius=11, font=font(14, 'bold'),
                   fg_color=ACCENT if primary else CARD,
                   hover_color='#DAFF96' if primary else LINE,
                   text_color=BG if primary else TEXT)
    options.update(kw)
    return ctk.CTkButton(parent, text=text, command=command, **options)


def panel(parent, **kw):
    return ctk.CTkFrame(parent, fg_color=PANEL, corner_radius=18,
                        border_width=1, border_color=LINE, **kw)


class Page(ctk.CTkFrame):
    def __init__(self, master, app):
        super().__init__(master, fg_color=BG, corner_radius=0)
        self.app = app

    def heading(self, eyebrow, title, subtitle):
        label(self, eyebrow.upper(), 11, ACCENT, 'bold').pack(anchor='w', pady=(0, 4))
        label(self, title, 29, weight='bold').pack(anchor='w')
        label(self, subtitle, 13, MUTED).pack(anchor='w', pady=(3, 20))

    def on_show(self):
        pass

    def on_hide(self):
        pass

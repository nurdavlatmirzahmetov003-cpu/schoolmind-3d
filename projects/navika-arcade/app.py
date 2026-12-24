"""NAVIKA — lecture 8 brought to life as a multi-page learning arcade."""
from pathlib import Path
import sys
import traceback
import tkinter as tk
import customtkinter as ctk
from theme import *
from models import Store, GAMES
from pages import HomePage, CatalogPage, LessonsPage, QuizPage, ResultsPage, SettingsPage
from games import GamePage

ROOT = Path(__file__).resolve().parent


class App(ctk.CTk):
    def __init__(self, data_path=None):
        ctk.set_appearance_mode('dark')
        ctk.set_default_color_theme('dark-blue')
        super().__init__()
        self.title('NAVIKA — ойын және оқу платформасы')
        self.configure(fg_color=BG)
        self.geometry('1320x850')
        self.minsize(1080, 720)
        self.store = Store(data_path or ROOT/'data'/'progress.json')
        self.current = None
        self.pages = {}
        self.buttons = {}
        self.errors = []
        self.grid_rowconfigure(0, weight=1)
        self.grid_columnconfigure(1, weight=1)
        self.sidebar = ctk.CTkFrame(self, width=215, corner_radius=0, fg_color=SIDE)
        self.sidebar.grid(row=0, column=0, sticky='ns')
        self.sidebar.grid_propagate(False)
        self.sidebar.grid_columnconfigure(0, weight=1)
        self.sidebar.grid_rowconfigure(12, weight=1)
        brand = ctk.CTkFrame(self.sidebar, fg_color='transparent')
        brand.grid(row=0, column=0, padx=23, pady=(30, 0), sticky='ew')
        label(brand, '◈', 32, ACCENT, 'bold').pack(side='left', padx=(0, 10))
        label(brand, 'NAVIKA', 24, weight='bold').pack(side='left')
        label(self.sidebar, 'P L A Y  &  L E A R N', 10, MUTED).grid(row=1, column=0, sticky='w', padx=27, pady=(0, 37))
        label(self.sidebar, 'КЕҢІСТІК', 10, '#63768F', 'bold').grid(row=2, column=0, sticky='w', padx=26, pady=(0, 10))
        navigation = [('⌂', 'Басты бет', 'home'), ('▦', 'Ойындар', 'catalog'),
                      ('▤', 'Оқу студиясы', 'lessons'), ('✓', 'Білім тесті', 'quiz'),
                      ('↗', 'Нәтижелер', 'results'), ('⚙', 'Баптаулар', 'settings')]
        for i, (icon, title, key) in enumerate(navigation):
            b = button(self.sidebar, f'{icon}    {title}', lambda n=key: self.show_page(n),
                       width=185, height=45, anchor='w', fg_color=SIDE, font=font(14))
            b.grid(row=3+i, column=0, padx=14, pady=4, sticky='ew')
            self.buttons[key] = b
        self.resume_button = button(self.sidebar, '▶   Ойынды жалғастыру', self.resume_game,
                                     height=38, font=font(11), fg_color=PANEL)
        self.resume_button.grid(row=10, column=0, padx=18, pady=(24, 0), sticky='ew')
        profile = ctk.CTkFrame(self.sidebar, fg_color=PANEL, corner_radius=13)
        profile.grid(row=13, column=0, padx=17, pady=(15, 12), sticky='ew')
        label(profile, 'N', 18, ACCENT, 'bold').pack(side='left', padx=14, pady=16)
        words = ctk.CTkFrame(profile, fg_color='transparent')
        words.pack(side='left')
        label(words, 'Зерттеуші', 13, weight='bold').pack(anchor='w')
        self.rank = label(words, 'Алғашқы қадам', 10, MUTED)
        self.rank.pack(anchor='w')
        label(self.sidebar, '№08  ·  CUSTOMTKINTER', 9, '#5F728D').grid(row=14, column=0, pady=(0, 16))
        self.container = ctk.CTkFrame(self, fg_color='transparent', corner_radius=0)
        self.container.grid(row=0, column=1, sticky='nsew', padx=28, pady=26)
        self.container.grid_rowconfigure(0, weight=1)
        self.container.grid_columnconfigure(0, weight=1)
        for key, cls in [('home', HomePage), ('catalog', CatalogPage), ('lessons', LessonsPage),
                         ('quiz', QuizPage), ('results', ResultsPage), ('settings', SettingsPage), ('game', GamePage)]:
            page = cls(self.container, self)
            page.grid(row=0, column=0, sticky='nsew')
            self.pages[key] = page
        self.bind('<KeyPress>', lambda e: self.handle_key(e, True))
        self.bind('<KeyRelease>', lambda e: self.handle_key(e, False))
        self.bind('<FocusOut>', self.focus_out)
        self.protocol('WM_DELETE_WINDOW', self.close)
        self.show_page('home')
        self.refresh_profile()
        self.after(150, self.fit_screen)

    def fit_screen(self):
        # Size against the work area without changing the desktop's display settings.
        sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
        scale = self._get_window_scaling()
        w, h = min(1320, int((sw-70)/scale)), min(850, int((sh-100)/scale))
        w, h = max(1080, w), max(720, h)
        self.geometry(f'{w}x{h}+30+25')
        self.lift()

    def show_page(self, name):
        if name not in self.pages:
            return
        if self.current:
            self.pages[self.current].on_hide()
        self.current = name
        self.pages[name].tkraise()
        for key, b in self.buttons.items():
            active = key == name or (name == 'game' and key == 'catalog')
            b.configure(fg_color='#25372A' if active else SIDE,
                        text_color=ACCENT if active else MUTED)
        self.pages[name].on_show()

    def open_game(self, key):
        self.store.data['last_game'] = key
        self.store.save()
        self.pages['game'].load(key)
        self.show_page('game')

    def resume_game(self):
        if self.pages['game'].model is None:
            self.open_game(self.store.data['last_game'] if self.store.data['last_game'] in GAMES else 'maze')
        else:
            self.show_page('game')

    def refresh_profile(self):
        total = sum(h['score'] for h in self.store.data['history'])
        self.rank.configure(text='Навигация шебері' if total >= 5000 else 'Белсенді ойыншы' if total else 'Алғашқы қадам')

    def handle_key(self, event, pressed):
        if self.current == 'game':
            self.pages['game'].key(event.keysym, pressed)

    def focus_out(self, event):
        self.after(80, self.pause_if_unfocused)

    def pause_if_unfocused(self):
        if self.current == 'game' and self.focus_displayof() is None:
            page = self.pages['game']
            page.keys.clear()
            if page.status == 'running':
                page.toggle()

    def report_callback_exception(self, exc, val, tb):
        message = ''.join(traceback.format_exception(exc, val, tb))
        self.errors.append(message)
        (ROOT/'error.log').write_text(message, encoding='utf-8')
        traceback.print_exception(exc, val, tb)

    def close(self):
        for page in self.pages.values():
            page.on_hide()
        self.store.save()
        self.destroy()


if __name__ == '__main__':
    App().mainloop()

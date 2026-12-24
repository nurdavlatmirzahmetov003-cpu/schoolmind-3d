"""Code-native game artwork: crisp vectors at any display scale."""
import math
import tkinter as tk
from theme import *


class Artwork(tk.Canvas):
    def __init__(self, parent, kind, height=120, bg=PANEL):
        super().__init__(parent, height=height, bg=bg, highlightthickness=0, bd=0)
        self.kind = kind
        self.bind('<Configure>', lambda e: self.draw())

    def draw(self, phase=0):
        self.delete('all')
        w, h = self.winfo_width(), self.winfo_height()
        if w < 10:
            return
        s = min(w/340, h/150)
        ox, oy = w/2-170*s, h/2-75*s
        def line(points, color, width=2):
            self.create_line(*[v*s+(ox if i % 2 == 0 else oy) for i, v in enumerate(points)], fill=color, width=width*s, capstyle='round', joinstyle='round')
        def rect(x, y, a, b, fill, outline=''):
            self.create_rectangle(ox+x*s, oy+y*s, ox+a*s, oy+b*s, fill=fill, outline=outline)
        def oval(x, y, r, fill, outline=''):
            self.create_oval(ox+(x-r)*s, oy+(y-r)*s, ox+(x+r)*s, oy+(y+r)*s, fill=fill, outline=outline, width=2*s)
        if self.kind == 'hero':
            for x in range(20, 340, 28):
                for y in range(5, 150, 28):
                    oval(x, y, 1, '#2B423E')
            for r in (48, 70, 94):
                self.create_oval(ox+(185-r)*s, oy+(75-r*.55)*s, ox+(185+r)*s, oy+(75+r*.55)*s,
                                 outline='#35523D', width=s)
            line([25, 95, 75, 95, 75, 48, 138, 48, 138, 103, 210, 103, 210, 43, 287, 43], '#5D8051', 6)
            line([25, 95, 75, 95, 75, 48, 138, 48, 138, 103, 210, 103], ACCENT, 2)
            for x, y, t in [(75, 48, '01'), (138, 103, '02'), (210, 43, '03')]:
                rect(x-18, y-16, x+18, y+16, '#213A2B', '#6A8D56')
                self.create_text(ox+x*s, oy+y*s, text=t, fill=ACCENT, font=('Segoe UI', int(11*s), 'bold'))
            x = 185+math.cos(phase)*90
            y = 75+math.sin(phase)*48
            oval(x, y, 8, CYAN)
            oval(287, 43, 24, '#223D28', ACCENT)
            self.create_text(ox+287*s, oy+43*s, text='↗', fill=ACCENT, font=('Segoe UI', int(25*s), 'bold'))
            self.create_text(ox+175*s, oy+144*s, text='EXPLORE  ·  LEARN  ·  PLAY', fill='#83A47F', font=('Segoe UI', max(8, int(8*s)), 'bold'))
        elif self.kind == 'maze':
            for x, y, a, b in [(55, 20, 285, 26), (55, 20, 61, 128), (55, 122, 285, 128), (279, 20, 285, 128), (92, 20, 98, 82), (130, 62, 136, 128), (168, 20, 174, 86), (210, 62, 216, 128), (247, 20, 253, 88), (55, 82, 98, 88), (168, 82, 210, 88)]:
                rect(x, y, a, b, '#344B43')
            line([76, 106, 112, 106, 112, 44, 150, 44, 150, 105, 193, 105, 193, 44, 232, 44, 232, 108, 265, 108], '#6D9652', 2)
            oval(76, 106, 9, ACCENT)
            oval(265, 108, 9, '#223C28', ACCENT)
        elif self.kind == 'snake':
            for x in range(55, 290, 24):
                for y in range(20, 140, 24):
                    oval(x, y, 1.1, '#304456')
            line([70, 110, 118, 110, 118, 62, 214, 62, 214, 110, 262, 110], '#397F8B', 19)
            line([166, 62, 214, 62, 214, 110, 262, 110], CYAN, 19)
            oval(266, 106, 2, BG)
            oval(266, 114, 2, BG)
            oval(262, 38, 8, ORANGE)
        elif self.kind == 'breaker':
            for r, color in enumerate([PURPLE, '#8079CD', CYAN]):
                for x in range(70, 280, 36):
                    if (x+r) % 4:
                        rect(x, 22+r*21, x+30, 38+r*21, color)
            line([145, 114, 180, 79, 208, 112, 226, 91], '#5E598C', 2)
            oval(226, 91, 6, TEXT)
            rect(117, 129, 195, 136, PURPLE)
        else:
            for i in range(8):
                x, y = 72+i % 4*51, 22+i//4*59
                rect(x, y, x+42, y+49, '#2D3646', ORANGE if i in (1, 6) else '#465166')
                if i in (1, 6):
                    self.create_text(ox+(x+21)*s, oy+(y+24)*s, text='F', fill=ORANGE, font=('Segoe UI', int(19*s), 'bold'))
                else:
                    oval(x+21, y+24, 7, '#475668')


class GameCard(ctk.CTkFrame):
    def __init__(self, parent, app, key, compact=False):
        from models import GAMES
        title, subtitle, color, tag, description = GAMES[key]
        super().__init__(parent, fg_color=PANEL, corner_radius=17, border_width=1, border_color=LINE)
        top = ctk.CTkFrame(self, fg_color='transparent')
        top.pack(fill='x', padx=18, pady=(13, 0))
        label(top, tag, 10, color, 'bold').pack(side='left')
        label(top, '01—03' if key == 'maze' else 'ARCADE', 10, MUTED).pack(side='right')
        art = Artwork(self, key, 90 if compact else 124)
        art.pack(fill='x', padx=14)
        body = ctk.CTkFrame(self, fg_color='transparent')
        body.pack(fill='x', padx=18, pady=(0, 14))
        label(body, title, 19, weight='bold').pack(anchor='w')
        label(body, subtitle, 12, MUTED).pack(anchor='w', pady=(0, 10))
        button(body, 'Ойнау   ↗', lambda: app.open_game(key), primary=True,
               fg_color=color, hover_color=color, height=34).pack(fill='x')

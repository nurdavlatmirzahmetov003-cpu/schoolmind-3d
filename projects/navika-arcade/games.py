"""60 fps Canvas scenes inside a CustomTkinter page. All timers stop on hide."""
import math
import random
import time
import tkinter as tk
import customtkinter as ctk
from models import GAMES, Maze, Snake, Breaker, Memory
from theme import *


class Scene(tk.Canvas):
    def __init__(self, parent, **kw):
        super().__init__(parent, bg='#0C1422', highlightthickness=0, bd=0, **kw)
        self.s, self.ox, self.oy = 1, 0, 0

    def begin(self):
        self.delete('all')
        w, h = max(1, self.winfo_width()), max(1, self.winfo_height())
        self.s = max(.1, min(w/900, h/510))
        self.ox, self.oy = (w-900*self.s)/2, (h-510*self.s)/2

    def coords_v(self, coords):
        return [v*self.s + (self.ox if i % 2 == 0 else self.oy) for i, v in enumerate(coords)]

    def rect(self, *p, **kw):
        return self.create_rectangle(*self.coords_v(p), **kw)

    def oval(self, *p, **kw):
        return self.create_oval(*self.coords_v(p), **kw)

    def line(self, *p, **kw):
        return self.create_line(*self.coords_v(p), **kw)

    def poly(self, *p, **kw):
        return self.create_polygon(*self.coords_v(p), **kw)

    def text(self, x, y, text, size=14, color=TEXT, weight='normal', **kw):
        return self.create_text(*self.coords_v((x, y)), text=text, fill=color,
                                font=('Segoe UI', max(8, int(size*self.s)), weight), **kw)

    def virtual(self, x, y):
        return (x-self.ox)/self.s, (y-self.oy)/self.s

    def grid_bg(self):
        for x in range(0, 901, 30):
            self.line(x, 0, x, 510, fill='#152135')
        for y in range(0, 511, 30):
            self.line(0, y, 900, y, fill='#152135')


class GamePage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.game = 'maze'
        self.model = None
        self.status = 'ready'
        self.job = None
        self.keys = set()
        self.elapsed = 0
        self.timer = 0
        self.queued_direction = None
        self.t = 0
        self.level = 1
        self.total_score = 0
        self.hints = 0
        self.hint_until = 0
        self.particles = []
        self.trail = []
        self.flip_times = {}
        self.old_body = []
        self.last_time = time.perf_counter()
        top = ctk.CTkFrame(self, fg_color='transparent')
        top.pack(fill='x', pady=(0, 12))
        button(top, '‹  Ойындар', lambda: app.show_page('catalog'), width=115).pack(side='left')
        self.title_label = label(top, '', 25, weight='bold')
        self.title_label.pack(side='left', padx=18)
        self.level_label = label(top, '', 12, ACCENT, 'bold')
        self.level_label.pack(side='right')
        self.description = label(self, '', 13, MUTED)
        self.description.pack(anchor='w', pady=(0, 14))
        stats = ctk.CTkFrame(self, fg_color='transparent')
        stats.pack(fill='x', pady=(0, 14))
        self.stat_labels = []
        for heading in ('ҰПАЙ', 'УАҚЫТ', 'ПРОГРЕСС', 'РЕКОРД'):
            box = panel(stats)
            box.pack(side='left', fill='x', expand=True, padx=(0, 10))
            label(box, heading, 10, MUTED, 'bold').pack(anchor='w', padx=18, pady=(10, 0))
            v = label(box, '0', 22, weight='bold')
            v.pack(anchor='w', padx=18, pady=(0, 9))
            self.stat_labels.append(v)
        border = panel(self)
        border.pack(fill='both', expand=True)
        self.canvas = Scene(border)
        self.canvas.pack(fill='both', expand=True, padx=10, pady=10)
        self.canvas.bind('<Motion>', self.mouse_move)
        self.canvas.bind('<Button-1>', self.mouse_click)
        controls = ctk.CTkFrame(self, fg_color='transparent')
        controls.pack(fill='x', pady=(14, 0))
        self.play_button = button(controls, '▶  Бастау', self.toggle, True, width=150)
        self.play_button.pack(side='left')
        button(controls, '↻  Қайта бастау', self.restart, width=150).pack(side='left', padx=10)
        self.hint_button = button(controls, 'Жолды көрсету', self.hint, width=150)
        self.hint_button.pack(side='left')
        self.help_label = label(controls, '', 11, MUTED)
        self.help_label.pack(side='right')
        touch = ctk.CTkFrame(self, fg_color='transparent')
        touch.pack(fill='x', pady=(8, 0))
        label(touch, 'БАСҚАРУ', 10, MUTED, 'bold').pack(side='left', padx=(0, 8))
        for text, key in [('←', 'Left'), ('↑', 'Up'), ('↓', 'Down'), ('→', 'Right')]:
            b = button(touch, text, lambda k=key: self.tap(k), width=42, height=32)
            b.pack(side='left', padx=3)
        self.notice = label(touch, 'Бет ауысқанда ойын автоматты түрде үзіліске өтеді.', 11, MUTED)
        self.notice.pack(side='right')

    def load(self, game):
        self.game = game
        self.level = 1
        self.total_score = 0
        self.title_label.configure(text=GAMES[game][0])
        self.description.configure(text=GAMES[game][4])
        self.help_label.configure(text='Тінтуір / ← →  ·  Space' if game == 'breaker' else
                                  'Карточканы шертіңіз' if game == 'memory' else 'WASD / ↑ ↓ ← →  ·  Space')
        self.hint_button.configure(state='normal' if game == 'maze' else 'disabled')
        self.restart()

    def restart(self):
        self.level = 1
        self.total_score = 0
        self.elapsed = 0
        self.hints = 0
        self._new_model()

    def _new_model(self):
        speed = {'Жеңіл': .8, 'Қалыпты': 1, 'Қиын': 1.25}.get(self.app.store.data['settings']['difficulty'], 1)
        self.model = {'maze': lambda: Maze(self.level), 'snake': Snake,
                      'breaker': lambda: Breaker(speed), 'memory': Memory}[self.game]()
        self.speed = speed
        self.timer = 0
        self.queued_direction = None
        self.particles.clear()
        self.trail.clear()
        self.keys.clear()
        self.flip_times.clear()
        self.status = 'ready'
        self.hint_until = 0
        self.mismatch = 0
        if self.game == 'maze':
            self.visual_pos = self.model.pos
            self.from_pos = self.model.pos
        if self.game == 'snake':
            self.old_body = self.model.body[:]
        self.level_label.configure(text=f'{self.level} / 3 ДЕҢГЕЙ' if self.game == 'maze' else GAMES[self.game][3])
        self.play_button.configure(text='▶  Бастау')
        self.draw()
        self.update_stats()

    def on_show(self):
        self.last_time = time.perf_counter()
        if self.job is None:
            self.tick()

    def on_hide(self):
        if self.status == 'running':
            self.status = 'paused'
            self.play_button.configure(text='▶  Жалғастыру')
        self.keys.clear()
        if self.job is not None:
            self.after_cancel(self.job)
            self.job = None

    def toggle(self):
        if self.status in ('won', 'lost'):
            self.restart()
        if self.status == 'next':
            self.level += 1
            self._new_model()
        if self.status == 'running':
            self.status = 'paused'
            self.play_button.configure(text='▶  Жалғастыру')
        else:
            self.status = 'running'
            self.play_button.configure(text='Ⅱ  Үзіліс')
            self.canvas.focus_set()
        self.last_time = time.perf_counter()

    def tap(self, key):
        if self.status in ('ready', 'paused'):
            self.toggle()
        self.key(key, True)
        self.after(120, lambda: self.key(key, False))

    def key(self, key, pressed):
        key = key.lower()
        if pressed and key in ('space', 'escape'):
            self.toggle()
            return
        if pressed and key == 'r':
            self.restart()
            return
        lookup = {'left': (-1, 0), 'a': (-1, 0), 'right': (1, 0), 'd': (1, 0),
                  'up': (0, -1), 'w': (0, -1), 'down': (0, 1), 's': (0, 1)}
        if pressed:
            self.keys.add(key)
            if self.status == 'running' and self.game == 'snake' and key in lookup:
                self.model.turn(*lookup[key])
            if self.status == 'running' and self.game == 'maze' and key in lookup:
                self.queued_direction = lookup[key]
        else:
            self.keys.discard(key)

    def mouse_move(self, event):
        if self.game == 'breaker' and self.model:
            self.model.target = self.canvas.virtual(event.x, event.y)[0]

    def mouse_click(self, event):
        self.canvas.focus_set()
        if self.status != 'running':
            self.toggle()
            return
        if self.game != 'memory':
            return
        x, y = self.canvas.virtual(event.x, event.y)
        col, row = int((x-140)//158), int((y-30)//116)
        if 0 <= col < 4 and 0 <= row < 4 and (x-140) % 158 < 144 and (y-30) % 116 < 104:
            i = row*4+col
            before = len(self.model.matched)
            if self.model.flip(i):
                self.flip_times[i] = self.t
                if len(self.model.matched) > before:
                    self.burst(140+col*158+72, 30+row*116+52, ORANGE)
                if len(self.model.opened) == 2:
                    self.mismatch = .85
                if self.model.won:
                    self.finish(True)

    def hint(self):
        if self.game == 'maze' and self.status == 'running':
            self.hints += 1
            self.hint_until = self.t+3.5

    def score(self):
        m = self.model
        if self.game == 'maze':
            return self.total_score + max(0, m.collected*200-m.steps*2-self.hints*40)
        if self.game == 'memory':
            return max(0, len(m.matched)*100-max(0, m.moves-8)*25)
        return m.score

    def finish(self, won):
        if self.status != 'running':
            return
        if won and self.game == 'maze' and self.level < 3:
            self.total_score = self.score()+300
            self.status = 'next'
            self.play_button.configure(text='Келесі деңгей  →')
            return
        score = self.score() + (300 if won else 0)
        self.final_score = score
        self.status = 'won' if won else 'lost'
        self.app.store.record(self.game, score, self.elapsed, won)
        self.app.refresh_profile()
        self.play_button.configure(text='▶  Тағы ойнау')
        if self.app.store.data['settings']['sound']:
            try:
                import winsound
                winsound.PlaySound('SystemAsterisk', winsound.SND_ALIAS | winsound.SND_ASYNC)
            except RuntimeError:
                pass

    def burst(self, x, y, color):
        if not self.app.store.data['settings']['particles']:
            return
        for _ in range(16):
            a, v = random.uniform(0, math.tau), random.uniform(50, 180)
            self.particles.append([x, y, math.cos(a)*v, math.sin(a)*v, .6, color])

    def tick(self):
        self.job = None
        now = time.perf_counter()
        dt = min(.05, now-self.last_time)
        self.last_time = now
        self.t += dt
        if self.model and self.status == 'running':
            self.elapsed += dt
            self.timer += dt
            if self.game == 'maze':
                if self.timer >= .115:
                    self.timer = 0
                    directions = [('left', 'a', -1, 0), ('right', 'd', 1, 0), ('up', 'w', 0, -1), ('down', 's', 0, 1)]
                    pending = self.queued_direction
                    self.queued_direction = None
                    if pending is not None:
                        directions = [('', '', *pending)]
                    for arrow, letter, dx, dy in directions:
                        if pending is not None or arrow in self.keys or letter in self.keys:
                            self.from_pos = self.visual_pos
                            before = self.model.collected
                            self.model.move(dx, dy)
                            if self.model.collected > before:
                                x, y = self.model.pos
                                self.burst(82+x*35+17, 27+y*35+17, ACCENT)
                            if self.model.won:
                                self.finish(True)
                            break
                blend = min(1, dt*24)
                self.visual_pos = tuple(v+(p-v)*blend for v, p in zip(self.visual_pos, self.model.pos))
            elif self.game == 'snake':
                interval = max(.055, .15/self.speed-self.model.score*.000035)
                if self.timer >= interval:
                    self.timer %= interval
                    self.old_body = self.model.body[:]
                    before = self.model.score
                    self.model.step()
                    if before < self.model.score:
                        x, y = self.model.body[0]
                        self.burst(60+x*30+15, 15+y*26+13, CYAN)
                    if self.model.dead or self.model.won:
                        self.finish(self.model.won)
            elif self.game == 'breaker':
                if self.keys & {'left', 'a'}:
                    self.model.target -= 680*dt
                if self.keys & {'right', 'd'}:
                    self.model.target += 680*dt
                self.model.update(dt)
                self.trail.append(tuple(self.model.ball))
                self.trail = self.trail[-12:]
                if self.model.hit:
                    self.burst(*self.model.hit, PURPLE)
                if self.model.dead or self.model.won:
                    self.finish(self.model.won)
            elif self.game == 'memory' and self.mismatch > 0:
                self.mismatch -= dt
                if self.mismatch <= 0:
                    self.model.opened.clear()
        if self.status == 'running':
            for p in self.particles:
                p[0] += p[2]*dt
                p[1] += p[3]*dt
                p[3] += 180*dt
                p[4] -= dt
            self.particles = [p for p in self.particles if p[4] > 0]
        self.draw()
        self.update_stats()
        if self.app.current == 'game':
            self.job = self.after(16, self.tick)

    def update_stats(self):
        if not self.model:
            return
        m = self.model
        progress = f'{m.collected} / 3 кристалл' if self.game == 'maze' else (
            f'{len(m.body)} бөлік' if self.game == 'snake' else (
                f'{m.lives} өмір · {50-len(m.bricks)}/50' if self.game == 'breaker' else f'{len(m.matched)//2} / 8 жұп'))
        score = self.final_score if self.status in ('won', 'lost') else self.score()
        values = [str(score), f'{int(self.elapsed)//60:02}:{int(self.elapsed)%60:02}', progress,
                  str(self.app.store.data['best'].get(self.game, 0))]
        for widget, value in zip(self.stat_labels, values):
            if widget.cget('text') != value:
                widget.configure(text=value)

    def draw(self):
        c = self.canvas
        c.begin()
        if not self.model:
            return
        getattr(self, 'draw_'+self.game)(c)
        for x, y, vx, vy, life, color in self.particles:
            r = max(1, life*5)
            c.oval(x-r, y-r, x+r, y+r, fill=color, outline='')
        if self.status != 'running':
            c.rect(180, 142, 720, 368, fill='#101C2D', outline='#3D5066', width=2)
            titles = {'ready': 'ДАЙЫНСЫҢ БА?', 'paused': 'АЗДАП ДЕМАЛАЙЫҚ',
                      'won': 'ТАМАША НӘТИЖЕ!', 'lost': 'КЕЛЕСІДЕ СӘТТІ БОЛАДЫ!', 'next': 'ПОРТАЛ АШЫЛДЫ!'}
            c.text(450, 182, 'N A V I K A  /  A R C A D E', 11, GAMES[self.game][2], 'bold')
            c.text(450, 228, titles.get(self.status, ''), 25, TEXT, 'bold')
            detail = ('3 кристалды жинап, жасыл порталға жет.' if self.game == 'maze' else
                      'Қабырғаға соғылмай, энергия жина.' if self.game == 'snake' else
                      'Платформаны тінтуірмен немесе ← → арқылы басқар.' if self.game == 'breaker' else
                      '16 карточка ішіндегі 8 жұпты тап.')
            if self.status in ('won', 'lost'):
                detail = f'{self.final_score} ұпай  ·  Нәтиже сақталды'
            if self.status == 'next':
                detail = f'{self.level}-деңгей аяқталды. Келесі лабиринт дайын!'
            c.text(450, 278, detail, 14, MUTED)
            c.text(450, 328, 'Төмендегі батырманы немесе SPACE пернесін бас', 12, ACCENT)

    def draw_maze(self, c):
        m = self.model
        s, ox, oy = 35, 82, 27
        for y in range(m.h):
            for x in range(m.w):
                x1, y1 = ox+x*s, oy+y*s
                if m.grid[y][x]:
                    c.rect(x1+1, y1+1, x1+s-1, y1+s-1, fill='#21314A', outline='#293C56')
                else:
                    c.rect(x1, y1, x1+s, y1+s, fill='#101C2B', outline='')
        if self.hint_until > self.t:
            path = m.path()
            for x, y in path:
                cx, cy = ox+x*s+17.5, oy+y*s+17.5
                c.oval(cx-3, cy-3, cx+3, cy+3, fill='#658C48', outline='')
        ex, ey = ox+m.exit[0]*s+17.5, oy+m.exit[1]*s+17.5
        color = ACCENT if not m.gems else '#526343'
        pulse = math.sin(self.t*3)*3
        c.oval(ex-13-pulse, ey-13-pulse, ex+13+pulse, ey+13+pulse, outline=color, width=2)
        c.text(ex, ey, '↗', 19, color, 'bold')
        for x, y in m.gems:
            cx, cy = ox+x*s+17.5, oy+y*s+17.5+math.sin(self.t*3+x)*3
            c.poly(cx, cy-10, cx+7, cy, cx, cy+10, cx-7, cy, fill=CYAN, outline='#C0FAFF')
        x, y = self.visual_pos
        cx, cy = ox+x*s+17.5, oy+y*s+17.5
        c.oval(cx-16, cy-16, cx+16, cy+16, fill='#34492C', outline='')
        c.oval(cx-10, cy-10, cx+10, cy+10, fill=ACCENT, outline='#EDFFCC', width=2)
        c.oval(cx-3, cy-3, cx+3, cy+3, fill='#273D22', outline='')
        c.text(450, 497, 'КРИСТАЛЛ → КРИСТАЛЛ → КРИСТАЛЛ → ПОРТАЛ', 10, MUTED)

    def draw_snake(self, c):
        m = self.model
        sx, sy, ox, oy = 30, 26, 60, 15
        for x in range(m.w+1):
            c.line(ox+x*sx, oy, ox+x*sx, oy+m.h*sy, fill='#18283B')
        for y in range(m.h+1):
            c.line(ox, oy+y*sy, ox+m.w*sx, oy+y*sy, fill='#18283B')
        c.rect(ox-2, oy-2, ox+m.w*sx+2, oy+m.h*sy+2, outline='#39556B', width=2)
        if m.food:
            x, y = m.food
            cx, cy = ox+x*sx+15, oy+y*sy+13
            r = 8+math.sin(self.t*5)*2
            c.oval(cx-15, cy-15, cx+15, cy+15, fill='#173F4B', outline='')
            c.poly(cx, cy-r, cx+r, cy, cx, cy+r, cx-r, cy, fill=ORANGE, outline='')
        interval = max(.055, .15/self.speed-m.score*.000035)
        alpha = min(1, self.timer/interval) if self.status == 'running' else 1
        for i in range(len(m.body)-1, -1, -1):
            x, y = m.body[i]
            px, py = self.old_body[min(i, len(self.old_body)-1)]
            x, y = px+(x-px)*alpha, py+(y-py)*alpha
            cx, cy = ox+x*sx+15, oy+y*sy+13
            c.rect(cx-12, cy-10, cx+12, cy+10, fill=CYAN if i == 0 else '#368994', outline='')
            if i == 0:
                dx, dy = m.direction
                for e in (-1, 1):
                    ex, ey = cx+dx*6+dy*e*4, cy+dy*6+dx*e*4
                    c.oval(ex-2, ey-2, ex+2, ey+2, fill=BG, outline='')
        c.text(450, 498, 'ЭНЕРГИЯ +100  ·  ҰЗЫНДЫҚ АРТҚАН САЙЫН ЖЫЛДАМДЫҚ ӨСЕДІ', 10, MUTED)

    def draw_breaker(self, c):
        c.grid_bg()
        m = self.model
        colors = [PURPLE, '#978BEF', CYAN, '#67BBAF', ACCENT]
        for x, y, w, h, row in m.bricks:
            c.rect(x, y, x+w, y+h, fill=colors[row], outline='')
            c.line(x+5, y+3, x+w-5, y+3, fill='#EBF2FF')
        for i, (x, y) in enumerate(self.trail):
            r = 2+i*.45
            c.oval(x-r, y-r, x+r, y+r, fill='#3B3866', outline='')
        x, y = m.ball
        c.oval(x-9, y-9, x+9, y+9, fill='#F3EFFF', outline=PURPLE, width=2)
        c.rect(m.paddle-64, 452, m.paddle+64, 466, fill=PURPLE, outline='')
        c.line(m.paddle-56, 453, m.paddle+56, 453, fill='#E7DEFF', width=2)
        c.line(0, 483, 900, 483, fill=LINE)
        c.text(450, 499, 'БЛОК +50  ·  БАРЛЫҒЫН ЖОЙ +300  ·  3 ӨМІР', 10, MUTED)

    def draw_memory(self, c):
        m = self.model
        names = ['FRAME', 'TABVIEW', 'SCROLL', 'RAISE', 'GRID', 'PAGES', 'MENU', 'APP']
        colors = [ACCENT, CYAN, PURPLE, ORANGE, RED, '#74A7FF', '#DBA7E6', '#6FD2AD']
        for i, value in enumerate(m.values):
            x, y = 140+(i % 4)*158, 30+(i//4)*116
            age = self.t-self.flip_times.get(i, -10)
            scale = abs(math.cos(min(1, age/.22)*math.pi)) if age < .22 else 1
            inset = (1-scale)*72
            shown = (i in m.opened or i in m.matched) and age > .11
            fill = '#26382B' if i in m.matched else '#263247' if shown else '#1B2940'
            c.rect(x+inset, y, x+144-inset, y+104, fill=fill,
                   outline=colors[value] if shown else '#354762', width=2)
            if scale > .4:
                if shown:
                    c.text(x+72, y+37, f'{value+1:02}', 24, colors[value], 'bold')
                    c.text(x+72, y+73, names[value], 11, TEXT, 'bold')
                else:
                    c.poly(x+72, y+27, x+94, y+51, x+72, y+77, x+50, y+51, fill='', outline='#4A6384', width=2)
                    c.text(x+72, y+52, 'N', 18, '#6984A8', 'bold')
        c.text(450, 505, f'{m.moves} ҚАДАМ  ·  ӘР ЖҰП +200  ·  ҚАТЕ ҚАДАМ −25', 10, MUTED)

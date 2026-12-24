"""Independent CTkFrame pages: dashboard, catalog, learning, quiz, results, settings."""
import customtkinter as ctk
from theme import *
from art import Artwork, GameCard
from models import GAMES
from content import LESSONS, QUESTIONS


class HomePage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.job = None
        self.phase = 0
        self.heading('СЕНІҢ ЖЕКЕ ОЙЫН КЕҢІСТІГІҢ', 'Жаңа деңгейге қадам бас.',
                     'Ойна. Зертте. Үйрен. Әр қадам — жаңа мүмкіндік.')
        scroll = ctk.CTkScrollableFrame(self, fg_color='transparent', corner_radius=0,
                                        scrollbar_button_color=LINE)
        scroll.pack(fill='both', expand=True)
        scroll.grid_columnconfigure((0, 1), weight=1, uniform='cards')
        hero = ctk.CTkFrame(scroll, fg_color='#1B3025', corner_radius=20, border_width=1, border_color='#395239')
        hero.grid(row=0, column=0, columnspan=2, sticky='ew', pady=(0, 18))
        hero.grid_columnconfigure(0, weight=5)
        hero.grid_columnconfigure(1, weight=4)
        words = ctk.CTkFrame(hero, fg_color='transparent')
        words.grid(row=0, column=0, sticky='nsew', padx=(25, 0), pady=24)
        label(words, 'БҮГІНГІ МИССИЯ  /  №08', 10, ACCENT, 'bold').pack(anchor='w')
        label(words, 'Өз жолыңды тап.', 30, weight='bold').pack(anchor='w', pady=(9, 3))
        label(words, 'Лабиринттен шығатын жол бар.\nАлғашқы қадамыңды жаса.', 14, '#B1C4AD', justify='left').pack(anchor='w')
        button(words, 'Миссияны бастау    ↗', lambda: app.open_game('maze'), True, width=205).pack(anchor='w', pady=(19, 0))
        self.hero_art = Artwork(hero, 'hero', height=205, bg='#1B3025')
        self.hero_art.grid(row=0, column=1, sticky='nsew', padx=12, pady=15)
        strip = ctk.CTkFrame(scroll, fg_color='transparent')
        strip.grid(row=1, column=0, columnspan=2, sticky='ew', pady=(0, 20))
        self.metrics = []
        for title in ('ОЙЫН', 'ЖИНАЛҒАН ҰПАЙ', 'ОҚЫЛҒАН САБАҚ'):
            box = panel(strip)
            box.pack(side='left', fill='x', expand=True, padx=(0, 10))
            val = label(box, '0', 24, weight='bold')
            val.pack(anchor='w', padx=18, pady=(11, 0))
            label(box, title, 10, MUTED, 'bold').pack(anchor='w', padx=18, pady=(0, 12))
            self.metrics.append(val)
        line = ctk.CTkFrame(scroll, fg_color='transparent')
        line.grid(row=2, column=0, columnspan=2, sticky='ew', pady=(0, 10))
        label(line, 'Ойынға дайынсың ба?', 21, weight='bold').pack(side='left')
        button(line, 'Барлық ойындар  →', lambda: app.show_page('catalog'), width=170, height=33).pack(side='right')
        for i, key in enumerate(GAMES):
            GameCard(scroll, app, key, compact=True).grid(row=3+i//2, column=i % 2, sticky='nsew', padx=(0, 10), pady=(0, 12))

    def animate(self):
        self.job = None
        self.phase += .035
        self.hero_art.draw(self.phase)
        if self.app.current == 'home':
            self.job = self.after(33, self.animate)

    def on_show(self):
        d = self.app.store.data
        for widget, value in zip(self.metrics, ['4', f'{sum(h["score"] for h in d["history"]):,}', f'{len(d["lessons"])} / 5']):
            widget.configure(text=value)
        if self.job is None:
            self.animate()

    def on_hide(self):
        if self.job is not None:
            self.after_cancel(self.job)
            self.job = None


class CatalogPage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.heading('ОЙЫН КІТАПХАНАСЫ', 'Бір платформа. Төрт әлем.',
                     'Бағытыңды таңда. Әр ойын — жаңа дағды.')
        top = ctk.CTkFrame(self, fg_color='transparent')
        top.pack(fill='x', pady=(0, 14))
        self.filter = ctk.CTkSegmentedButton(top, values=['Барлығы', 'Қозғалыс', 'Логика'],
                                             command=self.apply_filter, selected_color=LINE,
                                             selected_hover_color=LINE, unselected_color=SIDE,
                                             unselected_hover_color=CARD, font=font(13), height=36)
        self.filter.pack(side='left')
        self.filter.set('Барлығы')
        button(top, 'Ойынды жалғастыру  →', app.resume_game, width=205, height=36).pack(side='right')
        self.scroll = ctk.CTkScrollableFrame(self, fg_color='transparent', scrollbar_button_color=LINE)
        self.scroll.pack(fill='both', expand=True)
        self.scroll.grid_columnconfigure((0, 1), weight=1, uniform='cards')
        self.cards = {key: GameCard(self.scroll, app, key) for key in GAMES}
        self.apply_filter('Барлығы')

    def apply_filter(self, mode):
        for card in self.cards.values():
            card.grid_forget()
        keys = list(GAMES) if mode == 'Барлығы' else ['snake', 'breaker'] if mode == 'Қозғалыс' else ['maze', 'memory']
        for i, key in enumerate(keys):
            self.cards[key].grid(row=i//2, column=i % 2, sticky='nsew', padx=(0, 12), pady=(0, 14))


class LessonsPage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.heading('№08 ДӘРІС  /  ОҚУ СТУДИЯСЫ', 'Ойынның артындағы логика.',
                     'Frame, Tabview, ScrollableFrame және беттер арасындағы навигация.')
        body = ctk.CTkFrame(self, fg_color='transparent')
        body.pack(fill='both', expand=True)
        body.grid_columnconfigure(1, weight=1)
        body.grid_rowconfigure(0, weight=1)
        left = panel(body, width=205)
        left.grid(row=0, column=0, sticky='ns', padx=(0, 16))
        label(left, 'ОҚУ ЖОЛЫ', 11, MUTED, 'bold').pack(anchor='w', padx=16, pady=18)
        self.buttons = []
        for i, lesson in enumerate(LESSONS):
            b = button(left, f'{lesson[1]}   {lesson[0]}', lambda n=i: self.select(n),
                       anchor='w', font=font(12), width=190, height=47)
            b.pack(fill='x', padx=9, pady=4)
            self.buttons.append(b)
        button(left, 'Білімді тексеру  ↗', lambda: app.show_page('quiz'), True, width=180).pack(side='bottom', padx=12, pady=14)
        self.tabs = ctk.CTkTabview(body, fg_color=PANEL, corner_radius=16,
                                  segmented_button_selected_color=LINE,
                                  segmented_button_selected_hover_color=LINE,
                                  segmented_button_unselected_color=SIDE,
                                  text_color=TEXT)
        self.tabs.grid(row=0, column=1, sticky='nsew')
        for name in ('Теория', 'Код мысалы', 'Практика'):
            self.tabs.add(name)
        self.select(0)

    def select(self, i):
        self.selected = i
        lesson = LESSONS[i]
        for n, b in enumerate(self.buttons):
            b.configure(fg_color=LINE if n == i else PANEL, text_color=ACCENT if n == i else TEXT)
        for name in ('Теория', 'Код мысалы', 'Практика'):
            tab = self.tabs.tab(name)
            for child in tab.winfo_children():
                child.destroy()
        theory = ctk.CTkScrollableFrame(self.tabs.tab('Теория'), fg_color='transparent', scrollbar_button_color=LINE)
        theory.pack(fill='both', expand=True)
        label(theory, f'САБАҚ {lesson[1]}  /  05', 11, ACCENT, 'bold').pack(anchor='w', padx=14, pady=(18, 8))
        title = label(theory, lesson[2], 22, weight='bold', justify='left', anchor='w')
        title.pack(fill='x', padx=14, pady=(0, 18))
        text = label(theory, lesson[3], 15, MUTED, justify='left', anchor='w')
        text.pack(fill='x', padx=14, pady=(0, 20))
        theory.bind('<Configure>', lambda e: (text.configure(wraplength=max(200, e.width-45)), title.configure(wraplength=max(200, e.width-45))))
        self.read_button = button(theory, '✓  Сабақты аяқтау', self.mark_read, True, width=210)
        self.read_button.pack(anchor='w', padx=14, pady=10)
        code = ctk.CTkTextbox(self.tabs.tab('Код мысалы'), fg_color='#0E1725', corner_radius=12,
                              font=font(14, family='Consolas'), text_color=CYAN, wrap='none')
        code.pack(fill='both', expand=True, padx=10, pady=15)
        code.insert('1.0', '# Python / CustomTkinter\n\n'+lesson[4])
        code.configure(state='disabled')
        practice = ctk.CTkScrollableFrame(self.tabs.tab('Практика'), fg_color='transparent')
        practice.pack(fill='both', expand=True)
        label(practice, 'ӨЗІҢ ТЕКСЕРІП КӨР', 11, ORANGE, 'bold').pack(anchor='w', padx=14, pady=22)
        task = label(practice, lesson[5], 17, TEXT, justify='left', anchor='w', wraplength=440)
        task.pack(fill='x', padx=14)
        practice.bind('<Configure>', lambda e: task.configure(wraplength=max(200, e.width-45)))
        button(practice, 'Ойындар бөліміне  →', lambda: self.app.show_page('catalog'), True, width=210).pack(anchor='w', padx=14, pady=25)
        self.tabs.set('Теория')
        self.sync_read()

    def mark_read(self):
        if self.selected not in self.app.store.data['lessons']:
            self.app.store.data['lessons'].append(self.selected)
            self.app.store.save()
        self.sync_read()
        self.app.refresh_profile()

    def sync_read(self):
        done = self.selected in self.app.store.data['lessons']
        self.read_button.configure(text='✓  Сабақ аяқталды' if done else '✓  Сабақты аяқтау')


class QuizPage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.heading('БІЛІМ ЧЕЛЛЕНДЖІ', 'Білгеніңді бекіт.', '10 сұрақ · әр дұрыс жауапқа 100 ұпай · шектеусіз уақыт')
        self.box = panel(self)
        self.box.pack(fill='both', expand=True)
        self.progress = ctk.CTkProgressBar(self.box, progress_color=ACCENT, fg_color=LINE, height=5)
        self.progress.pack(fill='x', padx=30, pady=(30, 20))
        self.content = ctk.CTkScrollableFrame(self.box, fg_color='transparent', scrollbar_button_color=LINE)
        self.content.pack(fill='both', expand=True, padx=20, pady=(0, 20))
        self.reset()

    def reset(self):
        import time
        self.started = time.perf_counter()
        self.index = 0
        self.correct = 0
        self.render()

    def render(self):
        self.content.unbind('<Configure>')
        for w in self.content.winfo_children():
            w.destroy()
        self.answered = False
        self.progress.set(self.index/len(QUESTIONS))
        if self.index == len(QUESTIONS):
            import time
            self.app.store.record('quiz', self.correct*100, time.perf_counter()-self.started, self.correct >= 7)
            self.app.refresh_profile()
            label(self.content, 'БІЛІМ ТЕСТІ АЯҚТАЛДЫ', 12, ACCENT, 'bold').pack(pady=(40, 15))
            label(self.content, f'{self.correct} / 10', 60, weight='bold').pack()
            label(self.content, f'{self.correct*100} ұпай  ·  Нәтиже сақталды', 16, MUTED).pack(pady=15)
            button(self.content, 'Тағы бір рет', self.reset, True, width=240).pack(pady=10)
            button(self.content, 'Нәтижелерге өту  →', lambda: self.app.show_page('results'), width=240).pack(pady=5)
            return
        question, options, correct, explanation = QUESTIONS[self.index]
        label(self.content, f'СҰРАҚ {self.index+1:02} / 10', 12, ACCENT, 'bold').pack(anchor='w', padx=10, pady=(12, 15))
        title = label(self.content, question, 23, weight='bold', wraplength=700, justify='left', anchor='w')
        title.pack(fill='x', padx=10, pady=(0, 25))
        self.answer_buttons = []
        for i, answer in enumerate(options):
            b = button(self.content, f'{"ABCD"[i]}    {answer}', lambda n=i: self.answer(n),
                       height=54, anchor='w', font=font(15))
            b.pack(fill='x', padx=10, pady=5)
            self.answer_buttons.append(b)
        self.feedback = label(self.content, '', 14, MUTED, wraplength=700, justify='left', anchor='w')
        self.feedback.pack(fill='x', padx=10, pady=(15, 8))
        self.content.bind('<Configure>', lambda e: (title.configure(wraplength=max(300, e.width-35)), self.feedback.configure(wraplength=max(300, e.width-35))))
        self.next_button = button(self.content, 'Келесі сұрақ  →', self.next_question, True, width=210, state='disabled')
        self.next_button.pack(anchor='e', padx=10, pady=10)

    def answer(self, index):
        if self.answered:
            return
        self.answered = True
        correct = QUESTIONS[self.index][2]
        if index == correct:
            self.correct += 1
        for i, b in enumerate(self.answer_buttons):
            b.configure(state='disabled', fg_color='#29492F' if i == correct else '#492A3B' if i == index else CARD,
                        text_color_disabled=ACCENT if i == correct else RED if i == index else MUTED)
        self.feedback.configure(text=('✓ Дұрыс!  ' if index == correct else 'Түсіндірме:  ')+QUESTIONS[self.index][3],
                                text_color=ACCENT if index == correct else ORANGE)
        self.next_button.configure(state='normal', text='Нәтижені көру  →' if self.index == 9 else 'Келесі сұрақ  →')

    def next_question(self):
        if self.answered:
            self.index += 1
            self.render()


class ResultsPage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.heading('ЖЕКЕ ПРОГРЕСС', 'Кішкентай қадам. Үлкен нәтиже.',
                     'Сенің рекордтарың, жетістіктерің және ойын тарихың осы жерде.')
        self.scroll = ctk.CTkScrollableFrame(self, fg_color='transparent', scrollbar_button_color=LINE)
        self.scroll.pack(fill='both', expand=True)

    def on_show(self):
        for child in self.scroll.winfo_children():
            child.destroy()
        d = self.app.store.data
        summary = ctk.CTkFrame(self.scroll, fg_color='transparent')
        summary.pack(fill='x')
        for value, title, color in [(len(d['history']), 'ОЙНАЛҒАН СЕССИЯ', CYAN),
                                     (sum(h['won'] for h in d['history']), 'ЖЕҢІС', ACCENT),
                                     (len(d['lessons']), 'АЯҚТАЛҒАН САБАҚ', PURPLE)]:
            box = panel(summary)
            box.pack(side='left', fill='x', expand=True, padx=(0, 12), pady=(0, 18))
            label(box, str(value), 32, color, 'bold').pack(anchor='w', padx=20, pady=(15, 0))
            label(box, title, 10, MUTED, 'bold').pack(anchor='w', padx=20, pady=(0, 16))
        label(self.scroll, 'Жеке рекордтар', 21, weight='bold').pack(anchor='w', pady=(0, 10))
        for key, (name, _, color, *rest) in GAMES.items():
            row = panel(self.scroll)
            row.pack(fill='x', pady=4)
            label(row, name, 15, color, 'bold').pack(side='left', padx=18, pady=13)
            label(row, f'{d["best"].get(key, 0):,} ұпай', 17, weight='bold').pack(side='right', padx=18)
        label(self.scroll, 'Соңғы ойындар', 21, weight='bold').pack(anchor='w', pady=(24, 10))
        if not d['history']:
            empty = panel(self.scroll)
            empty.pack(fill='x')
            label(empty, 'Алғашқы рекорд сені күтіп тұр.', 18, weight='bold').pack(pady=(25, 6))
            label(empty, 'Ойынды немесе білім тестін аяқта — нәтиже осында шығады.', 13, MUTED).pack()
            button(empty, 'Ойын таңдау  ↗', lambda: self.app.show_page('catalog'), True, width=200).pack(pady=22)
        for h in d['history'][:30]:
            row = ctk.CTkFrame(self.scroll, fg_color=PANEL, corner_radius=10)
            row.pack(fill='x', pady=3)
            name = 'Білім тесті' if h['game'] == 'quiz' else GAMES.get(h['game'], ('Ойын',))[0]
            label(row, name, 14, weight='bold').pack(side='left', padx=16, pady=12)
            label(row, f'{h["score"]} ұпай', 14, ACCENT).pack(side='right', padx=16)
            label(row, f'{h["date"]}  ·  {h["seconds"]} с  ·  '+('Жеңіс' if h['won'] else 'Аяқталды'), 11, MUTED).pack(side='right', padx=10)


class SettingsPage(Page):
    def __init__(self, master, app):
        super().__init__(master, app)
        self.heading('ӨЗ ЫРҒАҒЫҢДЫ ТАҢДА', 'Саған ыңғайлы кеңістік.',
                     'Баптаулар автоматты сақталады. Қиындық жаңа ойында қолданылады.')
        self.scroll = ctk.CTkScrollableFrame(self, fg_color='transparent', scrollbar_button_color=LINE)
        self.scroll.pack(fill='both', expand=True)
        box = panel(self.scroll)
        box.pack(fill='x', pady=(0, 14))
        label(box, 'Ойын қиындығы', 20, weight='bold').pack(anchor='w', padx=24, pady=(22, 5))
        label(box, 'Жылан мен арканоидтың қозғалыс жылдамдығын өзгертеді.', 13, MUTED).pack(anchor='w', padx=24)
        segment = ctk.CTkSegmentedButton(box, values=['Жеңіл', 'Қалыпты', 'Қиын'], font=font(14), height=40,
                                         selected_color='#365333', selected_hover_color='#45623D',
                                         command=lambda v: self.save('difficulty', v))
        segment.pack(anchor='w', padx=24, pady=(18, 24))
        segment.set(app.store.data['settings']['difficulty'])
        for title, description, key in [('Бөлшектер анимациясы', 'Кристалл, доп және жұп табылғандағы жарқылдар.', 'particles'),
                                        ('Жеңіс дыбысы', 'Ойын аяқталғандағы қысқа жүйелік дыбыс.', 'sound')]:
            row = panel(self.scroll)
            row.pack(fill='x', pady=(0, 14))
            var = ctk.BooleanVar(value=app.store.data['settings'][key])
            switch = ctk.CTkSwitch(row, text='', variable=var, width=50, progress_color=ACCENT,
                                   command=lambda k=key, v=var: self.save(k, v.get()))
            switch.pack(side='right', padx=24)
            label(row, title, 18, weight='bold').pack(anchor='w', padx=24, pady=(20, 4))
            label(row, description, 13, MUTED).pack(anchor='w', padx=24, pady=(0, 22))
        about = panel(self.scroll)
        about.pack(fill='x', pady=(4, 14))
        label(about, 'NAVIKA  /  PLAY & LEARN', 17, ACCENT, 'bold').pack(anchor='w', padx=24, pady=(22, 10))
        label(about, '№8 дәріс негізіндегі көпбетті оқу және ойын платформасы.\n\n6 негізгі бөлім  ·  4 ойын  ·  5 сабақ  ·  10 тест сұрағы\n\nPython + CustomTkinter + Canvas\nFrame · Tabview · ScrollableFrame · tkraise()', 14, MUTED, justify='left').pack(anchor='w', padx=24, pady=(0, 24))
        self.saved = label(self.scroll, '✓  Барлық баптау осы құрылғыда сақталады.', 12, ACCENT)
        self.saved.pack(anchor='w', pady=12)

    def save(self, key, value):
        self.app.store.data['settings'][key] = value
        self.app.store.save()
        self.saved.configure(text='✓  Баптау сақталды.' if not self.app.store.error else 'Сақтау мүмкін болмады: қалтаға жазу рұқсатын тексеріңіз.')

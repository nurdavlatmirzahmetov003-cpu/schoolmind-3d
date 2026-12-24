"""Жеңіл Canvas графикасы: градиент және қалқитын оқу құралдары."""

import math
import random
import tkinter as tk


def blend(first, second, fraction):
    """Екі HEX түстің арасындағы түсті есептейді."""
    fraction = max(0.0, min(1.0, fraction))
    a = [int(first[index:index + 2], 16) for index in (1, 3, 5)]
    b = [int(second[index:index + 2], 16) for index in (1, 3, 5)]
    return "#" + "".join(f"{round(x + (y - x) * fraction):02x}" for x, y in zip(a, b))


def paint_gradient(canvas, width, height, stops, tag="gradient"):
    """Canvas-қа бірнеше түсті тік градиентті салады."""
    canvas.delete(tag)
    if width < 2 or height < 2:
        return
    steps = max(1, height // 4)
    for step in range(steps + 1):
        t = step / steps
        segment = min(int(t * (len(stops) - 1)), len(stops) - 2)
        local = t * (len(stops) - 1) - segment
        color = blend(stops[segment], stops[segment + 1], local)
        y0 = round(step * height / steps)
        y1 = round((step + 1) * height / steps) + 1
        canvas.create_rectangle(0, y0, width + 1, y1, fill=color, outline="",
                                tags=tag)
    canvas.tag_lower(tag)


def paint_rounded_gradient(canvas, width, height, stops, radius=18, background="#FFFFFF",
                           tag="gradient"):
    """Бұрыштары дөңгелек көлденең-тік градиент: жолдар бұрышта ішке қарай қысқарады."""
    canvas.delete(tag)
    if width < 2 or height < 2:
        return
    canvas.configure(background=background)
    radius = max(0, min(radius, height / 2, width / 2))
    rows = max(1, int(height))
    for y in range(0, rows, 2):
        t = y / max(rows - 1, 1)
        segment = min(int(t * (len(stops) - 1)), len(stops) - 2)
        local = t * (len(stops) - 1) - segment
        color = blend(stops[segment], stops[segment + 1], local)
        # бұрыш аймағында жолдың басы мен соңын шеңбер бойымен ішке жылжытамыз
        centre = y + 1
        if centre < radius:
            dy = radius - centre
        elif centre > height - radius:
            dy = centre - (height - radius)
        else:
            dy = 0
        inset = radius - math.sqrt(max(radius * radius - dy * dy, 0)) if dy else 0
        canvas.create_rectangle(inset, y, width - inset, y + 2, fill=color, outline="",
                                tags=tag)
    canvas.tag_lower(tag)


def _heading_font():
    try:
        from utils.design import heading_family
        return heading_family()
    except Exception:
        return "Segoe UI"


class FloatingStudyBackground(tk.Canvas):
    """Кіру бетінде кітап пен қалам бейнелерін баяу қозғалтады."""

    ITEMS = (
        ("book", .66, .18, 48, -.18, .4, "#806EE8"),
        ("pen", .86, .16, 58, .32, 1.5, "#F490B5"),
        ("book", .83, .71, 72, .14, 2.2, "#75B8EF"),
        ("pen", .66, .81, 58, -.50, 3.2, "#806EE8"),
        ("book", .95, .45, 43, .28, 4.4, "#F6AD75"),
        ("pen", .55, .08, 38, -.35, 5.1, "#75B8EF"),
    )

    def __init__(self, master):
        super().__init__(master, highlightthickness=0, bd=0, background="#EEF1FF")
        self.phase = 0.0
        self._job = None
        self.bind("<Configure>", self._on_resize)
        self.bind("<Destroy>", self._on_destroy)
        self._tick()

    def _on_resize(self, _event=None):
        width, height = self.winfo_width(), self.winfo_height()
        paint_gradient(self, width, height,
                       ("#E3F2FF", "#EEE9FF", "#FFE6F1"))
        self.delete("decor")
        # Жеңіл нүктелі тор фонға тереңдік береді, негізгі мәтінге кедергі жасамайды.
        for column in range(10):
            for row in range(7):
                x = width * (.59 + column * .043)
                y = height * (.08 + row * .09)
                if (column + row) % 3 == 0:
                    self.create_oval(x-1.5, y-1.5, x+1.5, y+1.5,
                                     fill="#D6D9F2", outline="", tags="decor")
        for x, y, radius, color in (
            (.80, .48, 210, "#DCE5FD"),
            (.80, .48, 165, "#E2F0FF"),
            (.80, .48, 120, "#EAE4FF"),
            (.14, .08, 120, "#DDEEFF"),
            (.99, .99, 170, "#F9DCEB"),
        ):
            cx, cy = x * width, y * height
            self.create_oval(cx-radius, cy-radius, cx+radius, cy+radius,
                             fill=color, outline="", tags="decor")
        self.create_arc(width*.56, height*.13, width*.99, height*.83,
                        start=25, extent=265, style=tk.ARC, outline="#BFC9EF",
                        width=2, dash=(3, 9), tags="decor")
        self.create_arc(width*.62, height*.20, width*.98, height*.77,
                        start=190, extent=185, style=tk.ARC, outline="#FFFFFF",
                        width=2, dash=(2, 9), tags="decor")
        for nx, ny, size in ((.60, .24, 8), (.95, .67, 10), (.69, .91, 7)):
            cx, cy = width*nx, height*ny
            self.create_line(cx-size, cy, cx+size, cy, fill="#FFFFFF",
                             width=2, tags="decor")
            self.create_line(cx, cy-size, cx, cy+size, fill="#FFFFFF",
                             width=2, tags="decor")
        self.create_text(width * .78, height * .47,
                         text="Оқуға шабыт\nәр күннен басталады",
                         font=("Segoe UI", 22, "bold"), fill="#34436F",
                         width=280, justify="center", tags="decor")
        self.create_text(width * .78, height * .60,
                         text="Жоспарла  •  Үйрен  •  Өс",
                         font=("Segoe UI", 11), fill="#6C7398", tags="decor")
        self.tag_raise("decor", "gradient")
        self._draw_floating()

    @staticmethod
    def _rotate(points, x, y, angle):
        cosine, sine = math.cos(angle), math.sin(angle)
        result = []
        for px, py in points:
            result.extend((x + px*cosine - py*sine, y + px*sine + py*cosine))
        return result

    def _book(self, x, y, size, angle, color):
        w, h = size * .72, size
        self.create_polygon(self._rotate(((-w/2+4, -h/2+6), (w/2+4, -h/2+6),
                                           (w/2+4, h/2+6), (-w/2+4, h/2+6)), x, y, angle),
                            fill="#D3D6ED", outline="", tags="float")
        self.create_polygon(self._rotate(((-w/2, -h/2), (w/2, -h/2),
                                           (w/2, h/2), (-w/2, h/2)), x, y, angle),
                            fill=color, outline="#FFFFFF", width=2, tags="float")
        self.create_polygon(self._rotate(((-w/2, -h/2), (-w/2+8, -h/2),
                                           (-w/2+8, h/2), (-w/2, h/2)), x, y, angle),
                            fill=blend(color, "#FFFFFF", .35), outline="", tags="float")
        for line_y in (-h*.12, h*.03, h*.18):
            points = self._rotate(((-w*.17, line_y), (w*.30, line_y)), x, y, angle)
            self.create_line(*points, fill="#FFFFFF", width=2, tags="float")

    def _pen(self, x, y, size, angle, color):
        w, h = size * .17, size
        self.create_polygon(self._rotate(((-w, -h*.42), (w, -h*.42),
                                           (w, h*.28), (-w, h*.28)), x+3, y+4, angle),
                            fill="#D8D3E8", outline="", tags="float")
        self.create_polygon(self._rotate(((-w, -h*.42), (w, -h*.42),
                                           (w, h*.28), (-w, h*.28)), x, y, angle),
                            fill=color, outline="#FFFFFF", width=2, tags="float")
        self.create_polygon(self._rotate(((-w, h*.28), (w, h*.28),
                                           (0, h*.48)), x, y, angle),
                            fill="#EEC68E", outline="", tags="float")
        self.create_polygon(self._rotate(((-w*.35, h*.41), (w*.35, h*.41),
                                           (0, h*.50)), x, y, angle),
                            fill="#34436F", outline="", tags="float")
        self.create_line(*self._rotate(((-w*.7, -h*.25), (-w*.7, h*.13)), x, y, angle),
                         fill="#FFFFFF", width=2, tags="float")

    def _draw_floating(self):
        if not self.winfo_exists():
            return
        self.delete("float")
        width, height = self.winfo_width(), self.winfo_height()
        for index, (kind, nx, ny, size, angle, offset, color) in enumerate(self.ITEMS):
            bob = math.sin(self.phase + offset)
            x = nx * width + math.cos(self.phase*.65 + offset) * 8
            y = ny * height + bob * 11
            tilt = angle + math.sin(self.phase*.7 + index) * .09
            (self._book if kind == "book" else self._pen)(x, y, size, tilt, color)
        for index, (nx, ny) in enumerate(((.60, .36), (.93, .27), (.61, .65), (.91, .87))):
            x, y = nx*width, ny*height + math.sin(self.phase + index)*5
            radius = 2.5 + (math.sin(self.phase*1.5 + index) + 1)*1.2
            self.create_oval(x-radius, y-radius, x+radius, y+radius,
                             fill="#FFFFFF", outline="", tags="float")

    def _tick(self):
        if not self.winfo_exists():
            return
        self.phase += .045
        self._draw_floating()
        self._job = self.after(50, self._tick)

    def _on_destroy(self, event):
        if event.widget is self and self._job is not None:
            try:
                self.after_cancel(self._job)
            except tk.TclError:
                pass
            self._job = None


EMOJI_FONT = "Segoe UI Emoji"


def ease_out(t):
    """Анимацияның соңына қарай баяулайтын қисығы (0..1 → 0..1)."""
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def rounded_points(x0, y0, x1, y1, radius):
    """smooth=True polygon үшін дөңгелек бұрышты тіктөртбұрыш нүктелері."""
    r = max(0, min(radius, (x1 - x0) / 2, (y1 - y0) / 2))
    return (x0 + r, y0, x0 + r, y0, x1 - r, y0, x1 - r, y0, x1, y0, x1, y0 + r,
            x1, y0 + r, x1, y1 - r, x1, y1 - r, x1, y1, x1 - r, y1, x1 - r, y1,
            x0 + r, y1, x0 + r, y1, x0, y1, x0, y1 - r, x0, y1 - r, x0, y0 + r,
            x0, y0 + r, x0, y0)


class LoginScene(FloatingStudyBackground):
    """Кіру бетінің тірі фоны: қалқымалы эмодзилер, орбита, импульс және конфетти.

    Карточка (CTkFrame) сахнаның үстіне қойылады; оның көлеңкесі, жарқыраған
    жиегі және 🎓 белгісі Canvas-та салынып, әр кадрда карточкаға ілесіп жүреді.
    """

    STOPS = ("#DDEEFF", "#ECE6FF", "#FFE3EF")
    CARD_COLOR = "#FBFAFF"
    QUOTES = (
        "Оқуға шабыт\nәр күннен басталады",
        "Білім — болашақтың\nкілті 🔑",
        "Бүгін үйрен,\nертең жарқыра ✨",
        "Кішкентай қадам —\nүлкен жеңіс 🚀",
        "Армандай біл,\nеңбекпен жет 💪",
    )
    DRIFT_EMOJIS = ("🎓", "📚", "✏", "💡", "⭐", "🚀", "🧠", "📐", "🎯", "📝",
                    "🔬", "🌟", "🎨", "💻", "📖", "🏆")
    PASTELS = ("#B7A9F2", "#93C6F2", "#F4A7C3", "#F6C08F", "#8FD6C3", "#C3B2FF")
    BRIGHT = ("#7B68E8", "#F06292", "#4FA3F7", "#F5A04B", "#2BB596", "#B86BF0")
    ORBIT = (("📘", "#6F5BE3"), ("⭐", "#F0A23B"), ("💡", "#E3AE2F"), ("🎯", "#EC6F9B"),
             ("🧪", "#2BA88B"))
    SHIMMER = ("#7B68E8", "#B86BF0", "#F06292", "#4FA3F7", "#7B68E8")
    QUOTE_COLOR = "#34436F"
    QUOTE_FADE = "#ECE6FF"
    QUOTE_PERIOD = 150  # кадр (~6 секунд)

    def __init__(self, master, stats_text=""):
        tk.Canvas.__init__(self, master, highlightthickness=0, bd=0, background="#ECE9FF")
        self.phase = 0.0
        self.frame_no = 0
        self.stats_text = stats_text
        self.rng = random.Random()
        self._job = None
        self._built = False
        self._card = None
        self.size = (1, 1)
        self.hero = (0, 0, 1)
        self.blobs, self.pulses, self.arcs, self.orbiters = [], [], [], []
        self.drifters, self.bubbles, self.twinkles, self.particles = [], [], [], []
        self.quote_item = None
        self.quote_index = 0
        self.quote_frozen = False
        self.bind("<Configure>", self._on_resize)
        self.bind("<Destroy>", self._on_destroy)
        self._tick()

    # ------------------------- сахнаны құру -------------------------

    def _on_resize(self, _event=None):
        width, height = self.winfo_width(), self.winfo_height()
        if width < 50 or height < 50:
            return
        self.size = (width, height)
        rng = self.rng
        self.delete("all")
        paint_gradient(self, width, height, self.STOPS)

        self.blobs = []
        for nx, ny, radius, color, speed in (
            (.10, .08, 150, "#D6EAFF", .6), (.99, .99, 200, "#FAD6E8", .5),
            (.42, .97, 120, "#E4DBFF", .8), (.02, .80, 110, "#FFE6D6", .7),
            (.55, .02, 90, "#E9E2FF", .9),
        ):
            item = self.create_oval(0, 0, 0, 0, fill=color, outline="", tags="blob")
            self.blobs.append((item, nx * width, ny * height, radius, speed))

        cx, cy = width * .765, height * .47
        radius = min(width * .2, height * .33)
        self.hero = (cx, cy, radius)

        # нүктелі тор — оң жақ панельге тереңдік береді
        for column in range(11):
            for row in range(9):
                if (column + row) % 3 == 0:
                    x = width * (.56 + column * .042)
                    y = height * (.06 + row * .11)
                    self.create_oval(x - 1.5, y - 1.5, x + 1.5, y + 1.5,
                                     fill="#D3D6F2", outline="", tags="decor")

        self.pulses = []
        for index, (scale, color) in enumerate(((1.0, "#DCE5FD"), (.79, "#E3EEFF"),
                                                (.58, "#EEE6FF"))):
            item = self.create_oval(0, 0, 0, 0, fill=color, outline="", tags="decor")
            self.pulses.append((item, radius * scale, index))

        ring = radius * 1.1
        inner = radius * .9
        self.arcs = [
            self.create_arc(cx - ring, cy - ring, cx + ring, cy + ring, start=25, extent=265,
                            style=tk.ARC, outline="#BAC5EE", width=2, dash=(3, 9), tags="decor"),
            self.create_arc(cx - inner, cy - inner, cx + inner, cy + inner, start=190,
                            extent=185, style=tk.ARC, outline="#FFFFFF", width=2,
                            dash=(2, 9), tags="decor"),
        ]

        self.quote_item = self.create_text(
            cx, cy - 6, text=self.QUOTES[self.quote_index], font=(_heading_font(), 20, "bold"),
            fill=self.QUOTE_COLOR, width=300, justify="center", tags="herotext")
        self.create_text(cx, cy + radius * .45, text="📅 Жоспарла  •  📖 Үйрен  •  🌱 Өс",
                         font=("Segoe UI", 11), fill="#6C7398", tags="herotext")
        self.create_text(cx, cy + radius * .70, text="СТУДЕНТ МӘЛІМЕТТЕРІН БАСҚАРУ ЖҮЙЕСІ",
                         font=("Segoe UI", 9, "bold"), fill="#8A90B8", tags="herotext")

        if self.stats_text:
            chip_y = min(height - 26, cy + radius * 1.1 + 40)
            chip_w = len(self.stats_text) * 7.2 + 36
            self.create_polygon(rounded_points(cx - chip_w / 2, chip_y - 17, cx + chip_w / 2,
                                               chip_y + 17, 17),
                                smooth=True, fill="#FFFFFF", outline="#DCD3F7", tags="chip")
            self.create_text(cx, chip_y, text=self.stats_text, font=("Segoe UI", 11, "bold"),
                             fill="#5545B9", tags="chip")

        self.twinkles = []
        for index, (nx, ny) in enumerate(((.58, .22), (.96, .64), (.68, .92), (.93, .12),
                                          (.07, .93), (.47, .06), (.52, .55))):
            item = self.create_text(width * nx, height * ny, text="✦",
                                    font=("Segoe UI Symbol", 13 + index % 3 * 3),
                                    fill="#FFFFFF", tags="twinkle")
            self.twinkles.append(item)

        self.orbiters = [
            self.create_text(0, 0, text=emoji, font=(EMOJI_FONT, 19), fill=color, tags="orbit")
            for emoji, color in self.ORBIT
        ]

        self.drifters = []
        for index in range(18):
            x, y = rng.uniform(0, width), rng.uniform(0, height)
            item = self.create_text(
                x, y, text=self.DRIFT_EMOJIS[index % len(self.DRIFT_EMOJIS)],
                font=(EMOJI_FONT, rng.choice((13, 15, 17, 20, 24))),
                fill=rng.choice(self.PASTELS), tags="drift")
            self.drifters.append({"id": item, "x": x, "y": y, "speed": rng.uniform(.3, .85),
                                  "sway": rng.uniform(6, 18), "offset": rng.uniform(0, 6.3)})

        self.bubbles = []
        for _ in range(14):
            x, y, size = rng.uniform(0, width), rng.uniform(0, height), rng.uniform(2, 6)
            item = self.create_oval(0, 0, 0, 0, fill="#FFFFFF", outline="", tags="bubble")
            self.bubbles.append({"id": item, "x": x, "y": y, "r": size,
                                 "speed": rng.uniform(.4, 1.1), "offset": rng.uniform(0, 6.3)})

        self.particles = []
        self._built = True
        self._animate()
        self._draw_floating()
        self._layer()

    # ------------------------- карточка -------------------------

    def attach_card(self, frame, pad=20, radius=30):
        """CTkFrame-ды сахнаға «іледі»: көлеңке, жарқыраған жиек, 🎓 белгісі."""
        self._card = (frame, pad, radius)

    def card_box(self):
        if not self._card:
            return None
        frame, pad, _radius = self._card
        try:
            if not frame.winfo_exists():
                return None
            x, y = frame.winfo_x(), frame.winfo_y()
            width, height = frame.winfo_width(), frame.winfo_height()
        except tk.TclError:
            return None
        if width < 20:
            return None
        return x - pad, y - pad, x + width + pad, y + height + pad

    def _draw_card(self):
        self.delete("shadow", "card", "badge")
        box = self.card_box()
        if box is None:
            return
        x0, y0, x1, y1 = box
        radius = self._card[2]
        for layer in range(7, 0, -1):
            spread = layer * 3
            color = blend("#C7BDF0", "#E9E5FD", layer / 7)
            self.create_polygon(rounded_points(x0 - spread + 3, y0 - spread + 10,
                                               x1 + spread + 3, y1 + spread + 12,
                                               radius + spread),
                                smooth=True, fill=color, outline="", tags="shadow")
        self.create_polygon(rounded_points(x0, y0, x1, y1, radius), smooth=True,
                            fill=self.CARD_COLOR, outline="#DAD1F7", width=2, tags="card")

        # жоғарғы жиектегі «жарқыл» — түстер баяу жылжиды
        segments = 36
        left, right = x0 + radius, x1 - radius
        for index in range(segments):
            t = (index / segments + self.phase * .08) % 1.0
            position = t * (len(self.SHIMMER) - 1)
            base = min(int(position), len(self.SHIMMER) - 2)
            color = blend(self.SHIMMER[base], self.SHIMMER[base + 1], position - base)
            sx = left + (right - left) * index / segments
            ex = left + (right - left) * (index + 1) / segments
            self.create_line(sx, y0 + 7, ex + 1, y0 + 7, fill=color, width=4,
                             capstyle=tk.ROUND, tags="card")

        # 🎓 белгісі карточканың үстінде қалқып тұрады (орын болса)
        bob = math.sin(self.phase * 2.1) * 4
        bx, by = (x0 + x1) / 2, y0 - 42 + bob
        if by - 34 > 4:
            glow = 36 + math.sin(self.phase * 2.1) * 2
            self.create_oval(bx - glow, by - glow, bx + glow, by + glow,
                             fill="#E2D9FF", outline="", tags="badge")
            self.create_oval(bx - 28, by - 28, bx + 28, by + 28, fill="#7B68E8",
                             outline="#FFFFFF", width=3, tags="badge")
            self.create_text(bx, by + 1, text="🎓", font=(EMOJI_FONT, 22), fill="#FFFFFF",
                             tags="badge")
            for index in range(3):
                angle = self.phase * 1.6 + index * 2.094
                sx = bx + math.cos(angle) * 46
                sy = by + math.sin(angle) * 20
                self.create_text(sx, sy, text="✦", font=("Segoe UI Symbol", 9),
                                 fill=self.BRIGHT[index], tags="badge")

    # ------------------------- анимация -------------------------

    def _layer(self):
        for tag in ("blob", "decor", "drift", "bubble", "float", "herotext", "orbit",
                    "twinkle", "chip", "shadow", "card", "badge", "particle"):
            self.tag_raise(tag)

    def _animate(self):
        width, height = self.size
        cx, cy, radius = self.hero
        phase = self.phase

        for item, x, y, size, speed in self.blobs:
            dx = math.sin(phase * speed * .5) * 20
            dy = math.cos(phase * speed * .4) * 15
            self.coords(item, x + dx - size, y + dy - size, x + dx + size, y + dy + size)

        for item, size, index in self.pulses:
            current = size + math.sin(phase * 1.3 + index * .9) * 6
            self.coords(item, cx - current, cy - current, cx + current, cy + current)

        if len(self.arcs) == 2:
            self.itemconfigure(self.arcs[0], start=(25 + phase * 14) % 360)
            self.itemconfigure(self.arcs[1], start=(190 - phase * 20) % 360)

        orbit = radius * 1.1
        for index, item in enumerate(self.orbiters):
            angle = phase * .5 + index * 2 * math.pi / len(self.orbiters)
            self.coords(item, cx + math.cos(angle) * orbit, cy + math.sin(angle) * orbit)

        for drifter in self.drifters:
            drifter["y"] -= drifter["speed"]
            if drifter["y"] < -30:
                drifter["y"] = height + 30
                drifter["x"] = self.rng.uniform(0, width)
            x = drifter["x"] + math.sin(phase * .8 + drifter["offset"]) * drifter["sway"]
            self.coords(drifter["id"], x, drifter["y"])

        for bubble in self.bubbles:
            bubble["y"] -= bubble["speed"]
            if bubble["y"] < -10:
                bubble["y"] = height + 10
                bubble["x"] = self.rng.uniform(0, width)
            x = bubble["x"] + math.sin(phase + bubble["offset"]) * 6
            size = bubble["r"] * (.8 + .2 * math.sin(phase * 2 + bubble["offset"]))
            self.coords(bubble["id"], x - size, bubble["y"] - size, x + size, bubble["y"] + size)

        for index, item in enumerate(self.twinkles):
            glow = (math.sin(phase * 2.2 + index * 1.3) + 1) / 2
            self.itemconfigure(item, fill=blend("#B9AEF0", "#FFFFFF", glow))

        self._animate_quote()
        self._draw_card()
        self._animate_particles()

    def _animate_quote(self):
        if self.quote_item is None or self.quote_frozen:
            return
        step = self.frame_no % self.QUOTE_PERIOD
        if step == 0 and self.frame_no:
            self.quote_index = (self.quote_index + 1) % len(self.QUOTES)
            self.itemconfigure(self.quote_item, text=self.QUOTES[self.quote_index])
        fade = 15
        if step < fade:
            color = blend(self.QUOTE_FADE, self.QUOTE_COLOR, step / fade)
        elif step >= self.QUOTE_PERIOD - fade:
            color = blend(self.QUOTE_COLOR, self.QUOTE_FADE,
                          (step - self.QUOTE_PERIOD + fade) / fade)
        else:
            color = self.QUOTE_COLOR
        self.itemconfigure(self.quote_item, fill=color)

    def burst(self, x, y, count=24, power=8.0):
        """Нүктеден эмодзи-конфетти шашыратады."""
        for _ in range(count):
            angle = self.rng.uniform(0, 2 * math.pi)
            speed = self.rng.uniform(power * .35, power)
            item = self.create_text(
                x, y, text=self.rng.choice(("🎉", "✨", "⭐", "🎊", "💜", "🌟", "📚", "🎓")),
                font=(EMOJI_FONT, self.rng.choice((13, 16, 20, 24))),
                fill=self.rng.choice(self.BRIGHT), tags="particle")
            self.particles.append({"id": item, "x": x, "y": y, "vx": math.cos(angle) * speed,
                                   "vy": math.sin(angle) * speed - 3,
                                   "life": self.rng.randint(24, 40)})

    def celebrate(self, message=None):
        """Сәтті кіргенде: орталықта хабарлама және конфетти жарылысы."""
        cx, cy, _radius = self.hero
        if message and self.quote_item is not None:
            self.quote_frozen = True
            self.itemconfigure(self.quote_item, text=message, fill=self.QUOTE_COLOR)
        self.burst(cx, cy, 34, 10)
        box = self.card_box()
        if box:
            x0, y0, x1, y1 = box
            for px, py in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                self.burst(px, py, 9, 7)

    def _animate_particles(self):
        alive = []
        for particle in self.particles:
            particle["life"] -= 1
            if particle["life"] <= 0:
                self.delete(particle["id"])
                continue
            particle["vy"] += .32
            particle["vx"] *= .985
            particle["x"] += particle["vx"]
            particle["y"] += particle["vy"]
            self.coords(particle["id"], particle["x"], particle["y"])
            alive.append(particle)
        self.particles = alive

    def _tick(self):
        try:
            if not self.winfo_exists():
                return
            self.phase += .045
            self.frame_no += 1
            if self._built:
                self._animate()
                self._draw_floating()
                self._layer()
            self._job = self.after(40, self._tick)
        except tk.TclError:
            self._job = None

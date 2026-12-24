"""Pure game rules and atomic local persistence; no GUI dependency."""
import json
import math
import random
from collections import deque
from datetime import datetime, timezone, timedelta
from pathlib import Path

GAMES = {
    'maze': ('Жол тап', 'Лабиринттің сырын аш', '#C5F56B', 'НАВИГАЦИЯ', 'Бағыттарды таңда, 3 кристалды жинап, порталға жет.'),
    'snake': ('Neon Snake', 'Ырғақты сезін', '#6EDDE7', 'РЕАКЦИЯ', 'Энергияны жина. Қабырға мен өз ізіңнен сақтан.'),
    'breaker': ('Orbit Breaker', 'Шекараны бұз', '#B5A1FF', 'ДӘЛДІК', 'Платформаны басқар да, барлық блокты жарып өт.'),
    'memory': ('Жады картасы', 'Жұптарды байланыстыра біл', '#FFB578', 'ЕСТЕ САҚТАУ', 'Карточкаларды ашып, бірдей ұғымдардың жұбын тап.'),
}


class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.data = {'history': [], 'best': {}, 'lessons': [],
                     'settings': {'difficulty': 'Қалыпты', 'particles': True, 'sound': False},
                     'last_game': 'maze'}
        self.error = ''
        try:
            saved = json.loads(self.path.read_text(encoding='utf-8'))
            if isinstance(saved, dict):
                for key in ('history', 'best', 'lessons', 'settings', 'last_game'):
                    if key in saved and isinstance(saved[key], type(self.data[key])):
                        if key == 'settings':
                            self.data[key].update(saved[key])
                        else:
                            self.data[key] = saved[key]
        except (OSError, ValueError, TypeError):
            pass

    def save(self):
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.path.with_suffix('.tmp')
            tmp.write_text(json.dumps(self.data, ensure_ascii=False, indent=2), encoding='utf-8')
            tmp.replace(self.path)
            self.error = ''
        except OSError as exc:
            self.error = str(exc)

    def record(self, game, score, seconds, won):
        score = max(0, int(score))
        self.data['best'][game] = max(score, self.data['best'].get(game, 0))
        self.data['history'].insert(0, {'game': game, 'score': score, 'seconds': round(seconds),
                                       'won': bool(won), 'date': datetime.now(timezone(timedelta(hours=5))).strftime('%d.%m.%Y %H:%M')})
        self.data['history'] = self.data['history'][:100]
        self.save()


class Maze:
    def __init__(self, level=1, rng=None):
        self.rng = rng or random.Random()
        self.level = level
        self.w, self.h = 21, 13
        self.grid = [[1] * self.w for _ in range(self.h)]
        self.grid[1][1] = 0
        stack = [(1, 1)]
        while stack:
            x, y = stack[-1]
            neighbors = [(x+dx, y+dy) for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2))
                         if 0 < x+dx < self.w-1 and 0 < y+dy < self.h-1 and self.grid[y+dy][x+dx]]
            if not neighbors:
                stack.pop()
                continue
            nx, ny = self.rng.choice(neighbors)
            self.grid[(ny+y)//2][(nx+x)//2] = self.grid[ny][nx] = 0
            stack.append((nx, ny))
        self.pos = (1, 1)
        self.exit = (self.w-2, self.h-2)
        cells = [(x, y) for y in range(1, self.h-1, 2) for x in range(1, self.w-1, 2)
                 if (x, y) not in (self.pos, self.exit)]
        self.gems = set(self.rng.sample(cells, 3))
        self.steps = 0
        self.collected = 0
        self.won = False

    def move(self, dx, dy):
        x, y = self.pos[0] + dx, self.pos[1] + dy
        if not (0 <= x < self.w and 0 <= y < self.h) or self.grid[y][x]:
            return False
        self.pos = (x, y)
        self.steps += 1
        if self.pos in self.gems:
            self.gems.remove(self.pos)
            self.collected += 1
        self.won = self.pos == self.exit and not self.gems
        return True

    def path(self, target=None):
        target = target or (min(self.gems, key=lambda p: abs(p[0]-self.pos[0])+abs(p[1]-self.pos[1])) if self.gems else self.exit)
        queue, seen = deque([self.pos]), {self.pos: None}
        while queue:
            x, y = queue.popleft()
            if (x, y) == target:
                path = []
                while (x, y) != self.pos:
                    path.append((x, y))
                    x, y = seen[(x, y)]
                return list(reversed(path))
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p = x+dx, y+dy
                if 0 <= p[0] < self.w and 0 <= p[1] < self.h and not self.grid[p[1]][p[0]] and p not in seen:
                    seen[p] = (x, y)
                    queue.append(p)
        return []


class Snake:
    w, h = 26, 18

    def __init__(self, rng=None):
        self.rng = rng or random.Random()
        self.body = [(9, 9), (8, 9), (7, 9), (6, 9)]
        self.direction = (1, 0)
        self.pending = (1, 0)
        self.turned = False
        self.score = 0
        self.dead = self.won = False
        self.food = self.spawn_food()

    def spawn_food(self):
        free = [(x, y) for x in range(self.w) for y in range(self.h) if (x, y) not in self.body]
        return self.rng.choice(free) if free else None

    def turn(self, dx, dy):
        if not self.turned and (dx, dy) != (-self.direction[0], -self.direction[1]):
            self.pending = (dx, dy)
            self.turned = True

    def step(self):
        if self.dead or self.won:
            return
        self.direction = self.pending
        self.turned = False
        head = self.body[0][0]+self.direction[0], self.body[0][1]+self.direction[1]
        eating = head == self.food
        if not (0 <= head[0] < self.w and 0 <= head[1] < self.h) or head in (self.body if eating else self.body[:-1]):
            self.dead = True
            return
        self.body.insert(0, head)
        if eating:
            self.score += 100
            self.food = self.spawn_food()
            self.won = self.food is None
        else:
            self.body.pop()


class Breaker:
    w, h = 900, 510

    def __init__(self, speed=1):
        self.speed = speed
        self.paddle = 450.0
        self.target = 450.0
        self.ball = [450.0, 430.0]
        self.velocity = [230.0*speed, -300.0*speed]
        self.bricks = [[55+c*80, 60+r*32, 72, 22, r] for r in range(5) for c in range(10)]
        self.score = 0
        self.lives = 3
        self.dead = self.won = False
        self.serving = 0.8
        self.hit = None

    def update(self, dt):
        if self.dead or self.won:
            return
        self.hit = None
        self.paddle += (max(65, min(835, self.target))-self.paddle)*min(1, dt*16)
        if self.serving > 0:
            self.serving -= dt
            self.ball = [self.paddle, 430.0]
            return
        # Small substeps keep the ball from passing through thin blocks.
        count = max(1, math.ceil(dt/0.006))
        for _ in range(count):
            prev_x, prev_y = self.ball
            self.ball[0] += self.velocity[0]*dt/count
            self.ball[1] += self.velocity[1]*dt/count
            x, y = self.ball
            if x < 10 or x > 890:
                self.ball[0] = max(10, min(890, x))
                self.velocity[0] *= -1
            if y < 12:
                self.ball[1] = 12
                self.velocity[1] = abs(self.velocity[1])
            if self.velocity[1] > 0 and prev_y <= 452 and y >= 441 and abs(x-self.paddle) <= 69:
                ratio = max(-1, min(1, (x-self.paddle)/65))
                magnitude = 395*self.speed
                self.velocity = [magnitude*math.sin(ratio*1.05), -magnitude*math.cos(ratio*1.05)]
                self.ball[1] = 440
                self.hit = (x, 450)
            for brick in self.bricks[:]:
                bx, by, bw, bh, row = brick
                if bx-8 <= x <= bx+bw+8 and by-8 <= y <= by+bh+8:
                    if prev_y < by-8 or prev_y > by+bh+8:
                        self.velocity[1] *= -1
                    else:
                        self.velocity[0] *= -1
                    self.bricks.remove(brick)
                    self.score += 50
                    self.hit = (x, y)
                    break
            if y > 530:
                self.lives -= 1
                self.dead = self.lives <= 0
                self.serving = 0.9
                self.velocity = [230*self.speed, -300*self.speed]
                break
            if not self.bricks:
                self.won = True
                break


class Memory:
    def __init__(self, rng=None):
        self.rng = rng or random.Random()
        self.values = list(range(8))*2
        self.rng.shuffle(self.values)
        self.matched = set()
        self.opened = []
        self.moves = 0
        self.won = False

    def flip(self, index):
        if index in self.matched or index in self.opened or len(self.opened) >= 2:
            return False
        self.opened.append(index)
        if len(self.opened) == 2:
            self.moves += 1
            a, b = self.opened
            if self.values[a] == self.values[b]:
                self.matched.update((a, b))
                self.opened.clear()
                self.won = len(self.matched) == 16
        return True

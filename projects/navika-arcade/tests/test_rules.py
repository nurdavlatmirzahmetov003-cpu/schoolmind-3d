import random
import tempfile
import unittest
from pathlib import Path
from models import Maze, Snake, Breaker, Memory, Store


class GameRulesTests(unittest.TestCase):
    def test_random_mazes_are_solvable_with_all_crystals(self):
        for seed in range(50):
            maze = Maze(rng=random.Random(seed))
            while maze.gems:
                route = maze.path()
                self.assertTrue(route)
                for x, y in route:
                    self.assertTrue(maze.move(x-maze.pos[0], y-maze.pos[1]))
            for x, y in maze.path(maze.exit):
                maze.move(x-maze.pos[0], y-maze.pos[1])
            self.assertTrue(maze.won)
            self.assertEqual(maze.collected, 3)

    def test_snake_eats_grows_and_rejects_reverse(self):
        snake = Snake(random.Random(1))
        snake.food = (10, 9)
        snake.turn(-1, 0)
        snake.step()
        self.assertFalse(snake.dead)
        self.assertEqual(snake.score, 100)
        self.assertEqual(len(snake.body), 5)
        self.assertNotIn(snake.food, snake.body)

    def test_snake_wall_and_self_collisions(self):
        snake = Snake()
        snake.body = [(25, 2), (24, 2)]
        snake.step()
        self.assertTrue(snake.dead)
        snake = Snake()
        snake.body = [(3, 3), (3, 4), (4, 4), (4, 3), (5, 3)]
        snake.step()
        self.assertTrue(snake.dead)

    def test_breaker_hits_brick_bounces_and_finishes(self):
        b = Breaker()
        b.serving = 0
        b.bricks = [[100, 100, 72, 22, 0]]
        b.ball = [135, 140]
        b.velocity = [0, -300]
        b.update(.05)
        self.assertTrue(b.won)
        self.assertEqual(b.score, 50)
        self.assertGreater(b.velocity[1], 0)

    def test_breaker_paddle_bounce_and_three_lives(self):
        b = Breaker()
        b.serving = 0
        b.ball, b.velocity = [450, 432], [0, 300]
        b.update(.05)
        self.assertLess(b.velocity[1], 0)
        for _ in range(3):
            b.serving = 0
            b.ball, b.velocity = [450, 529], [0, 300]
            b.update(.02)
        self.assertTrue(b.dead)
        self.assertEqual(b.lives, 0)

    def test_memory_locks_wrong_pair_and_matches_all(self):
        m = Memory(random.Random(2))
        a = 0
        b = next(i for i in range(1, 16) if m.values[i] != m.values[a])
        self.assertTrue(m.flip(a))
        self.assertFalse(m.flip(a))
        self.assertTrue(m.flip(b))
        self.assertFalse(m.flip(next(i for i in range(16) if i not in (a, b))))
        m.opened.clear()
        for value in range(8):
            for i, card in enumerate(m.values):
                if card == value:
                    m.flip(i)
        self.assertTrue(m.won)
        self.assertEqual(len(m.matched), 16)

    def test_progress_is_persistent_and_best_never_decreases(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'data'/'progress.json'
            store = Store(path)
            store.record('snake', 400, 10.8, True)
            store.record('snake', 100, 4, False)
            loaded = Store(path)
            self.assertEqual(loaded.data['best']['snake'], 400)
            self.assertEqual(len(loaded.data['history']), 2)
            self.assertEqual(loaded.data['history'][0]['seconds'], 4)
            self.assertFalse(store.error)


if __name__ == '__main__':
    unittest.main()

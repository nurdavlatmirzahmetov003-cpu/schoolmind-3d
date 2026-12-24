"""Exercise page lifecycle, all game renderers, quiz, and local persistence."""
import sys
import tempfile
import time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import App
from content import QUESTIONS


with tempfile.TemporaryDirectory() as directory:
    app = App(Path(directory)/'progress.json')
    app.update()
    for name in ('catalog', 'lessons', 'quiz', 'results', 'settings', 'home'):
        app.show_page(name)
        app.update()
    lessons = app.pages['lessons']
    for i in range(5):
        lessons.select(i)
        for tab in ('Теория', 'Код мысалы', 'Практика'):
            lessons.tabs.set(tab)
            app.update()
    game = app.pages['game']
    for key in ('maze', 'snake', 'breaker', 'memory'):
        app.open_game(key)
        app.update()
        game.toggle()
        if key == 'maze':
            direction = next((dx, dy) for dx, dy in ((1, 0), (0, 1)) if not game.model.grid[1+dy][1+dx])
            event_key = 'Right' if direction == (1, 0) else 'Down'
            game.key(event_key, True)
            game.key(event_key, False)
        until = time.perf_counter()+.2
        while time.perf_counter() < until:
            app.update()
            time.sleep(.01)
        if key == 'maze':
            assert game.model.steps >= 1, 'Short direction taps must move the player'
        app.show_page('lessons')
        assert game.status == 'paused', (key, game.status)
        assert game.job is None
        app.resume_game()
        app.update()
        game.toggle()
        game.finish(True)
        app.update()
        if key != 'maze':
            assert app.store.data['best'][key] >= 300
    quiz = app.pages['quiz']
    app.show_page('quiz')
    for question in QUESTIONS:
        quiz.answer(question[2])
        quiz.next_question()
        app.update()
    assert quiz.correct == 10
    assert app.store.data['best']['quiz'] == 1000
    app.show_page('results')
    app.update()
    assert not app.errors, app.errors
    print('UI SMOKE OK: 7 pages, 4 games, 15 lesson tabs, pause/resume, quiz 10/10, results, persistence')
    app.close()

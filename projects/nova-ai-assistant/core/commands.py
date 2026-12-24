import re
from datetime import datetime, timedelta
from urllib.parse import quote
import webbrowser
from core.safety import calculate
from core.planner import suggest

class Commands:
    def __init__(self, db, memory, reminders, windows):
        self.db, self.memory, self.reminders, self.windows = db, memory, reminders, windows

    def run(self, raw):
        text = re.sub(r"\s+", " ", raw.lower().replace("ё", "е")).strip(" .!?\n")
        text = re.sub(r"^(пожалуйста|можешь ли ты|можешь)\s+", "", text)
        if not text:
            return "Напиши команду."
        if text in ("привет", "сәлем", "hello", "hi"):
            return "Привет! Я рядом. Что нужно сделать?"
        if text in ("помощь", "что ты умеешь", "что ты можешь", "команды"):
            return "Могу открывать Блокнот, калькулятор, проводник и сайты; искать в интернете, считать, вести задачи, заметки и напоминания. Примеры: «открой калькулятор», «добавь задачу подготовить диплом», «напомни через 5 минут проверить код», «запомни: завтра встреча». Пока работаю по правилам, без LLM."
        if any(s in text for s in ("мне тяжело", "я устал", "мне грустно", "нет сил")):
            return "Похоже, сейчас непросто. Можем выбрать одну небольшую задачу или просто поговорить. Что больше всего беспокоит?"
        if text in ("что мне делать", "предложи", "что дальше", "посоветуй"):
            return suggest(self.db.tasks())
        if text in ("мои задачи", "задачи", "список задач"):
            tasks = self.db.tasks()
            return "\n".join(f"{i}. {t['title']}" for i,t in enumerate(tasks, 1)) if tasks else "Задач пока нет."
        if text in ("что ты помнишь", "мои заметки", "память"):
            notes = self.db.notes()
            return "\n".join(f"{i}. {n['text']}" for i,n in enumerate(notes, 1)) if notes else "Память пока пуста."
        m = re.match(r"^(?:добавь задачу|новая задача|запиши задачу)\s+(.+)$", text)
        if m:
            task = self.db.add_task(m.group(1))
            return "Добавлено: " + task['title']
        m = re.match(r"^(?:запомни|сохрани заметку)\s*:?\s+(.+)$", text)
        if m:
            note = self.memory.remember(m.group(1))
            return "Запомнил: " + note['text']
        m = re.match(r"^напомни через (\d{1,4})\s*(минут[уы]?|мин|час(?:а|ов)?|ч)\s+(.+)$", text)
        if m:
            count = int(m.group(1))
            minutes = count * (60 if m.group(2).startswith(("час", "ч")) else 1)
            if not 1 <= minutes <= 10080:
                return "Укажи срок от 1 минуты до 7 дней."
            when = datetime.now() + timedelta(minutes=minutes)
            self.reminders.add(m.group(3), when)
            return f"Напомню в {when:%d.%m %H:%M}, пока NOVA открыта."
        m = re.match(r"^(?:посчитай|вычисли|сколько будет)\s+(.+)$", text)
        if m:
            expression = m.group(1)
            for a,b in (("умножить на", "*"), ("разделить на", "/"), ("плюс", "+"), ("минус", "-")):
                expression = expression.replace(a,b)
            try:
                return f"Ответ: {calculate(expression)}"
            except (ValueError, SyntaxError, ZeroDivisionError, OverflowError):
                return "Не удалось вычислить выражение."
        m = re.match(r"^(?:найди|поищи|поиск)\s+(.+)$", text)
        if m:
            webbrowser.open("https://www.google.com/search?q=" + quote(m.group(1)))
            return "Открываю поиск: " + m.group(1)
        m = re.match(r"^(?:открой|запусти|включи|open)\s+(.+)$", text)
        if m:
            return self.windows.open(m.group(1))
        if text in ("время", "который час"):
            return datetime.now().strftime("Сейчас %H:%M")
        return "Пока не понял запрос. Напиши «помощь» — покажу доступные команды."

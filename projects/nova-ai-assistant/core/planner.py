from datetime import datetime

def suggest(tasks):
    if tasks:
        return f"У тебя {len(tasks)} активных задач. Начни с «{tasks[0]['title']}»: выдели на неё 10 минут."
    if datetime.now().hour >= 21:
        return "Можно записать одну главную цель на завтра и закончить рабочий день."
    return "Добавь главную задачу дня — помогу выбрать первый шаг."

import os
import subprocess
import webbrowser
from pathlib import Path

class WindowsActions:
    APPS = {"блокнот": "notepad.exe", "notepad": "notepad.exe", "калькулятор": "calc.exe", "calculator": "calc.exe", "проводник": "explorer.exe", "explorer": "explorer.exe", "paint": "mspaint.exe"}
    SITES = {"ютуб": "https://youtube.com", "youtube": "https://youtube.com", "гугл": "https://google.com", "google": "https://google.com", "github": "https://github.com", "chatgpt": "https://chatgpt.com"}

    def open(self, target):
        target = target.strip().lower()
        if target in self.APPS:
            subprocess.Popen([self.APPS[target]])
            return f"Запускаю {target}."
        if target in self.SITES:
            webbrowser.open(self.SITES[target])
            return f"Открываю {target}."
        if target in ("браузер", "интернет"):
            webbrowser.open("https://google.com")
            return "Открываю браузер."
        if target in ("загрузки", "документы", "рабочий стол"):
            folder = {"загрузки":"Downloads", "документы":"Documents", "рабочий стол":"Desktop"}[target]
            candidates = [Path.home()/folder, Path.home()/"OneDrive"/folder]
            candidates += [Path(os.environ[k])/folder for k in ("OneDrive", "OneDriveCommercial", "OneDriveConsumer") if os.environ.get(k)]
            for path in candidates:
                if path.is_dir():
                    os.startfile(str(path))
                    return f"Открываю {target}."
            return "Не удалось найти папку."
        return "Эта программа не входит в список разрешённых."

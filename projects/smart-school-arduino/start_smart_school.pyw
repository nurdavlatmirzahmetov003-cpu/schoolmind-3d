from ctypes import windll
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener
import webbrowser


PROJECT = Path(__file__).resolve().parent
SITE = "http://127.0.0.1:5000/"
LOG = PROJECT / ".venv" / "smart-school.log"
HTTP = build_opener(ProxyHandler({}))
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")


def site_is_ready():
    try:
        with HTTP.open(SITE, timeout=1) as response:
            return b"<title>Smart School" in response.read()
    except (URLError, TimeoutError):
        return False


def start_site():
    if not site_is_ready():
        python = Path(sys.executable).with_name("python.exe")
        with LOG.open("ab") as log:
            server = subprocess.Popen(
                [str(python), str(PROJECT / "app.py")],
                cwd=PROJECT,
                stdin=subprocess.DEVNULL,
                stdout=log,
                stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
        for _ in range(40):
            if site_is_ready():
                break
            if server.poll() is not None:
                raise RuntimeError(f"Сервер іске қосылмады. Журнал файлы:\n{LOG}")
            time.sleep(0.25)
        else:
            raise RuntimeError(f"Сервер жауап бермеді. Журнал файлы:\n{LOG}")

    if "--no-browser" not in sys.argv:
        if CHROME.is_file():
            subprocess.Popen(
                [str(CHROME), SITE],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            webbrowser.open(SITE)


if __name__ == "__main__":
    try:
        start_site()
    except (OSError, RuntimeError) as error:
        if "--no-browser" in sys.argv:
            raise
        windll.user32.MessageBoxW(None, str(error), "Smart School", 0x10)

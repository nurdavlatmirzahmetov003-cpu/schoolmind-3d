"""Run locally with Python 3.10; open the browser only after the app is ready."""
import threading
import time
import urllib.error
import urllib.request
import webbrowser

import uvicorn

URL = 'http://127.0.0.1:8010'


def is_running():
    try:
        with urllib.request.urlopen(URL + '/health', timeout=1) as response:
            return b'"part":1' in response.read()
    except (urllib.error.URLError, TimeoutError, OSError):
        return False


def open_when_ready():
    for _ in range(60):
        if is_running():
            webbrowser.open(URL)
            return
        time.sleep(0.25)


if __name__ == '__main__':
    if is_running():
        webbrowser.open(URL)
        print('CyberQuest is already running at ' + URL)
    else:
        threading.Thread(target=open_when_ready, daemon=True).start()
        uvicorn.run('app.main:app', host='127.0.0.1', port=8010)

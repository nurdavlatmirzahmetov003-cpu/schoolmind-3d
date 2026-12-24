"""Double-click launcher. Starts the local service, opens a separate app window."""
import json
import importlib.util
import os
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.request import Request,urlopen

ROOT=Path(__file__).resolve().parent
URL='http://127.0.0.1:8765'

def ready():
    try:
        with urlopen(URL+'/api/health',timeout=1) as r:
            state=json.load(r)
            return state.get('app')=='cyberquest3d' and state.get('version',0)>=5 and state.get('tutor')
    except Exception:return False

def open_window():
    # Open a regular browser tab automatically after the local service is ready.
    if webbrowser.open(URL,new=2):return
    if os.name=='nt':
        candidates=[Path(os.environ.get('PROGRAMFILES(X86)','C:/Program Files (x86)'))/'Microsoft/Edge/Application/msedge.exe',Path(os.environ.get('PROGRAMFILES','C:/Program Files'))/'Google/Chrome/Application/chrome.exe']
        for browser in candidates:
            if browser.exists():
                subprocess.Popen([str(browser),URL,'--new-window'])
                return
    webbrowser.open(URL,new=1)

def main():
    missing=[name for name in ('fastapi','uvicorn','edge_tts') if importlib.util.find_spec(name) is None]
    if missing:
        (ROOT/'logs').mkdir(exist_ok=True)
        with (ROOT/'logs'/'install.log').open('ab') as log:
            subprocess.run([sys.executable,'-m','pip','install','-r',str(ROOT/'requirements.txt')],stdout=log,stderr=log,check=True,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    if not ready():
        # A previously running Part 1/2 host must restart to load the FastAPI bridge.
        try:
            with urlopen(URL+'/api/health',timeout=1) as r:old=json.load(r)
            if old.get('app')=='cyberquest3d' and old.get('version',0)<5:
                with urlopen(Request(URL+'/api/shutdown',data=b'{}',headers={'Content-Type':'application/json'}),timeout=2):pass
                time.sleep(.7)
        except OSError:pass
    if not ready():
        (ROOT/'logs').mkdir(exist_ok=True)
        with (ROOT/'logs'/'launcher.log').open('ab') as log:
            proc=subprocess.Popen([sys.executable,str(ROOT/'server.py')],cwd=ROOT,stdin=subprocess.DEVNULL,stdout=log,stderr=log,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
        for _ in range(100):
            if ready():break
            if proc.poll() is not None:raise RuntimeError('Local server could not start. See logs/launcher.log (port 8765 may be occupied).')
            time.sleep(.15)
        else:raise RuntimeError('Server start timed out. See logs/launcher.log.')
    open_window()

if __name__=='__main__':
    try:main()
    except Exception as exc:
        print('CyberQuest 3D:',exc)
        if os.name=='nt':
            import ctypes
            ctypes.windll.user32.MessageBoxW(0,str(exc),'CyberQuest 3D',0x10)
        sys.exit(1)

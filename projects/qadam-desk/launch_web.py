"""Open the existing local demo, or start it in this terminal."""
import runpy
import socket
import sys
import webbrowser

with socket.socket() as probe:
    already_running = probe.connect_ex(("127.0.0.1", 8555)) == 0
if already_running:
    webbrowser.open("http://127.0.0.1:8555")
else:
    sys.argv = ["main.py", "--web"]
    runpy.run_module("main", run_name="__main__")

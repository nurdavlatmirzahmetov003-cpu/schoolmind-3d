"""NOVA launcher.

    python main.py              desktop window (pywebview / WebView2)
    python main.py --web        open the UI in your browser instead (same features)
    python main.py --web --port 8765 --no-browser    dev/test server only
"""
import argparse
import sys
import webbrowser
from pathlib import Path

from bridge import Bridge
from server import NovaServer
from services.hotkey import start_hotkey

BASE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--web", action="store_true")
    parser.add_argument("--port", type=int, default=0)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--cloud", action="store_true", help="web/phone version (Cloud Run): needs NOVA_CLOUD=1")
    args = parser.parse_args()

    if args.cloud:
        import os
        import time
        bridge = Bridge(BASE)
        server = NovaServer(bridge, BASE / "frontend", int(os.environ.get("PORT", "8080")), cloud=True)
        print(f"NOVA Web listening on port {server.port}", flush=True)
        server.httpd.serve_forever()
        return 0

    bridge = Bridge(BASE)
    server = NovaServer(bridge, BASE / "frontend", args.port).start()
    start_hotkey(lambda: bridge.push_event("hotkey"))  # Ctrl+Alt+N anywhere: Nova listens

    if args.web:
        print(f"NOVA running at {server.url}  (Ctrl+C to stop)")
        if not args.no_browser:
            webbrowser.open(server.url)
        try:
            import time
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            return 0

    import webview
    icon = BASE / "frontend" / "assets" / "nova_icon.ico"
    window = webview.create_window("NOVA", server.url, width=1440, height=900, min_size=(1024, 680),
                                   background_color="#050914")
    kwargs = {"debug": "--debug" in sys.argv}
    if icon.is_file():
        kwargs["icon"] = str(icon)
    try:
        webview.start(**kwargs)
    except TypeError:
        kwargs.pop("icon", None)
        webview.start(**kwargs)
    return 0


if __name__ == "__main__":
    sys.exit(main())

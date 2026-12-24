"""Local-only HTTP server: serves the UI and exposes Bridge methods at POST /api/<method>.

Security: binds to 127.0.0.1, checks the Host header (no DNS rebinding) and requires a random
per-launch token in the X-Nova-Token header. Browsers cannot send that custom header cross-origin
without a CORS preflight, which this server never approves, so other websites cannot call the API.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("model/gltf-binary", ".glb")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("image/webp", ".webp")


CLOUD_BLOCKED = {"open_app", "open_path", "open_in_vscode", "open_setup", "export_report", "voice_listen",
                 "open_link", "apps_summary"}

LOGIN_PAGE = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>NOVA</title>
<meta name="theme-color" content="#050914"><link rel="icon" href="/assets/nova_logo.png">
<style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;font-family:system-ui,'Segoe UI',sans-serif;
background:radial-gradient(circle at 50% 20%,#1b1550,#050914 65%);color:#eaf2ff;padding:24px}
form{width:min(380px,100%);background:rgba(255,255,255,.05);border:1px solid rgba(120,200,255,.2);border-radius:24px;padding:30px 26px;
backdrop-filter:blur(12px);box-shadow:0 20px 60px rgba(0,0,0,.5);text-align:center}
h1{margin:0;font-size:42px;letter-spacing:-.02em}h1 b{background:linear-gradient(90deg,#3ee6ff,#a879ff,#ff7ad9);-webkit-background-clip:text;color:transparent}
p{color:#9fb0d4;margin:8px 0 22px;font-size:15px}input{width:100%;padding:15px 16px;border-radius:14px;border:1px solid rgba(120,200,255,.3);
background:#0a1022;color:#fff;font-size:18px;text-align:center;letter-spacing:.15em;outline:none}input:focus{border-color:#3ee6ff}
button{margin-top:14px;width:100%;padding:15px;border:0;border-radius:14px;font-size:17px;font-weight:700;color:#03121b;
background:linear-gradient(90deg,#3ee6ff,#7fb8ff);cursor:pointer}.err{color:#ff8a9a;font-size:14px;min-height:18px;margin-top:10px}</style></head>
<body><form method="post" action="/login"><h1><b>NOVA</b></h1><p>Кіру коды · Код доступа · Access code</p>
<input name="code" type="password" autocomplete="current-password" autofocus required>
<button>Кіру · Войти · Enter</button><div class="err">%ERR%</div></form></body></html>"""


class NovaServer:
    def __init__(self, bridge, frontend: Path, port: int = 0, cloud: bool = False):
        self.cloud = cloud
        self.access_code = os.environ.get("NOVA_ACCESS_CODE", "").strip()
        self.cookie = hmac.new(self.access_code.encode(), b"nova-web-session-v1", hashlib.sha256).hexdigest()
        self.bridge = bridge
        self.frontend = frontend.resolve()
        self.media = (Path(getattr(bridge, 'base', frontend.parent)) / 'data' / 'media')
        self.media.mkdir(parents=True, exist_ok=True)
        self.token = secrets.token_urlsafe(24)
        self.methods = {name for name in dir(bridge) if not name.startswith("_") and callable(getattr(bridge, name))
                        and name != "push_event"}
        handler = self._handler()
        if cloud and not self.access_code:
            raise SystemExit("NOVA_ACCESS_CODE must be set for the cloud version")
        self.httpd = ThreadingHTTPServer(("0.0.0.0" if cloud else "127.0.0.1", port), handler)
        self.port = self.httpd.server_address[1]
        self.url = f"http://127.0.0.1:{self.port}/"

    def stop(self):
        self.httpd.shutdown()
        self.httpd.server_close()

    def start(self):
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        return self

    def _handler(self):
        server = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _authed(self):
                if not server.cloud:
                    return True
                for part in (self.headers.get("Cookie") or "").split(";"):
                    k, _, v = part.strip().partition("=")
                    if k == "nova_auth" and hmac.compare_digest(v, server.cookie):
                        return True
                return False

            def _host_ok(self):
                if server.cloud:
                    return True
                host = (self.headers.get("Host") or "").lower()
                return host in (f"127.0.0.1:{server.port}", f"localhost:{server.port}")

            def _send(self, code, body: bytes, ctype="application/json; charset=utf-8", cache=False):
                self.send_response(code)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "max-age=86400" if cache else "no-store")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.end_headers()
                try:
                    self.wfile.write(body)
                except (ConnectionError, OSError):
                    pass  # the page was reloaded or closed mid-request

            def _login_page(self, err=""):
                self._send(200, LOGIN_PAGE.replace("%ERR%", err).encode(), "text/html; charset=utf-8")

            def do_GET(self):
                if not self._host_ok():
                    return self._send(403, b"{}")
                path = urllib.parse.unquote(self.path.split("?", 1)[0])
                if server.cloud and path == "/healthz":
                    return self._send(200, b"ok", "text/plain")
                if server.cloud and not self._authed() and (path in ("/", "/index.html") or path.startswith("/media/")):
                    return self._login_page()
                if path.startswith("/media/"):
                    media = (server.media / path.removeprefix("/media/")).resolve()
                    if server.media.resolve() not in media.parents or not media.is_file():
                        return self._send(404, b"not found", "text/plain")
                    ctype = mimetypes.guess_type(str(media))[0] or "application/octet-stream"
                    return self._send(200, media.read_bytes(), ctype, cache=True)
                if path in ("/", ""):
                    path = "/index.html"
                file = (server.frontend / path.lstrip("/")).resolve()
                if server.frontend not in file.parents and file != server.frontend or not file.is_file():
                    return self._send(404, b"not found", "text/plain")
                data = file.read_bytes()
                if file.name == "index.html":
                    cloud = "window.NOVA_CLOUD=true;" if server.cloud else ""
                    data = data.replace(b"</head>", f'<script>window.NOVA_TOKEN="{server.token}";{cloud}</script></head>'
                                        .encode(), 1)
                ctype = mimetypes.guess_type(str(file))[0] or "application/octet-stream"
                if ctype.startswith("text/") or ctype.endswith("javascript"):
                    ctype += "; charset=utf-8"
                heavy = file.suffix in (".glb", ".woff2", ".png", ".webp", ".jpg")
                self._send(200, data, ctype, cache=heavy)

            def do_POST(self):
                if server.cloud and self.path.split("?", 1)[0] == "/login":
                    length = min(int(self.headers.get("Content-Length") or 0), 2000)
                    form = urllib.parse.parse_qs(self.rfile.read(length).decode("utf-8", "replace"))
                    code = (form.get("code") or [""])[0].strip()
                    if not hmac.compare_digest(code.encode(), server.access_code.encode()):
                        time.sleep(1.5)  # slow down guessing
                        return self._login_page("✕")
                    self.send_response(303)
                    self.send_header("Location", "/")
                    self.send_header("Set-Cookie", f"nova_auth={server.cookie}; Path=/; Max-Age=2592000; HttpOnly; "
                                                   "Secure; SameSite=Lax")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                if not self._host_ok() or not self._authed() or self.headers.get("X-Nova-Token") != server.token:
                    return self._send(403, b'{"error":"forbidden"}')
                name = self.path.split("?", 1)[0].removeprefix("/api/")
                if server.cloud and name in CLOUD_BLOCKED:
                    return self._send(200, b'{"ok":false,"error":"desktop only"}')
                if name not in server.methods:
                    return self._send(404, b'{"error":"unknown method"}')
                try:
                    length = min(int(self.headers.get("Content-Length") or 0), 40_000_000)
                    payload = json.loads(self.rfile.read(length) or b"{}")
                    args = payload.get("args", []) if isinstance(payload, dict) else []
                    result = getattr(server.bridge, name)(*args)
                    body = json.dumps(result, ensure_ascii=False, default=str).encode("utf-8")
                except Exception as err:  # report errors to the UI instead of dropping the connection
                    body, code = json.dumps({"error": f"{type(err).__name__}: {err}"}).encode(), 500
                else:
                    code = 200
                try:
                    self._send(code, body)
                except (ConnectionError, OSError):
                    pass

        return Handler

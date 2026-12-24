"""Connect the existing SchoolMind Flask app to the protected Sites operator page."""
from __future__ import annotations

import hmac
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import subprocess
import sys
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / 'instance' / 'schoolmind-live-bridge.json'
CONNECTOR = ROOT / 'instance' / 'schoolmind-live-tools' / 'cloudflared.exe'
LOCAL_PORT = 5000
BRIDGE_PORT = 5117
BODY_LIMIT = 16 * 1024 * 1024
ORIGIN_PATTERN = re.compile(r'https://[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com')

GET_PATHS = {
    '/api/live/state', '/api/status', '/api/ports', '/api/ai/status', '/api/auth/me',
    '/api/classroom/state', '/api/classroom/qr.svg', '/api/presentation/jokes',
    '/attendance', '/student', '/camera-cards',
}
GET_MEDIA = re.compile(r'/(?:camera-cards/(?:student|teacher|parent)\.png|api/ai/tts-stream/[a-zA-Z0-9_-]{1,160}\.wav|api/garage/demo-voice/[a-zA-Z0-9_-]{1,80}\.mp3|assets/voice/[a-zA-Z0-9_/-]{1,160}\.(?:mp3|wav))')
POST_PATHS = {
    '/api/hardware/auto-connect', '/api/hardware/hotplug', '/api/hardware/dual-sync-test',
    '/api/school/connect', '/api/school/disconnect', '/api/school/command', '/api/school/reset-rfid',
    '/api/school/reset-counts', '/api/school/adjust-count', '/api/school/briefing', '/api/school/bell',
    '/api/school/cafeteria', '/api/school/cafeteria/queue', '/api/school/simulate',
    '/api/garage/connect', '/api/garage/disconnect', '/api/garage/gate', '/api/garage/spot-toggle',
    '/api/garage/simulate', '/api/garage/analyze-frame', '/api/ai/voice-select', '/api/ai/chat',
    '/api/ai/voice-chat', '/api/ai/video-check', '/api/ai/tts', '/api/ai/verify',
    '/api/presentation/voice', '/api/voice-control/recognize', '/api/voice-control/rule',
    '/api/classroom/session', '/api/classroom/checkin/qr', '/api/auth/demo-login',
    '/api/auth/login', '/api/auth/logout', '/attendance', '/student',
}
PUBLIC_SCHOOL_COMMAND = re.compile(
    r'WORK_(?:START|STOP)|DEMO_(?:IDLE|MANUAL|DISTANCE|POST_AUTO|POST_CAMERA|RFID|SOUND|LIGHT|SOIL|KEEPALIVE)'
    r'|POST_CAMERA_OPEN|SERVO_(?:OPEN|CLOSE)|DISPLAY_(?:ON|OFF)|WHITE_LED_(?:ON|OFF)|NOISE_LED_TEST'
    r'|RELAY_(?:ON|OFF)|DEMO_CARD_(?:STUDENT|TEACHER|PARENT)'
)
UID_TEXT = re.compile(r'("last_uid"\s*:\s*")[^"\\]*(")')


def local_ready():
    try:
        with urlopen(f'http://127.0.0.1:{LOCAL_PORT}/api/live/state', timeout=2) as response:
            data = json.load(response)
            return isinstance(data.get('school'),dict) and isinstance(data.get('garage'),dict)
    except (OSError, ValueError):
        return False


def school_command(body):
    try:
        payload = json.loads(body)
    except (ValueError, UnicodeError):
        return None
    if not isinstance(payload,dict) or not isinstance(payload.get('command'),str):
        return None
    if not PUBLIC_SCHOOL_COMMAND.fullmatch(payload['command']):
        return None
    payload['allow_virtual'] = False
    return json.dumps(payload).encode('utf-8')


def remove_private_fields(data):
    if isinstance(data,dict):
        return {key:remove_private_fields(value) for key,value in data.items()
                if key.lower() not in {'api_key','gemini_api_key','password','password_hash','last_uid','bridge_key'}}
    if isinstance(data,list):
        return [remove_private_fields(value) for value in data]
    if isinstance(data,str):
        return UID_TEXT.sub(r'\1\2',data)
    return data


def make_handler(key):
    class BridgeHandler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            return

        def respond(self, status, payload):
            raw=json.dumps(payload,ensure_ascii=False).encode('utf-8')
            self.send_response(status)
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(raw)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            if self.command!='HEAD':
                self.wfile.write(raw)

        def do_GET(self):
            self.forward()

        def do_HEAD(self):
            self.forward()

        def do_POST(self):
            self.forward()

        def forward(self):
            if not hmac.compare_digest(self.headers.get('Authorization',''), 'Bearer '+key):
                return self.respond(403,{'ok':False,'error':'Рұқсат жоқ.'})
            url=urlsplit(self.path)
            path=url.path
            if path=='/__bridge/ready' and self.command=='GET':
                ready=local_ready()
                return self.respond(200 if ready else 503,{'ready':ready})
            allowed=path in POST_PATHS if self.command=='POST' else path in GET_PATHS or bool(GET_MEDIA.fullmatch(path))
            if not allowed or url.netloc or '..' in path:
                return self.respond(403,{'ok':False,'error':'Бұл бөлім жергілікті SchoolMind-та басқарылады.'})
            body=None
            if self.command=='POST':
                try:
                    length=int(self.headers.get('Content-Length','0'))
                except ValueError:
                    return self.respond(400,{'ok':False,'error':'Өлшем жарамсыз.'})
                if not 0<=length<=BODY_LIMIT:
                    return self.respond(413,{'ok':False,'error':'Файл тым үлкен.'})
                # An empty upload is valid for auto-connect, but streamed media must have a body.
                if self.headers.get('Transfer-Encoding'):
                    return self.respond(413,{'ok':False,'error':'Тасымалдау пішімі қолдау таппады.'})
                body=self.rfile.read(length)
                if path=='/api/school/command':
                    body=school_command(body)
                    if body is None:
                        return self.respond(403,{'ok':False,'error':'Бұл тақша пәрмені жергілікті режимде орындалады.'})
            headers={name:self.headers[name] for name in ('Accept','Content-Type','Cookie','Range') if self.headers.get(name)}
            conn=http.client.HTTPConnection('127.0.0.1',LOCAL_PORT,timeout=82)
            try:
                conn.request(self.command,path+('?' + url.query if url.query else ''),body,headers)
                upstream=conn.getresponse()
                result=upstream.read()
                content_type=upstream.getheader('Content-Type','')
                if self.command!='HEAD' and 'application/json' in content_type:
                    try:
                        result=json.dumps(remove_private_fields(json.loads(result)),ensure_ascii=False).encode('utf-8')
                    except (ValueError,UnicodeError):
                        return self.respond(502,{'ok':False,'error':'SchoolMind жауабы жарамсыз.'})
                self.send_response(upstream.status)
                self.send_header('Content-Length',str(len(result)))
                self.send_header('Cache-Control','no-store')
                for name,value in upstream.getheaders():
                    if name.lower() in {'content-type','location','content-range','content-disposition','accept-ranges','set-cookie'}:
                        self.send_header(name,value)
                self.end_headers()
                if self.command!='HEAD': self.wfile.write(result)
            except (BrokenPipeError,ConnectionResetError):
                return
            except (OSError,http.client.HTTPException):
                return self.respond(502,{'ok':False,'error':'Жергілікті SchoolMind сервері жауап бермеді.'})
            finally:
                conn.close()
    return BridgeHandler


def register(site, key, origin, stop=False):
    request=Request(site+'/_schoolmind/register',data=json.dumps({'origin':origin,'stop':stop}).encode(),
                    headers={'Authorization':'Bearer '+key,'Content-Type':'application/json',
                             'User-Agent':'SchoolMind-Live-Bridge/1.0','Accept':'application/json'},method='POST')
    try:
        with urlopen(request,timeout=18) as response:
            return json.load(response).get('ok') is True
    except HTTPError as error:
        print(f'Байланыс сұрауы · HTTP {error.code}',flush=True)
        return False
    except (URLError,OSError,ValueError):
        print('Sites серверімен байланыс күтілуде.',flush=True)
        return False


def main():
    config=json.loads(CONFIG.read_text(encoding='utf-8'))
    site=config['site']
    key=config['bridge_key']
    if not CONNECTOR.is_file():
        raise SystemExit('Cloudflare қосқышы осы компьютерден табылмады.')
    app=None
    webserver=None
    tunnel=None
    origin=None
    try:
        if not local_ready():
            app=subprocess.Popen([sys.executable,'-X','utf8','-u','app.py'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            for _ in range(45):
                if local_ready(): break
                if app.poll() is not None: raise SystemExit('SchoolMind app.py іске қосылмады.')
                time.sleep(1)
            else: raise SystemExit('SchoolMind localhost:5000 жауап бермеді.')
        webserver=ThreadingHTTPServer(('127.0.0.1',BRIDGE_PORT),make_handler(key))
        threading.Thread(target=webserver.serve_forever,daemon=True).start()
        with (ROOT/'instance'/'schoolmind-live-tunnel.log').open('w',encoding='utf-8') as log:
            tunnel=subprocess.Popen([str(CONNECTOR),'tunnel','--no-autoupdate','--protocol','http2','--url',f'http://127.0.0.1:{BRIDGE_PORT}'],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace')
            results=[]
            def capture():
                for line in tunnel.stdout:
                    log.write(line)
                    log.flush()
                    if not results and (match:=ORIGIN_PATTERN.search(line)): results.append(match.group(0))
            threading.Thread(target=capture,daemon=True).start()
            for _ in range(45):
                if results: break
                if tunnel.poll() is not None: raise SystemExit('Cloudflare қосқышы іске қосылмады.')
                time.sleep(1)
            else: raise SystemExit('Cloudflare жеке арнасын ашу уақыты аяқталды.')
            origin=results[0]
            linked=False
            while tunnel.poll() is None:
                ok=register(site,key,origin)
                if ok and not linked:
                    print(f'SchoolMind Live қосылды · {site}/#verify',flush=True)
                linked=ok
                time.sleep(32 if linked else 6)
    except KeyboardInterrupt:
        pass
    finally:
        if origin: register(site,key,origin,stop=True)
        if tunnel and tunnel.poll() is None: tunnel.terminate()
        if webserver: webserver.shutdown()
        if app and app.poll() is None: app.terminate()


if __name__=='__main__':
    main()

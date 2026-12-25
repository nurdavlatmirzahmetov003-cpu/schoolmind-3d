"""Password-protected, read-only portfolio. Never exposes project backends or private files."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit,unquote,quote
import os,json,hashlib,hmac,base64,mimetypes,html,secrets

ROOT=Path(__file__).resolve().parent
ALLOWED={'.html','.css','.js','.mjs','.json','.svg','.png','.jpg','.jpeg','.webp','.mp3','.wav','.ogg','.ico'}
DEMOS={'campus':ROOT/'projects/mktu-3d-campus','schoolmind':ROOT/'projects/schoolmind'}

def verify(authorization):
    try:
        scheme,token=authorization.split(' ',1)
        if scheme.lower()!='basic':return False
        user,password=base64.b64decode(token,validate=True).decode().split(':',1)
        if not hmac.compare_digest(user,os.environ.get('DEMO_USER','owner')):return False
        salt=bytes.fromhex(os.environ['DEMO_SALT'])
        expected=os.environ['DEMO_PASSWORD_HASH']
        actual=hashlib.scrypt(password.encode(),salt=salt,n=16384,r=8,p=1).hex()
        return hmac.compare_digest(actual,expected)
    except (ValueError,KeyError,UnicodeError):return False

def homepage():
    cards=[]
    for p in json.loads((ROOT/'catalog.json').read_text(encoding='utf-8')):
        title=html.escape(p['title']);desc=html.escape(p.get('description',''))
        source=html.escape(p['url'],quote=True)
        demo=f'<a class="button" href="/demos/{p["demo"]}/">Open 3D demo</a>' if p.get('demo') else ''
        cards.append(f'<article><span>{html.escape(p.get("type","Source project"))}</span><h2>{title}</h2><p>{desc}</p><a href="{source}" target="_blank" rel="noopener noreferrer">Source code ↗</a> {demo}</article>')
    return ('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nurdavlat — Project Library</title><style>*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e6eefb;font:16px/1.65 system-ui,sans-serif}main{max-width:1200px;margin:auto;padding:52px 24px}header{max-width:820px;margin-bottom:38px}small,article span{color:#6ee7cb}h1{font-size:clamp(2.3rem,6vw,4rem);line-height:1.1;margin:20px 0}header p{color:#a8b8d0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:18px}article{background:#111d30;border:1px solid #253551;border-radius:18px;padding:25px}h2{font-size:1.3rem}article p{color:#b3c1d7}a{color:#8edaff}a.button{display:inline-block;margin-top:14px;padding:8px 13px;background:#174c56;color:#c9fff1;border-radius:8px;text-decoration:none}footer{margin:30px 0;color:#9aabc4}</style><main><header><small>EDUCATIONAL SOFTWARE · KAZAKHSTAN</small><h1>A library of things<br>we built to learn.</h1><p>Android tools, interactive 3D classrooms, and educational prototypes by Nurdavlat Mirzahmetov. Browse the source and explore the available read-only 3D demos.</p><p>MAX Voice Calculator: 71 unit tests passed. Other projects have individual validation notes; listing a project does not certify production readiness.</p></header><section class="grid">'+''.join(cards)+'</section><footer>Preview library. Native Android and desktop apps run on their target devices. The 3D previews do not enable hardware controls, private databases or paid AI calls. Source licenses and upstream asset notices remain in each project.</footer></main></html>').encode()

class Handler(BaseHTTPRequestHandler):
    server_version='ProjectLibrary'
    def log_message(self,*args):pass
    def do_HEAD(self):self.respond(head=True)
    def do_GET(self):self.respond()
    def send(self,status,body=b'',kind='text/plain; charset=utf-8',head=False):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','SAMEORIGIN')
        self.end_headers()
        if not head:self.wfile.write(body)
    def respond(self,head=False):
        raw=urlsplit(self.path).path
        if raw=='/healthz':return self.send(200,b'ok',head=head)
        if not verify(self.headers.get('Authorization','')):
            self.send_response(401);self.send_header('WWW-Authenticate','Basic realm="Private project demos", charset="UTF-8"');self.send_header('Content-Length','0');self.send_header('Cache-Control','no-store');self.end_headers();return
        if raw=='/':return self.send(200,homepage(),'text/html; charset=utf-8',head)
        decoded=unquote(raw)
        parts=decoded.strip('/').split('/')
        if len(parts)<2 or parts[0]!='demos' or parts[1] not in DEMOS:return self.send(404,head=head)
        if '\\' in decoded or any(p in ['..','.'] or p.startswith('.') for p in parts):return self.send(404,head=head)
        root=DEMOS[parts[1]].resolve()
        rel='/'.join(parts[2:]) or 'index.html'
        if parts[1]=='schoolmind' and rel=='index.html':rel='preview.html'
        p=(root/rel).resolve()
        if not p.is_relative_to(root) or p.suffix.lower() not in ALLOWED or not p.is_file():return self.send(404,head=head)
        if any(x in {'backend','instance','models','templates','mobile-site','.git'} for x in p.relative_to(root).parts):return self.send(404,head=head)
        kind=mimetypes.guess_type(str(p))[0] or 'application/octet-stream'
        return self.send(200,p.read_bytes(),kind,head)

if __name__=='__main__':
    if not os.environ.get('DEMO_SALT') or not os.environ.get('DEMO_PASSWORD_HASH'):raise SystemExit('Set DEMO_SALT and DEMO_PASSWORD_HASH; refusing unprotected startup')
    ThreadingHTTPServer(('0.0.0.0',int(os.environ.get('PORT','10000'))),Handler).serve_forever()

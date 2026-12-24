"""Local-only static hosting and progress bridge to the existing CyberQuest DB."""
import argparse
import json
import logging
import math
import sqlite3
import sys
import threading
import webbrowser
from http.server import ThreadingHTTPServer as BaseHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit,parse_qs,unquote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT=Path(__file__).resolve().parent
LEGACY=ROOT/'backend_legacy'
DEFAULT_DATABASE=ROOT/'data'/'cyberquest3d.db'
sys.path.insert(0,str(LEGACY))
from database.store import Store
from game.city_engine import CityEngine
from game.content import SKILLS
from mission_rules import grade,IDS
STATE_LOCK=threading.RLock()

class ThreadingHTTPServer(BaseHTTPServer):
    # ES-module graphs load in bursts, often in the native app and preview at once.
    request_queue_size=128
    daemon_threads=True


def snapshot(engine):
    data=engine.city.get('city3d',{})
    measured={s:engine.skills[s] if any(s in r['skills'] for r in engine.results.values()) else None for s in SKILLS}
    return {'profile':engine.profile,'name':engine.city['agent']['name'],'xp':engine.xp,'level':engine.level,'skills':measured,'missions':data.get('missions',{}),'position':data.get('position'),'visited':data.get('visited',[])}


class Handler(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'}

    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)

    def log_message(self,format,*args):logging.info(format,*args)

    def send_json(self,data,status=200):
        body=json.dumps(data,ensure_ascii=False).encode('utf-8')
        self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)

    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','same-origin')
        self.send_header('Cache-Control','no-store')
        super().end_headers()

    def send_head(self):
        # Local desktop browsers must receive complete ES modules after an
        # upgrade; avoid stale / partially cached 304 module graphs.
        for key in ('If-Modified-Since','If-None-Match'):
            if key in self.headers:del self.headers[key]
        return super().send_head()

    def engine(self,profile):
        if profile not in {'agent','demo'}:raise ValueError('Unknown profile')
        STATE_LOCK.acquire();self.state_locked=True
        store=Store(self.server.database)
        return CityEngine(store,profile)

    def release_state(self):
        if getattr(self,'state_locked',False):
            self.state_locked=False;STATE_LOCK.release()

    def tutor_event(self, data):
        url=getattr(self.server,'tutor_url',None)
        if not url:
            from tutor_service import TutorEvent,guidance
            return guidance(TutorEvent.model_validate(data))
        request=Request(url+'/event',data=json.dumps(data).encode(),headers={'Content-Type':'application/json'})
        with urlopen(request,timeout=5) as response:return json.load(response)

    def do_GET(self):
        parsed=urlsplit(self.path)
        if parsed.path=='/api/health':return self.send_json({'app':'cyberquest3d','version':5,'ready':True,'tutor':bool(getattr(self.server,'tutor_url',None))})
        if parsed.path=='/api/profile':
            engine=None
            try:
                profile=parse_qs(parsed.query).get('profile',['agent'])[0];engine=self.engine(profile)
                self.send_json(snapshot(engine))
            except ValueError as exc:self.send_json({'error':str(exc)},400)
            finally:
                if engine:engine.store.close()
                self.release_state()
            return
        if parsed.path.startswith('/audio/'):
            name=unquote(parsed.path.removeprefix('/audio/'))
            if '/' in name or '\\' in name or name not in {k+'.mp3' for k in ['welcome','ghost','phantom','masquerade','glitch','tower','memory','final','success','warning','dawn','shadow','scan','street']}:return self.send_error(404)
            path=LEGACY/'assets'/'audio'/'cybot_v3'/name
            if not path.exists():return self.send_error(404)
            data=path.read_bytes();self.send_response(200);self.send_header('Content-Type','audio/mpeg');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
        # Runtime databases, logs and Python sources are never browser assets.
        if any(p.lower() in {'data','logs','tests','tools','__pycache__'} for p in Path(unquote(parsed.path)).parts) or unquote(parsed.path).lower().endswith(('.py','.db','.bat')):return self.send_error(404)
        super().do_GET()

    def do_POST(self):
        origin=self.headers.get('Origin')
        allowed={f'http://127.0.0.1:{self.server.server_port}',f'http://localhost:{self.server.server_port}'}
        if origin and origin not in allowed:return self.send_json({'error':'Origin not allowed'},403)
        engine=None
        try:
            length=int(self.headers.get('Content-Length',0))
            if length>32768 or length<2:raise ValueError('Invalid request size')
            if 'application/json' not in self.headers.get('Content-Type',''):raise ValueError('Expected JSON')
            data=json.loads(self.rfile.read(length))
            if not isinstance(data,dict):raise ValueError('Expected JSON object')
            if self.path=='/api/shutdown':
                self.send_json({'stopped':True});threading.Thread(target=self.server.shutdown,daemon=True).start();return
            if self.path=='/api/speech':
                url=getattr(self.server,'tutor_url',None)
                if not url:return self.send_json({'error':'Local speech is unavailable; use browser speech.'},503)
                request=Request(url+'/speech',data=json.dumps({'text':data.get('text','')}).encode(),headers={'Content-Type':'application/json'})
                try:
                    with urlopen(request,timeout=22) as response:body=response.read()
                    self.send_response(200);self.send_header('Content-Type','audio/mpeg');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
                except (HTTPError,URLError,TimeoutError):self.send_json({'error':'English speech unavailable; browser fallback active.'},503)
                return
            engine=self.engine(data.get('profile','agent'))
            city3d=engine.city.setdefault('city3d',{'missions':{},'visited':[]})
            if self.path=='/api/tutor':
                if data.get('event')=='submission':raise ValueError('Submission feedback is generated by the grading endpoint.')
                data['progress']=snapshot(engine);data.pop('score',None)
                try:return self.send_json(self.tutor_event(data))
                except HTTPError as exc:return self.send_json({'error':'Invalid tutor event'},exc.code)
                except (URLError,TimeoutError):return self.send_json({'error':'Tutor temporarily unavailable; local browser rules remain active.'},503)
            if self.path=='/api/simulation':
                url=getattr(self.server,'tutor_url',None)
                if not url:return self.send_json({'error':'Практикалық FastAPI қызметі іске қосылмаған. Ойынды launcher арқылы қайта аш.'},503)
                body={k:data[k] for k in ('profile','mission','action','payload','revision') if k in data}
                body['measured']=snapshot(engine)['skills']
                request=Request(url+'/simulation',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
                try:
                    with urlopen(request,timeout=8) as response:result=json.load(response)
                except HTTPError as exc:
                    detail=json.load(exc).get('detail','Симуляция сұрауы жарамсыз')
                    return self.send_json({'error':detail if isinstance(detail,str) else 'Симуляция сұрауы жарамсыз'},exc.code)
                except (URLError,TimeoutError):return self.send_json({'error':'Практикалық қызмет уақытша қолжетімсіз. Соңғы сақталған күйді қайта жүктеп көр.'},503)
                if data.get('action')=='submit':
                    key=data['mission'];score=result['score'];old=city3d['missions'].get(key,{})
                    city3d['missions'][key]={'score':score,'best':max(score,old.get('best',0)),'lesson':result['brief'],'practical':True}
                    mapping={'crime':[0,1,6],'deepfake':[3,6],'university':[2,4],'time':[4,5],'court':[1,5,6],'arena':[2,4,5],'dna':[5]}
                    engine.award('city3d_'+key,score,[SKILLS[i] for i in mapping[key]],'Практикалық операция аяқталды: '+key)
                    result['profile']=snapshot(engine)
                return self.send_json(result)
            if self.path=='/api/position':
                p=data.get('position',{})
                if not isinstance(p,dict) or any(not isinstance(p.get(k),(float,int)) or not math.isfinite(p[k]) for k in ['x','y','z','yaw']):raise ValueError('Invalid position')
                if abs(p['x'])>210 or abs(p['z'])>210 or not -8<=p['y']<=100:raise ValueError('Position out of bounds')
                city3d['position']={k:p[k] for k in ['x','y','z','yaw']}
                if p.get('world') in ('cyberpunk-city-v1','procedural'):city3d['position']['world']=p['world']
                engine.save('3D қаладағы орын сақталды');return self.send_json({'saved':True})
            if self.path=='/api/visit':
                key=data.get('id')
                if key not in IDS:raise ValueError('Unknown district')
                if key not in city3d['visited']:city3d['visited'].append(key)
                engine.save('3D ғимаратқа кірді: '+key);return self.send_json(snapshot(engine))
            if self.path=='/api/mission':
                key=data.get('id');state=snapshot(engine)
                score,lesson=grade(key,data.get('payload'),state['skills'])
                old=city3d['missions'].get(key,{})
                city3d['missions'][key]={'score':score,'best':max(score,old.get('best',0)),'lesson':lesson}
                mapping={'crime':[0,1,6],'deepfake':[3,6],'university':[2,4],'time':[4,5],'court':[1,5,6],'arena':[2,4,5],'dna':[5]}
                engine.award('city3d_'+key,score,[SKILLS[i] for i in mapping[key]],'3D операция аяқталды: '+key)
                result={'score':score,'lesson':lesson,'profile':snapshot(engine)}
                try:result['tutor']=self.tutor_event({'profile':engine.profile,'event':'submission','mission':key,'state':data.get('payload',{}),'score':score,'progress':result['profile']})
                except Exception:logging.exception('Tutor feedback failed; mission result remains saved')
                return self.send_json(result)
            self.send_json({'error':'Unknown endpoint'},404)
        except (BrokenPipeError,ConnectionAbortedError,ConnectionResetError):
            # Replay/Stop legitimately cancels an in-flight speech response.
            return
        except (ValueError,TypeError,KeyError) as exc:self.send_json({'error':str(exc)},400)
        except Exception:
            logging.exception('Request failed');self.send_json({'error':'Local save failed; see logs/server.log'},500)
        finally:
            if engine:engine.store.close()
            self.release_state()


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);parser.add_argument('--database',type=Path,default=DEFAULT_DATABASE);parser.add_argument('--open',action='store_true');args=parser.parse_args()
    (ROOT/'logs').mkdir(exist_ok=True)
    logging.basicConfig(filename=ROOT/'logs'/'server.log',level=logging.INFO,encoding='utf-8',format='%(asctime)s %(levelname)s %(message)s')
    # Import once into a separate DB: the old GUI may still have an in-memory
    # profile open, so neither application can overwrite the other's progress.
    if args.database.resolve()==DEFAULT_DATABASE.resolve() and not args.database.exists():
        args.database.parent.mkdir(exist_ok=True)
        source=LEGACY/'data'/'cyberquest.db'
        if source.exists():
            backup=ROOT/'data'/'imported_legacy.db'
            if not backup.exists():
                with sqlite3.connect('file:'+source.as_posix()+'?mode=ro',uri=True) as src,sqlite3.connect(backup) as dst:src.backup(dst)
            with sqlite3.connect(backup) as src,sqlite3.connect(args.database) as dst:src.backup(dst)
    from tutor_service import start_tutor
    service,tutor_thread,tutor_url=start_tutor(args.database.with_name(args.database.stem+'_tutor.db'))
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);server.database=args.database;server.tutor_url=tutor_url
    url=f'http://127.0.0.1:{args.port}'
    print('CyberQuest 3D ready:',url,flush=True)
    if args.open:webbrowser.open(url,new=1)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        server.server_close();service.should_exit=True;tutor_thread.join(timeout=5)


if __name__=='__main__':main()

import json
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import Handler,ThreadingHTTPServer
from mission_rules import grade

CORRECT={
 'crime':{'evidence':['auth','token','mail'],'link':'auth-token','theory':'external'},
 'deepfake':{'inspected':['source','time','hash'],'verdict':'verify','contain':True},
 'university':{'guestIsolated':True,'mfa':True,'patched':True,'adminAccess':False},
 'time':{'actions':['isolate','verified','restore']},
 'court':{'evidence':['auth','token'],'rules':['mfa','permissions'],'conclusion':'evidence'},
 'arena':{'answers':['mfa','isolate','patch','segment']}}

class GradingTests(unittest.TestCase):
 def test_six_operations_grade_full_and_bad_solutions_lower(self):
  for key,payload in CORRECT.items():
   with self.subTest(key=key):
    self.assertEqual(grade(key,payload)[0],100)
    self.assertLess(grade(key,{})[0],100)
 def test_unverified_accusation_and_unsafe_recovery_fail(self):
  self.assertLessEqual(grade('crime',{'evidence':['rumor'],'theory':'owner'})[0],45)
  self.assertLessEqual(grade('court',{'evidence':['auth','token'],'rules':['mfa','permissions'],'conclusion':'accuse'})[0],30)
  self.assertEqual(grade('time',{'actions':['verified','restore']})[0],25)
 def test_timeline_rewind_and_invalid_actions(self):
  self.assertEqual(grade('time',{'actions':['isolate','verified','restore','risky','rewind']})[0],100)
  with self.assertRaises(ValueError):grade('time',{'actions':['invented']})
 def test_dna_uses_measured_skills_only(self):
  with self.assertRaises(ValueError):grade('dna',{'skill':'x'},{'x':None})
  self.assertEqual(grade('dna',{'skill':'y'},{'x':85,'y':35,'z':None})[0],100)
  self.assertEqual(grade('dna',{'skill':'x'},{'x':85,'y':35})[0],50)

class HTTPTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.tmp=tempfile.TemporaryDirectory();cls.srv=ThreadingHTTPServer(('127.0.0.1',0),Handler)
  cls.srv.database=Path(cls.tmp.name)/'test.db';cls.base=f'http://127.0.0.1:{cls.srv.server_port}'
  cls.worker=threading.Thread(target=cls.srv.serve_forever,daemon=True);cls.worker.start()
 @classmethod
 def tearDownClass(cls):cls.srv.shutdown();cls.srv.server_close();cls.worker.join();cls.tmp.cleanup()
 def request(self,path,payload=None,origin=None):
  headers={'Content-Type':'application/json'}
  if origin:headers['Origin']=origin
  req=Request(self.base+path,data=None if payload is None else json.dumps(payload).encode(),headers=headers)
  try:
   with urlopen(req) as r:return r.status,json.load(r)
  except HTTPError as e:return e.code,json.load(e)
 def test_health_and_invalid_positions(self):
  self.assertEqual(self.request('/api/health')[1]['app'],'cyberquest3d')
  self.assertEqual(self.request('/api/position',{'position':{'x':999,'y':0,'z':0,'yaw':0}})[0],400)
  self.assertEqual(self.request('/api/profile?profile=unknown')[0],400)
 def test_seven_missions_save_best_results_and_isolate_profiles(self):
  for key,payload in CORRECT.items():
   status,result=self.request('/api/mission',{'profile':'demo','id':key,'payload':payload})
   self.assertEqual(status,200,result);self.assertEqual(result['score'],100)
  skills=result['profile']['skills'];lowest=min((v,k) for k,v in skills.items() if v is not None)[1]
  status,result=self.request('/api/mission',{'profile':'demo','id':'dna','payload':{'skill':lowest}})
  self.assertEqual(status,200,result);self.assertEqual(len(result['profile']['missions']),7)
  self.request('/api/mission',{'profile':'demo','id':'crime','payload':{}})
  state=self.request('/api/profile?profile=demo')[1]
  self.assertEqual(state['missions']['crime']['best'],100)
  self.assertEqual(self.request('/api/profile?profile=agent')[1]['missions'],{})
 def test_visit_and_position_survive_new_db_connection(self):
  p={'x':16,'y':0,'z':40,'yaw':.5}
  self.assertEqual(self.request('/api/position',{'profile':'agent','position':p})[0],200)
  self.request('/api/visit',{'profile':'agent','id':'university'})
  state=self.request('/api/profile?profile=agent')[1]
  self.assertEqual(state['position'],p);self.assertIn('university',state['visited'])
 def test_cross_origin_writes_are_rejected(self):
  self.assertEqual(self.request('/api/visit',{'id':'crime'},'https://untrusted.example')[0],403)
 def test_malformed_requests_are_rejected(self):
  self.assertEqual(self.request('/api/visit',[])[0],400)
  self.assertEqual(self.request('/api/mission',{'id':'invented','payload':{}})[0],400)
  for path in ['/server.py','/SERVER.PY','/data/cyberquest3d.db','/logs/server.log']:
   with self.assertRaises(HTTPError) as error:urlopen(self.base+path)
   self.assertEqual(error.exception.code,404)
 def test_parallel_saves_do_not_lose_mission_results(self):
  jobs=[('/api/mission',{'profile':'demo','id':key,'payload':payload}) for key,payload in CORRECT.items()]
  jobs += [('/api/position',{'profile':'demo','position':{'x':n,'y':0,'z':40,'yaw':0}}) for n in range(12)]
  with ThreadPoolExecutor(max_workers=6) as pool:
   results=list(pool.map(lambda job:self.request(*job),jobs))
  self.assertTrue(all(status==200 for status,_ in results))
  state=self.request('/api/profile?profile=demo')[1]
  self.assertTrue(set(CORRECT)<=state['missions'].keys())
 def test_static_module_reload_returns_complete_content(self):
  req=Request(self.base+'/src/main.js',headers={'If-Modified-Since':'Wed, 01 Jan 2099 00:00:00 GMT'})
  with urlopen(req) as response:
   self.assertEqual(response.status,200)
   self.assertIn(b'class Application',response.read())
   self.assertIn('no-store',response.headers.get('Cache-Control'))
 def test_concurrent_module_graph_responses_are_complete(self):
  import hashlib
  root=Path(__file__).resolve().parents[1]
  paths=['src/main.js','src/practical.js','src/robot-voice.js','src/character.js','vendor/three/build/three.module.js','vendor/three/examples/jsm/loaders/GLTFLoader.js']*5
  def read(path):
   with urlopen(self.base+'/'+path,timeout=10) as response:
    actual=response.read();self.assertEqual(len(actual),int(response.headers['Content-Length']))
    self.assertEqual(hashlib.sha256(actual).digest(),hashlib.sha256((root/path).read_bytes()).digest())
  with ThreadPoolExecutor(max_workers=24) as pool:list(pool.map(read,paths))
 def test_persistent_connection_can_load_modules_and_save_progress(self):
  from http.client import HTTPConnection
  connection=HTTPConnection('127.0.0.1',self.srv.server_port,timeout=5)
  try:
   connection.request('GET','/api/health');response=connection.getresponse();self.assertEqual(response.version,11);self.assertTrue(json.loads(response.read())['ready'])
   connection.request('GET','/src/main.js');response=connection.getresponse();self.assertEqual(response.status,200);self.assertIn(b'class Application',response.read())
   body=json.dumps({'profile':'demo','id':'crime'});connection.request('POST','/api/visit',body,{'Content-Type':'application/json'});response=connection.getresponse();self.assertEqual(response.status,200);self.assertIn('crime',json.loads(response.read())['visited'])
   connection.request('GET','/api/profile?profile=demo');response=connection.getresponse();self.assertEqual(response.status,200);self.assertIn('crime',json.loads(response.read())['visited'])
  finally:connection.close()

if __name__=='__main__':unittest.main(verbosity=2)

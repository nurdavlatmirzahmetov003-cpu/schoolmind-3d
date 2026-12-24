import json
import os
import sqlite3
import tempfile
import unittest
import wave
from pathlib import Path

from fastapi.testclient import TestClient
from tutor_service import TutorEvent, TutorStore, create_app, derived_state, guidance, LocalSpeech
from test_server import CORRECT
from server import Handler, ThreadingHTTPServer
from tutor_service import start_tutor
import threading
from urllib.request import Request, urlopen
from urllib.error import HTTPError


class TutorTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name)/'tutor.db'
  self.store=TutorStore(self.path);self.client=TestClient(create_app(self.path))
 def tearDown(self):self.client.close();self.tmp.cleanup()
 def event(self,**kwargs):return self.store.handle(TutorEvent(**kwargs))
 def test_feedback_changes_when_actual_university_policy_changes(self):
  a=self.event(event='action',mission='university',state={'adminAccess':True})
  b=self.event(event='action',mission='university',state={'adminAccess':False,'guestIsolated':False})
  c=self.event(event='action',mission='university',state=CORRECT['university'])
  self.assertEqual(a['issue'],'adminAccess');self.assertEqual(b['issue'],'guestIsolated')
  self.assertIsNone(c['issue']);self.assertNotEqual(a['text'],b['text'])
 def test_all_missions_have_contextual_mistake_feedback(self):
  bad={'crime':{'theory':'owner'},'deepfake':{'verdict':'ai'},'university':{'adminAccess':True},'time':{'actions':['corrupt']},'court':{'conclusion':'accuse'},'arena':{'answers':['patch']},'dna':{}}
  for mission,state in bad.items():
   with self.subTest(mission=mission):
    r=self.event(event='explain',mission=mission,state=state)
    self.assertIsNotNone(r['issue']);self.assertGreater(len(r['text']),50);self.assertEqual(r['language'],'kk-KZ')
    self.assertEqual(r['totalSteps'],3);self.assertEqual(r['source'],'local-rules')
 def test_hint_levels_escalate_and_new_attempt_resets(self):
  body=dict(mission='crime',state={'theory':'owner'})
  first=self.event(event='hint',**body);second=self.event(event='hint',**body);third=self.event(event='hint',**body)
  self.assertEqual([r['hintLevel'] for r in [first,second,third]],[0,1,2]);self.assertLess(len(first['text']),len(third['text']))
  self.event(event='action',action='reset',**body)
  self.assertEqual(self.event(event='hint',**body)['hintLevel'],0)
 def test_profiles_persistence_and_last_real_state(self):
  self.event(profile='agent',event='action',mission='crime',state={'theory':'owner'})
  again=TutorStore(self.path).handle(TutorEvent(profile='agent',event='hint',mission='crime'))
  self.assertEqual(again['issue'],'theory')
  self.assertEqual(self.event(profile='demo',event='hint',mission='crime')['hintLevel'],0)
  with sqlite3.connect(self.path) as db:self.assertEqual(db.execute('SELECT count(*) FROM tutor_events').fetchone()[0],3)
 def test_timeline_analysis_uses_rewind_state_and_arena_uses_actual_waves(self):
  bad=derived_state('time',{'actions':['verified','restore']},{})
  self.assertFalse(bad['restored']);self.assertEqual(bad['integrity'],20)
  good=derived_state('time',{'actions':['isolate','verified','restore','risky','rewind']},{})
  self.assertTrue(good['restored']);self.assertEqual(good['integrity'],100)
  self.assertEqual(derived_state('arena',{'answers':['mfa','patch']},{})['wrongWave'],1)
 def test_real_scores_and_dna_measurements_drive_feedback(self):
  r=self.event(event='submission',mission='university',state=CORRECT['university'],score=100)
  self.assertEqual(r['expression'],'happy');self.assertEqual(r['score'],100)
  r=self.event(event='hint',mission='dna',state={'skill':'strong'},progress={'skills':{'strong':90,'weak':40,'unknown':None}})
  self.assertEqual(r['issue'],'weakChoice')
  r=self.event(event='hint',mission='dna',state={'skill':'weak'},progress={'skills':{'strong':90,'weak':40,'unknown':None}})
  self.assertIsNone(r['issue'])
 def test_fastapi_validates_requests_and_exposes_honest_mode(self):
  self.assertEqual(self.client.get('/health').json()['service'],'FastAPI')
  for invalid in [{'mission':'invented'},{'event':'magic-ai'},{'state':{'answers':'mfa'}},{'question':'x'*501},{'state':{'a':[[1]]}}]:
   self.assertEqual(self.client.post('/event',json=invalid).status_code,422)
  r=self.client.post('/event',json={'event':'question','question':'What is tomorrow\'s weather?'}).json()
  self.assertIn('жергілікті',r['text']);self.assertNotIn('weather forecast',r['text'])
 @unittest.skipUnless(os.name=='nt','Offline Windows speech')
 def test_local_english_voice_produces_cached_valid_audio(self):
  speech=LocalSpeech(Path(self.tmp.name)/'voice');p=speech.render('Hello Agent Nova. Your secure channel is ready.')
  with wave.open(str(p)) as audio:
   self.assertGreater(audio.getnframes()/audio.getframerate(),1);self.assertGreaterEqual(audio.getframerate(),16000)
  modified=p.stat().st_mtime;self.assertEqual(speech.render('Hello Agent Nova. Your secure channel is ready.'),p);self.assertEqual(p.stat().st_mtime,modified)


class TutorBridgeTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.tmp=tempfile.TemporaryDirectory();directory=Path(cls.tmp.name)
  cls.service,cls.tutor_thread,url=start_tutor(directory/'tutor.db')
  cls.host=ThreadingHTTPServer(('127.0.0.1',0),Handler);cls.host.database=directory/'game.db';cls.host.tutor_url=url
  cls.worker=threading.Thread(target=cls.host.serve_forever,daemon=True);cls.worker.start();cls.base=f'http://127.0.0.1:{cls.host.server_port}'
 @classmethod
 def tearDownClass(cls):
  cls.host.shutdown();cls.host.server_close();cls.worker.join();cls.service.should_exit=True;cls.tutor_thread.join(5);cls.tmp.cleanup()
 def post(self,path,body,origin=None):
  headers={'Content-Type':'application/json'}
  if origin:headers['Origin']=origin
  req=Request(self.base+path,data=json.dumps(body).encode(),headers=headers)
  try:
   with urlopen(req,timeout=20) as r:return r.status,json.load(r)
  except HTTPError as e:return e.code,json.load(e)
 def test_bridge_uses_saved_progress_and_cannot_spoof_success(self):
  status,result=self.post('/api/tutor',{'profile':'demo','event':'progress','progress':{'xp':999999,'missions':{'fake':{}}}})
  self.assertEqual(status,200);self.assertEqual(result['xp'],0);self.assertEqual(result['completed'],0)
  self.assertEqual(self.post('/api/tutor',{'event':'submission','score':100,'mission':'crime'})[0],400)
  self.assertEqual(self.post('/api/tutor',{'event':'hint'},'https://untrusted.example')[0],403)
  self.assertEqual(self.post('/api/tutor',{'mission':'invented'})[0],422)
 def test_actual_grading_logs_real_attempt_and_teaches_the_specific_mistake(self):
  status,result=self.post('/api/mission',{'profile':'agent','id':'crime','payload':{'theory':'owner','evidence':['rumor']}})
  self.assertEqual(status,200);self.assertLess(result['score'],100)
  self.assertEqual(result['tutor']['issue'],'theory');self.assertEqual(result['tutor']['score'],result['score'])
  self.assertTrue(result['tutor']['eventId'])
  status,result=self.post('/api/mission',{'profile':'agent','id':'crime','payload':CORRECT['crime']})
  self.assertEqual(result['score'],100);self.assertEqual(result['tutor']['expression'],'happy')
  with sqlite3.connect(Path(self.tmp.name)/'tutor.db') as db:
   self.assertEqual(db.execute("SELECT count(*) FROM tutor_events WHERE profile='agent' AND event='submission'").fetchone()[0],2)
 def test_practical_simulations_save_all_seven_and_ignore_client_supplied_scores(self):
  from test_simulation import SCENARIOS
  for mission in ['crime','deepfake','university','time','court','arena']:
   for line in SCENARIOS[mission]:
    status,r=self.post('/api/simulation',{'profile':'demo','mission':mission,'action':'command','payload':{'line':line}})
    self.assertEqual(status,200,r);self.assertFalse(r['message'].startswith('Қате:'),(mission,line,r['message']))
   status,r=self.post('/api/simulation',{'profile':'demo','mission':mission,'action':'submit','payload':{'score':0}})
   self.assertEqual(status,200,r);self.assertEqual(r['score'],100);self.assertTrue(r['profile']['missions'][mission]['practical'])
  status,r=self.post('/api/simulation',{'profile':'demo','mission':'dna','action':'open','measured':{'invented':0}})
  self.assertEqual(status,200);self.assertNotIn('invented',r['measurements']);self.assertTrue(r['measurements'])
  for line in ['cat /home/nova/skills.csv','plan 1','cat /home/nova/inbox/alert.eml','browse https://uni.example.invalid','quarantine /home/nova/downloads/update.bin','assess','write /reports/notes.txt "Фишингті анықтау бағытын жаттықтырдым. Ресми доменді салыстырып, күмәнді тіркемені карантинге жібердім."','export']:
   status,r=self.post('/api/simulation',{'profile':'demo','mission':'dna','action':'command','payload':{'line':line}})
   self.assertFalse(r['message'].startswith('Қате:'),(line,r['message']))
  status,r=self.post('/api/simulation',{'profile':'demo','mission':'dna','action':'submit'})
  self.assertEqual(status,200,r);self.assertEqual(len(r['profile']['missions']),7)
 def test_speech_endpoint_serves_cached_native_kazakh_audio(self):
  from kazakh_voice import KK,chunks
  req=Request(self.base+'/api/speech',data=json.dumps({'text':chunks(KK['greeting'])[0]}).encode(),headers={'Content-Type':'application/json'})
  with urlopen(req,timeout=5) as r:
   self.assertEqual(r.status,200);self.assertIn('audio/mpeg',r.headers['Content-Type']);self.assertGreater(len(r.read()),1000)


if __name__=='__main__':unittest.main(verbosity=2)

import json
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from contextlib import closing
from fastapi.testclient import TestClient as RawClient
from auth_support import TestClient
from app.main import app
from app.services import store, missions
from app.services.mission_catalog import LEGACY_BY_ID, SCHOOL_MISSIONS


SOLUTIONS={
 'game-privacy':[('chat-inspect',''),('chat-choice','nickname'),('tell-adult','')],
 'gift-link':[('chat-inspect',''),('chat-choice','ignore'),('tell-adult','')],
 'attachment-quarantine':[('attachment-info','program'),('quarantine-attachment','program'),('report-attachment','сабақ.pdf.exe файлы орындалатын бағдарлама, карантинге жіберілді.')],
 'mail-trace':[('headers','m1'),('quarantine','m1'),('report','cyberquest-verify.example домені күмәнді, хат карантинге жіберілді.')],
 'password-vault':[('password','Сынақ үшін ұзын құпия тіркес 2026'),('mfa','482913'),('revoke','tablet-07')],
 'wifi-rescue':[('scan',''),('connect','academy'),('auto','off')],
 'privacy-lock':[('inspect','privacy.txt'),('private',''),('location','deny')],
 'update-shield':[('inspect','manifest.txt'),('terminal','sha256sum browser-1.3.1.pkg'),('install',''),('restart','')],
 'backup-restore':[('inspect','backup.log'),('restore','clean-0900'),('verify-files','')],
 'log-hunt':[('inspect','logs'),('terminal','grep failed auth.log'),('block','198.51.100.24'),('revoke','remote-19'),('report','198.51.100.24 мекенжайы бұғатталды және бөтен сеанс жабылды.')],
 'web-repair':[('inspect','issue.txt'),('save-code','function renderMessage(output, message) { output.textContent = message; }'),('web-test','')],
 'secret-vault':[('inspect','config.json'),('terminal','scan-secrets config.json'),('rotate',''),('save-code','{"api_key":"ENV:ACADEMY_KEY","service":"academy"}')],
 'incident-response':[('inspect','logs'),('isolate','agent-07'),('block','203.0.113.66'),('restore','clean-1400'),('report','203.0.113.66 бұғатталды, agent-07 оқшауланып, таза көшірме қайтарылды.')],
 'least-privilege':[('inspect','audit.txt'),('access-policy','read:catalog, write:orders'),('policy-test','')],
 'network-defense':[('inspect','network.txt'),('network-policy',json.dumps({'https':True,'ssh_network':'10.10.0.0/24','default_deny':True})),('policy-test','')],
}

class MissionTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.old=store.DB_PATH
  store.DB_PATH=Path(self.temp.name)/'missions.sqlite3';self.client=TestClient(app)
 def tearDown(self):
  self.client.close();store.DB_PATH=self.old;self.temp.cleanup()
 def action(self,mid,action,value=''):
  return self.client.post('/api/missions/'+mid+'/actions',json={'action':action,'value':value})
 def solve(self,mid):
  response=self.client.post('/api/missions/'+mid+'/start');self.assertEqual(response.status_code,200,response.text)
  for action,value in SOLUTIONS[mid]:
   result=self.action(mid,action,value);self.assertEqual(result.status_code,200,(mid,action,result.text))
  return self.action(mid,'finish')
 def test_catalog_pages_and_server_side_unlocks(self):
  data=self.client.get('/api/missions').json()
  self.assertEqual(data['total'],6);self.assertEqual(data['completed'],0)
  self.assertEqual([(g['title'],g['subtitle'],g['total']) for g in data['groups']],[
   ('Бастауыш сыныптар','1–4-сыныптар',2),('Орта сыныптар','5–9-сыныптар',2),
   ('Жоғары сыныптар','10–11-сыныптар',2),
  ])
  self.assertEqual([m['id'] for m in data['missions']],[m['id'] for m in SCHOOL_MISSIONS])
  self.assertEqual(sum(m['unlocked'] for m in data['missions']),3)
  self.assertEqual(self.client.get('/missions').status_code,200)
  self.assertIn('CyberQuest',self.client.get('/missions/mail-trace').text)
  self.assertEqual(self.client.post('/api/missions/gift-link/start').status_code,403)
  self.assertEqual(self.client.post('/api/missions/no-such/start').status_code,404)
  self.assertEqual(self.client.post('/api/missions/selection',json={'group':'advanced'}).status_code,200)
  self.assertEqual(self.client.get('/api/missions').json()['selected_group'],'advanced')
 def test_every_simulation_and_cross_page_xp_statistics(self):
  total=0
  for item in SCHOOL_MISSIONS:
   result=self.solve(item['id']);self.assertEqual(result.status_code,200,result.text)
   self.assertEqual(result.json()['awarded'],item['xp']);total+=item['xp']
   self.assertEqual(self.action(item['id'],'finish').json()['awarded'],0)
   self.assertEqual(self.client.get('/api/dashboard').json()['xp'],total)
   self.assertTrue(self.client.get('/api/dashboard').json()['mission_complete'])
  data=self.client.get('/api/missions').json()
  self.assertEqual(data['completed'],6);self.assertEqual(data['percent'],100)
  self.assertEqual(data['level'],1+total//500)
  self.assertTrue(next(level['unlocked'] for level in data['levels'] if level['level']==data['level']))
  self.assertFalse(any(level['unlocked'] for level in data['levels'] if level['level']>data['level']))
  saved=self.client.get('/api/missions/mail-trace/run').json()
  self.assertGreaterEqual(saved['active_seconds'],0)
  stats=self.client.get('/api/statistics').json()
  self.assertEqual(stats['overview']['completed_missions'],6)
  self.assertEqual(stats['completed_scenarios'],6)
  reports=self.client.get('/api/statistics/reports').json()['reports']
  self.assertTrue(all(r['title'] and r['correct'] for r in reports))
 def test_invalid_actions_cannot_award_or_skip_prerequisites(self):
  self.client.post('/api/missions/mail-trace/start')
  self.assertEqual(self.action('mail-trace','finish').status_code,409)
  self.assertEqual(self.action('mail-trace','quarantine','m1').status_code,409)
  self.assertEqual(self.action('mail-trace','private').status_code,422)
  self.action('mail-trace','headers','m1')
  self.assertEqual(self.action('mail-trace','quarantine','m2').status_code,422)
  self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)
 def test_resume_isolation_and_sensitive_inputs_are_not_logged(self):
  self.solve('mail-trace')
  first=self.client.post('/api/missions/password-vault/start').json()
  secret='A simulated password phrase for storage check'
  self.action('password-vault','password',secret)
  second=self.client.post('/api/missions/password-vault/start').json()
  self.assertEqual(first['training_id'],second['training_id'])
  self.assertIn('password',second['state']['done'])
  self.assertNotIn(secret,json.dumps(second))
  with RawClient(app) as other:
   other.post('/api/auth/register',json={'name':'Екінші оқушы','email':'second@mission.test','password':'A separate test password 2026'})
   self.assertEqual(other.get('/api/missions').json()['completed'],0)
   self.assertEqual(other.get('/api/dashboard').json()['xp'],0)
   self.assertEqual(other.get('/api/missions/password-vault/run').status_code,404)
   self.assertEqual(other.post('/api/missions/backup-restore/start').status_code,403)
  with closing(missions.connect()) as db:
   self.assertNotIn(secret,' '.join(str(tuple(r)) for r in db.execute('SELECT * FROM mission_events')))
 def test_concurrent_finishes_only_reward_once(self):
  self.client.post('/api/missions/mail-trace/start')
  for action,value in SOLUTIONS['mail-trace']:self.action('mail-trace',action,value)
  cookies=dict(self.client.cookies)
  def finish(_):
   with RawClient(app,cookies=cookies) as client:return client.post('/api/missions/mail-trace/actions',json={'action':'finish'}).json()
  with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(finish,[1,2]))
  self.assertEqual(sum(r['awarded'] for r in results),50)
  self.assertEqual(self.client.get('/api/dashboard').json()['xp'],50)
 def test_terminal_is_a_parser_and_code_is_never_executed(self):
  self.client.post('/api/missions/log-hunt/start');self.action('log-hunt','inspect','logs')
  self.assertEqual(self.action('log-hunt','terminal','Get-Content C:/Windows/win.ini').status_code,422)
  self.solve('log-hunt')
  self.client.post('/api/missions/web-repair/start');self.action('web-repair','inspect','issue.txt')
  self.assertEqual(self.action('web-repair','save-code','fetch("https://example.com")').status_code,422)

 def test_new_simulations_reject_unsafe_choices_and_skipped_steps(self):
  self.client.post('/api/missions/game-privacy/start')
  self.assertEqual(self.action('game-privacy','tell-adult').status_code,409)
  self.action('game-privacy','chat-inspect')
  self.assertEqual(self.action('game-privacy','chat-choice','address').status_code,422)
  self.solve('game-privacy')
  self.client.post('/api/missions/gift-link/start')
  self.action('gift-link','chat-inspect')
  self.assertEqual(self.action('gift-link','chat-choice','open').status_code,422)
  self.solve('mail-trace')
  self.client.post('/api/missions/attachment-quarantine/start')
  self.assertEqual(self.action('attachment-quarantine','quarantine-attachment','program').status_code,409)
  self.action('attachment-quarantine','attachment-info','program')
  self.assertEqual(self.action('attachment-quarantine','quarantine-attachment','notes').status_code,422)
  self.assertEqual(self.action('attachment-quarantine','report-attachment','сабақ.pdf.exe файлы тексерілді.').status_code,409)

 def test_old_catalog_rows_and_saved_preferences_remain_compatible(self):
  self.client.get('/api/missions')
  with closing(missions.connect()) as db,db:
   db.execute("UPDATE mission_definitions SET value=? WHERE id='backup-restore'",
              (json.dumps(LEGACY_BY_ID['backup-restore']),))
   db.execute("INSERT INTO mission_preferences VALUES (1,'professional')")
  data=self.client.get('/api/missions').json()
  self.assertEqual(data['selected_group'],'advanced')
  backup=next(m for m in data['missions'] if m['id']=='backup-restore')
  self.assertEqual(backup['group'],'advanced')
  self.assertEqual(self.client.post('/api/missions/backup-restore/start').status_code,403)
  self.solve('password-vault')
  self.assertEqual(self.client.post('/api/missions/backup-restore/start').status_code,200)

if __name__=='__main__':unittest.main()

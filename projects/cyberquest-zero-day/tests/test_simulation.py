import tempfile
import unittest
from pathlib import Path
from simulation import SimulationStore,AUTH,digest

CRIME=['cat /home/nova/inbox/alert.eml','cat /var/log/auth.log','cp /var/log/auth.log /evidence/auth.log','sha256sum /evidence/auth.log','quarantine /home/nova/downloads/update.bin','revoke T9','ufw deny 198.51.100.24 10.10.0.20 443','capture','export']
SCENARIOS={
 'crime':CRIME,
 'deepfake':['hold on','cat /media/original.meta','cat /media/copy.meta','sha256sum /media/original.meta','sha256sum /media/copy.meta','compare /media/original.meta /media/copy.meta','browse https://uni.example.invalid','source-check','write /reports/notes.txt "Хэштер мен уақыттар өзгеше. Автор ресми каталог арқылы тексерілді. AI қолданылғанын бұл айырмашылықтар дәлелдемейді."','export'],
 'university':['capture','ufw deny 10.20.0.14 10.10.0.20 443','mfa on','patch','capture','export'],
 'time':['checkpoint','cat /var/log/incident.log','cat /backups/manifest.sha256','isolate on','verify /backups/clean/grades.csv','restore /backups/clean/grades.csv','sha256sum /srv/archive/grades.csv','isolate off','capture','export'],
 'court':['cat /var/log/auth.log','cat /var/log/camera.log','cp /var/log/auth.log /evidence/auth.log','sha256sum /evidence/auth.log','seal /evidence/auth.log','cp /var/log/camera.log /evidence/camera.log','sha256sum /evidence/camera.log','seal /evidence/camera.log','cp /case/witness.txt /evidence/export.txt','redact /evidence/export.txt','write /reports/notes.txt "Журнал сессияның қолданылғанын көрсетеді. Аккаунт иесінің жеке кінәсі дәлелденбеген. Түпнұсқалар сақталды."','export'],
 'arena':['mfa on','revoke T9','quarantine /home/nova/downloads/update.bin','isolate on','patch','ufw deny 10.20.0.14 10.10.0.20 443','attack','attack','attack','attack','capture','export'],
 'dna':['cat /home/nova/skills.csv','plan 1','ufw deny 10.20.0.14 10.10.0.20 443','capture','assess','write /reports/notes.txt "Өлшенген желі қауіпсіздігі бағытын жетілдірдім. Қонақ архивке өтпейді, әкімші жолы жұмыс істейді."','export']
}
class PracticalPrototypeTests(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.store=SimulationStore(Path(self.tmp.name)/'lab.db')
 def tearDown(self):self.tmp.cleanup()
 def runline(self,line,mission='crime'):
  return self.store.process('demo',mission,'command',{'line':line})
 def test_complete_crime_scenario_from_inspection_to_persisted_report(self):
  for line in CRIME:r=self.runline(line);self.assertFalse(r['message'].startswith('Қате:'),(line,r['message']))
  self.assertEqual(r['score'],100);self.assertTrue(r['report']);self.assertEqual(r['evidence']['/evidence/auth.log'],digest(AUTH))
  self.assertNotIn('/home/nova/downloads/update.bin',r['files'])
  result=self.store.process('demo','crime','submit');self.assertEqual(result['score'],100)
  self.assertEqual(SimulationStore(self.store.database).process('demo','crime')['report'],r['report'])
 def test_mistakes_have_effects_and_checkpoint_recovers(self):
  self.runline('checkpoint');bad=self.runline('capture');self.assertLess(bad['integrity'],100);self.assertGreater(bad['leaked'],0)
  restored=self.runline('undo');self.assertEqual(restored['integrity'],100);self.assertEqual(restored['leaked'],0)
 def test_quarantined_files_do_not_reappear_and_restored_malware_is_detected(self):
  self.runline('quarantine /home/nova/downloads/update.bin')
  self.assertNotIn('/home/nova/downloads/update.bin',self.store.process('demo','crime')['files'])
  self.runline('cp /quarantine/update.bin /home/nova/downloads/update.bin')
  r=self.runline('capture');self.assertGreater(r['leaked'],0)
 def test_deny_all_breaks_service_and_rule_deletion_recovers(self):
  self.runline('ufw deny any any any');bad=self.runline('capture');self.assertFalse(bad['availability'])
  self.runline('ufw delete 1');good=self.runline('capture');self.assertTrue(good['availability'])
 def test_isolation_no_shell_no_host_paths_no_real_networks(self):
  for line in ['cat C:\\Windows\\win.ini','cat /etc/passwd','ls; whoami','cat $(whoami)','curl https://example.com','ping 8.8.8.8','python -c print(1)']:
   self.assertTrue(self.runline(line)['message'].startswith('Қате:'),line)
  self.assertIn('nova',self.runline('whoami')['message'])
 def test_cannot_submit_spoofed_completion_and_profiles_are_isolated(self):
  with self.assertRaises(ValueError):self.store.process('demo','crime','submit',{'score':100})
  self.runline('mfa on');self.assertFalse(self.store.process('agent','crime')['mfa'])
  with self.assertRaises(ValueError):self.store.process('demo','crime','command',{'line':'mfa off'},revision=0)

class SevenPracticalModulesTests(unittest.TestCase):
 def test_complete_all_seven_distinct_scenarios(self):
  with tempfile.TemporaryDirectory() as tmp:
   store=SimulationStore(Path(tmp)/'seven.db')
   for mission,lines in SCENARIOS.items():
    with self.subTest(mission=mission):
     for line in lines:
      r=store.process('demo',mission,'command',{'line':line},measured={'Желі қауіпсіздігі':40,'Кибертергеу':85})
      self.assertFalse(r['message'].startswith('Қате:'),(line,r['message']))
     self.assertEqual(r['score'],100,r['goals']);self.assertIsNotNone(r['report'])
     self.assertEqual(store.process('demo',mission,'submit')['score'],100)
 def test_unsafe_restore_changes_integrity_and_good_restore_requires_rehash(self):
  with tempfile.TemporaryDirectory() as tmp:
   store=SimulationStore(Path(tmp)/'recover.db');r=store.process('demo','time','command',{'line':'restore /backups/clean/grades.csv'})
   self.assertLess(r['integrity'],40);self.assertFalse(r['restored'])
   for line in ['isolate on','verify /backups/clean/grades.csv','sha256sum /srv/archive/grades.csv','restore /backups/clean/grades.csv']:
    r=store.process('demo','time','command',{'line':line})
   self.assertEqual(r['integrity'],100);self.assertNotIn('/srv/archive/grades.csv',r['hashes'])
 def test_sealed_evidence_cannot_be_overwritten_and_redaction_preserves_source(self):
  with tempfile.TemporaryDirectory() as tmp:
   store=SimulationStore(Path(tmp)/'evidence.db')
   for line in SCENARIOS['court'][:-1]:r=store.process('demo','court','command',{'line':line})
   self.assertIn('A01',r['files']['/case/witness.txt']);self.assertNotIn('A01',r['files']['/evidence/export.txt'])
   r=store.process('demo','court','command',{'line':'cp /case/witness.txt /evidence/auth.log'});self.assertTrue(r['message'].startswith('Қате:'))
 def test_arena_has_real_damage_and_retry_retains_controls(self):
  with tempfile.TemporaryDirectory() as tmp:
   store=SimulationStore(Path(tmp)/'arena.db');r=store.process('demo','arena','command',{'line':'attack'})
   self.assertEqual(r['wave'],1);self.assertLess(r['integrity'],100);self.assertFalse(r['waveHistory'][0]['blocked'])
   store.process('demo','arena','command',{'line':'mfa on'});r=store.process('demo','arena','command',{'line':'retrywaves'})
   self.assertTrue(r['mfa']);self.assertEqual(r['wave'],0)
 def test_camera_feedback_is_relevant_and_clears_after_recovery(self):
  with tempfile.TemporaryDirectory() as tmp:
   store=SimulationStore(Path(tmp)/'camera.db');r=store.process('demo','court','command',{'line':'camera server off'})
   self.assertIn('камера',r['tutor']['text']);self.assertFalse(r['cameras']['server'])
   r=store.process('demo','court','command',{'line':'camera server on'})
   self.assertTrue(r['cameras']['server']);self.assertEqual(r['mistake'],'')

class KazakhVoiceTests(unittest.TestCase):
 def test_native_kazakh_prepared_audio_exists_and_arbitrary_player_text_is_rejected(self):
  from kazakh_voice import KazakhSpeech,KK,chunks,ROOT
  voice=KazakhSpeech(ROOT/'assets/audio/kk')
  for part in chunks(KK['greeting']):
   target=voice.render(part);self.assertGreater(target.stat().st_size,1000);self.assertEqual(target.suffix,'.mp3')
  with self.assertRaises(RuntimeError):voice.render('PRIVATE USER NOTE / NOT AN AUTHORED TUTOR PHRASE')
 def test_all_default_tutor_lines_use_the_native_kazakh_phrase_catalog(self):
  from kazakh_voice import authored_phrases,chunks
  from simulation import SPECS,fresh,tutor
  allowed=authored_phrases()
  for mission in SPECS:
   for intent in ('hint','explain','lesson'):
    response=tutor(fresh(mission),intent)
    self.assertTrue(all(part in allowed for part in chunks(response['text'])),response['text'])

if __name__=='__main__':unittest.main(verbosity=2)

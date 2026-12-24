from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
import tempfile
import unittest
from auth_support import TestClient
from app.main import app
from app.services import store


class LabTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.original=store.DB_PATH
        store.DB_PATH=Path(self.temp.name)/'labs.sqlite3'
        self.client=TestClient(app)
        self.base='/api/labs/phishing-trace'

    def tearDown(self):
        store.DB_PATH=self.original
        self.temp.cleanup()

    def tool(self,operation,value):
        response=self.client.post(self.base+'/tool',json={'operation':operation,'value':value})
        self.assertEqual(response.status_code,200)
        return response.json()

    def submit(self,challenge,findings):
        response=self.client.post(self.base+'/submit',json={'challenge':challenge,'findings':findings})
        self.assertEqual(response.status_code,200)
        return response.json()

    def headers(self):
        self.tool('headers','M-1042')
        return self.submit('headers',{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'})

    def trace(self):
        self.tool('analyze_url','https://login.cyberquest-verify.example/session/confirm?ticket=1042')
        self.tool('read_file','redirects.log')
        self.tool('read_file','dns-cache.csv')
        return self.submit('trace',{'destination_domain':'collect.cq-audit.example','destination_ip':'203.0.113.77'})

    def containment(self):
        self.tool('quarantine','M-1042')
        self.tool('block_domain','login.cyberquest-verify.example')
        self.tool('block_domain','collect.cq-audit.example')
        return self.submit('containment',{'summary':'cyberquest-verify.example доменінен келген жалған хаттың соңғы қабылдаушысы 203.0.113.77 болды. Хат карантинге жіберілді, екі қауіпті веб-домен бұғатталды.'})

    def test_nine_labs_new_profile_zero_and_reused_shell(self):
        data=self.client.get('/api/labs').json()
        self.assertEqual(len(data['labs']),9)
        self.assertEqual([l['id'] for l in data['labs'] if l['available']], ['phishing-trace','password-forge'])
        self.assertTrue(all(l['progress']==0 for l in data['labs']))
        for url in ['/labs','/labs/phishing-trace','/labs/malware-vault?view=challenges']:
            page=self.client.get(url)
            self.assertEqual(page.status_code,200)
            self.assertEqual(page.text.count('id="sidebar"'),1)
            self.assertEqual(page.text.count('class="topbar"'),1)
            self.assertEqual(page.text.count('class="nexo-card"'),1)
        for lab in data['labs']:
            for view in ['overview','challenges','leaderboard']:
                page=self.client.get('/labs/'+lab['id']+'?view='+view)
                self.assertEqual(page.status_code,200)
                self.assertIn(lab['title']+' · CyberQuest',page.text)
            self.assertEqual(self.client.get('/api/labs/'+lab['id']+'/leaderboard').status_code,200)
            asset='/static/assets/training-lab.webp' if lab['art']=='network' else '/static/assets/labs/'+lab['art']+'.webp'
            self.assertEqual(self.client.get(asset).status_code,200)
        home=self.client.get('/api/dashboard').json()
        self.assertEqual(home['xp'],0)
        self.assertEqual(home['labs'],0)
        self.assertEqual(home['lab_total'],9)

    def test_workstation_mail_and_browser_actions_are_local_and_persisted(self):
        started=self.client.post(self.base+'/start').json()
        self.assertEqual(len(started['mailbox']),3)
        self.assertFalse(started['run']['completed'])
        self.assertNotIn('headers',started['mailbox'][1])
        self.assertTrue(self.tool('open_mail','M-1042')['correct'])
        headers=self.tool('headers','M-1042')
        self.assertEqual(headers['fields']['From'],'support@cyberquest-verify.example')
        self.assertEqual(headers['fields']['Reply-To'],'audit@account-review.example')

        trusted=started['mailbox'][0]['url']
        self.assertEqual(self.tool('browse',trusted)['page'],'plan')
        self.assertEqual(self.tool('analyze_url',trusted)['chain'][0]['status'],'200')
        self.assertFalse(self.tool('browse','https://outside.example/')['correct'])
        attack=started['mailbox'][1]['url']
        self.assertEqual(self.tool('browse',attack)['page'],'verification')
        self.assertEqual(self.tool('browse','https://collect.cq-audit.example/submit')['page'],'receiver')
        self.assertTrue(self.tool('block_domain','login.cyberquest-verify.example')['correct'])
        self.assertEqual(self.tool('browse',attack)['page'],'blocked')
        self.assertEqual(self.submit('headers',{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'})['xp'],60)

        run=self.client.get(self.base).json()['run']
        self.assertEqual(run['state']['opened_mail'],['M-1042'])
        self.assertFalse(run['state']['url_analyzed'])
        self.assertEqual(run['evidence']['headers']['message_id'],'M-1042')
        self.assertTrue(any(event['kind']=='browse' and event['correct']==0 for event in run['activity']))

    def test_reference_workbench_requires_attachment_evidence_before_report(self):
        lab=self.client.post(self.base+'/start',json={'workbench':True}).json()
        sample=lab['mailbox'][1]['attachment']
        self.assertTrue(lab['run']['state']['workbench'])
        self.assertFalse(self.tool('inspect_attachment',sample)['correct'])
        self.assertTrue(self.headers()['correct'])
        self.assertTrue(self.trace()['correct'])
        self.assertFalse(self.containment()['correct'])
        result=self.tool('inspect_attachment',sample)
        self.assertTrue(result['correct'])
        self.assertEqual(len(result['attachment']['sha256']),64)
        report=self.containment()
        self.assertTrue(report['finished'])
        self.assertEqual(self.containment()['xp'],0)
        run=self.client.get(self.base).json()['run']
        self.assertEqual(run['state']['attachment_evidence'],result['attachment'])
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],250)

    def test_upcoming_actions_are_honest_and_cannot_start(self):
        self.assertFalse(self.client.get('/api/labs/network-bastion').json()['available'])
        self.assertEqual(self.client.get('/api/labs/network-bastion/leaderboard').json()['entries'],[])
        self.assertEqual(self.client.post('/api/labs/network-bastion/start').status_code,409)
        self.assertEqual(self.client.get('/labs/not-a-lab').status_code,404)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)

    def test_evidence_tools_and_sequence_are_required(self):
        self.client.post(self.base+'/start')
        guessed=self.submit('headers',{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'})
        self.assertFalse(guessed['correct'])
        response=self.client.post(self.base+'/submit',json={'challenge':'trace','findings':{}})
        self.assertEqual(response.status_code,409)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)
        self.assertTrue(self.headers()['correct'])
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],60)
        self.assertFalse(self.submit('trace',{'destination_domain':'collect.cq-audit.example','destination_ip':'203.0.113.77'})['correct'])

    def test_full_investigation_xp_statistics_and_leaderboard(self):
        self.client.post(self.base+'/start')
        self.assertEqual(self.headers()['xp'],60)
        stats=self.client.get('/api/statistics').json()
        self.assertEqual(stats['completed_lab_challenges'],1)
        self.assertEqual(next(m for m in stats['modules'] if m['id']=='social')['progress'],33)
        self.assertEqual(self.trace()['xp'],80)
        self.assertEqual(self.containment()['xp'],110)
        home=self.client.get('/api/dashboard').json()
        stats=self.client.get('/api/statistics').json()
        self.assertEqual(home['xp'],250)
        self.assertEqual(home['xp'],stats['xp'])
        self.assertEqual(home['labs'],1)
        self.assertEqual(stats['completed_lab_challenges'],3)
        lab_history=[event for event in stats['overview']['history'] if event['kind']=='lab']
        self.assertEqual(sum(event['xp'] for event in lab_history),250)
        self.assertEqual(next(skill['completed'] for skill in stats['overview']['skills'] if skill['label']=='Практика'),1)
        self.assertEqual(stats['overall'],10)
        self.assertEqual(stats['completed_modules'],1)
        self.assertFalse(home['mission_complete'])
        self.assertFalse(home['lesson_complete'])
        self.assertTrue(next(a for a in home['achievements'] if a['id']=='lab')['unlocked'])
        reports=self.client.get('/api/statistics/reports').json()['reports']
        self.assertEqual(len(reports),3)
        self.assertTrue(all(r['title']=='Чат пен мессенджердегі қауіпсіздік' for r in reports))
        board=self.client.get(self.base+'/leaderboard').json()['entries']
        self.assertEqual(len(board),1)
        self.assertEqual(board[0]['score'],100)
        self.assertIsNone(board[0]['duration_seconds'])
        self.assertEqual(self.submit('containment',{})['xp'],0)
        self.assertEqual(self.client.post(self.base+'/start').json()['run']['completed'],['containment','headers','trace'])
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],250)

    def test_mistakes_hints_and_virtual_scope(self):
        self.client.post(self.base+'/start')
        self.assertFalse(self.tool('quarantine','M-1041')['correct'])
        self.assertFalse(self.tool('block_domain','cyberquest.example')['correct'])
        self.assertFalse(self.tool('analyze_url','https://example.com')['correct'])
        for _ in range(5):self.client.post(self.base+'/hint',json={'challenge':'headers'})
        run=self.client.get(self.base).json()['run']
        self.assertEqual(run['mistakes'],3)
        self.assertEqual(run['state']['hints']['headers'],3)
        self.assertEqual(run['state']['quarantined'],[])
        self.headers();self.trace();self.containment()
        board=self.client.get(self.base+'/leaderboard').json()['entries']
        self.assertEqual(board[0]['score'],79)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],250)

    def test_concurrent_checkpoint_reward_once_and_persistence(self):
        self.client.post(self.base+'/start');self.tool('headers','M-1042')
        def submit(_):
            with TestClient(app) as client:
                return client.post(self.base+'/submit',json={'challenge':'headers','findings':{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'}}).json()['xp']
        with ThreadPoolExecutor(max_workers=4) as executor:
            credits=list(executor.map(submit,range(4)))
        self.assertEqual(sum(credits),60)
        reloaded=TestClient(app).get(self.base).json()
        self.assertEqual(reloaded['run']['completed'],['headers'])
        with closing(store.connect()) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM rewards WHERE reward_key='lab:phishing-trace:headers'").fetchone()[0],1)

    def test_virtual_files_and_sessions_cannot_escape_their_scope(self):
        self.client.post(self.base+'/start')
        self.assertFalse(self.tool('read_file','../../data/demo.sqlite3')['correct'])
        token=self.client.post('/api/training/start',json={'content_key':'firewall'}).json()['session_id']
        self.tool('headers','M-1042')
        response=self.client.post(self.base+'/submit',json={'challenge':'headers','session_id':token,
            'findings':{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'}})
        self.assertEqual(response.status_code,422)
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],0)


if __name__=='__main__':unittest.main()

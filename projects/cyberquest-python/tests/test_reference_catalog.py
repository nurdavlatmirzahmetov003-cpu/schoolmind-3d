"""Reference catalog upgrade preserves real earned data and legacy deep links."""
from contextlib import closing
from pathlib import Path
import json
import tempfile
import unittest
from auth_support import TestClient
from app.main import app
from app.services import store
from app.services.lab_catalog import ORIGINAL_LABS
from app.services.lab_catalog_upgrade import VERSION
from app.services.school_learning import COURSES

class ReferenceCatalogTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.previous=store.DB_PATH
        store.DB_PATH=Path(self.temp.name)/'catalog.sqlite3'
        self.client=TestClient(app)
    def tearDown(self):
        store.DB_PATH=self.previous
        self.temp.cleanup()
    def test_reference_order_titles_levels_and_legacy_route(self):
        labs=self.client.get('/api/labs').json()['labs']
        self.assertEqual([l['id'] for l in labs],['phishing-trace','password-forge','network-bastion','malware-vault','privacy-dome','mirror-signal','social-engineering','terminal-harbor','incident-pulse'])
        self.assertEqual([l['code'] for l in labs],['LAB-%02d'%n for n in range(1,10)])
        self.assertEqual([l['difficulty'] for l in labs],[1,2,2,2,3,3,1,2,3])
        expected_groups = {'primary': ['LAB-01', 'LAB-05', 'LAB-06'],
                           'middle': ['LAB-03', 'LAB-04', 'LAB-07'],
                           'upper': ['LAB-02', 'LAB-08', 'LAB-09']}
        self.assertEqual({group: [lab['code'] for lab in labs if lab['school_group'] == group]
                          for group in expected_groups}, expected_groups)
        for lab in labs:
            course = COURSES[lab['school_group']][lab['lesson_id']]
            self.assertEqual(lab['title'], course['title'])
            self.assertEqual(lab['source']['publisher'], 'Алматыкітап')
            self.assertEqual(lab['source']['goal_code'], course['topic']['reference'][2])
            detail = self.client.get('/api/labs/' + lab['id']).json()
            self.assertEqual((detail['title'], detail['description']), (lab['title'], lab['description']))
        self.assertTrue(all(l['title']==' '.join(l['title_lines']) for l in labs))
        self.assertTrue(all(l['progress']==0 for l in labs))
        self.assertEqual(self.client.get('/api/dashboard').json()['lab_total'],9)
        legacy=self.client.get('/api/labs/digital-trail').json()
        self.assertEqual(legacy['title'],'Сандық айғақ')
        self.assertTrue(legacy['archived'])
        self.assertEqual(self.client.get('/labs/digital-trail').status_code,200)
        self.assertEqual(self.client.post('/api/labs/social-engineering/start').status_code,409)
    def test_upgrade_preserves_evidence_and_is_idempotent(self):
        base='/api/labs/phishing-trace'
        self.assertEqual(self.client.post(base+'/start').status_code,200)
        self.client.post(base+'/tool',json={'operation':'headers','value':'M-1042'})
        self.client.post(base+'/submit',json={'challenge':'headers','findings':{'message_id':'M-1042','sender_domain':'cyberquest-verify.example'}})
        with closing(store.connect()) as db,db:
            # Recreate the prior metadata in this disposable database only.
            db.execute('DELETE FROM lab_catalog_migrations')
            db.execute('DELETE FROM lab_catalog_versions')
            db.execute("DELETE FROM labs WHERE id='social-engineering'")
            for position,lab in enumerate(ORIGINAL_LABS,1):
                db.execute('UPDATE labs SET position=?,value=? WHERE id=?',(position,json.dumps(lab,ensure_ascii=False),lab['id']))
            tables=[r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'") if r[0] not in {'labs','lab_catalog_migrations','lab_catalog_versions'}]
            before={t:[tuple(r) for r in db.execute(f'SELECT * FROM "{t}" ORDER BY rowid')] for t in tables}
        labs=self.client.get('/api/labs').json()['labs']
        self.assertEqual(labs[0]['progress'],33)
        with closing(store.connect()) as db:
            after={t:[tuple(r) for r in db.execute(f'SELECT * FROM "{t}" ORDER BY rowid')] for t in tables}
            self.assertEqual(before,after)
            archived=json.loads(db.execute('SELECT value FROM lab_catalog_versions WHERE version=? AND lab_id=?',(VERSION,'phishing-trace')).fetchone()[0])
            self.assertEqual(archived['title'],'Жалған хаттың ізі')
            snapshots=[tuple(r) for r in db.execute('SELECT * FROM lab_catalog_versions ORDER BY lab_id')]
        self.client.get('/api/labs')
        with closing(store.connect()) as db:
            self.assertEqual(snapshots,[tuple(r) for r in db.execute('SELECT * FROM lab_catalog_versions ORDER BY lab_id')])
        self.assertEqual(self.client.get('/api/dashboard').json()['xp'],60)

if __name__=='__main__':unittest.main()

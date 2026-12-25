import unittest,threading,os,base64,hashlib,http.client
from pathlib import Path
import server

class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ['DEMO_SALT']='00'*16
        os.environ['DEMO_PASSWORD_HASH']=hashlib.scrypt(b'test-only-password',salt=bytes(16),n=16384,r=8,p=1).hex()
        cls.http=server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler)
        cls.port=cls.http.server_port
        threading.Thread(target=cls.http.serve_forever,daemon=True).start()
    @classmethod
    def tearDownClass(cls):cls.http.shutdown();cls.http.server_close()
    def request(self,path,auth=True,method='GET'):
        c=http.client.HTTPConnection('127.0.0.1',self.port)
        headers={'Authorization':'Basic '+base64.b64encode(b'owner:test-only-password').decode()} if auth else {}
        c.request(method,path,headers=headers);r=c.getresponse();body=r.read();c.close();return r,body
    def test_health(self):self.assertEqual(self.request('/healthz',False)[0].status,200)
    def test_auth_required(self):self.assertEqual(self.request('/',False)[0].status,401)
    def test_bad_auth(self):self.assertFalse(server.verify('Basic '+base64.b64encode(b'owner:wrong').decode()))
    def test_catalog(self):self.assertIn(b'Project',self.request('/')[1])
    def test_campus(self):self.assertEqual(self.request('/demos/campus/')[0].status,200)
    def test_school(self):
        r,b=self.request('/demos/schoolmind/')
        self.assertEqual(r.status,200)
        self.assertIn(b'Content-Security-Policy',b)
        self.assertNotIn(b'<script src="verification-app',b)
        self.assertNotIn(b'<script src="voice-control',b)
        self.assertNotIn(b'src="/api/',b)
    def test_private_files(self):
        for path in ['/projects/schoolmind/app.py','/demos/schoolmind/.env','/demos/schoolmind/backend/schoolmind_data.py','/demos/campus/%2e%2e/%2e%2e/server.py','/demos/campus/%5c..%5cserver.py']:
            with self.subTest(path=path):self.assertEqual(self.request(path)[0].status,404)
    def test_head(self):
        r,b=self.request('/demos/campus/',method='HEAD');self.assertEqual(r.status,200);self.assertEqual(b,b'');self.assertGreater(int(r.getheader('Content-Length')),0)

if __name__=='__main__':unittest.main()

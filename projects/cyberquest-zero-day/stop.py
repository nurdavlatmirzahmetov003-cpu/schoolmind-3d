import json
from urllib.request import Request,urlopen
try:
    with urlopen('http://127.0.0.1:8765/api/health',timeout=2) as response:
        if json.load(response).get('app')!='cyberquest3d':raise RuntimeError('Different service on port 8765')
    with urlopen(Request('http://127.0.0.1:8765/api/shutdown',data=b'{}',headers={'Content-Type':'application/json'}),timeout=2) as response:
        print('CyberQuest 3D stopped.')
except Exception as exc:print('CyberQuest 3D:',exc)

"""Windows equivalent of the returned curl/OpenSSL multipart upload, using exact returned fields.

Reads the short-lived upload instruction through stdin; never saves the signed fields.
The Figma tool must only be resumed after this helper exits successfully.
"""
import sys,json,hashlib,base64,subprocess,getpass
from pathlib import Path
data=json.loads(getpass.getpass('Figma upload JSON (hidden): '));file=Path(data['localArchivePath']).resolve();assert file.is_file()
upload=data['upload'];assert upload['submitUrl'].startswith('https://www.figma.com/blobs/us/upload/')
assert file.stat().st_size<=upload['maxBytes']
checksum=base64.b64encode(hashlib.sha256(file.read_bytes()).digest()).decode()
command=['C:/Program Files/Git/mingw64/bin/curl.exe','--fail-with-body','--silent','--show-error','-X','POST',upload['submitUrl']]
for key,value in upload['fields'].items():command+=['--form-string',key+'='+value]
command+=['-F','Content-Type='+upload['contentType'],'-F',upload['checksumField']+'='+checksum,'-F',upload['fileField']+'=@'+file.as_posix()+';type='+upload['contentType']]
result=subprocess.run(command,capture_output=True,text=True)
if result.returncode:print(result.stderr[:1000]);sys.exit(result.returncode)
print('Figma upload completed successfully. SHA-256 verified and signed fields preserved.')

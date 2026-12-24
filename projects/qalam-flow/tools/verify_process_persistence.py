"""Verify an existing instrumentation account survives a real Android force-stop."""
from pathlib import Path
import hashlib, json, sqlite3, subprocess, tempfile, time
from contextlib import closing

root = Path(__file__).resolve().parents[1]
sdk = Path.home() / 'AppData/Local/Android/Sdk/platform-tools/adb.exe'
def adb(*args): return subprocess.check_output([str(sdk), *args])
def notes():
    with tempfile.TemporaryDirectory(prefix='qalamflow-qa-') as directory:
        db = Path(directory) / 'qalamflow.db'
        for suffix in ('', '-wal'):
            result = subprocess.run([str(sdk), 'exec-out', 'run-as', 'kz.qalamflow', 'cat', 'databases/qalamflow.db'+suffix], capture_output=True)
            if result.returncode == 0: Path(str(db)+suffix).write_bytes(result.stdout)
        with closing(sqlite3.connect(db)) as connection:
            user = connection.execute("SELECT id FROM users WHERE username LIKE 'journey_%' ORDER BY id DESC LIMIT 1").fetchone()[0]
            rows = connection.execute('SELECT id,title,content,category,color,isFavorite,isPinned,createdAt,updatedAt,reminderTime,mood FROM notes WHERE userId=? ORDER BY id', (user,)).fetchall()
            encoded = json.dumps(rows,ensure_ascii=False).encode('utf-8')
            return {'count':len(rows), 'sha256':hashlib.sha256(encoded).hexdigest(), 'titles':[row[1] for row in rows]}

before = notes()
assert before['count'] == 2, before  # Journey creates three notes, then verifies deletion of one.
adb('shell','am','force-stop','kz.qalamflow')
adb('shell','am','start','-n','kz.qalamflow/.MainActivity')
time.sleep(4.5)
after = notes()
assert before == after, (before,after)
out = root / 'verification'; out.mkdir(exist_ok=True)
(out/'process-persistence.json').write_text(json.dumps({'passed':True,'before':before,'after':after},ensure_ascii=False,indent=2),encoding='utf-8')
preview = root/'previews';preview.mkdir(exist_ok=True)
(preview/'persistence-home.png').write_bytes(adb('exec-out','screencap','-p'))
print('PASS: real force-stop/relaunch kept', after['count'], 'notes; all stored fields match.')

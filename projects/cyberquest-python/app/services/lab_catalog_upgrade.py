"""Idempotent catalog metadata upgrade; never touches user evidence or rewards."""
import json
VERSION='lab-school-curriculum-v1'

def synchronize(db, labs, now):
    db.execute("CREATE TABLE IF NOT EXISTS lab_catalog_versions (version TEXT NOT NULL, lab_id TEXT NOT NULL, position INTEGER NOT NULL, value TEXT NOT NULL, saved_at REAL NOT NULL, PRIMARY KEY(version,lab_id))")
    db.execute("CREATE TABLE IF NOT EXISTS lab_catalog_migrations (version TEXT PRIMARY KEY, applied_at REAL NOT NULL)")
    if db.execute('SELECT 1 FROM lab_catalog_migrations WHERE version=?',(VERSION,)).fetchone():
        return
    for row in db.execute('SELECT id,position,value FROM labs').fetchall():
        db.execute('INSERT OR IGNORE INTO lab_catalog_versions VALUES (?,?,?,?,?)',(VERSION,row['id'],row['position'],row['value'],now))
    for position,lab in enumerate(labs,1):
        db.execute('INSERT INTO labs(id,position,value) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET position=excluded.position,value=excluded.value',(lab['id'],position,json.dumps(lab,ensure_ascii=False)))
    db.execute('INSERT INTO lab_catalog_migrations VALUES (?,?)',(VERSION,now))

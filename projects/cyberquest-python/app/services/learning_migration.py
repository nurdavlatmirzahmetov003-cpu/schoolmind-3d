"""One-time historical credit snapshot. Future external activities are not course lessons."""
IDS=('fundamentals','network','web','forensics','crypto','social','response','defense')


def preserve_previous_curriculum(db, now):
    if db.execute("SELECT 1 FROM learning_migrations WHERE profile_id=1 AND version='informatics-v2'").fetchone():
        return
    records={r['content_key']:r['completed_at'] for r in db.execute('SELECT content_key,completed_at FROM completions WHERE profile_id=1')}
    for module in IDS:
        old=[f'path:{module}:intro']
        if module=='network':old+=['firewall']
        if module=='social':old+=['phishing','lab:phishing-trace']
        floor=round(sum(k in records for k in old)/4*100)
        if module=='network' and 'firewall' in records:floor=100
        if module=='social':
            if 'phishing' in records:floor=100
            stages=sum(k.startswith('lab:phishing-trace:') for k in records)
            floor=max(floor,round(min(stages,3)/3*100))
        db.execute('INSERT OR IGNORE INTO learning_legacy_modules VALUES (1,?,?,?)',(module,floor,now))
    # Copy only results that existed at the moment of upgrade; leave every old row intact.
    for source,target in [('firewall','path:network:lesson-2'),('phishing','path:social:lesson-2'),('lab:phishing-trace','path:social:lesson-4')]:
        if source in records:
            db.execute('INSERT OR IGNORE INTO completions VALUES (1,?,?,?)',(target,records[source],'curriculum-history:'+source))
    db.execute("INSERT INTO learning_migrations VALUES (1,'informatics-v2',?)",(now,))

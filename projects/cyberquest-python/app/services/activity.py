"""Common calendar activity from recorded learning actions, never page views."""
from datetime import date, datetime, timedelta, timezone
from app.services import store

ZONE=timezone(timedelta(hours=6))


def calendar(db,profile_id=None):
    profile_id = store.profile_id(profile_id)
    days={}
    rows=db.execute('''SELECT local_day AS day,created_at AS stamp FROM attempts WHERE profile_id=?
        UNION ALL SELECT local_day,created_at FROM rewards WHERE profile_id=? AND local_day IS NOT NULL
        UNION ALL SELECT NULL,completed_at FROM completions WHERE profile_id=? AND completed_at IS NOT NULL
        UNION ALL SELECT NULL,created_at FROM learning_practice_attempts WHERE profile_id=?''',(profile_id,)*4)
    for row in rows:
        day=row['day'] or datetime.fromtimestamp(row['stamp'],ZONE).date().isoformat()
        try:date.fromisoformat(day)
        except (ValueError,TypeError):continue
        days.setdefault(day,[]).append(row['stamp'])
    today=date.fromisoformat(store.today())
    check=today if today.isoformat() in days else today-timedelta(days=1)
    streak=0
    while check.isoformat() in days:
        streak+=1;check-=timedelta(days=1)
    best=run=0;previous=None;seven_at=None;seven_seen=False
    for day in sorted(date.fromisoformat(d) for d in days if d<=today.isoformat()):
        run=run+1 if previous and day==previous+timedelta(days=1) else 1
        best=max(best,run);previous=day
        if run==7 and not seven_seen:
            seven_seen=True
            stamps=[t for t in days[day.isoformat()] if t is not None]
            seven_at=min(stamps) if stamps else None
    monday=today-timedelta(days=today.weekday())
    labels=['Дс','Сс','Ср','Бс','Жм','Сб','Жс']
    week=[dict(date=(monday+timedelta(days=i)).isoformat(),label=label,
               active=(monday+timedelta(days=i)).isoformat() in days and monday+timedelta(days=i)<=today,
               today=monday+timedelta(days=i)==today,future=monday+timedelta(days=i)>today) for i,label in enumerate(labels)]
    return dict(days=days,current=streak,best=best,week=week,seven_at=seven_at)

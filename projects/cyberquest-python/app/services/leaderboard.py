"""Read-only rankings backed by the common profile and earned-reward ledger.

Membership is provisioned by a future shared account service, never by this page.
The existing local demo profile is not automatically a registered public user.
"""
from contextlib import closing
from datetime import date, datetime, timedelta, timezone
import json
from app.services import store, progress
from app.services.leaderboard_config import season_data
from app.services.learning import curriculum_state

ZONE = timezone(timedelta(hours=6))


def period_bounds(scope, now):
    local = datetime.fromtimestamp(now, ZONE)
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0)
    start = midnight - timedelta(days=local.weekday()) if scope == 'weekly' else midnight.replace(day=1)
    return start.timestamp(), now


def reward_time(event):
    if event['created_at'] is not None or not event['local_day']:
        return event['created_at']
    try:
        day = date.fromisoformat(event['local_day'])
    except ValueError:
        return None
    return datetime.combine(day, datetime.min.time(), tzinfo=ZONE).timestamp()


def ranking(scope='overall', profile_id=None):
    profile_id = store.profile_id(profile_id)
    from app.api.dashboard import achievement_data
    now = store.timestamp()
    start, end = period_bounds(scope, now) if scope in {'weekly', 'monthly'} else (None, now)
    week_start, _ = period_bounds('weekly', now)
    cache = {}

    def summary(pid):
        if pid not in cache:
            data = progress.summary(pid, db)
            badges = [a for a in achievement_data(data,pid,db) if a['unlocked']]
            lessons, modules = curriculum_state(db,pid)
            cache[pid] = dict(xp=data['xp'], level=data['level'],
                              achievements=len(badges),
                              badges=[{k:badge[k] for k in ('id','title','icon','color')} for badge in badges[:3]],
                              completed_lessons=sum(lesson['completed'] for lesson in lessons),
                              lesson_total=len(lessons),
                              completed_modules=sum(module['progress']==100 for module in modules if module['kind']=='module'),
                              completed_labs=data['completed_labs'], mission_complete=data['mission_complete'],
                              next_lab=next((lab for lab in data['lab_summaries'] if lab['available'] and not lab['finished']),None),
                              next_lesson=next((lesson for lesson in lessons if lesson['available'] and not lesson['completed']),None))
        return cache[pid]

    with closing(store.connect()) as db:
        db.execute('BEGIN')
        member = db.execute('SELECT * FROM ranking_memberships WHERE profile_id=? AND registered_at<=?', (profile_id,now)).fetchone()
        university = member['university'] if member else None
        rows = list(db.execute('''SELECT p.id,p.value,m.role,m.university,m.avatar_key
            FROM ranking_memberships m JOIN profile p ON p.id=m.profile_id
            WHERE m.visible=1 AND m.registered_at<=? ORDER BY p.id''', (now,)))
        by_profile = {}
        for row in db.execute('SELECT profile_id,reward_key,xp,local_day,created_at FROM rewards'):
            event = dict(row)
            event['recorded_time'] = reward_time(event)
            by_profile.setdefault(event['profile_id'], []).append(event)

        def value(row):
            events = by_profile.get(row['id'], [])
            current = [e for e in events if start is None or (e['recorded_time'] is not None and start <= e['recorded_time'] <= end)]
            recent = [e for e in events if e['recorded_time'] is not None and week_start <= e['recorded_time'] <= now]
            previous = [e for e in events if e['recorded_time'] is not None and week_start-7*86400 <= e['recorded_time'] < week_start]
            return dict(profile_id=row['id'], name=str(json.loads(row['value']).get('name', 'Агент'))[:80],
                        role=row['role'], university=row['university'], avatar_key=row['avatar_key'],
                        xp=sum(e['xp'] for e in current),
                        missions=sum(e['reward_key'].startswith(('mission:','mission-os:')) for e in current),
                        weekly_xp=sum(e['xp'] for e in recent), previous_week_xp=sum(e['xp'] for e in previous))

        all_agents = [value(row) for row in rows]
        state = None
        if scope == 'friends':
            friend_ids = {r['profile_b'] if r['profile_a']==profile_id else r['profile_a'] for r in db.execute(
                'SELECT profile_a,profile_b FROM ranking_friendships WHERE (profile_a=? OR profile_b=?) AND accepted_at<=?',
                (profile_id,profile_id,now)
            )} if member and member['visible'] else set()
            friends = [agent for agent in all_agents if agent['profile_id'] in friend_ids]
            candidates = friends + [agent for agent in all_agents if agent['profile_id']==profile_id] if friends else []
            if not candidates:
                state = 'friends_empty' if member and member['visible'] else 'friends_unregistered'
        elif scope == 'university':
            candidates = [a for a in all_agents if a['university'] == university] if university else []
            if not university:
                state = 'university_missing'
        else:
            candidates = all_agents
        candidates.sort(key=lambda a: (-a['xp'], a['profile_id']))
        last_xp, rank = None, 0
        for position, agent in enumerate(candidates, 1):
            if agent['xp'] != last_xp:
                rank = position
            last_xp = agent['xp']
            agent['rank'] = rank
        personal_agent = next((a for a in candidates if a['profile_id'] == profile_id), None)
        above = next((a for a in reversed(candidates) if personal_agent and a['xp']>personal_agent['xp']),None)
        top = candidates[:10]
        for agent in top:
            totals = summary(agent['profile_id'])
            agent.update({k:totals[k] for k in ('level','achievements','badges','completed_lessons','lesson_total','completed_modules','completed_labs')},
                         total_xp=totals['xp'])
        rising_pool = candidates if scope in {'university','friends'} else all_agents
        rising = sorted([a for a in rising_pool if a['weekly_xp'] > a['previous_week_xp']],
                        key=lambda a: (-(a['weekly_xp']-a['previous_week_xp']), -a['weekly_xp'], a['profile_id']))[:3]
        for agent in rising:
            agent['xp_growth'] = agent['weekly_xp']-agent['previous_week_xp']
        own = summary(profile_id)
        own_profile = json.loads(db.execute('SELECT value FROM profile WHERE id=?', (profile_id,)).fetchone()['value'])
        advice = []
        if not own['mission_complete']:
            advice.append(dict(label='Күнделікті миссияны орында', action='mission'))
        if own['next_lab']:
            advice.append(dict(label='Қолжетімді зертхананы аяқта', href='/labs/'+own['next_lab']['id']+'?view=challenges'))
        if own['next_lesson']:
            advice.append(dict(label='Келесі сабақты оқы', href=own['next_lesson']['url']))
        advice.append(dict(label='Келесі жетістіктің шартын қара', href='/achievements'))
        personal = dict(profile_id=profile_id, name=own_profile['name'], xp=own['xp'], level=own['level'],
                        level_progress=own['xp'] % 500, next_level_xp=500-own['xp'] % 500,
                        rank=personal_agent['rank'] if personal_agent else None,
                        period_xp=personal_agent['xp'] if personal_agent else None,
                        next_rank=above['rank'] if above else None,
                        xp_to_next_rank=above['xp']-personal_agent['xp']+1 if above else None,
                        registered=bool(member), visible=bool(member and member['visible']), university=university)
        return dict(scope=scope, generated_at=now, period_start=start, period_end=end,
                    participant_count=len(candidates), registered_count=len(all_agents), top=top,
                    podium=top[:3], personal=personal, rising=rising,
                    state=state or ('ready' if candidates else 'empty'), advice=advice,
                    rewards_available=False, authentication_available=False,
                    **season_data(datetime.fromtimestamp(now,ZONE).date()))

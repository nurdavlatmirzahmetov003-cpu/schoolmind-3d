"""Shared completion and reward for the three independent LAB-02 cases."""

from app.services import store

LAB_ID = 'password-forge'
REWARD_XP = 150


def cases_completed(data):
    return (int(bool(data.get('device_case', {}).get('completed')))
            + int(bool(data.get('mail_case', {}).get('report')))
            + int(bool(data.get('sessions_case', {}).get('completed'))))


def finish_if_ready(db, run_id, data):
    if cases_completed(data) != 3:
        return 0
    from app.services import labs

    xp = labs._award_stage(db, 'lab:' + LAB_ID, REWARD_XP)
    if xp:
        labs._sync_profile_xp(db)
    db.execute('UPDATE lab_runs SET finished_at=?,score=100 WHERE id=? AND finished_at IS NULL',
               (store.timestamp(), run_id))
    return xp

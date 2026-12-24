from copy import deepcopy
from game.content import BUILDINGS, ROUNDS, SKILLS


def initial_state():
    return {'evidence': [], 'links': [], 'suspect': None, 'crime_attempts': 0,
            'deepfake': {}, 'campus': {}, 'campus_errors': 0,
            'time': {'security': 100, 'exposure': 0, 'alerts': 0, 'step': 0},
            'history': [], 'timeline': [], 'rewinds': 0,
            'arena': {'round': 0, 'health': 70, 'threat': 60, 'correct': 0, 'log': [], 'finished': False},
            'court': {}, 'sound': False}


class Engine:
    def __init__(self, store, profile='agent'):
        self.store = store
        self.switch(profile)

    def switch(self, profile):
        if profile not in ('agent', 'demo'):
            raise ValueError('Белгісіз профиль')
        self.profile = profile
        self.state = self.store.load(profile) or initial_state()
        self.results = self.store.results(profile)
        self.save('Профиль ашылды')

    def save(self, action, result=None):
        self.store.save(self.profile, self.state, action, result)
        self.results = self.store.results(self.profile)

    def award(self, mission, score, skills, action):
        score = max(0, min(100, int(score)))
        self.save(action, (mission, score, skills))
        return score

    @property
    def xp(self):
        return sum(r['score'] * 2 for r in self.results.values())

    @property
    def level(self):
        return self.xp // 300 + 1

    @property
    def skills(self):
        return {s: round(sum(r['score'] for r in self.results.values() if s in r['skills']) /
                         max(1, sum(s in r['skills'] for r in self.results.values()))) for s in SKILLS}

    def pin(self, key):
        from game.content import EVIDENCE
        if key not in EVIDENCE:
            raise ValueError('Дәлел табылмады')
        if key not in self.state['evidence']:
            self.state['evidence'].append(key)
        self.save('Дәлел тақтаға қосылды')

    def link(self, a, b):
        if a == b or a not in self.state['evidence'] or b not in self.state['evidence']:
            raise ValueError('Тақтадағы екі бөлек дәлелді таңдаңыз.')
        pair = sorted([a, b])
        if pair not in self.state['links']:
            self.state['links'].append(pair)
        self.save('Дәлелдер байланыстырылды')

    def investigate(self, suspect):
        if suspect not in ('aidana', 'timur', 'external'):
            raise ValueError('Күдіктіні таңдаңыз.')
        if len(self.state['evidence']) < 3:
            raise ValueError('Қорытындыға дейін кемінде үш дәлелді тақтаға қосыңыз.')
        self.state['suspect'] = suspect
        self.state['crime_attempts'] += 1
        correct = suspect == 'external'
        relevant = any(p in self.state['links'] for p in [sorted(['mail', 'auth']), sorted(['auth', 'token'])])
        score = (55 if correct else 10) + len(self.state['evidence']) * 6 + (15 if relevant else 0)
        self.award('crime', score, [SKILLS[0], SKILLS[1], SKILLS[5], SKILLS[6]], 'Тергеу қорытындысы')
        return correct, score

    def analyze(self, sample, verdict, clues):
        if sample not in ('original', 'altered') or verdict not in ('trusted', 'suspicious'):
            raise ValueError('Материалды және қорытындыны таңдаңыз.')
        if any(i not in range(4) for i in clues):
            raise ValueError('Белгі жарамсыз')
        expected = {0, 1, 2} if sample == 'altered' else set()
        correct = verdict == ('suspicious' if sample == 'altered' else 'trusted')
        score = max(0, (55 if correct else 0) + 45 - 15 * len(expected.symmetric_difference(set(clues))))
        self.state['deepfake'][sample] = {'verdict': verdict, 'clues': sorted(clues), 'score': score}
        return self.award('deepfake_' + sample, score, [SKILLS[3], SKILLS[6]], 'Медиа талданды')

    def protect(self, building, choice):
        row = next((x for x in BUILDINGS if x[0] == building), None)
        if row is None or choice not in range(3):
            raise ValueError('Нысан немесе әрекет жарамсыз')
        correct = choice == row[4]
        if correct:
            self.state['campus'][building] = True
        else:
            self.state['campus_errors'] += 1
        self.award('twin_' + building, 100 if correct else 15, [SKILLS[2], SKILLS[4]], 'Кампус қорғанысы')
        return correct

    def time_decide(self, safe):
        t = self.state['time']
        if t['step'] >= 2:
            raise ValueError('Сценарий аяқталды. Басқа жолды REWIND арқылы көріңіз.')
        self.state['history'].append(deepcopy(t))
        t['step'] += 1
        t['security'] = max(0, t['security'] - (0 if safe else 40))
        t['exposure'] = min(100, t['exposure'] + (0 if safe else 45))
        t['alerts'] += 0 if safe else 1
        self.state['timeline'].append({'safe': bool(safe), 'after': deepcopy(t)})
        self.award('time', 100 if safe else 15, [SKILLS[0], SKILLS[4], SKILLS[5]], 'Уақыттағы шешім')

    def rewind(self):
        if not self.state['history']:
            raise ValueError('Қайтарылатын шешім жоқ. Алдымен әрекет жасаңыз.')
        self.state['time'] = self.state['history'].pop()
        self.state['rewinds'] += 1
        self.save('Алдыңғы нақты күй қалпына келтірілді')

    def battle(self, choice):
        a = self.state['arena']
        if a['finished'] or choice not in range(4):
            raise ValueError('Раунд аяқталған немесе әрекет жарамсыз')
        row = ROUNDS[a['round']]
        correct = choice == row[3]
        a['health'] = min(100, a['health'] + 8) if correct else max(0, a['health'] - 18)
        a['threat'] = max(0, a['threat'] - 15) if correct else min(100, a['threat'] + 10)
        a['correct'] += int(correct)
        a['log'].append({'round': row[0], 'choice': row[2][choice], 'correct': correct})
        a['round'] += 1
        a['finished'] = a['round'] == len(ROUNDS)
        if a['finished']:
            self.award('arena', a['correct'] * 25, [SKILLS[2], SKILLS[4], SKILLS[5]], 'Арена аяқталды')
        else:
            self.save('Арена раунды')
        return correct

    def restart_battle(self):
        self.state['arena'] = initial_state()['arena']
        self.save('Арена қайта басталды')

    def court(self, reliable, rules, conclusion):
        if conclusion not in ('evidence', 'accuse', 'none'):
            raise ValueError('Қорытындыны таңдаңыз.')
        score = max(0, 40 - 10 * len({'auth', 'token'}.symmetric_difference(set(reliable))))
        score += max(0, 25 - 10 * len({0, 1}.symmetric_difference(set(rules))))
        supported = {'auth', 'token'}.issubset(set(reliable))
        score += 35 if conclusion == 'evidence' and supported else 0
        if conclusion == 'accuse' or 2 in rules:
            score = min(score, 30)
        self.state['court'] = {'reliable': sorted(reliable), 'rules': sorted(rules), 'conclusion': conclusion, 'score': score}
        return self.award('court', score, [SKILLS[1], SKILLS[5], SKILLS[6]], 'Сот сараптамасы')

    def reflect(self, skill):
        if skill not in SKILLS or not any(skill in r['skills'] for r in self.results.values()):
            raise ValueError('Алдымен миссия орындап, өлшенген дағдыны таңдаңыз.')
        self.state['focus'] = skill
        measured = {s: v for s, v in self.skills.items() if any(s in r['skills'] for r in self.results.values())}
        self.state['reflection_score'] = 100 if measured[skill] == min(measured.values()) else 50
        self.save('Жеке оқу мақсаты сақталды')
        return self.state['reflection_score']

    def reset_demo(self):
        if self.profile != 'demo':
            raise ValueError('Тек демо профильді тазалауға болады.')
        self.store.reset_demo()
        self.switch('demo')

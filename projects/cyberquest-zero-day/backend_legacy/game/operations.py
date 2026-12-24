"""Persistent action missions sharing the existing, validated scoring engine."""
import math
from game.city_content import FILES,VAULTS,PLAN

LESSONS={
 'ghost':('Wi-Fi атауы дәлел емес. Домен мен сертификатты тәуелсіз ресми мәліметпен салыстыр.','Кафеде банкке кірерде қоғамдық желі мен жалған кіру бетін тексер.'),
 'phantom':('Кадрдағы ақау AI-ды дәлелдемейді. Автор, түпнұсқа, уақыт пен хэшті бірге тексер.','Шұғыл хабарды таратпас бұрын ресми арнаны өзің ашып раста.'),
 'masquerade':('Асықтыру мен лауазымға сендіру — қысым белгілері. MFA коды ешкімге берілмейді.','Қызметкерді оның өзі берген нөмірмен емес, ресми анықтамалықпен тексер.'),
 'glitch':('Оқшаулау қайта жұқтыруды тоқтатады. Резервтің тұтастығын қалпына келтірмей тұрып тексер.','Маңызды файлдың тәуелсіз резервін сақтап, қалпына келтіруді сына.'),
 'tower':('Әр сұрауды тексер. Ұзын бірегей тіркес, фишингке төзімді MFA және ең аз рұқсат бірге қажет.','Қолданбаға тек өз міндетіне керек рұқсатты және қысқа сессияны бер.'),
 'memory':('Құпия дерек шифрланады, кілт бөлек сақталады. Резерв пен аудит қосымша қорғаныс береді.','Құжатты бөлісерде оның құпиялығын, алушыны және қолжетімділік мерзімін тексер.'),
 'final':('Қауіпті оқшаула, сессияны қайтар, дәлелді сақта, соңында тексерілген резервтен қалпына келтір.','Аккаунт бұзылса сессияларды қайтар, MFA қос және оқиға дәлелдерін сақта.')}
FORMATS={'ghost':'РАДИО БАРЛАУ','phantom':'МЕДИА ТЕРГЕУ','masquerade':'ЖАСЫРЫН БАЙЛАНЫС','glitch':'ЖЕЛІ ЖӨНДЕУ / REWIND','tower':'ТӨРТ ҚОРҒАНЫС ҚАҚПАСЫ','memory':'ДРОН КУРЬЕР','final':'ОҚИҒАНЫ БАСҚАРУ'}
VAULT_POS={'public':(.19,.39),'encrypted':(.79,.39),'keys':(.19,.76),'offline':(.79,.76)}
PROOFS={
 'source':('АВТОР / ДЕРЕККӨЗ','Архив пен ресми арна хабарды растамайды. Анонимді көшірменің қолтаңбасы жоқ.'),
 'time':('УАҚЫТ ЖОЛЫ','Түпнұсқа: 18:10. Таратылған көшірме: 18:06. Монтаж уақыты мен оқиға уақыты сәйкес емес.'),
 'hash':('ХЭШ / ҚОЛТАҢБА','Архив SHA-256: 8A2F…91C0. Көшірме: C714…0DA3. Хэш әртүрлі болуы өзгерісті білдіреді; жалғыз өзі зиянды әрекетті дәлелдемейді.')}


class OperationSession:
    def __init__(self,engine,key):
        self.engine,self.key=engine,key
        self.state=engine.quest(key).setdefault('operation',{'version':1})
        self.state.setdefault('evidence',[])
        self.state.setdefault('drone',[.5,.58])
        self.state.setdefault('cargo',None)
        self.state.setdefault('transport',False)
        self.state.setdefault('audit',False)
        self.state.setdefault('words',[])
        self.state.setdefault('rights',[])
        self.state.setdefault('hours',12)
        self.state.setdefault('verified',False)
        self.state.setdefault('queue',[])
        self.state.setdefault('keep_logs',True)
        self.state.setdefault('exposed',[])

    def save(self,action):self.engine.save('Операция: '+action)

    def evidence(self,key):
        if key not in PROOFS:raise ValueError('Дәлел табылмады.')
        if key not in self.state['evidence']:self.state['evidence'].append(key)
        self.save('медиа дәлелі зерттелді')
        return PROOFS[key][1]

    def submit_media(self,contain):
        if len(self.state['evidence'])<3:raise ValueError('Автор, уақыт пен хэшті зертте: 3/3 дәлел қажет.')
        return self.engine.broadcast(contain)

    def pickup(self,key):
        if key not in FILES:raise ValueError('Капсула табылмады.')
        self.state['cargo']=key
        self.save('дронға капсула тиелді')

    def move_drone(self,dx,dy,dt):
        norm=math.hypot(dx,dy)
        if norm:
            pos=self.state['drone']
            pos[0]=max(.08,min(.92,pos[0]+dx/norm*.29*min(.08,dt)))
            pos[1]=max(.30,min(.85,pos[1]+dy/norm*.29*min(.08,dt)))

    def deposit(self):
        cargo=self.state['cargo']
        if cargo is None:raise ValueError('Алдымен жоғарыдан дерек капсуласын таңда.')
        pos=self.state['drone']
        near=next((key for key,p in VAULT_POS.items() if math.hypot(pos[0]-p[0],pos[1]-p[1])<.12),None)
        if near is None:raise ValueError('Қоймаға жақындап, E бас.')
        self.engine.drop('memory',cargo,near)
        self.state['cargo']=None
        self.save('дерек жеткізілді')
        return cargo,near

    def intercept(self):
        cargo=self.state['cargo']
        if not cargo or self.state['transport']:return None
        if cargo!='poster' and cargo not in self.state['exposed']:self.state['exposed'].append(cargo)
        self.state['cargo']=None
        self.save('қорғалмаған арнада капсула ұсталды')
        return cargo

    def command(self,item):
        if item not in PLAN:raise ValueError('Команда табылмады.')
        queue=self.state['queue']
        if item in queue:raise ValueError('Бұл команда орындалған.')
        self.engine.drop('final',item,str(len(queue)))
        queue.append(item)
        self.save('цитадель командасы: '+item)

    def complete(self):
        return self.engine.seal_memory(self.state['transport'],self.state['audit']) if self.key=='memory' else self.engine.final_protocol(self.state['keep_logs'])

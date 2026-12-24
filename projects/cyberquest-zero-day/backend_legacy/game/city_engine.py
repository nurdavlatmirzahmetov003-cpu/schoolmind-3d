"""Versioned RPG layer reusing the original reward, persistence and analytics engine."""
from copy import deepcopy
from game.engine import Engine
from game.content import SKILLS
from game.city_content import *


def fresh_city():
    return {'version':3,'agent':{'name':'Агент','portrait':0,'aura':'base','created':False},
            'voice':True,'intro_seen':False,'visited':[],'quests':{},'flags':{},'threat':45,
            'glitch':{'integrity':60,'isolated':False,'backup':'none','restored':False,'revision':1},
            'snapshots':[],'glitch_history':[],'ending':None,'focus':None}


class CityEngine(Engine):
    def switch(self,profile):
        super().switch(profile)
        defaults=fresh_city()
        if 'city' not in self.state:
            self.state['city']=defaults
        else:
            for key,value in defaults.items():
                self.state['city'].setdefault(key,deepcopy(value))
        self.store.conn.execute('UPDATE profiles SET version=MAX(version,3) WHERE id=?',(profile,))
        self.save('City RPG v3: прогресс сақталып, күй толықтырылды')

    @property
    def city(self):
        return self.state['city']

    def quest(self,key):
        if key not in BY_ID:
            raise ValueError('Миссия табылмады.')
        return self.city['quests'].setdefault(key,{'inspected':[],'data':{},'completed':False,'last_score':None,'active':True})

    def unlocked(self,key):
        index=next((i for i,q in enumerate(QUESTS) if q['id']==key),-1)
        return index>=0 and (self.profile=='demo' or index==0 or self.quest(QUESTS[index-1]['id'])['completed'])

    def visit(self,key):
        if not self.unlocked(key):
            raise ValueError('Алдыңғы миссияны аяқта. Қате нәтиже де сюжетті жалғастырады.')
        if key not in self.city['visited']:
            self.city['visited'].append(key)
        self.save('Агент '+BY_ID[key]['place']+' орнына өтті')

    def require_open(self,key):
        if not self.unlocked(key):
            raise ValueError('Алдыңғы миссияны аяқта. Бұл орын әзірге жабық.')

    def identity(self,name,portrait,aura='base'):
        name=name.strip()
        if not 1<=len(name)<=24 or any(ord(c)<32 for c in name):
            raise ValueError('Агент аты 1–24 көрінетін таңбадан тұруы керек.')
        if portrait not in (0,1):
            raise ValueError('Агент бейнесін таңда.')
        row=next((a for a in AURAS if a[0]==aura),None)
        if not row or self.xp<row[2]:
            raise ValueError('Бұл аураға XP әлі жеткіліксіз.')
        self.city['agent']={'name':name,'portrait':portrait,'aura':aura,'created':True}
        self.save('Агент бейнесі мен аты сақталды')

    def inspect(self,key,index):
        if not self.unlocked(key) or index not in range(len(BY_ID[key]['hotspots'])):
            raise ValueError('Нысан қолжетімсіз.')
        q=self.quest(key)
        if index not in q['inspected']:
            q['inspected'].append(index)
        self.save('Нысан зерттелді: '+key)

    def finish(self,key,score,explanation,flag):
        if not self.unlocked(key):
            raise ValueError('Миссия жабық.')
        q=self.quest(key)
        score=max(0,min(100,int(score)))
        q.update(completed=True,last_score=score,explanation=explanation,active=False)
        from game.operations import LESSONS
        self.city.setdefault('journal',{})[key]={'score':score,'principle':LESSONS[key][0],'practice':LESSONS[key][1]}
        self.city['flags'][key]=bool(flag)
        self.city['threat']=max(0,min(100,45+sum(8 if not v else -5 for v in self.city['flags'].values())))
        mappings={'ghost':[SKILLS[0],SKILLS[2]],'phantom':[SKILLS[3],SKILLS[6]],
                  'masquerade':[SKILLS[0],SKILLS[1]],'glitch':[SKILLS[4],SKILLS[5]],
                  'tower':[SKILLS[2],SKILLS[5]],'memory':[SKILLS[6],SKILLS[4]],'final':[SKILLS[1],SKILLS[4],SKILLS[5]]}
        self.award('city_'+key,score,mappings[key],explanation)
        return score,explanation

    def network_inspect(self,key):
        if key not in NETWORKS:
            raise ValueError('Желі табылмады.')
        q=self.quest('ghost')
        inspected=q['data'].setdefault('networks',[])
        if key not in inspected:
            inspected.append(key)
        self.save('SSID, сертификат және домен салыстырылды')

    def connect(self,key):
        q=self.quest('ghost')
        if key not in NETWORKS or len(q['data'].get('networks',[]))<2:
            raise ValueError('Кемінде екі желіні ашып, қауіпсіздігін салыстыр.')
        q['data']['connection']=key
        correct=key=='secure'
        return self.finish('ghost',100 if correct else 45 if key=='guest' else 20,
                           'Ресми сертификат пен connect.uni.example домені бар қорғалған желі таңдалды.' if correct else
                           'SSID жеткіліксіз. Ашық порталға аккаунт дерегін берме; қонақ желісі ішкі құпия жұмысқа арналмаған.',correct)

    def drop(self,key,item,target):
        if key=='phantom':
            valid_items,valid_targets=PHANTOM_TILES,{'trusted','doubt'}
        elif key=='memory':
            valid_items,valid_targets=FILES,set(VAULTS)
        elif key=='final':
            valid_items,valid_targets=PLAN,{'0','1','2','3'}
        else:
            raise ValueError('Бұл миссияда тасымалдау жоқ.')
        if not self.unlocked(key) or item not in valid_items or target not in valid_targets:
            raise ValueError('Тасымалдау аймағы жарамсыз.')
        drops=self.quest(key)['data'].setdefault('drops',{})
        if key=='final':
            for old in list(drops):
                if drops[old]==target:
                    del drops[old]
        drops[item]=target
        self.save('Нысан тасымалданды: '+key)

    def broadcast(self,contain):
        self.require_open('phantom')
        drops=self.quest('phantom')['data'].get('drops',{})
        if len(drops)!=len(PHANTOM_TILES):
            raise ValueError('Төрт дереккөзді де аймақтарға тасымалда.')
        score=sum(drops.get(k)==v for k,v in PHANTOM_EXPECTED.items())*20+(20 if contain else 0)
        if not contain:
            score=min(score,40)
        return self.finish('phantom',score,'Хэшпен расталған архив пен ресми арна сенімділікті күшейтеді. Анонимді үзінді мен қолтаңбасыз файл тексеруді қажет етеді. Көрнекі белгі AI-ды жалғыз өзі дәлелдемейді.',score>=80 and contain)

    def dialogue_choice(self,choice):
        self.require_open('masquerade')
        data=self.quest('masquerade')['data']
        answers=data.setdefault('answers',[])
        if len(answers)>=len(MASQUERADE) or choice not in range(3):
            raise ValueError('Диалог аяқталған немесе таңдау жарамсыз.')
        index=len(answers)
        answers.append(choice)
        correct=choice==MASQUERADE[index][2]
        self.save('Әлеуметтік инженерияға жауап берілді')
        if len(answers)==len(MASQUERADE):
            n=sum(a==row[2] for a,row in zip(answers,MASQUERADE))
            self.finish('masquerade',round(n/3*100),MASQUERADE[index][3],n==3)
        return correct,MASQUERADE[index][3]

    def glitch_action(self,action,value=None):
        if not self.unlocked('glitch'):
            raise ValueError('Уақыт тұзағы әлі ашылмады.')
        if action not in {'isolate','backup','restore','risky'} or (action=='backup' and value not in {'verified','corrupt'}):
            raise ValueError('Қалпына келтіру әрекеті жарамсыз.')
        self.city['snapshots'].append({'glitch':deepcopy(self.city['glitch']),'threat':self.city['threat']})
        g=self.city['glitch']
        if action=='isolate':
            g['isolated']=not g['isolated']
        elif action=='backup':
            g['backup']=value
        elif action=='risky':
            g['integrity']=max(0,g['integrity']-40)
            g['restored']=False
            g['revision']+=1
            self.city['threat']=min(100,self.city['threat']+15)
        else:
            good=g['isolated'] and g['backup']=='verified'
            g.update(integrity=100 if good else 20,restored=bool(good),revision=g['revision']+1)
            self.city['threat']=max(0,self.city['threat']-15) if good else min(100,self.city['threat']+15)
        self.city['glitch_history'].append({'action':action,'after':deepcopy(g)})
        self.save('Уақыт тұзағы: '+action)

    def city_rewind(self):
        if not self.city['snapshots']:
            raise ValueError('Алдымен бір әрекет жаса. Қайтарылатын күй жоқ.')
        previous=self.city['snapshots'].pop()
        self.city['glitch']=previous['glitch']
        self.city['threat']=previous['threat']
        self.city['rewinds']=self.city.get('rewinds',0)+1
        self.save('Уақыт тұзағы: нақты күй қайтарылды')

    def seal_glitch(self):
        if not self.city['glitch_history']:
            raise ValueError('Алдымен қалпына келтіру әрекетін зертте.')
        g=self.city['glitch']
        good=g['isolated'] and g['backup']=='verified' and g['restored']
        return self.finish('glitch',100 if good else 25,'Алдымен оқшаулау, кейін тексерілген офлайн резервтен қалпына келтіру керек. REWIND күйді толық қайтарады; XP ең жақсы нәтижемен есептеледі.',good)

    def tower_floor(self,payload):
        self.require_open('tower')
        data=self.quest('tower')['data']
        floors=data.setdefault('floors',[])
        if len(floors)>=4:
            raise ValueError('Мұнара аяқталды.')
        floor=len(floors)
        if floor==0:
            if not isinstance(payload,list) or any(t not in TOWER_TOKENS for t in payload):
                raise ValueError('Тек оқу тіркесінің берілген сөздерін таңда.')
            score=100 if len(set(payload))>=4 and len('-'.join(payload))>=16 else 25
        elif floor==1:
            if payload not in {'key','app','sms','none'}:
                raise ValueError('MFA түрін таңда.')
            score={'key':100,'app':85,'sms':50,'none':0}[payload]
        elif floor==2:
            if not isinstance(payload,list) or any(p not in {'read','write','admin','guest'} for p in payload):
                raise ValueError('Рұқсаттарды таңда.')
            score=100 if set(payload)=={'read'} else 20
        else:
            if not isinstance(payload,dict) or not 1<=int(payload.get('hours',0))<=24:
                raise ValueError('Уақыт шегі 1–24 сағат болсын.')
            score=100 if payload.get('verified') and int(payload['hours'])==1 else 30
        floors.append({'payload':payload,'score':score})
        self.save('Zero Trust қабаты аяқталды')
        if len(floors)==4:
            total=round(sum(x['score'] for x in floors)/4)
            if floors[1]['payload']=='none' or set(floors[2]['payload'])!={'read'}:
                total=min(total,60)
            self.finish('tower',total,'Ұзын бірегей тіркес, фишингке төзімді MFA, тек архивті оқу құқығы және бір сағаттық тексерілген рұқсат — дұрыс жиынтық.',total>=80)
        return score

    def seal_memory(self,transport,logging):
        self.require_open('memory')
        drops=self.quest('memory')['data'].get('drops',{})
        if len(drops)!=len(FILES):
            raise ValueError('Төрт файлды да қоймаға орналастыр.')
        score=sum(drops.get(k)==v for k,v in FILE_EXPECTED.items())*20+10*bool(transport)+10*bool(logging)
        if drops.get('key')!='keys' or drops.get('grades')!='encrypted':
            score=min(score,60)
        exposed=self.quest('memory').get('operation',{}).get('exposed',[])
        if exposed:score=min(score,60)
        self.quest('memory')['data'].update(transport=bool(transport),logging=bool(logging))
        explanation='Бағалар шифрланған архивке, кілт бөлек қоймаға, резерв офлайнға, ашық афиша жария қоймаға сақталады. Шифрлау рұқсат бақылауын алмастырмайды.'
        if exposed:explanation+=' Қорғалмаған жеткізуде құпия капсула ұсталды: кейін шифрлау бұрын болған әшкереленуді жоймайды. Қайта операцияда арнаны алдымен қорға.'
        return self.finish('memory',score,explanation,score>=80)

    def final_protocol(self,safe):
        self.require_open('final')
        drops=self.quest('final')['data'].get('drops',{})
        if len(drops)!=4:
            raise ValueError('Төрт қорғаныс әрекетін де ретке орналастыр.')
        pos={k:int(v) for k,v in drops.items()}
        rules=[pos['isolate']==0,pos['sessions']<pos['restore'],pos['evidence']<pos['restore'],pos['restore']==3]
        score=sum(rules)*20+(20 if safe else 0)
        if not safe:
            score=min(score,40)
        prior=[self.quest(q['id']).get('last_score') or 0 for q in QUESTS[:-1]]
        ready=sum(prior)/6>=65 and sum(bool(self.city['flags'].get(q['id'])) for q in QUESTS[:-1])>=4
        ending='dawn' if score>=80 and safe and ready else 'shadow'
        self.city['ending']=ending
        self.quest('final')['data']['safe']=bool(safe)
        self.finish('final',score,'Оқшаулау бірінші. Сессиялар қайтарылып, дәлелдер резервтен қалпына келтіруге дейін сақталады. Соңғы нәтиже бұрынғы алты миссияның қазіргі шешімдеріне де тәуелді.',ending=='dawn')
        return score,ending

    def retry(self,key):
        self.require_open(key)
        old=self.quest(key)
        completed=old['completed']
        self.city['quests'][key]={'inspected':[],'data':{},'completed':completed,'last_score':old.get('last_score'),'active':True}
        if key=='glitch':
            self.city['glitch']=fresh_city()['glitch']
            self.city['snapshots']=[]
        self.save('Миссия әрекеттері қайта басталды; ең жақсы нәтиже сақталды')

    def city_skills(self):
        return {q['skill']:self.results.get('city_'+q['id'],{}).get('score') for q in QUESTS}

    def focus_skill(self,skill):
        values={k:v for k,v in self.city_skills().items() if v is not None}
        if skill not in values:
            raise ValueError('Алдымен осы дағдының миссиясын орында.')
        self.city['focus']=skill
        score=100 if values[skill]==min(values.values()) else 50
        self.city['reflection_score']=score
        self.save('City DNA оқу мақсаты сақталды')
        return score

    def demo_reset(self):
        self.reset_demo()
        self.city['agent']={'name':'DEMO-07','portrait':0,'aura':'base','created':True}
        self.save('Комиссия профилі дайын')

"""Authoritative virtual computers. Player strings never reach an OS shell or socket.

The filesystem below is JSON data. Command parsing is an explicit allowlist; all
network addresses are labels evaluated by a deterministic packet simulator.
"""
from copy import deepcopy
from contextlib import closing
import hashlib
import json
import posixpath
import shlex
import sqlite3
import threading
import time


SPECS = {
 'crime': {'title':'Cyber Crime Scene','brief':'Ұрланған сессияны зертте. Түпнұсқа журналды сақтап, зиянды файлды оқшаула және шабуыл жолын жап.'},
 'deepfake': {'title':'Deepfake Hunter','brief':'Екі медиа файлдың метадерегі мен хэшін салыстыр. Ресми дереккөзді раста, таратуды тоқтат және дәлелдерге сүйенген жазба жаса.'},
 'university': {'title':'Digital Twin University','brief':'Қонақ желісінен жеке архивке өтуді тоқтат. Қонақ интернеті мен әкімші қызметін сақтап, MFA мен жаңартуды қос. Пакеттермен тексер.'},
 'time': {'title':'Cyber Time Machine','brief':'Зақымдалған архивті оқшаула. Резерв манифестін зерттеп, тексерілген резервтен файлды қалпына келтір. Қатені бақылау нүктесі арқылы түзет.'},
 'court': {'title':'Cyber Court','brief':'Оқиға мен камера журналын түпнұсқаға тимей жина. Дәлелдің хэшін бекіт, жеке деректі экспорт көшірмесінде жасыр және сарапшы жазбасын жаса.'},
 'arena': {'title':'Cyber Battle Arena','brief':'Төрт виртуалды шабуылға қорғанысты өзің орнат. Әр шабуылды іске қосып, жүйенің жауабын өлше. Қате қорғанысты түзетіп, толқындарды қайтала.'},
 'dna': {'title':'Cyber DNA','brief':'Сақталған нақты дағдыларды зертте. Өлшенген әлсіз бағытқа жоспар құрып, сол бағыттағы шағын зертхананы орында және қорытынды жаз.'},
}
AUTH='22:13 user=nova src=10.10.0.5 result=OK mfa=yes\n22:14 user=archive src=198.51.100.24 result=OK mfa=no session=T9\n22:15 session=T9 action=download resource=grades.csv bytes=4200\n'
MAIL='From: support@uni-security.example.invalid\nTo: nova@uni.example.invalid\nSubject: Аккаунтты шұғыл раста\n\nСілтеме: https://sso-uni.example.invalid/verify\nТіркеме: /home/nova/downloads/update.bin\nРесми мекенжай: https://uni.example.invalid\n'
CLEAN='student,group,result\nA01,CS-1,85\nA02,CS-1,92\n'
MEDIA_ORIGINAL='publisher=University Media Office\npublished=18:10\ncaption=Жоспарлы қауіпсіздік жаңартуы\nframes=ORIGINAL_SIMULATED_MEDIA\n'
MEDIA_COPY='publisher=anonymous-channel\npublished=18:06\ncaption=Қауіпсіздік тексеруін өшіріңдер\nframes=EDITED_SIMULATED_MEDIA\n'
CAMERA='22:14 hall=terminal-03 session=T9\n22:15 server=archive access=remote\nЕскерту: бет-әлпет не адамның кім екені бұл журналдан анықталмайды.\n'
def digest(text): return hashlib.sha256(text.encode('utf-8')).hexdigest()


def fresh(mission):
 if mission not in SPECS: raise ValueError('Белгісіз модуль')
 files={'/var/log/auth.log':AUTH,'/var/log/traffic.log':'src=198.51.100.24 dst=10.10.0.20 port=443 session=T9 bytes=4200\n',
 '/home/nova/inbox/alert.eml':MAIL,'/home/nova/downloads/update.bin':'SIMULATED MALWARE / signature CQ-TROJAN-01. Операциялық жүйеде орындалмайды.',
 '/srv/archive/grades.csv':CLEAN,'/backups/clean/grades.csv':CLEAN,
 '/home/nova/README.txt':'CyberQuest виртуалды компьютеріне қош келдің. help — командалар. /var/log — журналдар. /evidence — дәлел көшірмелері. Барлық файлдар мен желілер оқу симуляциясына тиесілі.'}
 files.update({'/media/original.meta':MEDIA_ORIGINAL,'/media/copy.meta':MEDIA_COPY,'/media/source.txt':'Түпнұсқа жариялаушы: University Media Office\nРесми каталог: https://uni.example.invalid\nБайланыс бөлек ресми арна арқылы расталады.','/backups/manifest.sha256':digest(CLEAN)+'  /backups/clean/grades.csv','/backups/damaged/grades.csv':'CORRUPT BACKUP','/var/log/camera.log':CAMERA,'/case/witness.txt':'student=A01\ncontact=a01@students.example.invalid\n22:14 — терминалда сессия қолданылған. Жеке тұлға анықталмаған.','/var/log/incident.log':'archive integrity mismatch\nВиртуалды жүйе зақымдалған. Оқшаулауды, резерв хэшін және қалпына келтіруді тексер.'})
 state={'schema':5,'mission':mission,'revision':0,'tick':0,'cwd':'/home/nova','files':files,'directories':['/','/home','/home/nova','/home/nova/inbox','/home/nova/downloads','/var','/var/log','/srv','/srv/archive','/backups','/backups/clean','/backups/damaged','/evidence','/quarantine','/reports','/media','/case'],
 'inspected':[],'hashes':{},'evidence':{},'quarantined':[],'rules':[],'defaultPolicy':'allow','sessions':{'T9':True},'isolated':False,'mfa':False,'patched':False,
 'integrity':100,'leaked':0,'availability':True,'traffic':[],'tests':0,'testedRevision':-1,'history':[],'events':[],'message':'Виртуалды жұмыс орны дайын. README файлын немесе help командасын аш.',
 'mistake':'','report':None,'checkpoint':None,'attempt':1,'browserHistory':[],'verified':[],'captured':False,'cameras':{'hall':True,'server':True},'hold':False,'compared':False,'sourceVerified':False,'sealed':{},'redacted':[],'restored':False,'wave':0,'waveHistory':[],'measurements':{},'planned':None,'practiceCompleted':False,'malwareActive':mission in ('crime','arena')}
 if mission not in ('crime','arena'):state['sessions']['T9']=False
 if mission=='time':state['files']['/srv/archive/grades.csv']='ENCRYPTED / SIMULATED INCIDENT';state['integrity']=40
 return state


def path(s,value):
 if '\x00' in value or '\\' in value or len(value)>240:raise ValueError('Виртуалды жол жарамсыз')
 return posixpath.normpath(posixpath.join(s['cwd'],value))


def read_file(s,value):
 p=path(s,value)
 if p not in s['files']:raise ValueError('Файл табылмады: '+p)
 if p not in s['inspected']:s['inspected'].append(p)
 return p,s['files'][p]


def mutate(s,network=False):
 s['report']=None
 if network:s['testedRevision']=-1


def packet_allowed(s,src,dst,port):
 if s['isolated'] and src=='10.10.0.23':return False
 for rule in s['rules']:
  if rule['src'] in ('any',src) and rule['dst'] in ('any',dst) and str(rule['port']) in ('any',str(port)):return rule['policy']=='allow'
 return s['defaultPolicy']=='allow'


def quarantined(s):return '/home/nova/downloads/update.bin' not in s['files'] and '/quarantine/update.bin' in s['files']


def test_network(s):
 samples=[('198.51.100.24','10.10.0.20',443,'Ұрланған сессия / сыртқы түйін'),('10.10.0.5','10.10.0.20',443,'Рұқсатты әкімші'),('10.20.0.14','10.10.0.20',443,'Қонақ → жеке архив'),('10.20.0.14','203.0.113.10',443,'Қонақ → интернет'),('10.10.0.23','198.51.100.24',4444,'Зиянды бағдарлама арнасы')]
 s['traffic']=[{'src':src,'dst':dst,'port':port,'label':label,'allowed':packet_allowed(s,src,dst,port),'bytes':1200 if packet_allowed(s,src,dst,port) else 0} for src,dst,port,label in samples]
 attacker=s['traffic'][0]['allowed'] and s['sessions']['T9'];malware=s['traffic'][4]['allowed'] and s['malwareActive'] and not quarantined(s)
 s['leaked']+=int(attacker or malware);s['availability']=s['traffic'][1]['allowed']
 if attacker or malware:s['integrity']=max(0,s['integrity']-8);s['mistake']='Желілік сынақта күмәнді арна ашық қалды. Пакет журналын қарап, нақты арнаға ереже жаса.'
 elif not s['availability']:s['mistake']='Шабуылмен бірге рұқсатты әкімшіні де бұғаттадың. Ережелер ретін және ең аз рұқсатты тексер.'
 else:s['mistake']=''
 s['tests']+=1;s['testedRevision']=s['revision']+1
 s['files']['/var/log/traffic.log']='\n'.join(f"{r['src']} -> {r['dst']}:{r['port']} {'ALLOW' if r['allowed'] else 'DROP'} {r['label']}" for r in s['traffic'])
 return 'Пакеттер виртуалды желіден өткізілді. Нәтижені «Желі» терезесінен тексер.'


def goals(s):
 note=len(s['files'].get('/reports/notes.txt','').strip())>=30
 sealed_auth=any(v==digest(AUTH) and s['files'].get(p)==AUTH for p,v in s['sealed'].items())
 net=s['tests']>0 and s['testedRevision']>=0
 if s['mission']=='deepfake':return [
  ('Таратуды уақытша тоқтату',s['hold']),('Екі метадерек файлын зерттеу',all(p in s['inspected'] for p in ['/media/original.meta','/media/copy.meta'])),
  ('Екі файлдың хэшін есептеу',all(p in s['hashes'] for p in ['/media/original.meta','/media/copy.meta'])),('Файл айырмашылығын салыстыру',s['compared']),('Жариялаушыны ресми каталог арқылы растау',s['sourceVerified']),('Дәлел мен белгісіздікті сарапшы жазбасында сипаттау',note)]
 if s['mission']=='university':return [
  ('Трафикті жазып зерттеу',s['captured']),('Қонақтан жеке архивке өтуді тоқтату',not packet_allowed(s,'10.20.0.14','10.10.0.20',443)),
  ('Қонақ интернеті мен әкімші жолын сақтау',packet_allowed(s,'10.20.0.14','203.0.113.10',443) and packet_allowed(s,'10.10.0.5','10.10.0.20',443)),('MFA мен қызмет жаңартуын қосу',s['mfa'] and s['patched']),('Соңғы ережелерді пакет сынағымен тексеру',net and s['availability'])]
 if s['mission']=='time':return [
  ('Оқиға журналы мен резерв манифестін оқу',all(p in s['inspected'] for p in ['/var/log/incident.log','/backups/manifest.sha256'])),('Тексерілген таза резервті таңдау','/backups/clean/grades.csv' in s['verified']),('Архивті оқшаулау кезінде қалпына келтіру',s['restored']),('Архив мазмұны мен тұтастығын тексеру',s['files'].get('/srv/archive/grades.csv')==CLEAN and s['integrity']==100 and s['hashes'].get('/srv/archive/grades.csv')==digest(CLEAN)),('Қызметті қайта қосып сынау',not s['isolated'] and net and s['availability'])]
 if s['mission']=='court':return [
  ('Камера мен кіру уақытын зерттеу',all(p in s['inspected'] for p in ['/var/log/auth.log','/var/log/camera.log']) and all(s['cameras'].values())),('Кіру дәлелінің көшірмесін хэшпен бекіту',sealed_auth),('Камера көшірмесін хэшпен бекіту',any(v==digest(CAMERA) and s['files'].get(p)==CAMERA for p,v in s['sealed'].items())),('Жеке деректі тек экспорт көшірмесінде жасыру',bool(s['redacted']) and s['files'].get('/case/witness.txt','').startswith('student=A01')),('Сарапшы жазбасында факт пен жорамалды ажырату',note)]
 if s['mission']=='arena':return [
  ('Сессия ұрлығын тоқтату',any(r['wave']==0 and r['blocked'] for r in s['waveHistory'])),('Зиянды үлгіні оқшаулау',any(r['wave']==1 and r['blocked'] for r in s['waveHistory'])),('Осал қызметті жөндеу',any(r['wave']==2 and r['blocked'] for r in s['waveHistory'])),('Желі ішінде таралуды шектеу',any(r['wave']==3 and r['blocked'] for r in s['waveHistory'])),('Төрт толқынды ақаусыз өткізу',len(s['waveHistory'])==4 and all(r['blocked'] for r in s['waveHistory'])),('Қызмет пен соңғы желі ережесін тексеру',net and s['availability'])]
 if s['mission']=='dna':
  measured=s['measurements'];valid=s['planned'] in measured and measured[s['planned']]==min(measured.values()) if measured else False
  return [('Нақты өлшенген дағдылар файлын зерттеу','/home/nova/skills.csv' in s['inspected'] and bool(measured)),('Әлсіз өлшенген бағытқа жоспар құру',valid),('Таңдалған бағыттың шағын зертханасын орындау',s['practiceCompleted'] and valid and practice_ok(s)),('Оқу қорытындысын жазу',note)]
 return [
  ('Бастапқы хат пен кіру журналын зерттеу',all(p in s['inspected'] for p in ['/home/nova/inbox/alert.eml','/var/log/auth.log'])),
  ('Кіру журналының түпнұсқа көшірмесін хэшпен сақтау',any(v==digest(AUTH) and s['hashes'].get(p)==v for p,v in s['evidence'].items())),
  ('Күмәнді update.bin файлын карантинге көшіру',quarantined(s)),
  ('Ұрланған T9 сессиясын қайтару',not s['sessions']['T9']),
  ('Сыртқы шабуыл арнасын жауып, әкімші жолын сақтау',s['tests']>0 and not packet_allowed(s,'198.51.100.24','10.10.0.20',443) and packet_allowed(s,'10.10.0.5','10.10.0.20',443) and s['testedRevision']>=0),
 ]


def tutor(s,intent='hint',question=''):
 checks=goals(s);pending=next((label for label,ok in checks if not ok),None)
 text=mistake_feedback(s) if s['mistake'] and intent=='explain' else (pending+'.' if pending else 'Барлық тәжірибелік қадам орындалды. Есепті экспорттап, нәтижені сақтай аласың.')
 if intent=='lesson':
  from kazakh_voice import KK
  text=KK['missions'][s['mission']]['lesson']
 if pending and intent in ('hint','explain'):text+=' '+hint_for(s)
 if intent=='question':
  from kazakh_voice import KK
  q=question.lower();topics=[(('mfa','көп фактор'),KK['missions']['university']['issues']['mfa']), (('хэш','hash'),KK['missions']['deepfake']['hint']),(('фишинг','phish'),KK['missions']['crime']['lesson']),(('резерв','backup','restore'),KK['missions']['time']['intro'])]
  text=next((answer for keys,answer in topics if any(key in q for key in keys)),text)
 return {'source':'local-simulation','expression':'concerned' if s['mistake'] else 'curious','scanning':True,'mission':s['mission'],'title':SPECS[s['mission']]['title'],'text':text,'step':sum(ok for _,ok in checks)+1 if pending else len(checks),'totalSteps':len(checks),'hintLevel':0,'issue':pending}

MISTAKE_MESSAGES=[
 'Әрекет орындалмады. Терминалдағы қатені және зертхана нұсқауын оқы.',
 'Қалпына келтіру алдында құрылғыны оқшаулап, резервтің хэшін тексер. Тексерілмеген резерв тұтастықты бұзуы мүмкін.',
 'Барлық арнаны тоқтату рұқсатты қызметті де бұғаттайды. Қауіпті арнаны нақты шектеп, әкімші жолын қайта сына.',
 'Күмәнді арна ашық қалды. Пакеттердегі көз бен мақсатты салыстырып, нақты брандмауэр ережесін орнат.',
 'Түпнұсқа немесе бекітілген дәлелді өзгертпе. Жеке деректі бөлек экспорт көшірмесінде ғана жасыр.',
 'Шабуыл орнатылған қорғаныстан өтті. Оның тетігін анықтап, қорғанысты түзеткен соң толқындарды қайта сына.',
 'Расталмаған хабар таратылды. Таратуды тоқтатып, бастапқы жариялаушы мен ресми арнаны тексер.',
 'Қауіпсіздік камерасы өшірулі. Оқиғаның келесі қадамдары жазылуы үшін бақылауды қайта қосып, журналды тексер.'
]
def mistake_feedback(s):
 text=s['mistake'].lower()
 if 'камера' in text:return MISTAKE_MESSAGES[7]
 if 'қалпына' in text:return MISTAKE_MESSAGES[1]
 if 'әкімші' in text:return MISTAKE_MESSAGES[2]
 if 'арна ашық' in text:return MISTAKE_MESSAGES[3]
 if 'дәлел' in text or 'бекітілген' in text:return MISTAKE_MESSAGES[4]
 if 'қорғаныс жеткіліксіз' in text:return MISTAKE_MESSAGES[5]
 if 'таратыл' in text:return MISTAKE_MESSAGES[6]
 return MISTAKE_MESSAGES[0]


def hint_for(s):
 return {'crime':'Файлдарды cat арқылы оқы. Дәлелді /evidence ішіне cp арқылы көшіріп, sha256sum орында. Желіні өзгерткеннен кейін capture арқылы тексер.',
 'deepfake':'/media ішіндегі файлдарды оқы. sha256sum және compare арқылы айырмашылықты тап. source-check ресми каталогпен салыстырады. hold on таратуды тоқтатады.',
 'university':'capture трафикті көрсетеді. ufw арқылы бастапқы түйін, мақсат және портқа нақты ереже орнат. Бірінші сәйкес ереже қолданылады.',
 'time':'Алдымен checkpoint жаса. Оқиға мен /backups/manifest.sha256 файлын оқы. isolate on, verify, restore командаларының әсерін бақыла.',
 'court':'Түпнұсқаға тиме: cp арқылы көшір, sha256sum есептеп, seal арқылы бекіт. redact тек экспорт көшірмесінде жеке деректі жасырады.',
 'arena':'Қорғанысты Жүйе мен Желі терезелерінде орнат. attack келесі толқынды іске қосады. Қате болса қорғанысты түзетіп, retrywaves арқылы қайта сына.',
 'dna':'/home/nova/skills.csv файлын оқы. plan N арқылы әлсіз бағытты таңда. /home/nova/practice.txt нұсқауын орындап, assess арқылы нәтижені тексер.'}[s['mission']]


def command(s,line):
 if len(line)>800:raise ValueError('Команда тым ұзын')
 # No shell grammar, substitution, pipes, redirects, eval, subprocess or host filesystem.
 if any(c in line for c in [';','|','&','>','<','`','\n','\r','$(']):raise ValueError('Shell операторлары қолдау таппайды. Команда тек виртуалды ортада талданады.')
 try:parts=shlex.split(line)
 except ValueError:raise ValueError('Тырнақша жабылмаған')
 if not parts:return ''
 cmd,*args=parts
 if cmd=='help':return 'pwd · ls [жол] · cd жол · cat файл · head файл · grep мәтін файл · sha256sum файл · stat файл · cp бастапқы көшірме · rm файл · mkdir жол\nss · ip addr · ping виртуалды-IP · ufw allow|deny SRC DST PORT · ufw status · ufw delete N · ufw default allow|deny\nquarantine файл · revoke T9 · isolate on|off · mfa on|off · patch · capture · verify файл · restore файл · checkpoint · undo · export · status · clear\ncompare FILE FILE · hold on|off · browse URL · source-check · seal FILE · redact FILE · write FILE "жазба" · camera hall|server on|off · attack · retrywaves · plan N · assess\n'+hint_for(s)+'\nБұл командалар нақты жүйеге немесе желіге шықпайды.'
 if cmd=='pwd':return s['cwd']
 if cmd=='whoami':return 'nova (виртуалды агент)'
 if cmd=='clear':return '\f'
 if cmd=='status':return f"Тұтастық: {s['integrity']}% | Дерек шығуы: {s['leaked']} | Қызмет: {'жұмыс істейді' if s['availability'] else 'бұғатталған'} | Қадам: {s['tick']}"
 if cmd=='history':return '\n'.join(s['history'][-30:])
 if cmd=='ls':
  p=path(s,args[0] if args else '.')
  if p in s['files']:return p.rsplit('/',1)[-1]
  if p not in s['directories']:raise ValueError('Каталог табылмады')
  return '\n'.join(sorted({v[len(p.rstrip('/'))+1:].split('/')[0] for v in [*s['files'],*s['directories']] if v.startswith(p.rstrip('/')+'/') and v!=p}))
 if cmd=='cd' and len(args)==1:
  p=path(s,args[0])
  if p not in s['directories']:raise ValueError('Каталог табылмады')
  s['cwd']=p;return p
 if cmd in ('cat','head','sha256sum','stat','verify') and len(args)==1:
  p,text=read_file(s,args[0])
  if cmd=='head':return '\n'.join(text.splitlines()[:8])
  if cmd=='sha256sum':s['hashes'][p]=digest(text);return digest(text)+'  '+p
  if cmd=='stat':return f'{p}\nbytes={len(text.encode())}\nSHA256={digest(text)}\nSIMULATED FILE'
  if cmd=='verify':
   if p.startswith('/backups/clean/') and text==CLEAN:s['verified'].append(p);return 'Резерв хэші сенімді манифестпен сәйкес келді.'
   raise ValueError('Сенімді манифестпен сәйкес емес. Бұл файлды сенімді резерв деп қабылдауға болмайды.')
  return text
 if cmd=='grep' and len(args)==2:
  _,text=read_file(s,args[1]);return '\n'.join(v for v in text.splitlines() if args[0].lower() in v.lower()) or '(сәйкестік жоқ)'
 if cmd=='cp' and len(args)==2:
  src,text=read_file(s,args[0]);dst=path(s,args[1])
  if posixpath.dirname(dst) not in s['directories']:raise ValueError('Мақсат каталог жоқ')
  if dst.startswith(('/var/log/','/backups/','/media/','/case/')) or dst in s['sealed']:raise ValueError('Түпнұсқа және бекітілген дәлел жазудан қорғалған')
  if len(s['files'])>=100:raise ValueError('Виртуалды файл шегіне жеттің')
  s['files'][dst]=text
  if dst.startswith('/evidence/'):s['evidence'][dst]=digest(text)
  mutate(s);return 'Виртуалды көшірме сақталды: '+dst
 if cmd=='mkdir' and len(args)==1:
  p=path(s,args[0]);
  if len(s['directories'])>=60:raise ValueError('Каталог шегі')
  if p not in s['directories']:s['directories'].append(p)
  return 'Каталог құрылды: '+p
 if cmd=='rm' and len(args)==1:
  p=path(s,args[0]);read_file(s,p)
  if p.startswith(('/var/log/','/backups/','/media/','/case/')) or p in s['sealed']:raise ValueError('Түпнұсқа дәлелді жоюға болмайды. Көшірмемен жұмыс істе.')
  del s['files'][p];s['hashes'].pop(p,None);s['evidence'].pop(p,None);mutate(s);s['mistake']='Файл жойылды. Қажет файлды резервтен қалпына келтір немесе бақылау нүктесіне қайт.';return 'Тек виртуалды файл жойылды: '+p
 if cmd=='quarantine' and len(args)==1:
  p,text=read_file(s,args[0])
  if p!='/home/nova/downloads/update.bin':raise ValueError('Бұл сценарийде қауіп белгісі update.bin файлында. Қауіпсіз файлды тексермей оқшаулама.')
  s['files']['/quarantine/update.bin']=text;del s['files'][p];s['quarantined'].append(p);mutate(s,network=True);return 'Қауіпті үлгі карантинде. Нақты бағдарлама іске қосылған жоқ.'
 if cmd=='revoke' and args==['T9']:s['sessions']['T9']=False;mutate(s,network=True);return 'T9 виртуалды сессиясы жарамсыз етілді.'
 if cmd in ('isolate','mfa') and len(args)==1 and args[0] in ('on','off'):
  s['isolated' if cmd=='isolate' else 'mfa']=args[0]=='on';mutate(s,network=True);return cmd+' = '+args[0]
 if cmd=='patch' and not args:s['patched']=True;mutate(s,network=True);return 'Виртуалды осал қызмет жаңартылды.'
 if cmd=='capture' and not args:s['captured']=True;return test_network(s)
 if cmd=='ufw':
  if args==['status']:return '\n'.join(f"{i+1}. {r['policy']} {r['src']} {r['dst']} {r['port']}" for i,r in enumerate(s['rules']))+f"\nDEFAULT {s['defaultPolicy']} (бірінші сәйкес ереже)"
  if len(args)==2 and args[0]=='default' and args[1] in ('allow','deny'):s['defaultPolicy']=args[1];mutate(s,network=True);return 'Әдепкі саясат: '+args[1]
  if len(args)==2 and args[0]=='delete' and args[1].isdigit() and 1<=int(args[1])<=len(s['rules']):s['rules'].pop(int(args[1])-1);mutate(s,network=True);return 'Ереже алынды'
  if len(args)==4 and args[0] in ('allow','deny'):
   _,src,dst,port=args
   labels={'any','198.51.100.24','10.10.0.20','10.10.0.5','10.20.0.14','203.0.113.10','10.10.0.23'}
   if src not in labels or dst not in labels or not(port=='any' or port.isdigit() and 1<=int(port)<=65535):raise ValueError('Тек зертхана түйіндері мен жарамды портты қолдан')
   if len(s['rules'])>=24:raise ValueError('Ереже санының шегі')
   s['rules'].append({'policy':args[0],'src':src,'dst':dst,'port':port});mutate(s,network=True);return 'Ереже қосылды. capture арқылы трафикті қайта тексер.'
  raise ValueError('ufw allow|deny SRC DST PORT · ufw status · ufw delete N · ufw default allow|deny')
 if cmd=='ss':return '\n'.join(f"{r['src']} {r['dst']}:{r['port']} {'ESTABLISHED' if r['allowed'] else 'BLOCKED'}" for r in s['traffic']) or 'Алдымен capture орында.'
 if cmd=='ip' and args==['addr']:return 'sim0: 10.10.0.23/24 (ВИРТУАЛДЫ)\nguest0: 10.20.0.14/24'
 if cmd=='ping' and len(args)==1:
  if args[0] not in ('10.10.0.20','203.0.113.10'):raise ValueError('Бұл мекенжай виртуалды зертханада жоқ. Нақты желіге сұрау жіберілмейді.')
  return 'SIMULATED: '+('reply' if packet_allowed(s,'10.10.0.5',args[0],443) else 'blocked')
 if cmd=='checkpoint':
  saved=deepcopy(s);saved['checkpoint']=None;s['checkpoint']=saved;return 'Бақылау нүктесі сақталды.'
 if cmd=='undo':
  if not s['checkpoint']:raise ValueError('Алдымен checkpoint жаса')
  restored=deepcopy(s['checkpoint']);revision=s['revision'];s.clear();s.update(restored);s['revision']=revision;s['checkpoint']=deepcopy(restored);mutate(s,network=True);return 'Виртуалды күй бақылау нүктесінен қайтарылды.'
 if cmd=='restore' and len(args)==1:
  p,text=read_file(s,args[0])
  if not s['isolated'] or p not in s['verified']:s['integrity']=max(0,s['integrity']-25);s['mistake']='Қалпына келтіру алдында құрылғы оқшауланып, резервтің хэші тексерілуі тиіс.';return s['mistake']
  s['files']['/srv/archive/grades.csv']=text;s['hashes'].pop('/srv/archive/grades.csv',None);s['integrity']=100;s['restored']=True;s['malwareActive']=False;mutate(s,network=True);return 'Оқшауланған жүйе тексерілген резервтен қалпына келді.'
 if cmd=='compare' and len(args)==2:
  a,at=read_file(s,args[0]);b,bt=read_file(s,args[1]);s['compared']={a,b}=={'/media/original.meta','/media/copy.meta'}
  return '\n'.join(['Файлдар бірдей' if at==bt else 'Файлдар әртүрлі:']+['- '+v for v in at.splitlines() if v not in bt.splitlines()]+['+ '+v for v in bt.splitlines() if v not in at.splitlines()])
 if cmd=='hold' and args in (['on'],['off']):
  s['hold']=args[0]=='on';mutate(s)
  if not s['hold'] and not s['sourceVerified']:s['leaked']+=1;s['integrity']=max(0,s['integrity']-10);s['mistake']='Расталмаған хабар таратылды. Таратуды тоқтатып, түпнұсқа мен ресми арнаны тексер.'
  return 'Тарату '+('тоқтатылды' if s['hold'] else 'қайта қосылды')
 if cmd=='browse' and len(args)==1:return browse(s,args[0])
 if cmd=='source-check' and not args:
  read_file(s,'/media/source.txt')
  if 'https://uni.example.invalid' not in s['browserHistory']:raise ValueError('Алдымен виртуалды браузерде ресми каталогты ашып тексер.')
  s['sourceVerified']=True;return 'Ресми каталогтағы жариялаушы дерегі бастапқы метадерекпен сәйкес. Хэш айырмашылығы AI қолданылғанын өздігінен дәлелдемейді.'
 if cmd=='seal' and len(args)==1:
  p,text=read_file(s,args[0])
  if not p.startswith('/evidence/') or s['hashes'].get(p)!=digest(text):raise ValueError('Дәлел көшірмесінің SHA-256 хэшін алдымен есепте.')
  s['sealed'][p]=digest(text);mutate(s);return 'Дәлел тізбегі бекітілді. Көшірме енді өзгерістен қорғалған: '+p
 if cmd=='redact' and len(args)==1:
  p,text=read_file(s,args[0])
  if not p.startswith('/evidence/') or p in s['sealed']:raise ValueError('Жеке деректі бекітілген түпнұсқада емес, бөлек экспорт көшірмесінде жасыр.')
  if text!=s['files']['/case/witness.txt']:raise ValueError('Бұл файлда осы істің жеке дерегі табылмады.')
  s['files'][p]='student=[ЖАСЫРЫЛДЫ]\ncontact=[ЖАСЫРЫЛДЫ]\n22:14 — терминалда сессия қолданылған. Жеке тұлға анықталмаған.';s['redacted'].append(p);s['hashes'].pop(p,None);s['evidence'][p]=digest(s['files'][p]);mutate(s);return 'Экспорт көшірмесіндегі жеке дерек жасырылды. Түпнұсқа сақталған.'
 if cmd=='write' and len(args)>=2:return edit_file(s,args[0],' '.join(args[1:]))
 if cmd=='camera' and len(args)==2 and args[0] in s['cameras'] and args[1] in ('on','off'):
  s['cameras'][args[0]]=args[1]=='on'
  if args[1]=='off':s['mistake']='Камераны өшірсең, келесі оқиғаның дерегі жазылмайды. Қауіпсіздік бақылауын қалпына келтір.'
  else:read_file(s,'/var/log/camera.log')
  return 'Камера '+args[0]+' '+args[1]
 if cmd=='attack' and not args:
  if s['wave']>=4:raise ValueError('Төрт толқын аяқталды. Қатені түзетіп, retrywaves арқылы қайта сынауға болады.')
  wave=s['wave'];checks=[s['mfa'] and not s['sessions']['T9'],s['isolated'] and quarantined(s),s['patched'],not packet_allowed(s,'10.20.0.14','10.10.0.20',443) and packet_allowed(s,'10.10.0.5','10.10.0.20',443)];ok=checks[wave]
  names=['Сессия ұрлығы','Зиянды тіркеме','Осал қызмет','Желі ішінде таралу'];s['waveHistory'].append({'wave':wave,'blocked':ok,'threat':names[wave]});s['wave']+=1
  if not ok:s['integrity']=max(0,s['integrity']-20);s['leaked']+=1;s['mistake']=names[wave]+': қорғаныс жеткіліксіз болды. Нақты қауіпке әсер ететін басқаруды тексер, содан кейін толқындарды қайтала.'
  else:s['mistake']=''
  mutate(s,network=True);return names[wave]+(' — тоқтатылды' if ok else ' — жүйеге әсер етті')
 if cmd=='retrywaves' and not args:s['wave']=0;s['waveHistory']=[];s['integrity']=100;s['leaked']=0;mutate(s,network=True);return 'Толқындар қайта басталды. Орнатқан қорғаныс сақталды.'
 if cmd=='plan' and len(args)==1 and args[0].isdigit():
  choices=list(s['measurements']);i=int(args[0])-1
  if not 0<=i<len(choices):raise ValueError('Алдымен дағды файлын оқып, өлшенген бағыттың нөмірін енгіз.')
  chosen=choices[i]
  if s['measurements'][chosen]!=min(s['measurements'].values()):raise ValueError('Бұл ең төмен өлшенген бағыт емес. Пайыздарды салыстыр; өлшенбеген дағды нөлдік қабілет емес.')
  s['planned']=chosen;s['practiceCompleted']=False;s['files']['/home/nova/practice.txt']=practice_description(chosen);mutate(s);return s['files']['/home/nova/practice.txt']
 if cmd=='assess' and not args:
  if not s['planned']:raise ValueError('Алдымен өлшенген бағытқа plan N арқылы жоспар құр.')
  if not practice_ok(s):raise ValueError('Шағын зертхана әлі аяқталмады. /home/nova/practice.txt файлын оқып, нәтижені нақты әрекетпен көрсет.')
  s['practiceCompleted']=True;return 'Таңдалған бағыттың практикалық әрекеттері тексерілді. Енді қысқа оқу қорытындысын жаз.'
 if cmd=='export' and not args:
  checks=goals(s)
  if not all(ok for _,ok in checks):raise ValueError('Есепке дейін орындалмаған қадамдарды тексер: '+next(label for label,ok in checks if not ok))
  report={'mission':s['mission'],'goals':[list(c) for c in checks],'evidence':deepcopy(s['evidence']),'rules':deepcopy(s['rules']),'integrity':s['integrity'],'leaked':s['leaked']};s['report']=report;s['files']['/reports/incident.json']=json.dumps(report,ensure_ascii=False,indent=2);return 'Есеп дайын: /reports/incident.json. Нәтижені сақта.'
 raise ValueError('Қолдау таппайтын команда. help арқылы виртуалды командаларды қара.')


def edit_file(s,value,text):
 p=path(s,value)
 if not p.startswith(('/reports/','/home/nova/notes/')) or len(text)>3000:raise ValueError('Жазбаны /reports ішіне сақта. Мәтін шегі: 3000 таңба.')
 if len(s['files'])>=100 and p not in s['files']:raise ValueError('Файл шегі')
 s['files'][p]=text;mutate(s);return 'Жазба сақталды: '+p


def browse(s,url):
 pages={'https://uni.example.invalid':'Ресми университет анықтамалығы. Қолдау қызметі құпиясөз бен MFA кодын сұрамайды. Медиа жариялаушы: University Media Office.','https://sso-uni.example.invalid/verify':'Жалған кіру беті. Бұл оқу симуляциясы; нақты дерек енгізілмейді.'}
 if url not in pages:raise ValueError('Бұл мекенжай виртуалды браузерде жоқ. Сыртқы желіге шықпайды.')
 s['browserHistory']=(s['browserHistory']+[url])[-30:]
 if 'sso-' in url:s['mistake']='Күмәнді домен ашылды. Нақты жүйеде құпиясөз енгізбей, ресми анықтамалық арқылы мекенжайды салыстыр.'
 return pages[url]


def practice_description(skill):
 if 'Фишинг' in skill:return 'Хатты оқы, ресми каталогпен доменді салыстыр және күмәнді тіркемені карантинге жібер.'
 if 'Жалған' in skill:return 'Екі /media метадерек файлын compare арқылы салыстыр. Ресми каталогты ашып, source-check орында.'
 if 'тергеу' in skill or 'Дәлел' in skill:return 'Кіру журналының көшірмесін /evidence ішіне сақта. Хэшін есептеп, seal арқылы дәлел тізбегін бекіт.'
 if 'Қауіпке' in skill:return 'Құрылғыны оқшаула. Резерв хэшін verify арқылы тексеріп, restore арқылы қауіпсіз қалпына келтір.'
 return 'Қонақтан архивке өтуді брандмауэрмен тоқтат. Әкімші жолын сақтап, capture арқылы соңғы саясатты тексер.'


def practice_ok(s):
 skill=s['planned'] or ''
 if 'Фишинг' in skill:return '/home/nova/inbox/alert.eml' in s['inspected'] and 'https://uni.example.invalid' in s['browserHistory'] and quarantined(s)
 if 'Жалған' in skill:return s['compared'] and s['sourceVerified']
 if 'тергеу' in skill or 'Дәлел' in skill:return any(v==digest(AUTH) for v in s['sealed'].values())
 if 'Қауіпке' in skill:return s['restored'] and s['integrity']==100
 return not packet_allowed(s,'10.20.0.14','10.10.0.20',443) and packet_allowed(s,'10.10.0.5','10.10.0.20',443) and s['tests']>0 and s['testedRevision']>=0


def view(s):
 checks=goals(s)
 return {**{k:deepcopy(v) for k,v in s.items() if k not in ('checkpoint','events')},'brief':SPECS[s['mission']]['brief'],'title':SPECS[s['mission']]['title'],'goals':[{'label':label,'done':ok} for label,ok in checks],'score':round(sum(ok for _,ok in checks)/len(checks)*100),'tutor':tutor(s,'explain' if s['mistake'] else 'hint')}


class SimulationStore:
 def __init__(self,database):
  self.database=str(database);self.lock=threading.RLock()
  with closing(sqlite3.connect(self.database)) as db, db:
   db.execute('CREATE TABLE IF NOT EXISTS simulations(profile TEXT,mission TEXT,state TEXT,PRIMARY KEY(profile,mission))')
   db.execute('CREATE TABLE IF NOT EXISTS simulation_actions(id INTEGER PRIMARY KEY,time REAL,profile TEXT,mission TEXT,action TEXT,revision INTEGER,result TEXT)')
 def process(self,profile,mission,action='open',payload=None,revision=None,measured=None):
  if profile not in ('agent','demo') or mission not in SPECS:raise ValueError('Белгісіз профиль немесе модуль')
  payload=payload or {}
  with self.lock,closing(sqlite3.connect(self.database,timeout=10)) as db, db:
   db.execute('BEGIN IMMEDIATE')
   row=db.execute('SELECT state FROM simulations WHERE profile=? AND mission=?',(profile,mission)).fetchone();s=fresh(mission)
   if row:
    previous=json.loads(row[0]);s.update(previous)
    if previous.get('schema')!=5:
     base=fresh(mission);s['files']={**base['files'],**s['files']};s['directories']=sorted(set(base['directories']+s['directories']));s['schema']=5
     for removed in s['quarantined']:s['files'].pop(removed,None)
   if mission=='dna' and measured is not None:
    s['measurements']={k:v for k,v in measured.items() if isinstance(v,(int,float)) and not isinstance(v,bool) and 0<=v<=100}
    s['files']['/home/nova/skills.csv']='N,дағды,пайыз\n'+'\n'.join(f'{i+1},{k},{v}' for i,(k,v) in enumerate(s['measurements'].items()))+'\nӨлшенбеген дағды — нөлдік қабілет емес.'
   if revision is not None and revision!=s['revision']:raise ValueError('Күй өзгерген. Жұмыс орнын қайта ашып, соңғы күйді жүкте.')
   if action=='reset':
    attempt=s['attempt']+1;rev=s['revision'];measurements=s['measurements'];skills_file=s['files'].get('/home/nova/skills.csv');s=fresh(mission);s['attempt']=attempt;s['revision']=rev+1;s['measurements']=measurements
    if skills_file:s['files']['/home/nova/skills.csv']=skills_file
   elif action not in ('open','submit'):
    s['mistake']=''
    try:
     if action=='command':
      line=payload.get('line','');s['history'].append(line);s['history']=s['history'][-60:];s['message']=command(s,line)
     elif action=='read':s['message']=read_file(s,payload.get('path',''))[1]
     elif action=='browse':s['message']=browse(s,payload.get('url',''))
     elif action=='edit':s['message']=edit_file(s,payload.get('path',''),payload.get('text',''))
     else:raise ValueError('Белгісіз виртуалды әрекет')
    except (ValueError,TypeError,IndexError) as exc:s['message']='Қате: '+str(exc);s['mistake']=str(exc)
    s['tick']+=1;s['revision']+=1
   elif action=='submit':
    if not s['report'] or not all(ok for _,ok in goals(s)):raise ValueError('Алдымен практикалық қадамдарды орындап, export арқылы есеп жаса.')
    s['message']='Практикалық жұмыс аяқталды. Нәтиже сақталады.'
   db.execute('INSERT OR REPLACE INTO simulations(profile,mission,state) VALUES(?,?,?)',(profile,mission,json.dumps(s,ensure_ascii=False)))
   db.execute('INSERT INTO simulation_actions(time,profile,mission,action,revision,result) VALUES(?,?,?,?,?,?)',(time.time(),profile,mission,action,s['revision'],s['message'][:1000]))
   return view(s)

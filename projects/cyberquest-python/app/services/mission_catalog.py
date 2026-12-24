"""Local CyberQuest missions and their archived scenario definitions."""
GROUPS = [
    dict(id='junior', title='10–12 жас', subtitle='Бастапқы деңгей', color='green', icon='gamepad'),
    dict(id='explorer', title='13–15 жас', subtitle='Негізгі деңгей', color='cyan', icon='graduation'),
    dict(id='advanced', title='16–18 жас', subtitle='Кеңейтілген деңгей', color='violet', icon='code'),
    dict(id='professional', title='18+ жас', subtitle='Кәсіби деңгей', color='gold', icon='shield'),
]


def mission(id, group, title, subtitle, description, icon, xp, minutes, tools, objectives, artifacts):
    return dict(id=id, group=group, title=title, subtitle=subtitle, description=description, icon=icon,
                xp=xp, minutes=minutes, difficulty=1+[g['id'] for g in GROUPS].index(group),
                tools=tools, objectives=[dict(id=k, title=v) for k,v in objectives], artifacts=artifacts)


MISSIONS = [
    mission('mail-trace','junior','Жалған хаттың ізі','Фишингті анықта',
        'Саған күмәнді электрондық хат келді. Жіберушіні тексер, қауіпті хатты оқшаулап, қауіп туралы хабарла.',
        'mail',50,10,['mail','report'],
        [('inspect','Хаттың толық тақырыптарын тексеру'),('quarantine','Қауіпті хатты карантинге жіберу'),('report','Күмәнді домен көрсетілген есеп жіберу')],
        {'mail':[
            dict(id='m1',sender='Қолдау <support@cyberquest-verify.example>',subject='Шұғыл: аккаунтың жабылады!',body='30 минут ішінде құпиясөзіңді және SMS кодыңды енгіз. https://cyberquest-verify.example/login',headers='From: support@cyberquest-verify.example\nReply-To: help@cyberquest-verify.example\nSPF: fail\nРесми академия домені: academy.example'),
            dict(id='m2',sender='Академия <teacher@academy.example>',subject='Бүгінгі сабақ материалы',body='Материал жеке оқу кеңістігіңде жарияланды. Құпия деректер сұралмайды.',headers='From: teacher@academy.example\nSPF: pass\nDKIM: pass')]}),
    mission('password-vault','junior','Қауіпсіз пароль','Берік құпиясөз құрастыр',
        'Сынақ аккаунтын қорға: ұзын құпиясөз тіркесін орнат, екі қадамды растауды қос және бейтаныс сеансты жап.',
        'lock',60,10,['settings','authenticator'],
        [('password','Кемінде 15 таңбалы сынақ тіркесін орнату'),('mfa','Екі қадамды растауды іске қосу'),('revoke','Бейтаныс планшеттің сеансын жабу')],
        {'sessions':[dict(id='laptop',title='Академия ноутбугі · осы құрылғы'),dict(id='tablet-07',title='Бейтаныс планшет · сыртқы кіру')],'code':'482913'}),
    mission('wifi-rescue','junior','Қауіпсіз Wi-Fi','Қауіпсіз желіні таңда',
        'Ноутбук ашық желіге қосылған. Желі сканерін қарап, академияның қорғалған желісіне ауыс және автоматты қосылуды өшір.',
        'network',70,10,['network'],
        [('scan','Қолжетімді желілерді сканерлеу'),('connect','Академияның WPA3 желісіне қосылу'),('auto','Ашық желілерге автоматты қосылуды өшіру')],
        {'networks':[dict(id='free',name='Free_Public',security='Ашық',owner='Белгісіз'),dict(id='academy',name='Academy-Secure',security='WPA3',owner='Академия'),dict(id='cafe',name='Cafe_Guest',security='WPA2',owner='Кафе')]}),
    mission('privacy-lock','explorer','Жеке кеңістік','Деректеріңді қорға',
        'Сынақ профиліндегі фотолар бүкіл желіге ашық. Бөлісу рұқсаттарын және браузердің орналасу деректеріне қолжетімділігін ретте.',
        'shield',90,12,['files','settings'],
        [('inspect','Құпиялық тексерісін оқу'),('private','photos бумасын жеке ету'),('location','Браузерге орналасу деректерін беруді тоқтату')],
        {'files':[dict(id='privacy.txt',title='privacy.txt',body='photos/: жалпыға ашық\nБраузер: орналасу деректеріне тұрақты рұқсат\nМақсат: photos/ тек иесіне, орналасу деректерін бермеу.')]}),
    mission('update-shield','explorer','Сенімді жаңарту','Бағдарламаны қауіпсіз жаңарт',
        'Браузерді сенімді пакеттен жаңарт. Манифестті оқып, бақылау сомасын тексер, пакетті орнатып, браузерді қайта іске қос.',
        'download',100,12,['files','terminal','software'],
        [('inspect','Жаңарту манифестін оқу'),('verify','Пакеттің SHA-256 сомасын тексеру'),('install','Тексерілген жаңартуды орнату'),('restart','Браузерді қайта іске қосу')],
        {'files':[dict(id='manifest.txt',title='manifest.txt',body='Өнім: Academy Browser\nОрнатылған: 1.2.0\nЖаңа нұсқа: 1.3.1\nПакет: browser-1.3.1.pkg\nSHA-256: 6b1d'+('a8'*30)+'\nРесми қойма: packages.academy.example')]}),
    mission('backup-restore','explorer','Жоғалған файлдар','Таза көшірмеден қалпына келтір',
        'Оқу файлдары бүлінген. Көшірме тізімін зерттеп, оқиғадан бұрынғы таза нұсқаны таңда және файлдарды қалпына келтір.',
        'folder',110,15,['files','backup'],
        [('inspect','Көшірме журналын оқу'),('restore','Таза көшірмеден екі файлды қайтару'),('verify','Қайтарылған файлдарды тексеру')],
        {'files':[dict(id='backup.log',title='backup.log',body='09:00 clean-0900: сабақ.txt, жоба.txt — бақылау сомалары дұрыс\n10:30 incident: файлдар бүлінді\n11:00 damaged-1100: бүлінген файлдардың көшірмесі')]}),
    mission('log-hunt','advanced','Цифрлық із','Бөтен кіруді тоқтат',
        'Кіру журналынан күмәнді IP мекенжайын анықта. Сәтсіз әрекеттерді сүз, мекенжайды бұғаттап, бөтен сеансты жап.',
        'terminal',140,18,['logs','terminal','network','report'],
        [('inspect','Кіру журналын ашу'),('filter','Сәтсіз кірулерді терминалда сүзу'),('block','Күмәнді IP мекенжайын бұғаттау'),('revoke','Бөтен сеансты жабу'),('report','IP мекенжайы көрсетілген есеп жіберу')],
        {'logs':'09:01 success user=student ip=10.10.0.12 session=local\n09:04 failed user=admin ip=198.51.100.24\n09:05 failed user=admin ip=198.51.100.24\n09:06 success user=student ip=198.51.100.24 session=remote-19'}),
    mission('web-repair','advanced','Қауіпсіз веб-қосымша','Мәтінді қауіпсіз шығар',
        'Сынақ парағы хабарламаны HTML ретінде шығарып тұр. Код редакторында қауіпсіз мәтіндік шығаруды енгізіп, екі тексерісті іске қос.',
        'code',150,20,['files','editor','browser'],
        [('inspect','Қосымшаның ақау сипаттамасын оқу'),('patch','innerHTML орнына textContent қолдану'),('test','Қалыпты мәтін мен HTML үлгісін тексеру')],
        {'files':[dict(id='issue.txt',title='issue.txt',body='app.js: output.innerHTML = message;\nКелген хабарлама HTML ретінде түсіндірілмеуі керек. Элементтің textContent қасиетін қолдан.\nСынақтар: қалыпты мәтін және <img src=x onerror=demo()> үлгісі. Код шын браузерде орындалмайды.')],'code':'function renderMessage(output, message) {\n  output.innerHTML = message;\n}'}),
    mission('secret-vault','advanced','Құпия кілт','Кілтті кодтан шығар',
        'Жоба баптауында сынақ API кілті жарияланған. Оны тап, кілтті ауыстыр және баптауды қауіпсіз орта айнымалысына көшір.',
        'lock',160,18,['files','terminal','vault','editor'],
        [('inspect','Жоба баптауын оқу'),('scan','Кілтті терминал арқылы табу'),('rotate','Сынақ кілтін ауыстыру'),('patch','Кодта ENV:ACADEMY_KEY сілтемесін сақтау')],
        {'files':[dict(id='config.json',title='config.json',body='{"api_key": "DEMO-EXPOSED-KEY", "service": "academy"}')],'code':'{\n  "api_key": "DEMO-EXPOSED-KEY",\n  "service": "academy"\n}'}),
    mission('incident-response','professional','Оқиғаға жауап','Жүйені оқшаулап, қалпына келтір',
        'Жұмыс станциясында қауіпті әрекет байқалды. Журналды зертте, станцияны оқшаула, сыртқы мекенжайды бұғатта және таза көшірмені қалпына келтір.',
        'shield',200,25,['logs','network','backup','report'],
        [('inspect','Оқиға журналын зерттеу'),('isolate','agent-07 станциясын оқшаулау'),('block','Басқарушы IP мекенжайын бұғаттау'),('restore','Таза жүйелік көшірмені қайтару'),('report','Дәлелді оқиға есебін жіберу')],
        {'logs':'14:20 agent-07 process=unknown.bin\n14:21 agent-07 outbound=203.0.113.66 port=4444\n14:22 documents changed\n14:00 clean-1400 snapshot: integrity=ok'}),
    mission('least-privilege','professional','Ең аз артықшылық','Қызмет рұқсаттарын шекте',
        'service-web қызметіне артық әкімші рөлі берілген. Тек каталогты оқу және тапсырысты жазу рұқсаттарын қалдырып, саясатты тексер.',
        'user',210,25,['files','access'],
        [('inspect','Рұқсат аудитін оқу'),('policy','Артықшылықсыз рұқсат саясатын сақтау'),('test','Рұқсат етілген және тыйым салынған әрекеттерді тексеру')],
        {'files':[dict(id='audit.txt',title='audit.txt',body='Қызмет: service-web\nАғымдағы: admin, read:catalog, write:orders, delete:users\nҚажетті: read:catalog, write:orders\nadmin және delete:users рұқсаттары берілмеуі керек.')]}),
    mission('network-defense','professional','Желі қалқаны','Желі саясатын күшейт',
        'Веб-сервердің желі ережелерін ретте: HTTPS ашық қалсын, SSH тек басқару желісінен өтсін, басқа кіріс трафик бұғатталсын.',
        'network',220,25,['files','network'],
        [('inspect','Желі талаптарын оқу'),('policy','Ең аз қажетті желі ережелерін сақтау'),('test','Үш виртуалды қосылымды тексеру')],
        {'files':[dict(id='network.txt',title='network.txt',body='Сервер: web-01\nHTTPS: TCP 443 — барлығына\nSSH: TCP 22 — тек 10.10.0.0/24\nБасқа кіріс трафик: deny\nСынақтар: 443 сырттан; 22 сырттан; 22 басқару желісінен.')]}),
]
SCHOOL_GROUPS = [
    dict(id='junior', title='Бастауыш сыныптар', subtitle='1–4-сыныптар', color='green'),
    dict(id='explorer', title='Орта сыныптар', subtitle='5–9-сыныптар', color='cyan'),
    dict(id='advanced', title='Жоғары сыныптар', subtitle='10–11-сыныптар', color='violet'),
]

LEGACY_BY_ID = {item['id']: item for item in MISSIONS}
SCHOOL_MISSIONS = [
    mission('game-privacy', 'junior', 'Ойындағы жеке мәлімет', 'Жеке дерегіңді қорға',
        'Ойын кейіпкеріне ат қой. Бейтаныс ойыншы қандай мәлімет сұрағанын байқап, қауіпсіз шешім қабылда.',
        'shield', 40, 5, ['chat'],
        [('inspect', 'Хабарламаны оқу'), ('decision', 'Ойынға қандай мәлімет енгізуге болатынын таңдау'),
         ('notify', 'Бейтаныс өтініш туралы хабарлау')],
        {'chat': {
            'channel': 'Ойын чаты', 'sender': 'Бейтаныс ойыншы',
            'message': 'Кейіпкеріңе ат қой. Сосын маған үйіңнің мекенжайын жазшы.',
            'inspect_label': 'Хабарламаны оқу',
            'detail': 'Ойынға ойдан шығарылған кейіпкер аты жеткілікті. Үйіңнің мекенжайын бейтаныс ойыншы сұрап тұр.',
            'choices': [
                dict(id='nickname', label='Кейіпкерге ойдан шығарылған ат қою'),
                dict(id='address', label='Үй мекенжайын ойыншыға жіберу'),
                dict(id='password', label='Ойынның құпиясөзін жіберу'),
            ],
            'feedback': 'Кейіпкерге ойдан шығарылған ат таңдадың. Жеке мәліметтер жіберілмеді.',
        }}),
    mission('gift-link', 'junior', 'Чаттағы жалған сыйлық', 'Күмәнді сілтемені байқа',
        'Сынып чатына сыйлық уәде еткен хабарлама келді. Сілтеменің мекенжайын ашпай қарап, не істейтініңді таңда.',
        'globe', 45, 5, ['chat'],
        [('inspect', 'Сілтеменің мекенжайын қарау'), ('decision', 'Сілтемені ашпай қауіпсіз әрекет ету'),
         ('notify', 'Күмәнді хабарды ересекке хабарлау')],
        {'chat': {
            'channel': 'Сынып чаты', 'sender': 'Жаңа қатысушы',
            'message': 'Бүгін ғана! Сыйлығыңды алу үшін сілтемені бас.',
            'inspect_label': 'Мекенжайды ашпай қарау',
            'detail': 'Сілтеменің бағыты — gift-box.example. Мұғалім берген ойын мекенжайы — play.academy.example.',
            'choices': [
                dict(id='open', label='Сыйлық сілтемесін ашу'),
                dict(id='ignore', label='Сілтемені ашпай хабарламаны жабу'),
                dict(id='forward', label='Сілтемені достарға тарату'),
            ],
            'feedback': 'Күмәнді хабарлама жабылды. Сілтеме ашылған жоқ.',
        }}),
    LEGACY_BY_ID['mail-trace'] | dict(group='explorer', difficulty=2, title='Жалған қолдау хаты'),
    mission('attachment-quarantine', 'explorer', 'Күмәнді тіркеме', 'Зиянды файлды оқшаула',
        'Оқу поштасына екі тіркеме келді. Толық файл аттары мен түрлерін салыстыр, күмәнді файлды ашпай карантинге жібер және мұғалімге хабарла.',
        'folder', 90, 10, ['mail', 'report'],
        [('inspect', 'Күмәнді тіркеменің толық атын және түрін тексеру'),
         ('quarantine', 'Күмәнді файлды ашпай карантинге жіберу'),
         ('report', 'Тіркеменің аты мен қабылдаған шараңды есепке жазу')],
        {'mail': [
            dict(id='m1', sender='Топтағы жаңа аккаунт <files@school-share.example>',
                 subject='Сабақ материалдары', body='Сабаққа арналған материалдар осында. Күтілетін файл пішімі — PDF.'),
        ], 'attachments': [
            dict(id='notes', title='сабақ.pdf', kind='PDF құжаты'),
            dict(id='program', title='сабақ.pdf.exe', kind='Орындалатын бағдарлама (.exe)'),
        ]}),
    LEGACY_BY_ID['password-vault'] | dict(group='advanced', difficulty=3, title='Бөтен сеанс және 2FA'),
    LEGACY_BY_ID['backup-restore'] | dict(group='advanced', difficulty=3, title='Файлдарды сақтық көшірмеден қайтару'),
]

SCHOOL_BY_ID = {item['id']: item for item in SCHOOL_MISSIONS}
BY_ID = LEGACY_BY_ID | SCHOOL_BY_ID
LEVELS = [(1,'Кибер-оқушы',0),(2,'Кибер-талдаушы',500),(3,'Кибер-барлаушы',1000)]

"""Көрмеге енгізілетін 21 жоба.

sources  — суреттер. "screens/..." — көрменің өз папкасындағы нақты скриншоттар,
           қалғандары дискідегі түпнұсқа файлдар. Барлығы media/<slug>/ ішіне көшіріледі.
logo     — жобаның логотипі (жоқ болса, бағыт түсімен әдемі белгі салынады).
run      — «▶ Іске қосу» басылғанда local_path папкасында орындалатын команда.
run_url  — сервер дайын болғанда браузерде автоматты ашылатын мекенжай.

SEED_VERSION өзгерсе, қосымша ашылғанда жобалар осы файлдан жаңартылады
(бағалар мен таңдаулылар сақталады).
"""

SEED_VERSION = 3

AUTHOR = "Нұрдәулет Мирзахметов"
GROUP = "Информатика, 3-курс"   # ← өз тобыңызды осы жерге жазыңыз
BY = f"{AUTHOR} · {GROUP}"

SANJAR = r"C:\Users\USER\OneDrive\Рабочий стол\Sanjar project"
# node_modules жоқ болса, алдымен npm install орындалады
NPM = "(if not exist node_modules npm install) & "

PROJECTS = [
    # ───────────── БАҒДАРЛАМАЛАУ ─────────────
    dict(
        slug="bitlab", title="BitLab — Virtual Informatics Lab 3D", direction="programming",
        goal="Мектепте нақты компьютер кабинеті, бөлшектер мен құралдар жетіспейтін мәселені шешу: "
             "оқушы компьютерді виртуалды түрде құрастырып, информатиканы тәжірибе арқылы үйренеді.",
        description="Шынайы 3D компьютер, Setup Studio және интерактивті информатика зертханалары бар веб-платформа. "
                    "Оқушы корпусты ашып, бөлшектерді көреді, сетап құрастырады, тапсырмалар орындайды. "
                    "Қонақ режимінде 3D кабинет пен зертханалар браузерде бірден ашылады.",
        technologies="React, Three.js, React Three Fiber, GSAP, Vite, Node.js, GitHub Pages",
        result="GitHub Pages-та жарияланған онлайн демо: 3D кабинет, Setup Studio және зертханалар жұмыс істейді.",
        url="https://nurdavlatmirzahmetov003-cpu.github.io/virtual-informatics-lab-3d/",
        local_path=r"D:\informatics-lab",
        run=NPM + "npm run dev -- --host 127.0.0.1 --port 5183 --strictPort", run_url="http://127.0.0.1:5183/",
        logo="screens/logos/bitlab.png",
        sources=["screens/bitlab-web.png",
                 r"D:\informatics-lab\scripts\visual-baselines\hero-top.png",
                 r"D:\informatics-lab\scripts\visual-baselines\hero-front.png",
                 r"D:\informatics-lab\scripts\visual-baselines\studio-glass.png"],
    ),
    dict(
        slug="smart-student", title="Smart Student — Python оқу платформасы", direction="programming",
        goal="Студенттің тапсырмаларын, кестесін, бағаларын және жетістіктерін бір қосымшада жүйелеу.",
        description="CustomTkinter көмегімен жасалған студенттің desktop оқу платформасы. Тіркелу және кіру, "
                    "өрістерді тексеру, әр студенттің жеке профилі, тапсырмалары, кестесі, бағалары мен "
                    "баптаулары бөлек сақталады. Құпиясөздер salt + PBKDF2-SHA256 арқылы хэштеледі.",
        technologies="Python, CustomTkinter, JSON, PBKDF2-SHA256, pytest",
        result="Жұмыс істейтін desktop қосымша: тіркелу, жеке кабинет, тапсырмалар мен бағалар бөлімдері.",
        local_path=r"D:\SmartStudent", run="python main.py",
        sources=["screens/smartstudent-1.png"],
    ),
    dict(
        slug="portfolio", title="Nurikk Myrza — цифрлық портфолио", direction="programming",
        goal="Барлық сабақтарды, ойындарды және оқу жобаларын бір сілтемеде көрсету.",
        description="Google Sites-та жасалған жеке портфолио сайты. Games бөлімінде тоғыз интерактивті "
                    "платформа (Wordwall, Wayground, Blooket, Gimkit, LearningApps…), Joyteka ойындары, "
                    "бейнесабақтар, сабақ материалдары мен медиа жиналған.",
        technologies="Google Sites, HTML, JavaScript, Joyteka, Genially, Wayground",
        result="Интернетте жарияланған портфолио: ойындар, сабақтар және медиа бөлімдері ашылады.",
        url="https://sites.google.com/view/nurikkmyrza/games?authuser=0",
        sources=["screens/portfolio-1.png", "screens/portfolio-2.png"],
    ),
    dict(
        slug="cyberquest-zero-day", title="CyberQuest: ZERO DAY", direction="programming",
        goal="Киберқауіпсіздік пен бағдарламалауды тірі 3D қаладағы миссиялар арқылы қызықты түрде үйрету.",
        description="Киберпанк стиліндегі тірі 3D қала: кейіпкер жүреді, көлікке мінеді, миссиялар орындайды. "
                    "Python серверінде миссия ережелері, симуляция және қазақша дауыстық тьютор жұмыс істейді. "
                    "Портативті нұсқа — бір .bat файлымен жергілікті серверде ашылады.",
        technologies="Python, HTTP сервер, Three.js, GLB модельдер, Blender, JavaScript",
        result="START_CYBERQUEST.bat арқылы http://127.0.0.1:8765/ мекенжайында ашылатын дайын 3D ойын.",
        local_path=r"D:\CyberQuest-ZERO-DAY",
        run="START_CYBERQUEST.bat", run_url="http://127.0.0.1:8765/",
        sources=[r"D:\CyberQuest-ZERO-DAY\CyberQuest3D\preview\part5-training.jpg",
                 r"D:\CyberQuest-ZERO-DAY\RosaLab\outputs\rosa-blender\Walk-0.75-side.png"],
    ),

    # ───────────── МОБИЛЬДІ ─────────────
    dict(
        slug="informatika-quest", title="Informatika Quest 6.0 · Quest Frontier", direction="mobile",
        goal="Информатика сабағын ойын, QR-карталар және миссиялар арқылы белсенді өткізу.",
        description="Android пен веб үшін жасалған оқу-ойын платформасы. Unity стиліндегі операциялар (VECTOR, "
                    "BLACKOUT, SENTINEL), алты GLB модель, QR арқылы студент пен мұғалім режимі, дауыстық "
                    "түсіндірме және оқу студиясы бар.",
        technologies="React, Capacitor, Android, React Three Fiber, Piper TTS, GLB, Unity",
        result="Орнатылатын APK (3.0 нұсқасы) және веб-нұсқа; студенттерге арналған QR-карталар дайын.",
        local_path=r"S:\InformatikaQuest", apk_path=r"S:\InformatikaQuest\delivery\Informatika-Quest-3.0.apk",
        run=NPM + "npm run dev -- --host 127.0.0.1 --port 5184 --strictPort", run_url="http://127.0.0.1:5184/",
        logo="screens/logos/informatika-quest.png",
        sources=[r"S:\InformatikaQuest\web-release\public\media\unity-arena.png"],
    ),
    dict(
        slug="cybersafe", title="CyberSafe · QORGAN академиясы", direction="mobile",
        goal="Балаларды интернеттегі қауіптерден — фишинг, буллинг, дипфейк, әлсіз парольден қорғауға үйрету.",
        description="Қазақша интерактивті Android және веб платформа. Сынып деңгейіне (1–4, 5–8, 9–11) қарай "
                    "мазмұн өзгереді. Әр миссияда қысқа түсіндіру, қазақша дыбысталған 18 секундтық видео, "
                    "практикалық тапсырма және екі сұрақ бар. 8 модуль аяқталғанда PNG сертификат беріледі.",
        technologies="HTML, CSS, JavaScript, Android WebView, Capacitor, TTS",
        result="CyberSafe-1.0.0.apk — телефонға орнатылатын дайын қосымша, 8 модуль және сертификат.",
        local_path=r"S:\CyberSafe", apk_path=r"S:\CyberSafe\delivery\CyberSafe-1.0.0.apk",
        run="node tools/serve.cjs", run_url="http://127.0.0.1:5197/",
        video=r"S:\CyberSafe\android\app\src\main\assets\www\media\deepfake.mp4",
        logo="screens/logos/cybersafe.svg",
        sources=[r"S:\CyberSafe\verification\CyberSafe-dashboard-final.png",
                 r"S:\CyberSafe\verification\CyberSafe-welcome-final.png",
                 r"S:\CyberSafe\verification\CyberSafe-live.png"],
    ),
    dict(
        slug="cyber-logic-quest", title="Cyber Logic Quest — логика әлемі", direction="mobile",
        goal="10-сынып оқушыларына логикалық амалдар мен ақиқат кестесін ойын арқылы түсіндіру.",
        description="Android 8.0+ үшін қазақ тіліндегі толық офлайн оқу ойыны. Кибер стиліндегі карта, "
                    "деңгейлер, логикалық басқатырғыштар мен қорытынды экраны. Интернет, тіркелгі немесе сервер "
                    "қажет емес.",
        technologies="Kotlin, Jetpack Compose, Material 3, Navigation Compose, MVVM, SharedPreferences",
        result="Cyber-Logic-Quest.apk — офлайн жұмыс істейтін дайын Android ойын.",
        local_path=r"S:\CyberLogicQuest", apk_path=r"S:\CyberLogicQuest\output\Cyber-Logic-Quest.apk",
        sources=[r"S:\CyberLogicQuest\output\dashboard.png", r"S:\CyberLogicQuest\output\welcome.png",
                 r"S:\CyberLogicQuest\output\screenshots\map.png"],
    ),
    dict(
        slug="sapar", title="Sapar — Қазақстанды таны", direction="mobile",
        goal="Қазақстанның туристік орындарын жастарға қазақ тілінде таныстыру.",
        description="Native Android қолданба: 32 туристік орынның фотосуреттері, каталог, санаттар, турлар, "
                    "орын туралы толық бет және көмекші. Sapar 2.0 — күлгін–көк–коралл градиенттері, жұмсақ "
                    "карточкалар, Montserrat пен Unbounded қаріптері. Каталог интернетсіз ашылады.",
        technologies="Kotlin, Android Views, XML, Material Design, Room",
        result="Sapar-debug.apk және экран суреттері; 32 орын офлайн каталогта.",
        local_path=r"D:\SaparKazakhstan", apk_path=r"D:\SaparKazakhstan\delivery\Sapar-debug.apk",
        sources=[r"D:\SaparKazakhstan\delivery\screenshots\00-popular-tours.png",
                 r"D:\SaparKazakhstan\delivery\screenshots\01-catalogue.png",
                 r"D:\SaparKazakhstan\delivery\screenshots\02-place.png"],
    ),
    dict(
        slug="qalamflow", title="QalamFlow Premium — жеке күнделік", direction="mobile",
        goal="Ойларды, көңіл күйді және мақсаттарды қауіпсіз әрі әдемі күнделікте сақтау.",
        description="Қазақ тіліндегі офлайн Android күнделігі. Жұмсақ gradient, жергілікті векторлық "
                    "иллюстрациялар, жылы Welcome экраны және анимациялар. Жазбалар нақты Room Database "
                    "базасынан оқылады, сервер қолданылмайды.",
        technologies="Kotlin, XML, Material Design 3, Room Database, Nunito Sans",
        result="QalamFlow.apk — жазба қосу, іздеу және статистика бөлімдері бар дайын қосымша.",
        local_path=r"S:\QalamFlow", apk_path=r"S:\QalamFlow\deliverables\QalamFlow.apk",
        sources=[r"S:\QalamFlow\previews\QalamFlow-Premium.png", r"S:\QalamFlow\previews\qa-strip-insights.png"],
    ),

    # ───────────── 3D МОДЕЛЬДЕУ ─────────────
    dict(
        slug="makta", title="Иқанның Ақ Маржаны — мақта зауыты 3D", direction="modeling",
        goal="Болашақтың (2040) экологиялық таза, толық роботтандырылған мақта өңдеу зауытын 3D форматта көрсету.",
        description="Мақта алқабынан дайын өнімге дейінгі өндірістік кешеннің интерактивті 3D моделі. "
                    "Таулы ландшафт, кіреберіс арка, ғимараттар, көліктер, роботтар, 360° тур, өндіріс "
                    "процесі, гидпен саяхат, бөлшектеп көру және роботты басқару бөлімдері бар. Уақыт жылдамдығы, "
                    "күн энергиясы, өңделген мақта, CO₂ үнемдеу көрсеткіштері тірі есептеледі.",
        technologies="Three.js, JavaScript, WebGL, HTML, CSS, GitHub Pages",
        result="GitHub Pages-та жарияланған 3D зауыт: 100% күн энергиясы, толық роботтандыру, 0 г қара түтін.",
        url="https://nurdavlatmirzahmetov003-cpu.github.io/makta-zauyt-3d/",
        logo="screens/logos/makta.png",
        sources=["screens/makta-1.png", "screens/makta-2.png"],
    ),
    dict(
        slug="model-quest", title="3D MODEL QUEST — Cyber Lab", direction="modeling",
        goal="9–11 сынып оқушыларына 3D модельдеуді браузерде, ойын түрінде үйрету.",
        description="Қазақша 3D модельдеу ойын платформасы: 6 интерактивті сабақ, кезекпен ашылатын 10 миссия. "
                    "Three.js сахнасында айналдыру, жақындату, панорамалау, 6 примитив және Move, Rotate, Scale "
                    "құралдары бар. Кибер-зертханада ЖИ серіктерімен сөйлесуге болады.",
        technologies="React, Three.js, Vite, TypeScript, Web Speech API",
        result="Интернетте жарияланған сайт: сабақтар, миссиялар және Cyber Lab жұмыс істейді.",
        url="https://model-quest-lab-kz.iinurikk667.chatgpt.site/#cyber-lab",
        local_path=r"S:\3d-model-quest",
        run=NPM + "npx vite --host 127.0.0.1 --port 5182 --strictPort", run_url="http://127.0.0.1:5182/#cyber-lab",
        logo="screens/logos/model-quest.svg",
        sources=["screens/model-1.png", "screens/model-2.png",
                 r"S:\3d-model-quest\public\images\three-companions-editorial.png"],
    ),
    dict(
        slug="qbit-studio", title="Qbit Studio — сетапыңды құрастыр", direction="modeling",
        goal="Компьютер бөлшектері мен жұмыс орнын 3D форматта таңдап, құрастыруды үйрету.",
        description="360° сетап студиясы: 11 санат, 30 каталог нұсқасы — монитор, тінтуір, пернетақта және PC "
                    "ішкі бөлшектері. Сетаптың үш түсі, бес жарық акценті, масштаб пен ракурс, бос үстелден "
                    "толық сетапқа дейін құрастыру.",
        technologies="React, Three.js, Vite, Node.js, PBR текстуралар",
        result="Start-QbitLab.cmd арқылы http://127.0.0.1:4173/#studio мекенжайында ашылады.",
        local_path=r"S:\QbitLab", run="Start-QbitLab.cmd", run_url="http://127.0.0.1:4173/#studio",
        logo="screens/logos/qbit-studio.svg",
        sources=[r"S:\QbitLab\public\workstation.png", r"S:\QbitLab\public\motherboard.png"],
    ),
    dict(
        slug="solaris", title="SOLARIS 3D — Күн жүйесі", direction="modeling",
        goal="Күн жүйесі мен ғаламшарлардың ішкі құрылысын көрнекі 3D модель арқылы көрсету.",
        description="Браузерде ашылатын интерактивті 3D планетарий: ғаламшарлар орбитамен қозғалады, нақты "
                    "текстуралар, жұлдызды аспан, ғаламшарлар шеруі, жылдамдық пен дыбыс баптауы. Әр "
                    "ғаламшардың ішіне кіріп, ядросы мен қабаттарының 3D көлденең қимасын көруге болады.",
        technologies="HTML, CSS, JavaScript, Three.js, WebGL",
        result="Жергілікті серверде ашылатын 3D сабақ құралы (http://127.0.0.1:8000/).",
        local_path=r"S:\kosmos",
        run=r'python -m http.server 8000 --bind 127.0.0.1 --directory "S:\kosmos"', run_url="http://127.0.0.1:8000/",
        sources=["screens/solaris-1.png", r"S:\kosmos\tex\earth.jpg"],
    ),
    dict(
        slug="x1c", title="X1C / Inside the Print — Bambu Lab 3D", direction="modeling",
        goal="3D принтердің ішкі құрылысы мен басып шығару процесін виртуалды зертханада түсіндіру.",
        description="Bambu Lab X1-Carbon 3D принтерінің оқу реконструкциясы: 16 бөлшек кезекпен танысады, "
                    "ракурстар (алды, іші, арты, үсті), қадамдық сабақ, басып шығару симуляциясы, материалдар "
                    "және сынақ. Үш тілде (kk/ru/en), анимациялар мен Blender GLB моделі.",
        technologies="React, React Three Fiber, Drei, Framer Motion, Zustand, Three.js, Vite",
        result="npm run dev арқылы http://127.0.0.1:5181/ мекенжайында ашылатын интерактивті 3D студия.",
        local_path=r"S:\x1c-interactive",
        run=NPM + "npm run dev -- --host 127.0.0.1 --port 5181 --strictPort", run_url="http://127.0.0.1:5181/",
        logo="screens/logos/x1c.svg",
        sources=["screens/x1c-1.png", r"S:\x1c-interactive\public\images\x1c-front.jpg",
                 r"S:\x1c-interactive\public\images\x1c-side.jpg"],
    ),

    # ───────────── РОБОТОТЕХНИКА ─────────────
    dict(
        slug="smart-home", title="Smart Home Lab — ақылды үй", direction="robotics",
        goal="Ақылды үй жүйелерінің жұмысын датчиктер мен басқару алгоритмдері арқылы көрсету.",
        description="CoppeliaSim-дегі ақылды үй сахнасы және Python контроллері. Бес тапсырма: ақылды жарық, "
                    "температураны реттеу, автоматты суару, газ дабылы және ақылды перде. Әр тапсырмаға сабақ "
                    "нұсқаулығы мен тексеру скрипті жасалған.",
        technologies="CoppeliaSim, Python, Lua, Arduino логикасы, датчиктер",
        result="Smart_Home_Lab.ttt сахнасы, Python контроллері және 5 тапсырманың суреттері.",
        local_path=r"S:\smart_home_lab", launch_path=r"S:\smart_home_lab\Smart_Home_Lab.ttt",
        sources=[r"S:\smart_home_lab\images\components_5_tasks\01_Aqyldy_zharyq.png",
                 r"S:\smart_home_lab\images\components_5_tasks\04_Gaz_dabyly.png",
                 r"S:\smart_home_lab\images\components_5_tasks\03_Avtomatty_suaru.png",
                 r"S:\smart_home_lab\images\components_5_tasks\05_Aqyldy_perde.png"],
    ),
    dict(
        slug="coppeliasim-robot", title="CoppeliaSim — виртуалды робот", direction="robotics",
        goal="Мобильді роботты басқаруды, координаттарды және кедергіден айналып өтуді үйрету.",
        description="CoppeliaSim-дегі практикалық жұмыстар топтамасы: айнымалылар, координаттар, құтқару "
                    "жобасы, мобильді басқару, датчикпен кедергіден қашу және виртуалды роботтың басқару панелі.",
        technologies="CoppeliaSim, Lua, Python, жақындық датчиктері",
        result="6 дайын сахна (.ttt) және роботты басқару интерфейсінің скриншоттары.",
        local_path=r"D:\CoppeliaSim_results",
        launch_path=r"D:\CoppeliaSim_results\Before_cargo_coordinates_20261020_093534\09_virtual_robot_ui.ttt",
        sources=[r"D:\CoppeliaSim_results\Before_cargo_coordinates_20261020_093534\previous_ui_screenshots\09_virtual_robot_ui_panel.png",
                 r"D:\CoppeliaSim_results\Before_cargo_coordinates_20261020_093534\previous_ui_screenshots\04_variables_ui_plus.png"],
    ),
    dict(
        slug="arduino-tasks", title="Arduino практикалары 8–14", direction="robotics",
        goal="Arduino-да светодиод, датчик, сервожетек және дисплеймен жұмыс істеуді үйрену.",
        description="Arduino бойынша практикалық тапсырмалар жинағы: схемалар, код және симуляция "
                    "скриншоттары. Әр тапсырмада компоненттерді қосу, бағдарлама жазу және нәтижені тексеру бар.",
        technologies="Arduino Uno, C++, Tinkercad, датчиктер, сервожетек",
        result="Тапсырмалардың коды мен скриншоттары, Arduino_8-14.zip архиві.",
        local_path=r"S:\arduino_tasks",
        sources=[r"S:\arduino_tasks\screenshots\task14.jpg", r"S:\arduino_tasks\screenshots\task13.jpg",
                 r"S:\arduino_tasks\screenshots\task12.jpg"],
    ),

    # ───────────── ЖАСАНДЫ ИНТЕЛЛЕКТ ─────────────
    dict(
        slug="sezim-ai", title="SEZIM AI — сезіміңді таны", direction="ai",
        goal="Оқушылар мен ересектердің эмоционалды интеллектісін (EQ) дамыту.",
        description="Көпмодальді ЖИ (мәтін, дауыс, бет-әлпет) арқылы сезімді танитын 3D веб-платформа және "
                    "Android қосымшасы. Жас әлемдері, ЖИ көмекшілер, виртуалды үй жануары, күнделік, тыныштық "
                    "жаттығулары, EQ ойындары, ата-ана мен мұғалім кабинеттері — барлығы 14 кезеңде жасалды.",
        technologies="React, Vite, Node.js, Three.js, PWA, Capacitor, Android, ЖИ API",
        result="SEZIM-AI.apk және PWA нұсқасы; 12 бөлімнің дизайны мен EQ ойындары дайын.",
        local_path=r"D:\ЖИН ЖОБА\sezim-ai", apk_path=r"D:\ЖИН ЖОБА\sezim-ai\SEZIM-AI.apk",
        run=NPM + "npm run dev", run_url="http://127.0.0.1:5173/",
        logo="screens/logos/sezim-ai.png",
        sources=[r"D:\ЖИН ЖОБА\sezim-ai\design\00-entry-home\00-entry-01-welcome.png",
                 r"D:\ЖИН ЖОБА\sezim-ai\design\12-eq-games\12-eq-games-00-world-map.png",
                 r"D:\ЖИН ЖОБА\sezim-ai\design\12-eq-games\12-eq-games-13-emotion-garden.png",
                 r"D:\ЖИН ЖОБА\sezim-ai\design\12-eq-games\12-eq-games-03-empathy-quest.png"],
    ),
    dict(
        slug="sanaly-ai", title="Sanaly AI — Python нұсқасы", direction="ai",
        goal="Камера арқылы оқушының зейіні мен эмоциясын анықтап, сабаққа бейімделген кеңес беру.",
        description="Sanaly AI жобасының Python серверлі нұсқасы. Камерадан бет-әлпетті дәл анықтау, "
                    "эмоцияны тану, деректерді JSON базаға жазу және браузер интерфейсі. Негізгі HTML "
                    "сайттан бөлек жұмыс істейді. Жобаның таныстыру видеосы қоса берілген.",
        technologies="Python, HTTP сервер, OpenCV, компьютерлік көру, JavaScript",
        result="run.bat арқылы http://127.0.0.1:7861 мекенжайында ашылатын ЖИ қосымша және видео.",
        local_path=r"D:\ЖИН ЖОБА\Пайтон версиясы", run="run.bat", run_url="http://127.0.0.1:7861/",
        video=r"D:\ЖИН ЖОБА\Sanaly AI.mp4",
        sources=["screens/sanaly-1.png", "screens/sanaly-2.png", "screens/sanaly-3.png"],
    ),
    dict(
        slug="smart-garage", title="Ақылды гараж — мектеп көлікжайы", direction="ai",
        goal="Көлікжайға кірген адамды бетінен, көлікті маркасы мен түрі бойынша танып, қақпаны автоматты басқару.",
        description="Компьютерлік көру және Arduino жобасы. YOLOv8 10 көлік түрін ажыратады, CLIP моделі "
                    "көлік маркасын таниды, face_recognition адамды бетінен танып, жасы мен жынысын анықтайды. "
                    "Тіркелгенге ғана SG90 серво қақпаны ашады, AYU роботы қазақша сөйлейді. Жобаның 3D туры, "
                    "алгоритмі, схемасы мен кодтары жеке веб-сайтта көрсетілген.",
        technologies="Python, YOLOv8, CLIP, OpenCV, face_recognition, Arduino, pyfirmata2, Three.js",
        result="Нақты макет, smart_garage.py коды және 3D туры бар интерактивті сайт.",
        url="https://claude.ai/artifact/TAcoVwQbz7fBwPA9Kj5VXL",
        local_path=SANJAR, run="python smart_garage.py",
        sources=["screens/garage-1.jpg", "screens/garage-2.jpg", "screens/garage-3.jpg",
                 "glob:" + SANJAR + r"\SmartGarage_BRANDS\**\*_recognized*.jpg"],
    ),
]

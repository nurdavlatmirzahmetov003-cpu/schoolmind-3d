"""Export editable vector design material; Campus panels are design layouts, not screenshots."""
from pathlib import Path
from html import escape as esc
import shutil,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1];out=root/'design/final-5.0/editable-svg';out.mkdir(parents=True,exist_ok=True)
palette={'#ddf8ed':'#dff2ff','#e3f8ef':'#e7f5ff','#087e70':'#228fdf','#1677b9':'#3cb8ed','#079d82':'#228ed1','#26a891':'#268dc7','#d7f8ec':'#fff3c9','#effdf6':'#f4fbff','#c8f8e8':'#d2efff','#73cdaf':'#7bc4ed','#65e6b0':'#f3d16a'}
for f in (root/'design/final-4.0/editable-svg').glob('*.svg'):
    s=f.read_text(encoding='utf-8').replace('4.1.0','5.0.0')
    for a,b in palette.items():s=s.replace(a,b)
    (out/f.name).write_text(s,encoding='utf-8')

def rect(x,y,w,h,fill='#fff',r=18,stroke='#dcecf9'):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}"/>'
def text(x,y,value,size=16,color='#183b59',weight=400):
    return f'<text x="{x}" y="{y}" font-family="Segoe UI,Arial,sans-serif" font-size="{size}" font-weight="{weight}" fill="{color}">{esc(str(value))}</text>'
def lines(x,y,values,size=15,color='#5c7e99',gap=29):return ''.join(text(x,y+i*gap,v,size,color) for i,v in enumerate(values))
def button(x,y,label,w=240):return rect(x,y,w,44,'url(#button)',11,'none')+text(x+18,y+28,label,13,'#fff',600)
def field(x,y,label,value,w=490):return text(x,y,label,12,'#466d89',600)+rect(x,y+12,w,45,'#f8fcff',11)+text(x+14,y+40,value,14,'#6e90a8')
tabs=['Шолу','Студенттер','QR қатысу','Сабақ кестесі','Бағалар','Хабарламалар','Қатысу есебі','Файл алмасу']
def layout(index,title,body):
    s='<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1080" viewBox="0 0 1440 1080"><defs><linearGradient id="hero"><stop stop-color="#ddf2ff"/><stop offset=".7" stop-color="#eaf7ff"/><stop offset="1" stop-color="#fff6d6"/></linearGradient><linearGradient id="button"><stop stop-color="#228fdf"/><stop offset="1" stop-color="#3cb8ed"/></linearGradient></defs>'
    s+=rect(0,0,1440,1080,'#f4faff',0,'none')+rect(0,0,240,1080,'#fff',0)
    s+=text(28,62,'iq  informatika.',25,'#183b59',700)+text(28,88,'QUEST CAMPUS · 5.0',10,'#6e91aa',600)
    for i,label in enumerate(['Басты бет','Тапсырмалар','Ойындар','Жетістіктер','Профиль','Менің жоспарым','Күнтізбе','Фокус таймері','Статистика','Мұғалім панелі','Менің сыныбым','Unity · 3D ойындар']):
        y=145+i*54
        if i==9:s+=rect(15,y-27,210,44,'#e7f5ff',12)
        s+=text(29,y,label,14,'#197dbb' if i==9 else '#67869b',600 if i==9 else 400)
    s+=text(280,48,'Менің кеңістігім  ›  Мұғалім панелі',13,'#6c8ca4')+text(1190,48,'Оффлайн · Демо',12,'#278fc8',600)
    s+=rect(280,83,1120,228,'url(#hero)',27)+text(316,119,'QUEST CAMPUS · БІРГЕ ӨСЕМІЗ',11,'#4589b2',700)+text(316,174,'Мұғалім панелі',40,'#183b59',700)+text(316,212,'ЖИА-311 · Әр студентке көңіл бөл. Әр жетістікті байқа.',16,'#54758d')
    s+=rect(316,243,187,34,'#ffffffaa',17,'#fff')+text(331,265,'Интернетсіз сақталады',12,'#447695',600)+rect(516,243,161,34,'#fff4d4',17,'#fff')+text(531,265,'ДЕМО · Үлгі деректер',11,'#8d7840',600)
    s+=rect(1170,120,160,145,'#ffffff99',32,'#fff')+text(1199,202,'IQ',55,'#51a3d4',700)+text(1290,145,'✦',35,'#e7bf52')
    for i,label in enumerate(tabs):
        x=280+i*140;s+=rect(x,333,132,44,'#228fdf' if i==index else '#fff',12)+text(x+10,360,label,12,'#fff' if i==index else '#617f97',600)
    s+=body+text(280,1039,'informatika quest · Өзіңе сен. Әр қадам — жаңа мүмкіндік.',12,'#819caf')+'</svg>'
    (out/f'{22+index:02d}-campus-{title}.svg').write_text(s,encoding='utf-8')
def card(x,y,title,w=545,h=540):return rect(x,y,w,h)+text(x+25,y+42,title,21,'#183b59',600)

b=''
for i,(label,value,note) in enumerate([('Студенттер','6','Бірге өсеміз'),('Қатысу','5/6','Таңдалған сабақ'),('Орташа баға','90','100 балдық жүйе'),('Хабарламалар','1','Мұғаліммен байланыс')]):
    x=280+i*285;b+=rect(x,405,265,130,'#fff6d7' if i==2 else '#fff')+text(x+22,435,label,13,'#6e8ca3')+text(x+22,478,value,33,'#258dca',700)+text(x+22,510,note,11,'#7893a6')
b+=card(280,558,'Сабаққа дайынсың ба?',545,410)+text(305,650,'QR және деректер базасы',25,'#255c83',600)+lines(305,700,['22 қазан · 10:00','302 · Компьютерлік зертхана','QR кодтарды тексеру, деректі сақтау','және ыңғайлы интерфейс құру.'])+button(305,863,'QR қатысуын ашу')
b+=card(855,558,'Бүгінгі шағын қадамдар',545,410)+lines(880,662,['01  Студентке жеке кіру картасын бер.','02  Сабақта QR кодын сканерле.','03  Жауап пен жетістікті бағала.'])+button(880,863,'Студенттерге өту')
layout(0,'overview',b)
b=card(280,405,'Жаңа студент')+field(305,500,'Аты-жөні','Аружан Ермекқызы')+field(305,600,'Студент нөмірі','31107')+field(305,700,'Тобы','ЖИА-311')+button(305,817,'Студент пен кіру картасын жасау',360)+text(305,905,'Логин мен кездейсоқ құпиясөз автоматты беріледі.',12,'#6a8ca3')
b+=card(855,405,'Барлық студент · 6')
for i,name in enumerate(['Айбар Нұрланұлы','Аружан Ермекқызы','Мадина Сәкенқызы','Әли Бекзатұлы','Дана Серікқызы','Нұрсұлтан Әділұлы']):
    y=488+i*70;b+=rect(880,y-25,495,60,'#f2faff',12)+text(896,y,name,15,'#285b7c',600)+text(896,y+21,f'{31101+i} · ЖИА-311',11,'#7c98aa')
layout(1,'students',b)
b=card(280,405,'Сабаққа QR арқылы тіркеу')+field(305,492,'Сабақ','QR және деректер базасы')+rect(305,565,495,235,'#e2f3ff',18)+rect(415,598,270,170,'none',15,'#5db4e6')+text(462,671,'⌘',65,'#47a7dc')+text(377,743,'QR кодты жақтауға бағытта',16,'#3d8ab8',600)+button(305,830,'Студентті тіркеу · Камера',290)+text(305,917,'Қайта сканерлеу: «Бұл студент тіркелген»',13,'#b52935',600)
b+=card(855,405,'Соңғы 5 тіркелген студент')
for i,name in enumerate(['Айбар Нұрланұлы','Аружан Ермекқызы','Мадина Сәкенқызы','Әли Бекзатұлы','Дана Серікқызы']):
    y=490+i*70;b+=text(880,y,f'0{i+1}',16,'#68abd2',600)+text(925,y,name,14,'#285b7c',600)+text(925,y+23,f'№ {31101+i} · 22.10 · 10:{12-i:02d}',11,'#7595aa')
b+=rect(880,851,495,65,'#fff6d9',15)+text(900,893,'5 / 6 студент сабаққа қатысты',22,'#468db7',600)
layout(2,'attendance',b)
b=card(280,405,'Сабақ және тапсырма құру')+field(305,494,'Сабақ тақырыбы','QR және деректер базасы')+field(305,591,'Күні және уақыты','22.10.2026 · 10:00')+field(305,688,'Аудитория','302 · Зертхана')+field(305,785,'Үй тапсырмасы','Жеке QR карточка және түсіндірме жаса')+button(305,871,'Сабақты сақтау')
b+=card(855,405,'Үй тапсырмасы және жауап')+text(880,493,'QR және деректер базасы',24,'#285b7c',600)+rect(880,530,495,160,'#fff9e8',15)+lines(900,565,['Үй тапсырмасы · 23.10.2026','Жеке QR карточка жаса. Қолданған','тексерулеріңді және жоба құрылымын сипатта.'])+text(880,750,'Студенттің жауабы',17,'#285b7c',600)+lines(880,793,['Шешім мен түсіндірме жеке кабинетте сақталады.','Мұғалім жауап файлын оффлайн қабылдайды.'])
layout(3,'lessons',b)
b=card(280,405,'Баға және кері байланыс')+field(305,500,'Студент','Аружан Ермекқызы · 31102')+field(305,600,'Сабақ','QR және деректер базасы')+field(305,700,'Баға · 0–100 балл','95')+field(305,800,'Кері байланыс','Тапсырма жақсы орындалды!')+button(305,885,'Бағаны сақтау')
b+=card(855,405,'Бағалар журналы')
for i,(name,grade) in enumerate([('Айбар Нұрланұлы',95),('Аружан Ермекқызы',90),('Мадина Сәкенқызы',85)]):
    y=480+i*140;b+=rect(880,y,80,83,'#e6f5ff',18)+text(896,y+47,grade,31,'#2696d2',700)+text(990,y+29,name,15,'#285b7c',600)+text(990,y+58,'QR және деректер базасы',12,'#6d8ca3')+text(990,y+83,'Жақсы нәтиже. Алға ұмтыл!',12,'#6d8ca3')
layout(4,'grades',b)
b=card(280,405,'Ескерту және жылы хабарлама')+field(305,500,'Кімге','Барлық студентке')+field(305,605,'Тақырып','Бүгін жаңа білімге қадам!')+field(305,710,'Хабарлама','Сабақ алдында QR карточкаңды дайында.')+button(305,850,'Хабарламаны сақтау',270)
b+=card(855,405,'Хабарламалар тақтасы')+rect(880,480,495,190,'#eff8ff',16)+text(900,514,'Мұғалімнен · Барлық студентке',11,'#4b8caf')+text(900,555,'Бүгін жаңа білімге қадам!',22,'#285b7c',600)+lines(900,600,['Сабақ алдында QR карточкаңды дайында.','Әр талпыныс — жетістік.'])+rect(880,700,495,180,'#fff8df',16)+text(900,736,'МАҢЫЗДЫ · Ескерту',11,'#9a7c2d',700)+text(900,780,'Тапсырманы уақытында тапсыр',21,'#5c6470',600)+text(900,823,'Мерзімді сабақ бөлімінен қарай аласың.',14,'#8a825f')
layout(5,'messages',b)
b=card(280,405,'Қатысу талдауы және CSV есебі',1120,540)+button(1130,426,'CSV жүктеу',230)+rect(305,490,1070,48,'#eef8ff',10)
for x,v in [(320,'Студент'),(680,'Қатысты'),(850,'Қатысу үлесі'),(1060,'Жауаптар'),(1230,'Баға')]:b+=text(x,520,v,12,'#668ba4',600)
for i,name in enumerate(['Айбар Нұрланұлы','Аружан Ермекқызы','Мадина Сәкенқызы','Әли Бекзатұлы','Дана Серікқызы','Нұрсұлтан Әділұлы']):
    y=580+i*50;b+=text(320,y,name,14,'#285b7c',600)+text(680,y,'1/1' if i<5 else '0/1',14)+rect(850,y-13,120,7,'#e7f2fa',3)+rect(850,y-13,120 if i<5 else 1,7,'#67b5e4',3)+text(985,y,'100%' if i<5 else '0%',12)+text(1080,y,'1' if i<3 else '0',14)+text(1240,y,[95,90,85,'—','—','—'][i],14)
b+=text(305,924,'Есеп осы құрылғыдағы сабақтар мен қабылданған жауаптарға негізделеді.',12,'#7895a8')
layout(6,'reports',b)
b=card(280,405,'Жеке жаңарту файлын беру')+lines(305,500,['Тек таңдалған студенттің сабақтары, бағалары,','қатысуы және хабарламалары қосылады.','Басқа студенттің деректері берілмейді.'])+field(305,655,'Студент','Аружан Ермекқызы · 31102')+button(305,780,'Жаңарту файлын сақтау',300)+text(305,902,'Bluetooth / USB · Шифрланған файл',13,'#6b91a9')
b+=card(855,405,'Студент жауабын қабылдау')+lines(880,500,['Студент response файлын береді.','Мұғалім файлды импорттап, жауабын бағалайды.','Жауап импорты мұғалім бағасын өзгертпейді.'])+button(880,655,'JSON файлын таңдау',270)+text(890,790,'Мұғалім  ⇄  Жеке файл  ⇄  Студент',21,'#3b92c3',600)+lines(880,858,['Оффлайн алмасу. Файл берілмейінше,','басқа құрылғыда жаңа дерек көрінбейді.'],13)
layout(7,'exchange',b)

for file in out.glob('*.svg'):ET.fromstring(file.read_text(encoding='utf-8'))
(out/'README-KZ.txt').write_text('Informatika Quest 5.0 · Sky & Sun\n\nSVG файлдарын Figma Design кенебіне сүйреп импорттаңыз. Мәтіндер мен интерфейс элементтері вектор түрінде өңделеді; фото мен 3D көрініс растры бөлек актив болып қалады.\n\n00–21: бұрынғы интерфейстің DOM негізінде алынған экрандары, жаңа палитраға бейімделген. 22–29: Campus модулінің векторлық дизайн макеттері; бұлар жұмыс істеп тұрған қосымшаның скриншоттары емес. Нақты орындалатын интерфейс source ішіндегі React/CSS кодында. Figma MCP Starter лимиті бұлттық файлды толық жаңартуға бөгет болды.\n',encoding='utf-8')
(out/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Quest 5 Design</title><style>body{font:16px system-ui;background:#f4faff;padding:30px;color:#183b59}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}article{background:white;padding:15px;border-radius:18px}img{width:100%;height:280px;object-fit:contain;object-position:top}a{color:#228fdf}</style><h1>Informatika Quest 5.0 · Sky & Sun</h1><p>30 өңделетін SVG · Campus экрандары — дизайн макеттері.</p><main>'+''.join(f'<article><a href="{f.name}"><img src="{f.name}" alt="{f.stem}">{f.stem}</a></article>' for f in sorted(out.glob('*.svg')) )+'</main>',encoding='utf-8')
print('30 editable SVG designs exported and XML checked.')

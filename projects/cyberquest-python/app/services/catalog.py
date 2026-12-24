"""The academy roadmap; unavailable entries do not pretend to contain lessons."""
MODULES = [
    ('fundamentals', 'CQ01', 'Киберқауіпсіздік негіздері', 'Қауіпсіз жұмыс істеу қағидалары, құпиясөздер және цифрлық гигиена.', None, 'book'),
    ('network', 'CQ02', 'Желі қауіпсіздігі', 'IP, TCP/UDP және Firewall ережелері. Желіні қорғау бойынша қолжетімді қысқа сабақ.', 'firewall', 'shield'),
    ('social', 'CQ03', 'Әлеуметтік инженерия', 'Фишинг хатындағы күмәнді белгілерді анықтауға арналған практикалық сценарий.', 'phishing', 'mail'),
    ('linux', 'CQ04', 'Linux қауіпсіздігі', 'Пайдаланушылар, рұқсаттар және жүйені қауіпсіз баптау.', None, 'monitor'),
    ('web', 'CQ05', 'Web Security', 'Веб-қосымшаларды, HTTP және аутентификацияны қорғау.', None, 'code'),
    ('crypto', 'CQ06', 'Криптография', 'Шифрлау, хэштер және кілттермен қауіпсіз жұмыс істеу.', None, 'lock'),
    ('forensics', 'CQ07', 'Цифрлық криминалистика', 'Цифрлық іздер мен оқиға дәлелдерін зерттеу.', None, 'search'),
    ('threats', 'CQ08', 'Қауіптерді талдау', 'Киберқауіптерді тану және тәуекелдерді бағалау.', None, 'target'),
    ('response', 'CQ09', 'Оқиғаларға жауап беру', 'Оқиғаны анықтау, оқшаулау және қалпына келтіру.', None, 'chart'),
    ('defense', 'CQ10', 'Кеңейтілген қорғаныс', 'Қорғаныс жүйелерін біріктіру және күрделі қауіптерге қарсы тұру.', None, 'layers'),
]
CONTENT_MODULE = {'firewall': 'network', 'phishing': 'social', 'lab:phishing-trace': 'social'}
CONTENT_ACTION = {'firewall': 'lesson', 'phishing': 'mission'}

from app.services.learning_catalog import READING_CONTENT
CONTENT_MODULE.update(READING_CONTENT)

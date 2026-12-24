from pathlib import Path
import json,zipfile,xml.etree.ElementTree as ET
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
tests=(root/'delivery/DEVICE_TEST_RESULTS.txt').read_text(encoding='utf-8')
assert 'OK (13 tests)' in tests
lint=ET.parse(root/'app/build/reports/lint-results-debug.xml').getroot()
assert not [x for x in lint.findall('issue') if x.get('severity') in {'Error','Fatal'}]
warnings=len(lint.findall('issue'))
report=f'''# Sapar 2.0 — тексеру нәтижелері

2026-10-01 күні Java 17, Gradle 9.1.0, AGP 9.0.1 және Android SDK 36 арқылы тексерілді.

- `:app:assembleDebug` — сәтті, Sapar 2.0 APK жасалды.
- `:app:assembleDebugAndroidTest` — сәтті.
- `:app:lintDebug` — сәтті, қате жоқ; {warnings} ұсынымдық ескерту бар.
- Арнайы Android 16 эмуляторында **13 тест, 0 қате**. Толық нәтиже: `delivery/DEVICE_TEST_RESULTS.txt`.

Бұрынғы 7 тест сақталды: 32 орын / 32 фото / әр санатта 8 орын; ересек пен бала бағасы; таңдаулылар; өтінімді сақтау және бас тарту; бірге қолданылатын іздеу / санат / бюджет / күн сүзгілері; дұрыс DetailActivity; жарамсыз брондауды тоқтату және қайталама сақтауды болдырмау.

Жаңа 6 тест: жеке пікірдің 1–5 жұлдызбен сақталуы және орташа рейтинг; жарамсыз рейтингтен бас тарту; саяхат төлқұжатындағы бірегей орындарды санау; әр турдың чек-парағы; нақты 4 орыннан тұратын жарнамалық карусель; OpenGL шейдерлерінің құрастырылуы және 3D кадрлардың үздіксіз жаңаруы.

Қазақ әріптері Ә/Ғ/Қ/Ң/Ө/Ұ/Ү/Һ/І Montserrat файлдарының cmap кестесінде тексерілді. Қаріптер мен фотолар офлайн сақталған.

Көрініс эмуляторда қаралды: 3D қарсы алу, градиентті фон, жарнамалық турлар, жаңа каталог карточкалары, пікірлер, деталь беті. Скриншоттар `delivery/screenshots/` ішінде. 3D сценаның мөлдір фоны түзетілді, белгі/батырмалар қолжетімді, каталогта пернетақта өздігінен шықпайды.

Тесттер тек `emulator-5556` — Sapar_Test_API36 құрылғысында жүргізілді. Басқа эмуляторға өзгеріс енгізілген жоқ.

Нақты төлем, операторға сервер арқылы брондау және коммерциялық билет шығару әлі қосылмаған. Пікірлердің алғашқы екі үлгісі нақты клиенттің пікірі емес, ал жеке пікір мен төлқұжат белгілері телефонда сақталады. Бағалар мен тур пакеттері болжамды болып қалды.

1.0 нұсқасының резервтік архиві: `versions/Sapar-v1-before-redesign.zip`.
'''
(root/'VALIDATION.md').write_text(report,encoding='utf-8')
out=root/'delivery';screens=out/'screenshots'
items=[('00-welcome','3D қарсы алу'),('00-popular-tours','Танымал турлар'),('01-catalogue','Жаңа каталог')]
canvas=Image.new('RGB',(1160,940),'#f2f0fc');draw=ImageDraw.Draw(canvas)
font=ImageFont.truetype(str(root/'app/src/main/res/font/montserrat_bold.ttf'),22)
head=ImageFont.truetype(str(root/'app/src/main/res/font/montserrat_bold.ttf'),30)
draw.text((30,20),'SAPAR 2.0  /  ҚАЗАҚСТАНДЫ ТАНЫ',font=head,fill='#312c62')
for i,(file,label) in enumerate(items):
    image=Image.open(screens/(file+'.png')).convert('RGB');image=image.resize((350,778),Image.Resampling.LANCZOS)
    x=30+i*380;canvas.paste(image,(x,118));draw.text((x,76),label,font=font,fill='#6051bf')
canvas.save(out/'Sapar-v2-preview.jpg',quality=92)
print('13 device tests, no lint errors, preview created')

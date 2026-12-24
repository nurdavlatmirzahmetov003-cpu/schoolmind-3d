# 3-бөлім: Arduino және сенсорлар — 8–14 тапсырмалар

Word құжаты толық оқылды. 3-бөлімнің 8-тапсырмасынан соңғы 14-тапсырмасына дейін жеті бөлек Tinkercad схемасы жасалды. Әрқайсысы жеке браузер қойындысында қалдырылды. Барлық жеті бағдарлама Tinkercad симуляциясында компиляция қатесінсіз іске қосылды.

| № | Жоба | Нақты тексеру нәтижесі |
|---|---|---|
| 8 | [Servo potentiometer](https://www.tinkercad.com/things/jiw3geXobyI/editel) | A0=0 → 0°; 675 → 118°; 532 → 93°; 1023 → 180°. Серво визуалды түрде бұрылды. |
| 9 | [LCD temperature](https://www.tinkercad.com/things/gGnEKmfNTTo/editel) | 16×2 LCD бірінші жолда Temperature, екінші жолда температура көрсетеді. 25°C жағдайында 24.8°C; өзгерткенде 51.2°C көрсетілді. Потенциометр шеттерінде 200 және 1000 ms жаңарту аралығы тексерілді. Жолды алдын ала тазалау алынып, 16 таңба бірден жазылады. |
| 10 | [TMP36 Serial temperature](https://www.tinkercad.com/things/74oDpTQR09S/editel) | Сенсорда 20°C → ADC 143, 0.699 V, 19.9°C; 30°C → ADC 164, 0.802 V, 30.2°C; 40°C → ADC 184, 0.899 V, 39.9°C. |
| 11 | [Light sensor automatic LED](https://www.tinkercad.com/things/hhI8pbgNLMd/editel) | Қараңғы: A0=54, LED=ON. Жарық: A0=971, LED=OFF. Кодтағы шек: light < 300. |
| 12 | [Ultrasonic distance HC-SR04](https://www.tinkercad.com/things/1esDjEhOWME/editel) | Нысан 113.4 cm → шамамен 113.1 cm; 17.9 cm → 18.0 cm; 72.0 cm → 71.8 cm. |
| 13 | [PIR motion alarm 3 seconds](https://www.tinkercad.com/things/hxL4BIUshgp/editel) | Бастапқыда қозғалыс жоқ. Қозғалыста PIR HIGH, LED жанды, пьезода дыбыс белгісі шықты. PIR LOW 45988 ms-та тіркелді; өшуге дейінгі тыныш уақыт 3008 ms болды. |
| 14 | [Two player reaction game](https://www.tinkercad.com/things/eeOlDro4wfG/editel) | Күту 4144, 3128 және 3955 ms болды. Екі ойыншының да өз батырмасымен жеңуі тексерілді. GO алдында Player 1 басқанда Player 2 жеңді. Нәтижеден соң екі батырма босатылып, ойын автоматты қайта басталды. |

## Қосылу

- 8: потенциометр орта контактісі A0, шеттері 5V/GND; серво сигналы D9, қуаты 5V/GND.
- 9: TMP36 OUT A0; I2C LCD MCP23008, адресі 0x20, SDA A4, SCL A5, 5V/GND. Потенциометр орта контактісі A1, шеттері 5V/GND; жаңарту аралығын реттейді.
- 10: TMP36 VCC 5V, OUT A0, GND GND.
- 11: 5V → LDR → A0 ортақ түйіні → 10 кОм → GND. D8 → 220 Ом → LED аноды; катоды GND.
- 12: төрт контактілі HC-SR04 VCC 5V, GND; Trig D9, Echo D10.
- 13: PIR OUT D2, қуаты 5V/GND; пьезо D8/GND; D7 → 220 Ом → LED → GND.
- 14: екі батырма D2/GND және D3/GND, INPUT_PULLUP. LED-тер D8 және D9-ға әрқайсысы 220 Ом арқылы қосылған, катодтары GND.

## Іске қосу

Әр жобада **Start Simulation** басыңыз. Кодты **Code → Text**, өлшеу нәтижесін **Serial Monitor** арқылы көресіз. Тексеруден кейін симуляциялар тоқтатылды.

14-тапсырмада сол жақтағы қызыл LED/батырма — Player 1, оң жақтағы жасыл — Player 2. Екі LED жанып, GO! шыққаннан кейін бірінші басқан ойыншы жеңеді. Қайта бастау үшін екі батырманы босатыңыз; нәтиже кемінде 3 секунд сақталады.

TMP36 есебі: T = (Vout − 0.5) × 100. Температурадағы шағын айырмашылық АЦП дискреттеуіне байланысты. [TMP36 ресми деректер парағы](https://www.analog.com/media/en/technical-documentation/data-sheets/TMP35_36_37.pdf).

## Жергілікті көшірмелер

Осы arduino_tasks бумасында әр тапсырманың .ino коды сақталған. screenshots бумасында task08.jpg–task14.jpg суреттері бар. task14_game/simulation_log.txt ішінде ойын сынақтарының Serial журналы сақталған.

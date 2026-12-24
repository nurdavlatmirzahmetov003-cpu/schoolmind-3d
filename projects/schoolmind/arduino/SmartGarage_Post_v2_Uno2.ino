// Ақылды ЖК v2.0 — Arduino Uno: шлагбаум + турникет + 8 тұрақ датчигі + LED + LCD
// Кітапханалар: Servo (бар), Adafruit NeoPixel, LiquidCrystal I2C (Library Manager арқылы)
//
// Протокол (9600 baud):
//   Arduino → ПК:  S:01101001   (әр орын: 1 = бос емес, 0 = бос), әр 300 мс сайын
//   ПК → Arduino:  O  — шлагбаумды ашу,  C — жабу,  G2 — 2-орынды көк түспен көрсету,
//                  T  — жаяу турникетті 4 секундқа ашу (Face ID танығанда)

#include <Servo.h>
#include <Adafruit_NeoPixel.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const uint8_t SPOTS = 8;
const uint8_t TRIG_PIN = 4;                                   // барлық датчикке ортақ TRIG
const uint8_t ECHO_PINS[SPOTS] = {5, 6, 7, 8, 9, 10, 11, 12}; // A1..A4, B1..B4
const uint8_t SERVO_PIN = 3;                                  // прототиптегідей D3
const uint8_t TURNSTILE_PIN = 2;                              // жаяу бекет турникеті
const uint8_t LED_PIN = A0;                                   // WS2812B деректер сымы
const int OCCUPIED_CM = 10;   // макетте: көлік 10 см-ден жақын → бос емес (нақты тұрақта ~150)
const int OPEN_ANGLE = 0, CLOSED_ANGLE = 90;

Servo barrier;
Servo turnstile;
Adafruit_NeoPixel leds(SPOTS, LED_PIN, NEO_GRB + NEO_KHZ800);
LiquidCrystal_I2C lcd(0x27, 16, 2);

bool occupied[SPOTS];
uint8_t votes[SPOTS];          // соңғы 3 өлшемнің нәтижесі (биттер) — кездейсоқ шуды сүзеді
int guided = -1;               // робот ұсынған орын
unsigned long guidedUntil = 0, lastReport = 0, turnstileUntil = 0;

long readCm(uint8_t echoPin) {
  digitalWrite(TRIG_PIN, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long us = pulseIn(echoPin, HIGH, 25000);   // 25 мс ≈ 4 м
  if (us == 0) return 999;                   // жаңғырық жоқ → алыс → бос
  return us * 0.0343 / 2;
}

void showLeds() {
  bool blinkOn = (millis() / 250) % 2;
  for (uint8_t i = 0; i < SPOTS; i++) {
    uint32_t c = occupied[i] ? leds.Color(255, 0, 0) : leds.Color(0, 255, 0);
    if (i == guided && millis() < guidedUntil) c = blinkOn ? leds.Color(0, 80, 255) : 0;
    leds.setPixelColor(i, c);
  }
  leds.show();
}

void showLcd() {
  uint8_t freeCount = 0;
  for (uint8_t i = 0; i < SPOTS; i++) if (!occupied[i]) freeCount++;
  lcd.setCursor(0, 0);
  lcd.print("BOS ORYN: "); lcd.print(freeCount); lcd.print("/"); lcd.print(SPOTS); lcd.print("  ");
}

void handleSerial() {
  while (Serial.available()) {
    char cmd = Serial.read();
    if (cmd == 'O') { barrier.write(OPEN_ANGLE);  lcd.setCursor(0, 1); lcd.print("Kosh keldiniz!  "); }
    if (cmd == 'C') { barrier.write(CLOSED_ANGLE); lcd.setCursor(0, 1); lcd.print("                "); }
    if (cmd == 'T') { turnstile.write(OPEN_ANGLE); turnstileUntil = millis() + 4000; }
    if (cmd == 'G') {
      int n = Serial.parseInt();
      if (n >= 0 && n < SPOTS) { guided = n; guidedUntil = millis() + 15000; }
    }
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG_PIN, OUTPUT);
  for (uint8_t i = 0; i < SPOTS; i++) { pinMode(ECHO_PINS[i], INPUT); occupied[i] = false; votes[i] = 0; }
  barrier.attach(SERVO_PIN);
  barrier.write(CLOSED_ANGLE);
  turnstile.attach(TURNSTILE_PIN);
  turnstile.write(CLOSED_ANGLE);
  leds.begin(); leds.setBrightness(60);
  lcd.init(); lcd.backlight();
}

void loop() {
  // Датчиктерді кезекпен өлшейміз: бір-біріне кедергі болмас үшін арасында 40 мс
  for (uint8_t i = 0; i < SPOTS; i++) {
    bool near = readCm(ECHO_PINS[i]) < OCCUPIED_CM;
    votes[i] = ((votes[i] << 1) | near) & 0b111;
    if (votes[i] == 0b111) occupied[i] = true;    // 3 рет қатарынан «жақын»
    if (votes[i] == 0b000) occupied[i] = false;   // 3 рет қатарынан «алыс»
    handleSerial();
    showLeds();
    delay(40);
  }

  if (turnstileUntil && millis() > turnstileUntil) { turnstile.write(CLOSED_ANGLE); turnstileUntil = 0; }

  if (millis() - lastReport > 300) {
    lastReport = millis();
    Serial.print("S:");
    for (uint8_t i = 0; i < SPOTS; i++) Serial.print(occupied[i] ? '1' : '0');
    Serial.println();
    showLcd();
  }
}

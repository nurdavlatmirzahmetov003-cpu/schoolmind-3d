#include <SPI.h>
#include <MFRC522.h>
#include <Servo.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#define SERVO_PIN 2
#define SOUND_PIN 3
#define RELAY_PIN 4
#define RED_LED 5
#define GREEN_LED 6
#define WHITE_LED 7
#define TRIG_PIN 8
#define ECHO_PIN 9
#define RFID_SS 10
#define RFID_RST A2
#define LDR_PIN A0
#define SOIL_PIN A1

// Сенсор мәндері бойынша: құрғақ кезде raw жоғары, суға салғанда raw төмен.
// 1023 = 0% ылғал, 0 = 100% ылғал. Нақты датчикке қарай калибрлеңіз.
const int SOIL_DRY_RAW = 1023;
const int SOIL_WET_RAW = 0;
const int MOISTURE_LIMIT = 50;
const int LDR_DARK_LIMIT = 500;

// Көп реле модульдері active-LOW болады. Керісінше болса LOW/HIGH ауыстырыңыз.
const int RELAY_ON = LOW;
const int RELAY_OFF = HIGH;

Servo gateServo;
MFRC522 rfid(RFID_SS, RFID_RST);
LiquidCrystal_I2C lcd(0x27, 16, 2);

unsigned long servoStart = 0, relayStart = 0, lastSoilCheck = 0, lastTelemetry = 0, lastSoundEvent = 0;
bool gateActive = false, gateArmed = true, relayActive = false, waitingSoil = false;
int servoAngle = 0, lastSound = HIGH;
String lastStudent = "", lastUID = "";

String uidToString(MFRC522::Uid *uid) {
  String s = "";
  for (byte i = 0; i < uid->size; i++) {
    if (uid->uidByte[i] < 0x10) s += "0";
    s += String(uid->uidByte[i], HEX);
    if (i < uid->size - 1) s += " ";
  }
  s.toUpperCase();
  return s;
}
String studentForUID(String uid) {
  if (uid == "24 C5 4D 7B") return "Aiym";
  if (uid == "44 12 4E 7B") return "Nurdaulet";
  if (uid == "5B 40 AC 55") return "Miras";
  return "Unknown";
}
long readDistance() {
  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 25000);
  if (duration == 0) return 999;
  return duration * 0.0343 / 2;
}
void checkRFID() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  String uid = uidToString(&rfid.uid);
  String student = studentForUID(uid);
  lastUID = uid;
  lastStudent = student;
  lcd.clear();
  if (student == "Unknown") {
    lcd.setCursor(0,0); lcd.print("Access denied");
    lcd.setCursor(0,1); lcd.print(uid.substring(0, 16));
  } else {
    lcd.setCursor(0,0); lcd.print("QOSH KELDINIZ!");
    lcd.setCursor(0,1); lcd.print(student);
  }
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
}
void readCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n'); cmd.trim();
  if (cmd == "SERVO_OPEN") { gateServo.write(90); servoAngle=90; gateActive=true; servoStart=millis(); }
  if (cmd == "SERVO_CLOSE") { gateServo.write(0); servoAngle=0; gateActive=false; }
  if (cmd == "RELAY_ON") { digitalWrite(RELAY_PIN, RELAY_ON); relayActive=true; }
  if (cmd == "RELAY_OFF") { digitalWrite(RELAY_PIN, RELAY_OFF); relayActive=false; }
}
void setup() {
  Serial.begin(9600);
  pinMode(SOUND_PIN, INPUT);
  pinMode(RELAY_PIN, OUTPUT); digitalWrite(RELAY_PIN, RELAY_OFF);
  pinMode(RED_LED, OUTPUT); pinMode(GREEN_LED, OUTPUT); pinMode(WHITE_LED, OUTPUT);
  pinMode(TRIG_PIN, OUTPUT); pinMode(ECHO_PIN, INPUT);
  gateServo.attach(SERVO_PIN); gateServo.write(0);
  SPI.begin(); rfid.PCD_Init();
  lcd.init(); lcd.backlight(); lcd.setCursor(0,0); lcd.print("SMART SCHOOL");
  lcd.setCursor(0,1); lcd.print("System ready");
  delay(1200);
}
void loop() {
  unsigned long now = millis();
  readCommands();
  checkRFID();

  long distance = readDistance();
  if (distance >= 15) gateArmed = true;
  if (distance < 15 && gateArmed && !gateActive) {
    gateServo.write(90); servoAngle=90; gateActive=true; gateArmed=false; servoStart=now;
  }
  if (gateActive && now - servoStart >= 3000) {
    gateServo.write(0); servoAngle=0; gateActive=false;
  }

  int lightValue = analogRead(LDR_PIN);
  digitalWrite(WHITE_LED, lightValue > LDR_DARK_LIMIT ? HIGH : LOW);

  int soundValue = digitalRead(SOUND_PIN); // LOW = дыбыс, HIGH = тыныштық
  static int previousSound = HIGH;
  static bool redPulse = false;
  static unsigned long redPulseStart = 0;

  // Тек дыбыс алғаш анықталған сәтте 2 секундтық қызыл импульс басталады
  if (soundValue == LOW && previousSound == HIGH && !redPulse) {
    redPulse = true;
    redPulseStart = now;
  }
  previousSound = soundValue;

  if (redPulse && now - redPulseStart >= 2000) redPulse = false;

  if (redPulse) {
    digitalWrite(RED_LED, HIGH);
    digitalWrite(GREEN_LED, LOW);
  } else {
    digitalWrite(RED_LED, LOW);
    digitalWrite(GREEN_LED, HIGH);
  }

  int soilRaw = analogRead(SOIL_PIN);
  int moisture = map(soilRaw, SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100);
  moisture = constrain(moisture, 0, 100);
  if (relayActive && !waitingSoil && now-relayStart >= 3000) {
    digitalWrite(RELAY_PIN, RELAY_OFF); relayActive=false; waitingSoil=true; lastSoilCheck=now;
  }
  if (waitingSoil && now-lastSoilCheck >= 5000) waitingSoil=false;
  if (!relayActive && !waitingSoil && moisture < MOISTURE_LIMIT) {
    digitalWrite(RELAY_PIN, RELAY_ON); relayActive=true; relayStart=now;
  }

  if (now-lastTelemetry >= 500) {
    lastTelemetry=now;
    Serial.print("{\"distance\":"); Serial.print(distance);
    Serial.print(",\"light\":"); Serial.print(lightValue);
    Serial.print(",\"moisture\":"); Serial.print(moisture);
    Serial.print(",\"sound\":"); Serial.print(soundValue);
    Serial.print(",\"relay\":"); Serial.print(relayActive ? "true":"false");
    Serial.print(",\"servo\":"); Serial.print(servoAngle);
    Serial.print(",\"last_student\":\""); Serial.print(lastStudent);
    Serial.print("\",\"last_uid\":\""); Serial.print(lastUID); Serial.println("\"}");
  }
}

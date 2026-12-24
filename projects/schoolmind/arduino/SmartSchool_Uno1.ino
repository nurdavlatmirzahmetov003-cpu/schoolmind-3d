/*
 * SchoolMind v12.0 — Arduino Uno #1 (Smart School Role-Counter & Multi-Tap Firmware)
 * Пиндері 100% өзгеріссіз сақталған (қайта жалғаудың қажеті жоқ!):
 *   D2  -> TowerPro SG90 Шлагбаум сервосы
 *   D3  -> Дыбыс датчигі (LOW = шу бар, HIGH = тыныш)
 *   D4  -> 5V Суару релесі (active-LOW) + Ақ мини-сорғы
 *   D5  -> Қызыл 5мм LED (шу дабылы / бұғат)
 *   D6  -> Жасыл 5мм LED (қалыпты тыныштық)
 *   D7  -> Ақ / Жылы LED (қараңғыда A0 > 500 автоматты жарық)
 *   D8/D9 -> HC-SR04 Ультрадыбыстық парковка радары (TRIG/ECHO)
 *   D10..D13, A2 -> RFID-RC522 v1.3.3 (3 рөлдік карта: Оқушы, Мұғалім, Ата-ана)
 *   A0  -> LDR Жарық датчигі
 *   A1  -> Топырақ ылғалдылығы айыры (MH-Sensor)
 *   A4/A5 -> I2C 16x2 LCD (0x27)
 */
#include <SPI.h>
#include <MFRC522.h>
#include <Servo.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <avr/pgmspace.h>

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

const int SOIL_DRY_RAW = 1023;
const int SOIL_WET_RAW = 0;
const int MOISTURE_LIMIT = 50;
const int LDR_DARK_LIMIT = 500;
const int LDR_BRIGHT_LIMIT = 470;
const unsigned long DEMO_TIMEOUT_MS = 10000;
enum DemoMode { ALL, IDLE, DISTANCE, RFID, SOUND, LIGHT, SOIL, MANUAL, POST_AUTO, POST_CAMERA };
bool active(DemoMode device);
void setWorkMode(bool enabled, DemoMode next);
DemoMode demoMode = ALL;
unsigned long lastDemoHeartbeat = 0, gateSeq = 0, noiseSeq = 0;
unsigned long lastPostSample = 0;
long postDistance = 999;
byte nearSamples = 0;
bool whiteActive = false, manualWhite = false, lcdOn = false;
bool noiseArmed = false, redPulse = false;
unsigned long quietSince = 0, redPulseStart = 0;

bool workEnabled = false;
bool active(DemoMode device) {
  return workEnabled && (demoMode == ALL || demoMode == device);
}

const char* modeName() {
  switch (demoMode) {
    case IDLE: return "idle";
    case MANUAL: return "manual";
    case DISTANCE: return "distance";
    case POST_AUTO: return "post_auto";
    case POST_CAMERA: return "post_camera";
    case RFID: return "rfid";
    case SOUND: return "sound";
    case LIGHT: return "light";
    case SOIL: return "soil";
    default: return "all";
  }
}
const unsigned long STARTUP_SETTLE_MS = 3000;
const unsigned long SOIL_DRY_CONFIRM_MS = 1500;
const unsigned long RELAY_ON_MS = 3000;
const unsigned long SOIL_PAUSE_MS = 5000;

const unsigned long NOISE_LED_HOLD_MS = 2500;
const unsigned long CAMERA_CONFIRM_MS = 1800;
const int RELAY_ON = LOW;
const int RELAY_OFF = HIGH;

Servo gateServo;
MFRC522 rfid(RFID_SS, RFID_RST);
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setLcdPower(bool enabled) {
  lcdOn = enabled;
  if (enabled) {
    lcd.display();
    lcd.backlight();
  } else {
    lcd.noBacklight();
    lcd.noDisplay();
  }
}

unsigned long servoStart = 0, relayStart = 0, lastSoilCheck = 0, lastTelemetry = 0;
bool gateActive = false, gateArmed = false, relayActive = false, waitingSoil = false, lockdownMode = false;
bool dryPending = false, automaticReady = false;
volatile bool noiseEdgePending = false;
bool noiseLedTest = false;
bool vehicleApproved = false;
unsigned long vehicleApprovedAt = 0;
unsigned long noiseLedTestAt = 0;

void latchNoiseEdge() {
  noiseEdgePending = true;
}
unsigned long startupAt = 0, drySince = 0;
int servoAngle = 0;
String lastStudent = "", lastUID = "";
unsigned long rfidSeq = 0, cardSeq = 0;
bool lastCardFromCamera = false;
byte rfidBootVersion = 0;
byte rfidVersion = 0;
bool rfidLinkReady = false;
bool rfidResetAttempted = false;
unsigned long lastRfidProbe = 0;
int studentCnt = 0, teacherCnt = 0, parentCnt = 0;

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

String roleForUID(String uid) {
  if (uid == "44 12 4E 7B") return "Oqushy";
  if (uid == "24 C5 4D 7B") return "Mugalim";
  if (uid == "5B 40 AC 55") return "Ata-ana";
  return "Unknown";
}

// An HD44780 can display eight custom 5x8 glyphs. Six form the greeting;
// the last two are reloaded for the student or teacher label.
enum LcdSlot : byte { LCD_Q, LCD_SH, LCD_L, LCD_D, LCD_NG, LCD_Z, LCD_ROLE_1, LCD_ROLE_2 };
const byte KAZAKH_BASE_CHARS[][8] PROGMEM = {
  {0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10010, 0b10011, 0b00001}, // Қ
  {0b10101, 0b10101, 0b10101, 0b10101, 0b10101, 0b10101, 0b11111, 0b00000}, // Ш
  {0b00111, 0b00101, 0b00101, 0b00101, 0b00101, 0b01001, 0b10001, 0b00000}, // Л
  {0b01110, 0b01010, 0b01010, 0b01010, 0b01010, 0b11111, 0b10001, 0b00000}, // Д
  {0b10010, 0b10010, 0b10010, 0b11110, 0b10010, 0b10010, 0b10011, 0b00001}, // Ң
  {0b01110, 0b10001, 0b00001, 0b00110, 0b00001, 0b10001, 0b01110, 0b00000}, // З
};
const byte KAZAKH_STUDENT_CHARS[][8] PROGMEM = {
  {0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b01000, 0b10000, 0b00000}, // У
  {0b10001, 0b10001, 0b10001, 0b11001, 0b10101, 0b10101, 0b11001, 0b00000}, // Ы
};
const byte KAZAKH_TEACHER_CHARS[][8] PROGMEM = {
  {0b10001, 0b10001, 0b01010, 0b00100, 0b11111, 0b00100, 0b00100, 0b00000}, // Ұ
  {0b01111, 0b01000, 0b01000, 0b11110, 0b01000, 0b01000, 0b01000, 0b00000}, // Ғ
};

const byte LCD_GREETING[] PROGMEM = {
  LCD_Q, 'O', LCD_SH, ' ', 'K', 'E', LCD_L, LCD_D, 'I', LCD_NG, 'I', LCD_Z, '!',
};
const byte LCD_STUDENT[] PROGMEM = {'O', LCD_Q, LCD_ROLE_1, LCD_SH, LCD_ROLE_2};
const byte LCD_TEACHER[] PROGMEM = {'M', LCD_ROLE_1, LCD_ROLE_2, 'A', LCD_L, 'I', 'M'};
const byte LCD_PARENT[] PROGMEM = {'A', 'T', 'A', '-', 'A', 'H', 'A'};

void loadLcdGlyph(byte slot, const byte *storedPixels) {
  byte pixels[8];
  memcpy_P(pixels, storedPixels, sizeof(pixels));
  lcd.createChar(slot, pixels);
}

void writeLcdCentered(const byte *storedText, byte length, byte row) {
  lcd.setCursor((16 - length) / 2, row);
  for (byte i = 0; i < length; i++) {
    lcd.write(pgm_read_byte(storedText + i));
  }
}

void showRfidWelcome(const String &role) {
  if (role == "Oqushy") {
    loadLcdGlyph(LCD_ROLE_1, KAZAKH_STUDENT_CHARS[0]);
    loadLcdGlyph(LCD_ROLE_2, KAZAKH_STUDENT_CHARS[1]);
    writeLcdCentered(LCD_STUDENT, sizeof(LCD_STUDENT), 1);
  } else if (role == "Mugalim") {
    loadLcdGlyph(LCD_ROLE_1, KAZAKH_TEACHER_CHARS[0]);
    loadLcdGlyph(LCD_ROLE_2, KAZAKH_TEACHER_CHARS[1]);
    writeLcdCentered(LCD_TEACHER, sizeof(LCD_TEACHER), 1);
  } else {
    writeLcdCentered(LCD_PARENT, sizeof(LCD_PARENT), 1);
  }
  writeLcdCentered(LCD_GREETING, sizeof(LCD_GREETING), 0);
}

long readDistance() {
  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 25000);
  if (duration == 0) return 999;
  return duration * 0.0343 / 2;
}

void probeRfidLink() {
  rfidVersion = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  const byte timer = rfid.PCD_ReadRegister(MFRC522::TModeReg);
  const byte ask = rfid.PCD_ReadRegister(MFRC522::TxASKReg);
  rfidLinkReady = rfidVersion != 0 && rfidVersion != 0xFF &&
                  (timer & 0x80) != 0 && ask == 0x40;
}

void resetRfidReader() {
  digitalWrite(RFID_SS, HIGH);
  digitalWrite(RFID_RST, LOW);
  pinMode(RFID_RST, OUTPUT);
  delay(5);
  digitalWrite(RFID_RST, HIGH);
  delay(50);
  rfid.PCD_Init();
  probeRfidLink();
}

void registerCard(const String &uid, bool fromCamera) {
  String role = roleForUID(uid);
  if (fromCamera && role == "Unknown") return;
  lastUID = uid;
  lastStudent = role;
  lastCardFromCamera = fromCamera;
  cardSeq++;
  if (!fromCamera) rfidSeq++;

  lcd.clear();
  if (role == "Unknown") {
    lcd.setCursor(0, 0); lcd.print("BOGDE KARTA!");
    lcd.setCursor(0, 1); lcd.print(uid.substring(0, 16));
  } else {
    if (role == "Oqushy") studentCnt++;
    else if (role == "Mugalim") {
      teacherCnt++;
      if (!fromCamera) lockdownMode = false;
    } else if (role == "Ata-ana") parentCnt++;
    showRfidWelcome(role);
  }
}

void checkRFID() {
  if (!rfid.PICC_IsNewCardPresent() || !rfid.PICC_ReadCardSerial()) return;
  String uid = uidToString(&rfid.uid);
  rfidLinkReady = true;
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();
  registerCard(uid, false);
}

void setWorkMode(bool enabled, DemoMode next) {
  if (enabled == workEnabled && demoMode == next) return;
  const bool closeMovingGate = gateServo.attached() && servoAngle != 0;
  workEnabled = enabled;
  demoMode = next;
  lastDemoHeartbeat = millis();
  digitalWrite(RELAY_PIN, RELAY_OFF);
  digitalWrite(RED_LED, LOW);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(WHITE_LED, LOW);
  relayActive = waitingSoil = dryPending = false;
  gateActive = gateArmed = vehicleApproved = false;
  nearSamples = 0;
  postDistance = 999;
  lastPostSample = 0;
  noiseLedTest = noiseArmed = redPulse = whiteActive = manualWhite = false;
  quietSince = 0;
  automaticReady = false;
  noInterrupts();
  noiseEdgePending = false;
  interrupts();
  if (gateServo.attached()) {
    gateServo.write(0);
    if (closeMovingGate) delay(350);
    if (!active(DISTANCE) && !active(POST_AUTO) && !active(POST_CAMERA)) gateServo.detach();
  } else if (active(DISTANCE) || active(POST_AUTO) || active(POST_CAMERA)) {
    gateServo.write(0);
    gateServo.attach(SERVO_PIN);
  }
  servoAngle = 0;

  if (active(RFID)) {
    probeRfidLink();
    rfidResetAttempted = false;
    lastRfidProbe = millis();
    lcd.clear();
    lcd.setCursor(0, 0); lcd.print(F("SMART SCHOOL"));
    lcd.setCursor(0, 1); lcd.print(F("KARTA KUTUDE..."));
    setLcdPower(true);
  } else {
    setLcdPower(false);
  }
  startupAt = millis();
}

void readCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n'); cmd.trim();
  if (cmd == "WORK_START" || cmd == "WORK_STOP") {
    setWorkMode(cmd == "WORK_START", ALL);
    return;
  }
  if (cmd == "DEMO_KEEPALIVE") {
    if (workEnabled && demoMode != ALL) lastDemoHeartbeat = millis();
    return;
  }
  if (cmd == "DEMO_IDLE") { setWorkMode(true, IDLE); return; }
  if (cmd == "DEMO_MANUAL") { setWorkMode(true, MANUAL); return; }
  if (cmd == "DEMO_DISTANCE") { setWorkMode(true, DISTANCE); return; }
  if (cmd == "DEMO_POST_AUTO") { setWorkMode(true, POST_AUTO); return; }
  if (cmd == "DEMO_POST_CAMERA") { setWorkMode(true, POST_CAMERA); return; }
  if (cmd == "POST_CAMERA_OPEN" && workEnabled && demoMode == POST_CAMERA && !lockdownMode && !gateActive) {
    gateServo.write(90);
    servoAngle = 90;
    gateActive = true;
    servoStart = millis();
    gateSeq++;
    return;
  }
  if (cmd == "DEMO_RFID") { setWorkMode(true, RFID); return; }
  if (workEnabled && demoMode == RFID && cmd.startsWith("DEMO_CARD_")) {
    if (cmd == "DEMO_CARD_STUDENT") registerCard("44 12 4E 7B", true);
    else if (cmd == "DEMO_CARD_TEACHER") registerCard("24 C5 4D 7B", true);
    else if (cmd == "DEMO_CARD_PARENT") registerCard("5B 40 AC 55", true);
    return;
  }
  if (cmd == "DEMO_SOUND") { setWorkMode(true, SOUND); return; }
  if (cmd == "DEMO_LIGHT") { setWorkMode(true, LIGHT); return; }
  if (cmd == "DEMO_SOIL") { setWorkMode(true, SOIL); return; }
  if (cmd == "NOISE_LED_TEST" && active(SOUND)) {
    noiseLedTest = true;
    noiseLedTestAt = millis();
    return;
  }
  if (cmd == "LOCKDOWN_ON" || cmd == "LOCKDOWN_OFF") {
    lockdownMode = cmd == "LOCKDOWN_ON";
    if (lockdownMode) {
      gateServo.write(0);
      servoAngle = 0;
      gateActive = gateArmed = vehicleApproved = false;
      nearSamples = 0;
    }
    lcd.clear();
    lcd.setCursor(0, 0); lcd.print(lockdownMode ? "OTUGE BOLMAYDY!" : "SMART SCHOOL");
    lcd.setCursor(0, 1); lcd.print(lockdownMode ? "QAUIPSIZDIK!" : "Qalypty rejim");
    return;
  }
  if (!workEnabled && cmd != "RELAY_OFF") return;
  if (demoMode == MANUAL) {
    if (cmd == F("WHITE_LED_ON") || cmd == F("WHITE_LED_OFF")) {
      manualWhite = cmd == F("WHITE_LED_ON");
      return;
    }
    if (cmd == F("DISPLAY_ON") || cmd == F("DISPLAY_OFF")) {
      const bool visible = cmd == F("DISPLAY_ON");
      if (visible) {
        lcd.clear();
        lcd.setCursor(0, 0); lcd.print(F("SCHOOLMIND"));
        lcd.setCursor(0, 1); lcd.print(F("AYU"));
      }
      setLcdPower(visible);
      return;
    }
    if (cmd == F("SERVO_OPEN") || cmd == F("SERVO_CLOSE")) {
      const bool openGate = cmd == F("SERVO_OPEN");
      if (openGate && lockdownMode) return;
      if (openGate && !gateServo.attached()) gateServo.attach(SERVO_PIN);
      gateServo.write(openGate ? 90 : 0);
      servoAngle = openGate ? 90 : 0;
      gateActive = openGate;
      servoStart = millis();
      return;
    }
  }
  if (demoMode != ALL && cmd != "RELAY_OFF" &&
      !(demoMode == DISTANCE && cmd == "VEHICLE_APPROACH")) return;
  if (cmd == "VEHICLE_APPROACH" && !lockdownMode) {
    vehicleApproved = true;
    vehicleApprovedAt = millis();
  }
  else if (cmd == "SERVO_OPEN" && !lockdownMode) { gateServo.write(90); servoAngle = 90; gateActive = true; servoStart = millis(); }
  else if (cmd == "SERVO_CLOSE") { gateServo.write(0); servoAngle = 0; gateActive = false; }
  else if (cmd == "RELAY_ON") { digitalWrite(RELAY_PIN, RELAY_ON); relayActive = true; relayStart = millis(); }
  else if (cmd == "RELAY_OFF") {
    digitalWrite(RELAY_PIN, RELAY_OFF);
    relayActive = false;
    waitingSoil = true;
    lastSoilCheck = millis();
    dryPending = false;
  }
  else if (cmd == "RESET_COUNTS") { studentCnt = 0; teacherCnt = 0; parentCnt = 0; lastUID = ""; lastStudent = ""; lcd.clear(); lcd.setCursor(0,0); lcd.print("SMART SCHOOL"); lcd.setCursor(0,1); lcd.print("O:0 M:0 A:0"); }
  else if (cmd.startsWith("LCD:")) {
    String body = cmd.substring(4);
    int sep = body.indexOf('|');
    lcd.clear();
    if (sep >= 0) {
      lcd.setCursor(0, 0); lcd.print(body.substring(0, sep).substring(0, 16));
      lcd.setCursor(0, 1); lcd.print(body.substring(sep + 1).substring(0, 16));
    } else {
      lcd.setCursor(0, 0); lcd.print(body.substring(0, 16));
    }
  }
}

void setup() {
  Serial.begin(9600);
  pinMode(SOUND_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(SOUND_PIN), latchNoiseEdge, FALLING);
  digitalWrite(RELAY_PIN, RELAY_OFF);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(RED_LED, OUTPUT); pinMode(GREEN_LED, OUTPUT); pinMode(WHITE_LED, OUTPUT);
  pinMode(TRIG_PIN, OUTPUT); pinMode(ECHO_PIN, INPUT);
  SPI.begin();
  rfid.PCD_Init();
  lcd.init(); setLcdPower(false);
  for (byte slot = 0; slot < LCD_ROLE_1; slot++) {
    loadLcdGlyph(slot, KAZAKH_BASE_CHARS[slot]);
  }
  lcd.setCursor(0, 0); lcd.print("SMART SCHOOL v12");
  lcd.setCursor(0, 1); lcd.print("O:0 M:0 A:0");
  // Use the same power-up settling interval as the original card reader sketch.
  delay(1200);
  probeRfidLink();
  rfidBootVersion = rfidVersion;
  startupAt = millis();
}

void loop() {
  readCommands();
  unsigned long now = millis();
  if (workEnabled && demoMode != ALL && now - lastDemoHeartbeat >= DEMO_TIMEOUT_MS) {
    setWorkMode(false, ALL);
    now = millis();
  }
  if (active(RFID)) {
    if (now - lastRfidProbe >= 800) {
      lastRfidProbe = now;
      probeRfidLink();
      if (!rfidLinkReady && !rfidResetAttempted) {
        rfidResetAttempted = true;
        resetRfidReader();
      }
    }
    checkRFID();
  }
  if (workEnabled && !automaticReady && now - startupAt >= STARTUP_SETTLE_MS) automaticReady = true;

  long distance = active(DISTANCE) ? readDistance() : 999;
  if (workEnabled && demoMode == POST_AUTO) {
    if (now - lastPostSample >= 75) {
      lastPostSample = now;
      postDistance = readDistance();
      if (!lockdownMode && !gateActive && now - startupAt >= 300 && postDistance >= 17) gateArmed = true;
      if (!lockdownMode && gateArmed && postDistance >= 2 && postDistance < 15) {
        if (nearSamples < 3) nearSamples++;
      } else {
        nearSamples = 0;
      }
      if (!lockdownMode && !gateActive && nearSamples == 3) {
        gateServo.write(90);
        servoAngle = 90;
        gateActive = true;
        gateArmed = false;
        nearSamples = 0;
        servoStart = now;
        gateSeq++;
      }
    }
    distance = postDistance;
    if (gateActive && now - servoStart >= 3000) {
      gateServo.write(0);
      servoAngle = 0;
      gateActive = false;
    }
  }
  if (workEnabled && demoMode == POST_CAMERA && gateActive && now - servoStart >= 3000) {
    gateServo.write(0);
    servoAngle = 0;
    gateActive = false;
  }
  if (active(DISTANCE) && !lockdownMode) {
    if (automaticReady && distance >= 15) gateArmed = true;
    if (vehicleApproved && now - vehicleApprovedAt > CAMERA_CONFIRM_MS) vehicleApproved = false;
    if (automaticReady && distance >= 6 && distance < 15 && gateArmed && !gateActive && vehicleApproved) {
      vehicleApproved = false;
      gateServo.write(90); servoAngle = 90; gateActive = true; gateArmed = false; servoStart = now;
      gateSeq++;
    }
    if (gateActive && now - servoStart >= 3000) {
      gateServo.write(0); servoAngle = 0; gateActive = false;
    }
  }

  if (workEnabled && demoMode == MANUAL && gateActive && now - servoStart >= 6000) {
    gateServo.write(0);
    servoAngle = 0;
    gateActive = false;
  }
  int lightValue = active(LIGHT) ? analogRead(LDR_PIN) : 0;
  whiteActive = workEnabled && demoMode == MANUAL ? manualWhite : active(LIGHT) &&
    (whiteActive ? lightValue > LDR_BRIGHT_LIMIT : lightValue > LDR_DARK_LIMIT);
  digitalWrite(WHITE_LED, whiteActive ? HIGH : LOW);

  int soundValue = active(SOUND) ? digitalRead(SOUND_PIN) : HIGH;
  noInterrupts();
  bool soundFell = noiseEdgePending;
  noiseEdgePending = false;
  interrupts();

  if (active(SOUND)) {
    if (noiseArmed && (soundFell || soundValue == LOW)) {
      noiseSeq++;
      noiseArmed = false;
      quietSince = 0;
      redPulse = true;
      redPulseStart = now;
    } else if (soundValue == HIGH && !soundFell) {
      if (!quietSince) quietSince = now;
      if (now - quietSince >= 300) noiseArmed = true;
    } else {
      quietSince = 0;
    }
  }
  if (redPulse && now - redPulseStart >= NOISE_LED_HOLD_MS) redPulse = false;
  if (noiseLedTest && now - noiseLedTestAt >= NOISE_LED_HOLD_MS) noiseLedTest = false;

  bool redActive = active(SOUND) && (noiseLedTest || redPulse || (demoMode == ALL && lockdownMode));
  bool greenActive = active(SOUND) && !redActive;
  digitalWrite(RED_LED, redActive ? HIGH : LOW);
  digitalWrite(GREEN_LED, greenActive ? HIGH : LOW);

  int soilRaw = active(SOIL) ? analogRead(SOIL_PIN) : SOIL_DRY_RAW;
  int moisture = map(soilRaw, SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100);
  moisture = constrain(moisture, 0, 100);
  if (relayActive && now - relayStart >= RELAY_ON_MS) {
    digitalWrite(RELAY_PIN, RELAY_OFF);
    relayActive = false;
    waitingSoil = true;
    lastSoilCheck = now;
  }
  if (waitingSoil && now - lastSoilCheck >= SOIL_PAUSE_MS) waitingSoil = false;
  // A full-scale dry reading may indicate an unplugged or uncalibrated probe.
  bool soilInRange = moisture > 0;
  bool shouldWater = workEnabled && demoMode == ALL && automaticReady && soilInRange && !relayActive && !waitingSoil && moisture < MOISTURE_LIMIT;
  if (!shouldWater) {
    dryPending = false;
  } else if (!dryPending) {
    dryPending = true;
    drySince = now;
  } else if (now - drySince >= SOIL_DRY_CONFIRM_MS) {
    digitalWrite(RELAY_PIN, RELAY_ON);
    relayActive = true;
    relayStart = now;
    dryPending = false;
  }

  if (now - lastTelemetry >= 500) {
    lastTelemetry = now;
    Serial.print('{');
    if (active(RFID)) {
      Serial.print(F("\"rfid_boot_version\":")); Serial.print(rfidBootVersion);
      Serial.print(F(",\"rfid_version\":")); Serial.print(rfidVersion);
      Serial.print(F(",\"rfid_link_ready\":")); Serial.print(rfidLinkReady ? "true" : "false");
      Serial.print(',');
    }
    Serial.print("\"distance\":"); Serial.print(distance);
    Serial.print(",\"light\":"); Serial.print(lightValue);
    Serial.print(",\"moisture\":"); Serial.print(moisture);
    Serial.print(",\"soil_raw\":"); Serial.print(soilRaw);
    Serial.print(F(",\"work_enabled\":")); Serial.print(workEnabled ? "true" : "false");
    Serial.print(F(",\"demo_mode\":\"")); Serial.print(modeName()); Serial.print('"');
    Serial.print(F(",\"gate_seq\":")); Serial.print(gateSeq);
    Serial.print(F(",\"noise_seq\":")); Serial.print(noiseSeq);
    Serial.print(F(",\"white_led\":")); Serial.print(whiteActive ? "true" : "false");
    Serial.print(F(",\"lcd_on\":")); Serial.print(lcdOn ? "true" : "false");
    Serial.print(",\"sound\":"); Serial.print(soundValue);
    Serial.print(",\"noise_detected\":"); Serial.print(redPulse ? "true" : "false");
    Serial.print(",\"red_led\":"); Serial.print(redActive ? "true" : "false");
    Serial.print(",\"green_led\":"); Serial.print(greenActive ? "true" : "false");
    Serial.print(",\"relay\":"); Serial.print(relayActive ? "true" : "false");
    Serial.print(",\"servo\":"); Serial.print(servoAngle);
    Serial.print(",\"rfid_seq\":"); Serial.print(rfidSeq);
    Serial.print(F(",\"card_seq\":")); Serial.print(cardSeq);
    Serial.print(F(",\"card_camera\":")); Serial.print(lastCardFromCamera ? "true" : "false");
    Serial.print(",\"last_student\":\""); Serial.print(lastStudent);
    Serial.print("\",\"last_uid\":\""); Serial.print(lastUID); Serial.println("\"}");
  }
}
